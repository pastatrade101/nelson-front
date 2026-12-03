import type { PageLoad } from './$types';
import { cachedJson } from '$lib/cache';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

// SSR-load the published gallery so the grid is in the initial HTML (no flash),
// cached client-side for instant revisits.
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  try {
    const body = await cachedJson<{ data?: { items?: Array<Record<string, unknown>> } }>(
      '/api/gallery?status=published&limit=200',
      fetch
    );
    return { images: body?.data?.items ?? [] };
  } catch {
    return { images: [] as Array<Record<string, unknown>> };
  }
};
