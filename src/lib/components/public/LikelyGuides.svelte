<script lang="ts">
  /**
   * A strip of guides on a tour, destination or travel style page (guides
   * brief §5): two or three published guides, each linking to their profile,
   * in the site's own style. The caller passes only published guides, and
   * only while the guides pages are live; with none it renders nothing.
   */
  import GuideCard from '$lib/components/guides/GuideCard.svelte';
  import type { Guide } from '$lib/guides';

  export let guides: Guide[] = [];
  export let title: string;
  /** id for the heading (the section is named by it). */
  export let headingId: string;
  /** The heading's level; the cards' names sit one below it. */
  export let headingLevel: 2 | 3 = 2;
</script>

{#if guides.length}
  <section aria-labelledby={headingId}>
    <svelte:element this={`h${headingLevel}`} id={headingId} class={headingLevel === 2 ? 'type-h2 text-heading' : 'font-serif text-[28px] leading-tight text-heading'}>{title}</svelte:element>
    <div class={`mt-8 grid gap-6 sm:grid-cols-2 ${guides.length > 2 ? 'lg:grid-cols-3' : ''}`}>
      {#each guides as guide (guide.id)}
        <GuideCard {guide} size="small" headingLevel={headingLevel === 2 ? 3 : 4} />
      {/each}
    </div>
  </section>
{/if}
