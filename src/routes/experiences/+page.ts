import type { PageLoad } from './$types';
import { cachedJson } from '$lib/cache';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

// SSR-load the experience categories so the grid is in the initial HTML.
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  try {
    const body = await cachedJson<{ data?: { items?: Array<Record<string, unknown>> } }>('/api/categories?status=published&limit=100', fetch);
    return { categories: body?.data?.items ?? [] };
  } catch {
    // fall through — empty grid
  }
  return { categories: [] as Array<Record<string, unknown>> };
};
