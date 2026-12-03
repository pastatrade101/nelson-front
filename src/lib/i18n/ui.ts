import { derived, get, writable } from 'svelte/store';
import en from '../locales/en.json';
import { DEFAULT_LOCALE, LOCALE_TAGS, isKnownLocale, localizeUrl, type KnownLocale } from './locale';

/**
 * What the site itself says: buttons, menus, labels, form text, errors. It
 * ships with the build (src/lib/locales/*.json); CMS records are translated in
 * the database instead and arrive already translated from the API.
 *
 * English is always loaded and is the fallback for any key a language lacks.
 * Another language's dictionary is loaded on demand (the root layout awaits it
 * before the page renders), so an English visitor never downloads the others.
 */
export type Dictionary = Record<string, string>;
export type Params = Record<string, string | number | null | undefined>;

let loaders: Record<string, () => Promise<Dictionary>> = {};
try {
  // The build replaces this call with the list of locale files.
  loaders = import.meta.glob<Dictionary>(['../locales/*.json', '!../locales/en.json'], { import: 'default' });
} catch {
  // Plain Node (the unit tests): English only.
}
const dictionaries: Partial<Record<KnownLocale, Dictionary>> = { en: en as Dictionary };

/** Loads a language's dictionary once; resolves at once when it is already here. */
export const loadDictionary = async (lang: string): Promise<void> => {
  if (!isKnownLocale(lang) || dictionaries[lang]) return;
  const load = loaders[`../locales/${lang}.json`];
  if (!load) return;
  try {
    dictionaries[lang] = await load();
  } catch {
    // The page then speaks English rather than failing.
  }
};

/**
 * The language of the page being rendered. Set by the root layout as it
 * renders, before anything below it. A server render is synchronous, so two
 * visitors' pages never share it mid-render; load functions, which are async,
 * must not read it: they take the language from `localeFromPath(url.pathname)`.
 */
export const locale = writable<KnownLocale>(DEFAULT_LOCALE);

const plurals = new Map<string, Intl.PluralRules>();
const pluralOf = (lang: KnownLocale, count: number): string => {
  let rules = plurals.get(lang);
  if (!rules) {
    rules = new Intl.PluralRules(LOCALE_TAGS[lang]);
    plurals.set(lang, rules);
  }
  return rules.select(count);
};

const fill = (text: string, params?: Params): string =>
  params ? text.replace(/\{(\w+)\}/g, (match, name: string) => (params[name] === undefined || params[name] === null ? match : String(params[name]))) : text;

/**
 * The text for `key` in `lang`, with {name} placeholders filled from `params`.
 * With a numeric `count`, `key.one` / `key.other` (and `key.few`, `key.many`
 * where a language has them) are chosen by the language's plural rules.
 * Falls back to English, then to the key itself, so a gap shows in review
 * instead of rendering blank.
 */
export const translateIn = (lang: string, key: string, params?: Params): string => {
  const code: KnownLocale = isKnownLocale(lang) ? lang : DEFAULT_LOCALE;
  const own = dictionaries[code] ?? {};
  const base = dictionaries.en as Dictionary;
  let chosen = key;
  if (params && typeof params.count === 'number') {
    const form = `${key}.${pluralOf(code, params.count)}`;
    const other = `${key}.other`;
    chosen = own[form] !== undefined || base[form] !== undefined ? form : own[other] !== undefined || base[other] !== undefined ? other : key;
  }
  return fill(own[chosen] ?? base[chosen] ?? chosen, params);
};

/**
 * For plain .ts helpers called while a page renders (a label, a breadcrumb):
 * the text in the language of the page being rendered. Never call it from a
 * load function, which is async: pass the language in and use translateIn.
 */
export const tr = (key: string, params?: Params): string => translateIn(get(locale), key, params);

/**
 * Short site-wide settings the CMS holds as one English text (the tagline, the
 * brand statement). When the text is one the dictionary knows (a `site_text.*`
 * key with exactly that English), the page's language gets its translation;
 * anything an editor has since rewritten shows as written.
 */
let siteTexts: Map<string, string> | null = null;
export const siteTextIn = (lang: string, english: string | null | undefined): string => {
  const text = String(english ?? '');
  siteTexts ??= new Map(Object.entries(en as Dictionary).filter(([key]) => key.startsWith('site_text.')).map(([key, value]) => [value.trim(), key]));
  const key = siteTexts.get(text.trim());
  return key ? translateIn(lang, key) : text;
};
/** siteTextIn for the page being rendered; see `tr` for where it may be called. */
export const siteTextNow = (english: string | null | undefined): string => siteTextIn(get(locale), english);
/** `{$siteText(settings.tagline)}` */
export const siteText = derived(locale, ($locale) => (english: string | null | undefined) => siteTextIn($locale, english));

/** English country names the records use, by ISO code, for Intl.DisplayNames. */
const COUNTRY_CODES: Record<string, string> = { tanzania: 'TZ', kenya: 'KE', uganda: 'UG', rwanda: 'RW', zambia: 'ZM', mozambique: 'MZ' };
/** A country as the records name it ("Tanzania"), in a language ("Tansania"); anything else as it is. */
export const countryNameIn = (lang: string, name: string | null | undefined): string => {
  const text = String(name ?? '');
  const code = COUNTRY_CODES[text.trim().toLowerCase()];
  if (!code || !isKnownLocale(lang) || lang === DEFAULT_LOCALE) return text;
  try {
    return new Intl.DisplayNames([LOCALE_TAGS[lang]], { type: 'region' }).of(code) ?? text;
  } catch {
    return text;
  }
};
/** `{$countryName(destination.country)}` */
export const countryName = derived(locale, ($locale) => (name: string | null | undefined) => countryNameIn($locale, name));

/** Quotation marks as each language writes them. */
const QUOTES: Record<string, [string, string]> = {
  en: ['“', '”'],
  sw: ['“', '”'],
  de: ['„', '“'],
  fr: ['« ', ' »'],
  es: ['«', '»'],
  it: ['«', '»']
};
/**
 * Words quoted the language's way: “…” in English, „…“ in German, « … » in
 * French. Text that already arrives wrapped in quotation marks is not wrapped twice.
 */
export const quotedIn = (lang: string, text: string | null | undefined): string => {
  let value = String(text ?? '').trim();
  if (!value) return '';
  if (/^["“„«]/.test(value) && /["”“»]$/.test(value)) value = value.replace(/^["“„«][\s  ]*/, '').replace(/[\s  ]*["”“»]$/, '');
  const [open, close] = QUOTES[lang] ?? QUOTES[DEFAULT_LOCALE];
  return `${open}${value}${close}`;
};
/** `{$quoted(review.message)}` */
export const quoted = derived(locale, ($locale) => (text: string | null | undefined) => quotedIn($locale, text));

/** `$t('cta.plan_my_trip')`, `$t('tour.nights', { count: 6 })`. */
export const t = derived(locale, ($locale) => (key: string, params?: Params) => translateIn($locale, key, params));

/** `href={$lh('/tours')}`: an in-site address in the page's language. */
export const lh = derived(locale, ($locale) => (href: string) => localizeUrl(href, $locale));

/** The page language's full tag (en-GB, sw-TZ, …) for Intl and `lang` attributes. */
export const localeTag = derived(locale, ($locale) => LOCALE_TAGS[$locale]);

const toDate = (value: Date | string | number): Date => (value instanceof Date ? value : new Date(value));

/** Dates, numbers and month names in a language. */
export const formatterFor = (lang: string) => {
  const tag = LOCALE_TAGS[isKnownLocale(lang) ? lang : DEFAULT_LOCALE];
  return {
    date: (value: Date | string | number, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => {
      const date = toDate(value);
      return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(tag, options).format(date);
    },
    number: (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(tag, options).format(value),
    /** 0 = January. */
    month: (index: number, style: 'long' | 'short' | 'narrow' = 'long') =>
      new Intl.DateTimeFormat(tag, { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2026, index, 15))),
    list: (items: string[], type: 'conjunction' | 'disjunction' = 'conjunction') => new Intl.ListFormat(tag, { style: 'long', type }).format(items)
  };
};

/** `$fmt.date(tour.updated_at)`, `$fmt.month(5)`, `$fmt.list(['Serengeti', 'Ngorongoro'])`. */
export const fmt = derived(locale, ($locale) => formatterFor($locale));
