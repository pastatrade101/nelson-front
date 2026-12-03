/**
 * The destination hierarchy (Nelson's "Destination Hubs & Mapping" brief):
 * four hubs — Tanzania, Kilimanjaro, Zanzibar, Kenya — each with a fixed list
 * of regions, and every destination tagged with its hub, region and type.
 *
 * The menu, the /destinations directory and filter, hub and region pages,
 * breadcrumbs and "Pairs well with" are all built here from the published
 * records (`/api/destinations/tree`), so adding a destination is adding a
 * record. The API keeps the same lists in `src/utils/destination-taxonomy.ts`;
 * change both together.
 */
import type { Destination } from './types';
import { canonicalHref } from './redirects';
import { tr } from '$lib/i18n/ui';

export const HUBS = [
  { key: 'tanzania', get label() { return tr('destination_hubs.hub_tanzania'); }, country: 'Tanzania' },
  { key: 'kilimanjaro', get label() { return tr('destination_hubs.hub_kilimanjaro'); }, country: 'Tanzania' },
  { key: 'zanzibar', get label() { return tr('destination_hubs.hub_zanzibar'); }, country: 'Tanzania' },
  { key: 'kenya', get label() { return tr('destination_hubs.hub_kenya'); }, country: 'Kenya' }
] as const;
export type HubKey = (typeof HUBS)[number]['key'];

export const HUB_REGIONS: Record<HubKey, readonly string[]> = {
  tanzania: ['Northern Circuit', 'Southern Circuit', 'Western Tanzania', 'Coast', 'Gateway'],
  kilimanjaro: ['Routes', 'Warm-up climb', 'Gateway'],
  zanzibar: ['Unguja', 'Pemba'],
  kenya: ['Southern Kenya', 'Rift Valley Lakes', 'Laikipia & the North', 'Gateway']
};

/**
 * Regions that group a hub's list rather than name an area (gateway towns,
 * the Kilimanjaro routes, the warm-up climb). They head a list on the hub page
 * but are never a level in the breadcrumb or a place something is "in".
 */
export const GROUPING_REGIONS: readonly string[] = ['Gateway', 'Routes', 'Warm-up climb'];

export const DESTINATION_KINDS = [
  { value: 'hub', label: 'Hub' },
  { value: 'region', label: 'Region' },
  { value: 'place', label: 'Place' },
  { value: 'route', label: 'Route' },
  { value: 'gateway', label: 'Gateway' }
] as const;
export type DestinationKind = (typeof DESTINATION_KINDS)[number]['value'];

export const DESTINATION_COUNTRIES = ['Tanzania', 'Kenya'] as const;
export const SHORT_DESCRIPTION_MAX = 160;

/** The fields the hierarchy is built from (the tree endpoint's projection). */
export type TreeNode = Pick<
  Destination,
  'id' | 'name' | 'slug' | 'kind' | 'hub' | 'region' | 'parent_id' | 'sort_order' | 'also_in_hubs' | 'country' | 'location' | 'short_description' | 'main_image_url' | 'image_url'
> & { trust_line?: string | null; main_image_url_thumbnail?: string; image_url_thumbnail?: string; updated_at?: string };

/** A region's name in the page language; the English `label` stays what is matched and linked. */
export const regionName = (label: string): string => {
  const key = `destination_hubs.region_${regionSlug(label).replace(/-/g, '_')}`;
  const name = tr(key);
  return name === key ? label : name;
};

export const isHubKey = (value: unknown): value is HubKey => HUBS.some((h) => h.key === value);
export const hubLabel = (key: unknown): string => HUBS.find((h) => h.key === key)?.label ?? '';

/** "Laikipia & the North" -> "laikipia-and-the-north". */
export const regionSlug = (label: string): string =>
  label
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Where a destination lives. Hubs and places keep the flat address they have
 * always had (`/destinations/{slug}`); region pages and Kilimanjaro routes sit
 * under their hub (`/destinations/kilimanjaro/lemosho-route`).
 *
 * Through `canonicalHref`: a record whose slug has a forward (the Tanzania hub
 * still at `tanzania-safari`, Arusha National Park at `arusha`) is linked at
 * the address it forwards to, which the page loader resolves back to it. So a
 * link never lands on a redirect, and the slug can be renamed in the CMS
 * without breaking anything.
 */
export const destinationPath = (d: Pick<Destination, 'slug' | 'kind' | 'hub'>): string =>
  canonicalHref(
    (d.kind === 'region' || d.kind === 'route') && isHubKey(d.hub)
      ? `/destinations/${d.hub}/${d.slug}`
      : `/destinations/${d.slug}`
  );

/** The directory filtered to a hub (and region): shareable, canonical to /destinations. */
export const directoryPath = (hub: HubKey, region?: string): string =>
  `/destinations?hub=${hub}${region ? `&region=${regionSlug(region)}` : ''}`;

const bySort = (a: TreeNode, b: TreeNode) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name);

export type RegionGroup = {
  label: string;
  slug: string;
  /** The region's own page, when it is published. */
  record: TreeNode | null;
  /** Places, routes and gateways in the region, in the editors' order. */
  items: TreeNode[];
};

export type HubGroup = {
  key: HubKey;
  label: string;
  country: string;
  /** The hub's own page, when it is published. */
  record: TreeNode | null;
  regions: RegionGroup[];
  /** Records from other hubs cross-listed here ("Also show in hub"). */
  alsoHere: TreeNode[];
  /** Places, routes and gateways in the hub. */
  count: number;
};

/** The four hubs in display order, each with its regions and places. */
export function buildHubs(items: TreeNode[]): HubGroup[] {
  return HUBS.map(({ key, label, country }) => {
    const record = items.find((d) => d.kind === 'hub' && d.hub === key) ?? null;
    const members = items.filter((d) => d.hub === key && d.kind !== 'hub' && d.kind !== 'region');
    const regions = HUB_REGIONS[key]
      .map((regionLabel) => ({
        label: regionLabel,
        slug: regionSlug(regionLabel),
        record: items.find((d) => d.kind === 'region' && d.hub === key && d.region === regionLabel) ?? null,
        items: members.filter((d) => d.region === regionLabel).sort(bySort)
      }))
      .filter((r) => r.items.length || r.record);
    const alsoHere = items
      .filter((d) => d.hub !== key && d.kind !== 'region' && (d.also_in_hubs ?? []).includes(key))
      .sort(bySort);
    return { key, label, country, record, regions, alsoHere, count: members.length };
  });
}

/** Published records with no hub yet (before the tagging migration). */
export const untagged = (items: TreeNode[]): TreeNode[] => items.filter((d) => !isHubKey(d.hub)).sort(bySort);

/** The address for a hub: its page, or the directory filtered to it. */
export const hubHref = (hub: HubGroup): string => (hub.record ? destinationPath(hub.record) : directoryPath(hub.key));

/** The address for a region: its page, the hub page's section, or the directory filtered to it. */
export const regionHref = (hub: HubGroup, region: RegionGroup): string =>
  region.record ? destinationPath(region.record) : hub.record ? `${destinationPath(hub.record)}#${region.slug}` : directoryPath(hub.key, region.label);

export type MenuColumn = { key: HubKey; label: string; href: string; links: { label: string; href: string }[] };

/** One link in the Destinations menu, with what its row and preview show. */
export type MenuLink = {
  key: string;
  label: string;
  href: string;
  /** The original photo (its smaller sizes derive from it) and its thumbnail. */
  image: string;
  thumb: string;
  /** One line under the name: a region's places, or a place's own short description. */
  note: string;
  /** The preview's text: the record's short description, or a region's places. */
  description: string;
};

/** A hub in the Destinations menu: its own photo and text for the preview, and its links. */
export type MenuHub = {
  key: HubKey;
  label: string;
  href: string;
  country: string;
  /** Places, routes and gateways published in the hub. */
  count: number;
  image: string;
  thumb: string;
  description: string;
  links: MenuLink[];
};

const photoOf = (d: TreeNode | null | undefined) => ({
  image: d?.main_image_url || d?.image_url || '',
  thumb: d?.main_image_url_thumbnail || d?.image_url_thumbnail || ''
});
const hasPhoto = (d: TreeNode) => Boolean(d.main_image_url || d.image_url);
const text = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();
/** "Serengeti National Park" -> "Serengeti", for a list of names on one line. */
const shortName = (name: string) => name.replace(/\s+(National Park|National Reserve|Game Reserve|Conservation Area)$/i, '');

/**
 * The Destinations menu: one entry per hub with something published. A
 * region with several places is one link; a region with one place links that
 * place; gateways (Arusha, Moshi, Nairobi) are listed by name at the end.
 * Photos and text come from the same records, so nothing is written here.
 */
export function menuHubs(hubs: HubGroup[]): MenuHub[] {
  return hubs
    .map((hub): MenuHub => {
      const links: MenuLink[] = [];
      const gateways: TreeNode[] = [];
      const placeLink = (d: TreeNode): MenuLink => ({
        key: `p:${d.id}`,
        label: d.name,
        href: destinationPath(d),
        ...photoOf(d),
        note: text(d.short_description),
        description: text(d.short_description)
      });
      for (const region of hub.regions) {
        const places = region.items.filter((d) => {
          if (d.kind !== 'gateway') return true;
          gateways.push(d);
          return false;
        });
        if (region.record || places.length > 1) {
          const cover = region.record && hasPhoto(region.record) ? region.record : places.find(hasPhoto) ?? null;
          links.push({
            key: `r:${hub.key}:${region.slug}`,
            label: regionName(region.label),
            href: regionHref(hub, region),
            ...photoOf(cover),
            note: places.map((d) => shortName(d.name)).join(', '),
            description: text(region.record?.short_description) || places.map((d) => d.name).join(', ')
          });
        } else if (places.length === 1) links.push(placeLink(places[0]));
      }
      for (const gateway of gateways) links.push(placeLink(gateway));
      const cover = hub.record && hasPhoto(hub.record) ? photoOf(hub.record) : links.find((l) => l.image) ?? { image: '', thumb: '' };
      return {
        key: hub.key,
        label: hub.label,
        href: hubHref(hub),
        country: hub.country,
        count: hub.count,
        image: cover.image,
        thumb: cover.thumb,
        description: text(hub.record?.short_description),
        links
      };
    })
    .filter((entry) => entry.links.length || hubs.find((h) => h.key === entry.key)?.record);
}

/** The menu as plain links: one column per hub. */
export const menuColumns = (hubs: HubGroup[]): MenuColumn[] =>
  menuHubs(hubs).map(({ key, label, href, links }) => ({ key, label, href, links: links.map(({ label, href }) => ({ label, href })) }));

/** The hubs grouped by country, in the brief's order: one menu column per country. */
export const menuCountries = (entries: MenuHub[]): { country: string; hubs: MenuHub[] }[] => {
  const groups: { country: string; hubs: MenuHub[] }[] = [];
  for (const entry of entries) {
    const group = groups.find((g) => g.country === entry.country);
    if (group) group.hubs.push(entry);
    else groups.push({ country: entry.country, hubs: [entry] });
  }
  return groups;
};

export type Crumb = { name: string; path: string | null };

/**
 * Destinations › Hub › Region › Place, from the Parent field. A level whose
 * page is not published yet is shown as text, so the trail is always whole:
 * "Destinations › Tanzania › Northern Circuit › Serengeti National Park".
 */
export function breadcrumbTrail(d: TreeNode | Destination, items: TreeNode[]): Crumb[] {
  const byId = new Map(items.map((x) => [x.id, x]));
  const trail: (Crumb & { hub?: boolean })[] = [];
  let parentId = d.parent_id ?? null;
  for (let depth = 0; parentId && depth < 4; depth++) {
    const parent = byId.get(parentId);
    if (!parent) {
      // A parent that is not published (yet): a region page still in draft.
      if (d.kind !== 'region' && d.region && !GROUPING_REGIONS.includes(d.region)) trail.unshift({ name: regionName(d.region), path: null });
      break;
    }
    trail.unshift({ name: parent.kind === 'hub' ? hubLabel(parent.hub) || parent.name : parent.name, path: destinationPath(parent), hub: parent.kind === 'hub' });
    parentId = parent.parent_id ?? null;
  }
  if (d.kind !== 'hub' && isHubKey(d.hub) && !trail.some((c) => c.hub)) {
    const hubRecord = items.find((x) => x.kind === 'hub' && x.hub === d.hub);
    trail.unshift({ name: hubLabel(d.hub), path: hubRecord ? destinationPath(hubRecord) : null, hub: true });
  }
  const self = d.kind === 'hub' ? hubLabel(d.hub) || d.name : d.name;
  return [{ name: tr('nav.destinations'), path: '/destinations' }, ...trail.map(({ name, path }) => ({ name, path })), { name: self, path: destinationPath(d) }];
}

/**
 * "Pairs well with" for a place: the ones its page names (in that order), else
 * its guide's links, kept to its own hub and the Zanzibar and Kilimanjaro hubs
 * (never a random card from another country), topped up from its own hub.
 */
export function pairsFor(d: Destination, items: TreeNode[], named: string[], guideLinked: string[], limit = 4): TreeNode[] {
  const others = items.filter((x) => x.id !== d.id && x.slug !== d.slug && x.kind !== 'region');
  const bySlug = (slug: string) => others.find((x) => x.slug === slug);
  if (named.length) return named.map(bySlug).filter((x): x is TreeNode => Boolean(x)).slice(0, limit);
  const allowed = (x: TreeNode) =>
    (isHubKey(d.hub) && x.hub === d.hub) || (x.kind === 'hub' && (x.hub === 'zanzibar' || x.hub === 'kilimanjaro'));
  const picked: TreeNode[] = [];
  const add = (x: TreeNode | undefined) => {
    if (x && allowed(x) && !picked.some((p) => p.id === x.id) && picked.length < limit) picked.push(x);
  };
  guideLinked.forEach((slug) => add(bySlug(slug)));
  const sameRegion = others.filter((x) => x.hub === d.hub && x.region === d.region && x.kind !== 'hub').sort(bySort);
  const sameHub = others.filter((x) => x.hub === d.hub && x.kind !== 'hub').sort(bySort);
  [...sameRegion, ...sameHub].forEach(add);
  others.filter((x) => x.kind === 'hub').forEach(add);
  return picked;
}

/** The hubs a hub page pairs with: the ones it names, else every other hub with a page. */
export function hubPairs(hubKey: HubKey, named: string[] | undefined, hubs: HubGroup[]): HubGroup[] {
  const keys = (named?.length ? named : HUBS.map((h) => h.key)).filter((k) => k !== hubKey);
  return keys
    .map((k) => hubs.find((h) => h.key === k))
    .filter((h): h is HubGroup => Boolean(h?.record));
}

/** Ids of every published place, route and gateway in a hub (or one region of it). */
export const memberIds = (hub: HubGroup | undefined, regionLabel?: string): string[] =>
  (hub?.regions ?? [])
    .filter((r) => !regionLabel || r.label === regionLabel)
    .flatMap((r) => r.items.map((d) => d.id));

// ── The editor's checks ─────────────────────────────────────────────────────
// The same rules the API enforces (tour-site-bckend
// src/utils/destination-taxonomy.ts), so the editor says what is wrong before
// saving, next to the field.

const NEEDS_REGION: readonly string[] = ['place', 'route', 'gateway'];
export type HierarchyIssue = { field: string; section: string; message: string };

/**
 * What is wrong with a destination's type, hub, region and card. Region and
 * hub-address problems always; the rest only when it is to be published.
 */
export function hierarchyIssues(record: Record<string, unknown>): HierarchyIssue[] {
  const issues: HierarchyIssue[] = [];
  const text = (key: string) => (typeof record[key] === 'string' ? (record[key] as string).trim() : '');
  const add = (field: string, message: string, section = 'overview') => issues.push({ field, section, message });
  const kind = text('kind');
  const hub = record.hub;
  const region = text('region');
  if (region && isHubKey(hub) && !HUB_REGIONS[hub].includes(region)) {
    add('region', `"${region}" is not a region of ${hubLabel(hub)}. Choose one of: ${HUB_REGIONS[hub].join(', ')}.`);
  }
  if (kind === 'hub' && isHubKey(hub) && text('slug') && text('slug') !== hub) {
    add('slug', `A hub page lives at /destinations/${hub}, so its page address must be "${hub}".`);
  }
  if (kind === 'hub' && region) add('region', 'A hub has no region; leave Region empty.');
  if (record.status !== 'published') return issues;

  if (!kind) add('kind', 'Choose a type (Hub, Region, Place, Route or Gateway).');
  if (!isHubKey(hub)) add('hub', 'Choose the hub this destination belongs to.');
  if (!(DESTINATION_COUNTRIES as readonly string[]).includes(text('country'))) add('country', 'Country must be Tanzania or Kenya.');
  if (NEEDS_REGION.includes(kind) && !region) add('region', 'Choose a region.');
  const short = text('short_description');
  if (!short) add('short_description', 'Add a short description; it is what the cards show.');
  else {
    if (short.length > SHORT_DESCRIPTION_MAX) {
      add('short_description', `Keep the short description to ${SHORT_DESCRIPTION_MAX} characters (it has ${short.length}).`);
    }
    if (/<[a-z/][^>]*>/i.test(short) || /^[[{]/.test(short)) add('short_description', 'The short description must be plain text, without HTML or code.');
  }
  if (!text('main_image_url') && !text('image_url')) add('main_image_url', 'Add a card image.', 'images');
  return issues;
}
