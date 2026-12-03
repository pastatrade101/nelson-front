import type { PageLoad } from './$types';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';
import { loadDestinationPage } from '$lib/destinationPageLoad';

// A region page (/destinations/tanzania/northern-circuit) or a Kilimanjaro
// route (/destinations/kilimanjaro/lemosho-route). The record must belong to
// this hub; anything else is sent to its own address or 404s.
export const load: PageLoad = ({ params, fetch, parent, url }) =>
  loadDestinationPage(params.child, `/destinations/${params.slug}/${params.child}`, localizedFetch(fetch, localeFromPath(url.pathname)), parent);
