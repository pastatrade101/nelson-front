import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import type { BlogPost } from '$lib/types';
import { cachedJson } from '$lib/cache';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

// SSR-load the journal posts so the index grid is in the initial HTML.
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  try {
    const body = await cachedJson<{ data?: { items?: BlogPost[] } }>('/api/blog', fetch);
    return withImageMeta(fetch, { posts: body?.data?.items ?? [], loadFailed: false });
  } catch {
    // fall through to the error state
  }
  return { posts: [] as BlogPost[], loadFailed: true };
};
