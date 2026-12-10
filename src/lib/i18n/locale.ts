/**
 * How a language is carried in an address. The one place that knows it.
 *
 * English, the main language, keeps every existing address unprefixed; each
 * other language lives under its own prefix:
 *
 *   English   /tours/serengeti-migration
 *   Kiswahili /sw/tours/serengeti-migration
 *
 * Nothing already indexed moves. /en/... still works and 301s to the
 * unprefixed address, so English has one canonical form.
 */

/**
 * The languages routing recognises in a path. The `languages` table decides
 * which are switched on (hooks.server.ts redirects a switched-off one to
 * English); this list exists because routing must know what is a prefix
 * before any request is made.
 */
export const KNOWN_LOCALES = ['en', 'sw', 'de', 'fr', 'es', 'it'] as const;
export type KnownLocale = (typeof KNOWN_LOCALES)[number];

/** Served without a prefix. Mirrors languages.is_default. */
export const DEFAULT_LOCALE: KnownLocale = 'en';

/** The full tag for dates, numbers and `lang` attributes. Mirrors languages.locale. */
export const LOCALE_TAGS: Record<KnownLocale, string> = {
  en: 'en-GB',
  sw: 'sw-TZ',
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT'
};

const LOCALE_PREFIX = new RegExp(`^/(${KNOWN_LOCALES.join('|')})(?=/|$)`, 'i');

export const isKnownLocale = (value: unknown): value is KnownLocale =>
  typeof value === 'string' && (KNOWN_LOCALES as readonly string[]).includes(value);

/** The language a path is in: its prefix, or English when it has none. */
export const localeFromPath = (pathname: string): KnownLocale => {
  const match = LOCALE_PREFIX.exec(pathname);
  return match ? (match[1].toLowerCase() as KnownLocale) : DEFAULT_LOCALE;
};

/** Whether the path starts with a language prefix (/en/... included). */
export const hasLocalePrefix = (pathname: string): boolean => LOCALE_PREFIX.test(pathname);

/** The path without its language prefix: what the routes match. */
export const stripLocale = (pathname: string): string => {
  const stripped = pathname.replace(LOCALE_PREFIX, '');
  return stripped.startsWith('/') ? stripped : `/${stripped}`;
};

/** Addresses that are never in another language: the CMS, the API, build files, files. */
const NEVER_LOCALIZED = /^\/(?:admin|api|_app|uploads|images|files|yt-poster|sitemaps?|robots\.txt|llms\.txt)(?:[/.]|$)/i;
const LOOKS_LIKE_FILE = /\.[a-z0-9]{2,8}$/i;

/** A page path in `locale`: the switcher, hreflang and every in-site link use it. */
export const localizeHref = (pathname: string, locale: string): string => {
  const base = stripLocale(pathname);
  if (locale === DEFAULT_LOCALE || !isKnownLocale(locale)) return base;
  if (NEVER_LOCALIZED.test(base) || LOOKS_LIKE_FILE.test(base)) return base;
  return base === '/' ? `/${locale}` : `/${locale}${base}`;
};

/**
 * localizeHref for any link: keeps ?query and #hash; leaves external,
 * protocol-relative, mailto/tel and in-page (#) links alone.
 */
export const localizeUrl = (href: string, locale: string): string => {
  if (!href || !href.startsWith('/') || href.startsWith('//')) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  return localizeHref(path, locale) + (cut === -1 ? '' : href.slice(cut));
};

/**
 * An API address with ?locale= added, for reads in another language. English
 * is never sent (the API serves it by default, and the cache keys of English
 * reads stay exactly as they were). Adding it twice is harmless.
 */
export const withLocale = (apiUrl: string, locale: string): string => {
  if (locale === DEFAULT_LOCALE || !isKnownLocale(locale) || /[?&]locale=/.test(apiUrl)) return apiUrl;
  const hash = apiUrl.indexOf('#');
  const base = hash === -1 ? apiUrl : apiUrl.slice(0, hash);
  const tail = hash === -1 ? '' : apiUrl.slice(hash);
  return `${base}${base.includes('?') ? '&' : '?'}locale=${locale}${tail}`;
};

/**
 * The flag for a language, from the region of its tag (sw-TZ is Tanzania's).
 * Regional-indicator pairs: 'TZ' becomes U+1F1F9 U+1F1FF, one flag in most fonts.
 */
export const localeFlag = (tag: string): string => {
  const region = String(tag ?? '').split('-').pop()?.toUpperCase() ?? '';
  if (!/^[A-Z]{2}$/.test(region)) return '';
  return String.fromCodePoint(...[...region].map((char) => 0x1f1e6 + char.charCodeAt(0) - 65));
};

/**
 * The visitor's chosen language, kept between visits. The address carries the
 * language on its own; the cookie covers arriving without a prefix (typing the
 * domain, an old bookmark). No personal data; a year long; readable by the page.
 */
export const LOCALE_COOKIE = 'emnel_locale';

export const rememberLocale = (locale: string): void => {
  if (typeof document === 'undefined' || !isKnownLocale(locale)) return;
  document.cookie = `${LOCALE_COOKIE}=${locale};path=/;max-age=${60 * 60 * 24 * 365};SameSite=Lax`;
};

export const localeFromCookie = (cookieHeader: string | null | undefined): KnownLocale | null => {
  const match = new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]*)`).exec(cookieHeader ?? '');
  const value = match ? decodeURIComponent(match[1]) : '';
  return isKnownLocale(value) ? value : null;
};

/**
 * The address a link click should go to, so a visitor reading in Kiswahili
 * stays in Kiswahili: in-site page links get the page's prefix; anything else
 * (other sites, files, the CMS, links that already name a language) is left alone.
 */
export const localeNavigationHref = (href: string, pageUrl: string, locale: string, siteOrigin?: string): string => {
  if (!href || href.startsWith('#') || locale === DEFAULT_LOCALE || !isKnownLocale(locale)) return href;
  try {
    const page = new URL(pageUrl);
    const target = new URL(href, page);
    if (!['http:', 'https:'].includes(target.protocol)) return href;
    if (target.origin !== page.origin && target.origin !== siteOrigin) return href;
    if (hasLocalePrefix(target.pathname)) return href;
    const localized = localizeHref(target.pathname, locale);
    if (localized === target.pathname) return href;
    return localized + target.search + target.hash;
  } catch {
    return href;
  }
};

/**
 * A load function's fetch that reads the API in `lang`: every GET of a
 * relative /api/... address gets ?locale=. Loads run on the server and in the
 * browser, so this is how both get translated records.
 *
 *   export const load = async ({ fetch: rawFetch, url }) => {
 *     const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
 */
export const localizedFetch = (fetchFn: typeof fetch, lang: string): typeof fetch =>
  ((input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    if (typeof input === 'string' && input.startsWith('/api/') && method === 'GET') return fetchFn(withLocale(input, lang), init);
    return fetchFn(input, init);
  }) as typeof fetch;
