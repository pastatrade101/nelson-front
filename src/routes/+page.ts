import type { PageLoad } from './$types';
import { cachedJson } from '$lib/cache';
import { collectImageUrls, preloadImageMeta } from '$lib/responsiveImage';
import { generalFaqQuery } from '$lib/faqEntities';
import type { BlogPost, Destination, FAQ, GalleryItem, Paginated, Testimonial, Tour, TravelStyle } from '$lib/types';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';

type ApiEnvelope<T> = { data?: T };
type HomeSection = Record<string, unknown> & { section_key: string };

const safeJson = async <T>(url: string, fetch: typeof globalThis.fetch, fallback: T): Promise<T> => {
  try {
    const body = await cachedJson<ApiEnvelope<T>>(url, fetch);
    return body?.data ?? fallback;
  } catch {
    return fallback;
  }
};

const NO_FAQS: Paginated<FAQ> = { items: [], pagination: { page: 1, limit: 6, total: 0, totalPages: 0 } };

/**
 * The homepage shows the general FAQ library — questions about Tanzania travel
 * as a whole, not one park or lodge. Until any general questions exist it falls
 * back to what it showed before attachments: published questions filed under
 * the "General" category, wherever they are attached.
 */
const homepageFaqs = async (fetch: typeof globalThis.fetch): Promise<Paginated<FAQ>> => {
  const general = await safeJson<Paginated<FAQ>>(`/api/faqs?${generalFaqQuery()}&limit=6`, fetch, NO_FAQS);
  if (general.items.length) return general;
  return safeJson<Paginated<FAQ>>('/api/faqs?category=General&status=published&limit=6', fetch, NO_FAQS);
};

const NO_TOURS: Paginated<Tour> = { items: [], pagination: { page: 1, limit: 6, total: 0, totalPages: 0 } };

/**
 * The itineraries grid ("Signature Journeys"): the tours flagged Featured in
 * the tour editor, else those flagged Popular, else the latest published. It
 * read only Popular — and no tour is flagged Popular — so the section saved in
 * the CMS never rendered at all.
 */
const homepageTours = async (fetch: typeof globalThis.fetch): Promise<Paginated<Tour>> => {
  for (const filter of ['is_featured=true&', 'is_popular=true&', '']) {
    const page = await safeJson<Paginated<Tour>>(`/api/tours?status=published&${filter}limit=6`, fetch, NO_TOURS);
    if (page.items.length) return page;
  }
  return NO_TOURS;
};

// SSR-load the homepage CMS and its sales-critical collections so the hero and
// real safari routes are present in the initial HTML.
export const load: PageLoad = async ({ fetch: rawFetch, url }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  // Safari routes are now the first commercial section below the hero, so load
  // them with the CMS content for SSR. This keeps real durations/prices in the
  // initial HTML and avoids a large post-hydration layout shift. The remaining
  // homepage collections are fetched in the same pass so the V2 page arrives
  // complete instead of assembling itself through six client-side requests.
  const [sectionRows, tourPage, destinationPage, faqPage, galleryPage, testimonialPage, blogPage, stylePage, allTours] = await Promise.all([
    safeJson<HomeSection[]>('/api/homepage', fetch, []),
    homepageTours(fetch),
    safeJson<Paginated<Destination>>('/api/destinations?status=published&limit=12', fetch, {
      items: [],
      pagination: { page: 1, limit: 12, total: 0, totalPages: 0 }
    }),
    homepageFaqs(fetch),
    safeJson<Paginated<GalleryItem>>('/api/gallery?status=published&limit=8', fetch, {
      items: [],
      pagination: { page: 1, limit: 8, total: 0, totalPages: 0 }
    }),
    // Every published review: the section shows three, the hero's score counts them all.
    safeJson<Paginated<Testimonial>>('/api/testimonials?status=published&limit=100', fetch, {
      items: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 0 }
    }),
    // The journal preview section (blog_preview) shows the latest articles.
    safeJson<Paginated<BlogPost>>('/api/blog?status=published&limit=3', fetch, {
      items: [],
      pagination: { page: 1, limit: 3, total: 0, totalPages: 0 }
    }),
    // "Choose your journey": the travel styles, and every published tour for their prices
    // (the same requests the travel style pages make, so usually cached).
    safeJson<Paginated<TravelStyle>>('/api/travel-styles?status=published&limit=100', fetch, {
      items: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 0 }
    }),
    safeJson<Paginated<Tour>>('/api/tours?status=published&limit=100', fetch, NO_TOURS)
  ]);

  // The hero's score line: an average of the ratings published reviews carry.
  const rated = testimonialPage.items.map((t) => Number(t.rating)).filter((r) => Number.isFinite(r) && r > 0);
  const reviewScore = rated.length
    ? { average: rated.reduce((sum, r) => sum + r, 0) / rated.length, count: rated.length }
    : null;

  const sections = Object.fromEntries(sectionRows.map((section) => [section.section_key, section]));
  const destinations = [...destinationPage.items]
    .sort((a, b) => Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)))
    .slice(0, 6);
  // The API already supplies editorial sort_order. Featured reviews are lifted
  // ahead of non-featured ones without disturbing the CMS order within either
  // group, then capped so traveller proof does not lengthen the homepage.
  const testimonials = testimonialPage.items
    .map((testimonial, index) => ({ testimonial, index }))
    .sort((a, b) =>
      Number(Boolean(b.testimonial.is_featured)) - Number(Boolean(a.testimonial.is_featured))
      || a.index - b.index
    )
    .slice(0, 3)
    .map(({ testimonial }) => testimonial);

  // Photo sizes for the srcsets in the first HTML, top of the page first: the
  // hero, the styles and safaris below it, then the rest of the sections.
  // The style cards' own photos (Admin › Homepage) come before the style
  // records' photos they replace.
  const hero = sectionRows.find((row) => row.section_key === 'hero');
  const cardImages = (sectionRows.find((row) => row.section_key === 'travel_styles')?.extra_data as { card_images?: unknown } | undefined)?.card_images;
  const cardImageUrls = cardImages && typeof cardImages === 'object' && !Array.isArray(cardImages)
    ? Object.values(cardImages).filter((value): value is string => typeof value === 'string' && value.length > 0)
    : [];
  const imageMeta = await preloadImageMeta(fetch, [
    ...collectImageUrls(hero),
    ...cardImageUrls,
    ...collectImageUrls(stylePage.items, tourPage.items, sectionRows, destinations, testimonials, galleryPage.items, blogPage.items)
  ]);

  return {
    imageMeta,
    // Every row, for the section order; `sections` keyed for field lookups.
    sectionRows,
    sections,
    tours: tourPage.items,
    destinations,
    faqs: faqPage.items,
    gallery: galleryPage.items,
    testimonials,
    reviewScore,
    posts: blogPage.items.filter((post) => !post.status || post.status === 'published'),
    styles: [...stylePage.items]
      .filter((style) => !style.status || style.status === 'published')
      .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || a.name.localeCompare(b.name)),
    styleTours: allTours.items
  };
};
