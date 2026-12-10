// Our Guides: the shapes the public site reads and the small helpers every
// guides page (and /about) shares. See docs/guides-api-contract.md.
//
// Records come from the API's published view (`guides_public`), which already
// leaves out drafts, private fields, unchecked licences and anything outside a
// guide's consent. The normalisers below still keep only the columns the pages
// use, so a column added to the API later can never reach page data by accident.

import { derived } from 'svelte/store';
import { locale, translateIn, type Params } from '$lib/i18n/ui';

export type GuideTeam = 'travel_designers' | 'tanzania_safari_guides' | 'kenya_safari_guides' | 'mountain_guides' | 'family_operations';
export type GuideType = 'safari' | 'mountain' | 'photography' | 'travel_designer' | 'hospitality' | 'family';

export type GuideQa = { question: string; answer: string };
export type GuideCredential = { title: string; issuer: string | null; year: string | null };

export type Guide = {
  id: string;
  name: string;
  slug: string;
  first_name: string | null;
  role: string | null;
  is_family: boolean;
  family_relation: string | null;
  family_relation_directory: string | null;
  parent_ids: string[];
  sibling_ids: string[];
  team: GuideTeam | null;
  guide_types: GuideType[];
  based_in: string | null;
  base_place: string | null;
  regions: string[];
  languages: string[];
  guiding_since_year: number | null;
  quote: string | null;
  short_bio: string | null;
  family_intro: string | null;
  story: string | null;
  signature_moment: string | null;
  qa: GuideQa[];
  portrait_url: string | null;
  portrait_alt: string | null;
  hero_image_url: string | null;
  intro_video_url: string | null;
  intro_video_id: string | null;
  intro_video_upload_date: string | null;
  intro_video_duration: string | null;
  intro_video_title: string | null;
  intro_video_description: string | null;
  intro_video_transcript: string | null;
  intro_video_poster_url: string | null;
  licence_badge: boolean;
  licence_title: string | null;
  licence_issuer: string | null;
  licence_last4: string | null;
  licence_expiry: string | null;
  licence_verified_on: string | null;
  licence_public_image_url: string | null;
  other_credentials: GuideCredential[];
  same_as: string[];
  related_tour_ids: string[];
  related_destination_ids: string[];
  seo_title: string | null;
  seo_description: string | null;
  display_order: number;
  is_featured: boolean;
  last_reviewed: string | null;
  updated_at: string | null;
};

export type TestimonialKind = 'written' | 'video_testimonial' | 'video_film';
export type GuideLinkMode = 'review_of_guide' | 'trip_run_by_emnel';

/** A testimonial as the guides pages use it: written review, video testimonial or film. */
export type GuideTestimonial = {
  id: string;
  kind: TestimonialKind;
  client_name: string | null;
  client_country: string | null;
  rating: number | null;
  message: string | null;
  platform: string | null;
  source_url: string | null;
  trip_name: string | null;
  travel_month: string | null;
  video_id: string | null;
  video_upload_date: string | null;
  video_duration: string | null;
  video_title: string | null;
  video_subtitle: string | null;
  video_description: string | null;
  video_transcript: string | null;
  poster_url: string | null;
  series: string | null;
  series_order: number | null;
  guide_ids: string[];
  guide_link_mode: GuideLinkMode;
  tour_ids: string[];
  is_featured: boolean;
  sort_order: number;
};

export type GuideGalleryPhoto = {
  id: string;
  image_url: string;
  image_url_thumbnail: string | null;
  alt_text: string | null;
  caption: string | null;
  guide_tag: 'with_guests' | 'in_the_field' | null;
  guest_consent: boolean;
};

export type GuideBlogPost = {
  id: string;
  title: string;
  slug: string;
  featured_image_url: string | null;
  featured_image_url_thumbnail: string | null;
  published_at: string | null;
  guide_ids: string[];
  category: string | null;
};

/** A tour as the guides pages link to it. */
export type GuideTour = {
  id: string;
  title: string;
  slug: string;
  duration_days: number | null;
  main_image_url: string | null;
  main_image_url_thumbnail: string | null;
};

/** What other pages need to name and link a guide (and build family links). */
export type GuideStub = Pick<Guide, 'id' | 'slug' | 'name' | 'first_name' | 'role' | 'parent_ids' | 'sibling_ids'>;

export const toStub = (g: Guide): GuideStub => ({
  id: g.id,
  slug: g.slug,
  name: g.name,
  first_name: g.first_name,
  role: g.role,
  parent_ids: g.parent_ids,
  sibling_ids: g.sibling_ids
});

// ── Normalisers (allow-lists: only these fields ever reach page data) ───────

type Row = Record<string, unknown>;

const str = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text ? text : null;
};
const num = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
};
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean) : [];
const bool = (value: unknown): boolean => value === true;
const asRow = (value: unknown): Row => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {});

const TEAMS: GuideTeam[] = ['travel_designers', 'tanzania_safari_guides', 'kenya_safari_guides', 'mountain_guides', 'family_operations'];
const TYPES: GuideType[] = ['safari', 'mountain', 'photography', 'travel_designer', 'hospitality', 'family'];
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export const normaliseGuide = (raw: unknown): Guide | null => {
  const g = asRow(raw);
  const id = str(g.id);
  const slug = str(g.slug);
  const name = str(g.name);
  if (!id || !slug || !name) return null;
  const team = str(g.team) as GuideTeam | null;
  const videoId = str(g.intro_video_id);
  const qa = Array.isArray(g.qa)
    ? g.qa
        .map((item) => asRow(item))
        .map((item) => ({ question: str(item.question) ?? '', answer: str(item.answer) ?? '' }))
        .filter((item) => item.question && item.answer)
    : [];
  const credentials = Array.isArray(g.other_credentials)
    ? g.other_credentials
        .map((item) => asRow(item))
        // The view returns verified entries only; checked again so an unverified one can never show.
        .filter((item) => item.verified === true || item.verified === 'true')
        .map((item) => ({ title: str(item.title) ?? '', issuer: str(item.issuer), year: item.year == null ? null : str(String(item.year)) }))
        .filter((item) => item.title)
    : [];
  const licenceBadge = bool(g.licence_badge);
  return {
    id,
    name,
    slug,
    first_name: str(g.first_name),
    role: str(g.role),
    is_family: bool(g.is_family),
    family_relation: str(g.family_relation),
    family_relation_directory: str(g.family_relation_directory),
    parent_ids: strings(g.parent_ids),
    sibling_ids: strings(g.sibling_ids),
    team: team && TEAMS.includes(team) ? team : null,
    guide_types: strings(g.guide_types).filter((type): type is GuideType => (TYPES as string[]).includes(type)),
    based_in: str(g.based_in),
    base_place: str(g.base_place),
    regions: strings(g.regions),
    languages: strings(g.languages).map((code) => code.toLowerCase()),
    guiding_since_year: num(g.guiding_since_year),
    quote: str(g.quote),
    short_bio: str(g.short_bio),
    family_intro: str(g.family_intro),
    story: str(g.story),
    signature_moment: str(g.signature_moment),
    qa,
    portrait_url: str(g.portrait_url),
    portrait_alt: str(g.portrait_alt),
    hero_image_url: str(g.hero_image_url),
    intro_video_url: str(g.intro_video_url),
    intro_video_id: videoId && YOUTUBE_ID.test(videoId) ? videoId : null,
    intro_video_upload_date: str(g.intro_video_upload_date),
    intro_video_duration: str(g.intro_video_duration),
    intro_video_title: str(g.intro_video_title),
    intro_video_description: str(g.intro_video_description),
    intro_video_transcript: str(g.intro_video_transcript),
    intro_video_poster_url: str(g.intro_video_poster_url),
    // Licence details only travel with the badge (the view nulls them otherwise).
    licence_badge: licenceBadge,
    licence_title: licenceBadge ? str(g.licence_title) : null,
    licence_issuer: licenceBadge ? str(g.licence_issuer) : null,
    licence_last4: licenceBadge ? str(g.licence_last4) : null,
    licence_expiry: licenceBadge ? str(g.licence_expiry) : null,
    licence_verified_on: licenceBadge ? str(g.licence_verified_on) : null,
    licence_public_image_url: licenceBadge ? str(g.licence_public_image_url) : null,
    other_credentials: credentials,
    same_as: strings(g.same_as).filter((url) => /^https:\/\//i.test(url)),
    related_tour_ids: strings(g.related_tour_ids),
    related_destination_ids: strings(g.related_destination_ids),
    seo_title: str(g.seo_title),
    seo_description: str(g.seo_description),
    display_order: num(g.display_order) ?? 0,
    is_featured: bool(g.is_featured),
    last_reviewed: str(g.last_reviewed),
    updated_at: str(g.updated_at)
  };
};

/** A list response (`{ items }`, or a bare array) as published guides, in display order. */
export const normaliseGuides = (data: unknown): Guide[] => {
  const list = Array.isArray(data) ? data : Array.isArray(asRow(data).items) ? (asRow(data).items as unknown[]) : [];
  return list
    .map(normaliseGuide)
    .filter((guide): guide is Guide => guide !== null)
    .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name));
};

const KINDS: TestimonialKind[] = ['written', 'video_testimonial', 'video_film'];

export const normaliseTestimonial = (raw: unknown): GuideTestimonial | null => {
  const t = asRow(raw);
  const id = str(t.id);
  if (!id) return null;
  // Public reads are published only; a row that says otherwise is dropped.
  if (t.status !== undefined && t.status !== 'published') return null;
  if (t.deleted_at) return null;
  const kind = (str(t.kind) ?? 'written') as TestimonialKind;
  if (!KINDS.includes(kind)) return null;
  const videoId = str(t.video_id);
  const rating = num(t.rating);
  const source = str(t.source_url);
  return {
    id,
    kind,
    client_name: str(t.client_name),
    client_country: str(t.client_country),
    rating: rating !== null && rating >= 1 && rating <= 5 ? rating : null,
    message: str(t.message),
    platform: str(t.platform),
    source_url: source && /^https:\/\//i.test(source) ? source : null,
    trip_name: str(t.trip_name),
    travel_month: str(t.travel_month),
    video_id: videoId && YOUTUBE_ID.test(videoId) ? videoId : null,
    video_upload_date: str(t.video_upload_date),
    video_duration: str(t.video_duration),
    video_title: str(t.video_title),
    video_subtitle: str(t.video_subtitle),
    video_description: str(t.video_description),
    video_transcript: str(t.video_transcript),
    poster_url: str(t.poster_url),
    series: str(t.series),
    series_order: num(t.series_order),
    guide_ids: strings(t.guide_ids),
    guide_link_mode: t.guide_link_mode === 'trip_run_by_emnel' ? 'trip_run_by_emnel' : 'review_of_guide',
    tour_ids: strings(t.tour_ids).length ? strings(t.tour_ids) : str(t.tour_id) ? [str(t.tour_id) as string] : [],
    is_featured: bool(t.is_featured),
    sort_order: num(t.sort_order) ?? 0
  };
};

export const normaliseTestimonials = (data: unknown): GuideTestimonial[] => {
  const list = Array.isArray(data) ? data : Array.isArray(asRow(data).items) ? (asRow(data).items as unknown[]) : [];
  return list.map(normaliseTestimonial).filter((item): item is GuideTestimonial => item !== null);
};

export const normalisePhotos = (data: unknown): GuideGalleryPhoto[] => {
  const list = Array.isArray(data) ? data : Array.isArray(asRow(data).items) ? (asRow(data).items as unknown[]) : [];
  return list
    .map((raw) => asRow(raw))
    .filter((p) => (p.status === undefined || p.status === 'published') && !p.deleted_at && (p.media_type ?? 'image') === 'image')
    .map((p) => {
      const tag = p.guide_tag === 'with_guests' || p.guide_tag === 'in_the_field' ? p.guide_tag : null;
      return {
        id: str(p.id) ?? '',
        image_url: str(p.image_url) ?? '',
        image_url_thumbnail: str(p.image_url_thumbnail),
        alt_text: str(p.alt_text),
        caption: str(p.caption),
        guide_tag: tag,
        guest_consent: bool(p.guest_consent)
      } satisfies GuideGalleryPhoto;
    })
    // A guest photo without the guests' recorded consent is never shown (the API
    // already leaves these out; checked again here).
    .filter((p) => p.id && p.image_url && (p.guide_tag !== 'with_guests' || p.guest_consent));
};

export const normalisePosts = (data: unknown): GuideBlogPost[] => {
  const list = Array.isArray(data) ? data : Array.isArray(asRow(data).items) ? (asRow(data).items as unknown[]) : [];
  return list
    .map((raw) => asRow(raw))
    .filter((p) => p.status === 'published' && !p.deleted_at && str(p.slug) && str(p.title))
    .map((p) => ({
      id: str(p.id) ?? '',
      title: str(p.title) ?? '',
      slug: str(p.slug) ?? '',
      featured_image_url: str(p.featured_image_url),
      featured_image_url_thumbnail: str(p.featured_image_url_thumbnail),
      published_at: str(p.published_at),
      guide_ids: strings(p.guide_ids),
      category: str(asRow(p.blog_categories).name)
    }));
};

export const normaliseTours = (data: unknown): GuideTour[] => {
  const list = Array.isArray(data) ? data : Array.isArray(asRow(data).items) ? (asRow(data).items as unknown[]) : [];
  return list
    .map((raw) => asRow(raw))
    .filter((t) => (t.status === undefined || t.status === 'published') && str(t.id) && str(t.slug) && str(t.title))
    .map((t) => ({
      id: str(t.id) ?? '',
      title: str(t.title) ?? '',
      slug: str(t.slug) ?? '',
      duration_days: num(t.duration_days),
      main_image_url: str(t.main_image_url) ?? str(t.banner_image_url),
      main_image_url_thumbnail: str(t.main_image_url_thumbnail)
    }));
};

// ── Teams, types and names ──────────────────────────────────────────────────

/** The order teams are shown in. */
export const teamOrder: GuideTeam[] = ['travel_designers', 'tanzania_safari_guides', 'kenya_safari_guides', 'mountain_guides', 'family_operations'];

/** Teams shown under "Our guides in the field" on /our-guides, in this order. */
export const FIELD_TEAMS: GuideTeam[] = ['tanzania_safari_guides', 'kenya_safari_guides', 'mountain_guides'];

/** The place each field team works, for the directory's count sentence. */
export const FIELD_TEAM_PLACE: Record<string, string> = {
  tanzania_safari_guides: 'Tanzania',
  kenya_safari_guides: 'Kenya',
  mountain_guides: 'Kilimanjaro'
};

/** Safari, mountain and photography guides: public only with a checked, unexpired licence (D5). */
export const isFieldGuide = (guide: Pick<Guide, 'guide_types'>): boolean =>
  guide.guide_types.some((type) => type === 'safari' || type === 'mountain' || type === 'photography');

/** Whether the guide's team is a field team (the directory's "in the field" block). */
export const inFieldTeam = (guide: Pick<Guide, 'team'>): boolean => !!guide.team && FIELD_TEAMS.includes(guide.team);

export const isTravelDesigner = (guide: Pick<Guide, 'team' | 'guide_types'>): boolean =>
  guide.team === 'travel_designers' || guide.guide_types.includes('travel_designer');

/** The name used in "Meet {firstName}": first_name, else the first word of the name. */
export const firstNameOf = (guide: Pick<Guide, 'first_name' | 'name'>): string => guide.first_name || guide.name.split(/\s+/)[0] || guide.name;

/** "Prince Charles" → "Prince Charles's" (the mockup's own form). */
export const possessive = (name: string): string => `${name}’s`;

export const guidePath = (slug: string): string => `/our-guides/${slug}`;

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  de: 'German',
  sw: 'Swahili',
  fr: 'French',
  es: 'Spanish',
  it: 'Italian',
  nl: 'Dutch',
  pt: 'Portuguese',
  zh: 'Chinese',
  ja: 'Japanese',
  ar: 'Arabic',
  ru: 'Russian',
  pl: 'Polish',
  sv: 'Swedish',
  da: 'Danish',
  no: 'Norwegian',
  he: 'Hebrew',
  hi: 'Hindi',
  ko: 'Korean',
  tr: 'Turkish'
};

/** An ISO 639-1 code as its English name ("de" → "German"); an unknown code as it is. */
export const languageName = (code: string): string => {
  const key = String(code ?? '').trim().toLowerCase();
  if (!key) return '';
  if (LANGUAGE_NAMES[key]) return LANGUAGE_NAMES[key];
  try {
    const name = new Intl.DisplayNames(['en'], { type: 'language' }).of(key);
    return name && name.toLowerCase() !== key ? name : key.toUpperCase();
  } catch {
    return key.toUpperCase();
  }
};

/** The guide's languages as names, in the order given ("German · English"). */
export const languageNames = (guide: Pick<Guide, 'languages'>): string[] => guide.languages.map(languageName).filter(Boolean);

/** Where the guide is based: the place ("Arusha"), else the country. */
export const basedIn = (guide: Pick<Guide, 'base_place' | 'based_in'>): string => guide.base_place || guide.based_in || '';

/**
 * Family links between published guides: parents (parent_ids), children (those
 * who list this guide as a parent) and siblings in either direction. Anyone not
 * in `all` (a draft, a former guide) is left out, so no link points at a 404.
 */
export const relationsOf = <T extends Pick<Guide, 'id' | 'parent_ids' | 'sibling_ids'>>(guide: Pick<Guide, 'id' | 'parent_ids' | 'sibling_ids'>, all: T[]) => {
  const byId = new Map(all.map((g) => [g.id, g]));
  const unique = (list: Array<T | undefined>) => {
    const seen = new Set<string>();
    return list.filter((g): g is T => !!g && g.id !== guide.id && !seen.has(g.id) && (seen.add(g.id), true));
  };
  return {
    parents: unique(guide.parent_ids.map((id) => byId.get(id))),
    children: unique(all.filter((g) => g.parent_ids.includes(guide.id))),
    siblings: unique([...guide.sibling_ids.map((id) => byId.get(id)), ...all.filter((g) => g.sibling_ids.includes(guide.id))])
  };
};

// ── Dates and durations ─────────────────────────────────────────────────────

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * "2026-12-10" or a timestamp → "December 2026". Read from the date's own
 * year and month, so no time zone can move it into another month. '' when it
 * cannot be read.
 */
export const monthYear = (value: string | null | undefined): string => {
  const match = /^(\d{4})-(\d{2})/.exec(String(value ?? '').trim());
  if (!match) return '';
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? `${MONTHS[month - 1]} ${match[1]}` : '';
};

/** "PT12M47S" → "12:47", "PT1H2M3S" → "1:02:03", "PT1M" → "1:00". '' when not an ISO duration. */
export const isoDurationToClock = (value: string | null | undefined): string => {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(String(value ?? '').trim());
  if (!match || value === 'PT') return '';
  const [h, m, s] = [match[1], match[2], match[3]].map((part) => Number(part ?? 0));
  if (!h && !m && !s) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};

// ── Interface text ──────────────────────────────────────────────────────────

/**
 * The words the guides components say, in English. Guide pages are English
 * for now (the contract's C8); the components are shared with pages that are
 * translated, so each line is looked up in the site dictionary first and this
 * English is used until a `guides.*` key is added to src/lib/locales.
 */
export const GUIDE_TEXT: Record<string, string> = {
  'guides.meet': 'Meet {name}',
  'guides.read_transcript': 'Read the transcript',
  'guides.watch_on_youtube': 'Watch on YouTube',
  'guides.play_video': 'Play video: {title}',
  'guides.video': 'Video',
  'guides.guide_chip': 'Guide: {name}',
  'guides.safari_chip': 'Safari: {name}',
  'guides.travelled_with': 'Travelled with',
  'guides.read_full_review': 'Read the full review on {platform}',
  'guides.rated': 'Rated {rating} out of 5',
  'guides.reviews.one': '{count} review',
  'guides.reviews.other': '{count} reviews',
  'guides.rating_on': '{rating} on {platform}',
  'guides.asked_for': 'Asked for: {name}'
};

const fill = (text: string, params?: Params): string =>
  params ? text.replace(/\{(\w+)\}/g, (match, name: string) => (params[name] === undefined || params[name] === null ? match : String(params[name]))) : text;

/** The text for a `guides.*` key in `lang`, or its English above while the dictionary lacks it. */
export const guideTextIn = (lang: string, key: string, params?: Params): string => {
  const out = translateIn(lang, key, params);
  if (out !== key && !out.startsWith(`${key}.`)) return out;
  if (params && typeof params.count === 'number') {
    const form = GUIDE_TEXT[`${key}.${params.count === 1 ? 'one' : 'other'}`];
    if (form) return fill(form, params);
  }
  return fill(GUIDE_TEXT[key] ?? key, params);
};

/** `{$gt('guides.meet', { name })}` */
export const gt = derived(locale, ($locale) => (key: string, params?: Params) => guideTextIn($locale, key, params));

// ── Page copy (homepage_sections `guides_*` rows) ───────────────────────────

/** A homepage_sections row as the guides pages read it. */
export type GuideSection = {
  key: string;
  title: string | null;
  subtitle: string | null;
  content: string | null;
  image_url: string | null;
  button_text: string | null;
  button_url: string | null;
  extra: Record<string, unknown>;
};

/**
 * The seeded headings and buttons (2026-12-10-guides.sql), used only when a
 * row is missing from the response altogether (the API was unreachable, or
 * the row was never created). A row an editor switched off stays hidden.
 * Paragraphs are never filled in this way.
 */
const SECTION_DEFAULTS: Record<string, Partial<GuideSection>> = {
  guides_hero: { title: 'The people who will be beside you in Tanzania', subtitle: 'Our Guides' },
  guides_family: { title: 'The Laizer family behind your journey', button_text: 'Read our full story', button_url: '/about' },
  guides_field: {
    title: 'Our guides in the field',
    extra: {
      groups: {
        tanzania_safari_guides: { title: 'Tanzania safari guides', subtitle: 'Serengeti, Ngorongoro, Tarangire and beyond' },
        kenya_safari_guides: { title: 'Kenya safari guides', subtitle: 'For journeys that cross into the Maasai Mara' },
        mountain_guides: { title: 'Mountain guides', subtitle: 'Kilimanjaro climbs' }
      },
      filters: { all: 'All guides', german: 'German speaking', photography: 'Photography', kenya: 'Kenya', kilimanjaro: 'Kilimanjaro' }
    }
  },
  guides_reviews: { title: 'In our guests’ words', button_text: 'All reviews on SafariBookings and Tripadvisor' },
  guides_notes: { title: 'Field notes from our guides', button_text: 'Read the journal', button_url: '/blog' },
  guides_faq: { title: 'Questions guests ask about our guides' },
  guides_cta: { title: 'Travel with people who call Tanzania home', button_text: 'Start planning with Nelson', button_url: '/plan-my-trip' },
  guides_profile: { title: 'Would you like {firstName} with you?', button_text: 'Start planning with Nelson', button_url: '/plan-my-trip' }
};

const sectionLink = (value: unknown): string | null => {
  const url = str(value);
  if (!url) return null;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  return /^https:\/\/\S+$/i.test(url) ? url : null;
};

const parseExtra = (value: unknown): Record<string, unknown> => {
  if (typeof value === 'string') {
    try {
      return asRow(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return asRow(value);
};

/**
 * The rows `keys` from an /api/homepage response (a list of rows), keyed by
 * section_key: a switched-off or draft row is null (its section hides), a
 * missing row takes the seeded headings above, if it has any.
 */
export const guideSections = (rows: unknown, keys: string[]): Record<string, GuideSection | null> => {
  const list = Array.isArray(rows) ? rows.map(asRow) : [];
  const out: Record<string, GuideSection | null> = {};
  for (const key of keys) {
    const row = list.find((r) => r.section_key === key);
    if (!row) {
      const fallback = SECTION_DEFAULTS[key];
      out[key] = fallback
        ? { key, title: null, subtitle: null, content: null, image_url: null, button_text: null, button_url: null, extra: {}, ...fallback }
        : null;
      continue;
    }
    const live = row.is_active !== false && (row.status === undefined || row.status === null || row.status === 'published') && !row.deleted_at;
    out[key] = live
      ? {
          key,
          title: str(row.title),
          subtitle: str(row.subtitle),
          content: str(row.content),
          image_url: str(row.image_url),
          button_text: str(row.button_text),
          button_url: sectionLink(row.button_url),
          extra: parseExtra(row.extra_data)
        }
      : null;
  }
  return out;
};

/** "{firstName}" in CMS copy replaced with the guide's first name. */
export const withFirstName = (text: string | null | undefined, firstName: string): string =>
  String(text ?? '').replace(/\{\s*firstName\s*\}/g, firstName);

// ── Loading ─────────────────────────────────────────────────────────────────

/** GET an API path: `{ ok, status, data }` (data = the response's `data`), never throws. */
export const apiData = async (fetchFn: typeof fetch, path: string): Promise<{ ok: boolean; status: number; data: unknown }> => {
  try {
    const response = await fetchFn(path);
    if (!response.ok) return { ok: false, status: response.status, data: null };
    const body = (await response.json()) as { data?: unknown };
    return { ok: true, status: response.status, data: body?.data ?? null };
  } catch {
    return { ok: false, status: 0, data: null };
  }
};

/** Written reviews of a guide that can be checked: a platform, an https source and a published guide. */
export const isCheckableReview = (item: GuideTestimonial, publishedIds: Set<string>): boolean =>
  item.kind === 'written' &&
  item.guide_link_mode === 'review_of_guide' &&
  !!item.platform &&
  !!item.source_url &&
  item.guide_ids.some((id) => publishedIds.has(id));

/** An FAQ as the guides pages show it. */
export type GuideFaq = { id: string; question: string; answer: string };

export const normaliseFaqs = (data: unknown, category: string): GuideFaq[] => {
  const list = Array.isArray(data) ? data : Array.isArray(asRow(data).items) ? (asRow(data).items as unknown[]) : [];
  return list
    .map(asRow)
    .filter(
      (f) =>
        (f.status === undefined || f.status === 'published') &&
        !f.deleted_at &&
        (f.entity_type === null || f.entity_type === undefined) &&
        str(f.category)?.toLowerCase() === category.toLowerCase()
    )
    .map((f) => ({ id: str(f.id) ?? '', question: str(f.question) ?? '', answer: str(f.answer) ?? '' }))
    .filter((f) => f.id && f.question && f.answer);
};

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];

/** "A, B and C" */
export const listJoin = (items: string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/**
 * Whether a profile has words of its own: a short bio or a story (HTML
 * stripped). Without one the page is only the shared template (name, base,
 * "Ask for …"), so it stays out of search, the guides sitemap and llms.txt
 * until Nelson's team writes one; it is still shown and linked on the site.
 */
export const hasProfileCopy = (guide: { short_bio?: unknown; story?: unknown }): boolean =>
  [guide.short_bio, guide.story].some((value) => typeof value === 'string' && value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').trim() !== '');

/**
 * A profile's meta description when the editor has written none (no SEO
 * description, bio, story or quote), built only from the profile's own fields
 * so each guide gets a different one instead of the site's brand line:
 * "Gabriel Sanguyan, Safari Guide with Emnel Adventures, based in Arusha. Speaks English and Swahili."
 */
export const guideMetaFallback = (
  guide: Pick<Guide, 'name' | 'role' | 'base_place' | 'based_in' | 'languages'>,
  company = 'Emnel Adventures'
): string => {
  const base = basedIn(guide);
  // Not "…Operations Manager, Kenya …, based in Kenya": skip a place the role already names.
  const place = base && !(guide.role ?? '').toLowerCase().includes(base.toLowerCase()) ? base : '';
  const languages = listJoin(languageNames(guide));
  const who = `${[guide.name, guide.role].filter(Boolean).join(', ')} with ${company}${place ? `, based in ${place}` : ''}.`;
  return languages ? `${who} Speaks ${languages}.` : who;
};

/**
 * The field section's count, as on the board: "Ten guides across Tanzania,
 * Kenya and Kilimanjaro." Places are named only when a guide is there; ''
 * with no guides.
 */
export const fieldCountSentence = (count: number, places: string[]): string => {
  if (count <= 0) return '';
  const number = count < NUMBER_WORDS.length ? NUMBER_WORDS[count] : String(count);
  const noun = count === 1 ? 'guide' : 'guides';
  const where = listJoin(places);
  if (!where) return `${number} ${noun}.`;
  return count === 1 ? `${number} ${noun} in ${where}.` : `${number} ${noun} across ${where}.`;
};

// ── Directory filters ───────────────────────────────────────────────────────

/** The directory's filter chips, in order ("All guides" is no filter). */
export const GUIDE_FILTERS = ['german', 'photography', 'kenya', 'kilimanjaro'] as const;
export type GuideFilter = (typeof GUIDE_FILTERS)[number];

export const isGuideFilter = (value: unknown): value is GuideFilter => (GUIDE_FILTERS as readonly unknown[]).includes(value);

/** German speaking: guides in German; Photography: photography guides; Kenya: based in Kenya; Kilimanjaro: mountain guides. */
export const matchesFilter = (guide: Pick<Guide, 'languages' | 'guide_types' | 'based_in'>, filter: GuideFilter | null): boolean => {
  switch (filter) {
    case 'german':
      return guide.languages.includes('de');
    case 'photography':
      return guide.guide_types.includes('photography');
    case 'kenya':
      return (guide.based_in ?? '').toLowerCase() === 'kenya';
    case 'kilimanjaro':
      return guide.guide_types.includes('mountain');
    default:
      return true;
  }
};
