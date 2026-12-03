<script lang="ts">
  import { onMount } from 'svelte';
  import { canonicalHref } from '$lib/redirects';
  import { page } from '$app/stores';
  import { SITE_URL } from '$lib/config/env';
  import { accommodationSeo, accommodationStructuredData } from '$lib/accommodation-seo';
  import { breadcrumbLd, faqLd, faqPairs } from '$lib/seo';
  import { ownedFaqs } from '$lib/faqEntities';
  import FAQAccordion from '$lib/components/public/FAQAccordion.svelte';
  import { toMetaText } from '$lib/richtext';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import RichText from '$lib/components/public/RichText.svelte';
  import FinalCtaSection from '$lib/components/public/FinalCtaSection.svelte';
  import { ArrowRight, Check, ChevronRight, ExternalLink, MapPin, Minus, Sparkles } from '@lucide/svelte';
  import { fadeUpOnScroll, staggeredCardReveal } from '$lib/animations/motion';
  import { imgUrl, origUrl, thumbUrl } from '$lib/img';
  import {
    accessibilityLabel, electricityLabel, humaniseValue, levelLabel, lodgePlaceLine, lodgePriceLabel,
    roadAccessLabel, settingDisplayLabels, typeLabel, wifiLabel
  } from '$lib/lodge';
  import LodgeCard from '$lib/components/public/LodgeCard.svelte';
  import LodgeGallery from '$lib/components/public/LodgeGallery.svelte';
  import TourCardRich from '$lib/components/public/TourCardRich.svelte';
  import ShortlistButton from '$lib/components/public/ShortlistButton.svelte';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import { airstripLabel, routePath } from '$lib/flights';
  import type { LodgeImage } from '$lib/types';
  import { t, lh, fmt } from '$lib/i18n/ui';
  import type { PageData } from './$types';

  export let data: PageData;

  type Row = { label: string; value: string };
  const rows = (list: Array<Row | null | false>) => list.filter(Boolean) as Row[];
  const sortByOrder = <T extends { sort_order?: number | null }>(list: T[]) =>
    [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  $: l = data.lodge;

  // ── Photographs ─────────────────────────────────────────────────────────
  // The gallery in its saved order with the cover first, never repeating a
  // photograph. The hero is the hero image, else the gallery cover, else the
  // card image; the gallery section then shows everything except the hero, so
  // a one-photo property does not show the same picture twice.
  $: galleryRows = (() => {
    const seen = new Set<string>();
    return [...(l.lodge_images ?? [])]
      .filter((i) => (i.image_url ?? '').trim())
      .sort((a, b) => Number(b.is_cover ?? false) - Number(a.is_cover ?? false) || (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .filter((i) => {
        const url = (i.image_url ?? '').trim();
        return !seen.has(url) && Boolean(seen.add(url));
      });
  })();
  $: heroUrl = (l.hero_image_url ?? '').trim() || (galleryRows[0]?.image_url ?? '').trim() || (l.image_url ?? '').trim();
  $: heroFromRecord = Boolean((l.hero_image_url ?? '').trim() || (!galleryRows.length && (l.image_url ?? '').trim()));
  $: mobileHero = (l.mobile_hero_image_url ?? '').trim();
  $: galleryImages = (() => {
    const list: LodgeImage[] = galleryRows.filter((i) => (i.image_url ?? '').trim() !== heroUrl);
    const card = (l.image_url ?? '').trim();
    if (card && card !== heroUrl && !list.some((i) => i.image_url === card)) list.push({ image_url: card });
    return list;
  })();

  // ── The property's own collections, each sorted and gated on content ────
  $: highlights = sortByOrder(l.lodge_highlights ?? []).filter((h) => (h.title ?? '').trim());
  $: inclusions = sortByOrder(l.lodge_inclusions ?? []).filter((i) => (i.title ?? '').trim());
  $: included = inclusions.filter((i) => i.is_included !== false).map((i) => i.title);
  $: excluded = inclusions.filter((i) => i.is_included === false).map((i) => i.title);

  $: rooms = sortByOrder(l.lodge_rooms ?? [])
    .filter((r) => (r.name ?? '').trim())
    .map((r) => {
      const images = [...(r.lodge_room_images ?? [])]
        .filter((i) => (i.image_url ?? '').trim())
        .sort((a, b) => Number(b.is_cover ?? false) - Number(a.is_cover ?? false) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
      const sleeps =
        r.max_guests ? $t('accommodation_detail.guests_count', { count: r.max_guests })
          : r.max_adults ? [$t('common.adults_count', { count: r.max_adults }), r.max_children ? $t('common.children_count', { count: r.max_children }) : ''].filter(Boolean).join(' + ')
            : '';
      return {
        id: r.id ?? r.name,
        name: r.name,
        type: r.room_type ? humaniseValue(r.room_type) : '',
        description: (r.short_description ?? '').trim(),
        image: images[0] ?? null,
        facts: rows([
          sleeps ? { label: $t('accommodation_detail.sleeps'), value: sleeps } : null,
          (r.bed_types ?? []).length ? { label: $t('accommodation_detail.beds'), value: (r.bed_types ?? []).join(' · ') } : null,
          (r.views ?? []).length ? { label: $t('accommodation_detail.views'), value: (r.views ?? []).join(' · ') } : null,
          (r.amenities ?? []).length ? { label: $t('accommodation_detail.in_the_room'), value: (r.amenities ?? []).join(' · ') } : null,
          r.unit_count ? { label: $t('accommodation_detail.rooms_like_this'), value: String(r.unit_count) } : null
        ])
      };
    });

  // Rates only reach the page when the property opts in (the API strips them otherwise).
  const shortDate = (v?: string | null) => {
    if (!v) return '';
    const d = new Date(`${v}T00:00:00`);
    return Number.isNaN(d.getTime()) ? '' : $fmt.date(d, { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const money = (currency: string | null | undefined, n?: number | null) =>
    n != null ? `${currency ?? 'USD'} ${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '';
  $: rates = sortByOrder(l.show_rates_publicly === true ? l.lodge_seasonal_rates ?? [] : []).map((r) => ({
    season: (r.season_name ?? '').trim() || (r.season_type ? humaniseValue(r.season_type) : $t('accommodation_detail.season')),
    dates: [shortDate(r.valid_from), shortDate(r.valid_until)].filter(Boolean).join(' – '),
    prices: [
      r.double_rate != null ? $t('accommodation_detail.rate_sharing', { price: money(r.currency, r.double_rate) }) : '',
      r.single_rate != null ? $t('accommodation_detail.rate_single', { price: money(r.currency, r.single_rate) }) : '',
      r.child_rate != null ? $t('accommodation_detail.rate_child', { price: money(r.currency, r.child_rate) }) : ''
    ].filter(Boolean).join(' · ') || money(r.currency, r.rack_rate),
    terms: [r.pricing_basis ? humaniseValue(r.pricing_basis) : '', r.meal_plan ? humaniseValue(r.meal_plan) : ''].filter(Boolean).join(' · ')
  }));

  // ── Facts, each stated once ─────────────────────────────────────────────
  $: priceLabel = l.show_rates_publicly === true ? lodgePriceLabel(l) : '';
  $: placeLine = lodgePlaceLine(l);
  $: settingTags = settingDisplayLabels(l);
  $: bestFor = (l.best_for ?? []).map((v) => String(v ?? '').trim()).filter(Boolean).map((v) => (/[\sA-Z]/.test(v) ? v : humaniseValue(v)));
  $: bestMonths = (l.best_months ?? []).map((v) => String(v ?? '').trim()).filter(Boolean);

  // 'Adults only' is stated outright: it is what a traveller needs in order to rule the property out.
  $: childPolicy =
    l.children_allowed === false
      ? $t('accommodation_detail.adults_only')
      : l.minimum_child_age
        ? $t('accommodation_detail.children_from_age', { age: l.minimum_child_age })
        : l.children_allowed === true || l.family_friendly === true
          ? $t('accommodation_detail.children_welcome')
          : '';

  $: heroFacts = rows([
    priceLabel ? { label: $t('common.from'), value: $t('accommodation_detail.price_per_night', { price: priceLabel }) } : null,
    l.recommended_nights ? { label: $t('accommodation_detail.suggested_stay'), value: $t('common.nights', { count: l.recommended_nights }) } : null,
    childPolicy ? { label: $t('form.children'), value: childPolicy } : null,
    settingTags.length ? { label: $t('accommodation_detail.setting'), value: settingTags.slice(0, 2).join(' · ') } : null
  ]);

  $: arrivalModes = [l.fly_in_available === true ? $t('accommodation_detail.fly_in') : '', l.transfer_available === true ? $t('accommodation_detail.road_transfer') : '']
    .filter(Boolean)
    .join(' · ');
  $: whereRows = rows([
    l.nearest_airport ? { label: $t('accommodation_detail.nearest_airport'), value: l.nearest_airport } : null,
    l.distance_airstrip ? { label: $t('accommodation_detail.from_airport'), value: l.distance_airstrip } : null,
    l.transfer_time ? { label: $t('accommodation_detail.transfer_time'), value: l.transfer_time } : null,
    l.distance_park_gate ? { label: $t('accommodation_detail.from_park_gate'), value: l.distance_park_gate } : null,
    roadAccessLabel(l) ? { label: $t('accommodation_detail.road_access'), value: roadAccessLabel(l) } : null,
    arrivalModes ? { label: $t('accommodation_detail.getting_in'), value: arrivalModes } : null
  ]);
  $: mapHref =
    (l.google_maps_url ?? '').trim() ||
    (l.latitude != null && l.longitude != null ? `https://www.google.com/maps?q=${l.latitude},${l.longitude}` : '');

  $: scoreLine = [
    l.romantic_rating != null ? $t('accommodation_detail.score_couples', { score: l.romantic_rating }) : '',
    l.family_rating != null ? $t('accommodation_detail.score_families', { score: l.family_rating }) : ''
  ].filter(Boolean).join(' · ');
  $: accessText =
    accessibilityLabel(l) || (l.wheelchair_accessible === true ? $t('accommodation_detail.step_free') : '');
  $: suitsRows = rows([
    bestFor.length ? { label: $t('common.best_for'), value: bestFor.join(' · ') } : null,
    childPolicy ? { label: $t('form.children'), value: childPolicy } : null,
    settingTags.length ? { label: $t('accommodation_detail.setting'), value: settingTags.join(' · ') } : null,
    bestMonths.length ? { label: $t('accommodation_detail.when_to_go'), value: bestMonths.join(' · ') } : null,
    accessText ? { label: $t('accommodation_detail.accessibility'), value: accessText } : null,
    scoreLine ? { label: $t('accommodation_detail.our_scores'), value: scoreLine } : null
  ]);

  // 'Not available' and 'No reliable power' render on purpose — saying so plainly is the point.
  $: practicalRows = rows([
    electricityLabel(l) ? { label: $t('accommodation_detail.power'), value: electricityLabel(l) } : null,
    wifiLabel(l) ? { label: $t('accommodation_detail.wifi'), value: wifiLabel(l) } : null,
    (l.mobile_networks ?? []).length ? { label: $t('accommodation_detail.mobile_signal'), value: (l.mobile_networks ?? []).join(' · ') } : null
  ]);

  $: hasOverview = Boolean((l.description ?? '').trim() || (l.why_we_recommend ?? '').trim() || highlights.length);
  $: nearest = data.nearestAirstrip ?? null;
  $: hasWhere = Boolean(placeLine || whereRows.length || nearest || (l.arrival_instructions ?? '').trim() || mapHref || (l.website_url ?? '').trim());
  $: hasPractical = Boolean(practicalRows.length || (l.traveler_notes ?? '').trim());
  $: stays = data.staysHere ?? [];
  $: nearby = data.safaris ?? [];
  $: travelStyles = data.travelStyles ?? [];
  $: faqs = data.faqs ?? [];
  // Marked up here: only the questions attached to this property (ownedFaqs).
  $: ownFaqPairs = faqPairs(ownedFaqs(faqs, { type: 'lodges', id: l.id }));
  $: destinationName = l.destinations?.name ?? '';

  $: planHref = $lh(`/plan-my-trip?lodge=${encodeURIComponent(l.slug)}`);
  $: shortlistItem = {
    kind: 'lodge' as const,
    slug: l.slug, title: l.name, image_url: heroUrl,
    destination: destinationName || undefined, price_from: l.show_rates_publicly === true ? l.price_per_night_from ?? undefined : undefined, currency: l.currency
  };

  // ── Section bar ─────────────────────────────────────────────────────────
  $: nav = [
    hasOverview && { id: 'overview', label: $t('common.overview') },
    galleryImages.length && { id: 'photos', label: $t('accommodation_detail.nav_photos') },
    rooms.length && { id: 'rooms', label: $t('accommodation_detail.nav_rooms') },
    hasWhere && { id: 'location', label: $t('accommodation_detail.nav_location') },
    suitsRows.length && { id: 'suits', label: $t('accommodation_detail.who_it_suits') },
    hasPractical && { id: 'good-to-know', label: $t('common.good_to_know') },
    inclusions.length && { id: 'included', label: $t('common.whats_included') },
    rates.length && { id: 'rates', label: $t('accommodation_detail.nav_rates') },
    faqs.length && { id: 'faqs', label: $t('accommodation_detail.nav_faqs') },
    { id: 'safari-itineraries', label: $t('nav.itineraries') }
  ].filter(Boolean) as { id: string; label: string }[];

  let active = '';
  let navBar: HTMLElement;
  onMount(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.33;
      let current = '';
      for (const n of nav) {
        const el = document.getElementById(n.id);
        if (el && el.getBoundingClientRect().top <= line) current = n.id;
      }
      if (current === active) return;
      active = current;
      const link = navBar?.querySelector<HTMLElement>(`[data-nav="${active}"]`);
      if (link && navBar) navBar.scrollTo({ left: link.offsetLeft - navBar.clientWidth / 2 + link.clientWidth / 2, behavior: 'smooth' });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  });

  $: seo = accommodationSeo(l);
  $: origin = (SITE_URL || $page.url.origin).replace(/\/$/, '');
  $: schema = accommodationStructuredData(l, origin);
</script>

<JsonLd data={schema} />
{#if ownFaqPairs.length}<JsonLd data={faqLd(ownFaqPairs)} />{/if}
<JsonLd data={breadcrumbLd(origin, [{ name: 'Home', path: '/' }, { name: 'Accommodation', path: '/accommodation' }, { name: l.name, path: '/accommodation/' + l.slug }])} />

{#snippet heading(eyebrow: string, title: string, dark = false)}
  <p class={`eyebrow ${dark ? 'text-emnel-gold' : 'text-clay'}`}>{eyebrow}</p>
  <h2 class={`type-h2 mt-4 ${dark ? 'text-white' : 'text-heading'}`}>{title}</h2>
{/snippet}

{#snippet factList(list: Row[])}
  <dl class="divide-y divide-ink/10 border-y border-ink/10">
    {#each list as row (row.label)}
      <div class="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-8">
        <dt class="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink/45 sm:pt-1">{row.label}</dt>
        <dd class="text-base leading-[1.75] text-ink/80">{row.value}</dd>
      </div>
    {/each}
  </dl>
{/snippet}

<section class="bg-deep-green text-white">
  <div class="container-shell pb-10 pt-24 md:pb-14 md:pt-28">
    <nav class="mb-7 flex flex-wrap items-center gap-2 text-xs text-white/65" aria-label={$t('a11y.breadcrumb')}>
      <a href={$lh('/')}>{$t('nav.home')}</a><ChevronRight size={12} /><a href={$lh('/accommodation')}>{$t('accommodation_detail.breadcrumb_accommodation')}</a><ChevronRight size={12} /><span aria-current="page" class="text-white">{l.name}</span>
    </nav>
    <div class="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
      <div>
        <p class="eyebrow text-emnel-gold">{typeLabel(l)} · {levelLabel(l)}</p>
        <h1 class="type-h1 mt-4 break-words">{l.name}</h1>
        {#if placeLine}<p class="mt-4 flex items-start gap-2 text-sm text-white/70"><MapPin size={16} class="shrink-0 text-emnel-gold" />{placeLine}</p>{/if}
        {#if l.short_description}<p class="type-lead mt-5 max-w-xl text-white/80">{toMetaText(l.short_description, 500)}</p>{/if}
        <div class="mt-7 flex flex-wrap items-center gap-3">
          <a class="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-emnel-gold px-5 text-sm font-semibold text-deep-green" href={planHref}>{$t('accommodation_detail.plan_a_stay')} <ArrowRight size={16} /></a>
          <ShortlistButton item={shortlistItem} variant="full" />
        </div>
        <a href="#safari-itineraries" class="mt-5 inline-block text-xs font-semibold text-white/75 underline underline-offset-4">{$t('accommodation_detail.explore_itineraries')}</a>
      </div>
      {#if heroUrl}
        <div class="relative aspect-[4/3] overflow-hidden rounded-lg">
          {#if mobileHero}<div class="md:hidden"><ResponsiveImage src={mobileHero} alt={l.name} width={900} sizes="100vw" eager priority imgClass="absolute inset-0 h-full w-full object-cover" /></div>{/if}
          <div class={mobileHero ? 'hidden h-full md:block' : 'h-full'}><ResponsiveImage src={heroFromRecord ? origUrl(l, 'hero_image_url', 'image_url') : heroUrl} fallbackSrc={heroUrl} alt={l.name} width={1200} sizes="(min-width:1024px) 50vw, 100vw" eager priority imgClass="h-full w-full object-cover" /></div>
          {#if galleryImages.length}<a class="absolute bottom-4 right-4 rounded-md bg-surface px-4 py-2.5 text-xs font-semibold text-forest" href="#photos">{$t('accommodation_detail.view_all_photos', { n: galleryImages.length + 1 })}</a>{/if}
        </div>
      {/if}
    </div>
    {#if heroFacts.length}<dl class="mt-8 grid grid-cols-2 gap-5 border-t border-white/15 pt-6 lg:grid-cols-4">{#each heroFacts as fact}<div><dt class="text-[10px] font-semibold uppercase tracking-widest text-white/50">{fact.label}</dt><dd class="mt-2 text-sm leading-[1.6] text-white/90">{fact.value}</dd></div>{/each}</dl>{/if}
  </div>
</section>

<!-- ── section bar ─────────────────────────────────────────────────────────── -->
{#if nav.length > 2}
  <div class="sticky top-[var(--nav-h,70px)] z-30 border-b border-ink/10 bg-canvas/90 backdrop-blur-md">
    <div class="container-shell flex items-center gap-4">
      <nav bind:this={navBar} class="no-scrollbar -mx-3.5 flex min-w-0 flex-1 overflow-x-auto" aria-label={$t('common.on_this_page')}>
        {#each nav as item (item.id)}
          <a
            data-nav={item.id}
            aria-current={active === item.id ? 'location' : undefined}
            href={`#${item.id}`}
            class={`relative shrink-0 whitespace-nowrap px-3.5 py-4 text-[13px] font-medium transition ${active === item.id ? 'text-heading' : 'text-ink/50 hover:text-heading'}`}
          >
            {item.label}
            <span class={`absolute inset-x-3.5 bottom-0 h-0.5 bg-emnel-gold transition-opacity ${active === item.id ? 'opacity-100' : 'opacity-0'}`}></span>
          </a>
        {/each}
      </nav>
      <a class="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap bg-deep-green px-4 text-[12px] font-semibold text-white transition hover:bg-forest lg:inline-flex" href={planHref}>
        {$t('accommodation_detail.plan_this_stay')} <ArrowRight size={14} />
      </a>
    </div>
  </div>
{/if}

<!-- ── overview ────────────────────────────────────────────────────────────── -->
{#if hasOverview}
  <section id="overview" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] bg-canvas py-12 md:py-16">
    <div class="container-shell grid gap-10 lg:grid-cols-12 lg:gap-16" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="lg:col-span-5">
        {@render heading($t('accommodation_detail.the_property'), $t('accommodation_detail.what_it_is_like'))}
        {#if (l.why_we_recommend ?? '').trim()}
          <p class="type-lead mt-10 border-l-2 border-emnel-gold pl-6 italic text-heading">
            {toMetaText(l.why_we_recommend, 5000)}
          </p>
          <p class="eyebrow mt-3 pl-6 text-ink/45">{$t('accommodation_detail.why_we_recommend')}</p>
        {/if}
      </div>
      <div class="lg:col-span-7 lg:pt-2">
        {#if (l.description ?? '').trim()}
          <RichText value={l.description} className="max-w-[68ch] text-base leading-[1.75] text-ink/75" />
        {/if}
        {#if highlights.length}
          <p class={`eyebrow text-heading ${(l.description ?? '').trim() ? 'mt-10' : ''}`}>{$t('accommodation_detail.what_stands_out')}</p>
          <ul class="mt-4 divide-y divide-ink/10 border-y border-ink/10">
            {#each highlights as h (h.id ?? h.title)}
              <li class="flex gap-3 py-3.5 text-base leading-[1.75] text-ink/80"><Check class="mt-1.5 h-4 w-4 shrink-0 text-clay" strokeWidth={2.4} />{h.title}</li>
            {/each}
          </ul>
        {/if}
      </div>
    </div>
  </section>
{/if}

<!-- ── photographs ─────────────────────────────────────────────────────────── -->
{#if galleryImages.length}
  <section id="photos" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] border-t border-ink/10 bg-canvas py-12 md:py-16">
    <div class="container-shell" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="max-w-3xl">{@render heading($t('accommodation_detail.photographs'), $t('accommodation_detail.inside_name', { name: l.name }))}</div>
        <p class="text-sm text-ink/50">{$t('accommodation_detail.photos_count', { count: galleryImages.length + (heroUrl ? 1 : 0) })}</p>
      </div>
      <div class="mt-7 md:mt-9">
        <LodgeGallery images={galleryImages} propertyName={l.name} />
      </div>
    </div>
  </section>
{/if}

<!-- ── rooms ───────────────────────────────────────────────────────────────── -->
{#if rooms.length}
  <section id="rooms" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] border-t border-ink/10 bg-canvas py-12 md:py-16">
    <div class="container-shell" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="max-w-3xl">{@render heading($t('accommodation_detail.where_you_sleep'), rooms.length === 1 ? $t('accommodation_detail.the_room') : $t('accommodation_detail.the_rooms'))}</div>
      <div class="mt-8 grid gap-10 md:mt-10 md:gap-14">
        {#each rooms as room, n (room.id)}
          <article class="grid items-start gap-8 lg:grid-cols-12 lg:gap-14">
            {#if room.image}
              <div class={`aspect-[4/3] overflow-hidden bg-ink/5 lg:col-span-6 ${n % 2 ? 'lg:order-2' : ''}`}>
                <ResponsiveImage
                  src={room.image.image_url ?? ''}
                  alt={room.image.alt_text || room.image.caption || room.name}
                  sizes="(min-width:1024px) 50vw, 100vw"
                  width={1100}
                  imgClass="h-full w-full object-cover"
                />
              </div>
            {/if}
            <div class={room.image ? 'lg:col-span-6' : 'lg:col-span-12'}>
              {#if room.type}<p class="eyebrow text-clay">{room.type}</p>{/if}
              <h3 class="type-h3 mt-2 text-heading">{room.name}</h3>
              {#if room.description}<p class="mt-4 max-w-[62ch] text-base leading-[1.75] text-ink/70">{room.description}</p>{/if}
              {#if room.facts.length}
                <dl class="mt-8 divide-y divide-ink/10 border-y border-ink/10">
                  {#each room.facts as fact (fact.label)}
                    <div class="grid gap-1 py-3.5 sm:grid-cols-[130px_1fr] sm:gap-6">
                      <dt class="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink/45 sm:pt-1">{fact.label}</dt>
                      <dd class="text-sm leading-[1.6] text-ink/75">{fact.value}</dd>
                    </div>
                  {/each}
                </dl>
              {/if}
            </div>
          </article>
        {/each}
      </div>
    </div>
  </section>
{/if}

<!-- ── where it is & getting there ────────────────────────────────────────── -->
{#if hasWhere}
  <section id="location" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] bg-linen/45 py-12 md:py-16">
    <div class="container-shell grid gap-10 lg:grid-cols-12 lg:gap-16" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="lg:col-span-4">
        {@render heading($t('accommodation_detail.nav_location'), $t('accommodation_detail.where_and_arrive'))}
        {#if placeLine}
          <p class="mt-6 flex items-start gap-2 text-base leading-[1.75] text-ink/70"><MapPin size={16} class="mt-1 shrink-0 text-clay" />{placeLine}</p>
        {/if}
        <div class="mt-6 flex flex-col items-start gap-3">
          {#if mapHref}
            <!-- A link, never an iframe: no third-party map embed on this page. -->
            <a class="inline-flex items-center gap-2 border-b border-deep-green/30 pb-1 text-sm font-semibold text-deep-green transition hover:border-deep-green" href={mapHref} target="_blank" rel="noopener noreferrer">
              {$t('accommodation_detail.open_maps')} <ExternalLink size={14} />
            </a>
          {/if}
          {#if (l.website_url ?? '').trim()}
            <a class="inline-flex items-center gap-2 border-b border-deep-green/30 pb-1 text-sm font-semibold text-deep-green transition hover:border-deep-green" href={l.website_url} target="_blank" rel="noopener noreferrer">
              {$t('accommodation_detail.official_website')} <ExternalLink size={14} />
            </a>
          {/if}
          {#if data.destinationLive && l.destinations?.slug}
            <a class="inline-flex items-center gap-2 border-b border-deep-green/30 pb-1 text-sm font-semibold text-deep-green transition hover:border-deep-green" href={$lh(canonicalHref(`/destinations/${l.destinations.slug}`))}>
              {$t('accommodation_detail.about_destination', { name: destinationName })} <ArrowRight size={14} />
            </a>
          {/if}
        </div>
      </div>
      <div class="lg:col-span-8">
        {#if whereRows.length}{@render factList(whereRows)}{/if}
        {#if nearest}
          <p class={`text-base leading-[1.75] text-ink/70 ${whereRows.length ? 'mt-6' : ''}`}>
            <span class="font-semibold text-heading">{$t('accommodation_detail.nearest_airstrip')}</span>
            {airstripLabel(nearest)}{#if nearest.route.flight_time && nearest.route.from},
              <a class="font-semibold text-forest transition hover:text-heading" href={$lh(routePath(nearest.route.slug))}>{$t('accommodation_detail.flight_time_from', { time: nearest.route.flight_time, from: nearest.route.from })}</a>{/if}{#if nearest.drive_time}{$t('accommodation_detail.then_by_road', { time: nearest.drive_time })}{/if}.
          </p>
        {/if}
        {#if (l.arrival_instructions ?? '').trim()}
          <div class={whereRows.length ? 'mt-8' : ''}>
            <p class="eyebrow text-heading">{$t('accommodation_detail.arriving')}</p>
            <p class="mt-3 max-w-[68ch] whitespace-pre-line text-base leading-[1.75] text-ink/70">{l.arrival_instructions}</p>
          </div>
        {/if}
      </div>
    </div>
  </section>
{/if}

<!-- ── who it suits ────────────────────────────────────────────────────────── -->
{#if suitsRows.length}
  <section id="suits" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] bg-canvas py-12 md:py-16">
    <div class="container-shell grid gap-10 lg:grid-cols-12 lg:gap-16" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="lg:col-span-4">{@render heading($t('accommodation_detail.who_it_suits'), $t('accommodation_detail.is_it_right'))}</div>
      <div class="lg:col-span-8">{@render factList(suitsRows)}</div>
    </div>
  </section>
{/if}

<!-- ── good to know ────────────────────────────────────────────────────────── -->
{#if hasPractical}
  <section id="good-to-know" class={`scroll-mt-[calc(var(--nav-h,70px)+56px)] bg-canvas py-12 md:py-16 ${suitsRows.length ? 'border-t border-ink/10' : ''}`}>
    <div class="container-shell grid gap-10 lg:grid-cols-12 lg:gap-16" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="lg:col-span-4">
        {@render heading($t('common.good_to_know'), $t('accommodation_detail.practical_detail'))}
        <p class="mt-6 max-w-[34ch] text-base leading-[1.75] text-ink/60">{$t('accommodation_detail.phone_first')}</p>
      </div>
      <div class="lg:col-span-8">
        {#if practicalRows.length}{@render factList(practicalRows)}{/if}
        {#if (l.traveler_notes ?? '').trim()}
          <div class={practicalRows.length ? 'mt-8' : ''}>
            <p class="eyebrow text-heading">{$t('accommodation_detail.before_you_go')}</p>
            <p class="mt-3 max-w-[68ch] whitespace-pre-line text-base leading-[1.75] text-ink/70">{l.traveler_notes}</p>
          </div>
        {/if}
      </div>
    </div>
  </section>
{/if}

<!-- ── what is included ────────────────────────────────────────────────────── -->
{#if inclusions.length}
  <section id="included" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] border-t border-ink/10 bg-canvas py-12 md:py-16">
    <div class="container-shell grid gap-10 lg:grid-cols-12 lg:gap-16" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="lg:col-span-4">{@render heading($t('accommodation_detail.a_night_here'), $t('common.whats_included'))}</div>
      <div class="grid gap-10 sm:grid-cols-2 lg:col-span-8">
        {#if included.length}
          <div>
            <p class="eyebrow text-heading">{$t('common.included')}</p>
            <ul class="mt-5 divide-y divide-ink/10 border-t border-ink/10">
              {#each included as item, k (k)}
                <li class="flex gap-3 py-3 text-base leading-[1.75] text-ink/75"><Check class="mt-1 h-4 w-4 shrink-0 text-clay" strokeWidth={2.4} />{item}</li>
              {/each}
            </ul>
          </div>
        {/if}
        {#if excluded.length}
          <div>
            <p class="eyebrow text-ink/50">{$t('common.not_included')}</p>
            <ul class="mt-5 divide-y divide-ink/10 border-t border-ink/10">
              {#each excluded as item, k (k)}
                <li class="flex gap-3 py-3 text-base leading-[1.75] text-ink/55"><Minus class="mt-1 h-4 w-4 shrink-0 text-ink/30" strokeWidth={2.4} />{item}</li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    </div>
  </section>
{/if}

<!-- ── rates (only when the property publishes them) ──────────────────────── -->
{#if rates.length}
  <section id="rates" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] bg-linen/45 py-12 md:py-16">
    <div class="container-shell grid gap-10 lg:grid-cols-12 lg:gap-16" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="lg:col-span-4">
        {@render heading($t('accommodation_detail.nav_rates'), $t('accommodation_detail.what_a_night_costs'))}
        <p class="mt-6 max-w-[34ch] text-base leading-[1.75] text-ink/60">{$t('accommodation_detail.rates_note')}</p>
      </div>
      <div class="lg:col-span-8">
        <div class="divide-y divide-ink/10 border-y border-ink/10">
          {#each rates as rate, k (k)}
            <div class="grid gap-2 py-5 sm:grid-cols-[200px_1fr] sm:gap-8">
              <div>
                <p class="font-serif text-[20px] leading-snug text-heading">{rate.season}</p>
                {#if rate.dates}<p class="mt-1 text-sm text-ink/50">{rate.dates}</p>{/if}
              </div>
              <div>
                {#if rate.prices}<p class="text-base leading-[1.75] text-ink/80">{rate.prices}</p>{/if}
                {#if rate.terms}<p class="text-sm leading-[1.6] text-ink/55">{rate.terms}</p>{/if}
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>
  </section>
{/if}

<!-- ── questions ───────────────────────────────────────────────────────────── -->
{#if faqs.length}
  <section id="faqs" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] border-t border-ink/10 bg-canvas py-12 md:py-16">
    <div class="container-shell grid gap-10 lg:grid-cols-12 lg:gap-16" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="lg:col-span-4">{@render heading($t('accommodation_detail.questions'), $t('accommodation_detail.questions_answered', { name: l.name }))}</div>
      <div class="lg:col-span-8"><FAQAccordion {faqs} /></div>
    </div>
  </section>
{/if}

<!-- ── itineraries ──────────────────────────────────────────────────────────
     Always here, so "See safari itineraries" never leaves the page. Trips that
     sleep here (an itinerary day picked this property) come first; trips whose
     destination is this property's destination follow; otherwise an honest
     note and a way to have one built. -->
<section id="safari-itineraries" class="scroll-mt-[calc(var(--nav-h,70px)+56px)] bg-linen/45 py-12 md:py-16">
  <div class="container-shell" use:fadeUpOnScroll={{ y: 14 }}>
    <div class="max-w-3xl">
      {@render heading($t('nav.itineraries'), stays.length ? $t('accommodation_detail.safaris_stay_at', { name: l.name }) : nearby.length ? $t('accommodation_detail.safaris_through', { place: destinationName || $t('accommodation_detail.this_area') }) : $t('accommodation_detail.safaris_with', { name: l.name }))}
    </div>

    {#if stays.length}
      <p class="mt-5 max-w-[60ch] text-base leading-[1.75] text-ink/65">{$t('accommodation_detail.night_built_in')}</p>
      <div class="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ y: 18, stagger: 0.06 }}>
        {#each stays as tour (tour.id)}<TourCardRich {tour} ctaLabel={$t('accommodation_detail.view_itinerary')} />{/each}
      </div>
    {/if}

    {#if nearby.length}
      {#if stays.length}
        <p class="eyebrow mt-16 text-heading">{$t('accommodation_detail.also_through', { place: destinationName || $t('accommodation_detail.this_area') })}</p>
      {:else}
        <p class="mt-5 max-w-[60ch] text-base leading-[1.75] text-ink/65">{$t('accommodation_detail.routes_explore', { place: destinationName || $t('accommodation_detail.same_area'), name: l.name })}</p>
      {/if}
      <div class={`grid gap-6 md:grid-cols-2 lg:grid-cols-3 ${stays.length ? 'mt-6' : 'mt-10'}`} use:staggeredCardReveal={{ y: 18, stagger: 0.06 }}>
        {#each nearby as tour (tour.id)}<TourCardRich {tour} ctaLabel={$t('accommodation_detail.view_itinerary')} />{/each}
      </div>
    {/if}

    {#if !stays.length && !nearby.length}
      <div class="mt-10 flex flex-col gap-6 border-y border-emnel-gold/40 py-8 md:flex-row md:items-center md:justify-between md:gap-12">
        <div class="max-w-2xl">
          <p class="font-serif text-[24px] font-light leading-tight text-heading md:text-[28px]">{$t('accommodation_detail.no_itinerary')}</p>
          <p class="mt-2 text-base leading-[1.75] text-ink/65">{$t('accommodation_detail.build_one', { name: l.name })}</p>
        </div>
        <a class="inline-flex h-12 shrink-0 items-center justify-center gap-2 bg-deep-green px-7 text-sm font-semibold text-white transition hover:bg-forest" href={planHref}>
          {$t('accommodation_detail.plan_around_stay')} <ArrowRight size={16} />
        </a>
      </div>
    {/if}

    <!-- The travel styles this stay belongs to (picked in a style's price tiers,
         on one of its itineraries, or in the migration's seasonal areas). -->
    {#if travelStyles.length}
      <div class="mt-14 border-t border-ink/10 pt-8">
        <p class="eyebrow text-clay">{$t('nav.travel_styles')}</p>
        <p class="mt-3 max-w-[60ch] text-base leading-[1.75] text-ink/65">{$t('accommodation_detail.ways_of_travelling', { name: l.name })}</p>
        <ul class="mt-5 flex flex-wrap gap-3">
          {#each travelStyles as style (style.slug)}
            <li>
              <a class="inline-flex min-h-11 items-center gap-2 border border-ink/15 px-5 py-2 text-sm font-semibold text-deep-green transition hover:border-deep-green" href={$lh(`/travel-styles/${style.slug}`)}>
                {style.name} <ArrowRight size={14} />
              </a>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>
</section>

<!-- ── other stays ─────────────────────────────────────────────────────────── -->
{#if data.relatedLodges.length}
  <section class="bg-canvas py-12 md:py-16">
    <div class="container-shell" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="flex flex-wrap items-end justify-between gap-6">
        <div class="max-w-3xl">{@render heading($t('accommodation_detail.similar_lodges'), $t('accommodation_detail.similar_stays_in', { place: destinationName || $t('accommodation_detail.this_area') }))}</div>
        <a class="inline-flex items-center gap-2 border-b border-deep-green/30 pb-1 text-sm font-semibold text-deep-green transition hover:border-deep-green" href={$lh('/accommodation')}>
          {$t('nav.all_accommodation')} <ArrowRight size={14} />
        </a>
      </div>
      <div class="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ y: 18, stagger: 0.06 }}>
        {#each data.relatedLodges as rl (rl.id)}<LodgeCard lodge={rl} />{/each}
      </div>
    </div>
  </section>
{/if}

<!-- ── closing band ────────────────────────────────────────────────────────── -->
<FinalCtaSection
  eyebrow={$t('accommodation_detail.cta_eyebrow')}
  title={$t('accommodation_detail.cta_title')}
  subtitle={$t('accommodation_detail.cta_subtitle')}
  primaryLabel={$t('cta.plan_my_safari')}
  primaryHref={planHref}
  secondaryLabel={$t('accommodation_detail.browse_all_stays')}
  secondaryHref={$lh('/accommodation')}
/>

<style>
  .no-scrollbar {
    scrollbar-width: none;
  }
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
</style>
