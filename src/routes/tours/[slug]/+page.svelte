<script lang="ts">
  import LodgeGalleryStrip from '$lib/components/public/LodgeGalleryStrip.svelte';
  import LodgeCard from '$lib/components/public/LodgeCard.svelte';
  import {
    ArrowLeft,
    ArrowRight,
    BedDouble,
    CalendarDays,
    Check,
    ChevronDown,
    Compass,
    MapPin,
    MessageCircle,
    Mountain,
    Route,
    Sparkles,
    Users,
    Utensils,
    Wallet,
    X
  } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { canonicalHref } from '$lib/redirects';
  import { fade, fly } from 'svelte/transition';
  import { browser } from '$app/environment';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { t, lh, localeTag } from '$lib/i18n/ui';
  import { planTripHref } from '$lib/planHref';
  import { trackEvent } from '$lib/analytics';
  import { api } from '$lib/api/client';
  import { currency, formatUsd } from '$lib/currency';
  import { staggeredCardReveal } from '$lib/animations/motion';
  import { origUrl, thumbUrl } from '$lib/img';
  import { hasRichContent, toMetaText, toPlainText } from '$lib/richtext';
  import { publicSettings, settingText } from '$lib/settings';
  import { comfortPricing, priceGrid, tierLabel, tourTierLabel, type GridBand, type TierKey } from '$lib/tiers';
  import TourPriceGrid from '$lib/components/public/TourPriceGrid.svelte';
  import TourRequestModal from '$lib/components/public/TourRequestModal.svelte';
  import BookingForm from '$lib/components/public/BookingForm.svelte';
  import BlogCard from '$lib/components/public/BlogCard.svelte';
  import EmailItineraryCapture from '$lib/components/public/EmailItineraryCapture.svelte';
  import InclusionsGrid from '$lib/components/public/InclusionsGrid.svelte';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import { faqLd, faqPairs } from '$lib/seo';
  import { ownedFaqs } from '$lib/faqEntities';
  import RichText from '$lib/components/public/RichText.svelte';
  import { PERSONAS } from '$lib/data/personas';
  import { SITE_URL } from '$lib/config/env';
  import { safeSiteOrigin } from '$lib/seo-policy';
  import SectionHeader from '$lib/components/public/SectionHeader.svelte';
  import ShortlistButton from '$lib/components/public/ShortlistButton.svelte';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import TourCardRich from '$lib/components/public/TourCardRich.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import type { BlogPost, FAQ, ItineraryDay, Specialist, Testimonial, Tour } from '$lib/types';
  import { frequencyLabel, routePath, type FlightRouteSummary } from '$lib/flights';
  import TestimonialCard from '$lib/components/public/TestimonialCard.svelte';
  import SpecialistCard from '$lib/components/public/SpecialistCard.svelte';
  import PageVideos from '$lib/components/public/PageVideos.svelte';
  import LikelyGuides from '$lib/components/public/LikelyGuides.svelte';
  import { NO_VIDEOS, allVideos, videoGraph, type PageVideos as Videos } from '$lib/pageVideos';
  import { gt, type Guide, type GuideStub } from '$lib/guides';

  type DisplayDay = ItineraryDay;

  const DEFAULT_TOUR_IMAGE = 'https://images.unsplash.com/photo-1516426122078-c23e76319801';

  const sampleItineraryToDays = (value: unknown): DisplayDay[] => {
    let raw = value;
    if (typeof raw === 'string') {
      try {
        raw = JSON.parse(raw);
      } catch {
        return [];
      }
    }
    if (!Array.isArray(raw)) return [];

    return raw
      .map((item, index) => {
        if (!item || typeof item !== 'object') return null;
        const source = item as Record<string, unknown>;
        const dayNumber = Number(source.day_number ?? source.day ?? index + 1);
        const title = typeof source.title === 'string' ? source.title : $t('tour_page.day_n', { n: dayNumber });
        if (!Number.isFinite(dayNumber) || !title.trim()) return null;
        return {
          day_number: dayNumber,
          title,
          description: typeof source.description === 'string' ? source.description : null,
          accommodation: typeof source.accommodation === 'string' ? source.accommodation : null,
          meals: typeof source.meals === 'string' ? source.meals : null,
          activities: typeof source.activities === 'string' ? source.activities : null,
          // Catalogue activities linked through itinerary_day_activities. Kept
          // beside the free-text `activities`, which stays the fallback.
          day_activities: Array.isArray(source.day_activities)
            ? (source.day_activities as ItineraryDay['day_activities'])
            : undefined,
          image_url: typeof source.image_url === 'string' ? source.image_url : null
        };
      })
      .filter(Boolean) as DisplayDay[];
  };

  const postCardImage = (post: BlogPost) =>
    thumbUrl(post as unknown as Record<string, unknown>, 'featured_image_url') || post.featured_image_url || DEFAULT_TOUR_IMAGE;

  // Seeded from the SSR load, so the server HTML carries the whole itinerary —
  // overview, days, inclusions and FAQs — not a "Loading itinerary..." shell
  // that crawlers and AI assistants, which do not run the client fetch, read as
  // an empty page. The client still refetches (below) for live data.
  let tour: Tour | null = ($page.data?.tour as Tour | null) ?? null;
  // Scheduled flights this safari uses, from the page load (published routes only).
  $: tourFlights = (($page.data?.flights as FlightRouteSummary[] | undefined) ?? []);
  /** SSR-loaded copy, used for the document head. */
  $: seoTour = ($page.data?.tour as Tour | null) ?? tour;
  let loading = !tour;
  let error = '';

  // All planning entries share the full-page stepper and retain tour context.
  // `extra` carries a chosen comfort level into the planner as a topic, which
  // its summary shows and the enquiry keeps.
  // A tour with a price grid uses the two-step request form instead (opened
  // at step 1 here; a price in the grid opens it at step 2).
  const openPlanner = (source = '', extra: Record<string, string> = {}) => {
    trackEvent('request_trip_opened', { tour_id: tour?.id, metadata: { source, ...extra } });
    if (gridColumns.length && requestModal) {
      void requestModal.open({ step: 1, entry: 'plan_button', placement: source });
      return;
    }
    void goto($lh(planTripHref({ tour: tour?.slug, from: $page.url.pathname, placement: source, ...extra })));
  };

  let requestModal: TourRequestModal;
  const onPriceCell = (event: CustomEvent<{ tier: TierKey; band: GridBand }>) => {
    const { tier, band } = event.detail;
    const label = gridColumns.find((c) => c.tier === tier)?.label ?? tierLabel(tier);
    trackEvent('price_cell_click', { tour_id: tour?.id, tour_title: tour?.title, comfort_tier: tier, travellers: band.from });
    // The 3–4 and 5–6 rows start from their lower number; the guest can change it.
    void requestModal?.open({ step: 2, tier, adults: band.from, entry: 'price_cell', entryCell: `${label} · ${band.label}`, placement: 'grid' });
  };

  // "About this safari" prose is clamped to ~4 lines with a Read more toggle;
  // the button only appears when the text actually overflows the clamp.
  let overviewEl: HTMLElement;
  let overviewExpanded = false;
  let overviewOverflows = false;
  const measureOverview = () => {
    if (!overviewEl) return;
    overviewOverflows = overviewEl.scrollHeight > 118;
  };

  // Shortlist item for the save button.
  $: shortlistItem = tour
    ? {
        slug: tour.slug,
        title: tour.title,
        image_url: tour.main_image_url,
        duration_days: tour.duration_days,
        price_from: tour.price_from,
        currency: tour.currency,
        destination: (tour as unknown as { destinations?: { name?: string } }).destinations?.name
      }
    : null;

  // WhatsApp deep-link pre-filled with the trip name (spec §7). Only the number
  // from CMS Settings is used; without one every WhatsApp button on this page
  // (and in the price grid and request modal) is left out.
  $: waDigits = settingText($publicSettings, 'whatsapp_number').replace(/\D/g, '');
  $: waHref = tour && waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent($t('tour_page.whatsapp_message', { title: tour.title }))}`
    : '';

  // SEO schema (SRS v2.0 §7.4): TouristTrip + BreadcrumbList.
  // The canonical host (www), whichever host served this request: the
  // provider reference must match the company entity's @id exactly.
  $: origin = safeSiteOrigin(
    (typeof $page.data?.publicSettings?.canonical_base_url === 'string' ? $page.data.publicSettings.canonical_base_url : '') || SITE_URL,
    $page.url.origin
  );
  // The tour's "reason to exist" answers, in the editor's words; empty ones are skipped.
  $: fitRows = tour
    ? [
        { label: $t('tour_page.fit_designed_for'), value: String(tour.target_traveller ?? '').trim() },
        { label: tour.duration_days ? $t('tour_page.fit_why_days', { n: tour.duration_days }) : $t('tour_page.fit_why_length'), value: String(tour.duration_rationale ?? '').trim() },
        { label: $t('tour_page.fit_best_season'), value: String(tour.best_season ?? '').trim() },
        { label: $t('tour_page.fit_not_suited'), value: String(tour.not_suited_for ?? '').trim() },
        { label: $t('tour_page.fit_comfort_levels'), value: (Array.isArray(tour.comfort_tiers) ? tour.comfort_tiers : []).map((k) => tierLabel(k)).filter(Boolean).join(' · ') }
      ].filter((row) => row.value)
    : [];

  // Guest reviews of this safari (CMS › Testimonials, linked to the tour) and
  // the featured trip specialist. They are shown on the page, not marked up:
  // review stars on a tour are self-serving reviews in Google's eyes, and the
  // ratings the site states come from the review platforms (decision D3).
  $: reviews = (($page.data?.reviews ?? []) as Testimonial[]);
  $: specialist = (($page.data?.specialist ?? null) as Specialist | null);
  // Videos linked to this safari: guests' videos join the guests' section
  // (they are not reviews: no stars, no counts), trip films join the gallery.
  $: videos = (($page.data?.videos ?? NO_VIDEOS) as Videos);
  $: hasFilms = videos.films.length > 0 || videos.series.length > 0;
  $: hasGuestWords = reviews.length > 0 || videos.testimonials.length > 0;
  $: guideStubs = (($page.data?.guideStubs ?? []) as GuideStub[]);
  $: tourGuides = (($page.data?.likelyGuides ?? []) as Guide[]);
  $: videosLd = tour ? videoGraph(allVideos(videos), `${origin}/tours/${tour.slug}`, origin, guideStubs) : null;
  $: touristTripLd = tour
    ? {
        '@type': 'TouristTrip',
        name: tour.title,
        description: toMetaText(tour.short_description ?? tour.full_description ?? ''),
        ...(tour.main_image_url ? { image: tour.main_image_url } : {}),
        // Who runs the trip: the company entity every page carries.
        provider: { '@id': `${origin}/#organization` },
        // Two or more comfort levels: one AggregateOffer spanning their adult
        // prices, so search and assistants read the real range, not just "from".
        ...(offerPrices.length > 1
          ? {
              offers: {
                '@type': 'AggregateOffer',
                lowPrice: Math.min(...offerPrices),
                highPrice: Math.max(...offerPrices),
                offerCount: offerPrices.length,
                priceCurrency: tour.currency ?? 'USD',
                url: `${origin}/tours/${tour.slug}`,
                availability: (tour as { is_available?: boolean }).is_available === false ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock'
              }
            }
          : tour.price_from
          ? {
              offers: {
                '@type': 'Offer',
                price: tour.price_from,
                priceCurrency: tour.currency ?? 'USD',
                url: `${origin}/tours/${tour.slug}`,
                availability: (tour as { is_available?: boolean }).is_available === false ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock'
              }
            }
          : {}),
        // No `duration`: schema.org defines none on a trip. The length is in the
        // name and in the itinerary's day count, which assistants read.
        ...(personaTypes.length ? { touristType: personaTypes } : {}),
        // The day-by-day plan as structured data, so an assistant answering
        // "what does day 3 of this safari look like?" reads it from the page
        // rather than guessing. Plain text: the day notes are rich HTML.
        ...(displayDays.length
          ? {
              itinerary: {
                '@type': 'ItemList',
                numberOfItems: displayDays.length,
                itemListElement: displayDays.map((day, i) => ({
                  '@type': 'ListItem',
                  position: i + 1,
                  name: `Day ${day.day_number}: ${day.title}`,
                  ...(toPlainText(day.description) ? { description: toMetaText(day.description, 300) } : {})
                }))
              }
            }
          : {}),
        url: `${origin}/tours/${tour.slug}`
      }
    : null;
  // schema.org touristType names an audience ("Families"), so only tags that
  // are personas are used, by their label; trip attributes such as
  // "short-break" describe the trip, not the traveller, and are left out.
  $: personaTypes = [...new Set(
    String(tour?.persona_tags ?? '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .map((t) => PERSONAS[t]?.label ?? PERSONAS[t.replace(/s$/, '')]?.label ?? (t === 'families' ? PERSONAS.family?.label : undefined))
      .filter((label): label is string => Boolean(label))
  )];
  $: breadcrumbLd = tour
    ? {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Itineraries', item: `${origin}/tours` },
          { '@type': 'ListItem', position: 3, name: tour.title, item: `${origin}/tours/${tour.slug}` }
        ]
      }
    : null;

  // Human-readable labels for the tour_price_options.price_type enum.
  const priceTypeKeys: Record<string, string> = {
    per_person: 'tour_page.price_per_person',
    per_group: 'tour_page.price_per_group',
    per_child: 'tour_page.price_per_child',
    single_supplement: 'tour_page.price_single_supplement',
    upgrade: 'tour_page.price_upgrade',
    discount: 'tour_page.price_discount'
  };
  const priceTypeLabel = (value?: string | null) => (value ? (priceTypeKeys[value] ? $t(priceTypeKeys[value]) : value) : $t('tour_page.price_per_person'));

  // Day-by-day itinerary + what's included (embedded in the tour detail response).
  $: itineraryDays = [...(tour?.itinerary_days ?? [])].sort((a, b) => (a.day_number ?? 0) - (b.day_number ?? 0));

  /**
   * Up to four photographs of the property a day stays at.
   *
   * Prefers the lodge's own ordered gallery, then falls back to its hero and card
   * images, so a property with no gallery yet still shows something. Deduped,
   * because the migration seeds hero/card into the gallery and a lodge edited
   * since could hold the same URL twice. Empty for a day whose accommodation is
   * still free text — there is no record to show, and inventing one would be
   * worse than showing nothing.
   */
  const stayImages = (day: DisplayDay) => {
    const lodge = day.lodge;
    if (!lodge) return [] as { url: string; alt: string }[];
    const gallery = [...(lodge.lodge_images ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const seen = new Set<string>();
    const out: { url: string; alt: string }[] = [];
    const add = (url?: string | null, alt?: string | null) => {
      const clean = (url ?? '').trim();
      if (!clean || seen.has(clean) || out.length >= 12) return;
      seen.add(clean);
      out.push({ url: clean, alt: (alt ?? '').trim() || lodge.name });
    };
    for (const image of gallery) add(image.image_url, image.alt_text || image.caption);
    add(lodge.hero_image_url);
    add(lodge.image_url);
    return out;
  };
  /**
   * Catalogue activities on a day, in saved order, with anything unpublished
   * dropped. Both "no embed" (older database) and "empty" collapse to [] so
   * the block simply does not render — the site hides rather than stubs.
   */
  const dayActivities = (day: DisplayDay) =>
    [...(day.day_activities ?? [])]
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((row) => row.activity)
      .filter((a): a is NonNullable<typeof a> => Boolean(a) && (a?.status ?? 'published') === 'published');

  const activityPrice = (a: { price_from?: number | null; currency?: string | null; price_unit?: string | null }) =>
    a.price_from != null
      ? `${a.currency ?? 'USD'} ${Math.round(a.price_from).toLocaleString($localeTag)}${a.price_unit ? ` ${a.price_unit.toLowerCase()}` : ''}`
      : '';

  $: inclusions = [...(tour?.tour_inclusions ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  $: exclusions = [...(tour?.tour_exclusions ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  // InclusionsGrid is driven by plain strings; map the sorted records here.
  $: inclusionTitles = inclusions.map((inc) => inc.title);
  $: exclusionTitles = exclusions.map((exc) => exc.title);
  $: priceOptions = [...(tour?.tour_price_options ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  // The pricing options read as comfort levels — adult and child price and
  // lodges per level, child rates paired by title — see comfortPricing in $lib/tiers.
  $: comfortPrices = comfortPricing(priceOptions);
  $: comfortRows = comfortPrices.rows;
  $: extraOptions = comfortPrices.extras;
  // Comfort level x group size, when the tour's options carry them; such a
  // tour shows the grid and the two-step request form instead of the list.
  $: gridColumns = priceGrid(tour, priceOptions);
  $: offerPrices = gridColumns.length
    ? gridColumns.flatMap((c) => c.cells.map((cell) => cell.price)).filter((n): n is number => n != null)
    : comfortRows.map((row) => row.adult).filter((n): n is number => n != null);

  $: galleryImages = [...(tour?.tour_images ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  $: highlights = tour?.highlights ?? [];
  $: groupSize = tour
    ? tour.group_size_min && tour.group_size_max
      ? $t('tour_page.people_range', { min: tour.group_size_min, max: tour.group_size_max })
      : tour.group_size_max
        ? $t('tour_page.people_up_to', { max: tour.group_size_max })
        : tour.group_size ?? ''
    : '';

  // Relevant content for onward navigation (loaded best-effort after the tour).
  let relatedTours: Tour[] = [];
  let recentPosts: BlogPost[] = [];
  // From the SSR load, so the answers are in the server HTML.
  $: faqs = (($page.data?.faqs ?? []) as FAQ[]);

  const loadRelated = async (current: Tour) => {
    const destId = (current as unknown as { destination_id?: string | null }).destination_id ?? null;

    const [tourRes, postRes] = await Promise.allSettled([
      api.tours.list(destId ? { destination_id: destId, limit: 7 } : { limit: 7 }),
      api.blog.list({ limit: 6 })
    ]);

    if (tourRes.status === 'fulfilled') {
      let items = (tourRes.value.data.items ?? []).filter(
        (item) => item.id !== current.id && item.slug !== current.slug
      );
      if (!items.length && destId) {
        const fallback = await api.tours.list({ limit: 7 }).catch(() => null);
        items = (fallback?.data.items ?? []).filter(
          (item) => item.id !== current.id && item.slug !== current.slug
        );
      }
      relatedTours = items.slice(0, 3);
    }
    if (postRes.status === 'fulfilled') {
      recentPosts = postRes.value.data.items ?? [];
    }
  };

  const load = async (slug: string) => {
    // The route's own load has usually fetched this tour already (first paint,
    // or a client navigation): show it at once and refresh quietly behind it.
    const loaded = $page.data?.tour as Tour | null | undefined;
    if (loaded?.slug === slug) tour = loaded;
    const seeded = tour?.slug === slug;
    loading = !seeded;
    error = '';
    relatedTours = [];
    recentPosts = [];
    overviewExpanded = false;
    overviewOverflows = false;
    try {
      const response = await api.tours.get(slug);
      tour = response.data;
    } catch (requestError) {
      error = requestError instanceof Error ? requestError.message : $t('tour_page.load_failed');
      // A failed refresh keeps the tour already on screen.
      if (!seeded) tour = null;
    } finally {
      loading = false;
    }

    if (tour) {
      void loadRelated(tour);
      trackEvent('tour_page_view', {
        tour_id: tour.id,
        tour_title: tour.title,
        destination: tour.destinations?.name,
        experience_type: tour.experience_type,
        duration_days: tour.duration_days ?? undefined,
        price_from: tour.price_from ?? undefined,
        currency: tour.currency ?? undefined
      });
      if (browser) requestAnimationFrame(() => requestAnimationFrame(measureOverview));
    }
  };

  // The component is reused across /tours/[slug] navigations, so a one-shot
  // onMount would leave the page stale. Re-load whenever the slug changes.
  $: slug = $page.params.slug ?? '';
  $: if (browser && slug) void load(slug);

  $: displayDays = tour
    ? itineraryDays.length
      ? itineraryDays
      : sampleItineraryToDays(tour.sample_itinerary)
    : [];
  $: heroImage = tour ? tour.banner_image_url || tour.main_image_url || DEFAULT_TOUR_IMAGE : DEFAULT_TOUR_IMAGE;
  $: destinationName = tour?.destinations?.name ?? tour?.destinations?.country ?? 'Tanzania';
  // Linked only when the destination still exists — a tour can point at a deleted one.
  $: destinationHref = (() => {
    const d = tour?.destinations as { slug?: string | null; deleted_at?: string | null } | null | undefined;
    return d?.slug && !d.deleted_at ? $lh(canonicalHref(`/destinations/${d.slug}`)) : '';
  })();
  // The properties this route sleeps at, once each, in the order of the nights.
  $: stayLodges = (() => {
    const seen = new Set<string>();
    return displayDays
      .map((day) => day.lodge)
      .filter((lodge): lodge is NonNullable<typeof lodge> => Boolean(lodge?.id && lodge.slug) && !seen.has(lodge!.id) && Boolean(seen.add(lodge!.id)));
  })();
  $: categoryName = tour?.tour_categories?.name ?? tour?.experience_type ?? $t('tour_page.private_safari');
  $: durationText = tour?.duration_days
    ? `${$t('common.days', { count: tour.duration_days })}${tour.duration_nights ? ` / ${$t('common.nights', { count: tour.duration_nights })}` : ''}`
    : $t('tour_page.tailor_made_timing');
  $: priceText = tour?.price_from ? formatUsd(tour.price_from, $currency) : $t('common.on_request');
  $: routeLabel = tour?.start_location || tour?.end_location
    ? $t('tour_page.route_to', { from: tour.start_location ?? destinationName, to: tour.end_location ?? destinationName })
    : $t('tour_page.route_name', { name: destinationName });
  // Compact trip facts for the overview grid — only the ones we actually have.
  $: tripFacts = [
    tour?.duration_days ? { icon: CalendarDays, label: $t('common.duration'), value: durationText } : null,
    groupSize ? { icon: Users, label: $t('tour_page.group_size'), value: groupSize } : null,
    tourTierLabel(tour) ? { icon: Sparkles, label: $t('common.comfort'), value: tourTierLabel(tour) } : null,
    tour?.difficulty_level ? { icon: Mountain, label: $t('tour_page.pace'), value: `${tour.difficulty_level}` } : null,
    { icon: Route, label: $t('tour_page.route'), value: routeLabel },
    tour?.minimum_age ? { icon: Check, label: $t('tour_page.minimum_age'), value: `${tour.minimum_age}+` } : null
  ].filter(Boolean) as Array<{ icon: typeof CalendarDays; label: string; value: string }>;

  $: planningCards = recentPosts.slice(0, 6);
  $: tourNavLinks = [
    { key: 'overview', label: $t('common.overview'), show: true },
    { key: 'itinerary', label: $t('tour_page.tab_day_by_day'), show: displayDays.length > 0 },
    { key: 'gallery', label: $t('tour_page.tab_gallery'), show: galleryImages.length > 0 || hasFilms },
    { key: 'included', label: $t('tour_page.tab_inclusions'), show: inclusions.length > 0 || exclusions.length > 0 },
    { key: 'pricing', label: $t('tour_page.tab_prices'), show: priceOptions.length > 0 },
    { key: 'stays', label: $t('tour_page.tab_where_you_stay'), show: stayLodges.length > 0 },
    { key: 'related', label: $t('tour_page.tab_more_trips'), show: relatedTours.length > 0 },
    { key: 'planning', label: $t('tour_page.tab_journal'), show: planningCards.length > 0 },
    { key: 'faqs', label: $t('common.good_to_know'), show: faqs.length > 0 }
  ].filter((link) => link.show);

  // Sticky scroll-spy tab bar (mirrors the previous behaviour).
  let activeTab = 'overview';
  $: if (tourNavLinks.length && !tourNavLinks.some((l) => l.key === activeTab)) activeTab = tourNavLinks[0].key;

  const navHeight = () => document.querySelector('header')?.getBoundingClientRect().height ?? 0;
  function stickBelowNav(node: HTMLElement) {
    const apply = () => { node.style.top = `${Math.round(navHeight())}px`; };
    apply();
    requestAnimationFrame(apply);
    window.addEventListener('resize', apply);
    return { destroy() { window.removeEventListener('resize', apply); } };
  }

  const stickyOffset = () => {
    const tabBar = document.getElementById('tour-tabs');
    return navHeight() + (tabBar ? tabBar.getBoundingClientRect().height : 56);
  };

  // Keep the booking sidebar pinned just below the sticky nav + tab bar.
  function stickBelowTabs(node: HTMLElement) {
    const apply = () => { node.style.top = `${Math.round(stickyOffset()) + 16}px`; };
    apply();
    requestAnimationFrame(apply);
    window.addEventListener('resize', apply);
    return { destroy() { window.removeEventListener('resize', apply); } };
  }

  let spySuppressedUntil = 0;
  const selectTab = (key: string) => {
    activeTab = key;
    const el = typeof document !== 'undefined' ? document.getElementById(key) : null;
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - stickyOffset() - 8;
    spySuppressedUntil = Date.now() + 800;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  };

  const updateSpy = () => {
    if (typeof window === 'undefined' || Date.now() < spySuppressedUntil) return;
    const trigger = stickyOffset() + 12;
    let current = tourNavLinks[0]?.key ?? activeTab;
    for (const link of tourNavLinks) {
      const el = document.getElementById(link.key);
      if (el && el.getBoundingClientRect().top <= trigger) current = link.key;
    }
    if (current && current !== activeTab) activeTab = current;
  };

  // FAQ progress rail: mark items complete/active as they scroll past centre.
  let faqStates: Record<string, 'upcoming' | 'active' | 'complete'> = {};
  const updateFaqTimeline = () => {
    if (typeof window === 'undefined') return;
    const items = [...document.querySelectorAll<HTMLElement>('[data-faq-item]')];
    if (!items.length) return;
    const mid = window.innerHeight * 0.5;
    let lastPassed = -1;
    items.forEach((el, i) => { if (el.getBoundingClientRect().top <= mid) lastPassed = i; });
    const next: Record<string, 'upcoming' | 'active' | 'complete'> = {};
    items.forEach((el, i) => {
      const id = el.dataset.faqId ?? String(i);
      next[id] = i < lastPassed ? 'complete' : i === lastPassed ? 'active' : 'upcoming';
    });
    faqStates = next;
  };

  const onScroll = () => { updateSpy(); updateFaqTimeline(); };
  const onResize = () => { onScroll(); measureOverview(); };
  onMount(() => {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    requestAnimationFrame(() => { updateFaqTimeline(); measureOverview(); });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  });
</script>
<!-- Unique per-tour title and description. These pages previously served the
     brand name alone, so every safari competed for the same SERP listing. -->
<!-- svelte:head must be top level, so the guard lives inside it. -->

{#if loading}
  <section class="container-shell py-20">
    <LoadingState message={$t('tour_page.loading')} />
  </section>
{:else if !tour}
  <section class="container-shell py-20">
    <ErrorState message={error || $t('tour_page.not_found')} />
  </section>
{:else}
  <!-- ── Hero ─────────────────────────────────────────────────────────────── -->
  <section class="relative isolate min-h-[78vh] overflow-hidden bg-deep-green text-white">
    <ResponsiveImage imgClass="absolute inset-0 h-full w-full object-cover" src={heroImage} fallbackSrc={thumbUrl(tour, 'banner_image_url', 'main_image_url')} width={1900} alt={tour.title} sizes="100vw" eager priority />
    <div class="absolute inset-0 bg-[linear-gradient(90deg,rgba(20,18,15,0.82)_0%,rgba(20,18,15,0.45)_46%,rgba(20,18,15,0.12)_100%)]"></div>
    <div class="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,18,15,0.28)_0%,transparent_32%,transparent_54%,rgba(20,18,15,0.72)_100%)]"></div>

    <div class="container-shell relative flex min-h-[78vh] flex-col justify-end pb-11 pt-28 [text-shadow:0_2px_18px_rgba(0,0,0,0.5)] md:pb-16">
      <a class="mb-8 hidden w-fit items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/60 transition hover:text-emnel-gold md:inline-flex" href={$lh('/tours')}>
        <ArrowLeft size={15} strokeWidth={2.4} /> {$t('tour_page.back_to_itineraries')}
      </a>

      <div class="max-w-4xl">
        <p class="brand-eyebrow text-emnel-gold">{categoryName} · {destinationName}</p>
        <h1 class="type-h1 mt-4 max-w-[760px] text-white">
          {tour.title}
        </h1>
        <p class="type-lead mt-5 line-clamp-3 max-w-[560px] text-white/72">
          {toPlainText(tour.short_description ?? tour.full_description)}
        </p>

        <!-- key-facts stat chips -->
        <div class="mt-8 grid max-w-2xl grid-cols-1 gap-2 sm:grid-cols-3">
          <div class="flex items-center gap-3 border-l-2 border-emnel-gold/70 bg-deep-green/45 px-3.5 py-3 backdrop-blur-md">
            <CalendarDays class="shrink-0 text-emnel-gold" size={19} strokeWidth={1.7} />
            <div class="min-w-0">
              <p class="text-[9.5px] font-bold uppercase tracking-[0.16em] text-white/50">{$t('common.duration')}</p>
              <p class="truncate text-[13px] font-extrabold text-white">{durationText}</p>
            </div>
          </div>
          <div class="flex items-center gap-3 border-l-2 border-emnel-gold/70 bg-deep-green/45 px-3.5 py-3 backdrop-blur-md">
            <MapPin class="shrink-0 text-emnel-gold" size={19} strokeWidth={1.7} />
            <div class="min-w-0">
              <p class="text-[9.5px] font-bold uppercase tracking-[0.16em] text-white/50">{$t('common.destination')}</p>
              {#if destinationHref}
                <a class="block truncate text-[13px] font-extrabold text-white underline decoration-white/30 underline-offset-4 transition hover:text-emnel-gold" href={destinationHref}>{destinationName}</a>
              {:else}
                <p class="truncate text-[13px] font-extrabold text-white">{destinationName}</p>
              {/if}
            </div>
          </div>
          <div class="flex items-center gap-3 border-l-2 border-emnel-gold/70 bg-deep-green/45 px-3.5 py-3 backdrop-blur-md">
            <Wallet class="shrink-0 text-emnel-gold" size={19} strokeWidth={1.7} />
            <div class="min-w-0">
              <p class="text-[9.5px] font-bold uppercase tracking-[0.16em] text-white/50">{$t('tour_page.starting_from')}</p>
              <p class="truncate text-[13px] font-extrabold text-white">{priceText}</p>
            </div>
          </div>
        </div>

        <div class="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            class="inline-flex h-[52px] items-center justify-center gap-3 bg-emnel-gold px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-deep-green transition hover:bg-savanna"
            type="button"
            on:click={() => openPlanner('hero')}
          >
            {$t('cta.plan_this_trip')} <ArrowRight size={16} strokeWidth={2.5} />
          </button>
          {#if waHref}
            <a
              class="inline-flex h-[52px] items-center justify-center gap-3 border border-white/25 px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-white transition hover:border-emnel-gold hover:text-emnel-gold"
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={16} strokeWidth={2.4} /> WhatsApp
            </a>
          {/if}
          {#if shortlistItem}
            <div class="sm:min-w-[180px]">
              <ShortlistButton item={shortlistItem} variant="full" />
            </div>
          {/if}
        </div>
      </div>
    </div>
  </section>

  <!-- ── Sticky section-tab bar ───────────────────────────────────────────── -->
  <div id="tour-tabs" use:stickBelowNav class="sticky top-0 z-30 border-b border-ink/10 bg-canvas/95 backdrop-blur">
    <div class="container-shell flex min-h-[60px] items-center justify-between gap-4">
      <!-- The tabs run the bar's full height and 1px into its border, so the active line covers the border. -->
      <div class="hide-scroll -mb-px flex min-w-0 flex-1 gap-6 self-stretch overflow-x-auto" role="tablist" aria-label={$t('tour_page.itinerary_sections')}>
        {#each tourNavLinks as link}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === link.key}
            class={`relative flex shrink-0 items-center whitespace-nowrap py-4 text-[13px] font-semibold transition ${activeTab === link.key ? 'text-heading' : 'text-ink/55 hover:text-heading'}`}
            on:click={() => selectTab(link.key)}
          >
            {link.label}
            <span class={`absolute inset-x-0 bottom-0 h-0.5 bg-clay transition-opacity ${activeTab === link.key ? 'opacity-100' : 'opacity-0'}`}></span>
          </button>
        {/each}
      </div>
      <button class="hidden h-9 shrink-0 items-center gap-2 bg-deep-green px-4 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition hover:bg-forest md:inline-flex" type="button" on:click={() => openPlanner('tabbar')}>
        {$t('cta.plan_this_trip')} <ArrowRight size={13} />
      </button>
    </div>
  </div>

  <!-- ── Two-column content: main + sticky booking sidebar ────────────────── -->
  <div class="container-shell grid gap-10 py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
    <main class="min-w-0 space-y-12 md:space-y-16">
      <!-- Overview -->
      <section id="overview" class="scroll-mt-32">
        <span class="eyebrow inline-flex items-center gap-2.5 text-clay"><span class="h-px w-6 bg-clay"></span> {$t('common.overview')}</span>
        <h2 class="type-h2 mt-4 text-heading">{$t('tour_page.about_this_safari')}</h2>

        <div class="relative mt-6 max-w-[680px]">
          <div bind:this={overviewEl} class={`overflow-hidden ${overviewExpanded ? '' : 'max-h-[7.25rem]'}`}>
            {#if hasRichContent(tour.full_description)}
              <RichText value={tour.full_description} className="text-base leading-[1.75] text-ink/70" />
            {:else if hasRichContent(tour.short_description)}
              <RichText value={tour.short_description} className="text-base leading-[1.75] text-ink/70" />
            {:else}
              <p class="text-base leading-[1.75] text-ink/70">
                {$t('tour_page.overview_fallback')}
              </p>
            {/if}
          </div>
          {#if overviewOverflows && !overviewExpanded}
            <div class="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-canvas to-transparent"></div>
          {/if}
        </div>
        {#if overviewOverflows}
          <button type="button" class="mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-[0.12em] text-clay transition hover:text-heading" on:click={() => (overviewExpanded = !overviewExpanded)}>
            {overviewExpanded ? $t('tour_page.read_less') : $t('cta.read_more')}
            <ChevronDown size={14} class={`transition-transform ${overviewExpanded ? 'rotate-180' : ''}`} />
          </button>
        {/if}

        {#if tripFacts.length}
          <div class="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {#each tripFacts as fact}
              <div class="border border-ink/10 bg-savanna/40 p-3.5">
                <p class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink/60">
                  <svelte:component this={fact.icon} size={13} class="text-clay" /> {fact.label}
                </p>
                <p class="mt-1 text-[14px] font-bold leading-snug text-heading">{fact.value}</p>
              </div>
            {/each}
          </div>
        {/if}

        <!-- Is this the right trip? The tour's "reason to exist" answers, where filled (task list 2.9). -->
        {#if fitRows.length}
          <div class="mt-9">
            <h3 class="type-h3 text-heading">{$t('tour_page.is_this_right')}</h3>
            <dl class="mt-4 divide-y divide-ink/10 border-y border-ink/10">
              {#each fitRows as row (row.label)}
                <div class="grid gap-1 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-6">
                  <dt class="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/50 sm:pt-1">{row.label}</dt>
                  <dd class="text-base leading-[1.7] text-ink/75">{row.value}</dd>
                </div>
              {/each}
            </dl>
          </div>
        {/if}

        {#if highlights.length}
          <div class="mt-9">
            <h3 class="type-h3 text-heading">{$t('tour_page.trip_highlights')}</h3>
            <ul class="mt-4 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              {#each highlights as h}
                <li class="flex items-start gap-2.5 text-base leading-[1.75] text-heading">
                  <span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emnel-gold"></span>
                  {h}
                </li>
              {/each}
            </ul>
          </div>
        {/if}

        <button class="mt-8 inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.12em] text-clay transition hover:text-heading" type="button" on:click={() => openPlanner('overview')}>
          {$t('tour_page.customize_route')} <ArrowRight size={14} />
        </button>
      </section>

      <!-- Day by Day -->
      {#if displayDays.length}
        <section id="itinerary" class="scroll-mt-32">
          <span class="eyebrow inline-flex items-center gap-2.5 text-clay"><span class="h-px w-6 bg-clay"></span> {$t('tour_page.the_route')}</span>
          <h2 class="type-h2 mt-4 text-heading">{$t('tour_page.day_by_day')}</h2>
          <p class="mt-4 max-w-[640px] text-base leading-[1.75] text-ink/70">
            {$t('tour_page.itinerary_intro')}
          </p>

          <div class="mt-8 grid gap-2.5">
            {#each displayDays as day, i (day.day_number)}
              <details class="tour-day group overflow-hidden border border-ink/10 bg-surface" open={i === 0}>
                <summary class="tour-day-summary flex cursor-pointer list-none items-center gap-4 p-4">
                  <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-deep-green text-[13px] font-bold text-white">{day.day_number}</span>
                  <div class="min-w-0 flex-1">
                    <p class="eyebrow text-clay">{$t('tour_page.day_n', { n: day.day_number })}</p>
                    <h3 class="type-card mt-0.5 text-heading">{day.title}</h3>
                    {#if day.accommodation || day.meals}
                      <p class="mt-0.5 truncate text-sm leading-[1.6] text-ink/55">{[day.accommodation, day.meals].filter(Boolean).join(' · ')}</p>
                    {/if}
                  </div>
                  <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ink/12 text-ink/50 transition duration-300 group-open:rotate-180">
                    <ChevronDown size={16} />
                  </span>
                </summary>
                <div class="tour-day-body border-t border-ink/[0.08] px-4 pb-8 pt-6">
                  {#if day.image_url}
                    <ResponsiveImage imgClass="mb-6 h-[220px] w-full object-cover sm:h-[300px]" src={day.image_url} fallbackSrc={thumbUrl(day, 'image_url')} width={900} alt={day.title} sizes="(min-width:1024px) 60vw, 100vw" />
                  {/if}
                  {#if hasRichContent(day.description)}
                    <RichText value={day.description} className="text-base leading-[1.75] text-ink/70" />
                  {/if}
                  {#if day.activities || day.accommodation || day.meals}
                    <ul class="mt-6 grid gap-3 border border-ink/10 bg-savanna/45 p-5">
                      {#if day.activities}
                        <li class="flex gap-2.5 text-sm leading-[1.6] text-ink/70"><Compass size={16} class="mt-0.5 shrink-0 text-clay" /><span><span class="font-semibold text-heading">{$t('tour_page.activities')}</span> {day.activities}</span></li>
                      {/if}
                      {#if day.accommodation}
                        <li class="flex gap-2.5 text-sm leading-[1.6] text-ink/70"><BedDouble size={16} class="mt-0.5 shrink-0 text-clay" /><span><span class="font-semibold text-heading">{$t('tour_page.accommodation')}</span> {day.accommodation}</span></li>
                      {/if}
                      {#if day.meals}
                        <li class="flex gap-2.5 text-sm leading-[1.6] text-ink/70"><Utensils size={16} class="mt-0.5 shrink-0 text-clay" /><span><span class="font-semibold text-heading">{$t('tour_page.meals')}</span> {day.meals}</span></li>
                      {/if}
                    </ul>
                  {/if}

                  <!-- Catalogue activities linked to this day. Rendered only when
                       there are any; the free-text line above remains for days
                       written before the link existed. Informational, not a
                       booking widget: no "add", no quantity, no basket. -->
                  {#if dayActivities(day).length}
                    {@const linked = dayActivities(day)}
                    <div class="mt-5">
                      <p class="eyebrow text-clay">{$t('tour_page.on_this_day')}</p>
                      <div class="mt-3 grid gap-2.5 sm:grid-cols-2">
                        {#each linked as a (a.id)}
                          {@const img = a.hero_image_url || a.image_url}
                          <div class="flex gap-3 border border-ink/10 bg-surface p-2.5">
                            {#if img}
                              <ResponsiveImage
                                src={img}
                                alt={a.name}
                                width={240}
                                sizes="120px"
                                imgClass="h-20 w-24 shrink-0 object-cover"
                              />
                            {/if}
                            <div class="min-w-0 py-0.5">
                              <p class="truncate text-[14px] font-semibold text-heading">{a.name}</p>
                              {#if a.duration_label || activityPrice(a)}
                                <p class="mt-0.5 text-sm leading-[1.6] text-ink/60">
                                  {[a.duration_label, activityPrice(a)].filter(Boolean).join(' · ')}
                                </p>
                              {/if}
                              {#if a.badge}
                                <span class="mt-1.5 inline-block border border-emnel-gold/40 bg-emnel-gold/10 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-clay">{a.badge}</span>
                              {/if}
                            </div>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {/if}

                    <!-- The property itself, shown when the day is linked to a
                         real lodge record rather than free text. -->
                    {#if day.lodge}
                      {@const stay = stayImages(day)}
                      {#if stay.length && day.lodge}
                        <LodgeGalleryStrip lodge={day.lodge} images={stay} />
                      {/if}
                    {/if}
                </div>
              </details>
            {/each}
          </div>

          {#if tourFlights.length}
            <div class="mt-8 border-t border-ink/10 pt-6">
              <h3 class="type-card text-heading">{$t('tour_page.flights_in_itinerary')}</h3>
              <ul class="mt-3 grid gap-2">
                {#each tourFlights as f (f.id)}
                  <li class="text-[15px] leading-[1.6] text-ink/70">
                    <a class="font-semibold text-forest transition hover:text-heading" href={$lh(routePath(f.slug))}>{$t('tour_page.flight_name', { name: f.name })}</a>{#if f.flight_time} · {f.flight_time}{/if}{#if frequencyLabel(f)} · {frequencyLabel(f)}{/if}
                  </li>
                {/each}
              </ul>
              <p class="mt-3 text-sm leading-[1.6] text-ink/60">{$t('tour_page.flights_included')} {$t('flights.promise')}</p>
            </div>
          {/if}
        </section>
      {/if}

      <!-- Gallery -->
      {#if galleryImages.length || hasFilms}
        <section id="gallery" class="scroll-mt-32">
          <span class="eyebrow inline-flex items-center gap-2.5 text-clay"><span class="h-px w-6 bg-clay"></span> {$t('tour_page.from_the_field')}</span>
          <h2 class="type-h2 mt-4 text-heading">{$t('tour_page.closer_look')}</h2>
          {#if hasFilms}
            <div class="mt-8"><PageVideos {videos} show="films" guides={guideStubs} /></div>
          {/if}
          {#if galleryImages.length}
          <div class="mt-8 grid gap-3 sm:grid-cols-2" use:staggeredCardReveal={{ selector: '.tour-gallery-card', y: 16, stagger: 0.05 }}>
            {#each galleryImages as image (image.id)}
              <figure class="tour-gallery-card group overflow-hidden border border-ink/10 bg-surface">
                <div class="aspect-[4/3] overflow-hidden bg-deep-green">
                  <ResponsiveImage imgClass="h-full w-full object-cover transition duration-[800ms] group-hover:scale-105" src={image.image_url} fallbackSrc={thumbUrl(image, 'image_url')} width={800} alt={image.alt_text ?? tour.title} sizes="(min-width:1024px) 40vw, (min-width:640px) 50vw, 100vw" />
                </div>
                {#if image.caption}
                  <figcaption class="px-5 py-4 text-sm leading-[1.6] text-ink/64">{image.caption}</figcaption>
                {/if}
              </figure>
            {/each}
          </div>
          {/if}
        </section>
      {/if}

      <!-- Inclusions -->
      {#if inclusions.length || exclusions.length}
        <section id="included" class="scroll-mt-32">
          <span class="eyebrow inline-flex items-center gap-2.5 text-clay"><span class="h-px w-6 bg-clay"></span> {$t('tour_page.what_is_covered')}</span>
          <h2 class="type-h2 mt-4 text-heading">{$t('common.whats_included')}</h2>
          <InclusionsGrid included={inclusionTitles} excluded={exclusionTitles} />
        </section>
      {/if}

      <!-- Prices: one row per comfort level (tours without a price grid) -->
      {#if priceOptions.length && !gridColumns.length}
        <section id="pricing" class="scroll-mt-32">
          <span class="eyebrow inline-flex items-center gap-2.5 text-clay"><span class="h-px w-6 bg-clay"></span> {$t('tour_page.pricing')}</span>
          <h2 class="type-h2 mt-4 text-heading">{comfortRows.length > 1 ? $t('tour_page.prices_by_level') : $t('tour_page.tour_rates')}</h2>
          <p class="mt-4 max-w-[640px] text-base leading-[1.75] text-ink/70">
            {#if comfortRows.length > 1}
              {$t('tour_page.pricing_intro_levels')}
            {:else}
              {$t('tour_page.pricing_intro_rates')}
            {/if}
          </p>

          {#if comfortRows.length}
            <!-- One block per level: name and lodges, then the two prices side by side
                 so they line up down the list for comparison at every width. -->
            <div class="mt-8 border border-ink/10 bg-surface">
              {#each comfortRows as row, i (row.id)}
                <article class={`p-5 md:p-6 ${i ? 'border-t border-ink/[0.08]' : ''}`}>
                  <h3 class="text-[18px] font-semibold leading-snug text-heading">{row.title}</h3>
                  {#if row.lodges}
                    <p class="mt-1.5 flex max-w-[62ch] gap-2 text-sm leading-[1.6] text-ink/65">
                      <BedDouble size={15} class="mt-[3px] shrink-0 text-clay" aria-hidden="true" />
                      <span>{row.lodges}</span>
                    </p>
                  {/if}
                  <div class="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-t border-ink/[0.06] pt-4">
                    <dl class="grid grid-cols-2 gap-x-10 sm:gap-x-14">
                      <div>
                        <dt class="text-xs text-ink/60">{$t('tour_page.per_adult')}{row.perGroup ? ` ${$t('tour_page.group_suffix')}` : ''}</dt>
                        <dd class="mt-1.5 font-serif text-[26px] font-light leading-none text-heading [font-variant-numeric:tabular-nums]">
                          {#if row.adult}{formatUsd(row.adult, $currency)}{:else}<span class="font-sans text-sm text-ink/60">{$t('common.on_request')}</span>{/if}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-xs text-ink/60">{$t('tour_page.per_child')}{row.childNote ? `, ${row.childNote}` : ''}</dt>
                        <dd class="mt-1.5 font-serif text-[26px] font-light leading-none text-heading [font-variant-numeric:tabular-nums]">
                          {#if row.child}{formatUsd(row.child, $currency)}{:else}<span class="font-sans text-sm text-ink/60">{$t('common.on_request')}</span>{/if}
                        </dd>
                      </div>
                    </dl>
                    <button
                      class="inline-flex min-h-11 w-full items-center justify-center gap-1.5 border border-deep-green/25 px-4 text-[13px] font-semibold text-deep-green transition hover:border-deep-green hover:bg-deep-green hover:text-white sm:w-auto"
                      type="button"
                      on:click={() => openPlanner('pricing', { topic: `Comfort level: ${row.title}` })}
                    >
                      {$t('tour_page.plan_at', { title: row.title })} <ArrowRight size={14} />
                    </button>
                  </div>
                </article>
              {/each}
            </div>
          {/if}

          {#if extraOptions.length}
            <div class="mt-8">
              <h3 class="text-[15px] font-semibold text-heading">{$t('tour_page.supplements')}</h3>
              <ul class="mt-3 border-t border-ink/[0.08]">
                {#each extraOptions as option (option.id)}
                  <li class="flex items-start justify-between gap-4 border-b border-ink/[0.08] py-3.5">
                    <div class="min-w-0">
                      <p class="font-medium text-heading">{option.title}</p>
                      <p class="mt-0.5 text-sm leading-[1.6] text-ink/60">{priceTypeLabel(option.price_type)}{option.description ? ` · ${option.description}` : ''}</p>
                    </div>
                    <p class="shrink-0 font-serif text-[20px] font-light text-heading [font-variant-numeric:tabular-nums]">{option.price ? formatUsd(option.price, $currency) : $t('common.on_request')}</p>
                  </li>
                {/each}
              </ul>
            </div>
          {/if}

          <button class="mt-7 inline-flex h-12 items-center justify-center gap-2 bg-emnel-gold px-6 text-[12px] font-bold uppercase tracking-[0.14em] text-deep-green transition hover:bg-savanna" type="button" on:click={() => openPlanner('pricing')}>
            {$t('cta.get_exact_quote')} <ArrowRight size={15} />
          </button>
        </section>
      {/if}
    </main>

    <!-- sticky booking sidebar (desktop) -->
    <aside id="plan-this-trip" class="hidden self-stretch lg:block">
      <div use:stickBelowTabs class="sticky">
        {#if gridColumns.length}
          <section class="border border-ink/10 bg-white p-6 sm:p-8">
            <Compass size={28} class="text-clay" strokeWidth={1.3} />
            <h3 class="type-card mt-5 text-heading">{$t('cta.request_this_safari')}</h3>
            <p class="mt-4 text-base leading-[1.75] text-ink/65">{$t('tour_page.sidebar_lead')}</p>
            <p class="mt-5 flex items-center gap-2 text-xs text-ink/65"><Check size={14} /> {$t('tour_page.no_payment_ask')}</p>
            <button class="mt-6 flex min-h-12 w-full items-center justify-center gap-3 bg-deep-green px-4 py-3 text-sm font-semibold text-white hover:bg-forest" type="button" on:click={() => openPlanner('sidebar')}>
              {$t('cta.plan_this_trip')} <ArrowRight size={16} />
            </button>
          </section>
        {:else}
          <BookingForm {tour} />
        {/if}
        {#if waHref}
          <a class="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 border border-forest/25 bg-surface text-[12px] font-bold uppercase tracking-[0.12em] text-forest transition hover:border-emnel-gold hover:text-emnel-gold" href={waHref} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={15} /> {$t('tour_page.prefer_to_talk')} WhatsApp
          </a>
        {/if}
      </div>
    </aside>
  </div>

  <!-- ── Price grid: full width, so four comfort levels fit beside the sizes ── -->
  {#if gridColumns.length}
    <section id="pricing" class="scroll-mt-32 border-t border-ink/[0.07] bg-canvas py-14 md:py-20">
      <div class="container-shell">
        <span class="eyebrow inline-flex items-center gap-2.5 text-clay"><span class="h-px w-6 bg-clay"></span> {$t('tour_page.pricing')}</span>
        <TourPriceGrid
          columns={gridColumns}
          note={tour.price_note ?? ''}
          {waHref}
          on:cell={onPriceCell}
          on:plan={() => openPlanner('grid')}
          on:whatsapp={() => trackEvent('whatsapp_click', { tour_id: tour?.id, cta_location: 'price_grid' })}
        />
        {#if extraOptions.length}
          <div class="mt-10 max-w-[760px]">
            <h3 class="text-[15px] font-semibold text-heading">{$t('tour_page.supplements')}</h3>
            <ul class="mt-3 border-t border-ink/[0.08]">
              {#each extraOptions as option (option.id)}
                <li class="flex items-start justify-between gap-4 border-b border-ink/[0.08] py-3.5">
                  <div class="min-w-0">
                    <p class="font-medium text-heading">{option.title}</p>
                    <p class="mt-0.5 text-sm leading-[1.6] text-ink/60">{priceTypeLabel(option.price_type)}{option.description ? ` · ${option.description}` : ''}</p>
                  </div>
                  <p class="shrink-0 font-serif text-[20px] font-light text-heading [font-variant-numeric:tabular-nums]">{option.price ? formatUsd(option.price, $currency) : $t('common.on_request')}</p>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    </section>
  {/if}

  <!-- ── Where you stay: the properties linked to this route's nights ──────── -->
  {#if stayLodges.length}
    <section id="stays" class="scroll-mt-32 border-t border-ink/[0.07] bg-canvas py-14 md:py-20">
      <div class="container-shell">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow={$t('tour_page.where_you_stay')} title={stayLodges.length === 1 ? $t('tour_page.property_on_route') : $t('tour_page.properties_on_route')} description={$t('tour_page.stays_description')} />
          <a class="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-forest transition hover:text-emnel-gold" href={$lh('/accommodation')}>
            {$t('nav.all_accommodation')} <ArrowRight size={14} />
          </a>
        </div>
        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {#each stayLodges as lodge (lodge.id)}
            <LodgeCard lodge={lodge as unknown as import('$lib/types').Lodge} />
          {/each}
        </div>
      </div>
    </section>
  {/if}

  <!-- ── Guest reviews + the trip specialist (CMS › Testimonials / Specialists) ── -->
  {#if hasGuestWords || specialist}
    <section id="reviews" class="scroll-mt-32 border-t border-ink/[0.07] bg-canvas py-14 md:py-20">
      <div class="container-shell">
        <SectionHeader
          eyebrow={hasGuestWords ? $t('tour_page.guest_reviews') : $t('tour_page.your_specialist')}
          title={hasGuestWords ? $t('tour_page.guests_said') : $t('tour_page.person_who_plans')}
          description={hasGuestWords ? $t('tour_page.from_guests') : ''}
        />
        {#if videos.testimonials.length}
          <div class="mt-10"><PageVideos {videos} show="testimonials" guides={guideStubs} /></div>
        {/if}
        {#if reviews.length || specialist}
          <div class="mt-10 grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
            {#each reviews as testimonial (testimonial.id)}<TestimonialCard {testimonial} />{/each}
            {#if specialist}<SpecialistCard {specialist} />{/if}
          </div>
        {/if}
      </div>
    </section>
  {/if}

  <!-- ── Your likely guides (published guides, while the guides pages are live) ── -->
  {#if tourGuides.length}
    <section class="border-t border-ink/[0.07] bg-canvas py-14 md:py-20">
      <div class="container-shell">
        <LikelyGuides guides={tourGuides} title={$gt('guides.likely_guides')} headingId="tour-likely-guides" />
      </div>
    </section>
  {/if}

  <!-- ── Related tours ────────────────────────────────────────────────────── -->
  {#if relatedTours.length}
    <section id="related" class="scroll-mt-32 border-t border-ink/[0.07] bg-savanna/30 py-14 md:py-20">
      <div class="container-shell">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow={$t('tour_page.you_might_like')} title={$t('tour_page.more_itineraries')} description={$t('tour_page.more_itineraries_desc')} />
          <a class="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-forest transition hover:text-emnel-gold" href={$lh('/tours')}>
            {$t('tour_page.browse_all_tours')} <ArrowRight size={14} />
          </a>
        </div>
        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ selector: '.related-tour-card', y: 16, stagger: 0.06 }}>
          {#each relatedTours as item (item.id)}
            <div class="related-tour-card">
              <TourCardRich tour={item} />
            </div>
          {/each}
        </div>
      </div>
    </section>
  {/if}

  <!-- ── From the journal ─────────────────────────────────────────────────── -->
  {#if planningCards.length}
    <section id="planning" class="scroll-mt-32 py-14 md:py-20">
      <div class="container-shell">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow={$t('tour_page.stories_guides')} title={$t('tour_page.from_the_journal')} description={$t('tour_page.journal_desc')} />
          <a class="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-forest transition hover:text-emnel-gold" href={$lh('/blog')}>
            {$t('tour_page.read_blog')} <ArrowRight size={14} />
          </a>
        </div>
        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ selector: '.planning-card', y: 16, stagger: 0.05 }}>
          {#each planningCards.slice(0, 3) as post (post.id)}
            <div class="planning-card">
              <BlogCard {post} />
            </div>
          {/each}
        </div>
      </div>
    </section>
  {/if}

  <!-- ── FAQ timeline ─────────────────────────────────────────────────────── -->
  {#if faqs.length}
    <section id="faqs" class="scroll-mt-32 border-t border-ink/10 bg-savanna/25 py-14 md:py-20">
      <div class="container-shell">
        <div class="mx-auto max-w-4xl">
          <span class="eyebrow inline-flex items-center gap-2.5 text-clay"><span class="h-px w-6 bg-clay"></span> {$t('common.good_to_know')}</span>
          <h2 class="type-h2 mt-4 text-heading">{$t('tour_page.faq_title')}</h2>

          <ol class="relative mt-10">
            {#each faqs as faq, i (faq.id)}
              {@const state = faqStates[faq.id] ?? (i === 0 ? 'active' : 'upcoming')}
              <li data-faq-item data-faq-id={faq.id} class="relative pb-9 pl-16 last:pb-0 md:pl-20">
                <span
                  class={`absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-full border font-serif text-[15px] transition-colors duration-300 ${state === 'upcoming' ? 'border-ink/15 bg-surface text-ink/45' : 'border-clay bg-clay text-white'}`}
                >{String(i + 1).padStart(2, '0')}</span>
                {#if i < faqs.length - 1}
                  <span class={`absolute left-[19px] top-11 bottom-1 w-px transition-colors duration-300 ${state === 'complete' ? 'bg-clay' : 'bg-ink/12'}`}></span>
                {/if}
                <h3 class="type-card text-heading [overflow-wrap:anywhere]">{faq.question}</h3>
                <RichText value={faq.answer} className="mt-2.5 text-base leading-[1.75] text-ink/70 [overflow-wrap:anywhere]" />
              </li>
            {/each}
          </ol>
        </div>
      </div>
    </section>
  {/if}

  <!-- ── Enquiry / email capture ──────────────────────────────────────────── -->
  <section class="border-t border-ink/[0.07] bg-canvas py-14 md:py-20">
    <div class="container-shell grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
      <div>
        <span class="eyebrow inline-flex items-center gap-2.5 text-clay"><span class="h-px w-6 bg-clay"></span> {$t('tour_page.ask_for_route')}</span>
        <h2 class="type-h2 mt-4 text-heading">
          {$t('tour_page.tell_us')}
        </h2>
        <p class="mt-5 max-w-[540px] text-base leading-[1.75] text-ink/68">
          {#if waHref}{$t('tour_page.enquiry_lead_wa')}{:else}{$t('tour_page.enquiry_lead')}{/if}
        </p>
        <div class="mt-8 flex flex-col gap-3 sm:flex-row">
          <button class="inline-flex h-[52px] items-center justify-center gap-3 bg-emnel-gold px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-deep-green transition hover:bg-savanna" type="button" on:click={() => openPlanner('enquiry')}>
            {$t('cta.start_conversation')} <ArrowRight size={16} />
          </button>
          {#if waHref}
            <a class="inline-flex h-[52px] items-center justify-center gap-3 border border-ink/20 px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-heading transition hover:border-emnel-gold hover:text-emnel-gold" href={waHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={16} /> {$t('tour_page.whatsapp_us')}
            </a>
          {/if}
        </div>
      </div>
      <div class="border border-ink/10 bg-surface p-6 shadow-soft md:p-8">
        <EmailItineraryCapture tourTitle={tour.title} />
      </div>
    </div>
  </section>

  <!-- ── Fixed mobile CTA bar ─────────────────────────────────────────────── -->
  <div class="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-surface px-4 py-3 shadow-[0_-6px_20px_rgba(28,26,22,0.1)] lg:hidden" style="padding-bottom: calc(0.75rem + env(safe-area-inset-bottom));">
    <div class="flex items-center gap-3">
      <div class="min-w-0 flex-1">
        <p class="truncate text-[13px] font-bold text-heading">{priceText === $t('common.on_request') ? $t('tour_page.price_on_request') : $t('tour_page.from_price', { price: priceText })}</p>
        <p class="truncate text-[11.5px] text-ink/55">{durationText} · {destinationName}</p>
      </div>
      <button class="inline-flex h-11 shrink-0 items-center gap-2 bg-emnel-gold px-5 text-[12px] font-bold uppercase tracking-[0.12em] text-deep-green transition hover:bg-savanna" type="button" on:click={() => openPlanner('mobile-bar')}>
        {$t('cta.plan_this_trip')} <ArrowRight size={14} />
      </button>
    </div>
  </div>
  <div class="h-20 lg:hidden"></div>
{/if}

{#if tour && gridColumns.length}
  <TourRequestModal bind:this={requestModal} {tour} columns={gridColumns} {waDigits} />
{/if}

{#if touristTripLd}<JsonLd data={touristTripLd} />{/if}
{#if videosLd}<JsonLd data={videosLd} />{/if}
{#if breadcrumbLd}<JsonLd data={breadcrumbLd} />{/if}
<!-- Only this tour's own questions are marked up here; its category's and the
     general ones are shown in full but marked up on the page that owns them. -->
{#if faqPairs(ownedFaqs(faqs, { type: 'tours', id: seoTour?.id })).length}<JsonLd data={faqLd(faqPairs(ownedFaqs(faqs, { type: 'tours', id: seoTour?.id })))} />{/if}

<style>
  /* Day accordion: hide the native marker; reveal the body with a soft slide. */
  .tour-day-summary::-webkit-details-marker {
    display: none;
  }
  details.tour-day > .tour-day-body {
    animation: tourDayReveal 260ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  @keyframes tourDayReveal {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    details.tour-day > .tour-day-body {
      animation: none;
    }
  }
</style>
