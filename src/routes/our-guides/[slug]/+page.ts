import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import { settingBool } from '$lib/settings';
import { toMetaText } from '$lib/richtext';
import { destinationPath, type TreeNode } from '$lib/destinationHubs';
import { ldSite } from '$lib/guidesLd';
import {
  apiData,
  guideMetaFallback,
  guideSections,
  hasProfileCopy,
  isCheckableReview,
  normaliseGuide,
  normaliseGuides,
  normalisePhotos,
  normaliseTestimonials,
  normaliseTours,
  toStub,
  type GuideTestimonial,
  type GuideTour
} from '$lib/guides';

/**
 * /our-guides/{slug}, rendered on the server. A draft, archived or unknown
 * guide is a 404 (the public API answers 404 for all three). Everything else
 * comes from public, published-only reads; the normalisers keep the fields the
 * page shows, so nothing private reaches page data or structured data.
 *
 * Testimonials are split once, here, so no video can show twice:
 *   - an item in a series shows only in that series' grid (and "trip run by
 *     Emnel" items only there, never as a review of the guide);
 *   - a video testimonial in review_of_guide mode is a featured block;
 *   - written reviews in review_of_guide mode with a source are review cards,
 *     and only they are counted.
 */

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const toursById = async (fetchFn: typeof fetch, ids: string[]): Promise<GuideTour[]> => {
  if (!ids.length) return [];
  const wanted = new Set(ids);
  const found = new Map<string, GuideTour>();
  // Published tours, 100 a page; a handful of pages at most.
  for (let page = 1; page <= 5 && found.size < wanted.size; page += 1) {
    const res = await apiData(fetchFn, `/api/tours?status=published&limit=100&page=${page}`);
    if (!res.ok) break;
    for (const tour of normaliseTours(res.data)) if (wanted.has(tour.id)) found.set(tour.id, tour);
    const pages = Number((res.data as { pagination?: { totalPages?: number } } | null)?.pagination?.totalPages ?? 1);
    if (page >= pages) break;
  }
  return ids.map((id) => found.get(id)).filter((tour): tour is GuideTour => !!tour);
};

export const load: PageLoad = async ({ fetch, params, url, parent }) => {
  if (!SLUG.test(params.slug)) error(404, 'This guide could not be found.');

  const own = await apiData(fetch, `/api/guides/${encodeURIComponent(params.slug)}`);
  if (own.status === 404) error(404, 'This guide could not be found.');
  if (!own.ok) error(503, 'This guide could not be loaded just now. Please try again in a moment.');
  const guide = normaliseGuide(own.data);
  if (!guide || guide.slug !== params.slug) error(404, 'This guide could not be found.');

  const [{ publicSettings, destinationTree }, listRes, itemsRes, photosRes, homeRes] = await Promise.all([
    parent(),
    apiData(fetch, '/api/guides'),
    apiData(fetch, `/api/testimonials?kind=all&guide_id=${encodeURIComponent(guide.id)}&limit=100`),
    apiData(fetch, `/api/gallery?guide_id=${encodeURIComponent(guide.id)}&limit=100`),
    apiData(fetch, '/api/homepage?all=true')
  ]);
  const settings = (publicSettings ?? {}) as Record<string, unknown>;

  // Published guides only: family links, names on videos, the people a review is about.
  const listed = listRes.ok ? normaliseGuides(listRes.data) : [];
  const guides = (listed.some((g) => g.id === guide.id) ? listed : [...listed, guide]).map(toStub);
  const published = new Set(guides.map((g) => g.id));

  // Testimonials that name this guide (the API filters; checked again here).
  const items = normaliseTestimonials(itemsRes.data)
    .filter((item) => item.guide_ids.includes(guide.id))
    .map((item) => ({ ...item, guide_ids: item.guide_ids.filter((id) => published.has(id)) }));
  const bySort = (a: GuideTestimonial, b: GuideTestimonial) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order;

  const seriesMap = new Map<string, GuideTestimonial[]>();
  for (const item of items) {
    if (!item.series || !item.video_id) continue;
    seriesMap.set(item.series, [...(seriesMap.get(item.series) ?? []), item]);
  }
  const series = [...seriesMap].map(([name, list]) => ({
    name,
    // The intro line only where the films are climbs run by the team, not reviews of one guide.
    tripRun: list.some((item) => item.guide_link_mode === 'trip_run_by_emnel'),
    items: list
  }));
  const featured = items
    .filter((item) => !item.series && item.kind === 'video_testimonial' && item.guide_link_mode === 'review_of_guide' && item.video_id)
    .sort(bySort);
  const written = items.filter((item) => !item.series && isCheckableReview(item, published)).sort(bySort);

  const photos = normalisePhotos(photosRes.data);

  // Tours: the guide's own list, then any safari a featured video was filmed on.
  const tourIds = [...new Set([...guide.related_tour_ids, ...featured.flatMap((item) => item.tour_ids)])];
  const tours = await toursById(fetch, tourIds);
  const relatedTours = guide.related_tour_ids.map((id) => tours.find((t) => t.id === id)).filter((t): t is GuideTour => !!t);

  // Where they guide: linked destinations first, then regions (linked when a published destination has that name).
  const tree = (Array.isArray(destinationTree) ? destinationTree : []) as TreeNode[];
  const byDestId = new Map(tree.map((d) => [d.id, d]));
  const byName = new Map(tree.map((d) => [d.name.trim().toLowerCase(), d]));
  const places: Array<{ name: string; href: string | null }> = [];
  const placed = new Set<string>();
  const addPlace = (name: string, d: TreeNode | undefined) => {
    const key = (d?.id ?? `name:${name.toLowerCase()}`);
    if (placed.has(key) || (d && placed.has(`name:${d.name.toLowerCase()}`))) return;
    placed.add(key);
    if (d) placed.add(`name:${d.name.toLowerCase()}`);
    places.push({ name: d?.name ?? name, href: d ? destinationPath(d) : null });
  };
  for (const id of guide.related_destination_ids) {
    const d = byDestId.get(id);
    if (d) addPlace(d.name, d);
  }
  for (const region of guide.regions) addPlace(region, byName.get(region.trim().toLowerCase()));

  const sections = guideSections(homeRes.data, ['guides_profile']);
  // Hidden until Our Guides goes live, and a profile without a bio or story of
  // its own stays out of search even then (see hasProfileCopy).
  const noindex = !settingBool(settings, 'guides_live', false) || !hasProfileCopy(guide);
  const title = guide.seo_title || `${[guide.name, guide.role].filter(Boolean).join(', ')} | Emnel Adventures`;

  return withImageMeta(
    fetch,
    {
      englishOnly: true as const,
      noindex,
      // Read by the root layout's SEO (see open issue: seo-policy entitySeo).
      guidesSeo: {
        title: guide.name,
        meta_title: title,
        meta_description: guide.seo_description || toMetaText(guide.short_bio || guide.story || guide.quote || '', 160) || guideMetaFallback(guide),
        image_url: guide.portrait_url,
        noindex
      },
      site: ldSite(settings, url.origin),
      guide,
      guides,
      featured,
      written,
      series,
      photos,
      tours,
      relatedTours,
      places,
      profileCta: sections.guides_profile
    },
    [guide.portrait_url, guide.licence_public_image_url, ...relatedTours.map((t) => t.main_image_url)]
  );
};
