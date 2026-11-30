<script lang="ts">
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
  export let title = 'Which safaris use these flights?';
  export let intro = '';
  export let headingLevel: 2 | 3 = 2;

  const meta = (t: FlightTourCard) =>
    [t.duration_days ? `${t.duration_days} days${t.duration_nights ? ` · ${t.duration_nights} nights` : ''}` : '', tourTierLabel(t)]
      .filter(Boolean)
      .join(' · ');
</script>

{#if tours.length}
  <section {id} class="fly-in">
    <svelte:element this={`h${headingLevel}`} class={headingLevel === 2 ? 'type-h2 text-heading' : 'type-h3 text-heading'}>{title}</svelte:element>
    {#if intro}<p class="mt-3 max-w-[68ch] text-base leading-[1.75] text-ink/70">{intro}</p>{/if}
    <div class="mt-6 grid gap-3 md:grid-cols-2">
      {#each tours as tour (tour.id)}
        <GuidePick
          href={`/tours/${tour.slug}`}
          title={tour.title}
          image={tour.main_image_url ?? tour.banner_image_url ?? ''}
          fallbackImage={thumbUrl(tour, 'main_image_url')}
          meta={meta(tour)}
          price={tour.price_from ? formatUsd(tour.price_from, $currency) : ''}
          priceNote={tour.price_from ? 'pp' : ''}
        />
      {/each}
    </div>
  </section>
{/if}

<style>
  .fly-in { scroll-margin-top: calc(var(--nav-h, 64px) + 24px); }
</style>
