<script lang="ts">
  /**
   * A featured video testimonial (developer brief §4b, block 1): the video on
   * the left (nothing loads from YouTube before a click), and on the right the
   * source, the guest's words, who they are and their trip, links to the guide
   * and the safari, the transcript and "Watch on YouTube". Stacks on phones.
   *
   * A "trip run by Emnel" film never links to a person (contract rule 3), so
   * guide links appear only for a review of the guide. Guides and tours not in
   * the lists passed in (drafts, other pages' records) are simply not linked.
   */
  import { quoted } from '$lib/i18n/ui';
  import { firstNameOf, gt, guidePath, monthYear, type Guide, type GuideTestimonial } from '$lib/guides';
  import { platformLabel } from '$lib/trust';
  import LiteYouTube from './LiteYouTube.svelte';

  export let item: GuideTestimonial;
  /** Published guides, to link the ones this video names. */
  export let guides: Array<Pick<Guide, 'id' | 'slug' | 'name' | 'first_name'>> = [];
  /** Published tours, to link the safari it was filmed on. */
  export let tours: Array<{ id: string; title: string; slug: string }> = [];

  $: linkedGuides = item.guide_link_mode === 'review_of_guide' ? guides.filter((g) => item.guide_ids.includes(g.id)) : [];
  $: linkedTours = tours.filter((t) => item.tour_ids.includes(t.id));
  $: platform = platformLabel(item.platform) || 'YouTube';
  $: stars = item.rating !== null ? Math.max(1, Math.min(5, Math.round(item.rating))) : 0;
  $: guestLine = [item.client_name, item.trip_name, monthYear(item.travel_month)].filter(Boolean).join(' · ');
  $: watchUrl = item.video_id ? `https://www.youtube.com/watch?v=${item.video_id}` : null;
  $: label = item.video_title || item.client_name || item.trip_name || platform;
</script>

{#if item.video_id}
  <article class="fvt">
    <div class="fvt__media">
      <LiteYouTube videoId={item.video_id} title={label} poster={item.poster_url} duration={item.video_duration} />
    </div>
    <div class="fvt__body">
      <div class="fvt__top">
        <span class="fvt__source">{$gt('guides.video')} · {platform}</span>
        {#if stars}
          <span class="fvt__stars" role="img" aria-label={$gt('guides.rated', { rating: stars })}>
            {#each [1, 2, 3, 4, 5] as n}<span class:off={n > stars} aria-hidden="true">★</span>{/each}
          </span>
        {/if}
      </div>

      {#if item.message}
        <blockquote class="fvt__quote"><p>{$quoted(item.message)}</p></blockquote>
      {:else if item.video_title}
        <p class="fvt__title">{item.video_title}</p>
      {/if}

      {#if guestLine}<p class="fvt__guest">{guestLine}</p>{/if}

      {#if linkedGuides.length || linkedTours.length}
        <ul class="fvt__chips">
          {#each linkedGuides as guide (guide.id)}
            <li><a class="fvt__chip" href={guidePath(guide.slug)}>{$gt('guides.guide_chip', { name: firstNameOf(guide) })}</a></li>
          {/each}
          {#each linkedTours as tour (tour.id)}
            <li><a class="fvt__chip" href={`/tours/${tour.slug}`}>{$gt('guides.safari_chip', { name: tour.title })}</a></li>
          {/each}
        </ul>
      {/if}

      {#if item.video_transcript}
        <details class="fvt__transcript">
          <summary>{$gt('guides.read_transcript')}</summary>
          <p data-lenis-prevent>{item.video_transcript}</p>
        </details>
      {/if}

      {#if watchUrl}
        <a class="fvt__watch" href={watchUrl} target="_blank" rel="noopener">{$gt('guides.watch_on_youtube')}</a>
      {/if}
    </div>
  </article>
{/if}

<style>
  .fvt {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    overflow: hidden;
    background: var(--g-card, rgb(var(--c-surface)));
    border: 1px solid var(--g-line, rgb(var(--c-ink) / 0.12));
    border-radius: var(--g-r-card, 0);
    color: var(--g-body, rgb(var(--c-ink) / 0.8));
    font-family: var(--g-sans, var(--font-body));
  }

  .fvt__media {
    display: flex;
    align-items: center;
    background: var(--g-ink, rgb(var(--c-deep-green)));
  }

  .fvt__media :global(.lite-yt) {
    border-radius: 0;
  }

  .fvt__body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 24px 22px;
    min-width: 0;
  }

  @media (min-width: 900px) {
    .fvt {
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    }

    .fvt__body {
      padding: 36px 34px;
    }
  }

  .fvt__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .fvt__source {
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  .fvt__stars {
    display: inline-flex;
    gap: 1px;
    font-size: 15px;
    line-height: 1;
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  .fvt__stars .off {
    opacity: 0.25;
  }

  .fvt__quote {
    margin: 0;
  }

  .fvt__quote p,
  .fvt__title {
    margin: 0;
    font-family: var(--g-serif, var(--font-heading));
    font-size: clamp(1.35rem, 1.2rem + 0.6vw, 1.75rem);
    font-weight: 500;
    line-height: 1.3;
    color: var(--g-ink, rgb(var(--c-heading)));
  }

  .fvt__guest {
    margin: 0;
    font-size: 15px;
    line-height: 1.6;
    color: var(--g-body, rgb(var(--c-ink) / 0.75));
  }

  .fvt__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .fvt__chip {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 6px 14px;
    border: 1px solid var(--g-chip, rgb(var(--c-ink) / 0.25));
    border-radius: var(--g-r-chip, 0);
    background: var(--g-card, rgb(var(--c-surface)));
    color: var(--g-ink, rgb(var(--c-ink)));
    font-size: 13px;
    font-weight: 600;
    line-height: 1.3;
    text-decoration: none;
  }

  .fvt__chip:hover {
    border-color: var(--g-ink, rgb(var(--c-ink)));
  }

  .fvt__transcript summary {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 32px;
    font-size: 15px;
    font-weight: 600;
    color: var(--g-ink, rgb(var(--c-ink)));
    cursor: pointer;
    list-style: none;
  }

  .fvt__transcript summary::-webkit-details-marker {
    display: none;
  }

  .fvt__transcript summary::before {
    content: '';
    border-style: solid;
    border-width: 5px 0 5px 8px;
    border-color: transparent transparent transparent currentColor;
    transition: transform 0.15s ease;
  }

  .fvt__transcript[open] summary::before {
    transform: rotate(90deg);
  }

  .fvt__transcript p {
    margin: 10px 0 0;
    max-height: 22rem;
    overflow-y: auto;
    white-space: pre-line;
    font-size: 15px;
    line-height: 1.7;
    color: var(--g-body, rgb(var(--c-ink) / 0.8));
  }

  .fvt__watch {
    align-self: flex-start;
    font-size: 14px;
    font-weight: 600;
    color: var(--g-accent, rgb(var(--c-clay)));
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .fvt__watch:hover {
    color: var(--g-ink, rgb(var(--c-ink)));
  }

  @media (prefers-reduced-motion: reduce) {
    .fvt__transcript summary::before {
      transition: none;
    }
  }
</style>
