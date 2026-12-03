import type { Reroute } from '@sveltejs/kit';
import { stripLocale } from '$lib/i18n/locale';

/**
 * Every language uses the same routes: /sw/tours is matched by the /tours
 * route, with no [[lang]] folder and no copy of any route. The address keeps
 * its prefix, so pages read their language from $page.url.
 */
export const reroute: Reroute = ({ url }) => stripLocale(url.pathname);
