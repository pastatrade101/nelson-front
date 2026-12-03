<script lang="ts">
  import { Check, MapPin, Search, SlidersHorizontal, Star, X } from '@lucide/svelte';
  import { browser } from '$app/environment';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { t, lh, localeTag, quoted } from '$lib/i18n/ui';
  import { trackEvent, trackSearch } from '$lib/analytics';
  import { revealHeading, staggeredCardReveal } from '$lib/animations';
  import { EXPERIENCE_TO_CATEGORY, PERSONA_ORDER, PERSONAS } from '$lib/data/personas';
  import { TIER_KEYS, TIER_LABELS, TIER_RANK, gridLevelPrices, levelPrices, tourTierKeys } from '$lib/tiers';
  import EmptyState from '$lib/components/public/EmptyState.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import RangeSlider from '$lib/components/public/RangeSlider.svelte';
  import TourCardRich from '$lib/components/public/TourCardRich.svelte';
  import type { Tour } from '$lib/types';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import { SITE_URL } from '$lib/config/env';
  import { collectionLd } from '$lib/seo';
  import type { PageData } from './$types';

  export let data: PageData;

  // ---- canonical comfort tiers (shown as Classic · Mid-Luxury · Luxury · Ultra Luxury) ----
  const TIERS = TIER_KEYS.map((k) => ({ key: k, label: TIER_LABELS[k] }));
  // A tour is listed under every tier ticked in "Available comfort tiers"
  // (falling back to its budget tier), so one route page sold at Classic,
  // Mid-Luxury and Luxury appears under each of them.
  const tiersOf = (t: Tour): string[] => tourTierKeys(t);
  const topTierRank = (t: Tour) => Math.max(-1, ...tourTierKeys(t).map((k) => TIER_RANK[k]));

  // Each comfort level's lowest adult price: from the price grid when the tour
  // has one, else from its older per-level options.
  const tierPrices = (t: Tour) => {
    const options = t.tour_price_options ?? [];
    const grid = gridLevelPrices(options);
    return grid.length ? grid : levelPrices(options);
  };

  // The price the slider and the price sorts read (Nelson's brief): the "From"
  // price, unless the Comfort filter is on, in which case each ticked level's
  // lowest adult price, so a trip from $3,500 at Classic shows for
  // $5,000–$7,000 once Luxury is ticked and its Luxury price is $6,000. A tour
  // with no price for the ticked levels keeps its "From" price.
  const pricesOf = (t: Tour, tiers: string[]): number[] => {
    const from = [t.price_from ?? 0];
    if (!tiers.length) return from;
    const picked = tierPrices(t).filter((l) => l.tier && tiers.includes(l.tier)).map((l) => l.price);
    return picked.length ? picked : from;
  };
  const lowestPrice = (t: Tour, tiers: string[]) => Math.min(...pricesOf(t, tiers));

  // ---- data (SSR-loaded in +page.ts) ----
  $: allTours = (data.tours ?? []) as Tour[];
  $: error = data.loadError ? $t('tours_page.load_failed') : '';

  // ---- local (non-URL) filter state ----
  let selectedTiers: string[] = [];
  let popularOnly = false;
  let lenMin = 1, lenMax = 21, lengthLo = 1, lengthHi = 21;
  let priceMin = 0, priceMax = 10000, priceLo = 0, priceHi = 10000;
  let rangesReady = false;
  let sort = 'recommended';
  let filtersOpen = false; // mobile drawer

  // ---- URL-driven filters (so nav links + sharing work) ----
  $: params = $page.url.searchParams;
  $: searchTerm = params.get('search')?.trim() ?? '';
  $: destSlug = params.get('destination')?.trim() ?? '';
  $: persona = params.get('persona')?.trim() ?? '';
  $: experience = params.get('experience')?.trim() ?? '';
  $: urlCategories = (() => {
    const set = new Set<string>();
    (params.get('category')?.split(',') ?? []).forEach((c) => c.trim() && set.add(c.trim()));
    if (experience && EXPERIENCE_TO_CATEGORY[experience]) set.add(EXPERIENCE_TO_CATEGORY[experience]);
    return set;
  })();
  $: personaCfg = persona ? PERSONAS[persona] : null;

  const initRanges = () => {
    // The slider spans every price it can be asked to match: "From" prices and
    // each level's price, so ticking Luxury never puts a tour beyond its end.
    const prices = allTours.flatMap((t) => [t.price_from ?? 0, ...tierPrices(t).map((l) => l.price)]).filter((n) => n > 0);
    const durs = allTours.map((t) => t.duration_days ?? 0).filter((n) => n > 0);
    priceMin = prices.length ? Math.floor(Math.min(...prices)) : 0;
    priceMax = prices.length ? Math.ceil(Math.max(...prices)) : 10000;
    if (priceMax <= priceMin) priceMax = priceMin + 100;
    lenMin = 1; // always start the range at 1 day
    lenMax = durs.length ? Math.max(...durs) : 21; // top end follows the longest available itinerary
    if (lenMax <= lenMin) lenMax = lenMin + 1;
    priceLo = priceMin; priceHi = priceMax;
    lengthLo = lenMin; lengthHi = lenMax;
    rangesReady = true;
  };

  // Compute the filter ranges once the (SSR-loaded) tours are available.
  $: if (allTours.length && !rangesReady) initRanges();

  // ---- facet option lists (derived from the loaded tours) ----
  const distinctBy = <T,>(arr: T[], key: (x: T) => string | undefined) => {
    const seen = new Map<string, T>();
    for (const x of arr) { const k = key(x); if (k && !seen.has(k)) seen.set(k, x); }
    return [...seen.values()];
  };
  $: destinationOptions = distinctBy(allTours, (t) => t.destinations?.slug)
    .map((t) => ({ slug: t.destinations!.slug as string, name: t.destinations!.name as string }))
    .sort((a, b) => a.name.localeCompare(b.name));
  $: categoryOptions = distinctBy(allTours, (t) => t.tour_categories?.slug)
    .map((t) => ({ slug: t.tour_categories!.slug as string, name: t.tour_categories!.name as string }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const matchSearch = (t: Tour, q: string) => {
    const hay = `${t.title} ${t.short_description ?? ''} ${t.destinations?.name ?? ''}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  };

  // base = search + destination only (used for facet counts)
  $: base = allTours.filter((t) => (!searchTerm || matchSearch(t, searchTerm)) && (!destSlug || t.destinations?.slug === destSlug));
  // Reactive so the counts update once tours load. A plain function call in the
  // template (`{tierCount(t.key)}`) doesn't re-run when `base` changes, so it
  // stayed frozen at the initial value (0, before the fetch resolved).
  $: tierCounts = Object.fromEntries(TIERS.map((tier) => [tier.key, base.filter((t) => tiersOf(t).includes(tier.key)).length]));

  // full result
  $: result = base.filter(
    (t) =>
      (urlCategories.size === 0 || (t.tour_categories?.slug ? urlCategories.has(t.tour_categories.slug) : false)) &&
      (selectedTiers.length === 0 || tiersOf(t).some((key) => selectedTiers.includes(key))) &&
      (t.duration_days == null || (t.duration_days >= lengthLo && t.duration_days <= lengthHi)) &&
      pricesOf(t, selectedTiers).some((p) => p >= priceLo && p <= priceHi) &&
      (!popularOnly || Boolean(t.is_popular)) &&
      // A persona in the URL now narrows the list rather than just reordering it.
      // It used to sort only, so arriving from a travel style showed the whole
      // catalogue and the style link meant nothing. Falls back to showing
      // everything when no tour carries the tag, which is more useful than an
      // empty page while the catalogue is still being tagged.
      (!persona || !personaHasMatches || (t.persona_tags ?? []).includes(persona))
  );

  const personaTags = (t: Tour) => t.persona_tags ?? [];
  $: personaHasMatches = persona ? base.some((t) => personaTags(t).includes(persona)) : false;
  $: sorted = (() => {
    const r = [...result];
    if (sort === 'price_asc') return r.sort((a, b) => lowestPrice(a, selectedTiers) - lowestPrice(b, selectedTiers));
    if (sort === 'price_desc') return r.sort((a, b) => lowestPrice(b, selectedTiers) - lowestPrice(a, selectedTiers));
    if (sort === 'duration_asc') return r.sort((a, b) => (a.duration_days ?? 0) - (b.duration_days ?? 0));
    if (sort === 'duration_desc') return r.sort((a, b) => (b.duration_days ?? 0) - (a.duration_days ?? 0));
    if (sort === 'popular') return r.sort((a, b) => Number(Boolean(b.is_popular)) - Number(Boolean(a.is_popular)) || Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)));
    if (sort === 'luxury') return r.sort((a, b) => topTierRank(b) - topTierRank(a));
    if (sort === 'value') return r.sort((a, b) => lowestPrice(a, selectedTiers) / (a.duration_days || 1) - lowestPrice(b, selectedTiers) / (b.duration_days || 1));
    // recommended: persona match → featured → popular
    return r.sort((a, b) => {
      const p = persona ? Number(personaTags(b).includes(persona)) - Number(personaTags(a).includes(persona)) : 0;
      if (p) return p;
      const f = Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured));
      if (f) return f;
      return Number(Boolean(b.is_popular)) - Number(Boolean(a.is_popular));
    });
  })();

  // ── Analytics: fire view_item_list once, and a search event (deduped) per
  // distinct search term with the settled results count. Never per keystroke —
  // searchTerm is URL-driven, so it only changes on a committed search.
  let listViewTracked = false;
  $: if (browser && !listViewTracked && allTours.length) {
    listViewTracked = true;
    trackEvent('tour_list_view', { list_name: 'tours', results_count: allTours.length });
  }
  let lastSearchTracked = '';
  $: if (browser && searchTerm && searchTerm !== lastSearchTracked) {
    lastSearchTracked = searchTerm;
    trackSearch({ search_term: searchTerm, results_count: sorted.length, list_name: 'tours' });
  }

  // ---- URL writers ----
  const withParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams($page.url.searchParams);
    for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k);
    return $lh(`/tours${next.toString() ? `?${next}` : ''}`);
  };
  const writeUrl = (changes: Record<string, string | null>) => {
    trackEvent('tour_filter_used', { metadata: { filters: Object.keys(changes) } });
    void goto(withParams(changes), { replaceState: true, noScroll: true, keepFocus: true });
  };

  const toggleCategory = (slug: string) => {
    const next = new Set(urlCategories);
    next.has(slug) ? next.delete(slug) : next.add(slug);
    writeUrl({ category: next.size ? [...next].join(',') : null, experience: null });
  };
  const setDestination = (slug: string) => writeUrl({ destination: slug || null });
  const setCategory = (slug: string) => writeUrl({ category: slug || null, experience: null });
  const submitSearch = (e: Event) => {
    e.preventDefault();
    const v = (new FormData(e.target as HTMLFormElement).get('q') as string)?.trim();
    writeUrl({ search: v || null });
  };
  const toggleTier = (key: string) => {
    selectedTiers = selectedTiers.includes(key) ? selectedTiers.filter((k) => k !== key) : [...selectedTiers, key];
  };

  $: lengthActive = lengthLo > lenMin || lengthHi < lenMax;
  $: priceActive = priceLo > priceMin || priceHi < priceMax;
  $: activeCount =
    urlCategories.size + selectedTiers.length + (destSlug ? 1 : 0) + (searchTerm ? 1 : 0) +
    (popularOnly ? 1 : 0) + (lengthActive ? 1 : 0) + (priceActive ? 1 : 0);

  const clearAll = () => {
    selectedTiers = [];
    popularOnly = false;
    lengthLo = lenMin; lengthHi = lenMax;
    priceLo = priceMin; priceHi = priceMax;
    sort = 'recommended';
    void goto($lh('/tours'), { replaceState: true, noScroll: true });
  };

  const money = (n: number) => `$${n.toLocaleString($localeTag)}`;
  const days = (n: number) => $t('common.days', { count: n });
  $: catName = (slug: string) => categoryOptions.find((c) => c.slug === slug)?.name ?? slug;
  $: destName = destinationOptions.find((d) => d.slug === destSlug)?.name ?? destSlug;

  // The itineraries the page lists, in its order, under its own heading. The
  // persona views share the /tours canonical and describe what they show.
  $: listOrigin = (SITE_URL || $page.url.origin).replace(/\/+$/, '');
  $: listName = personaCfg?.headline ?? 'Private Tanzania Safari Itineraries';
</script>

{#if sorted.length}
  <JsonLd data={collectionLd(listOrigin, '/tours', listName, sorted.map((t) => ({ name: t.title, path: `/tours/${t.slug}` })))} />
{/if}

<section class="container-shell py-10 md:py-14">
  {#if personaCfg}
    <div class="overflow-hidden rounded-none border border-emnel-gold/20 bg-gradient-to-br from-sand via-sand to-savanna/40 p-7 md:p-9">
      <p class="font-serif text-xl italic text-clay">{$t('tours_page.for_persona', { label: personaCfg.label })}</p>
      {#key personaCfg.headline}
        <h1 class="type-h1 mt-2 max-w-2xl text-heading" use:revealHeading>{personaCfg.headline}</h1>
      {/key}
      <p class="type-lead mt-3 max-w-2xl text-ink/70">{personaCfg.sub}</p>
      <div class="mt-5 flex flex-wrap gap-2.5">
        {#each personaCfg.concerns as concern}
          <span class="inline-flex items-center gap-1.5 rounded-full border border-forest/15 bg-surface/70 px-3 py-1.5 text-sm font-medium text-ink/70">
            <span class="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-forest/10 text-forest"><Check size={11} strokeWidth={3} /></span>
            {concern}
          </span>
        {/each}
      </div>
    </div>
  {:else}
    <p class="font-serif text-xl italic text-clay">{$t('tours_page.eyebrow')}</p>
    <h1 class="type-h1 mt-2 text-heading" use:revealHeading>{$t('tours_page.title')}</h1>
    <p class="type-lead mt-3 max-w-3xl text-ink/70">
      {$t('tours_page.lead')}
    </p>
    <!-- trust badges -->
    <div class="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[12px] font-semibold text-ink/70">
      <span class="inline-flex items-center gap-1.5"><span class="text-emnel-gold">★★★★★</span> {$t('tours_page.rated')}</span>
      {#each ['tours_page.claim_private', 'tours_page.claim_experts', 'tours_page.claim_no_hidden', 'tours_page.claim_support'] as claim}
        <span class="inline-flex items-center gap-1.5"><Check size={13} class="text-forest" strokeWidth={3} /> {$t(claim)}</span>
      {/each}
    </div>
  {/if}

  <!-- persona switcher -->
  <div class="mt-6 flex flex-wrap items-center gap-2">
    <span class="text-sm font-medium text-ink/70">{$t('tours_page.whos_travelling')}</span>
    {#each PERSONA_ORDER as key}
      <a
        class={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${persona === key ? 'border-forest bg-forest text-white' : 'border-ink/15 bg-surface text-ink/65 hover:border-forest/40'}`}
        href={withParams({ persona: persona === key ? null : key })}
      >
        {PERSONAS[key].label}
      </a>
    {/each}
  </div>

  <div class="mt-8 grid gap-8 lg:grid-cols-[300px_1fr]">
    <!-- ============ FILTER SIDEBAR ============ -->
    <aside class={`${filtersOpen ? 'block' : 'hidden'} min-w-0 lg:block`}>
      <div class="filter-scroll grid min-w-0 gap-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overscroll-contain lg:pb-2">
        <!-- search card -->
        <div class="rounded-2xl border border-emnel-gold/30 bg-sand/40 p-5">
          <p class="font-serif text-lg font-bold text-heading">{$t('tours_page.your_safari')}</p>
          <form class="mt-4 grid gap-3" on:submit={submitSearch}>
            <label class="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink/70">
              {$t('tours_page.where_to')}
              <select
                class="h-11 w-full min-w-0 rounded-xl border border-ink/15 bg-surface px-3 text-sm font-medium text-ink outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15"
                value={destSlug}
                on:change={(e) => setDestination(e.currentTarget.value)}
              >
                <option value="">{$t('nav.all_destinations')}</option>
                {#each destinationOptions as d}
                  <option value={d.slug}>{d.name}</option>
                {/each}
              </select>
            </label>
            {#if categoryOptions.length}
              <label class="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink/70">
                {$t('tours_page.safari_type')}
                <select
                  class="h-11 w-full min-w-0 rounded-xl border border-ink/15 bg-surface px-3 text-sm font-medium text-ink outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15"
                  value={[...urlCategories][0] ?? ''}
                  on:change={(e) => setCategory(e.currentTarget.value)}
                >
                  <option value="">{$t('tours_page.all_safari_types')}</option>
                  {#each categoryOptions as c}
                    <option value={c.slug}>{c.name}</option>
                  {/each}
                </select>
              </label>
            {/if}
            <label class="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink/70">
              {$t('tours_page.keyword')}
              <span class="flex h-11 items-center gap-2 rounded-xl border border-ink/15 bg-surface px-3 transition focus-within:border-forest focus-within:ring-2 focus-within:ring-forest/15">
                <Search size={16} class="text-ink/40" />
                <input name="q" value={searchTerm} placeholder={$t('tours_page.keyword_placeholder')} class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink/35" />
              </span>
            </label>
            <button type="submit" class="h-11 rounded-xl bg-deep-green text-sm font-bold text-white transition hover:bg-forest">{$t('cta.search')}</button>
          </form>
        </div>

        <!-- tour length -->
        {#if rangesReady}
          <div class="rounded-2xl border border-ink/10 bg-surface p-5">
            <p class="text-sm font-bold text-ink">{$t('tours_page.itinerary_length')}</p>
            <div class="mt-4">
              <RangeSlider min={lenMin} max={lenMax} bind:lo={lengthLo} bind:hi={lengthHi} format={days} />
            </div>
          </div>

          <!-- price -->
          <div class="rounded-2xl border border-ink/10 bg-surface p-5">
            <p class="text-sm font-bold text-ink">{$t('tours_page.rates_usd')}</p>
            <p class="mt-0.5 text-xs text-ink/70">{$t('tours_page.per_person_excl_flights')}</p>
            <div class="mt-4">
              <RangeSlider min={priceMin} max={priceMax} step={50} bind:lo={priceLo} bind:hi={priceHi} format={money} />
            </div>
          </div>
        {/if}

        <!-- comfort level -->
        <div class="rounded-2xl border border-ink/10 bg-surface p-5">
          <p class="text-sm font-bold text-ink">{$t('tours_page.comfort_level')}</p>
          <div class="mt-3 grid gap-2.5">
            {#each TIERS as t}
              <label class="flex cursor-pointer items-center justify-between text-sm">
                <span class="flex items-center gap-2.5 text-ink/75">
                  <input type="checkbox" class="h-4 w-4 accent-forest" checked={selectedTiers.includes(t.key)} on:change={() => toggleTier(t.key)} />
                  {t.label}
                </span>
                <span class="text-xs text-ink/40">({tierCounts[t.key]})</span>
              </label>
            {/each}
          </div>
        </div>

        <!-- quick toggle -->
        <div class="rounded-2xl border border-ink/10 bg-surface p-5">
          <p class="text-sm font-bold text-ink">{$t('tours_page.other')}</p>
          <label class="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-ink/75">
            <input type="checkbox" class="h-4 w-4 accent-forest" bind:checked={popularOnly} />
            {$t('tours_page.best_sellers_only')}
          </label>
        </div>
      </div>
    </aside>

    <!-- ============ RESULTS ============ -->
    <div>
      <h2 class="type-h2 sr-only">{$t('nav.itineraries')}</h2>
      <!-- result bar -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 pb-4">
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-xl border border-ink/15 bg-surface px-3.5 py-2 text-sm font-semibold text-ink lg:hidden"
            on:click={() => (filtersOpen = !filtersOpen)}
          >
            <SlidersHorizontal size={15} /> {$t('tours_page.filters')}{#if activeCount}<span class="rounded-full bg-forest px-1.5 text-xs text-white">{activeCount}</span>{/if}
          </button>
          <p class="text-sm text-ink/70"><span class="font-bold text-ink">{sorted.length}</span> {$t('tours_page.itineraries_label', { count: sorted.length })}</p>
        </div>
        <label class="flex items-center gap-2 text-sm text-ink/70">
          {$t('cta.sort')}
          <select class="h-9 rounded-lg border border-ink/15 bg-surface px-2 text-sm font-medium text-ink outline-none focus:border-forest" bind:value={sort}>
            <option value="recommended">{$t('common.recommended')}</option>
            <option value="popular">{$t('tours_page.sort_popular')}</option>
            <option value="value">{$t('tours_page.sort_value')}</option>
            <option value="luxury">{$t('tours_page.sort_luxury')}</option>
            <option value="price_asc">{$t('tours_page.sort_price_asc')}</option>
            <option value="price_desc">{$t('tours_page.sort_price_desc')}</option>
            <option value="duration_asc">{$t('tours_page.sort_duration_asc')}</option>
            <option value="duration_desc">{$t('tours_page.sort_duration_desc')}</option>
          </select>
        </label>
      </div>

      <!-- active filter chips -->
      {#if activeCount}
        <div class="mt-4 flex flex-wrap items-center gap-2">
          {#if destSlug}
            <button class="chip" type="button" on:click={() => setDestination('')}>{destName} <X size={13} /></button>
          {/if}
          {#each [...urlCategories] as slug}
            <button class="chip" type="button" on:click={() => toggleCategory(slug)}>{catName(slug)} <X size={13} /></button>
          {/each}
          {#each selectedTiers as key}
            <button class="chip" type="button" on:click={() => toggleTier(key)}>{TIERS.find((t) => t.key === key)?.label} <X size={13} /></button>
          {/each}
          {#if searchTerm}
            <button class="chip" type="button" on:click={() => writeUrl({ search: null })}>{$quoted(searchTerm)} <X size={13} /></button>
          {/if}
          {#if lengthActive}
            <button class="chip" type="button" on:click={() => { lengthLo = lenMin; lengthHi = lenMax; }}>{days(lengthLo)}–{days(lengthHi)} <X size={13} /></button>
          {/if}
          {#if priceActive}
            <button class="chip" type="button" on:click={() => { priceLo = priceMin; priceHi = priceMax; }}>{money(priceLo)}–{money(priceHi)} <X size={13} /></button>
          {/if}
          {#if popularOnly}
            <button class="chip" type="button" on:click={() => (popularOnly = false)}>{$t('tours_page.best_sellers')} <X size={13} /></button>
          {/if}
          <button class="text-sm font-semibold text-forest underline-offset-2 hover:underline" type="button" on:click={clearAll}>{$t('cta.clear_all')}</button>
        </div>
      {/if}

      <div class="mt-6">
        {#if error && allTours.length === 0}
          <ErrorState message={error} />
        {:else if sorted.length === 0}
          <EmptyState
            title={$t('tours_page.empty_title')}
            message={$t('tours_page.empty_message')}
          />
        {:else}
          <div class="grid gap-6 sm:grid-cols-2" use:staggeredCardReveal={{ y: 16, stagger: 0.05 }}>
            {#each sorted as tour (tour.slug)}
              <TourCardRich {tour} />
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>
</section>

<style>
  :global(.chip) {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    border-radius: 999px;
    border: 1px solid rgba(74,55,40, 0.2);
    background: rgba(74,55,40, 0.06);
    padding: 0.25rem 0.75rem;
    font-size: 0.875rem;
    font-weight: 600;
    color: #4A3728;
    transition: background 0.15s;
  }
  :global(.chip:hover) {
    background: rgba(74,55,40, 0.12);
  }

  /* self-scrolling filter rail: scroll by gesture (wheel/trackpad/touch),
     no visible scrollbar handle */
  .filter-scroll {
    scrollbar-width: none;
    -ms-overflow-style: none;
    -webkit-overflow-scrolling: touch;
  }
  .filter-scroll::-webkit-scrollbar {
    display: none;
  }
</style>
