<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  /**
   * Fly-in safaris: itineraries that use these flights, as compact picks that
   * link to each tour. Prices use the visitor's currency like everywhere else.
   */
  import { currency, formatUsd } from '$lib/currency';
  import { thumbUrl } from '$lib/img';
  import { tourTierLabel } from '$lib/tiers';
  import type { FlightTourCard } from '$lib/flights';
  import GuidePick from '../guide/GuidePick.svelte';

  export let tours: FlightTourCard[] = [];
  export let id = 'fly-in-safaris';
  export let title = '';
  export let intro = '';
  export let headingLevel: 2 | 3 = 2;

  const meta = (tr: FlightTourCard) =>
    [tr.duration_days ? `${$t('common.days', { count: tr.duration_days })}${tr.duration_nights ? ` · ${$t('common.nights', { count: tr.duration_nights })}` : ''}` : '', tourTierLabel(tr)]
      .filter(Boolean)
      .join(' · ');
</script>

{#if tours.length}
  <section {id} class="fly-in">
    <svelte:element this={`h${headingLevel}`} class={headingLevel === 2 ? 'type-h2 text-heading' : 'type-h3 text-heading'}>{title || $t('fly_in_tours.title')}</svelte:element>
    {#if intro}<p class="mt-3 max-w-[68ch] text-base leading-[1.75] text-ink/70">{intro}</p>{/if}
    <div class="mt-6 grid gap-3 md:grid-cols-2">
      {#each tours as tour (tour.id)}
        <GuidePick
          href={$lh(`/tours/${tour.slug}`)}
          title={tour.title}
          image={tour.main_image_url ?? tour.banner_image_url ?? ''}
          fallbackImage={thumbUrl(tour, 'main_image_url')}
          meta={meta(tour)}
          price={tour.price_from ? formatUsd(tour.price_from, $currency) : ''}
          priceNote={tour.price_from ? $t('fly_in_tours.pp') : ''}
        />
      {/each}
    </div>
  </section>
{/if}

<style>
  .fly-in { scroll-margin-top: calc(var(--nav-h, 64px) + 24px); }
</style>
