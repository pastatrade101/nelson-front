import { SITE_URL } from '$lib/config/env';
import { readAllPages } from '$lib/faqEntities';
import { toMetaText } from '$lib/richtext';
import { safeSiteOrigin, staticSeo } from '$lib/seo-policy';
import { STATIC_PAGES, applyPageSeoIndexingRules, countryHubPath } from '$lib/sitemap';
import { redirectFor } from '$lib/redirects';
import { HUBS, HUB_REGIONS, destinationPath, isHubKey } from '$lib/destinationHubs';
import { FLIGHTS_PATH, fareShort, frequencyLabel, routePath, type FlightRouteSummary } from '$lib/flights';
import { GUIDES_HUB_PATH } from '$lib/sitemap';
import { settingBool } from '$lib/settings';
import type { RequestHandler } from './$types';
import { hasProfileCopy } from '$lib/guides';

/**
 * /llms.txt — a plain-text map of the site for AI assistants (llmstxt.org).
 *
 * ChatGPT, Claude, Perplexity and the like read this first when they can: one
 * page that says what the site is and lists its pages with a line each, so an
 * answer about a Tanzania safari can cite the right itinerary or destination
 * instead of guessing from the homepage. Every address here is a published
 * record read from the API, so nothing listed can 404.
 *
 * Reads go through the app's own /api proxy (same reason as the sitemap: it
 * strips the Origin header that the API's CORS check would otherwise reject).
 */

type Row = Record<string, unknown>;

const SECTIONS: Array<{ heading: string; endpoint: string; base: string; title: string; blurb?: string }> = [
  { heading: 'Safari itineraries', endpoint: '/api/tours', base: '/tours', title: 'title', blurb: 'short_description' },
  { heading: 'Destinations', endpoint: '/api/destinations', base: '/destinations', title: 'name', blurb: 'short_description' },
  { heading: 'Accommodation', endpoint: '/api/lodges', base: '/accommodation', title: 'name', blurb: 'short_description' },
  { heading: 'Experiences', endpoint: '/api/categories', base: '/experiences', title: 'name', blurb: 'description' },
  { heading: 'Travel styles', endpoint: '/api/travel-styles', base: '/travel-styles', title: 'name', blurb: 'description' },
  { heading: 'Comparisons', endpoint: '/api/comparisons', base: '/compare', title: 'title', blurb: 'intro' },
  { heading: 'Journal', endpoint: '/api/blog', base: '/blog', title: 'title', blurb: 'excerpt' },
  { heading: 'Safari essentials', endpoint: '/api/safari-essentials', base: '/safari-essentials', title: 'title' },
  { heading: 'Safari landing pages', endpoint: '/api/market-pages', base: '/safaris', title: 'hero_title', blurb: 'meta_description' }
];

// Collection landing pages the sitemap lists once their section has records.
const SECTION_HUBS: Record<string, string> = { '/api/travel-styles': '/travel-styles', '/api/market-pages': '/safaris' };

// `needs`: a hub listed only once its section has published pages — the same
// rule the sitemap follows, so an empty landing page is never advertised.
const KEY_PAGES: Array<{ title: string; path: string; blurb: string; needs?: string }> = [
  { title: 'Plan my trip', path: '/plan-my-trip', blurb: 'Tell us dates, budget and who is travelling; a local specialist replies with a route.' },
  { title: 'Expert advice and FAQs', path: '/expert-advice', blurb: 'Answers to the questions travellers ask most about a Tanzania safari.' },
  { title: 'Safari essentials', path: '/safari-essentials', blurb: 'Practical guides: visas, health, packing, money, seasons.', needs: '/api/safari-essentials' },
  { title: 'About', path: '/about', blurb: 'Who Emnel Adventures is and how the team works.' },
  { title: 'Contact', path: '/contact', blurb: 'Email, phone and WhatsApp.' }
];

/**
 * Every published, indexable row of a list — all pages of it (the API caps a
 * page at 100). Same filter as the sitemap's collectDb: a record an editor
 * marked noindex (lodges store it as `indexable: false`) is not offered to AI
 * crawlers either.
 */
const list = async (fetch: typeof globalThis.fetch, endpoint: string): Promise<Row[]> => {
  try {
    const rows = await readAllPages<Row>(async (page) => {
      const res = await fetch(`${endpoint}?status=published&limit=100&page=${page}`);
      if (!res.ok) throw new Error(`${endpoint} ${res.status}`);
      return res.json();
    });
    return rows.filter(
      (row) =>
        typeof row.slug === 'string' &&
        row.slug &&
        (!row.status || row.status === 'published') &&
        row.noindex !== true &&
        row.indexable !== false
    );
  } catch {
    return [];
  }
};

const settings = async (fetch: typeof globalThis.fetch) => {
  try {
    const res = await fetch('/api/public/settings');
    const body = res.ok ? ((await res.json()) as { data?: Row }) : { data: {} };
    return body.data ?? {};
  } catch {
    return {} as Row;
  }
};

/** Page SEO overrides that switch a page to noindex or move its canonical (the sitemap obeys them too). */
const indexingRules = async (fetch: typeof globalThis.fetch) => {
  try {
    const res = await fetch('/api/page-seo/indexing-rules');
    return res.ok ? (((await res.json()) as { data?: Array<{ path?: string; canonical_url?: string | null; robots?: string | null }> }).data ?? []) : [];
  } catch {
    return [];
  }
};

/** Countries with published destinations: each has a hub page unless it redirects. */
const countries = async (fetch: typeof globalThis.fetch): Promise<string[]> => {
  try {
    const res = await fetch('/api/destinations/countries');
    return res.ok ? (((await res.json()) as { data?: { countries?: string[] } }).data?.countries ?? []) : [];
  } catch {
    return [];
  }
};

/** A search title without the brand suffix, as a link label. */
const label = (title: string) => title.replace(/\s+[|—–-]\s+Emnel Adventures$/, '').trim();

/** Published safari flight routes, and whether the hub page is live and indexable. */
const flights = async (fetch: typeof globalThis.fetch) => {
  try {
    const res = await fetch('/api/flights/routes');
    if (!res.ok) return { routes: [] as FlightRouteSummary[], hub: false };
    const data = ((await res.json()) as { data?: { items?: FlightRouteSummary[]; hub_indexable?: boolean } }).data ?? {};
    return { routes: (data.items ?? []).filter((r) => r.slug && r.noindex !== true), hub: data.hub_indexable === true };
  } catch {
    return { routes: [] as FlightRouteSummary[], hub: false };
  }
};

/**
 * The published guides in page order, only while the guides pages are live
 * (the public setting `guides_live`; until then they answer noindex). [] on any failure.
 */
const guides = async (fetch: typeof globalThis.fetch, live: boolean): Promise<Row[]> => {
  if (!live) return [];
  try {
    const res = await fetch('/api/guides');
    if (!res.ok) return [];
    const data = ((await res.json()) as { data?: { items?: Row[] } | Row[] }).data;
    const items = Array.isArray(data) ? data : (data?.items ?? []);
    return items.filter((row) => typeof row.slug === 'string' && row.slug && typeof row.name === 'string' && row.name.trim());
  } catch {
    return [];
  }
};

const line = (title: string, url: string, blurb: string) =>
  blurb ? `- [${title}](${url}): ${blurb}` : `- [${title}](${url})`;

export const GET: RequestHandler = async ({ fetch, url }) => {
  const config = await settings(fetch);
  const canonicalBase = typeof config.canonical_base_url === 'string' ? config.canonical_base_url : '';
  const indexingEnabled = typeof config.robots_indexing_enabled === 'boolean' ? config.robots_indexing_enabled : true;
  const origin = safeSiteOrigin(canonicalBase || SITE_URL, url.origin);
  const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' };

  if (!indexingEnabled) {
    return new Response('# Emnel Adventures\n\n> This site is not open to indexing at the moment.\n', { headers });
  }

  const [sections, flightRoutes, rules, countryNames, guideRows] = await Promise.all([
    Promise.all(SECTIONS.map(async (section) => ({ section, rows: await list(fetch, section.endpoint) }))),
    flights(fetch),
    indexingRules(fetch),
    countries(fetch),
    guides(fetch, settingBool(config, 'guides_live', false))
  ]);
  // The same addresses the sitemap gives: final ones only (never a redirect),
  // and none an editor has set to noindex.
  const listed = (path: string) =>
    !redirectFor(path) && applyPageSeoIndexingRules(origin, [{ path }], rules).some((entry) => entry.path === path);

  const out: string[] = [
    '# Emnel Adventures',
    '',
    '> Tanzania safari itineraries, destinations, accommodation and planning guides from Emnel Adventures, a Tanzania-based safari operator. Trips are private and built around each traveller; every page below is published and current.',
    '',
    `Main site: ${origin}/ · Sitemap: ${origin}/sitemap.xml · Prices on itinerary pages are "from" guide prices and are confirmed per enquiry.`,
    ''
  ];

  for (const { section, rows } of sections) {
    if (!rows.length) continue;
    out.push(`## ${section.heading}`, '');
    const entry = (row: Row) => {
      const name = String(row[section.title] ?? row.slug).replace(/\s+/g, ' ').trim();
      // "Serengeti National Park (Northern Circuit)": where it sits in its hub.
      const region = section.base === '/destinations' && row.kind !== 'hub' && row.kind !== 'region' && typeof row.region === 'string' ? row.region : '';
      const title = region ? `${name} (${region})` : name;
      const blurb = section.blurb ? toMetaText(row[section.blurb], 160) : '';
      const path = section.base === '/destinations' ? destinationPath(row as Parameters<typeof destinationPath>[0]) : `${section.base}/${String(row.slug)}`;
      return listed(path) ? line(title, `${origin}${path}`, blurb) : '';
    };
    if (section.base === '/destinations' && rows.some((row) => isHubKey(row.hub))) {
      // Destinations by hub (Tanzania, Kilimanjaro, Zanzibar, Kenya), each in
      // the editors' order, so an assistant sees where every place belongs.
      // The hub, then region by region in the brief's order, each in the editors' order.
      const order = (row: Row) => {
        if (row.kind === 'hub') return -1;
        const regions = isHubKey(row.hub) ? HUB_REGIONS[row.hub] : [];
        const at = regions.indexOf(String(row.region ?? ''));
        return (at < 0 ? regions.length : at) * 10000 + (row.kind === 'region' ? 0 : 1 + Number(row.sort_order ?? 0));
      };
      for (const hub of HUBS) {
        const inHub = rows.filter((row) => row.hub === hub.key).sort((a, b) => order(a) - order(b));
        if (!inHub.length) continue;
        const lines = inHub.map(entry).filter(Boolean);
        if (lines.length) out.push(`### ${hub.label}${hub.country !== hub.label ? ` (${hub.country})` : ''}`, '', ...lines, '');
      }
      const loose = rows.filter((row) => !isHubKey(row.hub)).map(entry).filter(Boolean);
      if (loose.length) out.push('### More destinations', '', ...loose, '');
      continue;
    }
    out.push(...rows.map(entry).filter(Boolean));
    out.push('');
  }
  // Drop a heading whose every entry redirects.
  for (let i = out.length - 2; i >= 0; i -= 1) {
    if (out[i].startsWith('## ') && out[i + 1] === '' && (out[i + 2] === '' || out[i + 2] === undefined)) out.splice(i, 3);
  }

  // Safari flights: the hub, then each scheduled route with its time, frequency and from fare.
  if (flightRoutes.hub || flightRoutes.routes.length) {
    out.push('## Safari flights', '');
    if (flightRoutes.hub) {
      out.push(line('Tanzania safari flights', `${origin}${FLIGHTS_PATH}`, 'Scheduled light-aircraft routes between Arusha, the parks and the coast: flight times, departures, airstrips and from fares, included in an Emnel safari quote.'));
    }
    for (const r of flightRoutes.routes) {
      const facts = [r.flight_time, frequencyLabel(r, 'en'), r.from_fare_usd == null ? 'fare on request' : `from ${fareShort(r.from_fare_usd, 'en')} per person, one way`].filter(Boolean).join(' · ');
      out.push(line(`${r.name} flight`, `${origin}${routePath(r.slug)}`, facts));
    }
    out.push('');
  }

  // The guides directory (once any profile is published), then each profile
  // that has a bio or story of its own; the others are noindex (hasProfileCopy).
  const guideLines = guideRows
    .filter((row) => hasProfileCopy(row))
    .map((row) => {
      const path = `${GUIDES_HUB_PATH}/${String(row.slug)}`;
      const role = typeof row.role === 'string' ? row.role.replace(/\s+/g, ' ').trim() : '';
      return listed(path) ? line(String(row.name).replace(/\s+/g, ' ').trim(), `${origin}${path}`, role) : '';
    })
    .filter(Boolean);
  if (guideRows.length && listed(GUIDES_HUB_PATH)) {
    out.push('## Our guides', '', line('Our Guides', `${origin}${GUIDES_HUB_PATH}`, ''), ...guideLines, '');
  }

  const live = new Set(sections.filter(({ rows }) => rows.length).map(({ section }) => section.endpoint));
  out.push('## Key pages', '');
  for (const page of KEY_PAGES) {
    if (page.needs && !live.has(page.needs)) continue;
    if (!listed(page.path)) continue;
    out.push(line(page.title, `${origin}${page.path}`, page.blurb));
  }
  out.push('');

  // Every other page in the sitemap: the fixed pages, the country hubs and the
  // collection landing pages, each with its own search title and description.
  const keyPaths = new Set(KEY_PAGES.map((page) => page.path));
  const hubPaths = Object.entries(SECTION_HUBS).filter(([endpoint]) => live.has(endpoint)).map(([, path]) => path);
  const more = [...STATIC_PAGES, ...hubPaths]
    .filter((path) => path !== '/' && !keyPaths.has(path) && listed(path) && staticSeo[path])
    .map((path) => line(label(staticSeo[path].title), `${origin}${path}`, staticSeo[path].description));
  for (const country of countryNames) {
    const path = countryHubPath(country);
    if (listed(path)) more.push(line(`Private ${country} safaris`, `${origin}${path}`, ''));
  }
  if (more.length) out.push('## More pages', '', ...more, '');

  return new Response(out.join('\n'), { headers });
};
