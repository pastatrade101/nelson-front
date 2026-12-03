import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import type { TravelStyle } from '$lib/types';
import { cachedJson } from '$lib/cache';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

/**
 * The travel styles index, server-rendered.
 *
 * Was an onMount fetch, so the grid — and every link into the style pages —
 * existed only after hydration. Crawlers saw an empty section, which left the
 * style pages with no internal links despite sitting in the sitemap.
 */
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  try {
    const body = await cachedJson<{ data?: { items?: TravelStyle[] } }>(
      '/api/travel-styles?status=published&limit=100',
      fetch
    );
    // The CMS order (Great Migration first, Day Safaris last), whatever order the API returns.
    const styles = [...(body?.data?.items ?? [])].sort(
      (a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) || String(a.name).localeCompare(String(b.name))
    );
    return withImageMeta(fetch, { styles, loadFailed: false });
  } catch {
    // fall through to the error state
  }
  return { styles: [] as TravelStyle[], loadFailed: true };
};
