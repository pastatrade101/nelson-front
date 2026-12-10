<script lang="ts">
  /**
   * A YouTube video that loads nothing from YouTube or Google until it is
   * clicked (contract trust rule 5). Before the click it is a button showing a
   * poster from this site (`poster`, or /yt-poster/{id}, which the server
   * fetches and caches), a gold play button and the length. The click swaps in
   * YouTube's privacy-enhanced player, already playing.
   */
  import { cdnUrl, isManagedMediaUrl } from '$lib/img';
  import { gt, isoDurationToClock } from '$lib/guides';

  export let videoId: string;
  /** What the video is: the button's accessible name and the player's title. */
  export let title: string;
  /** A self-hosted poster (CMS); defaults to the site's copy of YouTube's thumbnail. */
  export let poster: string | null | undefined = undefined;
  /** ISO 8601 length (PT12M47S), shown as 12:47. */
  export let duration: string | null | undefined = undefined;
  /** Start at this many seconds. */
  export let start: number | null | undefined = undefined;

  let playing = false;

  $: valid = /^[A-Za-z0-9_-]{11}$/.test(videoId ?? '');
  // Only a poster in the site's own media is used. Anything else (a pasted
  // i.ytimg.com link, say) would be fetched on arrival, so it falls back to
  // the site's copy of the thumbnail instead.
  $: ownPoster = poster && (isManagedMediaUrl(poster) || /^\/(?!\/)/.test(poster)) ? poster : '';
  $: posterSrc = ownPoster ? cdnUrl(ownPoster) : `/yt-poster/${videoId}`;
  $: clock = isoDurationToClock(duration);
  $: startAt = start && Number.isFinite(start) && start > 0 ? `&start=${Math.floor(start)}` : '';
  $: embed = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1${startAt}`;
</script>

{#if valid}
  <div class="lite-yt">
    {#if playing}
      <iframe
        src={embed}
        {title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>
    {:else}
      <button type="button" class="lite-yt__button" aria-label={$gt('guides.play_video', { title })} on:click={() => (playing = true)}>
        <img class="lite-yt__poster" src={posterSrc} alt="" width="480" height="360" loading="lazy" decoding="async" />
        <span class="lite-yt__shade" aria-hidden="true"></span>
        <span class="lite-yt__center" aria-hidden="true">
          <span class="lite-yt__play">
            <svg viewBox="0 0 24 24" focusable="false"><path d="M8 5.5v13l10.5-6.5z" /></svg>
          </span>
          {#if clock}<span class="lite-yt__time">{clock}</span>{/if}
        </span>
      </button>
    {/if}
  </div>
{/if}

<style>
  .lite-yt {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--g-r-card, 0);
    background: var(--g-ink, rgb(var(--c-deep-green)));
  }

  iframe,
  .lite-yt__button {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
  }

  .lite-yt__button {
    display: block;
    padding: 0;
    margin: 0;
    background: transparent;
    cursor: pointer;
  }

  .lite-yt__poster {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .lite-yt__shade {
    position: absolute;
    inset: 0;
    background: rgb(31 42 36 / 0.28);
    transition: background-color 0.2s ease;
  }

  .lite-yt__button:hover .lite-yt__shade {
    background: rgb(31 42 36 / 0.14);
  }

  .lite-yt__center {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }

  .lite-yt__play {
    display: grid;
    place-items: center;
    width: clamp(44px, 14%, 76px);
    aspect-ratio: 1;
    border-radius: 999px;
    background: var(--g-gold, rgb(var(--c-emnel-gold)));
    color: var(--g-ink, rgb(var(--c-deep-green)));
    box-shadow: 0 6px 18px rgb(0 0 0 / 0.25);
    transition: transform 0.2s ease;
  }

  .lite-yt__button:hover .lite-yt__play {
    transform: scale(1.06);
  }

  .lite-yt__play svg {
    width: 44%;
    height: 44%;
    margin-left: 6%;
    fill: currentColor;
  }

  .lite-yt__time {
    padding: 3px 8px;
    border-radius: 4px;
    background: rgb(17 22 19 / 0.82);
    color: #fff;
    font-family: var(--g-sans, var(--font-body));
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
    font-variant-numeric: tabular-nums;
  }

  .lite-yt__button:focus-visible {
    outline: 3px solid var(--g-gold, rgb(var(--c-emnel-gold)));
    outline-offset: -3px;
  }

  @media (prefers-reduced-motion: reduce) {
    .lite-yt__play,
    .lite-yt__shade {
      transition: none;
    }
  }
</style>
