import { error, isHttpError } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { routeAnswer, routeTitle, type FlightRouteData } from '$lib/flights';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

/**
 * One scheduled route (/tanzania-safari-flights/arusha-to-serengeti-kogatende),
 * server-rendered with its schedule, arrival airstrip, safaris and questions.
 * A route that is not published (or whose airstrips are not) is a 404.
 */
export const load: PageLoad = async ({ params, fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  try {
    const res = await fetch(`/api/flights/routes/${encodeURIComponent(params.route)}`);
    if (res.status === 404) error(404, 'This flight route could not be found.');
    if (!res.ok) error(503, 'Safari flights are not available right now. Please try again shortly.');
    const data = ((await res.json())?.data ?? null) as FlightRouteData | null;
    if (!data?.route) error(404, 'This flight route could not be found.');
    const route = data.route;
    const title = routeTitle(route.name, localeFromPath(url.pathname));
    const answer = routeAnswer(route, data.price_label, localeFromPath(url.pathname));
    return {
      flight: data,
      flightsSeo: {
        title,
        meta_title: route.meta_title?.trim() || title,
        meta_description: route.meta_description?.trim() || (answer.length > 160 ? `${answer.slice(0, 157).replace(/\s+\S*$/, '')}…` : answer),
        og_image_url: route.og_image_url || data.to_airstrip?.image_url || '',
        noindex: route.noindex === true
      }
    };
  } catch (err) {
    if (isHttpError(err)) throw err;
    error(503, 'Safari flights are not available right now. Please try again shortly.');
  }
};
