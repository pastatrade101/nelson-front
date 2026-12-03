<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { onMount } from 'svelte';
  import { ArrowUpRight, MapPin, Timer } from '@lucide/svelte';
  import { fadeUpOnScroll, revealHeading, staggeredCardReveal, tilt } from '$lib/animations';
  import { api } from '$lib/api/client';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { currency, formatUsd } from '$lib/currency';
  import type { Activity as ActivityRecord } from '$lib/types';

  type ActivityCard = {
    badge?: string;
    badgeTone?: 'red' | 'yellow';
    duration: string;
    image: string;
    location: string;
    price?: number;
    priceLabel: string;
    title: string;
    href: string;
  };

  // On-brand fallback shown until the Activities CMS content loads (or if empty).
  $: fallbackActivities = [
    {
      badge: $t('popular_activities.badge_popular'),
      badgeTone: 'yellow',
      duration: $t('popular_activities.a1_duration'),
      image: 'https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?auto=format&fit=crop&w=900&q=85',
      location: $t('popular_activities.a1_location'),
      price: 599,
      priceLabel: $t('popular_activities.per_person'),
      title: $t('popular_activities.a1_title'),
      href: $lh('/destinations')
    },
    {
      duration: $t('popular_activities.a2_duration'),
      image: 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=900&q=85',
      location: $t('popular_activities.a2_location'),
      price: 250,
      priceLabel: $t('popular_activities.per_person'),
      title: $t('popular_activities.a2_title'),
      href: $lh('/destinations')
    },
    {
      badge: $t('popular_activities.badge_iconic'),
      badgeTone: 'red',
      duration: $t('popular_activities.a3_duration'),
      image: 'https://images.unsplash.com/photo-1534177616072-ef7dc120449d?auto=format&fit=crop&w=900&q=85',
      location: $t('popular_activities.a1_location'),
      price: 250,
      priceLabel: $t('popular_activities.per_person'),
      title: $t('popular_activities.a3_title'),
      href: $lh('/destinations')
    },
    {
      duration: $t('popular_activities.a4_duration'),
      image: 'https://images.unsplash.com/photo-1558998708-ce92a9c8da00?auto=format&fit=crop&w=900&q=85',
      location: $t('popular_activities.a4_location'),
      price: 45,
      priceLabel: $t('popular_activities.per_person'),
      title: $t('popular_activities.a4_title'),
      href: $lh('/destinations')
    },
    {
      badge: $t('popular_activities.badge_popular'),
      badgeTone: 'yellow',
      duration: $t('popular_activities.a2_duration'),
      image: 'https://images.unsplash.com/photo-1534177616072-ef7dc120449d?auto=format&fit=crop&w=900&q=85',
      location: $t('popular_activities.a5_location'),
      price: 40,
      priceLabel: $t('popular_activities.per_person'),
      title: $t('popular_activities.a5_title'),
      href: $lh('/destinations')
    },
    {
      duration: $t('popular_activities.a2_duration'),
      image: 'https://images.unsplash.com/photo-1589553416260-f586c8f1514f?auto=format&fit=crop&w=900&q=85',
      location: $t('popular_activities.a6_location'),
      price: 180,
      priceLabel: $t('popular_activities.per_person'),
      title: $t('popular_activities.a6_title'),
      href: $lh('/destinations')
    }
  ] as ActivityCard[];

  const toCard = (a: ActivityRecord): ActivityCard => ({
    badge: a.badge ?? undefined,
    badgeTone: a.is_featured ? 'yellow' : undefined,
    duration: a.duration_label || '',
    image: a.image_url || a.hero_image_url || '',
    location: a.location_label || a.destinations?.name || '',
    price: a.price_from ?? undefined,
    priceLabel: a.price_unit || $t('popular_activities.per_person'),
    title: a.name,
    href: a.destinations?.slug ? $lh(`/destinations?d=${a.destinations.slug}`) : $lh('/tours')
  });

  let loaded: ActivityCard[] | null = null;
  $: activities = loaded ?? fallbackActivities;

  const loadActivities = async () => {
    try {
      const res = await api.activities.list({ status: 'published', limit: 6 });
      const items = (res.data.items ?? []) as ActivityRecord[];
      if (items.length) loaded = items.map(toCard).slice(0, 6);
    } catch {
      // keep the fallback list
    }
  };

  onMount(loadActivities);
</script>

<section class="bg-surface py-14 md:py-20" use:fadeUpOnScroll={{ y: 18 }}>
  <div class="container-shell">
    <div class="mx-auto max-w-2xl text-center">
      <p class="font-serif text-xl italic text-clay">{$t('popular_activities.eyebrow')}</p>
      <h2 class="type-h2 mt-2 text-heading" use:revealHeading>{$t('popular_activities.title')}</h2>
      <p class="mx-auto mt-3 max-w-[620px] text-base leading-[1.75] text-ink/70">
        {$t('popular_activities.intro')}
      </p>
    </div>

    <div
      class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      use:staggeredCardReveal={{ selector: '.activity-card', y: 16, stagger: 0.06 }}
    >
      {#each activities as activity}
        <article
          class="activity-card group relative flex h-full flex-col overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_14px_40px_rgba(28,26,22,0.07)] transition-shadow duration-300 hover:shadow-[0_26px_60px_rgba(28,26,22,0.16)]"
          use:tilt={{ max: 5 }}
        >
          <a href={activity.href} class="relative block aspect-[16/10] overflow-hidden bg-skywash">
            <ResponsiveImage
              src={activity.image}
              alt={activity.title}
              imgClass="h-full w-full object-cover transition-transform duration-[800ms] ease-out group-hover:scale-110"
              sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
            />
            <span class="pointer-events-none absolute inset-0 bg-gradient-to-t from-deep-green/45 via-transparent to-transparent"></span>

            {#if activity.badge}
              <span
                class={`absolute right-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide shadow-md ${
                  activity.badgeTone === 'red' ? 'bg-clay text-white' : 'bg-emnel-gold text-heading'
                }`}
              >
                {activity.badge}
              </span>
            {/if}
          </a>

          <div class="flex flex-1 flex-col p-5">
            <h3 class="type-card text-ink">{activity.title}</h3>

            <div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold leading-[1.6] text-ink/70">
              {#if activity.location}
                <span class="inline-flex items-center gap-1.5">
                  <MapPin size={15} strokeWidth={2.4} class="text-forest" /> {activity.location}
                </span>
              {/if}
              {#if activity.location && activity.duration}<span class="text-ink/20">·</span>{/if}
              {#if activity.duration}
                <span class="inline-flex items-center gap-1.5">
                  <Timer size={15} strokeWidth={2.4} class="text-forest" /> {activity.duration}
                </span>
              {/if}
            </div>

            <div class="mt-auto flex items-center justify-between gap-3 border-t border-ink/[0.08] pt-4">
              <a
                href={activity.href}
                class="inline-flex items-center gap-1.5 rounded-none bg-forest px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-deep-green"
              >
                {$t('cta.explore')}
                <ArrowUpRight size={16} strokeWidth={2.6} class="transition-transform duration-300 group-hover:translate-x-0.5" />
              </a>

              {#if activity.price != null}
                <div class="text-right leading-tight">
                  <p class="text-[11px] font-medium uppercase tracking-wide text-ink/65">{activity.priceLabel}</p>
                  <p class="text-lg font-extrabold text-heading">{formatUsd(activity.price, $currency)}</p>
                </div>
              {/if}
            </div>
          </div>
        </article>
      {/each}
    </div>

    <div class="mt-10 flex justify-center">
      <a
        class="inline-flex h-12 items-center gap-2 rounded-full bg-forest px-7 font-bold text-white shadow-sm transition hover:bg-deep-green"
        href={$lh('/tours')}
      >
        {$t('popular_activities.view_all')} <ArrowUpRight size={18} strokeWidth={2.6} />
      </a>
    </div>
  </div>
</section>
