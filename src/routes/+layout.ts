import type { LayoutLoad } from './$types';
import { defaultBranding, mergeBranding, settingsNames } from '$lib/branding';
import { isPrivateOrUtilityPath, type SeoOverride } from '$lib/seo-policy';
import type { TreeNode } from '$lib/destinationHubs';
import { DEFAULT_LOCALE, localeFromPath, localizedFetch, stripLocale } from '$lib/i18n/locale';
import { loadDictionary } from '$lib/i18n/ui';
import { founderSlugOf, type PublishedProfile } from '$lib/organizationLd';
import { settingBool } from '$lib/settings';

export type SiteLanguage = { code: string; name: string; native_name: string; locale: string };

/**
 * The languages a visitor can choose: the ones switched on in the CMS. Just
 * English (and no language menu) when the list cannot be read.
 */
const siteLanguages = async (fetch: typeof globalThis.fetch): Promise<SiteLanguage[]> => {
  const english: SiteLanguage = { code: DEFAULT_LOCALE, name: 'English', native_name: 'English', locale: 'en-GB' };
  try {
    const res = await fetch('/api/translations/languages');
    if (!res.ok) return [english];
    const json = (await res.json()) as { data?: Array<Partial<SiteLanguage> & { enabled?: boolean }> };
    const list = (json?.data ?? [])
      .filter((row) => row.enabled !== false && row.code)
      .map((row) => ({ code: String(row.code), name: String(row.name ?? row.code), native_name: String(row.native_name ?? row.name ?? row.code), locale: String(row.locale ?? row.code) }));
    return list.length ? list : [english];
  } catch {
    return [english];
  }
};

// Fetch branding on the server so the very first paint — and crawlers — get the
// correct site name, favicon and colors. Without this, branding only applied
// after hydration (a visible flash + wrong favicon/title for bots). Falls back
// to Emnel defaults if the API is unreachable, so a page never fails to render.
//
// Uses the relative `/api` path (not the public API_URL): server-side SvelteKit
// routes it through the /api proxy → BACKEND_ORIGIN (the public API_URL falls
// back to localhost inside the container); client-side it's same-origin.
/**
 * Whether any Safari Essentials guide is published.
 *
 * The nav link is gated on this. All nine topics ship as drafts, so an
 * unconditional link would send visitors to an empty hub; the entry appears on
 * its own the moment the first guide goes live. Failure is treated as "no
 * guides" — a missing nav item is a far smaller fault than a dead one.
 */
const hasPublishedEssentials = async (fetch: typeof globalThis.fetch): Promise<boolean> => {
  try {
    const res = await fetch('/api/safari-essentials?status=published&limit=1');
    if (!res.ok) return false;
    const json = (await res.json()) as { data?: { items?: unknown[] } };
    return (json?.data?.items?.length ?? 0) > 0;
  } catch {
    return false;
  }
};

/**
 * Countries we actually run trips in, used to link the country hubs
 * (`/tanzania-safaris`, later `/kenya-safaris`).
 *
 * Deliberately derived rather than hardcoded: adding Kenya then means publishing
 * a Kenya destination, not editing the navigation. Returns [] on failure, which
 * simply hides the hub links rather than breaking the page.
 */
const liveCountries = async (fetch: typeof globalThis.fetch): Promise<string[]> => {
  try {
    const res = await fetch('/api/destinations/countries');
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { countries?: string[] } };
    return json?.data?.countries ?? [];
  } catch {
    return [];
  }
};

/**
 * Whether any market page is published, so the footer links the /safaris hub
 * only when that hub is a real page. The hub itself 404s when empty, so an
 * ungated link would eventually point at nothing.
 */
const hasMarketPages = async (fetch: typeof globalThis.fetch): Promise<boolean> => {
  try {
    const res = await fetch('/api/market-pages?status=published&limit=1');
    if (!res.ok) return false;
    const json = (await res.json()) as { data?: { items?: unknown[] } };
    return (json?.data?.items?.length ?? 0) > 0;
  } catch {
    return false;
  }
};

/**
 * Photography for the site's call-to-action bands: the banner and main images
 * of the featured tours. Loaded once here so every CTA can show a real trip photo
 * without its page fetching anything. Each photo carries its tour's name as
 * the image description. Returns [] on failure; the band then falls back to
 * the brand gradient.
 */
const ctaImages = async (fetch: typeof globalThis.fetch): Promise<{ url: string; alt: string }[]> => {
  try {
    const res = await fetch('/api/tours?status=published&is_featured=true&limit=12');
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: { items?: Array<{ title?: string | null; banner_image_url?: string | null; main_image_url?: string | null }> };
    };
    // Wide banners first, then each tour's main photo, so pages rarely share one.
    const items = json?.data?.items ?? [];
    const photos = [
      ...items.map((t) => ({ url: t.banner_image_url, alt: t.title })),
      ...items.map((t) => ({ url: t.main_image_url, alt: t.title }))
    ];
    const seen = new Set<string>();
    return photos.flatMap((photo) => {
      const url = String(photo.url ?? '').trim();
      if (!url || seen.has(url)) return [];
      seen.add(url);
      return [{ url, alt: String(photo.alt ?? '').trim() }];
    });
  } catch {
    return [];
  }
};

/**
 * The published travel styles, in the CMS order, for the footer's Travel
 * Styles menu: a style published in the CMS is listed there without a code
 * change. `fields=nav` returns names and links only. Returns [] on failure;
 * the footer then lists just "All Travel Styles".
 */
const navStyles = async (fetch: typeof globalThis.fetch): Promise<{ name: string; slug: string }[]> => {
  try {
    const res = await fetch('/api/travel-styles?status=published&fields=nav&limit=50');
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { items?: Array<{ name?: string | null; slug?: string | null }> } };
    return (json?.data?.items ?? [])
      .map((style) => ({ name: String(style.name ?? '').trim(), slug: String(style.slug ?? '').trim() }))
      .filter((style) => style.name && style.slug);
  } catch {
    return [];
  }
};

/**
 * Whether the safari flights hub is published, for the footer's "Safari
 * flights" link: never a link to a page that 404s. False on any failure.
 */
const hasFlightsHub = async (fetch: typeof globalThis.fetch): Promise<boolean> => {
  try {
    const res = await fetch('/api/flights/routes?summary=1');
    if (!res.ok) return false;
    const json = (await res.json()) as { data?: { hub_published?: boolean } };
    return json?.data?.hub_published === true;
  } catch {
    return false;
  }
};

/**
 * Every published destination with its hub, region and type: the Destinations
 * menu and the hub, region and directory pages are built from it, in the
 * server HTML. Lean (no long text). Returns [] on failure; the menu then keeps
 * just "All destinations".
 */
const destinationTree = async (fetch: typeof globalThis.fetch): Promise<TreeNode[]> => {
  try {
    const res = await fetch('/api/destinations/tree');
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { items?: TreeNode[] } };
    return json?.data?.items ?? [];
  } catch {
    return [];
  }
};

/**
 * The founder's guide profile (chosen in Admin › Settings › Brand), only while
 * it is published: the sitewide graph's founder, and a blog byline in his
 * name, then point at its Person @id. The API answers 404 for a draft; null
 * then, and on any failure.
 */
const founderProfile = async (fetch: typeof globalThis.fetch, founderSlug: string): Promise<PublishedProfile | null> => {
  try {
    const res = await fetch(`/api/guides/${encodeURIComponent(founderSlug)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { slug?: unknown; name?: unknown } };
    const slug = typeof json?.data?.slug === 'string' ? json.data.slug : '';
    const name = typeof json?.data?.name === 'string' ? json.data.name.trim() : '';
    return slug === founderSlug ? { slug, name } : null;
  } catch {
    return null;
  }
};

export const load: LayoutLoad = async ({ fetch: rawFetch, url }) => {
  // The page's language comes from its address; every API read below asks for it.
  const locale = localeFromPath(url.pathname);
  const path = stripLocale(url.pathname);
  const fetch = localizedFetch(rawFetch, locale);
  const settingsRead = (async (): Promise<Record<string, unknown>> => {
    try {
      const response = await fetch('/api/public/settings');
      if (!response.ok) return {};
      const body = (await response.json()) as { data?: Record<string, unknown> };
      return body.data ?? {};
    } catch {
      return {};
    }
  })();
  const [, languages, brandingResult, essentialsLive, countries, marketsLive, ctaPhotos, seoOverride, publicSettings, travelStyles, destinations, flightsLive, founder] = await Promise.all([
    // The interface text for this language, before anything renders.
    loadDictionary(locale),
    siteLanguages(rawFetch),
    (async () => {
      try {
        const res = await fetch('/api/branding');
        if (!res.ok) return defaultBranding;
        const json = (await res.json()) as { data?: unknown };
        return mergeBranding(json?.data as Parameters<typeof mergeBranding>[0]);
      } catch {
        return defaultBranding;
      }
    })(),
    hasPublishedEssentials(fetch),
    liveCountries(fetch),
    hasMarketPages(fetch),
    ctaImages(fetch),
    (async (): Promise<SeoOverride | null> => {
      if (isPrivateOrUtilityPath(path)) return null;
      try {
        const response = await fetch(`/api/page-seo/resolve?path=${encodeURIComponent(path)}`);
        if (!response.ok) return null;
        const body = (await response.json()) as { data?: { match?: boolean; seo?: SeoOverride } };
        return body.data?.match ? body.data.seo ?? null : null;
      } catch {
        return null;
      }
    })(),
    settingsRead,
    navStyles(fetch),
    destinationTree(fetch),
    hasFlightsHub(fetch),
    // Guide pages are English only, so this reads the English record. Asked
    // only once Our Guides is live and a founder profile is chosen in
    // Settings, so until then page views make no extra request.
    settingsRead.then((settings) => {
      const founderSlug = founderSlugOf(settings);
      return founderSlug && settingBool(settings, 'guides_live', false) ? founderProfile(rawFetch, founderSlug) : null;
    })
  ]);

  // The business's name is the one in Settings; the Branding record's copy
  // ("Emnel Adventures Africa") must not reach the page or its data.
  const branding = { ...brandingResult, ...settingsNames(publicSettings) };

  return { locale, languages, branding, essentialsLive, countries, marketsLive, ctaImages: ctaPhotos, seoOverride, publicSettings, travelStyles, destinationTree: destinations, flightsLive, founder };
};
