import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import type { Destination, Lodge, Tour, TravelStyle } from '$lib/types';
import { cachedJson } from '$lib/cache';
import { categoryForStyle } from '$lib/styleLinks';
import { loadFaqsFor } from '$lib/faqEntities';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';
import { familyGuides, loadLinkedVideos, loadLiveGuides } from '$lib/pageVideos';
import { toStub } from '$lib/guides';

/** The Family Safaris style: it also lists the guides with the Family guide type (guides brief §5). */
const FAMILY_STYLE = 'tanzania-family-safari';

/**
 * A travel style, server-rendered.
 *
 * Previously this page fetched everything in onMount, so the HTML a crawler saw
 * carried no heading, no promise and the site-wide <title> — the style pages
 * were effectively invisible to search despite being in the sitemap. Loading
 * here puts the content in the first response.
 *
 * The API's single-record endpoint fetches by slug without a status filter, so
 * the draft check happens here; otherwise an unpublished style would be readable
 * at its URL.
 */
export const load: PageLoad = async ({ fetch: rawFetch, params, url, parent }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  let style: TravelStyle | null = null;

  // An API outage is temporary, not evidence that a published page disappeared.
  const response = await fetch(`/api/travel-styles/${encodeURIComponent(params.slug)}`)
    .catch(() => null);
  if (response?.status === 404) throw error(404, 'That travel style is not available.');
  if (!response?.ok) throw error(503, 'This travel style is temporarily unavailable. Please try again shortly.');
  try {
    const body = await response.json() as { data?: TravelStyle };
    style = body?.data ?? null;
  } catch {
    throw error(503, 'This travel style is temporarily unavailable. Please try again shortly.');
  }

  if (!style || (style.status && style.status !== 'published')) {
    throw error(404, 'That travel style is not available.');
  }

  // Siblings and the tour pool are secondary: a failure hides a section rather
  // than losing the page.
  const [others, tours, categories, faqs, videos, guides] = await Promise.all([
    cachedJson<{ data?: { items?: TravelStyle[] } }>('/api/travel-styles?status=published&limit=100', fetch)
      .then((b) => (b?.data?.items ?? []).filter((s) => s.slug !== params.slug))
      .catch(() => [] as TravelStyle[]),
    cachedJson<{ data?: { items?: Tour[] } }>('/api/tours?status=published&limit=100', fetch)
      .then((b) => b?.data?.items ?? [])
      .catch(() => [] as Tour[]),
    cachedJson<{ data?: { items?: Array<{ id: string; name: string; slug: string }> } }>('/api/categories?status=published&limit=100', fetch)
      .then((b) => b?.data?.items ?? [])
      .catch(() => [] as Array<{ id: string; name: string; slug: string }>),
    // Questions attached to this style from the central FAQ library, general
    // ones to round them out. Folded into the page's own FAQ section.
    loadFaqsFor(fetch, { type: 'travel_styles', id: style.id }, { fill: 6 }),
    // Videos linked to this style (guests' videos and films; never reviews).
    loadLinkedVideos(fetch, 'travel_style_id', style.id),
    // Published guides while the guides pages are live (English records).
    parent().then(({ publicSettings }) => loadLiveGuides(rawFetch, publicSettings as Record<string, unknown> | undefined))
  ]);

  // Lodges picked inside price tiers. Same request as the accommodation index,
  // so it is usually already cached; skipped entirely when no tier picks any.
  const wantsLodges = (Array.isArray(style.sections) ? style.sections : []).some(
    (b) =>
      (b as Record<string, unknown>)?.type === 'tiers' &&
      Array.isArray((b as Record<string, unknown>).tiers) &&
      ((b as Record<string, unknown>).tiers as Record<string, unknown>[]).some((t) => Array.isArray(t?.lodge_ids) && (t.lodge_ids as unknown[]).length)
  );
  const lodges = wantsLodges
    ? await cachedJson<{ data?: { items?: Lodge[] } }>('/api/lodges?status=published&limit=200', fetch)
        .then((b) => b?.data?.items ?? [])
        .catch(() => [] as Lodge[])
    : [];

  // Destinations — for a `destinations` block, and so image panels naming real
  // destinations ("Where to go") render as destination cards. Same request as
  // the destinations index, so usually cached.
  const wantsDestinations = (Array.isArray(style.sections) ? style.sections : []).some((b) =>
    ['destinations', 'panels'].includes(String((b as Record<string, unknown>)?.type))
  );
  const destinations = wantsDestinations
    ? await cachedJson<{ data?: { items?: Destination[] } }>('/api/destinations?status=published&limit=100', fetch)
        .then((b) => b?.data?.items ?? [])
        .catch(() => [] as Destination[])
    : [];

  // The safari-style card this page belongs to, so "Browse itineraries" lists
  // that style's tours rather than a looser persona match.
  const category = categoryForStyle(style, categories);

  const childGuides = style.slug === FAMILY_STYLE ? familyGuides(guides) : [];

  return withImageMeta(
    fetch,
    { style, others, tours, lodges, destinations, faqs, categorySlug: category?.slug ?? null, videos, familyGuides: childGuides, guideStubs: guides.map(toStub) },
    [style.hero_image_url, style, ...childGuides.map((g) => g.portrait_url)]
  );
};
