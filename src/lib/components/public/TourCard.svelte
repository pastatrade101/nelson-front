<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { trackEvent } from '$lib/analytics';
  import { thumbUrl } from '$lib/img';
  import { tilt } from '$lib/animations';
  import ShortlistButton from './ShortlistButton.svelte';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { currency, formatUsd } from '$lib/currency';
  import type { Tour } from '$lib/types';

  export let tour: Tour;

  $: item = {
    slug: tour.slug,
    title: tour.title,
    image_url: tour.main_image_url,
    duration_days: tour.duration_days,
    price_from: tour.price_from,
    currency: tour.currency,
    destination: (tour as unknown as { destinations?: { name?: string } }).destinations?.name
  };
</script>

<article class="group relative flex h-full flex-col overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_14px_40px_rgba(28,26,22,0.07)] transition-shadow duration-300 hover:shadow-[0_26px_60px_rgba(28,26,22,0.16)]" use:tilt={{ max: 5 }}>
  <div class="absolute right-3 top-3 z-10">
    <ShortlistButton {item} />
  </div>
  <a href={$lh(`/tours/${tour.slug}`)} class="flex h-full flex-col" on:click={() => trackEvent('tour_card_click', { tour_id: tour.id, tour_title: tour.title })}>
    <div class="aspect-[4/3] overflow-hidden bg-skywash">
      {#if tour.main_image_url}
        <ResponsiveImage
          src={tour.main_image_url}
          fallbackSrc={thumbUrl(tour, 'main_image_url')}
          alt={tour.title}
          width={700}
          sizes="(min-width:1024px) 360px, (min-width:640px) 50vw, 100vw"
          imgClass="h-full w-full object-cover transition-transform duration-[800ms] ease-out group-hover:scale-110"
        />
      {/if}
    </div>
    <div class="flex flex-1 flex-col p-5">
      <p class="text-sm font-semibold text-clay">{$t('common.days', { count: tour.duration_days ?? 1 })}</p>
      <h3 class="type-card mt-2 text-ink">{tour.title}</h3>
      <p class="mt-2 line-clamp-3 text-sm leading-[1.6] text-ink/70">{tour.short_description}</p>
      <div class="mt-auto flex items-center justify-between pt-5 text-sm">
        <span class="font-semibold text-forest">{$t('common.from')} {formatUsd(tour.price_from ?? 0, $currency)}</span>
        <span class="font-semibold text-ink">{$t('cta.view')}</span>
      </div>
    </div>
  </a>
</article>
