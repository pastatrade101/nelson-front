import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import type { Destination, FAQ } from '$lib/types';
import { cachedJson } from '$lib/cache';
import { loadFaqsFor } from '$lib/faqEntities';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

// SSR-load the destinations list so the circuit cards are in the initial HTML
// (no "Loading destinations…" flash after hydration). Supporting content for the
// lower sections (journal, reviews, FAQs, tour stats) stays in the component's
// onMount — it isn't above-the-fold.
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  // Only the FAQs this view shows go into the page — the spotlighted
  // destination's (?d=slug), else the general ones — so every question and
  // answer is in the server HTML without shipping all of them as page data.
  const faqsFor = (destinations: Destination[]) => {
    const slug = url.searchParams.get('d');
    const spot = slug && slug !== 'all' ? destinations.find((d) => d.slug === slug) : undefined;
    // The spotlit destination's questions with general ones to round them out;
    // with no spotlight, the general library on its own.
    return loadFaqsFor(fetch, spot ? { type: 'destinations', id: spot.id } : null, { fill: spot ? 8 : 12 });
  };
  try {
    const body = await cachedJson<{ data?: { items?: Destination[] } }>('/api/destinations?status=published&limit=100', fetch);
    const destinations = body?.data?.items ?? [];
    return withImageMeta(fetch, { destinations, loadFailed: false, faqs: await faqsFor(destinations) });
  } catch {
    // fall through to the error state
  }
  return { destinations: [] as Destination[], loadFailed: true, faqs: [] as FAQ[] };
};
