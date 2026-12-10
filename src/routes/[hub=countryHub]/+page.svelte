<script lang="ts">
  import { ArrowRight } from '@lucide/svelte';
  import { staggeredCardReveal } from '$lib/animations';
  import DestinationCard from '$lib/components/public/DestinationCard.svelte';
  import FinalCtaSection from '$lib/components/public/FinalCtaSection.svelte';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import SectionHeader from '$lib/components/public/SectionHeader.svelte';
  import TourCardRich from '$lib/components/public/TourCardRich.svelte';
  import TrustStrip from '$lib/components/public/TrustStrip.svelte';
  import { SITE_URL } from '$lib/config/env';
  import type { Destination, SafariEssential, Tour } from '$lib/types';
  import { t, lh } from '$lib/i18n/ui';
  import type { PageData } from './$types';

  export let data: PageData;

  $: country = data.country as string;
  $: destinations = (data.destinations ?? []) as Destination[];
  $: tours = (data.tours ?? []) as Tour[];
  $: essentials = (data.essentials ?? []) as SafariEssential[];

  // Ordered by the site's own notion of prominence, then trimmed — a hub routes
  // people onward, it is not a second catalogue.
  $: featuredTours = [...tours]
    .sort((a, b) => Number(b.is_featured ?? false) - Number(a.is_featured ?? false))
    .slice(0, 6);

  $: seoTitle = `${$t('hub_page.seo_title', { country })} | Emnel Adventures`;
  $: seoDescription = $t('hub_page.seo_description', { country, destinations: destinations.length, tours: tours.length });

  $: breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL || '/' },
      {
        '@type': 'ListItem',
        position: 2,
        name: `${country} Safaris`,
        ...(SITE_URL ? { item: `${SITE_URL}/${country.toLowerCase().replace(/\s+/g, '-')}-safaris` } : {})
      }
    ]
  };
</script>

<JsonLd data={breadcrumbs} />

<!-- Hero -->
<section class="bg-deep-green text-white">
  <div class="container-shell py-16 md:py-24">
    <nav class="text-xs uppercase tracking-[0.2em] text-white/55" aria-label={$t('a11y.breadcrumb')}>
      <a href={$lh('/')} class="transition hover:text-emnel-gold">{$t('nav.home')}</a>
      <span class="px-2">/</span>
      <span class="text-emnel-gold">{$t('hub_page.breadcrumb_name', { country })}</span>
    </nav>
    <h1 class="type-h1 mt-5 max-w-3xl">
      {$t('hub_page.seo_title', { country })}
    </h1>
    <p class="type-lead mt-6 max-w-2xl text-white/75">
      {$t('hub_page.hero_lead')}
    </p>
    <div class="mt-9 flex flex-wrap gap-4">
      <a
        href={$lh('/plan-my-trip')}
        class="inline-flex h-12 items-center bg-emnel-gold px-7 text-sm font-semibold text-ink transition hover:brightness-95"
      >
        {$t('cta.plan_my_safari')}
      </a>
      <a
        href={$lh('/tours')}
        class="inline-flex h-12 items-center border border-white/30 px-7 text-sm font-semibold text-white transition hover:bg-white/10"
      >
        {$t('hub_page.explore_itineraries')}
      </a>
    </div>
  </div>
</section>

<TrustStrip items={data.siteTrust ?? []} ratings={data.ratings ?? []} />

<!-- Destinations in this country -->
{#if destinations.length}
  <section class="container-shell py-16">
    <SectionHeader
      eyebrow={$t('hub_page.where_to_go')}
      title={$t('hub_page.parks_title', { country })}
      description={$t('hub_page.parks_desc', { country })}
    />
    <div class="mt-10 grid gap-6 md:grid-cols-3" use:staggeredCardReveal={{ y: 16, stagger: 0.06 }}>
      {#each destinations.slice(0, 9) as destination (destination.id)}
        <DestinationCard {destination} />
      {/each}
    </div>
    {#if destinations.length > 9}
      <div class="mt-8">
        <a href={$lh('/destinations')} class="inline-flex items-center gap-2 text-sm font-medium text-deep-green">
          {$t('nav.all_destinations')}
          <ArrowRight class="h-4 w-4" />
        </a>
      </div>
    {/if}
  </section>
{/if}

<!-- Itineraries -->
{#if featuredTours.length}
  <section class="bg-linen py-16">
    <div class="container-shell">
      <SectionHeader
        eyebrow={$t('nav.itineraries')}
        title={$t('hub_page.safaris_in', { country })}
        description={$t('hub_page.itineraries_desc')}
      />
      <div class="mt-10 grid gap-6 md:grid-cols-3" use:staggeredCardReveal={{ y: 16, stagger: 0.06 }}>
        {#each featuredTours as tour (tour.id)}
          <TourCardRich {tour} />
        {/each}
      </div>
      <div class="mt-8">
        <a href={$lh('/tours')} class="inline-flex items-center gap-2 text-sm font-medium text-deep-green">
          {$t('hub_page.see_all_itineraries')}
          <ArrowRight class="h-4 w-4" />
        </a>
      </div>
    </div>
  </section>
{/if}

<!-- Essentials, only once guides are actually published for this country -->
{#if essentials.length}
  <section class="container-shell py-16">
    <SectionHeader
      eyebrow={$t('hub_page.essentials_eyebrow')}
      title={$t('hub_page.before_you_decide')}
      description={$t('hub_page.essentials_desc', { country })}
    />
    <div class="mt-8 grid gap-4 md:grid-cols-2">
      {#each essentials.slice(0, 6) as guide (guide.id)}
        <a
          href={$lh(`/safari-essentials/${guide.slug}`)}
          class="group flex items-center justify-between border border-ink/10 bg-surface px-5 py-4 transition hover:border-emnel-gold/40"
        >
          <span class="font-medium text-ink">{guide.title}</span>
          <ArrowRight class="h-4 w-4 text-ink/40 transition group-hover:translate-x-1 group-hover:text-deep-green" />
        </a>
      {/each}
    </div>
  </section>
{/if}

<FinalCtaSection
  eyebrow={$t('hub_page.start_planning')}
  title={$t('hub_page.cta_title', { country })}
  subtitle={$t('hub_page.cta_subtitle')}
  primaryLabel={$t('cta.plan_my_safari')}
  primaryHref={$lh('/plan-my-trip')}
/>
