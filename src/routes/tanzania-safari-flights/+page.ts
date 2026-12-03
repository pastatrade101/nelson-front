import { error, isHttpError } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import type { FlightsHubData } from '$lib/flights';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

/**
 * The safari flights hub, server-rendered: every route, airstrip and answer is
 * in the first response, so the page reads the same with JavaScript off.
 * A hub that is not published is a 404, whoever has the address.
 */
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  try {
    const res = await fetch('/api/flights');
    if (res.status === 404) error(404, 'This page could not be found.');
    if (!res.ok) error(503, 'Safari flights are not available right now. Please try again shortly.');
    const data = ((await res.json())?.data ?? null) as FlightsHubData | null;
    if (!data?.hub) error(404, 'This page could not be found.');
    const hub = data.hub;
    const title = hub.h1?.trim() || 'Tanzania safari flights';
    return {
      flights: data,
      flightsSeo: {
        title,
        meta_title: hub.meta_title?.trim() || '',
        meta_description: hub.meta_description?.trim() || hub.answer?.trim() || '',
        og_image_url: hub.og_image_url || hub.hero_image_url || '',
        noindex: hub.noindex === true
      }
    };
  } catch (err) {
    if (isHttpError(err)) throw err;
    error(503, 'Safari flights are not available right now. Please try again shortly.');
  }
};
