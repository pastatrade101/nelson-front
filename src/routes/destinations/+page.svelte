<script lang="ts">
  import FinalCtaSection from '$lib/components/public/FinalCtaSection.svelte';
  import { onMount } from 'svelte';
  import { ArrowRight, MessageCircle, Search } from '@lucide/svelte';
  import { page } from '$app/stores';
  import { replaceState } from '$app/navigation';
  import { buildHubs, destinationPath, hubHref, regionHref, untagged, type HubGroup, type TreeNode } from '$lib/destinationHubs';
  import { SITE_URL } from '$lib/config/env';
  import { api } from '$lib/api/client';
  import { imgUrl, origUrl, thumbUrl } from '$lib/img';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import DestinationCard from '$lib/components/public/DestinationCard.svelte';
  import DestinationSpotlight from '$lib/components/public/DestinationSpotlight.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import EmptyState from '$lib/components/public/EmptyState.svelte';
  import SectionHeader from '$lib/components/public/SectionHeader.svelte';
  import JournalFeatureSection from '$lib/components/public/JournalFeatureSection.svelte';
  import FounderStorySection from '$lib/components/public/FounderStorySection.svelte';
  import GuestReviewsSection from '$lib/components/public/GuestReviewsSection.svelte';
  import FAQAccordion from '$lib/components/public/FAQAccordion.svelte';
  import type { BlogPost, Destination, FAQ, Testimonial, Tour } from '$lib/types';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import type { PageData } from './$types';

  export let data: PageData;

  // Per-destination itinerary stats (real): count of published tours that
  // reference it + the lowest price_from. Powers "N itineraries · from $X".
  type TourStat = { count: number; from: number; currency: string; tours: Tour[] };
  let tourStats: Record<string, TourStat> = {};

  // destinations + loadFailed are SSR-loaded in +page.ts.
  $: destinations = (data.destinations ?? []) as Destination[];
  $: loadFailed = data.loadFailed;
  $: collectionSchema = {
    '@type': 'CollectionPage',
    name: 'East Africa safari destinations: Tanzania, Kilimanjaro, Zanzibar and Kenya',
    url: `${(SITE_URL || $page.url.origin).replace(/\/$/, '')}/destinations`,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: hubs.flatMap((h) => h.regions.flatMap((r) => r.items)).map((destination, index) => ({
        '@type': 'ListItem', position: index + 1, name: destination.name,
        url: `${(SITE_URL || $page.url.origin).replace(/\/$/, '')}${destinationPath(destination)}`
      }))
    }
  };
  let posts: BlogPost[] = [];
  let testimonials: Testimonial[] = [];
  $: allFaqs = (data.faqs ?? []) as FAQ[];
  let founderImage = '';

  onMount(async () => {
    // Supporting content for the lower sections — best-effort, never blocking.
    const [p, t, h, tr] = await Promise.allSettled([
      api.blog.list({ status: 'published', limit: 8 }),
      api.testimonials.list({ status: 'published', limit: 6 }),
      api.homepage.get(),
      api.tours.list({ status: 'published', limit: 100 })
    ]);
    if (p.status === 'fulfilled') posts = p.value.data.items ?? [];
    if (t.status === 'fulfilled') testimonials = t.value.data.items ?? [];
    if (tr.status === 'fulfilled') {
      const stats: Record<string, TourStat> = {};
      for (const tour of (tr.value.data.items ?? []) as Tour[]) {
        const id =
          (tour as unknown as { destinations?: { id?: string } }).destinations?.id ??
          (tour as unknown as { destination_id?: string }).destination_id;
        if (!id) continue;
        const s = (stats[id] = stats[id] ?? { count: 0, from: Infinity, currency: 'USD', tours: [] });
        s.count += 1;
        s.tours.push(tour);
        const price = tour.price_from ?? 0;
        if (price > 0 && price < s.from) { s.from = price; s.currency = tour.currency || 'USD'; }
      }
      for (const s of Object.values(stats)) if (s.from === Infinity) s.from = 0;
      tourStats = stats;
    }
    if (h.status === 'fulfilled') {
      const founder = (h.value.data ?? []).find(
        (s) => (s as Record<string, unknown>).section_key === 'founder_story'
      ) as Record<string, unknown> | undefined;
      if (founder && typeof founder.image_url === 'string') founderImage = founder.image_url;
    }
  });

  // ── The four hubs and the directory ─────────────────────────────────────
  // Hub > Region > Place from each record's tags (Nelson's hubs brief). The
  // filter is two linked lists, Hub then Region; its state is in the address
  // (?hub=tanzania&region=northern-circuit) so a filtered view can be shared,
  // and the canonical tag of every such view is /destinations.
  $: hubs = buildHubs(destinations as TreeNode[]);
  $: liveHubs = hubs.filter((h) => h.count || h.record);
  $: loose = untagged(destinations as TreeNode[]).filter((d) => d.kind !== 'hub' && d.kind !== 'region');
  const tileImage = (hub: HubGroup) => {
    const pick = [hub.record, ...hub.regions.flatMap((r) => r.items)].find((d) => d && thumbUrl(d, 'main_image_url', 'image_url'));
    return pick ?? null;
  };

  let searchQuery = '';
  let selectedHub = $page.url.searchParams.get('hub') ?? '';
  let selectedRegion = $page.url.searchParams.get('region') ?? '';
  $: hubOptions = liveHubs.filter((h) => h.count);
  $: regionOptions = hubs.find((h) => h.key === selectedHub)?.regions.filter((r) => r.items.length) ?? [];
  // A region that is not in the chosen hub is dropped.
  $: if (selectedRegion && !regionOptions.some((r) => r.slug === selectedRegion)) selectedRegion = '';
  const matches = (d: TreeNode, q: string) =>
    !q || [d.name, d.country, d.region, d.location, d.short_description].filter(Boolean).join(' ').toLowerCase().includes(q);
  $: query = searchQuery.trim().toLowerCase();
  $: directory = hubs
    .filter((h) => !selectedHub || h.key === selectedHub)
    .map((h) => ({
      hub: h,
      regions: h.regions
        .filter((r) => !selectedRegion || r.slug === selectedRegion)
        .map((r) => ({ region: r, items: r.items.filter((d) => matches(d, query)) }))
        .filter((r) => r.items.length)
    }))
    .filter((g) => g.regions.length);
  $: looseShown = selectedHub ? [] : loose.filter((d) => matches(d, query));
  $: shownCount = directory.reduce((n, g) => n + g.regions.reduce((m, r) => m + r.items.length, 0), 0) + looseShown.length;
  $: filtering = Boolean(query || selectedHub || selectedRegion);

  const syncAddress = () => {
    const url = new URL($page.url);
    url.searchParams.delete('hub');
    url.searchParams.delete('region');
    if (selectedHub) url.searchParams.set('hub', selectedHub);
    if (selectedHub && selectedRegion) url.searchParams.set('region', selectedRegion);
    // Shallow: the address changes, the page does not reload its data.
    replaceState(url, $page.state);
  };
  const chooseHub = (event: Event) => {
    selectedHub = (event.currentTarget as HTMLSelectElement).value;
    selectedRegion = '';
    syncAddress();
  };
  const chooseRegion = (event: Event) => {
    selectedRegion = (event.currentTarget as HTMLSelectElement).value;
    syncAddress();
  };
  const clearFilters = () => {
    searchQuery = '';
    selectedHub = '';
    selectedRegion = '';
    syncAddress();
  };

  // Hero banner: prefer a featured destination's photo, else any destination
  // with an image; deep-green branded fallback when none has one yet.
  const destImg = (d: Destination) => thumbUrl(d, 'banner_image_url', 'main_image_url', 'image_url');
  $: heroSource = destinations.find((d) => d.is_featured && destImg(d)) ?? destinations.find((d) => destImg(d));
  $: heroImage = heroSource ? imgUrl(destImg(heroSource), 1920) : '';

  // Tab selection lives in the URL (?d=slug) so it's deep-linkable + shareable.
  // No selection (or ?d=all) = the default "all destinations" editorial page.
  $: selectedSlug = $page.url.searchParams.get('d') ?? '';
  $: spotlight =
    selectedSlug && selectedSlug !== 'all' ? destinations.find((d) => d.slug === selectedSlug) : undefined;

  // FAQ section is context-aware: a spotlighted destination shows its own FAQs;
  // otherwise only general (unattached) FAQs — never a mix of other destinations.
  // The loader already picked them for this view (see +page.ts).
  $: faqs = allFaqs;

</script>

{#if !loadFailed && destinations.length}<JsonLd data={collectionSchema} />{/if}
<!-- The FAQs below are shown in full but not marked up here: a spotlit
     destination's are marked up on its own page, general ones on the expert
     advice page (ownedFaqs) — one FAQPage instance per question, site-wide. -->

<!-- page header -->
<section class="relative overflow-hidden bg-deep-green text-white">
  {#if heroImage}
    <ResponsiveImage src={origUrl(heroSource, 'banner_image_url', 'main_image_url', 'image_url')} fallbackSrc={thumbUrl(heroSource, 'banner_image_url', 'main_image_url', 'image_url')} alt={heroSource?.name ?? ''} sizes="100vw" imgClass="absolute inset-0 h-full w-full object-cover object-center" width={1920} eager priority />
    <div class="absolute inset-0 bg-[linear-gradient(90deg,rgba(28,26,22,0.5)_0%,rgba(28,26,22,0.22)_48%,transparent_100%)]"></div>
  {/if}
  <div class="container-shell relative py-16 [text-shadow:0_2px_16px_rgba(0,0,0,0.5)] md:py-24">
    <p class="eyebrow text-emnel-gold">Safari destinations</p>
    <h1 class="type-h1 mt-4 max-w-3xl">Where to go in East Africa: Tanzania, Kilimanjaro, Zanzibar and Kenya</h1>
    <p class="type-lead mt-5 max-w-2xl text-white/80">
      Four places to start. Choose one to see its regions, parks and islands, or search every destination below.
    </p>

    <div class="mt-8 flex flex-wrap gap-3">
      <a href="#hubs" class="inline-flex h-12 items-center gap-2 bg-emnel-gold px-7 text-[12px] font-bold uppercase tracking-[0.14em] text-deep-green transition hover:bg-savanna">
        Explore Destinations <ArrowRight size={16} strokeWidth={2.5} />
      </a>
      <a href="/plan-my-trip" class="inline-flex h-12 items-center gap-2 border border-white/30 px-7 text-[12px] font-bold uppercase tracking-[0.14em] text-white transition hover:border-emnel-gold hover:text-emnel-gold">
        Plan My Safari
      </a>
    </div>

    <div class="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/15 pt-6 text-[13px] font-medium text-white/80">
      {#each ['Arusha-based since 2016', 'Tanzania-born guides', 'Private vehicles only', 'Tailor-made journeys'] as point}
        <span class="inline-flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-emnel-gold"></span>{point}</span>
      {/each}
    </div>
  </div>
</section>

{#if loadFailed}
  <section class="container-shell py-20">
    <ErrorState message="We couldn't load destinations right now. Please refresh in a moment." />
  </section>
{:else if !destinations.length}
  <section class="container-shell py-20">
    <EmptyState title="Destinations coming soon" message="Our destinations are being prepared. Please check back again shortly." />
  </section>
{:else}
  <!-- The four hubs, Tanzania first and largest -->
  {#if liveHubs.length}
    <section id="hubs" class="scroll-mt-[calc(var(--nav-h)+24px)] bg-canvas pt-12 md:pt-16">
      <div class="container-shell">
        <h2 class="type-h2 text-heading">Choose where to start</h2>
        <ul class="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {#each liveHubs as hub, i (hub.key)}
            {@const photo = tileImage(hub)}
            <li class={i === 0 ? 'md:col-span-2 lg:row-span-2' : ''}>
              <a class="group relative block h-full min-h-[240px] overflow-hidden bg-deep-green text-white" href={hubHref(hub)}>
                {#if photo}
                  <ResponsiveImage
                    src={origUrl(photo, 'main_image_url', 'image_url')}
                    fallbackSrc={thumbUrl(photo, 'main_image_url', 'image_url')}
                    alt={hub.label}
                    width={i === 0 ? 1200 : 700}
                    sizes={i === 0 ? '(min-width:1024px) 50vw, 100vw' : '(min-width:1024px) 25vw, (min-width:768px) 50vw, 100vw'}
                    imgClass="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                {/if}
                <div class="absolute inset-0 bg-[linear-gradient(0deg,rgba(28,26,22,0.78)_0%,rgba(28,26,22,0.25)_55%,transparent_100%)]"></div>
                <div class={`relative flex h-full flex-col justify-end p-6 ${i === 0 ? 'lg:min-h-[480px] lg:p-8' : ''}`}>
                  <h3 class={i === 0 ? 'type-h2 text-white' : 'type-h3 text-white'}>{hub.label}</h3>
                  {#if hub.record?.short_description}
                    <p class={`mt-2 max-w-[44ch] text-[15px] leading-[1.55] text-white/85 ${i === 0 ? 'line-clamp-4' : 'line-clamp-3'}`}>{hub.record.short_description}</p>
                  {/if}
                  {#if hub.count}
                    <p class="mt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold text-emnel-gold">
                      {hub.count} {hub.count === 1 ? 'destination' : 'destinations'} <ArrowRight size={15} strokeWidth={2.4} class="transition-transform group-hover:translate-x-0.5" />
                    </p>
                  {/if}
                </div>
              </a>
            </li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  <!-- Every destination, grouped by hub and region -->
  <section id="directory" class="scroll-mt-[calc(var(--nav-h)+24px)] bg-canvas py-12 md:py-16">
    <div class="container-shell">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 class="type-h2 text-heading">Every destination</h2>
          <p class="mt-3 max-w-2xl text-base leading-[1.75] text-ink/60">Grouped by hub and region. Search by name, or narrow it down.</p>
        </div>
        <a href="/plan-my-trip" class="inline-flex items-center gap-2 text-sm font-semibold text-forest">Help me choose <ArrowRight size={15} /></a>
      </div>
      <div class="mt-8 grid gap-3 border border-ink/10 bg-surface p-3 sm:grid-cols-[1fr_200px_220px]">
        <label class="flex items-center gap-3 border border-ink/15 px-3.5 focus-within:ring-2 focus-within:ring-forest/20">
          <Search size={18} class="shrink-0 text-ink/45" /><span class="sr-only">Search destinations</span>
          <input class="h-12 w-full min-w-0 bg-transparent text-sm outline-none" type="search" bind:value={searchQuery} placeholder="Find a park, island or town…" />
        </label>
        <label class="flex items-center gap-2 border border-ink/15 px-3 text-sm text-ink/65">
          <span class="shrink-0">Hub</span>
          <select class="h-12 min-w-0 flex-1 bg-transparent font-semibold text-ink outline-none" value={selectedHub} on:change={chooseHub}>
            <option value="">All hubs</option>
            {#each hubOptions as hub (hub.key)}<option value={hub.key}>{hub.label}</option>{/each}
          </select>
        </label>
        <label class="flex items-center gap-2 border border-ink/15 px-3 text-sm text-ink/65">
          <span class="shrink-0">Region</span>
          <select class="h-12 min-w-0 flex-1 bg-transparent font-semibold text-ink outline-none disabled:text-ink/40" value={selectedRegion} on:change={chooseRegion} disabled={!selectedHub}>
            <option value="">{selectedHub ? 'All regions' : 'Choose a hub first'}</option>
            {#each regionOptions as region (region.slug)}<option value={region.slug}>{region.label}</option>{/each}
          </select>
        </label>
      </div>
      <div class="my-5 flex items-center justify-between gap-4">
        <p class="text-xs text-ink/55" role="status">{shownCount} {shownCount === 1 ? 'destination' : 'destinations'}{filtering ? ' found' : ''}</p>
        {#if filtering}<button type="button" class="text-xs font-semibold text-forest underline underline-offset-4" on:click={clearFilters}>Clear filters</button>{/if}
      </div>

      {#if shownCount}
        {#each directory as group (group.hub.key)}
          <div class="mt-10 first:mt-4">
            <h3 class="type-h3 text-heading">
              <a class="transition hover:text-forest" href={hubHref(group.hub)}>{group.hub.label}</a>
            </h3>
            {#each group.regions as row (row.region.slug)}
              <div id={`${group.hub.key}-${row.region.slug}`} class="mt-6">
                <h4 class="text-[15px] font-semibold text-ink/70">
                  {#if row.region.record}
                    <a class="transition hover:text-forest" href={regionHref(group.hub, row.region)}>{row.region.label}</a>
                  {:else}
                    {row.region.label}
                  {/if}
                </h4>
                <div class="mt-3 grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {#each row.items as destination (destination.id)}<DestinationCard destination={destination} headingLevel={5} />{/each}
                </div>
              </div>
            {/each}
          </div>
        {/each}
        {#if looseShown.length}
          <div class="mt-10">
            <h3 class="type-h3 text-heading">More destinations</h3>
            <div class="mt-4 grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {#each looseShown as destination (destination.id)}<DestinationCard destination={destination} headingLevel={4} />{/each}
            </div>
          </div>
        {/if}
      {:else}
        <div class="border border-dashed border-ink/20 p-10 text-center">
          <h3 class="type-h3 text-heading">No destinations match just yet</h3>
          <p class="mt-3 text-base text-ink/60">Try another name, or choose a different hub or region.</p>
          <button class="mt-5 text-sm font-semibold text-forest underline underline-offset-4" type="button" on:click={clearFilters}>Show all destinations</button>
        </div>
      {/if}
    </div>
  </section>

  {#if spotlight}
    <DestinationSpotlight destination={spotlight} stat={tourStats[spotlight.id]} />
  {/if}

  <!-- Planning hub — journal guides -->
  {#if posts.length}
    <JournalFeatureSection
      posts={posts}
      eyebrow="Planning hub"
      title="Planning a"
      accentTitle="Tanzania safari"
      ctaLabel="All guides"
      ctaHref="/blog"
    />
  {/if}

  <!-- Guest reviews -->
  {#if testimonials.length}
    <GuestReviewsSection testimonials={testimonials} />
  {/if}

  <!-- Founder message -->
  <FounderStorySection
    eyebrow="A message from Nelson Laizer · Founder"
    title="Tell us what you're imagining"
    accentTitle="and we'll build it around you."
    content="I grew up in Arusha, at the foot of Mount Meru, with Kilimanjaro visible on clear mornings. The guides who work with us have spent years in these parks — not as observers, but as people who understand how the bush moves. When guests ask me which park is best, I ask them a question back: what does a good day in the bush look like to you? That answer shapes everything. We don't sell packages — we design safaris around people."
    quote="“We don’t sell packages. We design safaris around people.”"
    imageUrl={founderImage || undefined}
    imageCaption="Nelson Laizer, Founder — Emnel Adventures"
    primaryCta="Start a conversation"
    primaryHref="/plan-my-trip"
    secondaryCta="Message on WhatsApp"
    secondaryHref="/contact"
  />

  <!-- FAQs -->
  {#if faqs.length}
    <section class="bg-sand/30 py-14 md:py-20">
      <div class="container-shell">
        <SectionHeader
          eyebrow={spotlight ? `${spotlight.name} FAQs` : 'Tanzania safari FAQs'}
          title={spotlight ? `Questions about ${spotlight.name}` : 'Questions we hear most often'}
          description={spotlight
            ? `The questions travellers ask us most about ${spotlight.name} — answered the way we'd answer them in person.`
            : "Planning a first safari raises a lot of questions. Here are the ones we're asked most — answered the way we'd answer them in person."}
        />
        <div class="mt-9 grid gap-8 lg:grid-cols-[1fr_0.4fr]">
          <FAQAccordion faqs={faqs} />
          <div class="h-max border border-emnel-gold/30 bg-surface p-6 shadow-soft">
            <p class="eyebrow text-clay">Still have questions?</p>
            <p class="mt-2 font-serif text-xl text-heading">Speak directly with our Arusha team.</p>
            <a class="mt-5 inline-flex h-11 items-center gap-2 bg-deep-green px-5 text-[12px] font-bold uppercase tracking-[0.14em] text-white transition hover:bg-forest" href="/contact">
              <MessageCircle size={16} /> Start a conversation
            </a>
          </div>
        </div>
      </div>
    </section>
  {/if}

  <!-- Closing CTA -->
  <FinalCtaSection
    eyebrow="Start planning"
    title="Ready to plan your Tanzania safari?"
    subtitle="Tell us your dates and what you have in mind — a local expert will build a tailored plan. No payment needed to start."
    primaryLabel="Plan My Safari"
    primaryHref="/plan-my-trip"
    secondaryLabel="Talk to an Advisor"
    secondaryHref="/contact"
  />
{/if}
