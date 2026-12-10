/**
 * Structured data for the safari flights hub and route pages (Nelson's brief):
 *  - hub: WebPage (dateModified), BreadcrumbList, FAQPage, ItemList of routes,
 *    the airstrips, and the publisher by @id (the company node, with its TALA
 *    licence, is in the sitewide graph: see organizationLd);
 *  - route: WebPage, BreadcrumbList, FAQPage, an Offer for the public "from"
 *    fare (USD, with the schedule's validity), and both airstrips.
 * An airstrip is an Airport with an iataCode only when its code is a real IATA
 * code (Arusha, Zanzibar, Dar es Salaam…); otherwise a Place with coordinates.
 *
 * Type imports only, so the Node tests can load this file directly.
 */
import type { FlightAirstrip, FlightFaq, FlightRoute, FlightRouteSummary, FlightsHubPage } from './flights';

/** Emnel's TALA tour operator licence number (from the flights brief). The sitewide company node carries it. */
export const TALA_LICENCE = '019092';

type Ld = Record<string, unknown>;

const clean = (s: string | null | undefined) =>
  String(s ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The publisher as a reference to the company node every page already carries
 * (organizationLd, same @id): a second TravelAgency here would split the entity.
 * `name` is kept in the signature for the callers; the name lives on that node.
 */
export const publisherLd = (origin: string, _name?: string): Ld => ({ '@id': `${origin}/#organization` });

export const airstripLd = (a: Pick<FlightAirstrip, 'name' | 'slug' | 'code' | 'code_is_iata' | 'latitude' | 'longitude' | 'area_served'>, pageUrl: string): Ld => {
  const geo =
    Number.isFinite(a.latitude) && Number.isFinite(a.longitude)
      ? { geo: { '@type': 'GeoCoordinates', latitude: a.latitude, longitude: a.longitude } }
      : {};
  const iata = a.code_is_iata && a.code ? { iataCode: a.code } : {};
  return {
    '@type': a.code_is_iata && a.code ? 'Airport' : 'Place',
    '@id': `${pageUrl}#airstrip-${a.slug}`,
    name: a.code ? `${a.name} (${a.code})` : a.name,
    ...iata,
    ...(a.area_served ? { description: a.area_served } : {}),
    ...geo
  };
};

const breadcrumbs = (origin: string, items: { name: string; path: string }[]): Ld => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${origin}${it.path}` }))
});

const faqPage = (faqs: FlightFaq[], pageUrl: string): Ld | null => {
  const items = faqs.map((f) => ({ q: clean(f.question), a: clean(f.answer) })).filter((f) => f.q && f.a);
  return items.length
    ? {
        '@type': 'FAQPage',
        '@id': `${pageUrl}#faq`,
        mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
      }
    : null;
};

export const hubLd = (opts: {
  origin: string;
  path: string;
  hub: FlightsHubPage;
  title: string;
  description: string;
  routes: FlightRouteSummary[];
  airstrips: FlightAirstrip[];
  faqs: FlightFaq[];
  publisherName: string;
}): Ld => {
  const url = `${opts.origin}${opts.path}`;
  const publisher = publisherLd(opts.origin, opts.publisherName);
  const graph: (Ld | null)[] = [
    {
      '@type': 'WebPage',
      '@id': url,
      url,
      name: opts.title,
      ...(opts.description ? { description: opts.description } : {}),
      ...(opts.hub.updated_at ? { dateModified: opts.hub.updated_at } : {}),
      ...(opts.hub.reviewed_at ? { lastReviewed: opts.hub.reviewed_at } : {}),
      inLanguage: 'en',
      publisher,
      ...(opts.routes.length ? { mainEntity: { '@id': `${url}#routes` } } : {})
    },
    breadcrumbs(opts.origin, [
      { name: 'Home', path: '/' },
      { name: 'Safari flights', path: opts.path }
    ]),
    opts.routes.length
      ? {
          '@type': 'ItemList',
          '@id': `${url}#routes`,
          name: 'Scheduled safari flight routes',
          numberOfItems: opts.routes.length,
          itemListElement: opts.routes.map((r, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: `${r.name} flight`,
            url: `${url}/${r.slug}`
          }))
        }
      : null,
    faqPage(opts.faqs, url),
    ...opts.airstrips.map((a) => airstripLd(a, url))
  ];
  return { '@graph': graph.filter(Boolean) };
};

export const routeLd = (opts: {
  origin: string;
  hubPath: string;
  route: FlightRoute;
  title: string;
  description: string;
  faqs: FlightFaq[];
  fromAirstrip: FlightAirstrip | null;
  toAirstrip: FlightAirstrip | null;
  publisherName: string;
  hubPublished: boolean;
}): Ld => {
  const path = `${opts.hubPath}/${opts.route.slug}`;
  const url = `${opts.origin}${path}`;
  const publisher = publisherLd(opts.origin, opts.publisherName);
  const r = opts.route;
  const offer =
    r.from_fare_usd != null
      ? {
          '@type': 'Offer',
          '@id': `${url}#fare`,
          name: `${r.name} flight, from fare per person, one way`,
          price: r.from_fare_usd,
          priceCurrency: 'USD',
          ...(r.valid_from ? { validFrom: r.valid_from } : {}),
          ...(r.valid_to ? { validThrough: r.valid_to, priceValidUntil: r.valid_to } : {}),
          availability: 'https://schema.org/InStock',
          seller: { '@id': publisher['@id'] },
          url
        }
      : null;
  const crumbs = [
    { name: 'Home', path: '/' },
    ...(opts.hubPublished ? [{ name: 'Safari flights', path: opts.hubPath }] : []),
    { name: `${r.name} flight`, path }
  ];
  const graph: (Ld | null)[] = [
    {
      '@type': 'WebPage',
      '@id': url,
      url,
      name: opts.title,
      ...(opts.description ? { description: opts.description } : {}),
      ...(r.updated_at ? { dateModified: r.updated_at } : {}),
      ...(r.reviewed_at ? { lastReviewed: r.reviewed_at } : {}),
      inLanguage: 'en',
      publisher,
      ...(offer ? { mainEntity: { '@id': `${url}#fare` } } : {})
    },
    breadcrumbs(opts.origin, crumbs),
    offer,
    faqPage(opts.faqs, url),
    opts.fromAirstrip ? airstripLd(opts.fromAirstrip, url) : null,
    opts.toAirstrip ? airstripLd(opts.toAirstrip, url) : null
  ];
  return { '@graph': graph.filter(Boolean) };
};
