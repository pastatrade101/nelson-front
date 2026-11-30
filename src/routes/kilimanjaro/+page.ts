import { error, redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { destinationPath, type TreeNode } from '$lib/destinationHubs';

// Kilimanjaro is a CMS-managed hub (/destinations/kilimanjaro). The old
// bespoke /kilimanjaro URL forwards to it once the hub page is published;
// until then it is an honest 404 rather than a redirect into a draft.
export const load: PageLoad = async ({ parent }) => {
  const tree = ((await parent()).destinationTree ?? []) as TreeNode[];
  const hub = tree.find((d) => d.kind === 'hub' && d.hub === 'kilimanjaro');
  if (hub) redirect(308, destinationPath(hub));
  error(404, 'Kilimanjaro trips are not on the site yet.');
};
