// Which visitor a server-side API call is for.
//
// The API limits requests per address (3000 per 15 minutes). Every page render
// reaches it from the web container's one address, so unless each call names
// its visitor, the whole site shares a single visitor's limit: on 2026-12-03 a
// crawl used it up and every page that needs the API answered 503 for everyone.
// The browser's own calls already carry the address, because /api copies the
// request's headers, Caddy's X-Forwarded-For included.

/**
 * The visitor's address: the last X-Forwarded-For entry, which Caddy writes
 * from the connection (it drops whatever the client sent), else the socket's.
 * '' when neither is known.
 */
export function visitorAddress(headers: Headers, socketAddress: () => string): string {
  const forwarded = (headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .pop();
  if (forwarded) return forwarded;
  try {
    return socketAddress();
  } catch {
    return '';
  }
}

/** True for a call to the API: this site's own /api proxy, or the backend itself. */
export function isApiCall(target: URL, siteOrigin: string, backendOrigin: string): boolean {
  if (target.origin === siteOrigin) return target.pathname === '/api' || target.pathname.startsWith('/api/');
  return Boolean(backendOrigin) && target.origin === backendOrigin;
}
