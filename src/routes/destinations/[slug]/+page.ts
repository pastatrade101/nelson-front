import type { PageLoad } from './$types';
import { loadDestinationPage } from '$lib/destinationPageLoad';

export const load: PageLoad = ({ params, fetch, parent }) =>
  loadDestinationPage(params.slug, `/destinations/${params.slug}`, fetch, parent);
