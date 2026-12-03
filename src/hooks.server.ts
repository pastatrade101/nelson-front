import type { Handle, HandleFetch } from '@sveltejs/kit';
import { env as privateEnv } from '$env/dynamic/private';
import { findRedirect, loadSitePages, type SitePage } from '$lib/siteIndex';
import { isApiCall, visitorAddress } from '$lib/visitor-address';
import { redirectFor, wwwRedirectFor } from '$lib/redirects';
import { withSafetyHeaders } from '$lib/response-headers';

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
const isCandidate = (pathname: string): boolean => {
  const segments = pathname.split('/').filter(Boolean);
  if (!segments.length || segments.length > 2) return false;
  if (['admin', 'api', '_app'].includes(segments[0].toLowerCase())) return false;
  const last = segments[segments.length - 1];
  return !last.includes('.') || /\.(?:html?|php|aspx?)$/i.test(last);
};

const route: Handle = async ({ event, resolve }) => {
  // One domain: the bare domain sends every page to www (canonicals and
  // sitemaps already use www).
  const www = wwwRedirectFor(event.url, event.request.method);
  if (www) return new Response(null, { status: 301, headers: { location: www } });

  // Retired addresses go to their replacement, even where an old page remains.
  if (event.request.method === 'GET' || event.request.method === 'HEAD') {
    const moved = event.isDataRequest ? null : redirectFor(event.url.pathname);
    if (moved) return new Response(null, { status: 301, headers: { location: `${moved}${event.url.search}` } });
  }

  const response = await resolve(event);

  const { method } = event.request;
  if (response.status !== 404 || (method !== 'GET' && method !== 'HEAD')) return response;
  if (event.isDataRequest || event.isSubRequest || !isCandidate(event.url.pathname)) return response;

  let target: string | null = null;
  try {
    target = findRedirect(event.url.pathname, await sitePages(event.fetch));
  } catch {
    // Lookup trouble must never turn a 404 into a 500.
  }
  if (!target) return response;

  // The query string is kept as it arrived: campaign tags on a landing are
  // real analytics, and the destination page should still see them.
  return new Response(null, { status: 301, headers: { location: `${target}${event.url.search}` } });
};

// Every response, redirects included, leaves with the safety headers and the
// noindex rules for the CMS, private trip links and the API proxy.
export const handle: Handle = async (input) => withSafetyHeaders(await route(input), input.event.url.pathname);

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
