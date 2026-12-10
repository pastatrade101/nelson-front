import type { Handle, HandleFetch } from '@sveltejs/kit';
import { env as privateEnv } from '$env/dynamic/private';
import { findRedirect, loadSitePages, type SitePage } from '$lib/siteIndex';
import { isApiCall, visitorAddress } from '$lib/visitor-address';
import { redirectFor, wwwRedirectFor } from '$lib/redirects';
import { withSafetyHeaders } from '$lib/response-headers';
import {
  DEFAULT_LOCALE,
  LOCALE_TAGS,
  hasLocalePrefix,
  localeFromCookie,
  localeFromPath,
  localizeHref,
  stripLocale,
  type KnownLocale
} from '$lib/i18n/locale';
import { isEnglishOnlyPath, isPrivateOrUtilityPath } from '$lib/seo-policy';

/**
 * The languages switched on in the CMS (languages.enabled), re-read every few
 * minutes. A language that is off has no pages: its addresses go to English.
 * When the list cannot be read, only English is assumed.
 */
const LANGUAGES_TTL = 5 * 60 * 1000;
let languagesCache: { codes: string[]; until: number } | null = null;
let languagesPending: Promise<string[]> | null = null;

const enabledLocales = (fetchFn: typeof fetch): Promise<string[]> => {
  if (languagesCache && Date.now() < languagesCache.until) return Promise.resolve(languagesCache.codes);
  languagesPending ??= fetchFn('/api/translations/languages')
    .then(async (response) => {
      if (!response.ok) throw new Error(String(response.status));
      const body = (await response.json()) as { data?: Array<{ code?: string; enabled?: boolean }> };
      const codes = (body.data ?? []).filter((row) => row.enabled !== false && row.code).map((row) => String(row.code));
      languagesCache = { codes, until: Date.now() + LANGUAGES_TTL };
      return codes;
    })
    .catch(() => {
      languagesCache = { codes: [DEFAULT_LOCALE], until: Date.now() + 60 * 1000 };
      return languagesCache.codes;
    })
    .finally(() => {
      languagesPending = null;
    });
  return languagesPending;
};

const moved = (location: string, status: 301 | 302 = 301) => new Response(null, { status, headers: { location } });

/**
 * A safety net for addresses that 404.
 *
 * Old links, mistyped slugs and addresses copied out of chatbot answers
 * (`/tanzania-family-safari?utm_source=chatgpt.com`) all reach the site from
 * outside, where nobody can fix the link. When such a request would 404 and its
 * slug names exactly one published page, it is sent there with a 301, so both
 * the visitor and any search ranking the old address earned land on the real
 * page. Everything else — and every request that did not 404 — is untouched.
 */

// Published pages change rarely; reading five lists on every stray request
// would not be worth it. A failed read is retried after a minute instead.
const TTL = 10 * 60 * 1000;
const RETRY_TTL = 60 * 1000;
let cached: { pages: SitePage[]; until: number } | null = null;
let pending: Promise<SitePage[]> | null = null;

const sitePages = (fetchFn: typeof fetch): Promise<SitePage[]> => {
  if (cached && Date.now() < cached.until) return Promise.resolve(cached.pages);
  pending ??= loadSitePages(fetchFn)
    .then(({ pages, complete }) => {
      cached = { pages, until: Date.now() + (complete ? TTL : RETRY_TTL) };
      return pages;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
};

// Admin screens, the API proxy and build assets are never redirected; nor is
// anything that looks like a file rather than a page (old .html addresses aside).
// Nor are the guides pages and video posters: a guide who is not published (or
// no longer) is an honest 404, never sent to a page that looks similar.
const isCandidate = (pathname: string): boolean => {
  const segments = pathname.split('/').filter(Boolean);
  if (!segments.length || segments.length > 2) return false;
  if (['admin', 'api', '_app', 'our-guides', 'yt-poster'].includes(segments[0].toLowerCase())) return false;
  const last = segments[segments.length - 1];
  return !last.includes('.') || /\.(?:html?|php|aspx?)$/i.test(last);
};

const route: Handle = async ({ event, resolve }) => {
  // One domain: the bare domain sends every page to www (canonicals and
  // sitemaps already use www).
  const www = wwwRedirectFor(event.url, event.request.method);
  if (www) return moved(www);

  const { method } = event.request;
  const readsPage = (method === 'GET' || method === 'HEAD') && !event.isDataRequest;
  const prefixed = hasLocalePrefix(event.url.pathname);
  const locale: KnownLocale = localeFromPath(event.url.pathname);
  // The address without its language: what the routes, redirects and rules know.
  const path = stripLocale(event.url.pathname);
  const search = event.url.search;

  if (readsPage && prefixed) {
    // English has one address, without a prefix; the CMS, the API and files
    // are never in another language.
    if (locale === DEFAULT_LOCALE || localizeHref(path, locale) === path) return moved(`${path}${search}`);
    // A language that is switched off has no pages yet.
    if (!(await enabledLocales(event.fetch)).includes(locale)) return moved(`${path}${search}`, 302);
  }

  // Arriving without a prefix (the bare domain, an old bookmark) after choosing
  // another language: back to that language. Choosing English in the language
  // menu stores "en", so English stays reachable. Crawlers carry no cookie.
  // English-only pages (Our Guides) have no other language to go back to.
  if (readsPage && !prefixed && !isPrivateOrUtilityPath(path) && !isEnglishOnlyPath(path) && !/^\/admin(\/|$)/.test(path)) {
    const remembered = localeFromCookie(event.request.headers.get('cookie'));
    if (remembered && remembered !== DEFAULT_LOCALE && (await enabledLocales(event.fetch)).includes(remembered)) {
      const target = localizeHref(path, remembered);
      if (target !== path) return moved(`${target}${search}`, 302);
    }
  }

  // Retired addresses go to their replacement, in the same language, even
  // where an old page remains.
  if (readsPage) {
    const replacement = redirectFor(path);
    if (replacement) return moved(`${localizeHref(replacement, locale)}${search}`);
  }

  // The page declares the language it is written in (English-only pages stay English).
  const response = await resolve(event, locale === DEFAULT_LOCALE || isEnglishOnlyPath(path)
    ? undefined
    : { transformPageChunk: ({ html }) => html.replace('<html lang="en"', `<html lang="${LOCALE_TAGS[locale]}"`) });

  if (response.status !== 404 || (method !== 'GET' && method !== 'HEAD')) return response;
  if (event.isDataRequest || event.isSubRequest || !isCandidate(path)) return response;

  let target: string | null = null;
  try {
    target = findRedirect(path, await sitePages(event.fetch));
  } catch {
    // Lookup trouble must never turn a 404 into a 500.
  }
  if (!target) return response;

  // The query string is kept as it arrived: campaign tags on a landing are
  // real analytics, and the destination page should still see them.
  return moved(`${localizeHref(target, locale)}${search}`);
};

// Every response, redirects included, leaves with the safety headers and the
// noindex rules for the CMS, private trip links and the API proxy.
export const handle: Handle = async (input) => withSafetyHeaders(await route(input), stripLocale(input.event.url.pathname));

const backendOrigin = (() => {
  try {
    return new URL(privateEnv.BACKEND_ORIGIN || 'http://127.0.0.1:5000').origin;
  } catch {
    return '';
  }
})();

// Each API call made while a page renders names the visitor it is for, so the
// API's per-address limit applies per visitor, not to the whole site at once
// (see $lib/visitor-address).
export const handleFetch: HandleFetch = async ({ event, request, fetch }) => {
  if (!request.headers.has('x-forwarded-for') && isApiCall(new URL(request.url), event.url.origin, backendOrigin)) {
    const address = visitorAddress(event.request.headers, () => event.getClientAddress());
    if (address) {
      try {
        request.headers.set('x-forwarded-for', address);
      } catch {
        const headers = new Headers(request.headers);
        headers.set('x-forwarded-for', address);
        request = new Request(request, { headers });
      }
    }
  }
  return fetch(request);
};
