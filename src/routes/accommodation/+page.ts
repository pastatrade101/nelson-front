import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import type { Lodge } from '$lib/types';
import { cachedJson } from '$lib/cache';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

// SSR-load the lodges so the accommodation grid is in the initial HTML rather
// than a client-side fetch after hydration. Filtering/sorting stays client-side.
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  try {
    const body = await cachedJson<{ data?: { items?: Lodge[] } }>('/api/lodges?status=published&limit=200', fetch);
    return withImageMeta(fetch, { lodges: body?.data?.items ?? [], loadFailed: false });
  } catch {
    // fall through to the error state
  }
  return { lodges: [] as Lodge[], loadFailed: true };
};
