<script lang="ts">
  /**
   * A video series (developer brief §4b, block 3): a heading, an optional
   * one-line intro and a grid of click-to-play tiles with their titles, in
   * series order. Titles and subtitles are Emnel's own words from the CMS,
   * never copied from YouTube. Renders nothing without a playable video.
   */
  import type { GuideTestimonial } from '$lib/guides';
  import LiteYouTube from './LiteYouTube.svelte';

  export let title: string;
  export let intro: string | null | undefined = undefined;
  export let items: GuideTestimonial[] = [];
  /** The heading's level: 2 as a page section (the default), 3 inside one. */
  export let headingLevel: 2 | 3 = 2;
  /** id for the heading, so the section can be named by it (aria-labelledby). */
  export let headingId: string | undefined = undefined;

  $: tiles = items
    .filter((item) => item.video_id)
    .slice()
    .sort((a, b) => (a.series_order ?? Number.MAX_SAFE_INTEGER) - (b.series_order ?? Number.MAX_SAFE_INTEGER) || a.sort_order - b.sort_order);
</script>

{#if tiles.length}
  <div class="series">
    <svelte:element this={`h${headingLevel}`} id={headingId} class="series__title">{title}</svelte:element>
    {#if intro}<p class="series__intro">{intro}</p>{/if}
    <ul class="series__grid">
      {#each tiles as item (item.id)}
        <li class="series__tile">
          <LiteYouTube
            videoId={item.video_id ?? ''}
            title={item.video_title || title}
            poster={item.poster_url}
            duration={item.video_duration}
          />
          {#if item.video_title}<p class="series__name">{item.video_title}</p>{/if}
          {#if item.video_subtitle}<p class="series__sub">{item.video_subtitle}</p>{/if}
        </li>
      {/each}
    </ul>
  </div>
{/if}

<style>
  .series {
    font-family: var(--g-sans, var(--font-body));
    color: var(--g-body, rgb(var(--c-ink) / 0.8));
  }

  .series__title {
    margin: 0;
    font-family: var(--g-serif, var(--font-heading));
    font-size: clamp(2rem, 1.6rem + 1.4vw, 2.75rem);
    font-weight: var(--g-display-weight, 400);
    line-height: 1.1;
    color: var(--g-ink, rgb(var(--c-heading)));
  }

  .series__intro {
    max-width: 46rem;
    margin: 12px 0 0;
    font-size: clamp(1rem, 0.95rem + 0.2vw, 1.0625rem);
    line-height: 1.7;
    color: var(--g-body, rgb(var(--c-ink) / 0.75));
  }

  .series__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px 20px;
    margin: 28px 0 0;
    padding: 0;
    list-style: none;
  }

  @media (min-width: 600px) {
    .series__grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (min-width: 1024px) {
    .series__grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  .series__tile {
    min-width: 0;
  }

  .series__name {
    margin: 12px 0 0;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--g-ink, rgb(var(--c-ink)));
  }

  .series__sub {
    margin: 2px 0 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--g-muted, rgb(var(--c-ink) / 0.7));
  }
</style>
