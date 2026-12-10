<script lang="ts">
  /**
   * A guide as a card, linking to their profile. Two sizes from the mockup:
   *   family: a wide portrait, an eyebrow (the caller's, e.g. role · relation),
   *           the name, their family text when filled in, "Meet {first name}";
   *   small:  a portrait, the name, the role, languages · base, "Meet …".
   * House-neutral: it takes the mockup's look only inside .theme-guides and
   * the site's own (square, no capitals) everywhere else, so other pages can
   * reuse it later. The whole card is clickable through the "Meet" link.
   */
  import { basedIn, firstNameOf, gt, guidePath, languageNames, type Guide } from '$lib/guides';
  import GuideImage from './GuideImage.svelte';

  export let guide: Guide;
  export let size: 'family' | 'small' = 'small';
  export let eyebrow: string | null | undefined = undefined;
  /** The name's heading level. */
  export let headingLevel: 2 | 3 | 4 = 3;

  $: href = guidePath(guide.slug);
  $: first = firstNameOf(guide);
  $: meta = [...languageNames(guide), basedIn(guide)].filter(Boolean).join(' · ');
</script>

<article class="gcard gcard--{size}">
  <div class="gcard__photo">
    {#if guide.portrait_url}
      <GuideImage
        src={guide.portrait_url}
        alt={guide.portrait_alt || guide.name}
        width={size === 'family' ? 800 : 600}
        height={size === 'family' ? 520 : 640}
        sizes={size === 'family' ? '(min-width: 768px) 50vw, 100vw' : '(min-width: 1024px) 25vw, (min-width: 600px) 50vw, 100vw'}
        imgClass="gcard__img"
      />
    {/if}
  </div>
  <div class="gcard__body">
    {#if eyebrow}<p class="gcard__eyebrow">{eyebrow}</p>{/if}
    <svelte:element this={`h${headingLevel}`} class="gcard__name">{guide.name}</svelte:element>
    {#if size === 'small'}
      {#if guide.role}<p class="gcard__role">{guide.role}</p>{/if}
      {#if meta}<p class="gcard__meta">{meta}</p>{/if}
    {:else if guide.family_intro}
      <p class="gcard__text">{guide.family_intro}</p>
    {/if}
    <a class="gcard__meet" {href}>{$gt('guides.meet', { name: first })}</a>
  </div>
</article>

<style>
  .gcard {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    height: 100%;
    font-family: var(--g-sans, var(--font-body));
    color: var(--g-body, rgb(var(--c-ink) / 0.8));
  }

  .gcard--family {
    overflow: hidden;
    background: var(--g-card, rgb(var(--c-surface)));
    border: 1px solid var(--g-line, rgb(var(--c-ink) / 0.12));
    border-radius: var(--g-r-card, 0);
  }

  .gcard__photo {
    position: relative;
    overflow: hidden;
    background: var(--g-line, rgb(var(--c-savanna)));
  }

  .gcard--family .gcard__photo {
    aspect-ratio: 16 / 9;
  }

  .gcard--small .gcard__photo {
    aspect-ratio: 4 / 3;
    border-radius: var(--g-r-card, 0);
  }

  @media (min-width: 600px) {
    .gcard--small .gcard__photo {
      aspect-ratio: 19 / 20;
    }

    .gcard--family .gcard__photo {
      aspect-ratio: 2 / 1;
    }
  }

  .gcard__photo :global(.gcard__img) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 25%;
    transition: transform 0.4s ease;
  }

  .gcard:hover .gcard__photo :global(.gcard__img) {
    transform: scale(1.03);
  }

  .gcard__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
  }

  .gcard--family .gcard__body {
    gap: 10px;
    padding: 22px 22px 24px;
  }

  .gcard--small .gcard__body {
    padding-top: 14px;
  }

  .gcard__eyebrow {
    margin: 0;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.5;
    letter-spacing: var(--g-eyebrow-track, 0.02em);
    text-transform: var(--g-eyebrow-case, none);
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  .gcard__name {
    margin: 0;
    font-family: var(--g-serif, var(--font-heading));
    font-weight: var(--g-display-weight, 400);
    line-height: 1.15;
    color: var(--g-ink, rgb(var(--c-heading)));
  }

  .gcard--family .gcard__name {
    font-size: clamp(1.6rem, 1.4rem + 0.8vw, 2.125rem);
  }

  .gcard--small .gcard__name {
    font-size: clamp(1.3rem, 1.22rem + 0.3vw, 1.45rem);
  }

  .gcard__role {
    margin: 2px 0 0;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  .gcard__meta {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--g-muted, rgb(var(--c-ink) / 0.7));
  }

  .gcard__text {
    margin: 0;
    font-size: 15px;
    line-height: 1.7;
    color: var(--g-body, rgb(var(--c-ink) / 0.8));
  }

  .gcard__meet {
    align-self: flex-start;
    margin-top: 6px;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--g-ink, rgb(var(--c-ink)));
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .gcard--family .gcard__meet {
    margin-top: auto;
    padding-top: 4px;
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  /* The whole card follows the link. */
  .gcard__meet::after {
    content: '';
    position: absolute;
    inset: 0;
  }

  .gcard__meet:hover {
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  @media (prefers-reduced-motion: reduce) {
    .gcard__photo :global(.gcard__img) {
      transition: none;
    }
  }
</style>
