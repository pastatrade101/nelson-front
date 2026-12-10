<script lang="ts">
  /**
   * A destination page (Nelson's redesign, Nov 2026): the facts people ask
   * first, then short sections — in short, why, month by month, the areas,
   * the safaris, "your way", where to stay, cost, practicalities and one list
   * of questions — beside an enquiry form that stays in view. The full guide
   * follows for those who want to read on; whatever the sections above have
   * already shown is left out of it, so nothing is said twice.
   *
   * Everything is read from the destination's own records: its guide, its
   * page fields (CMS), its tours, stays and questions. A section with nothing
   * to show is left out, never filled in.
   *
   * One template for every type (Nelson's "Destination Hubs & Mapping"
   * brief): a hub adds its regions with their places and "Pair it with"; a
   * region its places; a Kilimanjaro route its facts and altitude profile.
   * Region and route pages render this from /destinations/{hub}/{slug}.
   */
  import { ArrowRight } from '@lucide/svelte';
  import { browser } from '$app/environment';
  import { page } from '$app/stores';
  import { SITE_URL } from '$lib/config/env';
  import { destinationStructuredData } from '$lib/destination-seo';
  import { trackEvent } from '$lib/analytics';
  import { api } from '$lib/api/client';
  import { currency, formatUsdWhole } from '$lib/currency';
  import { imgUrl, thumbUrl } from '$lib/img';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import FAQAccordion from '$lib/components/public/FAQAccordion.svelte';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import RichText from '$lib/components/public/RichText.svelte';
  import WhatsAppCta from '$lib/components/public/WhatsAppCta.svelte';
  import DestinationGuide from '$lib/components/public/guide/DestinationGuide.svelte';
  import CostEstimator from '$lib/components/public/destination/CostEstimator.svelte';
  import DestEnquiry from '$lib/components/public/destination/DestEnquiry.svelte';
  import DestHero from '$lib/components/public/destination/DestHero.svelte';
  import DestSectionNav from '$lib/components/public/destination/DestSectionNav.svelte';
  import DestWays from '$lib/components/public/destination/DestWays.svelte';
  import MonthPicker from '$lib/components/public/destination/MonthPicker.svelte';
  import PlaceCards from '$lib/components/public/destination/PlaceCards.svelte';
  import StaysByTier from '$lib/components/public/destination/StaysByTier.svelte';
  import { splitTourTitle } from '$lib/components/public/destination/tourTitle';
  import { breadcrumbLd, faqLd, faqPairs, plainText } from '$lib/seo';
  import { ownedFaqs } from '$lib/faqEntities';
  import { costTable, findQuickFacts, gettingThere, keyFacts, monthByMonth, nightsAdvice, parkAreas, questionsNotInGuide } from '$lib/guideLayout';
  import { TIER_LABELS, tourTierKeys } from '$lib/tiers';
  import { breadcrumbTrail, buildHubs, destinationPath, hubLabel, hubPairs, isHubKey, type Crumb, type TreeNode } from '$lib/destinationHubs';
  import type { Destination, DestinationPage, FAQ, GuideBlock, Lodge, Tour, TripPoint } from '$lib/types';
  import { FLIGHTS_PATH, airstripLabel, fareShort, frequencyLabel, routePath, type FlightAccessAirstrip } from '$lib/flights';
  import { t, lh, fmt, quoted } from '$lib/i18n/ui';
  import PageVideos from '$lib/components/public/PageVideos.svelte';
  import LikelyGuides from '$lib/components/public/LikelyGuides.svelte';
  import { NO_VIDEOS, allVideos, hasVideos, videoGraph, type PageVideos as Videos } from '$lib/pageVideos';
  import { ldSite } from '$lib/guidesLd';
  import { gt, type Guide, type GuideStub } from '$lib/guides';
  import type { PageData } from './$types';

  export let data: PageData;

  const PLAN = '#plan';
  const SECTION = 'scroll-mt-[calc(var(--nav-h)+72px)] mt-14 border-t border-ink/10 pt-12 md:mt-16 md:pt-14';
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  // "Ngorongoro Conservation Area" → "Ngorongoro".
  const shortPlace = (place = '') =>
    place.replace(/\s+(national park|conservation area|game reserve|marine park|crater|archipelago)$/i, '').trim() || place;

  $: origin = (SITE_URL || $page.url.origin).replace(/\/$/, '');
  $: slug = destination?.slug ?? '';

  // Null when the API failed or the slug does not exist: the page shows an
  // honest error state, never made-up content.
  $: destination = (data.destination as Destination | null) ?? null;
  $: guide = (destination?.guide ?? []) as GuideBlock[];
  $: fields = (destination?.page ?? {}) as DestinationPage;
  $: name = destination?.name ?? '';
  // "the Serengeti" in sentences, "Serengeti" before a noun ("a Serengeti
  // safari"). Without a short name: the full name, and the name without
  // "National Park" before a noun.
  $: noun = fields.short_name?.trim() || name;
  $: adj = fields.short_name?.trim() ? noun.replace(/^the\s+/i, '') : shortPlace(name);
  $: money = (n: number) => formatUsdWhole(n, $currency);

  // ── Place in the hierarchy ───────────────────────────────────────────────
  $: tree = (data.tree ?? []) as TreeNode[];
  $: kind = destination?.kind ?? null;
  $: ownPath = destination ? destinationPath(destination) : '';
  $: tagged = Boolean(destination && isHubKey(destination.hub));
  // Destinations › Tanzania › Northern Circuit › Serengeti National Park.
  $: crumbs = destination && tagged ? breadcrumbTrail(destination, tree) : ([] as Crumb[]);
  $: hubs = buildHubs(tree);
  $: hubGroup = tagged ? hubs.find((h) => h.key === destination?.hub) : undefined;
  // The page's own trust line, else its hub's, else the site-wide one.
  $: trustLine = fields.trust_line?.trim() || hubGroup?.record?.trust_line?.trim() || '';
  $: placeLine = !destination
    ? ''
    : kind === 'hub' || kind === 'region'
      ? (destination.country ?? '')
      : kind === 'route'
        ? [hubLabel(destination.hub), destination.country].filter(Boolean).join(' · ')
        : '';
  // A hub: its regions, each with its places, and records cross-listed here.
  $: hubRegions = kind === 'hub' && hubGroup ? hubGroup.regions : [];
  $: alsoHere = kind === 'hub' && hubGroup ? hubGroup.alsoHere : [];
  // A region: its places.
  $: regionPlaces = kind === 'region' && hubGroup ? (hubGroup.regions.find((r) => r.label === destination?.region)?.items ?? []) : [];
  // A hub pairs with other hubs (Tanzania with Kilimanjaro and Zanzibar).
  $: pairedHubs = kind === 'hub' && hubGroup ? hubPairs(hubGroup.key, fields.pair_hubs, hubs) : [];
  // A Kilimanjaro route.
  $: route = kind === 'route' ? (fields.route ?? null) : null;
  $: routeFacts = route
    ? [
        { label: $t('destination_page.route_days'), value: route.days?.trim() ?? '' },
        { label: $t('destination_page.route_difficulty'), value: route.difficulty?.trim() ?? '' },
        { label: $t('destination_page.route_success_rate'), value: route.success_rate?.trim() ?? '' },
        { label: $t('destination_page.route_best_months'), value: route.best_months?.trim() ?? '' }
      ].filter((fact) => fact.value)
    : [];
  $: profile = (route?.profile ?? []).filter((stop) => stop?.label?.trim() && Number(stop.altitude_m) > 0);
  $: profileTop = Math.max(1, ...profile.map((stop) => Number(stop.altitude_m)));
  const metres = (n: number) => `${$fmt.number(Math.round(n))} m`;

  // ── Read from the guide ──────────────────────────────────────────────────
  $: quickFacts = findQuickFacts(guide);
  $: facts = keyFacts(quickFacts?.items ?? []);
  $: months = monthByMonth(guide);
  $: areas = parkAreas(guide);
  $: nights = nightsAdvice(guide, facts.howLong);
  $: arrival = gettingThere(guide);
  $: cost = costTable(guide);
  $: costRows = (cost?.rows ?? []).filter((row) => row.amount != null);
  $: cheapest = costRows.filter((row) => row.perDay != null).sort((a, b) => (a.perDay ?? 0) - (b.perDay ?? 0))[0];

  // ── Records ──────────────────────────────────────────────────────────────
  $: guideTours = (data.guideTours ?? []) as Tour[];
  $: relatedTours = (data.tours ?? []) as Tour[];
  $: popularTours = (data.popularTours ?? []) as Tour[];
  // The guide's own picks first, then the other tours through here.
  $: safariTours = [...guideTours, ...relatedTours].filter((t, i, all) => all.findIndex((x) => x.id === t.id) === i);
  // Popular safaris stand in only where a safari fits: never on a climb.
  $: climbing = kind === 'route' || destination?.hub === 'kilimanjaro';
  $: trip = climbing ? 'climb' : 'safari';
  $: tripWord = $t(climbing ? 'destination_page.trip_climb' : 'destination_page.trip_safari');
  $: shownTours = (safariTours.length ? safariTours : climbing ? [] : popularTours).slice(0, 4);
  $: toursHeading = !safariTours.length
    ? $t('destination_page.popular_safaris')
    : kind === 'route'
      ? $t('destination_page.climbs_on', { name })
      : kind === 'hub' && hubGroup
        ? $t('destination_page.featured_itineraries', { label: hubGroup.label })
        : $t('destination_page.journeys_through', { noun });
  $: lodges = (data.lodges ?? []) as Lodge[];
  // "Pairs well with": other hubs on a hub page; on a region page, not the
  // places it already lists.
  $: placePairs = ((data.pairs ?? []) as Destination[]).filter((d) => !regionPlaces.some((p) => p.id === d.id));
  $: pairs = (
    kind === 'hub'
      ? pairedHubs.map((h) => h.record).filter(Boolean)
      : placePairs.length
        ? placePairs
        : ((data.otherDestinations ?? []) as Destination[]).slice(0, 4)
  ) as (Destination | TreeNode)[];
  $: pairsLabel = kind === 'hub' ? $t('destination_page.pair_it_with') : placePairs.length ? $t('destination_page.pairs_well_with') : $t('destination_page.more_destinations');
  $: pairNames = kind === 'hub' ? pairedHubs.map((h) => h.label) : placePairs.slice(0, 3).map((d) => shortPlace(d.name));
  $: faqs = (data.faqs ?? []) as FAQ[];
  // Videos linked to this destination (a Kilimanjaro series shows under its
  // name), and "Your likely guides" while the guides pages are live.
  $: videos = ((data.videos ?? NO_VIDEOS) as Videos);
  $: guideStubs = ((data.guideStubs ?? []) as GuideStub[]);
  $: placeGuides = ((data.likelyGuides ?? []) as Guide[]);
  $: ldOrigin = ldSite((data.publicSettings ?? {}) as Record<string, unknown>, $page.url.origin);
  $: videosLd = destination ? videoGraph(allVideos(videos), `${ldOrigin}${destinationPath(destination)}`, ldOrigin, guideStubs) : null;


  // The strip under the hero: only the facts this destination has. A route
  // shows its own: days, difficulty, success rate and best months.
  $: heroFacts = routeFacts.length ? routeFacts : [
    { label: $t('destination_page.best_time'), value: facts.bestTime },
    { label: $t('destination_page.how_long'), value: facts.howLong },
    { label: kind === 'hub' ? $t('destination_page.pair_it_with') : $t('destination_page.pairs_well_with'), value: pairNames.join(', ') },
    {
      label: $t('destination_page.private_safaris_from'),
      value: cheapest?.perDay != null
        ? $t('destination_page.per_person_per_day', { price: money(cheapest.perDay) })
        : destination?.score_budget_from ? $t('destination_page.per_person', { price: money(destination.score_budget_from) }) : ''
    }
  ].filter((fact) => fact.value);

  // "In short": the page's own summary, with the guide's quick facts not
  // already in the strip above.
  $: shortFacts = (quickFacts?.items ?? []).filter((it) => it?.label && it?.value && it.value !== facts.bestTime && it.value !== facts.howLong);
  const reviewedOn = (d?: string | null) => {
    if (!d) return '';
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? '' : $fmt.date(dt, { month: 'long', year: 'numeric' });
  };
  $: reviewed = reviewedOn(destination?.guide_reviewed_at);
  $: byline = reviewed ? (fields.reviewed_by?.trim() ? $t('destination_page.reviewed_by', { date: reviewed, by: fields.reviewed_by.trim() }) : $t('destination_page.reviewed', { date: reviewed })) : '';
  $: highlights = (fields.highlights ?? []).filter((h) => h?.title?.trim());
  $: ways = (fields.ways ?? []).filter((w) => w?.title?.trim() || w?.body?.trim());
  $: quote = fields.guide_quote?.quote?.trim() ? fields.guide_quote : null;

  // ── Questions: one list per page ─────────────────────────────────────────
  // The guide's own questions, then the library's questions the guide doesn't
  // already ask. With no guide FAQ, the library's (general ones included).
  $: guideQuestions = guide
    .flatMap((b) => (b?.type === 'faq' ? ((b as { items?: { q?: string; a?: string }[] }).items ?? []) : []))
    .filter((it) => it?.q?.trim() && it?.a?.trim()) as { q: string; a: string }[];
  $: owned = destination ? ownedFaqs(faqs, { type: 'destinations', id: destination.id }) : [];
  $: libraryQuestions = guideQuestions.length ? questionsNotInGuide(owned, guide, name) : faqs;
  $: questions = [
    ...guideQuestions.map((it, i) => ({ id: `guide-${i}`, question: it.q, answer: it.a }) as FAQ),
    ...libraryQuestions
  ];
  // Marked up here: the guide's and this destination's own. General ones are
  // marked up on the page that owns them.
  $: questionLd = [
    ...guideQuestions.map((it) => ({ q: plainText(it.q), a: plainText(it.a) })),
    ...faqPairs(guideQuestions.length ? libraryQuestions : owned)
  ].filter((p) => p.q && p.a);

  $: safety = destination
    ? ([
        [$t('destination_page.safety_q_safe', { noun }), [destination.safety_overview, destination.security_advice].filter(Boolean).join('\n\n')],
        [$t('destination_page.safety_q_vaccinations'), destination.health_vaccinations],
        [$t('destination_page.safety_q_insurance'), destination.travel_insurance_note],
        [$t('destination_page.safety_q_emergency'), destination.emergency_contacts]
      ]
        .filter(([, answer]) => answer?.trim())
        .map(([question, answer], i) => ({ id: `safety-${i}`, question, answer }) as FAQ))
    : [];

  // The blocks the sections above show, left out of the full guide below.
  // Its tours and stays are in the Safaris and Where to stay sections.
  $: shown = [
    ...(months?.source ?? []),
    ...(areas?.source ?? []),
    ...(nights?.source ?? []),
    ...(arrival?.source ?? []),
    ...(cost?.source ?? []),
    ...guide.filter((b) => b?.type === 'faq' || b?.type === 'tours' || b?.type === 'lodges' || b?.type === 'flights')
  ];

  // Flight access (Getting there): airstrips serving this destination that
  // have scheduled flights in, each linked to its route pages.
  $: flightAccess = ((data.flightAccess ?? []) as FlightAccessAirstrip[]).filter((a) => a.inbound?.length);
  $: flightBlock = (data.flightBlock ?? null) as { title: string; intro: string } | null;

  // Start and end points, for "getting there" when the guide has no table of its own.
  let tripPoints: TripPoint[] = [];
  let pointsFor = '';
  $: if (browser && destination?.id && !arrival && destination.id !== pointsFor) {
    pointsFor = destination.id;
    api.tripPoints
      .list({ destination_id: destination.id, limit: 4 })
      .then((res) => (tripPoints = res.data.items ?? []))
      .catch(() => (tripPoints = []));
  }
  const roleLabel = (role: TripPoint['role']) =>
    role === 'start' ? $t('destination_page.trips_start_here') : role === 'end' ? $t('destination_page.trips_end_here') : $t('destination_page.start_end_point');

  $: hasPracticalities = Boolean(nights || arrival || tripPoints.length || flightAccess.length || safety.length);
  $: isPark = /national park|game reserve|conservation area/i.test(name);

  $: navLinks = [
    { label: $t('common.overview'), href: '#overview' },
    hubRegions.length ? { label: $t('destination_page.where_to_go'), href: '#regions' } : null,
    regionPlaces.length ? { label: $t('destination_page.places'), href: '#places' } : null,
    route && (route.suits?.trim() || profile.length) ? { label: $t('destination_page.the_route'), href: '#route' } : null,
    months ? { label: $t('destination_page.when_to_go'), href: '#when-to-go' } : null,
    shownTours.length ? { label: climbing ? $t('destination_page.climbs') : $t('destination_page.safaris'), href: '#safaris' } : null,
    ways.length ? { label: $t('destination_page.your_way'), href: '#your-way' } : null,
    lodges.length ? { label: $t('destination_page.where_to_stay'), href: '#stays' } : null,
    costRows.length ? { label: $t('destination_page.cost'), href: '#cost' } : null,
    questions.length ? { label: $t('destination_page.questions'), href: '#questions' } : null
  ].filter(Boolean) as { label: string; href: string }[];

  const tierOf = (tour: Tour) => {
    const tier = tourTierKeys(tour)[0];
    return tier ? TIER_LABELS[tier] : '';
  };

  // An ItemList of the tours and stays this page links to, so search engines
  // read the destination as a hub for them.
  $: itemListLd =
    destination && (safariTours.length || lodges.length)
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `Safaris and stays in ${destination.name}`,
          itemListElement: [
            ...safariTours.map((t) => ({ name: t.title, url: `${origin}/tours/${t.slug}` })),
            ...lodges.slice(0, 12).map((l) => ({ name: l.name, url: `${origin}/accommodation/${l.slug}` }))
          ].map((item, i) => ({ '@type': 'ListItem', position: i + 1, ...item }))
        }
      : null;

  // Hubs and regions: the places they hold, in the order the page shows them.
  $: placeList = kind === 'hub' ? [...hubRegions.flatMap((r) => [...(r.record ? [r.record] : []), ...r.items]), ...alsoHere] : regionPlaces;
  $: placesLd =
    destination && placeList.length
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `Places in ${destination.name}`,
          itemListElement: placeList.map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: d.name, url: `${origin}${destinationPath(d)}` }))
        }
      : null;
  // Breadcrumbs as structured data: the levels that have a page.
  $: ldCrumbs = destination
    ? crumbs.length
      ? [{ name: 'Home', path: '/' }, ...crumbs.filter((c): c is { name: string; path: string } => Boolean(c.path))]
      : [{ name: 'Home', path: '/' }, { name: 'Destinations', path: '/destinations' }, { name: destination.name, path: ownPath }]
    : [];
  // The nearest level above with a page (else the one above, by name).
  $: ancestors = crumbs.slice(1, -1);
  $: containedIn = [...ancestors].reverse().find((c) => c.path) ?? ancestors[ancestors.length - 1] ?? null;

  let trackedSlug = '';
  $: if (browser && destination && slug && slug !== trackedSlug) {
    trackedSlug = slug;
    trackEvent('destination_page_view', { destination: destination.name });
  }
</script>

{#if !destination}
  <section class="container-shell py-20">
    <ErrorState message={$t('destination_page.load_failed')} />
  </section>
{:else}
  <JsonLd data={breadcrumbLd(origin, ldCrumbs)} />
  <JsonLd data={destinationStructuredData(destination, origin, { path: ownPath, containedIn })} />
  {#if placesLd}<JsonLd data={placesLd} />{/if}
  {#if itemListLd}<JsonLd data={itemListLd} />{/if}
  {#if questionLd.length}<JsonLd data={faqLd(questionLd)} />{/if}
  {#if videosLd}<JsonLd data={videosLd} />{/if}

  <DestHero {destination} adjName={adj} facts={heroFacts} planHref={PLAN} {crumbs} {trustLine} {placeLine} {trip} />
  <DestSectionNav links={navLinks} planHref={PLAN} {trip} label={$t('destination_page.on_this_page_name', { name: destination.name })} />

  <div class="bg-canvas">
    <div class="container-shell grid gap-14 py-12 md:py-16 lg:grid-cols-12 lg:gap-12">
      <div class="min-w-0 lg:col-span-8">
        <!-- In short, and why go -->
        <section id="overview" class="scroll-mt-[calc(var(--nav-h)+72px)]">
          {#if fields.in_short?.trim() || shortFacts.length}
            <div class="border border-ink/10 bg-white p-6 sm:p-8">
              <p class="dest-label">{$t('destination_page.in_short', { noun })}</p>
              {#if fields.in_short?.trim()}
                <p class="mt-3 text-[17px] leading-[1.7] text-heading">{fields.in_short}</p>
              {/if}
              {#if shortFacts.length}
                <dl class={`grid gap-x-8 sm:grid-cols-2 ${fields.in_short?.trim() ? 'mt-6' : 'mt-4'}`}>
                  {#each shortFacts as item (item.label)}
                    <div class="border-t border-ink/10 py-3">
                      <dt class="text-[13px] text-ink/55">{item.label}</dt>
                      <dd class="mt-0.5 text-[15px] leading-[1.55] text-heading">{item.value}</dd>
                    </div>
                  {/each}
                </dl>
              {/if}
              {#if byline}<p class="mt-4 text-[13px] text-ink/55">{byline}</p>{/if}
            </div>
          {/if}

          {#if destination.description || highlights.length}
            <div class={fields.in_short?.trim() || shortFacts.length ? 'mt-14' : ''}>
              <p class="dest-label">{$t('common.overview')}</p>
              <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.why_noun', { noun })}</h2>
              {#if destination.description}
                <RichText value={destination.description} className="mt-5 max-w-[68ch] text-base leading-[1.8] text-ink/75" />
              {/if}
              {#if highlights.length}
                <ul class="mt-8 grid gap-4 sm:grid-cols-3">
                  {#each highlights as item, i (i)}
                    <li class="border border-ink/10 bg-white p-5">
                      <h3 class="font-serif text-[20px] font-normal leading-snug text-heading">{item.title}</h3>
                      {#if item.text}<p class="mt-2 text-[14px] leading-[1.65] text-ink/70">{item.text}</p>{/if}
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>
          {/if}
        </section>

        {#if hubRegions.length || alsoHere.length}
          <section id="regions" class={SECTION}>
            <p class="dest-label">{$t('destination_page.where_to_go')}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.explore_name', { name: hubGroup?.label ?? noun })}</h2>
            {#each hubRegions as region (region.slug)}
              <div id={region.slug} class="mt-9 scroll-mt-[calc(var(--nav-h)+72px)]">
                <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-ink/10 pt-5">
                  <h3 class="font-serif text-[24px] font-normal leading-tight text-heading">{region.label}</h3>
                  {#if region.record}
                    <a class="group inline-flex items-center gap-1 text-[14px] font-semibold text-forest transition hover:text-heading" href={$lh(destinationPath(region.record))}>
                      {$t('destination_page.about_name', { name: region.label })} <ArrowRight size={15} class="transition group-hover:translate-x-0.5" />
                    </a>
                  {/if}
                </div>
                {#if region.items.length}
                  <div class="mt-5"><PlaceCards items={region.items} headingLevel={4} /></div>
                {/if}
              </div>
            {/each}
            {#if alsoHere.length}
              <div class="mt-9 border-t border-ink/10 pt-5">
                <h3 class="font-serif text-[24px] font-normal leading-tight text-heading">{$t('destination_page.also_on_trip', { label: hubGroup?.label })}</h3>
                <div class="mt-5"><PlaceCards items={alsoHere} headingLevel={4} /></div>
              </div>
            {/if}
          </section>
        {/if}

        {#if regionPlaces.length}
          <section id="places" class={SECTION}>
            <p class="dest-label">{$t('destination_page.where_to_go')}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.places_in', { noun })}</h2>
            <div class="mt-7"><PlaceCards items={regionPlaces} /></div>
          </section>
        {/if}

        {#if route && (route.suits?.trim() || profile.length)}
          <section id="route" class={SECTION}>
            <p class="dest-label">{$t('destination_page.the_route')}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.route_day_by_day', { name })}</h2>
            {#if route.suits?.trim()}
              <h3 class="mt-8 text-[18px] font-semibold text-heading">{$t('destination_page.who_it_suits')}</h3>
              <p class="mt-2 max-w-[68ch] text-base leading-[1.75] text-ink/75">{route.suits}</p>
            {/if}
            {#if profile.length}
              <h3 class="mt-8 text-[18px] font-semibold text-heading">{$t('destination_page.altitude_profile')}</h3>
              <ol class="mt-4 grid gap-3">
                {#each profile as stop, i (i)}
                  <li class="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_4.5rem] items-center gap-3 text-[14px] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_5rem]">
                    <span class="truncate text-heading" title={stop.label}>{stop.label}</span>
                    <span class="block h-2 bg-linen" aria-hidden="true">
                      <span class="block h-full bg-forest" style={`width: ${Math.round((Number(stop.altitude_m) / profileTop) * 100)}%`}></span>
                    </span>
                    <span class="text-right tabular-nums text-ink/70">{metres(Number(stop.altitude_m))}</span>
                  </li>
                {/each}
              </ol>
            {/if}
          </section>
        {/if}

        {#if months}
          <section id="when-to-go" class={SECTION}>
            <p class="dest-label">{$t('destination_page.when_to_go')}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.month_by_month', { noun: cap(noun) })}</h2>
            <div class="mt-7">
              <MonthPicker months={months.months} tip={months.tip} adjName={adj} planHref={PLAN} />
            </div>
          </section>
        {/if}

        {#if areas}
          <section id="areas" class={SECTION}>
            <p class="dest-label">{isPark ? $t('destination_page.areas_of_park') : $t('destination_page.areas')}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.which_part', { noun })}</h2>
            <ul class="mt-7 grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
              {#each areas.items as area (area.name)}
                <li class="border-t border-ink/15 pb-6 pt-4">
                  <h3 class="text-[16px] font-semibold leading-snug text-heading">{area.name}</h3>
                  {#if area.text}<p class="mt-1.5 text-[14px] leading-[1.65] text-ink/70">{area.text}</p>{/if}
                </li>
              {/each}
            </ul>
          </section>
        {/if}

        {#if shownTours.length}
          <section id="safaris" class={SECTION}>
            <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <p class="dest-label">{climbing ? $t('destination_page.climbs') : $t('destination_page.safaris')}</p>
                <h2 class="type-h2 mt-2 text-heading">{toursHeading}</h2>
              </div>
              <a class="group inline-flex items-center gap-1 text-[14px] font-semibold text-forest transition hover:text-heading" href={$lh(safariTours.length ? `/tours?destination=${encodeURIComponent(destination.slug)}` : '/tours')}>
                {safariTours.length ? (climbing ? $t('destination_page.all_climbs') : $t('destination_page.all_adj_safaris', { adj })) : $t('destination_page.all_safaris')} <ArrowRight size={15} class="transition group-hover:translate-x-0.5" />
              </a>
            </div>
            <ul class="mt-7 grid gap-x-5 gap-y-9 sm:grid-cols-2">
              {#each shownTours as tour (tour.id)}
                {@const parts = splitTourTitle(tour.title)}
                {@const photo = thumbUrl(tour, 'main_image_url', 'image_url', 'banner_image_url')}
                {@const meta = [tierOf(tour), tour.duration_days ? $t('common.days', { count: tour.duration_days }) : ''].filter(Boolean).join(' · ')}
                <li>
                  <a class="group block" href={$lh(`/tours/${tour.slug}`)}>
                    <div class="aspect-[16/10] overflow-hidden bg-linen">
                      {#if photo}<img src={photo} alt={tour.title} loading="lazy" class="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />{/if}
                    </div>
                    {#if meta}<p class="dest-label mt-4">{meta}</p>{/if}
                    <h3 class="mt-1.5 font-serif text-[22px] font-normal leading-tight text-heading transition group-hover:text-forest">{parts.name}</h3>
                    {#if parts.route}<p class="mt-1 text-[14px] text-ink/60">{parts.route}</p>{/if}
                  </a>
                  <p class="mt-3 flex items-baseline justify-between gap-4 border-t border-ink/10 pt-3 text-[14px]">
                    {#if tour.price_from}<span class="text-ink/70">{$t('common.from')} <span class="font-semibold text-heading">{money(Number(tour.price_from))}</span> {$t('destination_page.pp')}</span>{:else}<span></span>{/if}
                    <a class="font-semibold text-forest transition hover:text-heading" href={$lh(`/tours/${tour.slug}`)}>{$t('destination_page.view_trip', { trip: tripWord })}</a>
                  </p>
                </li>
              {/each}
            </ul>
          </section>
        {/if}

        {#if ways.length}
          <section id="your-way" class={SECTION}>
            <p class="dest-label">{$t('destination_page.adj_your_way', { adj })}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.shaped_around_you', { adj, trip: tripWord })}</h2>
            <div class="mt-9">
              <DestWays {ways} planHref={PLAN} />
            </div>
          </section>
        {/if}

        {#if quote}
          <section class="mt-14 bg-deep-green text-white md:mt-16">
            <div class={quote.image_url ? 'grid sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]' : ''}>
              {#if quote.image_url}
                <div class="aspect-[4/3] overflow-hidden bg-white/5 sm:aspect-auto">
                  <img src={imgUrl(quote.image_url, 900)} alt={quote.name || ''} loading="lazy" class="h-full w-full object-cover" />
                </div>
              {/if}
              <figure class="p-7 sm:p-9">
                <p class="dest-label-dark">{$t('destination_page.planned_by')}</p>
                <blockquote class="mt-4 font-serif text-[24px] font-normal leading-[1.35] text-white sm:text-[28px]">{$quoted(quote.quote)}</blockquote>
                {#if quote.name}
                  <figcaption class="mt-4 text-[14px] text-white/75">{quote.name}{#if quote.role}, {quote.role}{/if}</figcaption>
                {/if}
                <a class="group mt-6 inline-flex items-center gap-1 text-[14px] font-semibold text-emnel-gold transition hover:text-white" href={$lh('/about')}>
                  {$t('destination_page.meet_team')} <ArrowRight size={15} class="transition group-hover:translate-x-0.5" />
                </a>
              </figure>
            </div>
          </section>
        {/if}

        {#if placeGuides.length}
          <div class={SECTION}>
            <LikelyGuides guides={placeGuides} title={$gt('guides.likely_guides')} headingId="destination-likely-guides" />
          </div>
        {/if}

        {#if hasVideos(videos)}
          <div id="videos" class={SECTION}>
            <PageVideos {videos} guides={guideStubs} headingLevel={2} />
          </div>
        {/if}

        {#if lodges.length}
          <section id="stays" class={SECTION}>
            <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <p class="dest-label">{$t('destination_page.where_to_stay')}</p>
                <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.camps_lodges_in', { noun })}</h2>
              </div>
              <a class="group inline-flex items-center gap-1 text-[14px] font-semibold text-forest transition hover:text-heading" href={$lh(`/accommodation?destination=${encodeURIComponent(destination.name)}`)}>
                {$t('destination_page.see_all_stays', { n: lodges.length })} <ArrowRight size={15} class="transition group-hover:translate-x-0.5" />
              </a>
            </div>
            <div class="mt-7">
              <StaysByTier {lodges} />
            </div>
          </section>
        {/if}

        {#if costRows.length}
          <section id="cost" class={SECTION}>
            <p class="dest-label">{$t('destination_page.cost')}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.what_private_costs', { adj, trip: tripWord })}</h2>
            <p class="mt-4 max-w-[64ch] text-base leading-[1.75] text-ink/70">
              {$t('destination_page.cost_intro')}
            </p>
            <div class="mt-7">
              <CostEstimator rows={costRows} tours={safariTours} adjName={adj} toursHref={$lh(`/tours?destination=${encodeURIComponent(destination.slug)}`)} planHref={PLAN} />
            </div>
          </section>
        {/if}

        {#if hasPracticalities}
          <section id="practicalities" class={SECTION}>
            <p class="dest-label">{$t('destination_page.practicalities')}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.planning_your', { adj, trip: tripWord })}</h2>

            {#if nights}
              <h3 class="mt-8 text-[18px] font-semibold text-heading">{$t('destination_page.how_many_nights')}</h3>
              <ul class={`mt-4 grid gap-x-6 sm:grid-cols-2 ${nights.options.length === 3 ? 'xl:grid-cols-3' : ''}`}>
                {#each nights.options as option (option.label)}
                  <li class="border-t border-ink/15 pb-5 pt-4">
                    <p class="font-serif text-[20px] leading-tight text-heading">{option.label}</p>
                    {#if option.recommended}<p class="dest-label mt-1.5">{$t('common.recommended')}</p>{/if}
                    <p class="mt-1.5 text-[14px] leading-[1.65] text-ink/70">{option.text}</p>
                  </li>
                {/each}
              </ul>
              {#if nights.note}<p class="mt-2 max-w-[68ch] text-[14px] leading-[1.65] text-ink/70"><span class="font-semibold text-heading">{$t('destination_page.our_advice')}</span> {nights.note}</p>{/if}
            {/if}

            {#if arrival}
              <h3 class="mt-10 text-[18px] font-semibold text-heading">{$t('destination_page.how_to_get', { noun })}</h3>
              <ul class="mt-4 grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
                {#each arrival.items as item (item.title)}
                  <li class="border-t border-ink/15 pb-5 pt-4">
                    <p class="text-[15px] font-semibold text-heading">{item.title}</p>
                    {#if item.route}<p class="mt-1.5 text-[14px] leading-[1.65] text-ink/70">{item.route}</p>{/if}
                    {#if item.bestFor}<p class="mt-1.5 text-[13px] leading-[1.6] text-ink/55">{$t('destination_page.best_for_value', { value: item.bestFor })}</p>{/if}
                  </li>
                {/each}
              </ul>
            {:else if tripPoints.length}
              <h3 class="mt-10 text-[18px] font-semibold text-heading">{$t('destination_page.trips_start_end', { noun })}</h3>
              <ul class="mt-4 grid gap-x-6 sm:grid-cols-2">
                {#each tripPoints as point (point.id)}
                  <li class="border-t border-ink/15 pb-5 pt-4">
                    <p class="text-[15px] font-semibold text-heading">{point.name}{#if point.airport_code}<span class="ml-2 text-[13px] text-ink/50">{point.airport_code}</span>{/if}</p>
                    <p class="dest-label mt-1">{roleLabel(point.role)}</p>
                    {#if point.transfer_info || point.description}<p class="mt-1.5 text-[14px] leading-[1.65] text-ink/70">{point.transfer_info || point.description}</p>{/if}
                  </li>
                {/each}
              </ul>
            {/if}

            {#if flightAccess.length}
              <h3 class="mt-10 text-[18px] font-semibold text-heading">{flightBlock?.title?.trim() || $t('destination_page.flying_to', { noun })}</h3>
              {#if flightBlock?.intro?.trim()}<p class="mt-2 max-w-[68ch] text-[14px] leading-[1.65] text-ink/70">{flightBlock.intro}</p>{/if}
              <ul class="mt-4 grid gap-x-6 sm:grid-cols-2">
                {#each flightAccess as strip (strip.id)}
                  <li class="border-t border-ink/15 pb-5 pt-4">
                    <p class="text-[15px] font-semibold text-heading">{airstripLabel(strip)}</p>
                    {#if strip.area_served || strip.drive_time}
                      <p class="mt-1 text-[13px] leading-[1.6] text-ink/55">{[strip.area_served, strip.drive_time ? $t('destination_page.drive_to_camps', { time: strip.drive_time }) : ''].filter(Boolean).join(' · ')}</p>
                    {/if}
                    <ul class="mt-2 grid gap-1">
                      {#each strip.inbound.slice(0, 4) as r (r.id)}
                        <li class="text-[14px] leading-[1.6] text-ink/70">
                          <a class="font-semibold text-forest transition hover:text-heading" href={$lh(routePath(r.slug))}>{$t('destination_page.flight_name', { name: r.name })}</a>{#if r.flight_time} · {r.flight_time}{/if}{#if frequencyLabel(r)} · {frequencyLabel(r)}{/if} · {fareShort(r.from_fare_usd)}
                        </li>
                      {/each}
                    </ul>
                  </li>
                {/each}
              </ul>
              {#if data.flightsLive}
                <a class="group mt-2 inline-flex items-center gap-1 text-[14px] font-semibold text-forest transition hover:text-heading" href={$lh(FLIGHTS_PATH)}>
                  {$t('destination_page.all_flights')} <ArrowRight size={15} class="transition group-hover:translate-x-0.5" />
                </a>
              {/if}
            {/if}

            {#if safety.length}
              <h3 class="mt-10 text-[18px] font-semibold text-heading">{$t('destination_page.health_safety')}</h3>
              <div class="mt-4">
                <FAQAccordion faqs={safety} headingLevel={4} />
              </div>
              <a class="group mt-4 inline-flex items-center gap-1 text-[14px] font-semibold text-forest transition hover:text-heading" href={$lh('/safety')}>
                {$t('destination_page.full_safety_guide')} <ArrowRight size={15} class="transition group-hover:translate-x-0.5" />
              </a>
            {/if}
          </section>
        {/if}

        {#if questions.length}
          <section id="questions" class={SECTION}>
            <p class="dest-label">{$t('destination_page.questions')}</p>
            <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.questions_answered', { adj })}</h2>
            <div class="mt-7">
              <FAQAccordion faqs={questions} />
            </div>
          </section>
        {/if}
      </div>

      <aside class="lg:col-span-4">
        <div class="lg:sticky lg:top-[calc(var(--nav-h)+76px)]">
          <DestEnquiry destinationName={destination.name} adjName={adj} {trip} />
        </div>
      </aside>
    </div>
  </div>

  <!-- The full guide, for those who want to read on. -->
  {#if guide.length}
    <DestinationGuide
      destinationName={destination.name}
      title={$t('destination_page.complete_guide', { adj })}
      blocks={guide}
      skip={shown}
      reviewedAt={destination.guide_reviewed_at ?? null}
      tours={(data.guideTours ?? []) as Tour[]}
      lodges={(data.guideLodges ?? []) as Lodge[]}
    />
  {/if}

  {#if pairs.length}
    <section class="bg-canvas py-16 md:py-20">
      <div class="container-shell">
        <p class="dest-label">{pairsLabel}</p>
        <h2 class="type-h2 mt-2 text-heading">{$t('destination_page.complete_journey')}</h2>
        <ul class={`mt-8 grid grid-cols-2 gap-x-4 gap-y-8 ${pairs.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
          {#each pairs as item (item.id)}
            {@const photo = thumbUrl(item, 'main_image_url', 'image_url', 'banner_image_url')}
            {@const where = (item.kind === 'hub' ? '' : item.region) || item.country || ''}
            <li>
              <a class="group block" href={$lh(destinationPath(item))}>
                <div class={`overflow-hidden bg-linen ${pairs.length === 3 ? 'aspect-[4/3]' : 'aspect-[4/5]'}`}>
                  {#if photo}<img src={photo} alt={item.name} loading="lazy" class="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />{/if}
                </div>
                {#if where}<p class="dest-label mt-3 line-clamp-1">{where}</p>{/if}
                <h3 class="mt-1 font-serif text-[19px] font-normal leading-snug text-heading transition group-hover:text-forest">{item.name}</h3>
              </a>
            </li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  <section class="bg-deep-green py-16 text-center text-white md:py-20">
    <div class="container-shell">
      <h2 class="type-h2 mx-auto max-w-[24ch] text-white">{$t('destination_page.your_adj_planned', { adj })}</h2>
      <p class="mx-auto mt-4 max-w-[60ch] text-[16px] leading-[1.7] text-white/80">
        {$t('destination_page.final_text')}
      </p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <a class="inline-flex h-12 items-center bg-emnel-gold px-6 text-[15px] font-semibold text-deep-green transition hover:bg-savanna" href={PLAN}>{$t('destination_page.plan_my_trip', { trip: tripWord })}</a>
        <WhatsAppCta
          variant="ghost"
          context="destination_final_cta"
          message={`Hello Emnel, I would like help planning a ${destination.name} ${trip}.`}
          className="inline-flex h-12 items-center border border-white/30 px-6 text-[15px] font-semibold text-white transition hover:bg-white/10"
          label={$t('destination_page.talk_team')}
        >{$t('destination_page.talk_team')}</WhatsAppCta>
      </div>
    </div>
  </section>

  <!-- Phones and tablets: the two ways to start, always in reach. -->
  <div class="dest-mobile-bar fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white lg:hidden" style="padding-bottom: env(safe-area-inset-bottom);">
    <div class="grid grid-cols-2 gap-2 px-3 py-2.5">
      <WhatsAppCta
        variant="ghost"
        context="destination_mobile_bar"
        message={`Hello Emnel, I would like help planning a ${destination.name} ${trip}.`}
        className="inline-flex h-12 w-full items-center justify-center border border-ink/20 text-[15px] font-semibold text-heading"
        label={$t('cta.whatsapp')}
      >{$t('cta.whatsapp')}</WhatsAppCta>
      <a class="inline-flex h-12 items-center justify-center bg-deep-green text-[15px] font-semibold text-white" href={PLAN}>{$t('destination_page.plan_my_trip', { trip: tripWord })}</a>
    </div>
  </div>
{/if}

<style>
  /* Room under the footer for the bar, so it never covers the last line. */
  @media (max-width: 1023px) {
    :global(body:has(.dest-mobile-bar)) {
      padding-bottom: calc(72px + env(safe-area-inset-bottom));
    }
  }
</style>
