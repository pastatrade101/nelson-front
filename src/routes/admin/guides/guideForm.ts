/**
 * The guide editor's form: what an editor types, what is sent to
 * /api/guides/admin, and what still stops a profile from being published.
 *
 * Mirrors docs/guides-api-contract.md and the guides migration. The server has
 * the last word on every rule; the checks here only explain, before saving,
 * what it would refuse.
 */

export type GuideStatus = 'draft' | 'published' | 'archived';
export type LicenceState = 'none' | 'unverified' | 'ok' | 'expiring' | 'expired';

export type Credential = { title?: string | null; issuer?: string | null; year?: number | string | null; verified?: boolean | null };
export type QaItem = { question?: string | null; answer?: string | null };

/** One row of GET /api/guides/admin (all columns plus the computed fields). */
export type AdminGuide = {
  id: string;
  name: string;
  slug: string;
  first_name?: string | null;
  role?: string | null;
  is_family?: boolean | null;
  family_relation?: string | null;
  family_relation_directory?: string | null;
  family_intro?: string | null;
  parent_ids?: string[] | null;
  sibling_ids?: string[] | null;
  team?: string | null;
  guide_types?: string[] | null;
  based_in?: string | null;
  base_place?: string | null;
  regions?: string[] | null;
  languages?: string[] | null;
  guiding_since_year?: number | null;
  quote?: string | null;
  short_bio?: string | null;
  story?: string | null;
  signature_moment?: string | null;
  qa?: QaItem[] | null;
  portrait_url?: string | null;
  portrait_alt?: string | null;
  hero_image_url?: string | null;
  intro_video_url?: string | null;
  intro_video_id?: string | null;
  intro_video_upload_date?: string | null;
  intro_video_duration?: string | null;
  intro_video_title?: string | null;
  intro_video_description?: string | null;
  intro_video_transcript?: string | null;
  intro_video_poster_url?: string | null;
  licence_title?: string | null;
  licence_issuer?: string | null;
  licence_last4?: string | null;
  licence_expiry?: string | null;
  licence_verified?: boolean | null;
  licence_verified_by?: string | null;
  licence_verified_by_name?: string | null;
  licence_verified_on?: string | null;
  licence_public_image_url?: string | null;
  show_licence_button?: boolean | null;
  other_credentials?: Credential[] | null;
  same_as?: string[] | null;
  related_tour_ids?: string[] | null;
  related_destination_ids?: string[] | null;
  publication_consent_on?: string | null;
  consent_scope?: string[] | null;
  consent_recorded_by?: string | null;
  consent_recorded_by_name?: string | null;
  consent_note?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  display_order?: number | null;
  status: GuideStatus;
  is_featured?: boolean | null;
  last_reviewed?: string | null;
  first_published_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  publish_blockers?: string[] | null;
  licence_state?: LicenceState | null;
  visible?: boolean | null;
};

export type GuidesAdminList = {
  items: AdminGuide[];
  can_verify_licence: boolean;
  can_change_published_slug: boolean;
  live: boolean;
  go_live_blockers: string[];
};

type Option = { value: string; label: string };

export const TEAMS: Option[] = [
  { value: 'travel_designers', label: 'Travel designers' },
  { value: 'tanzania_safari_guides', label: 'Tanzania safari guides' },
  { value: 'kenya_safari_guides', label: 'Kenya safari guides' },
  { value: 'mountain_guides', label: 'Mountain guides' },
  { value: 'family_operations', label: 'Family and operations' }
];

export const GUIDE_TYPES: Option[] = [
  { value: 'safari', label: 'Safari' },
  { value: 'mountain', label: 'Mountain' },
  { value: 'photography', label: 'Photography' },
  { value: 'travel_designer', label: 'Travel designer' },
  { value: 'hospitality', label: 'Hospitality' },
  { value: 'family', label: 'Family' }
];

/** Safari, mountain and photography guides need a checked, unexpired licence (decision D5). */
export const FIELD_GUIDE_TYPES = ['safari', 'mountain', 'photography'];

export const BASED_IN: Option[] = [
  { value: 'Tanzania', label: 'Tanzania' },
  { value: 'Kenya', label: 'Kenya' }
];

export const CONSENT_SCOPES: Option[] = [
  { value: 'portrait', label: 'Portrait' },
  { value: 'video', label: 'Introduction film' },
  { value: 'licence', label: 'Licence' },
  { value: 'social_links', label: 'Social links' },
  { value: 'photos', label: 'Photos' }
];

export const DEFAULT_ISSUER = 'Ministry of Natural Resources and Tourism (MNRT)';

/** Offered first in the language picker; any other ISO 639-1 code can be typed. */
export const COMMON_LANGUAGES = ['en', 'sw', 'de', 'fr', 'it', 'es', 'nl', 'pt', 'zh', 'ja', 'ru', 'ar', 'pl', 'sv', 'da', 'no'];

const optionLabel = (options: Option[], value: string | null | undefined) =>
  options.find((o) => o.value === value)?.label ?? (value ? value.replace(/_/g, ' ') : '');

export const teamLabel = (value: string | null | undefined) => optionLabel(TEAMS, value);
export const guideTypeLabel = (value: string | null | undefined) => optionLabel(GUIDE_TYPES, value);

let languageNames: Intl.DisplayNames | null | undefined;
/** "de" → "German". Falls back to the code when the browser has no name for it. */
export const languageName = (code: string): string => {
  if (languageNames === undefined) {
    try {
      languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
    } catch {
      languageNames = null;
    }
  }
  try {
    const name = languageNames?.of(code);
    return name && name !== code ? name : code;
  } catch {
    return code;
  }
};

/** A two-letter ISO 639-1 code, as the API accepts. */
export const isLanguageCode = (code: string) => /^[a-z]{2}$/.test(code);

/** "Prince Charles" → "prince-charles", matching the slug check in the migration. */
export const slugify = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// ── Dates ───────────────────────────────────────────────────────────────

/** Today as YYYY-MM-DD in the editor's own timezone (what a date input shows). */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** A date column, or the date part of a timestamp, as a date input value. */
export const dateInput = (value: string | null | undefined) => (value ? String(value).slice(0, 10) : '');

/** "12 March 2027". Date-only values are read as calendar dates, never shifted by timezone. */
export const longDate = (value: string | null | undefined) => {
  if (!value) return '';
  const day = String(value).slice(0, 10);
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
};

/** "March 2027", for a month stored as its first day. */
export const monthLabel = (value: string | null | undefined) => {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
};

/** Whole days from today to a YYYY-MM-DD date (negative once it has passed). */
export const daysUntil = (value: string | null | undefined) => {
  if (!value) return null;
  const target = Date.parse(`${String(value).slice(0, 10)}T00:00:00Z`);
  const now = Date.parse(`${today()}T00:00:00Z`);
  if (Number.isNaN(target)) return null;
  return Math.round((target - now) / 86_400_000);
};

/** The list's licence column, in plain words. */
export const licenceStateText = (state: LicenceState | null | undefined, expiry: string | null | undefined) => {
  if (state === 'expiring') {
    const days = daysUntil(expiry);
    if (days === null) return 'Expires soon';
    if (days <= 0) return 'Expires today';
    return days === 1 ? 'Expires in 1 day' : `Expires in ${days} days`;
  }
  if (state === 'expired') return 'Expired';
  if (state === 'ok') return 'Checked';
  if (state === 'unverified') return 'Not checked';
  return 'None';
};

// ── The introduction film ───────────────────────────────────────────────

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** The 11-character id from any common YouTube link (watch, youtu.be, embed, shorts). */
export const youTubeId = (value: string): string | null => {
  const raw = value.trim();
  if (!raw) return null;
  if (YOUTUBE_ID.test(raw)) return raw;
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^(www|m|music)\./, '');
    let id = '';
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0] ?? '';
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v') ?? '';
      else id = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/)?.[1] ?? '';
    }
    return YOUTUBE_ID.test(id) ? id : null;
  } catch {
    return null;
  }
};

/** "12:47" or "1:02:05" → "PT12M47S" / "PT1H2M5S". Null when it is not a length. */
export const clockToIso = (value: string): string | null => {
  const raw = value.trim();
  const short = raw.match(/^(\d+):([0-5]\d)$/);
  const long = raw.match(/^(\d+):([0-5]\d):([0-5]\d)$/);
  let total = 0;
  if (long) total = Number(long[1]) * 3600 + Number(long[2]) * 60 + Number(long[3]);
  else if (short) total = Number(short[1]) * 60 + Number(short[2]);
  else return null;
  if (!total) return null;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s ? `${s}S` : ''}`;
};

/** "PT12M47S" → "12:47"; "PT1H2M5S" → "1:02:05". Empty when it cannot be read. */
export const isoToClock = (value: string | null | undefined): string => {
  const match = String(value ?? '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match || value === 'PT') return '';
  const total = Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

// ── The form ────────────────────────────────────────────────────────────

export type CredentialRow = { key: string; title: string; issuer: string; year: string; verified: boolean };
export type QaRow = { key: string; question: string; answer: string };

export type GuideForm = {
  name: string;
  slug: string;
  first_name: string;
  role: string;
  team: string;
  guide_types: string[];
  based_in: string;
  base_place: string;
  regions: string[];
  languages: string[];
  guiding_since_year: string;
  quote: string;
  short_bio: string;
  is_family: boolean;
  family_relation: string;
  family_relation_directory: string;
  family_intro: string;
  parent_ids: string[];
  sibling_ids: string[];
  portrait_url: string;
  portrait_alt: string;
  hero_image_url: string;
  licence_title: string;
  licence_issuer: string;
  licence_last4: string;
  licence_expiry: string;
  licence_verified: boolean;
  licence_public_image_url: string;
  show_licence_button: boolean;
  other_credentials: CredentialRow[];
  intro_video_url: string;
  intro_video_upload_date: string;
  intro_video_length: string;
  intro_video_title: string;
  intro_video_description: string;
  intro_video_transcript: string;
  intro_video_poster_url: string;
  story: string;
  signature_moment: string;
  qa: QaRow[];
  related_tour_ids: string[];
  related_destination_ids: string[];
  publication_consent_on: string;
  consent_scope: string[];
  consent_note: string;
  same_as: string[];
  seo_title: string;
  seo_description: string;
  display_order: string;
  is_featured: boolean;
  last_reviewed: string;
  status: GuideStatus;
};

const key = () => crypto.randomUUID();
const str = (value: unknown) => (value === null || value === undefined ? '' : String(value));
const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

export const emptyForm = (): GuideForm => ({
  name: '',
  slug: '',
  first_name: '',
  role: '',
  team: '',
  guide_types: [],
  based_in: '',
  base_place: '',
  regions: [],
  languages: [],
  guiding_since_year: '',
  quote: '',
  short_bio: '',
  is_family: false,
  family_relation: '',
  family_relation_directory: '',
  family_intro: '',
  parent_ids: [],
  sibling_ids: [],
  portrait_url: '',
  portrait_alt: '',
  hero_image_url: '',
  licence_title: '',
  licence_issuer: DEFAULT_ISSUER,
  licence_last4: '',
  licence_expiry: '',
  licence_verified: false,
  licence_public_image_url: '',
  show_licence_button: false,
  other_credentials: [],
  intro_video_url: '',
  intro_video_upload_date: '',
  intro_video_length: '',
  intro_video_title: '',
  intro_video_description: '',
  intro_video_transcript: '',
  intro_video_poster_url: '',
  story: '',
  signature_moment: '',
  qa: [],
  related_tour_ids: [],
  related_destination_ids: [],
  publication_consent_on: '',
  consent_scope: [],
  consent_note: '',
  same_as: [],
  seo_title: '',
  seo_description: '',
  display_order: '0',
  is_featured: false,
  last_reviewed: '',
  status: 'draft'
});

/** A saved guide as form values. Nothing is filled in that the record does not hold. */
export const formFrom = (g: AdminGuide): GuideForm => ({
  name: str(g.name),
  slug: str(g.slug),
  first_name: str(g.first_name),
  role: str(g.role),
  team: str(g.team),
  guide_types: list(g.guide_types),
  based_in: str(g.based_in),
  base_place: str(g.base_place),
  regions: list(g.regions),
  languages: list(g.languages),
  guiding_since_year: str(g.guiding_since_year),
  quote: str(g.quote),
  short_bio: str(g.short_bio),
  is_family: Boolean(g.is_family),
  family_relation: str(g.family_relation),
  family_relation_directory: str(g.family_relation_directory),
  family_intro: str(g.family_intro),
  parent_ids: list(g.parent_ids),
  sibling_ids: list(g.sibling_ids),
  portrait_url: str(g.portrait_url),
  portrait_alt: str(g.portrait_alt),
  hero_image_url: str(g.hero_image_url),
  licence_title: str(g.licence_title),
  licence_issuer: str(g.licence_issuer),
  licence_last4: str(g.licence_last4),
  licence_expiry: dateInput(g.licence_expiry),
  licence_verified: Boolean(g.licence_verified),
  licence_public_image_url: str(g.licence_public_image_url),
  show_licence_button: Boolean(g.show_licence_button),
  other_credentials: (Array.isArray(g.other_credentials) ? g.other_credentials : []).map((c) => ({
    key: key(),
    title: str(c?.title),
    issuer: str(c?.issuer),
    year: str(c?.year),
    verified: Boolean(c?.verified)
  })),
  intro_video_url: str(g.intro_video_url),
  intro_video_upload_date: dateInput(g.intro_video_upload_date),
  intro_video_length: isoToClock(g.intro_video_duration),
  intro_video_title: str(g.intro_video_title),
  intro_video_description: str(g.intro_video_description),
  intro_video_transcript: str(g.intro_video_transcript),
  intro_video_poster_url: str(g.intro_video_poster_url),
  story: str(g.story),
  signature_moment: str(g.signature_moment),
  qa: (Array.isArray(g.qa) ? g.qa : []).map((q) => ({ key: key(), question: str(q?.question), answer: str(q?.answer) })),
  related_tour_ids: list(g.related_tour_ids),
  related_destination_ids: list(g.related_destination_ids),
  publication_consent_on: dateInput(g.publication_consent_on),
  consent_scope: list(g.consent_scope),
  consent_note: str(g.consent_note),
  same_as: list(g.same_as),
  seo_title: str(g.seo_title),
  seo_description: str(g.seo_description),
  display_order: str(g.display_order ?? 0),
  is_featured: Boolean(g.is_featured),
  last_reviewed: dateInput(g.last_reviewed),
  status: g.status ?? 'draft'
});

const text = (value: string) => value.trim() || null;
/** Rich text that holds no words ("<p></p>") is saved as nothing. */
const html = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const words = trimmed.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  return words || /<img\b/i.test(trimmed) ? trimmed : null;
};
const int = (value: string | number | null | undefined) => {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) ? n : null;
};
const unique = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))];
const ordered = (values: string[], options: Option[]) => options.map((o) => o.value).filter((v) => values.includes(v));

/** The licence fields whose change clears "Checked against the original". */
export const licenceKey = (form: Pick<GuideForm, 'licence_title' | 'licence_issuer' | 'licence_last4' | 'licence_expiry'>) =>
  JSON.stringify([form.licence_title.trim(), form.licence_issuer.trim(), form.licence_last4.trim(), form.licence_expiry]);

export const LICENCE_FIELDS = ['licence_title', 'licence_issuer', 'licence_last4', 'licence_expiry'];

/**
 * The form as the columns the API stores. `status` and `licence_verified` are
 * left out: the page decides when to send them (see changedFields).
 */
export const toPayload = (form: GuideForm): Record<string, unknown> => {
  const videoUrl = form.intro_video_url.trim();
  return {
    name: form.name.trim(),
    slug: form.slug.trim(),
    first_name: text(form.first_name),
    role: text(form.role),
    team: form.team || null,
    guide_types: ordered(form.guide_types, GUIDE_TYPES),
    based_in: form.based_in || null,
    base_place: text(form.base_place),
    regions: unique(form.regions),
    languages: unique(form.languages.map((c) => c.toLowerCase())),
    guiding_since_year: int(form.guiding_since_year),
    quote: text(form.quote),
    short_bio: text(form.short_bio),
    is_family: form.is_family,
    family_relation: text(form.family_relation),
    family_relation_directory: text(form.family_relation_directory),
    family_intro: text(form.family_intro),
    parent_ids: unique(form.parent_ids),
    sibling_ids: unique(form.sibling_ids),
    portrait_url: text(form.portrait_url),
    portrait_alt: text(form.portrait_alt),
    hero_image_url: text(form.hero_image_url),
    licence_title: text(form.licence_title),
    licence_issuer: text(form.licence_issuer),
    licence_last4: text(form.licence_last4),
    licence_expiry: form.licence_expiry || null,
    licence_public_image_url: text(form.licence_public_image_url),
    show_licence_button: form.show_licence_button,
    other_credentials: form.other_credentials
      .filter((c) => c.title.trim() || c.issuer.trim() || String(c.year ?? '').trim())
      .map((c) => ({ title: c.title.trim(), issuer: c.issuer.trim() || null, year: int(c.year), verified: c.verified })),
    intro_video_url: videoUrl || null,
    intro_video_id: videoUrl ? youTubeId(videoUrl) : null,
    intro_video_upload_date: form.intro_video_upload_date || null,
    intro_video_duration: form.intro_video_length.trim() ? clockToIso(form.intro_video_length) : null,
    intro_video_title: text(form.intro_video_title),
    intro_video_description: text(form.intro_video_description),
    intro_video_transcript: text(form.intro_video_transcript),
    intro_video_poster_url: text(form.intro_video_poster_url),
    story: html(form.story),
    signature_moment: html(form.signature_moment),
    qa: form.qa
      .filter((q) => q.question.trim() || q.answer.trim())
      .map((q) => ({ question: q.question.trim(), answer: q.answer.trim() })),
    related_tour_ids: unique(form.related_tour_ids),
    related_destination_ids: unique(form.related_destination_ids),
    publication_consent_on: form.publication_consent_on || null,
    consent_scope: ordered(form.consent_scope, CONSENT_SCOPES),
    consent_note: text(form.consent_note),
    same_as: unique(form.same_as),
    seo_title: text(form.seo_title),
    seo_description: text(form.seo_description),
    display_order: int(form.display_order) ?? 0,
    is_featured: form.is_featured,
    last_reviewed: form.last_reviewed || null
  };
};

/** Only the columns that differ from what was loaded. */
export const changedFields = (saved: Record<string, unknown>, current: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(current).filter(([k, v]) => JSON.stringify(saved[k]) !== JSON.stringify(v)));

/** Form state for the unsaved-changes check: blanks and missing values are the same thing. */
export const snapshot = (value: unknown) =>
  JSON.stringify(value, (k, item) =>
    k === 'key' ? undefined : item === null || item === undefined || item === '' ? undefined : typeof item === 'number' ? String(item) : item
  );

// ── Checks ──────────────────────────────────────────────────────────────

export type Issue = { field: string; section: string; message: string };

export const isWebUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
};

/** What the form itself gets wrong, before anything is sent. */
export const validate = (form: GuideForm): Issue[] => {
  const issues: Issue[] = [];
  const add = (field: string, section: string, message: string) => issues.push({ field, section, message });

  if (form.name.trim().length < 2) add('name', 'about', 'Enter the guide’s full name.');
  if (!SLUG_PATTERN.test(form.slug.trim())) add('slug', 'about', 'The page address may use only lowercase letters, numbers and single hyphens.');
  const year = String(form.guiding_since_year ?? '').trim();
  if (year && (!/^\d{4}$/.test(year) || Number(year) < 1950 || Number(year) > 2100)) add('guiding_since_year', 'about', 'Guiding since must be a year between 1950 and 2100.');
  if (form.short_bio.trim().length > 220) add('short_bio', 'about', 'The short bio must be 220 characters or fewer.');

  const last4 = form.licence_last4.trim();
  if (last4 && !/^[A-Za-z0-9]{4}$/.test(last4)) add('licence_last4', 'licence', 'Last 4 digits shown must be exactly 4 letters or numbers.');
  form.other_credentials.forEach((c) => {
    if (!c.title.trim() && (c.issuer.trim() || String(c.year ?? '').trim())) add('other_credentials', 'licence', 'Each other credential needs a title.');
    const y = String(c.year ?? '').trim();
    if (y && (!/^\d{4}$/.test(y) || Number(y) < 1950 || Number(y) > 2100)) add('other_credentials', 'licence', `“${c.title || 'Credential'}”: the year must be four digits.`);
  });

  const video = form.intro_video_url.trim();
  if (video && !youTubeId(video)) add('intro_video_url', 'film', 'Paste a YouTube link (youtube.com/watch?v=… or youtu.be/…).');
  if (video && !form.intro_video_upload_date) add('intro_video_upload_date', 'film', 'Enter the film’s upload date as shown on YouTube.');
  if (form.intro_video_length.trim() && !clockToIso(form.intro_video_length)) add('intro_video_length', 'film', 'Enter the film’s length as m:ss or h:mm:ss, for example 2:33.');
  else if (video && !form.intro_video_length.trim()) add('intro_video_length', 'film', 'Enter the film’s length as shown on YouTube.');

  form.qa.forEach((q) => {
    if (Boolean(q.question.trim()) !== Boolean(q.answer.trim())) add('qa', 'qa', 'Each question needs an answer, and each answer a question.');
  });

  form.same_as.forEach((url) => {
    if (!isWebUrl(url.trim())) add('same_as', 'links', `“${url}” is not a web address.`);
  });

  if (String(form.display_order ?? '').trim() && int(form.display_order) === null) add('display_order', 'page', 'Display order must be a whole number.');

  return issues.filter((issue, i, all) => all.findIndex((x) => x.message === issue.message) === i);
};

export const isFieldGuide = (types: string[]) => types.some((t) => FIELD_GUIDE_TYPES.includes(t));

/**
 * What would stop this profile from going public, from the form as it stands.
 * The same rules as the server's publish check and the guides_public view.
 * `verified` is whether the licence will count as checked after saving.
 */
export const publishBlockers = (form: GuideForm, verified: boolean): string[] => {
  const blockers: string[] = [];
  if (!form.portrait_url.trim()) blockers.push('Add a portrait.');
  if (!form.publication_consent_on) blockers.push('Record the date the guide agreed to be published (Consent).');
  if (!form.consent_scope.includes('portrait')) blockers.push('The guide’s consent must cover the portrait (Consent).');
  if (isFieldGuide(form.guide_types)) {
    if (!form.licence_title.trim()) blockers.push('Add the licence title, exactly as printed.');
    if (!form.licence_issuer.trim()) blockers.push('Add who issued the licence.');
    if (!form.licence_expiry) blockers.push('Add the date the licence is valid until.');
    else if (form.licence_expiry < today()) blockers.push('The licence has expired. Enter the renewed licence.');
    if (!verified) blockers.push('The licence must be checked against the original by a super admin or admin.');
    if (!form.consent_scope.includes('licence')) blockers.push('The guide’s consent must cover the licence (Consent).');
  }
  return blockers;
};

/** Where each kind of record named in a "former guide" check is edited. */
export const mentionHref = (table: string, id: string): string => {
  if (table === 'blog_posts') return `/admin/blog/${id}/edit`;
  if (table === 'testimonials') return '/admin/testimonials';
  if (table === 'gallery_images') return '/admin/gallery';
  if (table === 'guides') return `/admin/guides/${id}`;
  return '';
};

export const mentionTable = (table: string): string =>
  ({
    testimonials: 'Guest review or film',
    gallery_images: 'Gallery photo',
    blog_posts: 'Blog post',
    content_translations: 'Translation',
    guides: 'Guide'
  })[table] ?? table.replace(/_/g, ' ');

/** The signed-in admin's role, as the login stored it. A hint for the UI only: the API decides. */
export const adminRole = (): string => {
  try {
    const user = JSON.parse(localStorage.getItem('admin_user') ?? 'null') as { role?: string } | null;
    return user?.role ?? '';
  } catch {
    return '';
  }
};

export const isAdminRole = (role: string) => role === 'super_admin' || role === 'admin';
