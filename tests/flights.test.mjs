import test from 'node:test';
import assert from 'node:assert/strict';
import {
  daysLabel,
  defaultRouteFaqs,
  fareLine,
  fareShort,
  flightTime,
  flightTimeWords,
  frequencyLabel,
  guideFaqs,
  placeLabels,
  previewFare,
  projectAirstrips,
  routeAnswer,
  slugify,
  splitGuide,
  validityText
} from '../src/lib/flights.ts';
import { airstripLd, hubLd, routeLd, TALA_LICENCE } from '../src/lib/flightsLd.ts';

// TEST fixtures only: shapes as the API sends them, not real schedules or fares.
const LABEL = 'From US$ {fare} per person, one way. Included in your Emnel quote.';
const ark = { id: 'a1', name: 'Arusha', slug: 'arusha', code: 'ARK', code_is_iata: true, published: true };
const kot = { id: 'a2', name: 'Kogatende', slug: 'serengeti-kogatende', code: 'KOT', code_is_iata: false, published: true };
const sus = { id: 'a3', name: 'Seronera', slug: 'serengeti-seronera', code: 'SEU', code_is_iata: false, published: true };

const route = (over = {}) => ({
  id: 'r1',
  slug: 'arusha-to-serengeti-kogatende',
  name: 'Arusha to Kogatende',
  from: ark,
  to: kot,
  operator: 'Flightlink',
  flight_minutes: 70,
  flight_time: '1 hr 10',
  routing: 'direct',
  via: [],
  departures_per_day: 3,
  departures_per_week: 21,
  from_fare_usd: 115,
  valid_from: '2027-03-01',
  valid_to: '2028-05-31',
  reviewed_at: '2026-12-01',
  noindex: false,
  sort_order: 0,
  updated_at: '2026-12-01T10:00:00Z',
  departures: [{ departs: '07:30', arrives: '08:40', days: [1, 2, 3, 4, 5, 6, 7], aircraft: null, operator: null, via: [] }],
  intro: null,
  faqs: [],
  meta_title: null,
  meta_description: null,
  og_image_url: null,
  ...over
});

test('flight times read "1 hr 05" in tables and "about 1 hour 5 minutes" in sentences', () => {
  assert.equal(flightTime(65), '1 hr 05');
  assert.equal(flightTime(60), '1 hr');
  assert.equal(flightTime(45), '45 min');
  assert.equal(flightTime(null), '');
  assert.equal(flightTimeWords(65), 'about 1 hour 5 minutes');
  assert.equal(flightTimeWords(120), 'about 2 hours');
});

test('days and frequency labels', () => {
  assert.equal(daysLabel([1, 2, 3, 4, 5, 6, 7]), 'Daily');
  assert.equal(daysLabel([5, 1, 2, 3, 4]), 'Mon–Fri');
  assert.equal(daysLabel([1, 3, 5]), 'Mon, Wed, Fri');
  assert.equal(daysLabel([]), '');
  assert.equal(frequencyLabel({ departures_per_day: 3, departures_per_week: 21 }), '3 a day');
  assert.equal(frequencyLabel({ departures_per_day: 0, departures_per_week: 3 }), '3 a week');
});

test('a blank fare reads "On request", never a number', () => {
  assert.equal(fareShort(null), 'On request');
  assert.equal(fareShort(1250), 'US$ 1,250');
  assert.equal(fareLine(LABEL, 115), 'From US$ 115 per person, one way. Included in your Emnel quote.');
  assert.match(fareLine(LABEL, null), /^Fare on request/);
});

test('the route answer is built from data and stays near 40 words', () => {
  const answer = routeAnswer(route(), LABEL);
  assert.equal(
    answer,
    'The Arusha to Kogatende flight takes about 1 hour 10 minutes and runs 3 times a day direct. From US$ 115 per person, one way. Included in your Emnel quote.'
  );
  assert.ok(answer.split(/\s+/).length <= 45);
  const via = routeAnswer(route({ routing: 'via', via: [sus], from_fare_usd: null }), LABEL);
  assert.match(via, /with a stop at Seronera \(SEU\)/);
  assert.match(via, /Fares are on request/);
});

test('default route questions use only the route data, at most five', () => {
  const faqs = defaultRouteFaqs(route(), { area_served: 'Northern Serengeti', drive_time: '30 minutes', name: 'Kogatende', code: 'KOT' }, LABEL);
  assert.ok(faqs.length >= 3 && faqs.length <= 5);
  assert.equal(faqs[0].question, 'How long is the flight from Arusha to Kogatende?');
  assert.ok(faqs.every((f) => f.answer.length > 10));
  assert.ok(faqs.some((f) => f.answer.includes('EAT')));
});

test('the admin fare preview matches the API: net + markup, rounded up to the step', () => {
  assert.equal(previewFare(100, '', 15, 5), 115);
  assert.equal(previewFare(101, null, 15, 5), 120); // 116.15 rounds up to 120
  assert.equal(previewFare(100, 0, 15, 5), 100); // a route's own 0% markup
  assert.equal(previewFare(99.99, 20, 15, 10), 120);
  assert.equal(previewFare('', 15, 15, 5), null);
  assert.equal(previewFare(-5, 15, 15, 5), null);
});

test('validity reads as months', () => {
  assert.equal(validityText('2027-03-01', '2028-05-31'), 'Mar 2027 – May 2028');
  assert.equal(validityText(null, '2028-05-31'), '');
});

test('the fly-in safaris sit at the marker, else before the third part', () => {
  const p = (title) => ({ type: 'part', title });
  const t = (body) => ({ type: 'richtext', body });
  const marked = splitGuide([p('A'), t('a'), { type: 'flyin_tours', title: 'Safaris' }, p('B')]);
  assert.equal(marked.before.length, 2);
  assert.equal(marked.after.length, 1);
  assert.equal(marked.marker.title, 'Safaris');
  const three = splitGuide([p('Fly in or drive?'), t('a'), p('What is a bush flight like?'), t('b'), p('Practical'), t('c')]);
  assert.deepEqual(three.before.map((b) => b.title ?? b.body), ['Fly in or drive?', 'a', 'What is a bush flight like?', 'b']);
  assert.equal(three.after[0].title, 'Practical');
  const short = splitGuide([p('A'), t('a')]);
  assert.equal(short.after.length, 0);
  assert.equal(slugify('Fly in or drive?'), 'fly-in-or-drive');
});

test('guide FAQ blocks become FAQPage questions; empty items are dropped', () => {
  const faqs = guideFaqs([{ type: 'faq', items: [{ q: 'Q1?', a: 'A1.' }, { q: '', a: 'x' }] }, { type: 'richtext', body: 'x' }]);
  assert.deepEqual(faqs, [{ question: 'Q1?', answer: 'A1.' }]);
});

test('the map projection keeps every airstrip inside the box', () => {
  const map = projectAirstrips(
    [
      { latitude: -3.37, longitude: 36.63 },
      { latitude: -1.58, longitude: 34.88 },
      { latitude: null, longitude: 35 }
    ],
    { width: 1000, pad: 80 }
  );
  assert.equal(map.points.length, 2);
  for (const pt of map.points) {
    assert.ok(pt.x >= 0 && pt.x <= 1000);
    assert.ok(pt.y >= 0 && pt.y <= map.height);
  }
});

test('an airstrip is an Airport with iataCode only when its code is IATA', () => {
  const url = 'https://example.test/tanzania-safari-flights';
  const a = airstripLd({ ...ark, latitude: -3.37, longitude: 36.63, area_served: 'Arusha' }, url);
  assert.equal(a['@type'], 'Airport');
  assert.equal(a.iataCode, 'ARK');
  const k = airstripLd({ ...kot, latitude: -1.58, longitude: 34.88, area_served: null }, url);
  assert.equal(k['@type'], 'Place');
  assert.equal(k.iataCode, undefined);
  assert.equal(k.geo.latitude, -1.58);
});

test('route data has an Offer only with a fare, and skips an unpublished hub in the breadcrumb', () => {
  const base = { origin: 'https://example.test', hubPath: '/tanzania-safari-flights', title: 'T', description: 'D', faqs: [], fromAirstrip: null, toAirstrip: null, publisherName: 'Emnel Adventures' };
  const withFare = routeLd({ ...base, route: route(), hubPublished: true });
  const offer = withFare['@graph'].find((n) => n['@type'] === 'Offer');
  assert.equal(offer.price, 115);
  assert.equal(offer.priceCurrency, 'USD');
  assert.equal(offer.validThrough, '2028-05-31');
  const crumbs = withFare['@graph'].find((n) => n['@type'] === 'BreadcrumbList');
  assert.equal(crumbs.itemListElement.length, 3);

  const onRequest = routeLd({ ...base, route: route({ from_fare_usd: null }), hubPublished: false });
  assert.equal(onRequest['@graph'].find((n) => n['@type'] === 'Offer'), undefined);
  assert.equal(onRequest['@graph'].find((n) => n['@type'] === 'BreadcrumbList').itemListElement.length, 2);
});

test('the hub names Emnel as publisher by @id (the sitewide node carries the licence) and lists the routes', () => {
  const ld = hubLd({
    origin: 'https://example.test',
    path: '/tanzania-safari-flights',
    hub: { updated_at: '2026-12-01T10:00:00Z', reviewed_at: '2026-12-01' },
    title: 'Tanzania safari flights',
    description: '',
    routes: [route()],
    airstrips: [],
    faqs: [{ question: 'Q?', answer: 'A.' }],
    publisherName: 'Emnel Adventures'
  });
  const types = ld['@graph'].map((n) => n['@type']);
  assert.deepEqual(types, ['WebPage', 'BreadcrumbList', 'ItemList', 'FAQPage']);
  assert.deepEqual(ld['@graph'][0].publisher, { '@id': 'https://example.test/#organization' });
  assert.equal(TALA_LICENCE, '019092');
  assert.equal(ld['@graph'][2].itemListElement[0].url, 'https://example.test/tanzania-safari-flights/arusha-to-serengeti-kogatende');
  assert.equal(ld['@graph'][0].dateModified, '2026-12-01T10:00:00Z');
});

test('map labels never cover each other or another dot', () => {
  // Two airstrips on one latitude, close together (as Arusha and Lake Manyara are).
  const pts = [
    { x: 170, y: 300, text: 'Lake Manyara LKY' },
    { x: 257, y: 300, text: 'Arusha ARK' },
    { x: 60, y: 60, text: 'Kogatende KOT' },
    { x: 70, y: 140, text: 'Seronera SEU' }
  ];
  const labels = placeLabels(pts, { width: 640, height: 600, fontSize: 24 });
  const hit = (a, b) => Math.min(a.x2, b.x2) > Math.max(a.x1, b.x1) && Math.min(a.y2, b.y2) > Math.max(a.y1, b.y1);
  for (let i = 0; i < labels.length; i++) {
    for (let j = i + 1; j < labels.length; j++) assert.ok(!hit(labels[i].box, labels[j].box), `${pts[i].text} / ${pts[j].text}`);
    for (let j = 0; j < pts.length; j++) {
      if (j === i) continue;
      const dot = { x1: pts[j].x - 9, y1: pts[j].y - 9, x2: pts[j].x + 9, y2: pts[j].y + 9 };
      assert.ok(!hit(labels[i].box, dot), `${pts[i].text} covers ${pts[j].text}'s dot`);
    }
  }
  // Same input, same output (server and browser agree).
  assert.deepEqual(placeLabels(pts, { width: 640, height: 600 }), placeLabels(pts, { width: 640, height: 600 }));
});
