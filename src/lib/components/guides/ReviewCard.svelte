<script lang="ts">
  /**
   * A written review (developer brief §4b, block 2): platform and stars, the
   * guest's words, who wrote it, "Travelled with {guide}" when a guide is
   * given, and a link to the original. Stars only when the review has a rating;
   * nothing is filled in when a field is empty.
   *
   * `variant="quote"` is the lighter form the /our-guides board draws under
   * "In our guests' words": a rule above, the words in italics, and the
   * platform name in the reviewer line linking to the original.
   */
  import { quoted } from '$lib/i18n/ui';
  import { firstNameOf, gt, guidePath, monthYear, type Guide, type GuideTestimonial } from '$lib/guides';
  import { platformLabel } from '$lib/trust';

  export let item: GuideTestimonial;
  /** The guide the guest travelled with (published), for "Travelled with {first name}". */
  export let guide: Pick<Guide, 'slug' | 'name' | 'first_name'> | null | undefined = undefined;
  export let variant: 'card' | 'quote' = 'card';

  $: platform = platformLabel(item.platform);
  $: stars = item.rating !== null ? Math.max(1, Math.min(5, Math.round(item.rating))) : 0;
  $: month = monthYear(item.travel_month);
  $: byline = (variant === 'quote' ? [item.client_name, item.client_country] : [item.client_name, item.client_country, month]).filter(Boolean);
</script>

<article class="review review--{variant}">
  {#if variant === 'card' && (platform || stars)}
    <div class="review__top">
      {#if platform}<span class="review__platform">{platform}</span>{/if}
      {#if stars}
        <span class="review__stars" role="img" aria-label={$gt('guides.rated', { rating: stars })}>
          {#each [1, 2, 3, 4, 5] as n}<span class:off={n > stars} aria-hidden="true">★</span>{/each}
        </span>
      {/if}
    </div>
  {/if}

  {#if item.message}
    <blockquote class="review__quote"><p>{$quoted(item.message)}</p></blockquote>
  {/if}

  {#if byline.length || (variant === 'quote' && platform)}
    <p class="review__by">
      {byline.join(' · ')}{#if variant === 'quote' && platform}{byline.length ? ' · ' : ''}{#if item.source_url}<a href={item.source_url} target="_blank" rel="noopener">{platform}</a>{:else}{platform}{/if}{/if}
    </p>
  {/if}

  {#if guide}
    <p class="review__with">{$gt('guides.travelled_with')} <a href={guidePath(guide.slug)}>{firstNameOf(guide)}</a></p>
  {/if}

  {#if variant === 'card' && item.source_url && platform}
    <a class="review__source" href={item.source_url} target="_blank" rel="noopener">{$gt('guides.read_full_review', { platform })}</a>
  {/if}
</article>

<style>
  .review {
    min-width: 0;
    color: var(--g-body, rgb(var(--c-ink) / 0.8));
    font-family: var(--g-sans, var(--font-body));
  }

  .review--card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    box-sizing: border-box;
    padding: 22px 22px 20px;
    background: var(--g-card, rgb(var(--c-surface)));
    border: 1px solid var(--g-line, rgb(var(--c-ink) / 0.12));
    border-radius: var(--g-r-card, 0);
  }

  .review--quote {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 18px;
    border-top: 1px solid var(--g-accent, rgb(var(--c-clay)));
  }

  .review__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .review__platform {
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  .review__stars {
    display: inline-flex;
    gap: 1px;
    font-size: 14px;
    line-height: 1;
    letter-spacing: 0;
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  .review__stars .off {
    opacity: 0.25;
  }

  .review__quote {
    margin: 0;
  }

  .review__quote p {
    margin: 0;
    font-family: var(--g-serif, var(--font-heading));
    font-size: clamp(1.2rem, 1.1rem + 0.35vw, 1.4rem);
    font-weight: 500;
    line-height: 1.35;
    color: var(--g-ink, rgb(var(--c-heading)));
  }

  .review--quote .review__quote p {
    font-style: italic;
    font-size: clamp(1.15rem, 1.08rem + 0.3vw, 1.3rem);
  }

  .review__by,
  .review__with {
    margin: 0;
    font-size: 13px;
    line-height: 1.55;
    color: var(--g-muted, rgb(var(--c-ink) / 0.7));
  }

  .review__with {
    color: var(--g-ink, rgb(var(--c-ink)));
  }

  .review__by a,
  .review__with a,
  .review__source {
    font-weight: 600;
    color: var(--g-accent, rgb(var(--c-clay)));
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .review__by a:hover,
  .review__with a:hover,
  .review__source:hover {
    color: var(--g-ink, rgb(var(--c-ink)));
  }

  .review__source {
    margin-top: auto;
    padding-top: 4px;
    font-size: 13px;
    line-height: 1.5;
    align-self: flex-start;
  }
</style>
