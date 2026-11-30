import type { PageLoad } from './$types';
import { loadDestinationPage } from '$lib/destinationPageLoad';

// A region page (/destinations/tanzania/northern-circuit) or a Kilimanjaro
// route (/destinations/kilimanjaro/lemosho-route). The record must belong to
// this hub; anything else is sent to its own address or 404s.
export const load: PageLoad = ({ params, fetch, parent }) =>
  loadDestinationPage(params.child, `/destinations/${params.slug}/${params.child}`, fetch, parent);
