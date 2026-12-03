<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import { Clock, MapPin, Mountain } from '@lucide/svelte';
  import { tilt } from '$lib/animations';
  import { thumbUrl } from '$lib/img';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { currency, formatUsd } from '$lib/currency';
  import type { Activity } from '$lib/types';

  export let activity: Activity;

  const categoryKeys: Record<string, string> = {
    wildlife: 'activity_card.category_wildlife',
    adventure: 'activity_card.category_adventure',
    cultural: 'activity_card.category_cultural',
    water: 'activity_card.category_water',
    trekking: 'activity_card.category_trekking',
    relaxation: 'activity_card.category_relaxation'
  };
  const difficultyKeys: Record<string, string> = {
    easy: 'activity_card.difficulty_easy',
    moderate: 'activity_card.difficulty_moderate',
    challenging: 'activity_card.difficulty_challenging',
    strenuous: 'activity_card.difficulty_strenuous'
  };

  $: imageUrl = activity.image_url || activity.hero_image_url || '';
  $: location = activity.location_label || activity.destinations?.name || '';
  $: priceLabel =
    activity.price_from != null
      ? formatUsd(activity.price_from, $currency)
      : '';
</script>

<article class="group flex h-full flex-col overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_14px_40px_rgba(28,26,22,0.07)] transition-shadow duration-300 hover:shadow-[0_26px_60px_rgba(28,26,22,0.16)]" use:tilt={{ max: 5 }}>
  <div class="relative aspect-[4/3] overflow-hidden bg-skywash">
    {#if imageUrl}
      <ResponsiveImage
        src={imageUrl}
        fallbackSrc={thumbUrl(activity, 'image_url', 'hero_image_url')}
        alt={activity.name}
        imgClass="h-full w-full object-cover transition-transform duration-[800ms] ease-out group-hover:scale-110"
        sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
      />
    {/if}
    {#if activity.badge}
      <span class="absolute left-3 top-3 inline-flex items-center rounded-full bg-emnel-gold px-2.5 py-1 text-[11px] font-bold text-heading shadow">
        {activity.badge}
      </span>
    {/if}
  </div>
  <div class="flex flex-1 flex-col p-5">
    <p class="eyebrow text-clay">
      {categoryKeys[activity.category] ? $t(categoryKeys[activity.category]) : activity.category}
    </p>
    <h3 class="type-card mt-2 text-ink">{activity.name}</h3>
    {#if activity.why_we_recommend}
      <p class="mt-2 line-clamp-3 text-sm leading-[1.6] text-ink/70">{activity.why_we_recommend}</p>
    {:else if activity.description}
      <p class="mt-2 line-clamp-3 text-sm leading-[1.6] text-ink/70">{activity.description}</p>
    {/if}

    <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] font-semibold text-ink/70">
      {#if location}
        <span class="inline-flex items-center gap-1.5"><MapPin size={14} /> {location}</span>
      {/if}
      {#if activity.duration_label}
        <span class="inline-flex items-center gap-1.5"><Clock size={14} /> {activity.duration_label}</span>
      {/if}
      {#if activity.difficulty}
        <span class="inline-flex items-center gap-1.5"><Mountain size={14} /> {difficultyKeys[activity.difficulty] ? $t(difficultyKeys[activity.difficulty]) : activity.difficulty}</span>
      {/if}
    </div>

    {#if activity.highlights?.length}
      <ul class="mt-3 flex flex-wrap gap-1.5">
        {#each activity.highlights as highlight}
          <li class="rounded-full bg-sand px-2.5 py-1 text-[11px] font-semibold text-forest">{highlight}</li>
        {/each}
      </ul>
    {/if}

    {#if activity.best_season?.length}
      <p class="mt-2 text-sm leading-[1.6] text-ink/70">
        <span class="font-semibold text-ink">{$t('activity_card.best_season')}</span> {activity.best_season.join(', ')}
      </p>
    {/if}

    {#if priceLabel}
      <div class="mt-auto pt-4">
        <p class="text-sm text-ink/70">
          {$t('common.from')} <span class="font-bold text-ink">{priceLabel}</span>{#if activity.price_unit} · {activity.price_unit}{/if}
        </p>
      </div>
    {/if}
  </div>
</article>
