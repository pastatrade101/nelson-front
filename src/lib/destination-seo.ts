import { toMetaText } from './richtext';
import type { Destination } from './types';
import { canonicalHref } from './redirects';
import { tr } from '$lib/i18n/ui';

export function destinationSeo(destination: Destination) {
  return {
    title: destination.meta_title?.trim() || tr('destination_seo.title', { name: destination.name, country: destination.country || tr('destination_seo.default_country') }),
    description: toMetaText(destination.meta_description || destination.short_description || destination.description, 160),
    image: destination.og_image_url || destination.banner_image_url || destination.main_image_url || destination.image_url || ''
  };
}

/** The page this one sits in (its region or hub), for `containedInPlace`. */
export type ContainingPlace = { name: string; path: string | null };

/**
 * A hub, region or gateway is a TouristDestination; a park, island or
 * Kilimanjaro route is a TouristAttraction inside its region or hub
 * (`containedInPlace`). `path` is the page's own address
 * ($lib/destinationHubs.destinationPath).
 */
export function destinationStructuredData(
  destination: Destination,
  origin: string,
  options: { path?: string; containedIn?: ContainingPlace | null } = {}
) {
  const seo = destinationSeo(destination);
  const base = origin.replace(/\/$/, '');
  const url = `${base}${options.path ?? canonicalHref(`/destinations/${destination.slug}`)}`;
  const latitude = destination.latitude == null ? NaN : Number(destination.latitude);
  const longitude = destination.longitude == null ? NaN : Number(destination.longitude);
  const attraction = destination.kind === 'place' || destination.kind === 'route';
  const parent = options.containedIn;
  return {
    '@type': attraction ? 'TouristAttraction' : 'TouristDestination',
    '@id': `${url}#destination`,
    name: destination.name,
    description: seo.description,
    url,
    ...(seo.image ? { image: seo.image } : {}),
    ...(destination.country ? { address: { '@type': 'PostalAddress', addressCountry: destination.country, ...(destination.region ? { addressRegion: destination.region } : {}) } } : {}),
    ...(Number.isFinite(latitude) && Number.isFinite(longitude) ? { geo: { '@type': 'GeoCoordinates', latitude, longitude } } : {}),
    ...(parent?.name
      ? {
          containedInPlace: parent.path
            ? { '@type': 'TouristDestination', '@id': `${base}${parent.path}#destination`, name: parent.name, url: `${base}${parent.path}` }
            : { '@type': 'Place', name: parent.name }
        }
      : {})
  };
}
