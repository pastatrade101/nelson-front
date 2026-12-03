<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { ArrowRight, Sparkle } from '@lucide/svelte';
  import { fadeUpOnScroll, staggeredCardReveal } from '$lib/animations';
  import { isHtml } from '$lib/richtext';

  type Metric = {
    value: string;
    label: string;
    description: string;
  };

  type Park = {
    title: string;
    description: string;
    href?: string;
  };

  export let eyebrow = '';
  export let title = '';
  export let accentTitle = '';
  export let content = '';
  export let quote = '';
  export let closing = '';
  export let ctaLabel = '';
  export let ctaHref = '/destinations';
  export let stats: unknown[] | undefined = undefined;
  export let parks: unknown[] | undefined = undefined;

  $: fallbackStats = [
    { value: '4', label: $t('safari_parks_intro.stat1_label'), description: $t('safari_parks_intro.stat1_desc') },
    { value: '1', label: $t('safari_parks_intro.stat2_label'), description: $t('safari_parks_intro.stat2_desc') },
    { value: '12', label: $t('safari_parks_intro.stat3_label'), description: $t('safari_parks_intro.stat3_desc') },
    { value: '100%', label: $t('safari_parks_intro.stat4_label'), description: $t('safari_parks_intro.stat4_desc') }
  ] as Metric[];

  $: fallbackParks = [
    { title: $t('safari_parks_intro.park1_title'), description: $t('safari_parks_intro.park1_desc'), href: $lh('/destinations/tanzania') },
    { title: $t('safari_parks_intro.park2_title'), description: $t('safari_parks_intro.park2_desc'), href: $lh('/destinations/tanzania') },
    { title: $t('safari_parks_intro.park3_title'), description: $t('safari_parks_intro.park3_desc'), href: $lh('/destinations/tanzania') },
    { title: $t('safari_parks_intro.park4_title'), description: $t('safari_parks_intro.park4_desc'), href: $lh('/destinations/tanzania') }
  ] as Park[];

  const metricFrom = (item: unknown): Metric | null => {
    if (!item || typeof item !== 'object') return null;
    const source = item as Record<string, unknown>;
    if (typeof source.value !== 'string' || typeof source.label !== 'string' || typeof source.description !== 'string') return null;
    return { value: source.value, label: source.label, description: source.description };
  };

  const parkFrom = (item: unknown): Park | null => {
    if (!item || typeof item !== 'object') return null;
    const source = item as Record<string, unknown>;
    if (typeof source.title !== 'string' || typeof source.description !== 'string') return null;
    return { title: source.title, description: source.description, href: typeof source.href === 'string' ? source.href : undefined };
  };

  $: displayStats = (stats ?? []).map(metricFrom).filter(Boolean) as Metric[];
  $: if (!displayStats.length) displayStats = fallbackStats;

  $: displayParks = (parks ?? []).map(parkFrom).filter(Boolean) as Park[];
  $: if (!displayParks.length) displayParks = fallbackParks;
</script>

<section class="border-y border-white/10 bg-deep-green text-white" use:fadeUpOnScroll={{ y: 12 }}>
  <div class="mx-auto grid max-w-[1500px] border-b border-white/[0.07] md:grid-cols-2 xl:grid-cols-4">
    {#each displayStats as stat}
      <article class="grid min-h-[116px] gap-4 border-b border-white/[0.07] px-5 py-6 sm:grid-cols-[auto_1fr] md:border-r md:border-white/[0.07] xl:border-b-0 xl:px-8">
        <p class="font-serif text-[36px] font-light leading-none text-emnel-gold md:text-[42px]">{stat.value}</p>
        <div>
          <p class="eyebrow text-white/40">{stat.label}</p>
          <p class="mt-2 max-w-[230px] text-sm font-medium leading-[1.6] text-white/68">{stat.description}</p>
        </div>
      </article>
    {/each}
  </div>

  <div class="container-shell grid gap-12 py-16 md:py-24 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 xl:py-28">
    <div class="max-w-[700px]">
      <p class="brand-eyebrow">{eyebrow || $t('safari_parks_intro.eyebrow')}</p>
      <h2 class="type-h2 mt-6 text-white">
        {title || $t('safari_parks_intro.title')}
        <span class="block italic text-emnel-gold">{accentTitle || $t('safari_parks_intro.accent_title')}</span>
      </h2>

      {#if isHtml(content)}
        <div class="cms-rich mt-8 text-base leading-[1.75] font-medium text-white/68">{@html content}</div>
      {:else}
        <p class="mt-8 text-base leading-[1.75] font-medium text-white/68">{content || $t('safari_parks_intro.content')}</p>
      {/if}

      <blockquote class="mt-8 border-l-2 border-emnel-gold pl-6 font-serif text-2xl italic leading-[1.45] text-emnel-gold md:text-[28px]">
        {quote || $t('safari_parks_intro.quote')}
      </blockquote>

      <p class="mt-8 max-w-[640px] text-base leading-[1.75] font-medium text-white/68">{closing || $t('safari_parks_intro.closing')}</p>

      <a
        class="mt-10 inline-flex h-[52px] min-h-[52px] items-center justify-center gap-3 bg-emnel-gold px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-deep-green transition hover:bg-savanna"
        href={$lh(ctaHref)}
      >
        {ctaLabel || $t('safari_parks_intro.cta')}
        <ArrowRight size={16} strokeWidth={2.5} />
      </a>
    </div>

    <div class="border-l border-emnel-gold/45" use:staggeredCardReveal={{ selector: '.park-card', y: 16, stagger: 0.06 }}>
      {#each displayParks as park}
        <article class="park-card grid gap-5 border-b border-white/[0.06] bg-white/[0.025] p-6 sm:grid-cols-[34px_1fr] md:p-8">
          <span class="flex h-9 w-9 items-center justify-center text-emnel-gold" aria-hidden="true">
            <Sparkle size={27} fill="currentColor" strokeWidth={1.5} />
          </span>
          <div>
            <h3 class="type-card text-white">{park.title}</h3>
            <p class="mt-3 text-sm font-semibold leading-[1.6] text-white/58">{park.description}</p>
            {#if park.href}
              <a class="mt-4 inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.16em] text-emnel-gold transition hover:text-white" href={$lh(park.href)}>
                {$t('safari_parks_intro.view_park')} <ArrowRight size={14} strokeWidth={2.5} />
              </a>
            {/if}
          </div>
        </article>
      {/each}
    </div>
  </div>
</section>
