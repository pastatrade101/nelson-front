<script lang="ts">
  import { ArrowRight } from '@lucide/svelte';
  import { t, lh } from '$lib/i18n/ui';
  import { staggeredCardReveal } from '$lib/animations';
  import FinalCtaSection from '$lib/components/public/FinalCtaSection.svelte';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import SectionHeader from '$lib/components/public/SectionHeader.svelte';
  import { SITE_URL } from '$lib/config/env';
  import type { MarketPage } from '$lib/types';
  import type { PageData } from './$types';

  export let data: PageData;

  $: markets = (data.markets ?? []) as MarketPage[];

  const cardTitle = (m: MarketPage) => m.hero_title?.trim() || $t('safaris_page.card_title', { name: m.name });
  const cardBlurb = (m: MarketPage) => m.hero_subtitle?.trim() || m.meta_description?.trim() || '';

  const title = 'Tanzania Safaris by Departure Market | Emnel Adventures';
  const description =
    'Private Tanzania safaris planned around where you are flying from — routes, timings and pricing written for your market rather than translated from someone else’s.';

  // ItemList rather than a bare page: it tells search engines this is an index
  // of other pages, and names them, which is the whole point of the hub.
  $: itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Tanzania safaris by departure market',
    itemListElement: markets.map((m, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: cardTitle(m),
      ...(SITE_URL ? { url: `${SITE_URL}/safaris/${m.slug}` } : {})
    }))
  };
</script>

<JsonLd data={itemList} />

<section class="bg-deep-green text-white">
  <div class="container-shell py-14 md:py-20">
    <nav class="text-xs uppercase tracking-[0.2em] text-white/55" aria-label={$t('a11y.breadcrumb')}>
      <a href={$lh('/')} class="transition hover:text-emnel-gold">{$t('nav.home')}</a>
      <span class="px-2">/</span>
      <span class="text-emnel-gold">{$t('safaris_page.by_market')}</span>
    </nav>
    <h1 class="type-h1 mt-5 max-w-3xl">
      {$t('safaris_page.title')}
    </h1>
    <p class="type-lead mt-5 max-w-2xl text-white/75">
      {$t('safaris_page.lead')}
    </p>
  </div>
</section>

<section class="container-shell py-14">
  <SectionHeader
    eyebrow={$t('safaris_page.choose_eyebrow')}
    title={$t('safaris_page.choose_title')}
    description={$t('safaris_page.choose_description')}
  />

  <div class="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ y: 16, stagger: 0.06 }}>
    {#each markets as market (market.id)}
      <a
        href={$lh(`/safaris/${market.slug}`)}
        class="group flex flex-col bg-linen shadow-soft transition hover:shadow-lg"
      >
        {#if market.hero_image_url}
          <div class="aspect-[3/2] overflow-hidden">
            <ResponsiveImage
              src={market.hero_image_url}
              alt={cardTitle(market)}
              sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
              imgClass="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          </div>
        {/if}
        <div class="flex flex-1 flex-col p-6">
          {#if market.hero_eyebrow}
            <p class="eyebrow text-emnel-gold">{market.hero_eyebrow}</p>
          {/if}
          <h3 class="type-card mt-2 text-heading">{cardTitle(market)}</h3>
          {#if cardBlurb(market)}
            <p class="mt-3 flex-1 text-sm leading-[1.6] text-ink/75">{cardBlurb(market)}</p>
          {/if}
          <span class="mt-5 inline-flex items-center gap-2 text-sm font-medium text-deep-green">
            {$t('safaris_page.view_from', { name: market.name })}
            <ArrowRight class="h-4 w-4 transition group-hover:translate-x-1" />
          </span>
        </div>
      </a>
    {/each}
  </div>
</section>

<FinalCtaSection
  eyebrow={$t('safaris_page.cta_eyebrow')}
  title={$t('safaris_page.cta_title')}
  subtitle={$t('safaris_page.cta_subtitle')}
  primaryLabel={$t('cta.plan_my_safari')}
  primaryHref={$lh('/plan-my-trip')}
/>
