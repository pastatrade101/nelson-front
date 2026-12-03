<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { CalendarClock, MapPin, Users } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { currency, formatUsd } from '$lib/currency';
  import { origUrl, thumbUrl } from '$lib/img';
  import { revealHeading } from '$lib/animations';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import BookingForm from '$lib/components/public/BookingForm.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import type { Tour } from '$lib/types';

  let tour: Tour | null = null;
  let loading = true;
  let error = '';

  const rel = (value: unknown, key: string) => {
    if (Array.isArray(value)) return String((value[0] as Record<string, unknown> | undefined)?.[key] ?? '');
    if (value && typeof value === 'object') return String((value as Record<string, unknown>)[key] ?? '');
    return '';
  };

  $: destination = tour ? rel((tour as Record<string, unknown>).destinations, 'name') : '';
  $: heroImage = tour ? tour.main_image_url || tour.banner_image_url || '' : '';
  $: durationLabel = tour?.duration_days ? `${$t('common.days', { count: tour.duration_days })}${tour.duration_nights ? ` / ${$t('common.nights', { count: tour.duration_nights })}` : ''}` : '';

  onMount(async () => {
    const slug = $page.params.slug ?? '';
    try {
      const response = await api.tours.get(slug);
      tour = response.data ?? null;
    } catch (requestError) {
      error = requestError instanceof Error ? requestError.message : $t('booking_page.load_failed');
      tour = null;
    } finally {
      loading = false;
    }
  });
</script>
<svelte:head>
  <title>{tour ? `${$t('booking_page.seo_title_tour', { title: tour.title })} | Emnel Adventures` : `${$t('booking_page.seo_title')} | Emnel Adventures`}</title>
  <!-- A booking step is a private funnel page, not a search result. -->
  <meta name="robots" content="noindex,follow" />
</svelte:head>


{#if loading}
  <section class="container-shell py-20">
    <LoadingState message={$t('booking_page.loading')} />
  </section>
{:else if !tour}
  <section class="container-shell py-20">
    <ErrorState message={$t('booking_page.error')} />
  </section>
{:else}
<section class="container-shell grid items-start gap-10 py-12 lg:grid-cols-[0.85fr_1.15fr] lg:py-16">
  <!-- tour summary -->
  <aside class="lg:sticky lg:top-24">
    <p class="font-serif text-xl italic text-clay">{$t('booking_page.eyebrow')}</p>
    {#key tour.title}
      <h1 class="type-h1 mt-2 text-heading" use:revealHeading>{tour.title}</h1>
    {/key}

    <div class="mt-6 overflow-hidden rounded-2xl border border-ink/10 bg-surface shadow-soft">
      <div class="aspect-[16/10] bg-skywash">
        {#if heroImage}
          <ResponsiveImage
            src={origUrl(tour, 'main_image_url', 'banner_image_url')}
            fallbackSrc={thumbUrl(tour, 'main_image_url', 'banner_image_url')}
            alt={tour.title}
            imgClass="h-full w-full object-cover"
            width={900}
            sizes="(min-width:1024px) 40vw, 100vw"
            eager
          />
        {/if}
      </div>
      <div class="grid gap-3 p-5">
        <div class="flex flex-wrap gap-2 text-sm font-semibold text-ink/70">
          {#if destination}
            <span class="inline-flex items-center gap-1.5 rounded-full bg-sand/70 px-3 py-1"><MapPin size={14} class="text-forest" />{destination}</span>
          {/if}
          {#if durationLabel}
            <span class="inline-flex items-center gap-1.5 rounded-full bg-sand/70 px-3 py-1"><CalendarClock size={14} class="text-forest" />{durationLabel}</span>
          {/if}
          {#if tour.group_size}
            <span class="inline-flex items-center gap-1.5 rounded-full bg-sand/70 px-3 py-1"><Users size={14} class="text-forest" />{tour.group_size}</span>
          {/if}
        </div>

        {#if tour.short_description}
          <p class="text-sm leading-[1.6] text-ink/65">{tour.short_description}</p>
        {/if}

        {#if tour.price_from}
          <div class="mt-1 flex items-end justify-between border-t border-ink/10 pt-4">
            <span class="text-sm font-medium text-ink/70">{$t('common.from')}</span>
            <span class="text-2xl font-extrabold text-heading">{formatUsd(tour.price_from, $currency)}</span>
          </div>
        {/if}
      </div>
    </div>

    <p class="mt-4 text-sm leading-[1.6] text-ink/70">
      {$t('booking_page.no_charge')}
    </p>
  </aside>

  <!-- booking form -->
  <div>
    <!-- The form's panel title is an H3 (card step); this keeps the page's
         heading order H1 → H2 → H3 without a second visible title. -->
    <h2 class="type-h2 sr-only">{$t('cta.request_this_safari')}</h2>
    <BookingForm {tour} />
  </div>
</section>
{/if}
