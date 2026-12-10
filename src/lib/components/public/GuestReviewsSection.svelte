<script lang="ts">
  import { t, lh, quoted } from '$lib/i18n/ui';
  import { ArrowRight, Star } from '@lucide/svelte';
  import { fadeUpOnScroll, staggeredCardReveal } from '$lib/animations';
  import type { Testimonial } from '$lib/types';

  type Review = {
    name: string;
    country: string;
    message: string;
    label: string;
    rating: number;
    translated: boolean;
  };

  export let eyebrow: string | undefined = undefined;
  export let title: string | undefined = undefined;
  export let accentTitle: string | undefined = undefined;
  export let subtitle: string | undefined = undefined;
  export let quote: string | undefined = undefined;
  export let ctaLabel: string | undefined = undefined;
  export let ctaHref = '/plan-my-trip';
  export let testimonials: Testimonial[] = [];

  const toReview = (testimonial: Testimonial): Review => ({
    name: testimonial.client_name,
    country: testimonial.client_country ?? $t('guest_reviews.guest'),
    message: testimonial.message,
    label: testimonial.tours?.title ?? $t('guest_reviews.default_label'),
    // Only the guest's own star rating; a review without one shows no stars.
    rating: Number.isInteger(Number(testimonial.rating)) && Number(testimonial.rating) >= 1 && Number(testimonial.rating) <= 5 ? Number(testimonial.rating) : 0,
    translated: Boolean(testimonial.translated_from)
  });

  // Only ever real, approved testimonials. This used to top up with three
  // hardcoded example reviews whenever fewer than three real ones were passed,
  // which published invented guest quotes; the section now simply hides when
  // there is nothing genuine to show.
  $: reviews = testimonials.map(toReview).slice(0, 3);
  $: gridCols = reviews.length >= 3 ? 'lg:grid-cols-3' : reviews.length === 2 ? 'lg:grid-cols-2' : '';
</script>

{#if reviews.length}
<section class="bg-ivory py-16 text-ink md:py-24" use:fadeUpOnScroll={{ y: 14 }}>
  <div class="container-shell">
    <div class="max-w-[900px]">
      <p class="brand-eyebrow">{eyebrow ?? $t('guest_reviews.eyebrow')}</p>
      <h2 class="type-h2 mt-5 text-heading">
        {title ?? $t('guest_reviews.title')}
        <span class="block italic text-emnel-gold">{accentTitle ?? $t('guest_reviews.accent_title')}</span>
      </h2>
      <p class="mt-6 text-base leading-[1.75] font-medium text-ink/66">{subtitle ?? $t('guest_reviews.subtitle')}</p>
    </div>

    <div class="mt-14 border border-ink/10 bg-surface" use:staggeredCardReveal={{ selector: '.review-card', y: 16, stagger: 0.06 }}>
      <div class={`grid ${gridCols}`}>
        {#each reviews as review}
          <article class="review-card min-h-[430px] border-b border-ink/10 p-8 lg:border-b-0 lg:border-r lg:p-10">
            {#if review.rating}
              <div class="flex gap-1 text-emnel-gold" role="img" aria-label={$t('guest_reviews.star_review', { rating: review.rating })}>
                {#each Array(5) as _, i}
                  <Star size={18} fill={i < review.rating ? 'currentColor' : 'none'} strokeWidth={1.7} />
                {/each}
              </div>
            {/if}
            <blockquote class="mt-10 font-serif text-[22px] italic leading-[1.65] text-heading/88">{$quoted(review.message)}</blockquote>
            {#if review.translated}<p class="mt-4 text-[13px] font-medium text-ink/50">{$t('guest_reviews.translated_from_english')}</p>{/if}
            <div class="mt-10 border-t border-ink/10 pt-6">
              <p class="font-bold text-heading">{review.name}</p>
              <p class="mt-1 text-sm font-medium text-ink/62">{review.country}</p>
              <p class="mt-4 inline-flex bg-linen px-3 py-1.5 text-[13px] font-semibold leading-snug text-heading/80">{review.label}</p>
            </div>
          </article>
        {/each}
      </div>
      <div class="flex flex-col gap-6 bg-deep-green px-8 py-8 text-white md:flex-row md:items-center md:justify-between md:px-12">
        <p class="font-serif text-[22px] italic leading-8 text-white/72">{quote ?? $t('guest_reviews.quote')}</p>
        <a class="inline-flex h-[52px] items-center justify-center border border-emnel-gold px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-emnel-gold transition hover:bg-emnel-gold hover:text-deep-green" href={$lh(ctaHref)}>
          {ctaLabel ?? $t('guest_reviews.cta')}
          <ArrowRight size={16} strokeWidth={2.5} />
        </a>
      </div>
    </div>
  </div>
</section>
{/if}
