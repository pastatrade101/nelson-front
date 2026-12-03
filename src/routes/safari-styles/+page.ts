import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import { cachedJson } from '$lib/cache';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

// SSR-load the categories (styles), tours (for per-style stats) and destinations
// (for the hero image) so the whole page is in the initial HTML rather than
// assembling after a client-side fetch. Cached client-side for instant revisits.
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  const pick = (url: string) =>
    cachedJson<{ data?: { items?: Array<Record<string, unknown>> } }>(url, fetch)
      .then((b) => b?.data?.items ?? [])
      .catch(() => null);
  const [cat, tour, dest, styles] = await Promise.all([
    pick('/api/categories?status=published&limit=100'),
    pick('/api/tours?status=published&limit=100'),
    pick('/api/destinations?status=published&limit=100'),
    // The copy written for each style card; a card opens it (see $lib/styleLinks).
    pick('/api/travel-styles?status=published&limit=100')
  ]);
  // Photo sizes for the hero (the page's featured destination) and the style cards.
  const photo = (d: Record<string, unknown>) => d.banner_image_url || d.main_image_url || d.image_url;
  const hero = (dest ?? []).find((d) => d.is_featured && photo(d)) ?? (dest ?? []).find((d) => photo(d));
  return withImageMeta(
    fetch,
    {
      categories: cat ?? [],
      tours: tour ?? [],
      destinations: dest ?? [],
      travelStyles: styles ?? [],
      failed: cat === null
    },
    [hero?.banner_image_url, hero?.main_image_url, hero?.image_url, cat ?? []]
  );
};
