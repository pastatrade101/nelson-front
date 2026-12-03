import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import type { Tour } from '$lib/types';
import { cachedJson } from '$lib/cache';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

// SSR-load the itineraries so the grid is in the initial HTML instead of a
// client-side fetch after hydration (which showed "Loading itineraries…" first).
// Filtering/sorting stays client-side and reactive over this list.
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  try {
    const body = await cachedJson<{ data?: { items?: Tour[] } }>('/api/tours?status=published&limit=100', fetch);
    return withImageMeta(fetch, { tours: body?.data?.items ?? [], loadError: false });
  } catch {
    // fall through to the error state below
  }
  return { tours: [] as Tour[], loadError: true };
};
