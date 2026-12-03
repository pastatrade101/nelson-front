import test from 'node:test';
import assert from 'node:assert/strict';
import {
  breadcrumbTrail,
  buildHubs,
  destinationPath,
  hubPairs,
  memberIds,
  menuColumns,
  menuCountries,
  menuHubs,
  pairsFor,
  regionSlug
} from '../src/lib/destinationHubs.ts';

// Published records as the 2026-11-30 migration tags them. The region pages,
// the Kilimanjaro and Kenya hubs and the new places start as drafts, so they
// are not in the published tree.
let n = 0;
const rec = (slug, kind, hub, region, parent, sort = 1, extra = {}) => ({
  id: `id-${slug}`, name: extra.name ?? slug, slug, kind, hub, region, parent_id: parent ? `id-${parent}` : null, sort_order: sort, also_in_hubs: [], ...extra, _n: n++
});
const TREE = [
  rec('tanzania', 'hub', 'tanzania', null, null, 1, { name: 'Tanzania Safari' }),
  rec('zanzibar', 'hub', 'zanzibar', null, null, 3, { name: 'Zanzibar' }),
  rec('arusha-tanzania', 'gateway', 'tanzania', 'Northern Circuit', 'northern-circuit', 0, { name: 'Arusha' }),
  rec('arusha-national-park', 'place', 'tanzania', 'Northern Circuit', 'northern-circuit', 1, { name: 'Arusha National Park' }),
  rec('tarangire-national-park', 'place', 'tanzania', 'Northern Circuit', 'northern-circuit', 2, { name: 'Tarangire National Park' }),
  rec('serengeti-national-park-tanzania', 'place', 'tanzania', 'Northern Circuit', 'northern-circuit', 5, { name: 'Serengeti National Park' }),
  rec('nyerere', 'place', 'tanzania', 'Southern Circuit', 'southern-circuit', 1, { name: 'Nyerere' }),
  rec('ruaha', 'place', 'tanzania', 'Southern Circuit', 'southern-circuit', 2, { name: 'Ruaha' }),
  rec('mafia-island', 'place', 'tanzania', 'Coast', 'tanzania', 1, { name: 'Mafia Island' }),
  rec('pemba-island', 'place', 'zanzibar', 'Pemba', 'zanzibar', 1, { name: 'Pemba Island' }),
  rec('nairobi-kenya', 'gateway', 'kenya', 'Gateway', 'kenya', 1, { name: 'Nairobi' }),
  rec('maasai-mara', 'place', 'kenya', 'Southern Kenya', 'southern-kenya', 1, { name: 'Maasai Mara' }),
  rec('amboseli-national-park', 'place', 'kenya', 'Southern Kenya', 'southern-kenya', 2, { name: 'Amboseli National Park' }),
  rec('lake-nakuru-national-park', 'place', 'kenya', 'Rift Valley Lakes', 'rift-valley-lakes', 1, { name: 'Lake Nakuru National Park' })
];
const find = (slug) => TREE.find((d) => d.slug === slug);

test('hubs come in the brief\'s order, Tanzania first, with their regions in order', () => {
  const hubs = buildHubs(TREE);
  assert.deepEqual(hubs.map((h) => h.key), ['tanzania', 'kilimanjaro', 'zanzibar', 'kenya']);
  const tz = hubs[0];
  assert.deepEqual(tz.regions.map((r) => r.label), ['Northern Circuit', 'Southern Circuit', 'Coast']);
  assert.deepEqual(tz.regions[0].items.map((d) => d.slug), ['arusha-tanzania', 'arusha-national-park', 'tarangire-national-park', 'serengeti-national-park-tanzania']);
  assert.equal(tz.count, 7);
  assert.equal(hubs[1].count, 0, 'Kilimanjaro has nothing published yet');
  assert.equal(hubs[3].record, null, 'Kenya hub is a draft');
});

test('regions and routes live under their hub; hubs and places keep flat addresses', () => {
  assert.equal(destinationPath({ slug: 'northern-circuit', kind: 'region', hub: 'tanzania' }), '/destinations/tanzania/northern-circuit');
  assert.equal(destinationPath({ slug: 'lemosho-route', kind: 'route', hub: 'kilimanjaro' }), '/destinations/kilimanjaro/lemosho-route');
  assert.equal(destinationPath({ slug: 'serengeti-national-park-tanzania', kind: 'place', hub: 'tanzania' }), '/destinations/serengeti-national-park-tanzania');
  assert.equal(destinationPath({ slug: 'kenya', kind: 'hub', hub: 'kenya' }), '/destinations/kenya');
  assert.equal(regionSlug('Laikipia & the North'), 'laikipia-and-the-north');
});

test('the menu has a column per hub with something published, gateways last', () => {
  const columns = menuColumns(buildHubs(TREE));
  assert.deepEqual(columns.map((c) => c.label), ['Tanzania', 'Zanzibar', 'Kenya'], 'Kilimanjaro is hidden until something is published');
  const tz = columns[0];
  assert.equal(tz.href, '/destinations/tanzania');
  assert.deepEqual(tz.links, [
    { label: 'Northern Circuit', href: '/destinations/tanzania#northern-circuit' },
    { label: 'Southern Circuit', href: '/destinations/tanzania#southern-circuit' },
    { label: 'Mafia Island', href: '/destinations/mafia-island' },
    { label: 'Arusha', href: '/destinations/arusha-tanzania' }
  ]);
  const ke = columns[2];
  assert.equal(ke.href, '/destinations?hub=kenya', 'a hub in draft links the filtered directory');
  assert.deepEqual(ke.links.map((l) => l.label), ['Southern Kenya', 'Lake Nakuru National Park', 'Nairobi']);
  assert.equal(ke.links[0].href, '/destinations?hub=kenya&region=southern-kenya');
});

test('a published region page takes over its region\'s link', () => {
  const tree = [...TREE, rec('northern-circuit', 'region', 'tanzania', 'Northern Circuit', 'tanzania', 1, { name: 'Northern Circuit' })];
  const tz = menuColumns(buildHubs(tree))[0];
  assert.equal(tz.links[0].href, '/destinations/tanzania/northern-circuit');
});

test('menu rows carry their own photo and text; regions list their places', () => {
  const photo = (slug, text) => ({ main_image_url: `https://cdn.test/${slug}.jpg`, main_image_url_thumbnail: `https://cdn.test/${slug}-t.webp`, short_description: text });
  const tree = TREE.map((d) =>
    d.slug === 'tarangire-national-park' ? { ...d, ...photo(d.slug, 'Elephants  and baobabs.') }
      : d.slug === 'mafia-island' ? { ...d, ...photo(d.slug, 'Whale sharks.') }
        : d.slug === 'tanzania' ? { ...d, ...photo(d.slug, 'The Serengeti and more.') }
          : d
  );
  const [tz] = menuHubs(buildHubs(tree));
  const northern = tz.links[0];
  assert.equal(northern.note, 'Arusha, Tarangire, Serengeti', 'park names shortened, gateway left out');
  assert.equal(northern.description, 'Arusha National Park, Tarangire National Park, Serengeti National Park');
  assert.equal(northern.image, 'https://cdn.test/tarangire-national-park.jpg', 'the first place with a photo covers the region');
  assert.equal(northern.thumb, 'https://cdn.test/tarangire-national-park-t.webp');
  const mafia = tz.links.find((l) => l.label === 'Mafia Island');
  assert.equal(mafia.note, 'Whale sharks.');
  assert.equal(tz.links[1].image, '', 'no photo on file: none invented');
  assert.equal(tz.image, 'https://cdn.test/tanzania.jpg');
  assert.equal(tz.description, 'The Serengeti and more.');
  assert.equal(tz.count, 7);
  assert.equal(new Set(tz.links.map((l) => l.key)).size, tz.links.length, 'keys are unique');
});

test('the menu groups hubs by country, in order', () => {
  const groups = menuCountries(menuHubs(buildHubs(TREE)));
  assert.deepEqual(groups.map((g) => [g.country, g.hubs.map((h) => h.key)]), [['Tanzania', ['tanzania', 'zanzibar']], ['Kenya', ['kenya']]]);
});

test('breadcrumbs: Destinations › Hub › Region › Place, unpublished levels as text', () => {
  assert.deepEqual(breadcrumbTrail(find('serengeti-national-park-tanzania'), TREE), [
    { name: 'Destinations', path: '/destinations' },
    { name: 'Tanzania', path: '/destinations/tanzania' },
    { name: 'Northern Circuit', path: null },
    { name: 'Serengeti National Park', path: '/destinations/serengeti-national-park-tanzania' }
  ]);
  assert.deepEqual(breadcrumbTrail(find('pemba-island'), TREE).map((c) => c.name), ['Destinations', 'Zanzibar', 'Pemba Island']);
  assert.deepEqual(breadcrumbTrail(find('maasai-mara'), TREE), [
    { name: 'Destinations', path: '/destinations' },
    { name: 'Kenya', path: null },
    { name: 'Southern Kenya', path: null },
    { name: 'Maasai Mara', path: '/destinations/maasai-mara' }
  ]);
  assert.deepEqual(breadcrumbTrail(find('tanzania'), TREE).map((c) => c.name), ['Destinations', 'Tanzania']);
  const withRegion = [...TREE, rec('northern-circuit', 'region', 'tanzania', 'Northern Circuit', 'tanzania', 1, { name: 'Northern Circuit' })];
  assert.deepEqual(breadcrumbTrail(find('serengeti-national-park-tanzania'), withRegion).map((c) => c.path), [
    '/destinations', '/destinations/tanzania', '/destinations/tanzania/northern-circuit', '/destinations/serengeti-national-park-tanzania'
  ]);
});

test('pairs stay in the hub (plus Zanzibar and Kilimanjaro), never another country', () => {
  const serengeti = find('serengeti-national-park-tanzania');
  const pairs = pairsFor(serengeti, TREE, [], ['maasai-mara', 'zanzibar', 'ngorongoro']);
  assert.ok(!pairs.some((p) => p.hub === 'kenya'), 'the guide\'s Maasai Mara link is not a Tanzania pairing');
  assert.equal(pairs[0].slug, 'zanzibar', 'the guide\'s own links come first');
  assert.equal(pairs.length, 4);
  const mara = pairsFor(find('maasai-mara'), TREE, [], []);
  assert.deepEqual(mara.map((p) => p.slug).slice(0, 3), ['amboseli-national-park', 'lake-nakuru-national-park', 'nairobi-kenya'], 'same region first, then the hub in sort order');
  // Names the editor picked are kept exactly.
  assert.deepEqual(pairsFor(serengeti, TREE, ['maasai-mara'], []).map((p) => p.slug), ['maasai-mara']);
});

test('hub pairings and members', () => {
  const hubs = buildHubs(TREE);
  assert.deepEqual(hubPairs('kenya', ['tanzania', 'zanzibar'], hubs).map((h) => h.key), ['tanzania', 'zanzibar']);
  assert.deepEqual(hubPairs('tanzania', ['kilimanjaro', 'zanzibar'], hubs).map((h) => h.key), ['zanzibar'], 'a hub in draft is not offered');
  assert.deepEqual(hubPairs('zanzibar', [], hubs).map((h) => h.key), ['tanzania']);
  assert.equal(memberIds(hubs[0]).length, 7);
  assert.deepEqual(memberIds(hubs[0], 'Southern Circuit'), ['id-nyerere', 'id-ruaha']);
});

test('a cross-listed record shows on the other hub', () => {
  const tree = TREE.map((d) => (d.slug === 'zanzibar' ? { ...d, also_in_hubs: ['tanzania'] } : d));
  assert.deepEqual(buildHubs(tree)[0].alsoHere.map((d) => d.slug), ['zanzibar']);
});

test('the editor flags what the API would refuse, next to the field', async () => {
  const { hierarchyIssues } = await import('../src/lib/destinationHubs.ts');
  const serengeti = {
    status: 'published', kind: 'place', hub: 'tanzania', country: 'Tanzania', region: 'Northern Circuit', slug: 'serengeti-national-park-tanzania',
    short_description: 'Endless plains, the Great Migration and big cats on the move.', main_image_url: 'https://cdn.example.com/s.jpg'
  };
  assert.deepEqual(hierarchyIssues(serengeti), []);
  const long = hierarchyIssues({ ...serengeti, short_description: 'x'.repeat(161) });
  assert.deepEqual(long.map((i) => [i.field, i.section]), [['short_description', 'overview']]);
  assert.match(long[0].message, /160 characters \(it has 161\)/);
  assert.deepEqual(hierarchyIssues({ ...serengeti, main_image_url: '' }).map((i) => [i.field, i.section]), [['main_image_url', 'images']]);
  assert.deepEqual(hierarchyIssues({ ...serengeti, region: 'Narok County' }).map((i) => i.field), ['region']);
  assert.deepEqual(hierarchyIssues({ ...serengeti, kind: 'hub', slug: 'tanzania-safari', region: '' }).map((i) => i.field), ['slug']);
  // A draft may be incomplete, but never in the wrong region.
  assert.deepEqual(hierarchyIssues({ status: 'draft', kind: '', hub: '', short_description: '' }), []);
  assert.deepEqual(hierarchyIssues({ status: 'draft', hub: 'kenya', region: 'Northern Circuit' }).map((i) => i.field), ['region']);
  const blank = hierarchyIssues({ status: 'published', country: 'East Africa' }).map((i) => i.field);
  assert.deepEqual(blank, ['kind', 'hub', 'country', 'short_description', 'main_image_url']);
});

test('a grouping (Gateway, Routes) is never a breadcrumb level', () => {
  const lemosho = rec('lemosho-route', 'route', 'kilimanjaro', 'Routes', 'kilimanjaro', 2, { name: 'Lemosho Route' });
  assert.deepEqual(breadcrumbTrail(lemosho, TREE), [
    { name: 'Destinations', path: '/destinations' },
    { name: 'Kilimanjaro', path: null },
    { name: 'Lemosho Route', path: '/destinations/kilimanjaro/lemosho-route' }
  ]);
  assert.deepEqual(breadcrumbTrail(find('nairobi-kenya'), TREE).map((c) => c.name), ['Destinations', 'Kenya', 'Nairobi']);
});
