import type { PageLoad } from './$types';
import { loadDestinationPage } from '$lib/destinationPageLoad';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

export const load: PageLoad = ({ params, fetch, parent, url }) =>
  loadDestinationPage(params.slug, `/destinations/${params.slug}`, localizedFetch(fetch, localeFromPath(url.pathname)), parent);
