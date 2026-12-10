// The trust line and the review figures, from one place each (contract, trust
// rule 6): the labels from homepage_sections `site_trust`, the ratings from the
// public setting `rating_links`. Nothing here computes an average or holds a
// figure of its own.

import { guideTextIn } from '$lib/guides';

export type TrustItem = { label: string; link: string | null };

export type RatingLink = {
  platform: string;
  label: string;
  rating: number | null;
  count: number | null;
  url: string | null;
  checked_on: string | null;
};

type Row = Record<string, unknown>;
const asRow = (value: unknown): Row => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {});
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const parseJson = (value: unknown): unknown => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

/** An https (or site-relative) address, or null. */
export const safeLink = (value: unknown): string | null => {
  const url = text(value);
  if (!url) return null;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  return /^https:\/\/[^\s]+$/i.test(url) ? url : null;
};

const PLATFORM_LABELS: Record<string, string> = {
  tripadvisor: 'Tripadvisor',
  safaribookings: 'SafariBookings',
  google: 'Google',
  youtube: 'YouTube'
};

/** "safaribookings" → "SafariBookings". */
export const platformLabel = (platform: string | null | undefined): string => {
  const key = text(platform).toLowerCase();
  return PLATFORM_LABELS[key] ?? text(platform);
};

/** The rating figures from the public settings (`rating_links`), in their saved order. */
export const ratingLinks = (settings: Record<string, unknown> | null | undefined): RatingLink[] => {
  const raw = parseJson(asRow(settings).rating_links);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => asRow(entry))
    .map((entry) => {
      const rating = typeof entry.rating === 'number' ? entry.rating : Number.parseFloat(text(entry.rating));
      const count = typeof entry.count === 'number' ? entry.count : Number.parseInt(text(entry.count), 10);
      const platform = text(entry.platform).toLowerCase();
      return {
        platform,
        label: text(entry.label) || platformLabel(platform),
        rating: Number.isFinite(rating) && rating > 0 && rating <= 5 ? rating : null,
        count: Number.isInteger(count) && count >= 0 ? count : null,
        url: safeLink(entry.url),
        checked_on: text(entry.checked_on) || null
      } satisfies RatingLink;
    })
    // A platform with no figure says nothing; it is left out rather than shown empty.
    .filter((entry) => entry.label && (entry.rating !== null || entry.count !== null));
};

/** The trust line's labels from the `site_trust` section (a homepage_sections row). */
export const trustItems = (section: unknown): TrustItem[] => {
  const extra = parseJson(asRow(section).extra_data);
  const items = asRow(extra).items;
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => asRow(item))
    .map((item) => ({ label: text(item.label), link: safeLink(item.link) }))
    .filter((item) => item.label);
};

/** A section row from page data: a `{ key: row }` map or a list of rows with `section_key`. */
export const sectionFrom = (sections: unknown, key: string): Row | null => {
  if (Array.isArray(sections)) {
    const row = sections.map(asRow).find((s) => s.section_key === key);
    return row ?? null;
  }
  const row = asRow(sections)[key];
  return row && typeof row === 'object' ? asRow(row) : null;
};

/** Whether a homepage_sections row is switched on (missing flags count as on). */
export const sectionLive = (row: Row | null): boolean =>
  !!row && row.is_active !== false && row.status !== 'draft' && row.status !== 'archived' && !row.deleted_at;

/**
 * The trust line and ratings from layout/page data: `publicSettings` (the
 * root layout's) for `rating_links`, and `sections` (a page's homepage_sections,
 * as a map or a list) for `site_trust`. A switched-off site_trust gives no labels.
 */
export const trustFromData = (data: { publicSettings?: Record<string, unknown> | null; sections?: unknown } | null | undefined) => {
  const row = sectionFrom(data?.sections, 'site_trust');
  return {
    items: sectionLive(row) ? trustItems(row) : [],
    ratings: ratingLinks(data?.publicSettings ?? {})
  };
};

/** Reads `site_trust` from the API, for a page that does not load homepage sections itself. [] on any failure. */
export const loadSiteTrust = async (fetchFn: typeof fetch): Promise<TrustItem[]> => {
  try {
    const response = await fetchFn('/api/homepage');
    if (!response.ok) return [];
    const body = (await response.json()) as { data?: unknown };
    const row = sectionFrom(body?.data, 'site_trust');
    return sectionLive(row) ? trustItems(row) : [];
  } catch {
    return [];
  }
};

/** "5.0" for 5, "4.9" for 4.9. */
export const ratingFigure = (rating: number): string => rating.toFixed(1);

/** "5.0 on SafariBookings" (or just the platform when there is no rating). */
export const ratingLead = (r: RatingLink, lang = 'en'): string =>
  r.rating !== null ? guideTextIn(lang, 'guides.rating_on', { rating: ratingFigure(r.rating), platform: r.label }) : r.label;

/** "4 reviews", or '' without a count. */
export const ratingCount = (r: RatingLink, lang = 'en'): string => (r.count !== null ? guideTextIn(lang, 'guides.reviews', { count: r.count }) : '');

/** "5.0 on SafariBookings · 4 reviews" */
export const ratingText = (r: RatingLink, lang = 'en'): string => [ratingLead(r, lang), ratingCount(r, lang)].filter(Boolean).join(' · ');

/**
 * A line such as "All reviews on SafariBookings and Tripadvisor" with each
 * platform name linked to its own rating link. When no platform is named in
 * the text, the whole line links to the first rating link that has one.
 */
export const linkPlatforms = (line: string, ratings: RatingLink[]): Array<{ text: string; href: string | null }> => {
  const source = text(line);
  if (!source) return [];
  const linked = ratings.filter((r) => r.url);
  type Hit = { start: number; end: number; href: string };
  const hits: Hit[] = [];
  for (const r of linked) {
    const at = source.toLowerCase().indexOf(r.label.toLowerCase());
    if (at === -1) continue;
    const hit = { start: at, end: at + r.label.length, href: r.url as string };
    if (!hits.some((h) => hit.start < h.end && h.start < hit.end)) hits.push(hit);
  }
  if (!hits.length) return [{ text: source, href: linked[0]?.url ?? null }];
  hits.sort((a, b) => a.start - b.start);
  const parts: Array<{ text: string; href: string | null }> = [];
  let at = 0;
  for (const hit of hits) {
    if (hit.start > at) parts.push({ text: source.slice(at, hit.start), href: null });
    parts.push({ text: source.slice(hit.start, hit.end), href: hit.href });
    at = hit.end;
  }
  if (at < source.length) parts.push({ text: source.slice(at), href: null });
  return parts;
};
