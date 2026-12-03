<script lang="ts">
  import FinalCtaSection from '$lib/components/public/FinalCtaSection.svelte';
  import { onMount } from 'svelte';
  import { t, lh, localeTag } from '$lib/i18n/ui';
  import { ArrowRight } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { thumbUrl } from '$lib/img';
  import { revealHeading, staggeredCardReveal } from '$lib/animations';
  import { DESTINATION_SCORES, getDestinationScores, topDimension, type DestinationScores } from '$lib/data/destination-scores';
  import ScoreBars from '$lib/components/public/ScoreBars.svelte';
  import type { Destination } from '$lib/types';

  type Row = { slug: string; name: string; image: string; scores: DestinationScores };
  let rows: Row[] = [];

  // Build scores from the destination's own fields; fall back to static config.
  const scoresFor = (d: Destination): DestinationScores | undefined => {
    const has =
      d.score_wildlife != null || d.score_luxury != null || d.score_family != null ||
      d.score_photography != null || d.score_adventure != null;
    if (has) {
      return {
        wildlife: Number(d.score_wildlife ?? 0),
        luxury: Number(d.score_luxury ?? 0),
        family: Number(d.score_family ?? 0),
        photography: Number(d.score_photography ?? 0),
        adventure: Number(d.score_adventure ?? 0),
        budgetFromUsd: d.score_budget_from != null ? Number(d.score_budget_from) : undefined
      };
    }
    return getDestinationScores(d.slug);
  };

  onMount(async () => {
    try {
      const res = await api.destinations.list({ status: 'published', limit: 100 });
      rows = (res.data.items as Destination[])
        .map((d) => ({ d, scores: scoresFor(d) }))
        .filter((x): x is { d: Destination; scores: DestinationScores } => Boolean(x.d.slug && x.scores))
        .map(({ d, scores }) => ({ slug: d.slug, name: d.name, image: thumbUrl(d, 'main_image_url', 'image_url', 'banner_image_url'), scores }));
    } catch {
      rows = [];
    }
    // Fallback to the config keys if the API returned nothing scored.
    if (!rows.length) {
      rows = Object.entries(DESTINATION_SCORES).map(([slug, scores]) => ({
        slug,
        name: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        image: '',
        scores
      }));
    }
  });
</script>


<section class="relative overflow-hidden bg-gradient-to-br from-deep-green via-forest to-deep-green text-white">
  <div class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emnel-gold/20 blur-3xl"></div>
  <div class="container-shell relative py-16 text-center md:py-20">
    <p class="font-serif text-xl italic text-savanna">{$t('destination_scores_page.eyebrow')}</p>
    <h1 class="type-h1 mx-auto mt-5 max-w-3xl" use:revealHeading>{$t('destination_scores_page.title')}</h1>
    <p class="type-lead mx-auto mt-4 max-w-2xl text-white/75">
      {$t('destination_scores_page.lead')}
    </p>
  </div>
</section>

<section class="container-shell py-12 md:py-16">
  <h2 class="type-h2 sr-only">{$t('destination_scores_page.scores_by_destination')}</h2>
  <div class="grid gap-6 lg:grid-cols-2" use:staggeredCardReveal={{ y: 16, stagger: 0.05 }}>
    {#each rows as row (row.slug)}
      <article class="flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-surface shadow-soft">
        <div class="flex items-center gap-4 border-b border-ink/10 p-5">
          <div class="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-skywash">
            {#if row.image}<img class="h-full w-full object-cover" src={row.image} alt={row.name} loading="lazy" />{/if}
          </div>
          <div>
            <h3 class="type-card text-heading">{row.name}</h3>
            <p class="text-sm font-semibold text-clay">{$t('common.best_for')} {topDimension(row.scores)}{row.scores.budgetFromUsd ? ` · ${$t('destination_scores_page.from_price', { price: '$' + row.scores.budgetFromUsd.toLocaleString($localeTag) })}` : ''}</p>
          </div>
        </div>
        <div class="p-5">
          <ScoreBars scores={row.scores} />
          <a class="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest transition hover:text-heading" href={$lh(`/destinations?d=${row.slug}`)}>
            {$t('destination_scores_page.explore_name', { name: row.name })} <ArrowRight size={15} />
          </a>
        </div>
      </article>
    {/each}
  </div>

</section>

<FinalCtaSection
  eyebrow={$t('destination_scores_page.cta_eyebrow')}
  title={$t('destination_scores_page.cta_title')}
  subtitle={$t('destination_scores_page.cta_subtitle')}
  primaryLabel={$t('cta.plan_my_safari')}
  primaryHref={$lh('/plan-my-trip')}
/>
