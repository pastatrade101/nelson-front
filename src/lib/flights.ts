/**
 * Tanzania safari flights (Nelson's brief, 21 Nov 2026): the shapes the
 * flights API sends and the wording rules the hub and route pages share.
 * Visible text comes from $lib/i18n/ui (`lang` is passed by load functions).
 *
 * Fares arrive already worked out as the public "from" fare (net fares never
 * leave the API). Times are 24-hour East Africa Time, stated once per page.
 */

import { get } from 'svelte/store';
import { DEFAULT_LOCALE, LOCALE_TAGS, isKnownLocale, type KnownLocale } from '$lib/i18n/locale';
import { formatterFor, locale, tr, translateIn, type Params } from '$lib/i18n/ui';

export const FLIGHTS_PATH = '/tanzania-safari-flights';
/** English forms of the two lines below; pages show them with $t('flights.promise') and $t('flights.timezone_note'). */
export const FLIGHT_PROMISE = 'Our team times the flights around your game drives, and our guide meets you on the airstrip.';
export const TIMEZONE_NOTE = 'All times are local, East Africa Time (EAT, UTC+3).';

export type AirstripRef = { id: string; name: string; slug: string; code: string | null; code_is_iata: boolean; published: boolean };

export type FlightDeparture = {
  departs: string;
  arrives: string;
  days: number[];
  aircraft: string | null;
  operator: string | null;
  via: AirstripRef[];
};

export type FlightRouteSummary = {
  id: string;
  slug: string;
  name: string;
  from: AirstripRef | null;
  to: AirstripRef | null;
  operator: string;
  flight_minutes: number | null;
  flight_time: string;
  routing: 'direct' | 'via' | null;
  via: AirstripRef[];
  departures_per_day: number;
  departures_per_week: number;
  from_fare_usd: number | null;
  valid_from: string | null;
  valid_to: string | null;
  reviewed_at: string | null;
  noindex: boolean;
  sort_order: number;
  updated_at: string;
};

export type FlightFaq = { question: string; answer: string };

export type FlightRoute = FlightRouteSummary & {
  departures: FlightDeparture[];
  intro: string | null;
  faqs: FlightFaq[];
  meta_title: string | null;
  meta_description: string | null;
  og_image_url: string | null;
};

export type FlightDestination = { id: string; name: string; slug: string; kind?: string | null; hub?: string | null };

export type FlightAirstrip = {
  id: string;
  name: string;
  slug: string;
  code: string | null;
  code_is_iata: boolean;
  area_served: string | null;
  drive_time: string | null;
  latitude: number | null;
  longitude: number | null;
  short_description: string | null;
  image_url: string | null;
  image_alt: string | null;
  sort_order: number;
  updated_at: string;
  destination: FlightDestination | null;
  lodges: { id: string; name: string; slug: string }[];
};

export type FlightTourCard = {
  id: string;
  title: string;
  slug: string;
  short_description?: string | null;
  duration_days?: number | null;
  duration_nights?: number | null;
  price_from?: number | null;
  currency?: string | null;
  main_image_url?: string | null;
  main_image_url_thumbnail?: string | null;
  banner_image_url?: string | null;
  comfort_tiers?: string[] | null;
};

export type FlightsHubPage = {
  h1: string | null;
  answer: string | null;
  hero_image_url: string | null;
  hero_image_alt: string | null;
  meta_title: string | null;
  meta_description: string | null;
  og_image_url: string | null;
  noindex: boolean;
  key_facts: { label: string; value: string }[];
  guide: Array<{ type: string } & Record<string, unknown>>;
  sources_note: string | null;
  reviewed_at: string | null;
  valid_from: string | null;
  valid_to: string | null;
  updated_at: string;
};

export type FlightsHubData = {
  hub: FlightsHubPage;
  routes: FlightRouteSummary[];
  airstrips: FlightAirstrip[];
  tours: FlightTourCard[];
  price_label: string;
};

export type FlightRouteData = {
  route: FlightRoute;
  from_airstrip: FlightAirstrip | null;
  to_airstrip: FlightAirstrip | null;
  related: FlightRouteSummary[];
  tours: FlightTourCard[];
  price_label: string;
  hub_published: boolean;
};

export type FlightAccessAirstrip = {
  id: string;
  name: string;
  slug: string;
  code: string | null;
  code_is_iata: boolean;
  area_served: string | null;
  drive_time: string | null;
  inbound: FlightRouteSummary[];
};

export const routePath = (slug: string) => `${FLIGHTS_PATH}/${slug}`;

/** Text in `lang` (a load function passes it); without it, in the language of the page being rendered. */
const say = (lang: string | undefined, key: string, params?: Params): string => (lang ? translateIn(lang, key, params) : tr(key, params));
const langOf = (lang?: string): string => lang ?? get(locale);

/** The brief's route title rule. */
export const routeTitle = (name: string, lang?: string) => say(lang, 'flights.route_title', { name });

/** "Kogatende (KOT)": airstrips are named with their code. */
export const airstripLabel = (a: { name: string; code?: string | null } | null | undefined) =>
  a ? (a.code ? `${a.name} (${a.code})` : a.name) : '';

/** "1 hr 05", "1 hr", "45 min". */
export const flightTime = (minutes: number | null | undefined, lang?: string): string => {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return '';
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (!hours) return say(lang, 'flights.time_min', { n: rest });
  return rest ? say(lang, 'flights.time_hr_min', { h: hours, m: String(rest).padStart(2, '0') }) : say(lang, 'flights.time_hr', { h: hours });
};

/** "about 1 hour", "about 1 hour 10 minutes", "about 45 minutes" for sentences. */
export const flightTimeWords = (minutes: number | null | undefined, lang?: string): string => {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return '';
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  const h = hours ? say(lang, 'flights.hours', { count: hours }) : '';
  const m = rest ? say(lang, 'flights.minutes', { count: rest }) : '';
  return say(lang, 'flights.about', { time: [h, m].filter(Boolean).join(' ') });
};

/** "Mon", "Tue" … (1 = Monday) in the page's language. */
const dayName = (day: number, lang?: string): string =>
  new Intl.DateTimeFormat(LOCALE_TAGS[isKnownLocale(langOf(lang)) ? (langOf(lang) as KnownLocale) : DEFAULT_LOCALE], { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, day)));

/** "Daily", "Mon–Fri", "Mon, Wed, Fri". */
export const daysLabel = (days: number[] = [], lang?: string): string => {
  const list = [...new Set(days)].filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b);
  if (list.length === 7) return say(lang, 'flights.daily');
  if (!list.length) return '';
  const run = list.length >= 3 && list.every((d, i) => i === 0 || d === list[i - 1] + 1);
  if (run) return `${dayName(list[0], lang)}–${dayName(list[list.length - 1], lang)}`;
  return list.map((d) => dayName(d, lang)).join(', ');
};

/** "3 a day", "5 a week" or "" (the "Departures a day" column). */
export const frequencyLabel = (r: Pick<FlightRouteSummary, 'departures_per_day' | 'departures_per_week'>, lang?: string): string =>
  r.departures_per_day ? say(lang, 'flights.per_day', { count: r.departures_per_day }) : r.departures_per_week ? say(lang, 'flights.per_week', { count: r.departures_per_week }) : '';

/** "Direct", "Via Seronera" or "". */
export const routingLabel = (r: Pick<FlightRouteSummary, 'routing' | 'via'>, lang?: string): string =>
  r.routing === 'direct' ? say(lang, 'flight_route_page.direct') : r.routing === 'via' ? (r.via.length ? say(lang, 'flights.via', { places: r.via.map((a) => a.name).join(', ') }) : say(lang, 'flights.via_bare')) : '';

const money = (n: number, lang?: string) => formatterFor(langOf(lang)).number(n, { maximumFractionDigits: 0 });

/** "US$ 115" or "On request" (table cells). */
export const fareShort = (fare: number | null | undefined, lang?: string): string => (fare == null ? say(lang, 'common.on_request') : `US$ ${money(fare, lang)}`);

/** The settings' price label with the fare in, or "Fare on request". */
export const fareLine = (label: string, fare: number | null | undefined, lang?: string): string =>
  fare == null ? say(lang, 'flights.fare_on_request') : label.replace('{fare}', money(fare, lang));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthShort = (index: number, lang?: string): string => (langOf(lang) === 'en' ? MONTHS[index] : formatterFor(langOf(lang)).month(index, 'short'));
const parts = (iso: string | null | undefined) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
};

/** "Mar 2027". */
export const monthYear = (iso: string | null | undefined, lang?: string): string => {
  const p = parts(iso);
  return p ? `${monthShort(p.m - 1, lang)} ${p.y}` : '';
};

/** "1 Dec 2026". */
export const dayMonthYear = (iso: string | null | undefined, lang?: string): string => {
  const p = parts(iso);
  return p ? `${p.d} ${monthShort(p.m - 1, lang)} ${p.y}` : '';
};

/** "Mar 2027 – May 2028". */
export const validityText = (from: string | null | undefined, to: string | null | undefined, lang?: string): string =>
  from && to ? `${monthYear(from, lang)} – ${monthYear(to, lang)}` : '';

/** The 40-word answer at the top of a route page, from the data. */
export const routeAnswer = (route: FlightRoute | FlightRouteSummary, priceLabel: string, lang?: string): string => {
  const places = (list: AirstripRef[]) => list.map(airstripLabel).join(` ${say(lang, 'flights.and')} `);
  const how =
    route.routing === 'via' && route.via.length
      ? say(lang, 'flights.stop_at', { places: places(route.via) })
      : route.routing === 'direct'
        ? say(lang, 'flights.direct_lc')
        : '';
  const often = route.departures_per_day
    ? say(lang, 'flights.runs_day', { count: route.departures_per_day })
    : route.departures_per_week
      ? say(lang, 'flights.runs_week', { count: route.departures_per_week })
      : '';
  const time = flightTimeWords(route.flight_minutes, lang);
  // "takes about 1 hour and runs 3 times a day direct"
  const clauses = [
    time ? say(lang, 'flights.takes', { time }) : '',
    often ? `${often}${how ? ` ${how}` : ''}` : how ? say(lang, 'flights.flies', { how }) : ''
  ].filter(Boolean);
  const first = clauses.length
    ? say(lang, 'flights.answer_clauses', { name: route.name, clauses: clauses.join(` ${say(lang, 'flights.and')} `) })
    : say(lang, 'flights.answer_plain', { name: route.name });
  const fare = route.from_fare_usd == null ? say(lang, 'flights.fares_on_request') : fareLine(priceLabel, route.from_fare_usd, lang);
  return `${first} ${fare}`;
};

/**
 * The route FAQ when the editor has not written one: three to five answers
 * built only from the route's own data, each answering in its first sentence.
 */
export const defaultRouteFaqs = (route: FlightRoute, arrival: FlightAirstrip | null, priceLabel: string, lang?: string): FlightFaq[] => {
  const from = route.from?.name ?? '';
  const to = route.to?.name ?? '';
  const out: FlightFaq[] = [];
  const time = flightTimeWords(route.flight_minutes, lang);
  const and = ` ${say(lang, 'flights.and')} `;
  if (time) {
    const stop = route.routing === 'via' && route.via.length ? say(lang, 'flights.faq_stop_suffix', { places: route.via.map(airstripLabel).join(and) }) : route.routing === 'direct' ? say(lang, 'flights.faq_direct_suffix') : '';
    out.push({ question: say(lang, 'flights.faq_time_q', { from, to }), answer: say(lang, 'flights.faq_time_a', { from, to, time, stop }) });
  }
  if (route.departures.length) {
    const times = route.departures.map((d) => `${d.departs} (${daysLabel(d.days, lang).toLowerCase()})`).join(', ');
    const often = route.departures_per_day
      ? say(lang, 'flights.faq_often_day', { count: route.departures_per_day })
      : say(lang, 'flights.faq_often_week', { count: route.departures_per_week });
    out.push({
      question: say(lang, 'flights.faq_count_q', { from, to }),
      answer: say(lang, 'flights.faq_count_a', { often, from, to, times, note: say(lang, 'flights.timezone_note') })
    });
  }
  out.push({
    question: say(lang, 'flights.faq_fare_q', { from, to }),
    answer: route.from_fare_usd == null ? say(lang, 'flights.faq_fare_request', { from, to }) : `${fareLine(priceLabel, route.from_fare_usd, lang)}`
  });
  if (arrival?.area_served) {
    out.push({
      question: say(lang, 'flights.faq_land_q', { to }),
      answer: `${say(lang, 'flights.faq_land_a', { airstrip: airstripLabel(arrival), area: arrival.area_served })}${arrival.drive_time ? ` ${say(lang, 'flights.faq_camps_away', { drive: arrival.drive_time })}` : ''}`
    });
  }
  const valid = validityText(route.valid_from, route.valid_to, lang);
  if (valid) {
    out.push({
      question: say(lang, 'flights.faq_valid_q', { from, to }),
      answer: say(lang, 'flights.faq_valid_a', { valid })
    });
  }
  return out.slice(0, 5);
};

/**
 * Airstrip positions on the route map: a flat projection of latitude and
 * longitude into an SVG box (longitude scaled by the cosine of the middle
 * latitude, so distances look right near the equator).
 */
export const projectAirstrips = <T extends { latitude: number | null; longitude: number | null }>(
  airstrips: T[],
  { width = 1000, pad = 70 } = {}
): { width: number; height: number; points: Array<T & { x: number; y: number }> } => {
  const placed = airstrips.filter((a) => Number.isFinite(a.latitude) && Number.isFinite(a.longitude));
  if (!placed.length) return { width, height: 0, points: [] };
  const lats = placed.map((a) => a.latitude as number);
  const lons = placed.map((a) => a.longitude as number);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = Math.max((maxLon - minLon) * k, 0.5);
  const spanY = Math.max(maxLat - minLat, 0.5);
  const scale = (width - pad * 2) / Math.max(spanX, spanY * 0.9);
  const height = Math.round(spanY * scale + pad * 2);
  const offsetX = (width - spanX * scale) / 2;
  return {
    width,
    height,
    points: placed.map((a) => ({
      ...a,
      x: Math.round(offsetX + ((a.longitude as number) - minLon) * k * scale),
      y: Math.round(pad + (maxLat - (a.latitude as number)) * scale)
    }))
  };
};

export type MapBox = { x1: number; y1: number; x2: number; y2: number };
export type MapLabel = { x: number; y: number; anchor: 'start' | 'middle' | 'end'; box: MapBox };

/** A rough width for a map label, kept on the generous side so labels never touch. */
export const labelWidth = (text: string, fontSize: number): number => Math.ceil((text ?? '').length * fontSize * 0.6);

const overlap = (a: MapBox, b: MapBox): number =>
  Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));

/**
 * Places each airstrip's label beside its dot without covering another label,
 * another dot or anything in `obstacles`: right, left, above, below, then the
 * diagonals; the first clear spot wins, else the least crowded one. Same input,
 * same output, so the server and the browser draw the same map.
 */
export const placeLabels = (
  points: Array<{ x: number; y: number; text: string }>,
  { width, height, fontSize = 24, gap = 12, dotRadius = 9, obstacles = [] as MapBox[] }: {
    width: number;
    height: number;
    fontSize?: number;
    gap?: number;
    dotRadius?: number;
    obstacles?: MapBox[];
  }
): MapLabel[] => {
  const dots = points.map((p) => ({ x1: p.x - dotRadius, y1: p.y - dotRadius, x2: p.x + dotRadius, y2: p.y + dotRadius }));
  const placed: MapBox[] = [];
  const up = fontSize * 0.8;
  const down = fontSize * 0.25;
  return points.map((p) => {
    const w = labelWidth(p.text, fontSize);
    const mid = p.y + fontSize * 0.3;
    const over = p.y - gap - down;
    const under = p.y + gap + up;
    const candidates: MapLabel[] = (
      [
        [p.x + gap, mid, 'start'],
        [p.x - gap, mid, 'end'],
        [p.x, over, 'middle'],
        [p.x, under, 'middle'],
        [p.x + gap * 0.6, over, 'start'],
        [p.x + gap * 0.6, under, 'start'],
        [p.x - gap * 0.6, over, 'end'],
        [p.x - gap * 0.6, under, 'end']
      ] as const
    ).map(([x, y, anchor]) => {
      const x1 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
      return { x, y, anchor, box: { x1, y1: y - up, x2: x1 + w, y2: y + down } };
    });
    const score = (c: MapLabel): number => {
      const hits = [...placed, ...obstacles, ...dots].reduce((sum, b) => sum + overlap(c.box, b), 0);
      const inside = overlap(c.box, { x1: 0, y1: 0, x2: width, y2: height });
      const area = (c.box.x2 - c.box.x1) * (c.box.y2 - c.box.y1);
      return hits * 3 + (area - inside);
    };
    let best = candidates[0];
    let bestScore = Infinity;
    for (const c of candidates) {
      const s = score(c);
      if (s < bestScore) {
        best = c;
        bestScore = s;
      }
      if (s === 0) break;
    }
    placed.push(best.box);
    return best;
  });
};

/** An anchor id from a heading: "Fly in or drive?" → "fly-in-or-drive". */
export const slugify = (s: string): string =>
  (s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'section';

type HubBlock = { type: string } & Record<string, unknown>;

/**
 * The hub's guide around its fly-in safaris: the editor places a "flyin_tours"
 * marker; without one, the safaris go before the third part (after "Fly in or
 * drive?" and "What is a bush flight like?"), or after the guide when it has
 * fewer parts.
 */
export const splitGuide = <T extends HubBlock>(guide: T[] = []): { before: T[]; after: T[]; marker: T | null } => {
  const blocks = guide.filter((b) => b && typeof b === 'object');
  const at = blocks.findIndex((b) => b.type === 'flyin_tours');
  if (at >= 0) {
    return { before: blocks.slice(0, at), after: blocks.slice(at + 1).filter((b) => b.type !== 'flyin_tours'), marker: blocks[at] };
  }
  const parts = blocks.map((b, i) => (b.type === 'part' ? i : -1)).filter((i) => i >= 0);
  const cut = parts.length >= 3 ? parts[2] : blocks.length;
  return { before: blocks.slice(0, cut), after: blocks.slice(cut), marker: null };
};

/** Every question the guide's FAQ blocks answer, for the FAQPage data. */
export const guideFaqs = (guide: HubBlock[] = []): FlightFaq[] =>
  guide
    .filter((b) => b?.type === 'faq' && Array.isArray(b.items))
    .flatMap((b) => (b.items as { q?: string; a?: string }[]).filter((it) => it?.q && it?.a).map((it) => ({ question: String(it.q), answer: String(it.a) })));

// ── Admin shapes ───────────────────────────────────────────────────────────

export type AdminAirstrip = {
  id: string;
  name: string;
  slug: string;
  code: string | null;
  code_is_iata: boolean;
  area_served: string | null;
  destination_id: string | null;
  lodge_ids: string[];
  drive_time: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  short_description: string | null;
  image_url: string | null;
  image_alt: string | null;
  sort_order: number;
  status: 'draft' | 'published' | 'archived';
  route_count: number;
  updated_at: string;
};

export type AdminDeparture = {
  departs: string;
  arrives: string;
  days: number[];
  aircraft?: string | null;
  via?: string[] | null;
  operator?: string | null;
};

export type AdminFlightRoute = {
  id: string;
  slug: string;
  from_airstrip_id: string;
  to_airstrip_id: string;
  operator: string;
  flight_minutes: number | null;
  routing: 'direct' | 'via' | null;
  via_airstrip_ids: string[];
  departures: AdminDeparture[];
  /** Only present for super admins and admins. */
  net_fare_usd?: number | string | null;
  child_net_fare_usd?: number | string | null;
  markup_percent?: number | string | null;
  has_fare: boolean;
  from_fare_usd: number | null;
  departures_per_day: number;
  departures_per_week: number;
  valid_from: string | null;
  valid_to: string | null;
  intro: string | null;
  faqs: FlightFaq[];
  featured_tour_ids: string[];
  meta_title: string | null;
  meta_description: string | null;
  og_image_url: string | null;
  noindex: boolean;
  reviewed_at: string | null;
  sort_order: number;
  status: 'draft' | 'published' | 'archived';
  updated_at: string;
};

export type AdminFlightHub = FlightsHubPage & {
  status: 'draft' | 'published' | 'archived';
  featured_tour_ids: string[];
};

/** The admin's preview of the public fare: net × (1 + markup), rounded up to the step. Mirrors the API. */
export const previewFare = (net: unknown, markup: unknown, globalMarkup: number, roundTo: number): number | null => {
  const n = net === '' || net == null ? NaN : Number(net);
  if (!Number.isFinite(n) || n < 0) return null;
  const m = markup === '' || markup == null || !Number.isFinite(Number(markup)) ? globalMarkup : Number(markup);
  const step = roundTo > 0 ? roundTo : 5;
  return Math.ceil(Math.round(n * (100 + m)) / (step * 100)) * step;
};
