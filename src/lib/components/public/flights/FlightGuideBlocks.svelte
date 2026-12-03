<script lang="ts">
  import { t } from '$lib/i18n/ui';
  /**
   * The editor's guide blocks on the flights hub ("Fly in or drive?", "What
   * is a bush flight like?", the practical notes, the FAQ), in one reading
   * column. Each Part is an h2 with an anchor; everything else sits under it.
   */
  import { Compass, Lightbulb, Sparkles } from '@lucide/svelte';
  import ComparisonTable from '../ComparisonTable.svelte';
  import FAQAccordion from '../FAQAccordion.svelte';
  import ResponsiveImage from '../ResponsiveImage.svelte';
  import RichText from '../RichText.svelte';
  import { slugify } from '$lib/flights';
  import type { GuideBlock } from '$lib/types';

  export let blocks: GuideBlock[] = [];

  const CALLOUT_LABEL: Record<string, string> = {
    guide_tip: 'flight_guide.guides_tip',
    local_insight: 'flight_guide.local_insight',
    safari_wisdom: 'flight_guide.safari_wisdom'
  };
  const CALLOUT_ICON: Record<string, typeof Compass> = { guide_tip: Lightbulb, local_insight: Compass, safari_wisdom: Sparkles };
  const paras = (s: string): string[] => (s ?? '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const toAccordion = (items: { q: string; a: string }[] = []) =>
    items.filter((it) => it?.q && it?.a).map((it, i) => ({ id: `${slugify(it.q).slice(0, 48)}-${i}`, question: it.q, answer: it.a }));
</script>

{#each blocks as block, i (i)}
  {#if block.type === 'part' && block.title}
    <h2 id={slugify(block.title)} class="guide-part type-h2 text-heading">{block.title}</h2>
    {#if block.subtitle}<p class="mt-3 font-serif text-xl italic leading-snug text-clay">{block.subtitle}</p>{/if}
  {:else if block.type === 'richtext' && block.body}
    <div class="guide-block">
      {#if block.heading}<h3 class="type-h3 mb-3 text-heading">{block.heading}</h3>{/if}
      <RichText value={block.body} className="text-base leading-[1.8] text-ink/75" />
    </div>
  {:else if block.type === 'faq' && block.items?.length}
    <div class="guide-block">
      {#if block.title}<h3 class="type-h3 mb-4 text-heading">{block.title}</h3>{/if}
      <FAQAccordion faqs={toAccordion(block.items)} headingLevel={block.title ? 4 : 3} />
    </div>
  {:else if block.type === 'table' && block.rows?.length}
    <div class="guide-block">
      <ComparisonTable columns={block.columns} rows={block.rows.map((r) => ({ label: r[0] ?? '', cells: r.slice(1) }))} caption={block.title} />
    </div>
  {:else if block.type === 'photo' && block.url}
    <figure class="guide-block">
      <div class="aspect-[16/9] overflow-hidden bg-sand">
        <ResponsiveImage src={block.url} alt={block.alt || block.caption || ''} imgClass="h-full w-full object-cover" sizes="(min-width:800px) 760px, 100vw" width={1200} />
      </div>
      {#if block.caption}<figcaption class="mt-3 text-sm leading-[1.6] text-ink/55">{block.caption}</figcaption>{/if}
    </figure>
  {:else if block.type === 'callout' && block.body}
    <div class="guide-block border border-ink/10 bg-surface p-6">
      <p class="flex items-center gap-2 text-sm font-semibold text-heading">
        <svelte:component this={CALLOUT_ICON[block.variant] ?? Lightbulb} size={16} class="text-clay" />
        {$t(CALLOUT_LABEL[block.variant] ?? 'flight_guide.insight')}
      </p>
      <p class="mt-2.5 text-[15px] leading-[1.7] text-ink/75">{block.body}</p>
    </div>
  {:else if block.type === 'did_you_know' && block.body}
    <div class="guide-block">
      <p class="text-sm font-semibold text-clay">{$t('flight_guide.did_you_know')}</p>
      <p class="mt-2 font-serif text-[21px] font-normal leading-[1.45] text-heading">{block.body}</p>
    </div>
  {:else if block.type === 'field_notes' && block.body}
    <div class="guide-block bg-deep-green p-6 text-white">
      <p class="text-sm font-semibold text-emnel-gold">{block.title || $t('flight_guide.field_notes')}</p>
      <div class="mt-2.5 grid gap-3">
        {#each paras(block.body) as p}<p class="text-[15px] leading-[1.7] text-white/85">{p}</p>{/each}
      </div>
    </div>
  {:else if block.type === 'facts' && block.items?.length}
    <div class="guide-block border border-ink/10 bg-surface p-6">
      {#if block.title}<h3 class="type-card text-heading">{block.title}</h3>{/if}
      <dl class={block.title ? 'mt-3' : ''}>
        {#each block.items as item}
          <div class="border-t border-ink/10 py-3 first:border-t-0 first:pt-0 last:pb-0">
            <dt class="text-[13px] text-ink/55">{item.label}</dt>
            <dd class="mt-0.5 text-[15px] leading-[1.6] text-heading">{item.value}</dd>
          </div>
        {/each}
      </dl>
    </div>
  {/if}
{/each}

<style>
  .guide-part { margin-top: 64px; scroll-margin-top: calc(var(--nav-h, 64px) + 24px); }
  .guide-part:first-child { margin-top: 0; }
  .guide-block { margin-top: 28px; overflow-wrap: anywhere; }
  .guide-part + .guide-block { margin-top: 20px; }
</style>
