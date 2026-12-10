import { error, isHttpError, isRedirect, redirect } from '@sveltejs/kit';
import type { Destination, Lodge, Tour } from '$lib/types';
import type { FlightAccessAirstrip } from '$lib/flights';
import { loadFaqsFor } from '$lib/faqEntities';
import { withImageMeta } from '$lib/responsiveImage';
import { linkedDestinations } from '$lib/guideLayout';
import { buildHubs, destinationPath, isHubKey, memberIds, pairsFor, type TreeNode } from '$lib/destinationHubs';
import { formerPathsOf } from '$lib/redirects';
import { groupVideos, likelyGuides, loadLinkedVideos, loadLiveGuides } from '$lib/pageVideos';
import { toStub } from '$lib/guides';

/**
 * Everything a destination page shows, for both addresses a destination can
 * have: `/destinations/{slug}` (hubs and places) and
 * `/destinations/{hub}/{slug}` (region pages and Kilimanjaro routes). A record
 * asked for at the other address is sent to its own with a 301.
 *
 * SSR-loaded so the page arrives with content already rendered, instead of
 * shipping a blank shell that then fetches the ~70KB guide over a client
 * round-trip. Runs on the server for direct hits and on the client for in-app
 * navigations (which SvelteKit can also preload on link hover).
 */
export async function loadDestinationPage(
  slug: string,
  requestedPath: string,
  fetch: typeof globalThis.fetch,
  parent: () => Promise<Record<string, unknown>>
) {
  try {
    let res = await fetch(`/api/destinations/${encodeURIComponent(slug)}`);
    // An address the site forwards to before its record was renamed: the
    // record is still under its old slug (see formerPathsOf).
    for (const former of res.status === 404 ? formerPathsOf(requestedPath) : []) {
      const match = /^\/destinations\/([a-z0-9-]+)$/.exec(former);
      if (!match) continue;
      const retry = await fetch(`/api/destinations/${encodeURIComponent(match[1])}`);
      if (retry.ok) {
        res = retry;
        break;
      }
    }
    if (res.status === 404) error(404, 'This destination could not be found.');
    if (res.ok) {
      const body = await res.json();
      if (body?.data) {
        const destination = body.data as Destination;
        // Drafts and archived pages are not public, whoever has the address.
        if (destination.status && destination.status !== 'published') error(404, 'This destination could not be found.');
        // Region pages and Kilimanjaro routes live under their hub.
        const home = destinationPath(destination);
        if (home !== requestedPath) redirect(301, home);
        // The published hierarchy (layout data): breadcrumbs, regions, pairs.
        const tree = (((await parent()) as { destinationTree?: TreeNode[] }).destinationTree ?? []) as TreeNode[];
        // In the first response so crawlers get every question AND answer; they
        // used to arrive in the browser after the page, invisible to AI crawlers.
        // The stays here, in the first response too: published only, the same
        // records the accommodation index shows. One more than the page lays out,
        // so it knows whether to offer "see all".
        const list = async <T>(url: string): Promise<T[]> => {
          try {
            const r = await fetch(url);
            return r.ok ? (((await r.json())?.data?.items ?? []) as T[]) : [];
          } catch {
            return [];
          }
        };
        // Onward links in the first response too, so travellers and crawlers both
        // see them: tours connected to this destination (its own, or with a night
        // at one of its lodges), the stays here, and other destinations. Featured
        // safaris top the tour list up when few are connected yet.
        const [faqs, lodges, tours, featured, others] = await Promise.all([
          // Its own questions (all of them), then general ones only to round out
          // a destination that has fewer than eight. A guide with its own FAQ is
          // the page's FAQ, so it takes no general ones.
          loadFaqsFor(fetch, { type: 'destinations', id: destination.id }, {
            fill: (destination.guide ?? []).some((b) => b?.type === 'faq') ? 0 : 8
          }),
          // Every stay here: the page filters them by comfort level.
          list<Lodge>(`/api/lodges?destination_id=${destination.id}&status=published&limit=60`),
          list<Tour & { match?: string }>(`/api/destinations/${destination.id}/tours?limit=9`),
          list<Tour>(`/api/tours?status=published&is_featured=true&limit=9`),
          // Before the hub tags exist, "More destinations" still needs a list.
          tree.length ? Promise.resolve(tree as Destination[]) : list<Destination>(`/api/destinations?status=published&limit=100`)
        ]);
        // Videos linked to this destination (guests' videos, films and series;
        // never reviews), and the published guides while the guides pages are live.
        const [linkedVideos, liveGuides] = await Promise.all([
          loadLinkedVideos(fetch, 'destination_id', destination.id),
          parent().then((data) => loadLiveGuides(fetch, (data as { publicSettings?: Record<string, unknown> }).publicSettings))
        ]);
        const tourIds = new Set(tours.map((t) => t.id));
        const popularTours = tours.length >= 3 ? [] : featured.filter((t) => !tourIds.has(t.id)).slice(0, 6 - Math.min(tours.length, 3));
        const guideLinked = linkedDestinations(destination.guide ?? [], destination.slug);
        const named = destination.page?.pairs_with ?? [];
        // "Pairs well with": the ones the page names, else its guide's links and
        // its own hub, never a random card from another country. Without hub
        // tags (before the migration) it falls back to the old rule.
        const tagged = isHubKey(destination.hub) && tree.length > 0;
        const pairs: Destination[] = tagged
          ? (pairsFor(destination, tree, named, guideLinked) as Destination[])
          : (named.length ? named : guideLinked)
              .map((slug) => others.find((d) => d.slug === slug))
              .filter((d): d is Destination => Boolean(d) && d!.id !== destination.id)
              .slice(0, 4);
        const otherDestinations = tagged
          ? []
          : others.filter((d) => d.id !== destination.id && d.slug !== destination.slug).slice(0, 6);

        // A hub or region page: the published places in it, and the tours that
        // visit them (featured first). A hub lists every region; a region its own.
        const hub = isHubKey(destination.hub) ? buildHubs(tree).find((h) => h.key === destination.hub) : undefined;
        const scope =
          destination.kind === 'hub' ? memberIds(hub) : destination.kind === 'region' ? memberIds(hub, destination.region ?? '') : [];
        const [scopeTours, scopeLodges] = scope.length
          ? await Promise.all([
              list<Tour>('/api/tours?status=published&limit=200'),
              destination.kind === 'region' ? list<Lodge>('/api/lodges?status=published&limit=200') : Promise.resolve([] as Lodge[])
            ])
          : [[] as Tour[], [] as Lodge[]];
        const inScope = new Set([...scope, destination.id]);
        const hubTours = scopeTours
          .filter((t) => t.destination_id && inScope.has(t.destination_id))
          .sort((a, b) => Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)))
          .slice(0, 6);
        const regionLodges = scopeLodges.filter((l) => l.destination_id && inScope.has(l.destination_id));
        // Records the guide's Tours / Accommodation blocks point at, so their cards
        // are in the server HTML too. Published only — a draft is never shown.
        const guideIds = (key: 'tour_ids' | 'lodge_ids') =>
          (destination.guide ?? []).flatMap((b) => ((b as Record<string, unknown>)[key] as string[] | undefined) ?? []);
        const wantTours = guideIds('tour_ids');
        const wantLodges = guideIds('lodge_ids');
        const [allTours, allLodges] = await Promise.all([
          wantTours.length ? list<Tour>('/api/tours?status=published&limit=200') : Promise.resolve([] as Tour[]),
          wantLodges.length ? list<Lodge>('/api/lodges?status=published&limit=200') : Promise.resolve([] as Lodge[])
        ]);
        const guideTours = allTours.filter((t) => wantTours.includes(t.id));
        const guideLodges = allLodges.filter((l) => wantLodges.includes(l.id));
        // Flight access for "Getting there": the airstrips a Flight access block
        // picks, else the published airstrips linked to this destination, each
        // with its scheduled inbound flights. Empty when there are none.
        const flightBlock = (destination.guide ?? []).find((b) => b?.type === 'flights') as { airstrip_ids?: string[]; title?: string; intro?: string } | undefined;
        const flightAccess = await (async (): Promise<FlightAccessAirstrip[]> => {
          const ids = (flightBlock?.airstrip_ids ?? []).filter(Boolean);
          const query = ids.length ? `airstrips=${ids.map(encodeURIComponent).join(',')}` : `destination=${encodeURIComponent(destination.id)}`;
          try {
            const r = await fetch(`/api/flights/access?${query}`);
            const items = r.ok ? (((await r.json())?.data?.airstrips ?? []) as FlightAccessAirstrip[]) : [];
            // In the order the block picked them.
            return ids.length ? ids.map((id) => items.find((a) => a.id === id)).filter((a): a is FlightAccessAirstrip => Boolean(a)) : items;
          } catch {
            return [];
          }
        })();
        return withImageMeta(fetch, {
          destination,
          faqs,
          lodges: regionLodges.length ? regionLodges : lodges,
          tours: hubTours.length ? hubTours : tours,
          popularTours,
          otherDestinations,
          pairs,
          guideTours,
          guideLodges,
          flightAccess,
          flightBlock: flightBlock ? { title: flightBlock.title ?? '', intro: flightBlock.intro ?? '' } : null,
          tree,
          videos: groupVideos(linkedVideos),
          // "Your likely guides": related to this destination, else by region.
          likelyGuides: likelyGuides(liveGuides, { destinationIds: [destination.id], places: [destination.name, destination.region] }),
          guideStubs: liveGuides.map(toStub)
        }, [destination.banner_image_url, destination.main_image_url, destination.image_url, destination]);
      }
    }
  } catch (cause) {
    if (isHttpError(cause) || isRedirect(cause)) throw cause;
  }
  error(503, 'This destination is temporarily unavailable. Please try again shortly.');
}
