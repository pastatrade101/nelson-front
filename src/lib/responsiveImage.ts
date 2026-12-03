import { browser } from '$app/environment';
import { writable, get } from 'svelte/store';
import { cdnUrl, isManagedMediaUrl } from './img';

// Responsive image support that consumes the backend AVIF/WebP pipeline.
//
// Derivatives live at deterministic paths derived from the original URL:
//   <…>/public/<bucket>/<folder>/<uuid>.<ext>
//   <…>/public/<bucket>/<folder>/responsive/<uuid>/<width>.{avif,webp}
// so we can build a srcset straight from the original URL. We still need to know
// which widths exist (only widths <= the source are generated) — that comes from
// a tiny batched, cached metadata resolver so a srcset never points at a 404.

export const RESPONSIVE_WIDTHS = [320, 480, 640, 768, 960, 1280, 1600, 1920];

export type ImageVariantMeta = {
  width?: number | null;
  height?: number | null;
  aspectRatio?: number | null;
  blurhash?: string | null;
  dominantColor?: string | null;
  widths: number[];
  hasAvif: boolean;
};

// Turn an original upload URL into the base path of its responsive variants.
// The URL is CDN-rewritten first, so variant srcsets are served from R2 when
// enabled (and from Supabase otherwise). Returns null for anything that isn't a
// managed upload (e.g. Unsplash) — those fall back to the existing imgUrl()
// handling. The variant objects share the original's key, so /responsive/<stem>/
// resolves on whichever host serves the original.
export const variantBase = (url: string | null | undefined): string | null => {
  const rewritten = cdnUrl(url);
  if (!rewritten || !isManagedMediaUrl(rewritten)) return null;
  const m = rewritten.match(/^(.*\/)([^/?#]+)\.(jpe?g|png|webp)(?:[?#].*)?$/i);
  if (!m) return null;
  return `${m[1]}responsive/${m[2]}/`;
};

export const srcsetFor = (base: string, widths: number[], ext: 'avif' | 'webp'): string =>
  widths.map((w) => `${base}${w}.${ext} ${w}w`).join(', ');

// ── batched, cached metadata resolver ───────────────────────────────────────
// null = "asked, nothing on file" (don't ask again); undefined = not yet asked.
export const imageMeta = writable<Record<string, ImageVariantMeta | null>>({});

let pending = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

const flush = async () => {
  flushTimer = null;
  const urls = [...pending];
  pending = new Set();
  if (!urls.length) return;
  try {
    const res = await fetch(`/api/public/image-variants?urls=${encodeURIComponent(urls.join(','))}`);
    const body = res.ok ? await res.json() : null;
    const data = (body?.data ?? {}) as Record<string, ImageVariantMeta>;
    imageMeta.update((m) => {
      const next = { ...m };
      for (const url of urls) next[url] = data[url] ?? null; // remember misses too
      return next;
    });
  } catch {
    imageMeta.update((m) => {
      const next = { ...m };
      for (const url of urls) if (next[url] === undefined) next[url] = null;
      return next;
    });
  }
};

// Ask for a URL's variant metadata (deduped + batched). No-op on the server, for
// non-upload URLs, or once already known/requested.
export const requestImageMeta = (url: string | null | undefined) => {
  if (!browser || !url || !variantBase(url)) return;
  const known = get(imageMeta)[url];
  if (known !== undefined || pending.has(url)) return;
  pending.add(url);
  if (!flushTimer) flushTimer = setTimeout(flush, 16);
};

/**
 * Every original photo URL in some page data, in order: any `…image_url` field
 * (thumbnails excluded) that has responsive variants. Pass the lists in the
 * order the page renders them, so the photos at the top come first.
 */
export const collectImageUrls = (...values: unknown[]): string[] => {
  const found: string[] = [];
  const seen = new Set<unknown>();
  // Level by level: a card's own photo (one level down) comes before the
  // gallery nested inside it, which the card never draws. The caller caps the
  // list, so the order decides which photos get their sizes in the first HTML.
  let level: unknown[] = values;
  for (let depth = 0; level.length && depth <= 6; depth++) {
    const next: unknown[] = [];
    for (const value of level) {
      if (!value || typeof value !== 'object' || seen.has(value)) continue;
      seen.add(value);
      if (Array.isArray(value)) {
        next.push(...value);
        continue;
      }
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        if (typeof child === 'string') {
          // Share-card images (og_, social_) are never drawn on the page.
          if (/image_url$/.test(key) && !/^(og|social|seo)_/.test(key) && variantBase(child)) found.push(child);
        } else if (child && typeof child === 'object') next.push(child);
      }
    }
    level = next;
  }
  return [...new Set(found)];
};

/**
 * Variant metadata for the photos a page renders, read inside its `load` so
 * the first HTML already carries each AVIF/WebP srcset. Without it the server
 * rendered the original uploads (a 3.6 MB PNG on the home hero, 1 MB JPEGs on
 * its cards) and the browser fetched them before hydration swapped in the right
 * size. Return it as `imageMeta` in the page data; ResponsiveImage reads it.
 * `max` caps the list (the first photos matter: later ones are lazy and load
 * after hydration anyway). A failed lookup leaves those photos as before.
 */
export const preloadImageMeta = async (
  fetchFn: typeof fetch,
  urls: Array<string | null | undefined>,
  max = 100
): Promise<Record<string, ImageVariantMeta>> => {
  const wanted = [...new Set(urls.filter((url): url is string => typeof url === 'string' && Boolean(variantBase(url))))].slice(0, max);
  if (!wanted.length) return {};
  // The endpoint takes up to 100 per request; 30 keeps each address short.
  const batches: string[][] = [];
  for (let i = 0; i < wanted.length; i += 30) batches.push(wanted.slice(i, i + 30));
  const results = await Promise.all(
    batches.map(async (batch) => {
      try {
        const res = await fetchFn(`/api/public/image-variants?urls=${encodeURIComponent(batch.join(','))}`);
        if (!res.ok) return {};
        return ((await res.json()) as { data?: Record<string, ImageVariantMeta> })?.data ?? {};
      } catch {
        return {};
      }
    })
  );
  const data = Object.assign({}, ...results) as Record<string, ImageVariantMeta>;
  // Only what the <picture> uses, to keep the page data small.
  return Object.fromEntries(
    wanted
      .filter((url) => data[url]?.widths?.length)
      .map((url) => {
        const m = data[url];
        return [url, { widths: m.widths, hasAvif: m.hasAvif, width: m.width ?? null, height: m.height ?? null, dominantColor: m.dominantColor ?? null }];
      })
  );
};

/**
 * A loader's data with `imageMeta` for the photos it renders. `lead` comes
 * first (the hero and anything else at the top of the page), then every photo
 * found in the data itself.
 */
export const withImageMeta = async <T extends object>(
  fetchFn: typeof fetch,
  data: T,
  lead: unknown[] = []
): Promise<T & { imageMeta: Record<string, ImageVariantMeta> }> => ({
  ...data,
  imageMeta: await preloadImageMeta(fetchFn, [
    ...lead.filter((value): value is string => typeof value === 'string'),
    ...collectImageUrls(...lead.filter((value) => value && typeof value === 'object'), data)
  ])
});
