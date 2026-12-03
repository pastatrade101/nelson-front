<script lang="ts">
  import { t, lh, countryName, localeTag } from '$lib/i18n/ui';
  import { ArrowRight } from '@lucide/svelte';
  import { origUrl, thumbUrl } from '$lib/img';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { destinationChips, destinationFacts } from '$lib/destination-facts';
  import type { Destination, Tour } from '$lib/types';
  import { destinationPath } from '$lib/destinationHubs';

  export let destinations: Destination[] = [];
  export let stats: Record<string, { count: number; from: number; currency: string; tours: Tour[] }> = {};
  export let eyebrow: string | undefined = undefined;
  export let title: string | undefined = undefined;
  export let intro: string | undefined = undefined;

  const pad = (n: number) => String(n + 1).padStart(2, '0');
  const img = (d: Destination) => thumbUrl(d, 'banner_image_url', 'main_image_url', 'image_url');
  const clip = (s: string, n = 22) => (s.length > n ? s.slice(0, n - 1).replace(/[\s,;–-]+\S*$/, '') + '…' : s);
  const quickFacts = (d: Destination, tr: (key: string) => string) => {
    const f = destinationFacts(d);
    return [
      f.bestTime ? { label: tr('circuit_mosaic.best_time'), value: clip(f.bestTime) } : null,
      f.stay ? { label: tr('circuit_mosaic.ideal_stay'), value: clip(f.stay) } : null,
      f.size ? { label: tr('circuit_mosaic.size'), value: clip(f.size, 18) } : null,
      f.region ? { label: tr('circuit_mosaic.region'), value: clip(f.region, 18) } : null
    ].filter(Boolean) as { label: string; value: string }[];
  };
</script>

<section class="container-shell py-14 md:py-20">
  <p class="eyebrow text-clay">{eyebrow ?? $t('circuit_mosaic.eyebrow')}</p>
  <h2 class="type-h2 mt-3 max-w-3xl lowercase text-heading">{title ?? $t('circuit_mosaic.title')}</h2>
  <p class="mt-4 max-w-2xl text-base leading-[1.75] text-ink/70">{intro ?? $t('circuit_mosaic.intro')}</p>

  <div class="mt-10 grid gap-px overflow-hidden border border-ink/10 bg-ink/10">
    {#each destinations as d, i (d.id)}
      {@const chips = destinationChips(d)}
      {@const qf = quickFacts(d, $t)}
      {@const s = stats[d.id]}
      <div class="grid items-stretch bg-surface md:grid-cols-2">
        <!-- image -->
        <div class={`group relative min-h-[300px] overflow-hidden bg-deep-green md:min-h-[420px] ${i % 2 ? 'md:order-2' : ''}`}>
          {#if img(d)}
            <ResponsiveImage src={origUrl(d, 'banner_image_url', 'main_image_url', 'image_url')} fallbackSrc={img(d)} width={1200} alt={d.name} imgClass="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" sizes="(min-width:768px) 50vw, 100vw" />
            <span class="absolute inset-0 bg-[linear-gradient(180deg,transparent_50%,rgba(28,26,22,0.55)_100%)]"></span>
          {:else}
            <div class="absolute inset-0 flex items-center justify-center bg-[linear-gradient(135deg,rgba(28,26,22,1),rgba(74,55,40,0.92))]">
              <span class="font-serif text-[80px] font-light text-white/12 md:text-[120px]">{pad(i)}</span>
            </div>
          {/if}
          <span class="absolute left-5 top-5 bg-deep-green/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur">{d.region ?? $t('circuit_mosaic.tanzania')}</span>
        </div>

        <!-- facts -->
        <div class={`flex flex-col justify-center p-7 md:p-11 ${i % 2 ? 'md:order-1' : ''}`}>
          <p class="eyebrow text-emnel-gold">{[d.region, $countryName(d.country)].filter(Boolean).join(' · ') || $t('circuit_mosaic.tanzania')}</p>
          <h3 class="type-h3 mt-3 lowercase text-heading">{d.name}</h3>
          {#if d.short_description}
            <p class="mt-4 max-w-xl text-base leading-[1.75] text-ink/70 line-clamp-3">{d.short_description}</p>
          {/if}

          {#if chips.length}
            <div class="mt-5 flex flex-wrap gap-2">
              {#each chips as chip}
                <span class="border border-emnel-gold/40 bg-emnel-gold/10 px-2.5 py-1 text-[11px] font-semibold text-clay">{chip}</span>
              {/each}
            </div>
          {/if}

          {#if qf.length}
            <div class="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-ink/10 pt-6">
              {#each qf as f}
                <div>
                  <p class="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/40">{f.label}</p>
                  <p class="mt-1 truncate text-sm font-semibold text-ink">{f.value}</p>
                </div>
              {/each}
            </div>
          {/if}

          <div class="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
            <a class="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.16em] text-emnel-gold transition hover:text-heading" href={$lh(destinationPath(d))}>
              {$t('circuit_mosaic.explore_name', { name: d.name })} <ArrowRight size={15} strokeWidth={2.5} />
            </a>
            {#if s?.count}
              <span class="text-sm text-ink/55"><span class="font-bold text-heading">{s.count}</span> {$t('circuit_mosaic.itineraries', { count: s.count })}{#if s.from} · {$t('circuit_mosaic.from_lower')} <span class="font-bold text-heading">{s.currency} {s.from.toLocaleString($localeTag)}</span>{/if}</span>
            {/if}
          </div>
        </div>
      </div>
    {/each}
  </div>
</section>
