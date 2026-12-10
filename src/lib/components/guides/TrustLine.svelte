<script lang="ts">
  /**
   * The trust line: the labels from `site_trust` and the review figures from
   * `rating_links`, each figure linking to where it can be checked. The same
   * two sources feed the homepage and /about, so the numbers match everywhere
   * (contract rule 6). Renders nothing when both are empty.
   *
   * A label written "TALA Licensed · MNRT" shows its first part in bold, as on
   * the board. `allReviews` is the line that links each platform it names
   * ("All reviews on SafariBookings and Tripadvisor").
   */
  import { locale } from '$lib/i18n/ui';
  import { linkPlatforms, ratingCount, ratingLead, type RatingLink, type TrustItem } from '$lib/trust';

  export let items: TrustItem[] = [];
  export let ratings: RatingLink[] = [];
  export let allReviews: string | null | undefined = undefined;

  const split = (label: string) => {
    const at = label.indexOf(' · ');
    return at === -1 ? { strong: label, rest: '' } : { strong: label.slice(0, at), rest: label.slice(at + 3) };
  };
  $: parts = allReviews && ratings.some((r) => r.url) ? linkPlatforms(allReviews, ratings) : [];
</script>

{#if items.length || ratings.length}
  <ul class="trust">
    {#each items as item, i (i)}
      {@const label = split(item.label)}
      <li>
        {#if item.link}
          <a href={item.link}><strong>{label.strong}</strong>{#if label.rest}{' · '}{label.rest}{/if}</a>
        {:else}
          <strong>{label.strong}</strong>{#if label.rest}{' · '}{label.rest}{/if}
        {/if}
      </li>
    {/each}
    {#each ratings as rating (rating.platform + rating.label)}
      {@const count = ratingCount(rating, $locale)}
      <li>
        <strong>{ratingLead(rating, $locale)}</strong>{#if count}{' · '}{#if rating.url}<a class="trust__count" href={rating.url} target="_blank" rel="noopener">{count}</a>{:else}{count}{/if}{:else if rating.url}{' · '}<a class="trust__count" href={rating.url} target="_blank" rel="noopener">{rating.label}</a>{/if}
      </li>
    {/each}
    {#if parts.length}
      <li class="trust__all">
        {#each parts as part}{#if part.href}<a class="trust__count" href={part.href} target="_blank" rel="noopener">{part.text}</a>{:else}{part.text}{/if}{/each}
      </li>
    {/if}
  </ul>
{/if}

<style>
  .trust {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 8px 32px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-family: var(--g-sans, var(--font-body));
    font-size: 13px;
    line-height: 1.6;
    color: var(--g-body, rgb(var(--c-ink) / 0.8));
  }

  li {
    margin: 0;
  }

  strong {
    font-weight: 600;
    color: var(--g-ink, rgb(var(--c-ink)));
  }

  a {
    color: inherit;
    text-decoration: none;
  }

  .trust__count {
    color: var(--g-accent, rgb(var(--c-clay)));
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  a:hover,
  .trust__count:hover {
    color: var(--g-ink, rgb(var(--c-ink)));
  }
</style>
