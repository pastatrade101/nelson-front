<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { ArrowRight, Heart, Trash2 } from '@lucide/svelte';
  import { revealHeading } from '$lib/animations';
  import { clearShortlist, removeShortlist, shortlist } from '$lib/shortlist';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import { thumbUrl } from '$lib/img';

  $: items = $shortlist;
  /** Lodges open their property page; everything else (and older saves) is a tour. */
  const itemHref = (item: { kind?: string; slug: string }) =>
    item.kind === 'lodge' ? `/accommodation/${item.slug}` : `/tours/${item.slug}`;
</script>

<svelte:head>
  <title>{$t('shortlist_page.seo_title')} | Emnel Adventures</title>
  <meta name="description" content={$t('shortlist_page.seo_description')} />
</svelte:head>


<section class="container-shell py-12 md:py-16">
  <div class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <p class="font-serif text-xl italic text-clay">{$t('shortlist_page.eyebrow')}</p>
      <h1 class="type-h1 mt-2 text-heading" use:revealHeading>{$t('shortlist_page.title')}</h1>
      <p class="type-lead mt-2 text-ink/70">
        {$t('shortlist_page.saved_count', { count: items.length })} · {$t('shortlist_page.keep_note')}
      </p>
    </div>
    {#if items.length}
      <button class="text-sm font-semibold text-ink/70 transition hover:text-red-600" type="button" on:click={clearShortlist}>
        {$t('cta.clear_all')}
      </button>
    {/if}
  </div>

  {#if items.length}
    <div class="mt-8 grid gap-4">
      {#each items as item (item.slug)}
        <article class="flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-surface shadow-soft sm:flex-row">
          <a href={$lh(itemHref(item))} class="aspect-[16/10] w-full shrink-0 overflow-hidden bg-skywash sm:aspect-auto sm:w-48">
            {#if item.image_url}<ResponsiveImage src={item.image_url} fallbackSrc={thumbUrl(item, 'image_url')} imgClass="h-full w-full object-cover" alt={item.title} width={420} sizes="192px" />{/if}
          </a>
          <div class="flex flex-1 flex-col p-5">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
              {#if item.destination}<span class="text-clay">{item.destination}</span>{/if}
              {#if item.duration_days}<span class="text-ink/70">{$t('common.days', { count: item.duration_days })}</span>{/if}
              {#if item.price_from}<span class="text-ink/70">{$t('shortlist_page.from_lower')} <span class="text-heading">{item.currency ?? 'USD'} {item.price_from.toLocaleString()}</span>{item.kind === 'lodge' ? $t('shortlist_page.per_night') : ''}</span>{/if}
            </div>
            <a href={$lh(itemHref(item))} class="mt-1 text-lg font-extrabold text-heading hover:underline">{item.title}</a>
            <div class="mt-auto flex flex-wrap items-center gap-2.5 pt-4">
              <a class="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emnel-gold px-4 text-sm font-bold text-heading transition hover:brightness-105" href={$lh(item.kind === 'lodge' ? `/plan-my-trip?lodge=${item.slug}` : `/plan-my-trip?tour=${item.slug}`)}>
                {item.kind === 'lodge' ? $t('shortlist_page.plan_around_stay') : $t('shortlist_page.plan_this_trip')}
              </a>
              <a class="inline-flex h-10 items-center justify-center rounded-xl border border-ink/15 bg-surface px-4 text-sm font-semibold text-ink/70 transition hover:bg-sand/60" href={$lh(itemHref(item))}>
                {$t('cta.view')}
              </a>
              <button class="ml-auto grid h-10 w-10 place-items-center rounded-xl border border-red-200 bg-surface text-red-600 transition hover:bg-red-50" type="button" aria-label={$t('shortlist_page.remove')} on:click={() => removeShortlist(item.slug)}>
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        </article>
      {/each}
    </div>

    <div class="mt-8 flex flex-col gap-5 border border-forest/15 bg-forest/[0.04] p-6 sm:flex-row sm:items-center sm:justify-between md:p-8">
      <div>
        <p class="font-serif text-[24px] font-light leading-tight text-heading">{$t('shortlist_page.ready_title')}</p>
        <p class="mt-1.5 text-sm text-ink/70">{$t('shortlist_page.ready_lead')}</p>
      </div>
      <a class="inline-flex h-12 shrink-0 items-center justify-center gap-2 bg-deep-green px-6 text-sm font-semibold text-white transition hover:bg-forest" href={$lh('/plan-my-trip?from=shortlist')}>
        {$t('shortlist_page.plan_with')} <ArrowRight size={16} />
      </a>
    </div>
  {:else}
    <div class="mt-8 rounded-2xl border border-dashed border-ink/15 bg-surface p-10 text-center">
      <span class="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-clay/10 text-clay"><Heart size={26} /></span>
      <p class="mt-4 text-lg font-bold text-heading">{$t('shortlist_page.empty_title')}</p>
      <p class="mt-1 text-sm text-ink/70">{$t('shortlist_page.empty_lead')}</p>
      <div class="mt-5 flex flex-wrap justify-center gap-3">
        <a class="inline-flex h-11 items-center gap-2 rounded-xl bg-emnel-gold px-5 font-bold text-heading" href={$lh('/tours')}>{$t('shortlist_page.browse_tours')}</a>
        <a class="inline-flex h-11 items-center gap-2 rounded-xl border border-ink/15 bg-surface px-5 font-semibold text-ink" href={$lh('/trip-finder')}>{$t('shortlist_page.try_trip_finder')}</a>
      </div>
    </div>
  {/if}
</section>
