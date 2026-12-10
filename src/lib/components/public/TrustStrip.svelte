<script lang="ts">
  import { t as tr, lh, locale } from '$lib/i18n/ui';
  import { BadgeCheck, MapPin, ShieldCheck, Star } from '@lucide/svelte';
  import { ratingText, type RatingLink, type TrustItem } from '$lib/trust';

  // Social proof from the two shared sources only: the review figures from
  // Settings (`rating_links`) and the trust line from the `site_trust` row.
  // Nothing is averaged or counted here. The three points below stand in only
  // while site_trust is missing or switched off.
  export let ratings: RatingLink[] = [];
  export let items: TrustItem[] = [];

  $: fallbackPoints = [
    { icon: MapPin, label: $tr('trust_strip.p1') },
    { icon: ShieldCheck, label: $tr('trust_strip.p2') },
    { icon: BadgeCheck, label: $tr('trust_strip.p3') }
  ];
  const external = (href: string | null) => Boolean(href && /^https:\/\//i.test(href));
</script>

<section class="border-y border-forest/15 bg-forest/[0.07]">
  <div class={`container-shell flex flex-wrap items-center justify-center gap-x-8 gap-y-3 py-4 text-sm ${ratings.length ? 'md:justify-between' : ''}`}>
    {#if ratings.length}
      <div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        {#each ratings as rating (rating.platform + rating.label)}
          {#if rating.url}
            <a class="inline-flex items-center gap-1.5 font-bold text-ink transition hover:text-forest" href={external(rating.url) ? rating.url : $lh(rating.url)} target={external(rating.url) ? '_blank' : undefined} rel={external(rating.url) ? 'noopener noreferrer' : undefined}>
              <Star size={16} class="text-emnel-gold" fill="currentColor" aria-hidden="true" />
              {ratingText(rating, $locale)}
            </a>
          {:else}
            <span class="inline-flex items-center gap-1.5 font-bold text-ink">
              <Star size={16} class="text-emnel-gold" fill="currentColor" aria-hidden="true" />
              {ratingText(rating, $locale)}
            </span>
          {/if}
        {/each}
      </div>
    {/if}

    <div class="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
      {#if items.length}
        {#each items as item (item.label)}
          {#if item.link}
            <a class="inline-flex items-center gap-1.5 font-semibold text-ink/70 transition hover:text-forest" href={external(item.link) ? item.link : $lh(item.link)} target={external(item.link) ? '_blank' : undefined} rel={external(item.link) ? 'noopener noreferrer' : undefined}>
              <BadgeCheck size={16} class="text-forest" aria-hidden="true" /> {item.label}
            </a>
          {:else}
            <span class="inline-flex items-center gap-1.5 font-semibold text-ink/70">
              <BadgeCheck size={16} class="text-forest" aria-hidden="true" /> {item.label}
            </span>
          {/if}
        {/each}
      {:else}
        {#each fallbackPoints as p}
          <span class="inline-flex items-center gap-1.5 font-semibold text-ink/70">
            <svelte:component this={p.icon} size={16} class="text-forest" /> {p.label}
          </span>
        {/each}
      {/if}
    </div>
  </div>
</section>
