<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { ArrowRight, CalendarDays, MapPin } from '@lucide/svelte';
  import { fadeUpOnScroll, staggeredCardReveal } from '$lib/animations';
  import { trackEvent } from '$lib/analytics';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { isHtml, toPlainText } from '$lib/richtext';
  import { currency, formatUsd, type CurrencyStoreState } from '$lib/currency';
  import { tourTierLabel } from '$lib/tiers';
  import type { Tour } from '$lib/types';

  type ShowcaseCard = {
    id: string;
    eyebrow: string;
    title: string;
    description: string;
    href: string;
    image?: string;
    meta: string;
    price?: string;
    tags: string[];
  };

  export let eyebrow = '';
  export let title = '';
  export let accentTitle = '';
  export let content = '';
  export let ctaLabel = '';
  export let ctaHref = '/tours';
  export let tours: Tour[] = [];

  const money = (tour: Tour, cur: CurrencyStoreState, tr: typeof $t) => {
    if (!tour.price_from) return undefined;
    return tr('safari_showcase.from_price', { price: formatUsd(tour.price_from, cur) });
  };

  const toCard = (tour: Tour, cur: CurrencyStoreState, tr: typeof $t): ShowcaseCard => {
    const destination = tour.destinations?.name ?? tour.tour_categories?.name ?? tour.experience_type ?? tr('safari_showcase.private_safari');
    const duration = tour.duration_days ? tr('common.days', { count: tour.duration_days }) : tr('safari_showcase.tailor_made');
    const tags = [
      tour.experience_type,
      tourTierLabel(tour),
      ...(tour.highlights ?? [])
    ]
      .filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
      .slice(0, 3);

    return {
      id: tour.id,
      eyebrow: destination,
      title: tour.title,
      description: toPlainText(tour.short_description || tour.full_description) || tr('safari_showcase.description'),
      href: `/tours/${tour.slug}`,
      image: tour.main_image_url || tour.banner_image_url,
      meta: duration,
      price: money(tour, cur, tr),
      tags: tags.length ? tags : [tr('safari_showcase.private_safari'), tr('safari_showcase.local_planning')]
    };
  };

  $: tourCards = tours.map((tour) => toCard(tour, $currency, $t)).filter((card) => card.title && card.href);
  // Only genuine published tours supplied by the API. Never fill empty slots
  // with invented packages: fewer real routes is better than fabricated proof.
  $: cards = tourCards.slice(0, 6);

  // Desktop mosaic on four columns. Six tiles: a feature, two wide, two compact,
  // two wide. Five (the usual Featured set) would leave a hole after the last
  // wide tile, so five is the feature beside a 2×2 block of compact tiles.
  const SIX = ['lg:col-span-2 lg:row-span-2', 'lg:col-span-2', '', '', 'lg:col-span-2', 'lg:col-span-2'];
  const FIVE = ['lg:col-span-2 lg:row-span-2', '', '', '', ''];
  $: five = cards.length === 5;
  $: layout = five ? FIVE : SIX;
  // On two columns an odd count leaves the last tile alone; let it take the row.
  $: tileClass = (i: number) => `${layout[i] ?? ''} ${cards.length % 2 && i === cards.length - 1 ? 'md:col-span-2 lg:col-span-1' : ''}`;

  $: isCompact = (index: number) => (five ? index > 0 : index === 2 || index === 3);
</script>

<section class="bg-canvas text-ink pb-16 md:pb-24" use:fadeUpOnScroll={{ y: 12 }}>
  <!-- header stays within the readable container; the mosaic below goes full-bleed -->
  <div class="container-shell pt-16 md:pt-24">
    <div class="mb-10 flex flex-col gap-8 md:mb-12 md:flex-row md:items-end md:justify-between md:gap-12">
      <div class="max-w-[720px]">
        <p class="brand-eyebrow">{eyebrow || $t('safari_showcase.eyebrow')}</p>
        <h2 class="type-h2 mt-5 text-heading">
          {title || $t('safari_showcase.title')} <span class="italic text-emnel-gold">{accentTitle || $t('safari_showcase.accent_title')}</span>
        </h2>
        {#if isHtml(content)}
          <div class="cms-rich mt-6 text-base leading-[1.75] font-medium text-ink/70">{@html content}</div>
        {:else}
          <p class="mt-6 text-base leading-[1.75] font-medium text-ink/70">{content || $t('safari_showcase.content')}</p>
        {/if}
      </div>
      <a class="inline-flex shrink-0 items-center gap-2 pb-1 text-[12px] font-bold uppercase tracking-[0.18em] text-emnel-gold transition hover:text-heading" href={$lh(ctaHref)}>
        {ctaLabel || $t('safari_showcase.cta')}
        <ArrowRight size={15} strokeWidth={2.5} />
      </a>
    </div>
  </div>

  <div
    class="grid gap-px overflow-hidden border-y border-ink/10 bg-ink/10 md:grid-cols-2 lg:auto-rows-[340px] lg:grid-cols-4 xl:auto-rows-[380px]"
    use:staggeredCardReveal={{ selector: '.showcase-card', y: 18, stagger: 0.05 }}
  >
      {#each cards as card, i}
        <a
          class={`showcase-card group relative isolate min-h-[360px] overflow-hidden bg-midnight md:min-h-[320px] lg:min-h-0 ${tileClass(i)}`}
          href={$lh(card.href)}
          aria-label={$t('safari_showcase.explore_aria', { title: card.title })}
          on:click={() => trackEvent('tour_card_click', { tour_id: card.id, tour_title: card.title })}
        >
          {#if card.image}
            <ResponsiveImage
              imgClass="absolute inset-0 h-full w-full object-cover transition duration-[900ms] ease-out group-hover:scale-105"
              src={card.image}
              alt={card.title}
              width={i === 0 ? 2000 : 1100}
              sizes={isCompact(i) ? '(min-width:1024px) 25vw, (min-width:768px) 50vw, 100vw' : '(min-width:768px) 50vw, 100vw'}
              eager={i < 2}
              priority={i === 0}
            />
          {:else}
            <span class="absolute inset-0 bg-[linear-gradient(145deg,#153733_0%,#0f2a2a_48%,#4a3728_100%)]"></span>
          {/if}
          <span class="absolute inset-0 bg-[linear-gradient(180deg,rgba(28,26,22,0.38)_0%,rgba(28,26,22,0.62)_44%,rgba(28,26,22,0.95)_100%)]"></span>
          <span class="absolute inset-0 bg-[linear-gradient(90deg,rgba(28,26,22,0.66)_0%,rgba(28,26,22,0.18)_60%,rgba(28,26,22,0.30)_100%)]"></span>

          <div class={`relative z-10 flex h-full min-h-[inherit] flex-col justify-end p-5 sm:p-6 ${isCompact(i) ? 'lg:p-5 xl:p-6' : 'lg:p-7'}`}>
            <div class="mb-auto flex flex-wrap gap-2">
              <span class="inline-flex items-center gap-1.5 bg-deep-green/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur xl:text-[11px]">
                <MapPin size={12} strokeWidth={2.4} class="text-emnel-gold" /> {card.eyebrow}
              </span>
              <span class="inline-flex items-center gap-1.5 bg-emnel-gold/18 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emnel-gold backdrop-blur xl:text-[11px]">
                <CalendarDays size={12} strokeWidth={2.4} /> {card.meta}
              </span>
            </div>

            <div>
              <!-- The large feature tile carries an H3-step title; the other tiles are card titles. -->
              <h3 class={`text-white ${i === 0 ? 'type-h3' : 'type-card'}`}>
                {card.title}
              </h3>
              {#if !isCompact(i)}
                <p class={`mt-3 max-w-[900px] font-medium text-white/85 ${i === 0 ? 'line-clamp-3 text-base leading-[1.75]' : 'line-clamp-2 text-sm leading-[1.6]'}`}>
                  {card.description}
                </p>
              {/if}

              <div class={`${isCompact(i) ? 'mt-3' : 'mt-4'} flex flex-wrap items-center gap-2`}>
                {#each card.tags.slice(0, isCompact(i) ? 2 : 3) as tag}
                  <span class="border border-emnel-gold/40 bg-emnel-gold/10 px-2.5 py-1 text-[11px] font-semibold text-emnel-gold">
                    {tag}
                  </span>
                {/each}
              </div>

              <div class={`${isCompact(i) ? 'mt-4' : 'mt-5'} flex flex-wrap items-center justify-between gap-3`}>
                {#if card.price}
                  <span class="text-[11px] font-bold uppercase tracking-[0.14em] text-white/85 xl:text-[12px]">{card.price}</span>
                {/if}
                <span class="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-emnel-gold transition group-hover:text-white xl:text-[12px]">
                  {$t('safari_showcase.explore_safari')}
                  <ArrowRight size={15} strokeWidth={2.5} class="transition group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          </div>
        </a>
      {/each}
  </div>
</section>
