<script lang="ts">
  import { t, lh, localeTag } from '$lib/i18n/ui';
  import { ArrowRight } from '@lucide/svelte';
  import { origUrl, thumbUrl } from '$lib/img';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { destinationChips } from '$lib/destination-facts';
  import type { Destination, Tour } from '$lib/types';
  import { destinationPath } from '$lib/destinationHubs';

  export let destinations: Destination[] = [];
  export let stats: Record<string, { count: number; from: number; currency: string; tours: Tour[] }> = {};
  export let eyebrow: string | undefined = undefined;
  export let title: string | undefined = undefined;
  export let intro: string | undefined = undefined;
  export let ctaLabel: string | undefined = undefined;
  export let ctaHref = '/plan-my-trip';

  const img = (d: Destination) => thumbUrl(d, 'main_image_url', 'image_url', 'banner_image_url');
</script>

<section class="border-y border-ink/[0.06] bg-sand/30 py-14 md:py-20">
  <div class="container-shell">
    <p class="eyebrow text-clay">{eyebrow ?? $t('circuit_table.eyebrow')}</p>
    <h2 class="type-h2 mt-3 max-w-3xl lowercase text-heading">{title ?? $t('circuit_table.title')}</h2>
    <p class="mt-4 max-w-2xl text-base leading-[1.75] text-ink/70">{intro ?? $t('circuit_table.intro')}</p>

    <!-- column header (desktop) -->
    <div class="mt-10 hidden grid-cols-[2.2fr_1.4fr_auto] gap-6 border-b border-ink/10 pb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-ink/40 lg:grid">
      <span>{$t('circuit_table.park_description')}</span>
      <span>{$t('common.best_for')}</span>
      <span class="text-right">{$t('cta.explore')}</span>
    </div>

    <div class="divide-y divide-ink/10 border-b border-ink/10">
      {#each destinations as d (d.id)}
        {@const s = stats[d.id]}
        <div class="grid items-center gap-5 py-6 lg:grid-cols-[2.2fr_1.4fr_auto] lg:gap-6">
          <div class="flex items-center gap-4">
            <div class="hidden h-16 w-24 shrink-0 overflow-hidden bg-deep-green sm:block">
              {#if img(d)}
                <ResponsiveImage src={origUrl(d, 'main_image_url', 'image_url', 'banner_image_url')} fallbackSrc={img(d)} width={240} alt={d.name} imgClass="h-full w-full object-cover" sizes="96px" />
              {:else}
                <div class="h-full w-full bg-[linear-gradient(135deg,rgba(28,26,22,1),rgba(74,55,40,0.9))]"></div>
              {/if}
            </div>
            <div class="min-w-0">
              <h3 class="type-card lowercase text-heading">{d.name}</h3>
              {#if d.short_description}
                <p class="mt-1 line-clamp-2 text-sm leading-[1.6] text-ink/65">{d.short_description}</p>
              {/if}
              {#if s?.count}
                <p class="mt-1.5 text-[12px] font-semibold text-clay">{s.count} {$t('circuit_table.itineraries', { count: s.count })}{#if s.from} · {$t('circuit_table.from_lower')} {s.currency} {s.from.toLocaleString($localeTag)}{/if}</p>
              {/if}
            </div>
          </div>

          <div class="flex flex-wrap gap-1.5">
            {#each destinationChips(d).slice(0, 3) as tag}
              <span class="border border-emnel-gold/30 bg-emnel-gold/10 px-2.5 py-1 text-[11px] font-semibold text-clay">{tag}</span>
            {/each}
          </div>

          <a class="inline-flex shrink-0 items-center gap-2 justify-self-start text-[12px] font-bold uppercase tracking-[0.14em] text-forest transition hover:text-heading lg:justify-self-end" href={$lh(destinationPath(d))}>
            {$t('cta.explore')} <ArrowRight size={14} strokeWidth={2.5} />
          </a>
        </div>
      {/each}
    </div>

    <div class="mt-8 flex flex-wrap items-center justify-between gap-4">
      <p class="max-w-xl text-base leading-[1.75] text-ink/60">{$t('circuit_table.footnote')}</p>
      <a class="inline-flex h-11 shrink-0 items-center gap-2 bg-deep-green px-6 text-[12px] font-bold uppercase tracking-[0.14em] text-white transition hover:bg-forest" href={$lh(ctaHref)}>
        {ctaLabel ?? $t('circuit_table.cta')} <ArrowRight size={15} strokeWidth={2.5} />
      </a>
    </div>
  </div>
</section>
