import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import type { Specialist, Testimonial, Tour } from '$lib/types';
import type { FlightRouteSummary } from '$lib/flights';
import { loadFaqsFor } from '$lib/faqEntities';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';
import { groupVideos, likelyGuides, loadLinkedVideos, loadLiveGuides } from '$lib/pageVideos';
import { toStub } from '$lib/guides';

/**
 * SSR-load the tour so the page's <title> and description are in the HTML that
 * crawlers and social scrapers receive.
 *
 * The component fetches the tour itself in onMount and keeps doing so — this
 * load exists alongside that, deliberately scoped to metadata rather than
 * replacing the component's own data flow, which drives pricing, availability
 * and currency and is more involved than a title fix should touch.
 *
 * Without this the head fell back to the bare brand name on every safari page,
 * because `tour` is null until the client fetch resolves.
 *
 * The relative `/api/...` path matters: it routes through the app's own proxy,
 * which is what makes this work server-side (see src/routes/api/[...path]).
 */
export const load: PageLoad = async ({ params, fetch: rawFetch, url, parent }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  let tour: Tour | null = null;
  let missing = false;
  try {
    const res = await fetch(`/api/tours/${params.slug}`);
    missing = res.status === 404;
    if (res.ok) {
      const body = await res.json();
      if (body?.data) tour = body.data as Tour;
    }
  } catch {
    // Fall through — the component's own fetch still populates the page.
  }
  // A tour that doesn't exist (or no longer does) is a real 404, not a 200 page
  // saying so: search engines drop it instead of indexing an empty shell.
  if (missing) error(404, 'This safari could not be found.');

  // The page's FAQs load here too, so every question and answer is in the
  // first response instead of arriving after hydration, where crawlers that do
  // not run JavaScript never saw them. Narrowest first: this tour's own
  // questions, then its category's, then the general library to fill.
  // Reviews left for this safari and the specialist who plans it (task list
  // 2.6): server-rendered with the page, so the reviews and their schema are in
  // the first response. Either list may be empty; the page shows what exists.
  const listOf = async <T>(url: string): Promise<T[]> => {
    try {
      const res = await fetch(url);
      if (!res.ok) return [];
      const body = (await res.json()) as { data?: { items?: T[] } };
      return body?.data?.items ?? [];
    } catch {
      return [];
    }
  };
  // The scheduled flights this safari uses (Admin › Tours › Flights in this
  // itinerary): published routes only, so a link never 404s.
  const flightIds = ((tour as (Tour & { flight_route_ids?: string[] | null }) | null)?.flight_route_ids ?? []).filter(Boolean);
  const flightsOf = async (): Promise<FlightRouteSummary[]> => {
    if (!flightIds.length) return [];
    try {
      const res = await fetch(`/api/flights/routes?ids=${flightIds.map(encodeURIComponent).join(',')}`);
      if (!res.ok) return [];
      const items = ((await res.json()) as { data?: { items?: FlightRouteSummary[] } })?.data?.items ?? [];
      // In the order the editor picked them.
      return flightIds.map((id) => items.find((r) => r.id === id)).filter((r): r is FlightRouteSummary => Boolean(r));
    } catch {
      return [];
    }
  };
  const [faqs, reviews, specialists, flights, videos, guides] = await Promise.all([
    loadFaqsFor(fetch, { type: 'tours', id: tour?.id }, {
      borrow: [{ type: 'tour_categories', id: tour?.category_id }],
      limit: 10
    }),
    // Written reviews only: videos are never reviews (they have their own block).
    tour?.id ? listOf<Testimonial>(`/api/testimonials?tour_id=${encodeURIComponent(tour.id)}&status=published&kind=written&limit=12`) : Promise.resolve([] as Testimonial[]),
    listOf<Specialist>('/api/specialists?status=published&limit=12'),
    flightsOf(),
    // Videos linked to this safari (guests' videos and trip films; never reviews).
    loadLinkedVideos(fetch, 'tour_id', tour?.id),
    // Published guides, while the guides pages are live (English records).
    parent().then(({ publicSettings }) => loadLiveGuides(rawFetch, publicSettings as Record<string, unknown> | undefined))
  ]);
  const specialist = [...specialists].sort((a, b) => Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)))[0] ?? null;

  // Linked to this safari by its own tour or its list of tours (a review can name several).
  const linked = (r: Testimonial) =>
    r.tour_id === tour?.id || ((r as Testimonial & { tour_ids?: string[] | null }).tour_ids ?? []).includes(tour?.id ?? '');
  const writtenOnly = (r: Testimonial) => ((r as Testimonial & { kind?: string | null }).kind ?? 'written') === 'written';
  // "Your likely guides": the guides related to this safari, then to its destination, then by region.
  const destination = (tour as (Tour & { destinations?: { name?: string | null } | null }) | null)?.destinations;
  const likely = likelyGuides(guides, { tourId: tour?.id, destinationIds: [tour?.destination_id], places: [destination?.name] });
  return withImageMeta(
    fetch,
    {
      tour,
      faqs,
      reviews: reviews.filter((r) => linked(r) && writtenOnly(r) && r.message),
      specialist,
      flights,
      videos: groupVideos(videos),
      likelyGuides: likely,
      guideStubs: guides.map(toStub)
    },
    [tour?.banner_image_url, tour?.main_image_url, ...likely.map((g) => g.portrait_url)]
  );
};
