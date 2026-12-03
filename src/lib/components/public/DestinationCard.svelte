<script lang="ts">
  import { t, lh, countryName } from '$lib/i18n/ui';
  import { ArrowUpRight, MapPin } from '@lucide/svelte';
  import { toMetaText } from '$lib/richtext';
  import { origUrl, thumbUrl } from '$lib/img';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import type { Destination } from '$lib/types';
  import { destinationPath } from '$lib/destinationHubs';

  export let destination: Destination;
  /** The heading level of the name under the section's own headings. */
  export let headingLevel: 3 | 4 | 5 = 3;

  $: imageUrl = thumbUrl(destination, 'main_image_url', 'image_url', 'banner_image_url');
  // The short description only: a card never falls back to the page's main
  // content (that is how Lake Nakuru's card once showed raw JSON).
  $: summary = toMetaText(destination.short_description, 200);
</script>

<article class="group flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-ink/10 bg-surface">
  <a href={$lh(destinationPath(destination))} class="flex h-full flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest">
    <div class="relative aspect-[16/10] overflow-hidden bg-sand">
      {#if imageUrl}
        <ResponsiveImage src={origUrl(destination, 'main_image_url', 'image_url', 'banner_image_url')} fallbackSrc={imageUrl} width={800} alt={destination.name} imgClass="h-full w-full object-cover" sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" />
      {:else}
        <div class="flex h-full flex-col items-center justify-center gap-3 bg-deep-green text-emnel-gold/70"><MapPin size={32} strokeWidth={1} /><span class="text-xs uppercase tracking-[0.18em]">{destination.country || $t('destination_card.explore_tanzania')}</span></div>
      {/if}
    </div>
    <div class="flex flex-1 flex-col p-6">
      <p class="eyebrow text-clay">{[destination.region, $countryName(destination.country)].filter(Boolean).join(' · ')}</p>
      <svelte:element this={`h${headingLevel}`} class="type-card mt-2 text-heading">{destination.name}</svelte:element>
      {#if summary}<p class="mt-3 line-clamp-3 text-sm leading-[1.6] text-ink/65">{summary}</p>{/if}
      <div class="mt-auto pt-5"><span class="flex items-center justify-between gap-3 border-t border-ink/10 pt-4 text-xs font-semibold text-forest">{$t('destination_card.explore_destination')} <ArrowUpRight size={18} /></span></div>
    </div>
  </a>
</article>
