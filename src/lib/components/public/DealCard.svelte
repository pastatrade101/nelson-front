<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { ArrowRight, Clock } from '@lucide/svelte';
  import { tilt } from '$lib/animations';
  import { thumbUrl } from '$lib/img';
  import ShortlistButton from './ShortlistButton.svelte';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { currency, formatUsd } from '$lib/currency';
  import type { Tour } from '$lib/types';

  export let tour: Tour;
  export let index = 0;

  $: image = tour.main_image_url || tour.banner_image_url || '';
  // Offer badge derived from the tour's flags (admin-editable via those flags).
  $: badge = tour.is_featured ? $t('deal_card.best_value') : tour.is_popular ? $t('deal_card.popular') : index % 2 === 0 ? $t('deal_card.save_10') : $t('deal_card.special_offer');
  $: badgeTone = tour.is_featured
    ? 'bg-emnel-gold text-heading'
    : tour.is_popular
      ? 'bg-forest text-white'
      : 'bg-clay text-white';

  $: item = {
    slug: tour.slug,
    title: tour.title,
    image_url: tour.main_image_url,
    duration_days: tour.duration_days,
    price_from: tour.price_from,
    currency: tour.currency,
    destination: tour.destinations?.name
  };
</script>

<article class="group relative flex h-full flex-col overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_14px_40px_rgba(28,26,22,0.07)] transition-shadow duration-300 hover:shadow-[0_26px_60px_rgba(28,26,22,0.16)]" use:tilt={{ max: 5 }}>
  <a href={$lh(`/tours/${tour.slug}`)} class="relative block aspect-[4/3] overflow-hidden bg-skywash">
    {#if image}
      <ResponsiveImage
        imgClass="h-full w-full object-cover transition-transform duration-[800ms] ease-out group-hover:scale-110"
        src={image}
        fallbackSrc={thumbUrl(tour, 'main_image_url', 'banner_image_url')}
        alt={tour.title}
        width={800}
        sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
      />
    {/if}
    <span class="pointer-events-none absolute inset-0 bg-gradient-to-t from-deep-green/55 via-transparent to-transparent"></span>

    <!-- offer badge -->
    <span class={`absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide shadow-md ${badgeTone}`}>
      {badge}
    </span>

    <!-- duration -->
    {#if tour.duration_days}
      <span class="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-2.5 py-1 text-xs font-bold text-heading shadow backdrop-blur">
        <Clock size={13} strokeWidth={2.6} /> {$t('common.days', { count: tour.duration_days })}
      </span>
    {/if}

    <!-- shortlist -->
    <div class="absolute right-3 top-3">
      <ShortlistButton {item} />
    </div>
  </a>

  <div class="flex flex-1 flex-col p-5">
    {#if tour.destinations?.name}
      <p class="eyebrow text-clay">{tour.destinations.name}</p>
    {/if}
    <h3 class="type-card mt-1.5 text-ink">{tour.title}</h3>
    {#if tour.short_description}
      <p class="mt-2 line-clamp-2 text-sm leading-[1.6] text-ink/70">{tour.short_description}</p>
    {/if}

    <div class="mt-auto flex items-center justify-between gap-3 border-t border-ink/[0.08] pt-4">
      <p class="leading-tight">
        <span class="block text-[11px] font-medium uppercase tracking-wide text-ink/65">{$t('common.from')}</span>
        <span class="text-lg font-extrabold text-heading">{formatUsd(tour.price_from ?? 0, $currency)}</span>
        <span class="text-xs font-semibold text-ink/65"> {$t('deal_card.pp')}</span>
      </p>
      <a
        href={$lh(`/tours/${tour.slug}`)}
        class="inline-flex items-center gap-1.5 rounded-none bg-forest px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-deep-green"
      >
        {$t('deal_card.explore_deal')}
        <ArrowRight size={16} strokeWidth={2.6} class="transition-transform duration-300 group-hover:translate-x-0.5" />
      </a>
    </div>
  </div>
</article>
