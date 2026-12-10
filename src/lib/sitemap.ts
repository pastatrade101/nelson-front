import { disallowsIndexing } from '$lib/seo-policy';
import { destinationPath } from './destinationHubs';
import { recordImages } from './sitemap-images';
import { cdnUrl } from './img';

// ---------------------------------------------------------------------------
// Sitemap config + builders. Google's current guidance: <lastmod> is the only
// tag it uses; <priority>/<changefreq> are ignored, so we omit them. lastmod is
// emitted ONLY when a record carries a real date — never a synthetic "today".
//
// Everything is generated server-side from the DB, so newly published content
// appears automatically. Adding a new content type = ONE entry in DB_COLLECTIONS.
// ---------------------------------------------------------------------------

// Canonical, indexable static/marketing pages — one per real 200 page. Admin,
// /api, transactional forms (booking/enquiry), user-state (shortlist) and
// private token routes (/trip) are deliberately excluded.
export const STATIC_PAGES: string[] = [
  '/',
  '/tours',
  '/destinations',
  '/experiences',
  '/safari-styles',
  '/accommodation',
  '/plan-my-trip',
  '/departures',
  '/trip-finder',
  // '/kilimanjaro' is a redirect to a destination that is not published: a
  // sitemap URL must answer 200 itself, so it is not listed.
  '/blog',
  '/expert-advice',
  '/gallery',
  '/compare',
  '/about',
  '/contact',
  '/destination-scores',
  '/safety',
  '/privacy',
  '/terms',
  '/cancellation-policy',
  '/data-retention'
];

// DB-backed collections, one sub-sitemap each. Adding a new content type is a
// single entry here — its sub-sitemap and its slot in the index follow.
// `hubPath` is the collection's own landing page. It is emitted ONLY when the
// collection has published items, so an empty hub is never advertised to Google
// as a real page — the thin-page trap the site map's principle 9 warns about.
// `pathOf` is for a collection whose records do not all live at prefix/slug.
export const DB_COLLECTIONS: { key: string; prefix: string; endpoint: string; hubPath?: string; pathOf?: (row: Record<string, unknown>) => string }[] = [
  { key: 'tours', prefix: '/tours', endpoint: '/tours?status=published' },
  // Region pages and Kilimanjaro routes sit under their hub.
  { key: 'destinations', prefix: '/destinations', endpoint: '/destinations?status=published', pathOf: (row) => destinationPath(row as Parameters<typeof destinationPath>[0]) },
  { key: 'experiences', prefix: '/experiences', endpoint: '/categories?status=published' },
  { key: 'accommodation', prefix: '/accommodation', endpoint: '/lodges?status=published' },
  { key: 'blog', prefix: '/blog', endpoint: '/blog?status=published' },
  // Was the bundled COMPARISONS list, which drifted from the pages: it listed a
  // comparison that 404s and missed one that is live. The pages read the API,
  // so the sitemap does too.
  { key: 'compare', prefix: '/compare', endpoint: '/comparisons?status=published' },
  {
    key: 'safari-essentials',
    prefix: '/safari-essentials',
    endpoint: '/safari-essentials?status=published',
    hubPath: '/safari-essentials'
  },
  {
    // Was a bundled static list, which meant the sitemap and the pages could
    // disagree: a style added in the admin rendered but was never submitted, and
    // an unpublished one stayed listed. Read from the DB like everything else.
    key: 'travel-styles',
    prefix: '/travel-styles',
    endpoint: '/travel-styles?status=published',
    hubPath: '/travel-styles'
  },
  {
    // Ads landing pages. Only those an admin opted into search appear here —
    // collectDb drops every noindex row — so the hub is advertised precisely
    // when it has something Google is allowed to crawl.
    key: 'market-pages',
    prefix: '/safaris',
    endpoint: '/market-pages?status=published',
    hubPath: '/safaris'
  },
  {
    // Safari flight route pages (/sitemaps/flights.xml). The endpoint lists
    // published routes whose airstrips are published too; the hub itself is
    // in pages.xml, and only while it is published and indexable.
    key: 'flights',
    prefix: '/tanzania-safari-flights',
    endpoint: '/flights/routes'
  }
];

/** The flights hub joins pages.xml only while it is published and not noindex. */
export const FLIGHTS_HUB_PATH = '/tanzania-safari-flights';

// Static-data collections (bundled at build; always available, no API needed).
export const LOCAL_COLLECTIONS: { key: string; prefix: string; items: ReadonlyArray<{ slug: string }> }[] = [];

// Country hubs (/tanzania-safaris, later /kenya-safaris). Not a DB_COLLECTION
// because the source returns country names rather than slugged records, and a
// hub only exists for a country we actually sell — see the handler.
export const COUNTRY_HUB_KEY = 'country-hubs';

/** `Tanzania` -> `/tanzania-safaris`; `South Africa` -> `/south-africa-safaris`. */
export const countryHubPath = (country: string): string =>
  `/${country.trim().toLowerCase().replace(/\s+/g, '-')}-safaris`;

// Every sub-sitemap the index advertises (order = index order).
export const SITEMAP_KEYS: string[] = [
  'pages',
  COUNTRY_HUB_KEY,
  ...DB_COLLECTIONS.map((c) => c.key),
  ...LOCAL_COLLECTIONS.map((c) => c.key)
];

// The guides directory and the published profiles (/sitemaps/guides.xml).
// Advertised only while the public setting `guides_live` is on (guides
// contract): until then those pages answer noindex and stay out of the index.
export const GUIDES_KEY = 'guides';
export const GUIDES_HUB_PATH = '/our-guides';
export const GUIDES_ENDPOINT = '/guides';

/** The index's sub-sitemaps, with the guides one only while the guides pages are live. */
export const sitemapKeys = (guidesLive: boolean): string[] => (guidesLive ? [...SITEMAP_KEYS, GUIDES_KEY] : SITEMAP_KEYS);

export type SitemapEntry = { path: string; lastmod?: string; images?: string[] };
export type PageSeoIndexingRule = { path?: string; canonical_url?: string | null; robots?: string | null };

export const xmlEscape = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** A valid YYYY-MM-DD from a record's date field, or undefined (never fabricated). */
export const toLastmod = (record: Record<string, unknown>): string | undefined => {
  const raw = record.updated_at ?? record.published_at ?? record.created_at;
  if (typeof raw !== 'string' || !raw) return undefined;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
};

const toDay = (raw: unknown): string => {
  if (typeof raw !== 'string' || !raw) return '';
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

/**
 * A guide's lastmod: the later of when the profile was last reviewed and last
 * updated, never after today (a mistyped future review date would otherwise
 * mark the profile, and the directory, as changed in the future).
 */
export const guideLastmod = (record: Record<string, unknown>, today = new Date().toISOString().slice(0, 10)): string | undefined =>
  [toDay(record.last_reviewed), toDay(record.updated_at)].filter((day) => day && day <= today).sort().pop();

/**
 * The directory, dated by its latest listed profile, then each profile; [] with
 * no published profile. `anyPublished` keeps the directory listed when every
 * published profile is still left out of the sitemap (no bio or story yet).
 */
export const withGuidesHub = (profiles: SitemapEntry[], anyPublished = profiles.length > 0, publishedLastmods: string[] = []): SitemapEntry[] => {
  if (!anyPublished) return [];
  // Dated by every published profile (all of them are cards on the directory), listed or not.
  const latest = [...publishedLastmods, ...profiles.map((entry) => entry.lastmod ?? '')].filter(Boolean).sort().pop();
  return [{ path: GUIDES_HUB_PATH, ...(latest ? { lastmod: latest } : {}) }, ...profiles];
};

/**
 * Fetch a DB collection over the internal backend origin and map published,
 * slugged records to entries with a real lastmod. Isolated: any failure yields
 * [] so a single broken collection can never break its sub-sitemap.
 */
export const collectDb = async (
  fetchFn: typeof fetch,
  backendOrigin: string,
  endpoint: string,
  prefix: string,
  pathOf?: (row: Record<string, unknown>) => string,
  lastmodOf: (row: Record<string, unknown>) => string | undefined = toLastmod,
  keep?: (row: Record<string, unknown>) => boolean
): Promise<SitemapEntry[]> => {
  try {
    // Every page: the API caps a list at 100 rows, so one big `limit` quietly
    // stopped the sitemap at the 100th record.
    const items: unknown[] = [];
    const join = endpoint.includes('?') ? '&' : '?';
    for (let page = 1; page <= 50; page += 1) {
      const res = await fetchFn(`${backendOrigin}/api${endpoint}${join}limit=100&page=${page}`);
      if (!res.ok) {
        if (page === 1) return [];
        break; // keep the pages already read
      }
      const json = (await res.json()) as { data?: unknown };
      const raw = json?.data;
      const batch = (Array.isArray(raw) ? raw : (raw as { items?: unknown[] })?.items) ?? [];
      items.push(...batch);
      const totalPages = Array.isArray(raw) ? 1 : Number((raw as { pagination?: { totalPages?: number } })?.pagination?.totalPages ?? 1);
      if (page >= totalPages || batch.length < 100) break;
    }
    const seen = new Set<string>();
    const entries: SitemapEntry[] = [];
    for (const it of items as Record<string, unknown>[]) {
      const slug = it?.slug;
      const status = it?.status;
      // Only published/active records with a real slug (excludes drafts).
      if (typeof slug !== 'string' || !slug) continue;
      if (status != null && status !== 'published' && status !== 'active') continue;
      // A record the editor marked noindex must not be advertised here — the
      // sitemap would be asking Google to crawl a page whose own meta tag tells
      // it not to. No-op for collections without the column.
      if (it?.noindex === true) continue;
      // Lodges invert that polarity — they store `indexable` (NOT NULL DEFAULT
      // true) rather than `noindex`, so the check above never fires for them and
      // a de-indexed property would still be submitted to Google. Same no-op for
      // every collection without the column.
      if (it?.indexable === false) continue;
      // A collection's own extra rule (guides: only profiles with words of their own).
      if (keep && !keep(it)) continue;
      const path = pathOf ? pathOf(it) : `${prefix}/${slug}`;
      if (seen.has(path)) continue; // no duplicate URLs
      seen.add(path);
      // The record's own photos, as the page shows them (through the CDN), for image search.
      const images = recordImages(it, cdnUrl);
      entries.push({ path, lastmod: lastmodOf(it), ...(images.length ? { images } : {}) });
    }
    return entries;
  } catch {
    return [];
  }
};

/**
 * Keep sitemap URLs in lockstep with the page head. A noindex override is not
 * advertised; a same-site canonical replacement is advertised once at its
 * target; an external canonical removes the local duplicate entirely.
 */
export const applyPageSeoIndexingRules = (
  origin: string,
  entries: SitemapEntry[],
  rules: PageSeoIndexingRule[]
): SitemapEntry[] => {
  const byPath = new Map(
    rules
      .filter((rule): rule is PageSeoIndexingRule & { path: string } => typeof rule.path === 'string' && rule.path.startsWith('/'))
      .map((rule) => [rule.path === '/' ? '/' : rule.path.replace(/\/+$/, ''), rule])
  );

  return entries.flatMap((entry) => {
    const path = entry.path === '/' ? '/' : entry.path.replace(/\/+$/, '');
    const rule = byPath.get(path);
    if (!rule || !rule.robots || !disallowsIndexing(rule.robots)) return [{ ...entry, path }];
    return [];
  }).flatMap((entry) => {
    const rule = byPath.get(entry.path);
    const canonical = rule?.canonical_url?.trim();
    if (!canonical) return [entry];
    try {
      const target = new URL(canonical);
      // A local alternate address can move to its canonical target. A page
      // canonicalised to another domain must not stay in this domain's sitemap.
      if (target.origin !== origin) return [];
      if (target.search || target.hash) return [];
      return [{ ...entry, path: target.pathname === '/' ? '/' : target.pathname.replace(/\/+$/, '') }];
    } catch {
      // Invalid rows are rejected by the CMS, but an old row should never break
      // discovery for an otherwise healthy collection.
      return [entry];
    }
  });
};

/** A <urlset> — lastmod and image entries, deduped, XML-escaped, UTF-8. */
export const renderUrlset = (origin: string, entries: SitemapEntry[]): string => {
  const seen = new Set<string>();
  const urls = entries
    .filter((e) => {
      if (!e.path || seen.has(e.path)) return false;
      seen.add(e.path);
      return true;
    })
    .map((e) => {
      const images = (e.images ?? []).map((src) => `<image:image><image:loc>${xmlEscape(src)}</image:loc></image:image>`).join('');
      return `<url><loc>${xmlEscape(origin + e.path)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}${images}</url>`;
    })
    .join('');
  const imageNs = urls.includes('<image:image>') ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"' : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${imageNs}>${urls}</urlset>`;
};

/** The <sitemapindex> pointing at each per-type sub-sitemap. */
export const renderIndex = (origin: string, keys: string[]): string => {
  const sitemaps = keys
    .map((key) => `<sitemap><loc>${xmlEscape(`${origin}/sitemaps/${key}.xml`)}</loc></sitemap>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemaps}</sitemapindex>`;
};
