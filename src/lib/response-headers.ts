// Headers every response carries, and the noindex rules for pages that must
// never become search results. The <meta name="robots"> tag only reaches
// crawlers that read HTML; a header also covers the CMS (rendered in the
// browser), JSON from the API proxy and redirects.

/** Personal trip links, forms and funnel steps: private to the traveller. */
const PRIVATE = /^\/(quote|trip|guest-details|booking|shortlist|enquiry)(\/|$)/i;
const ADMIN = /^\/admin(\/|$)/i;
const API = /^\/api(\/|$)/i;

/** The headers to set for a path. Values already on the response are kept, except where noted. */
export function safetyHeaders(pathname: string): { set: Record<string, string>; defaults: Record<string, string> } {
  const defaults: Record<string, string> = {
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin'
  };
  const set: Record<string, string> = {};
  if (ADMIN.test(pathname)) {
    set['x-robots-tag'] = 'noindex, nofollow';
    set['cache-control'] = 'no-store';
  } else if (PRIVATE.test(pathname)) {
    // A token in the address must not leak to other sites as a referrer.
    set['x-robots-tag'] = 'noindex, nofollow';
    set['referrer-policy'] = 'no-referrer';
    set['cache-control'] = 'no-store';
  } else if (API.test(pathname)) {
    // Data, not pages. Caching stays as the API sent it.
    set['x-robots-tag'] = 'noindex';
  }
  return { set, defaults };
}

/**
 * The response with its safety headers. A response whose headers are
 * immutable (one passed straight through from fetch) is copied first.
 */
export function withSafetyHeaders(response: Response, pathname: string): Response {
  const { set, defaults } = safetyHeaders(pathname);
  const apply = (headers: Headers) => {
    for (const [key, value] of Object.entries(defaults)) if (!headers.has(key)) headers.set(key, value);
    for (const [key, value] of Object.entries(set)) headers.set(key, value);
  };
  try {
    apply(response.headers);
    return response;
  } catch {
    const copy = new Response(response.body, response);
    apply(copy.headers);
    return copy;
  }
}
