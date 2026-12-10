// Videos and guides on the site's other pages (guides brief §4b and §5): the
// videos linked to a tour, destination or travel style, and the "Your likely
// guides" strip. Loaders never throw; anything missing simply leaves its block
// out. Videos are never reviews: they are read with their own kinds and never
// counted or rated anywhere.

import {
  apiData,
  isFieldGuide,
  inFieldTeam,
  normaliseGuides,
  normaliseTestimonials,
  toStub,
  type Guide,
  type GuideStub,
  type GuideTestimonial
} from '$lib/guides';
import { settingBool } from '$lib/settings';
import { personId, personStub, videoLd, type LdNode } from '$lib/guidesLd';

/** The record a video is linked to, as the testimonials API filters it. */
export type VideoLink = 'tour_id' | 'destination_id' | 'travel_style_id';

/** Videos as a page lays them out: guests' videos, trip films and each series. */
export type PageVideos = {
  testimonials: GuideTestimonial[];
  films: GuideTestimonial[];
  series: Array<{ name: string; items: GuideTestimonial[] }>;
};

export const NO_VIDEOS: PageVideos = { testimonials: [], films: [], series: [] };

/** Published videos (testimonials and films) linked to one record; [] on any failure. */
export const loadLinkedVideos = async (fetchFn: typeof fetch, link: VideoLink, id: string | null | undefined): Promise<GuideTestimonial[]> => {
  if (!id) return [];
  const res = await apiData(fetchFn, `/api/testimonials?kind=video_testimonial,video_film&${link}=${encodeURIComponent(id)}&limit=24`);
  if (!res.ok) return [];
  return normaliseTestimonials(res.data).filter((item) => item.kind !== 'written' && item.video_id);
};

/** Featured first, then the editors' order. */
const featuredFirst = (a: GuideTestimonial, b: GuideTestimonial) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order;

/** Splits linked videos into guests' videos, films and series (each series once, in series order). */
export const groupVideos = (items: GuideTestimonial[]): PageVideos => {
  const sorted = [...items].sort(featuredFirst);
  const series: PageVideos['series'] = [];
  for (const item of sorted) {
    if (!item.series) continue;
    const group = series.find((s) => s.name === item.series);
    if (group) group.items.push(item);
    else series.push({ name: item.series, items: [item] });
  }
  return {
    testimonials: sorted.filter((item) => !item.series && item.kind === 'video_testimonial'),
    films: sorted.filter((item) => !item.series && item.kind === 'video_film'),
    series
  };
};

export const hasVideos = (videos: PageVideos): boolean => videos.testimonials.length + videos.films.length + videos.series.length > 0;

/** Every video a page embeds, once each. */
export const allVideos = (videos: PageVideos): GuideTestimonial[] => {
  const seen = new Set<string>();
  return [...videos.testimonials, ...videos.films, ...videos.series.flatMap((s) => s.items)].filter(
    (item) => !seen.has(item.id) && (seen.add(item.id), true)
  );
};

/**
 * A VideoObject for each video on `pageUrl` that has its real upload date and
 * length (videoLd leaves the others out). `guides` are the published guides a
 * review of a guide may mention.
 */
export const videoGraph = (items: GuideTestimonial[], pageUrl: string, site: string, guides: GuideStub[] = []): LdNode | null => {
  const seen = new Set<string>();
  const nodes = items
    .map((item) => videoLd(item, pageUrl, site, guides))
    .filter((node): node is LdNode => node !== null && !seen.has(String(node['@id'])) && (seen.add(String(node['@id'])), true));
  if (!nodes.length) return null;
  // A video that reviews a guide mentions them by @id; give each such guide a
  // Person on this page too, so the reference is not a bare, unnamed @id.
  const mentioned = new Set(nodes.flatMap((node) => ((node.mentions as Array<{ '@id': string }> | undefined) ?? []).map((m) => m['@id'])));
  const people = guides.filter((g) => mentioned.has(personId(site, g.slug))).map((g) => personStub(g, site));
  return { '@context': 'https://schema.org', '@graph': [...nodes, ...people] };
};

/** Whether the guides pages are switched on (the `guides_live` setting). */
export const guidesLive = (settings: Record<string, unknown> | null | undefined): boolean => settingBool(settings ?? {}, 'guides_live', false);

/** The published guides, or [] while the guides pages are off or on any failure. */
export const loadLiveGuides = async (fetchFn: typeof fetch, settings: Record<string, unknown> | null | undefined): Promise<Guide[]> => {
  if (!guidesLive(settings)) return [];
  const res = await apiData(fetchFn, '/api/guides');
  return res.ok ? normaliseGuides(res.data) : [];
};

/** "Serengeti National Park" → "serengeti", for matching a guide's regions to a place. */
const placeKey = (value: string | null | undefined): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/\b(national park|conservation area|game reserve|marine park|crater)\b/g, '')
    .replace(/^the\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * "Your likely guides": up to `max` published guides, from the guides an
 * editor related to this tour, then to these destinations, then field guides
 * whose regions name one of these places. Each guide once; [] when none match.
 */
export const likelyGuides = (
  guides: Guide[],
  match: { tourId?: string | null; destinationIds?: Array<string | null | undefined>; places?: Array<string | null | undefined> },
  max = 3
): Guide[] => {
  const tourId = match.tourId ?? '';
  const destinationIds = (match.destinationIds ?? []).filter((id): id is string => Boolean(id));
  const places = (match.places ?? []).map(placeKey).filter(Boolean);
  const byTour = tourId ? guides.filter((g) => g.related_tour_ids.includes(tourId)) : [];
  const byDestination = guides.filter((g) => destinationIds.some((id) => g.related_destination_ids.includes(id)));
  const byRegion = places.length
    ? guides.filter((g) => (isFieldGuide(g) || inFieldTeam(g)) && g.regions.some((region) => places.includes(placeKey(region))))
    : [];
  const seen = new Set<string>();
  return [...byTour, ...byDestination, ...byRegion].filter((g) => !seen.has(g.id) && (seen.add(g.id), true)).slice(0, max);
};

/** Guides with the Family guide type, in page order. */
export const familyGuides = (guides: Guide[]): Guide[] => guides.filter((g) => g.guide_types.includes('family'));

export { toStub };
