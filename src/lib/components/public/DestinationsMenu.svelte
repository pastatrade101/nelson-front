<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  /**
   * The Destinations menu (desktop). The same links as the hub brief
   * ($lib/destinationHubs.menuHubs): a column per country with its hubs, their
   * regions, places and gateways as photo rows; a photograph on the right that
   * follows the row pointed at; and a dark strip with the ways out.
   *
   * It is always in the page's HTML, so search engines and AI crawlers follow
   * every link; it is only shown while open. It hangs from the header, not from
   * the nav item, and is centred on the page by CSS alone, so it can never run
   * off either edge; a notch points back at "Destinations". Photos load the
   * first time it opens, each at the size its slot needs.
   */
  import { tick } from 'svelte';
  import { ArrowRight, Compass } from '@lucide/svelte';
  import { cdnUrl, imgUrl } from '$lib/img';
  import { imageMeta, requestImageMeta, srcsetFor, variantBase } from '$lib/responsiveImage';
  import { menuCountries, type MenuHub, type MenuLink } from '$lib/destinationHubs';

  export let hubs: MenuHub[] = [];
  export let open = false;
  export let id = 'dd-destinations';
  /** Every published place, route and gateway. */
  export let total = 0;
  /** Called after a link in the menu is followed (it may lead to the page already open). */
  export let onClose: () => void = () => {};

  $: countries = menuCountries(hubs);
  // The first country's main hub runs in two columns of rows when it is long.
  $: wideFirst = countries.length > 1 && (countries[0]?.hubs[0]?.links.length ?? 0) >= 4;
  $: gridColumns = [
    ...countries.map((_, i) => (i === 0 && wideFirst ? 'minmax(0, 1.75fr)' : 'minmax(0, 1fr)')),
    'minmax(0, 1.05fr)'
  ].join(' ');

  const places = (n: number, tr: (key: string, params?: Record<string, number>) => string) => tr('destinations_menu.places', { count: n });

  // ── The photograph: the row pointed at, else the first hub ───────────────
  type Shown = Pick<MenuLink, 'key' | 'label' | 'href' | 'image' | 'thumb' | 'description'>;
  const asShown = ({ key, label, href, image, thumb, description }: MenuHub | MenuLink): Shown =>
    ({ key: `${key}`, label, href, image, thumb, description });
  let pointed: Shown | null = null;
  $: opening = hubs[0] ? asShown(hubs[0]) : null;
  $: shown = pointed ?? opening;
  const point = (item: MenuHub | MenuLink) => (pointed = asShown(item));

  // ── Opening: reset the photograph, fetch photo sizes once, place the notch ─
  let panel: HTMLElement;
  let armed = false;
  let wasOpen = false;
  let notchX = 0;
  $: if (open !== wasOpen) {
    wasOpen = open;
    if (open) opened();
  }

  function opened() {
    pointed = null;
    if (!armed) {
      armed = true;
      for (const hub of hubs) {
        requestImageMeta(hub.image);
        for (const link of hub.links) requestImageMeta(link.image);
      }
    }
    void tick().then(() => requestAnimationFrame(placeNotch));
  }

  function placeNotch() {
    if (!open || !panel) return;
    const trigger = panel.parentElement?.firstElementChild;
    const card = panel.firstElementChild;
    if (!trigger || !card) return;
    const t = trigger.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    if (!c.width) return;
    notchX = Math.round(Math.min(Math.max(t.left + t.width / 2 - c.left, 28), c.width - 28));
  }

  // ── Keyboard: arrows walk the links in reading order; up past the first
  //    returns to the toggle. Following a link closes the menu, after the
  //    click has finished so the router still sees it. ──────────────────────
  const panelLinks = () => Array.from(panel?.querySelectorAll<HTMLAnchorElement>('a[href]:not([tabindex="-1"])') ?? []);

  function onKeydown(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const links = panelLinks();
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'ArrowDown' ? Math.min(index + 1, links.length - 1) : index - 1;
    if (next < 0) document.querySelector<HTMLElement>(`[aria-controls="${id}"]`)?.focus();
    else links[next]?.focus();
  }

  function onClick(event: MouseEvent) {
    if ((event.target as Element | null)?.closest?.('a[href]')) setTimeout(onClose);
  }
</script>

<svelte:window on:resize={placeNotch} />

{#snippet photo(src: string, thumb: string, sizes: string, cls: string)}
  {@const base = variantBase(src)}
  {@const meta = src ? $imageMeta[src] : undefined}
  {#if base && meta && meta.widths?.length}
    <picture>
      {#if meta.hasAvif}<source type="image/avif" srcset={srcsetFor(base, meta.widths, 'avif')} {sizes} />{/if}
      <source type="image/webp" srcset={srcsetFor(base, meta.widths, 'webp')} {sizes} />
      <img class={cls} src={cdnUrl(thumb) || imgUrl(src, 640)} alt="" decoding="async" />
    </picture>
  {:else if (thumb || src) && (!base || meta !== undefined)}
    <!-- No smaller sizes on file: the thumbnail (600px) serves every slot. -->
    <img class={cls} src={cdnUrl(thumb) || imgUrl(src, 640)} alt="" decoding="async" />
  {/if}
{/snippet}

{#snippet row(link: MenuLink)}
  <a
    class="dm-row"
    class:is-shown={pointed?.key === link.key}
    href={$lh(link.href)}
    on:pointerenter={() => point(link)}
    on:focus={() => point(link)}
  >
    <span class="dm-thumb" style:background-color={$imageMeta[link.image]?.dominantColor || undefined}>
      {#if armed}{@render photo(link.image, link.thumb, '48px', 'dm-thumb-img')}{/if}
    </span>
    <span class="dm-text">
      <span class="dm-name">{link.label}</span>
      {#if link.note}<span class="dm-note">{link.note}</span>{/if}
    </span>
    <span class="dm-go" aria-hidden="true"><ArrowRight size={15} strokeWidth={2.2} /></span>
  </a>
{/snippet}

{#snippet hubBlock(hub: MenuHub, level: 'main' | 'sub', two: boolean)}
  <section class="dm-hub" aria-labelledby={`${id}-${hub.key}`}>
    <svelte:element this={level === 'main' ? 'h2' : 'h3'} class="dm-title" class:dm-title-sub={level === 'sub'} id={`${id}-${hub.key}`}>
      <a href={$lh(hub.href)} on:pointerenter={() => point(hub)} on:focus={() => point(hub)}>{hub.label}</a>
      {#if hub.count}<span class="dm-count">{places(hub.count, $t)}</span>{/if}
    </svelte:element>
    {#if hub.links.length}
      <ul class="dm-list" class:dm-list-2={two}>
        {#each hub.links as link (link.key)}<li>{@render row(link)}</li>{/each}
      </ul>
    {/if}
    <a class="dm-more" href={$lh(hub.href)}>
      {$t('destinations_menu.all_hub', { name: hub.label })}
      <span class="dm-arrow" aria-hidden="true"><ArrowRight size={14} strokeWidth={2.4} /></span>
    </a>
  </section>
{/snippet}

<!-- Arrow keys and link clicks are handled once here for every link inside. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  {id}
  bind:this={panel}
  class="dm"
  class:is-open={open}
  style:--notch-x={notchX ? `${notchX}px` : undefined}
  role="region"
  aria-label={$t('nav.destinations')}
  on:keydown={onKeydown}
  on:click={onClick}
>
  <div class="dm-card">
    <div class="dm-body" style:grid-template-columns={gridColumns}>
      {#each countries as group, c (group.country)}
        {@const main = group.hubs[0]}
        {@const rest = group.hubs.slice(1)}
        <div class="dm-col">
          {@render hubBlock(main, 'main', c === 0 && wideFirst)}
          {#if rest.length}
            <div class="dm-sub" class:dm-sub-2={rest.length > 1}>
              {#each rest as hub (hub.key)}{@render hubBlock(hub, 'sub', false)}{/each}
            </div>
          {/if}
        </div>
      {/each}

      <div class="dm-aside">
        {#if shown}
          <a class="dm-preview" href={$lh(shown.href)} tabindex="-1" aria-hidden="true">
            {#key shown.key}
              {#if armed}{@render photo(shown.image, shown.thumb, '380px', 'dm-preview-img')}{/if}
              <span class="dm-caption">
                <span class="dm-caption-title">{shown.label}</span>
                {#if shown.description}<span class="dm-caption-text">{shown.description}</span>{/if}
                <span class="dm-cta">{$t('cta.explore')} <ArrowRight size={14} strokeWidth={2.4} /></span>
              </span>
            {/key}
          </a>
        {/if}
      </div>
    </div>

    <div class="dm-strip">
      <a class="dm-strip-link" href={$lh('/destinations')}>
        <span class="dm-strip-icon" aria-hidden="true"><Compass size={17} strokeWidth={1.8} /></span>
        {total ? $t('destinations_menu.all_total', { total }) : $t('destinations_menu.every_destination')}
        <span class="dm-arrow" aria-hidden="true"><ArrowRight size={15} strokeWidth={2.4} /></span>
      </a>
      <span class="dm-strip-end">
        <span class="dm-muted">{$t('destinations_menu.not_sure')}</span>
        <a class="dm-strip-cta" href={$lh('/plan-my-trip')}>
          {$t('cta.begin_your_journey')}
          <span class="dm-arrow" aria-hidden="true"><ArrowRight size={15} strokeWidth={2.4} /></span>
        </a>
      </span>
    </div>
  </div>
</div>

<style>
  /* ── The panel: hangs from the header (the nav item is not positioned), ──
     centred on the page, 12px below the bar for the notch and as the bridge
     the pointer crosses from the word. */
  .dm {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    z-index: 50;
    width: min(1180px, calc(100vw - 48px));
    margin-inline: auto;
    padding-top: 12px;
    color: rgb(var(--c-ink));
    text-align: left;
  }
  .dm:not(.is-open) { display: none; }

  .dm-card {
    position: relative;
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - var(--header-h, var(--nav-h, 96px)) - 28px);
    max-height: calc(100dvh - var(--header-h, var(--nav-h, 96px)) - 28px);
    overflow-y: auto;
    overscroll-behavior: contain;
    border: 1px solid rgb(var(--c-ink) / 0.08);
    background: #faf8f4;
    box-shadow: 0 44px 80px -44px rgb(28 26 22 / 0.55), 0 14px 26px -18px rgb(28 26 22 / 0.28);
    animation: dm-unroll 620ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  /* Unrolls down from the header; the clip reaches past the sides and foot so
     the shadow comes down with the card. */
  @keyframes dm-unroll {
    from { clip-path: inset(-2px -120px 100% -120px); opacity: 0.4; transform: translateY(-10px); }
    40% { opacity: 1; }
    to { clip-path: inset(-2px -120px -120px -120px); transform: none; }
  }

  /* Points back at "Destinations". On the wrapper, so the card's scroll never clips it. */
  .dm::before {
    position: absolute;
    top: 6px;
    left: calc(var(--notch-x, 50%) - 7px);
    z-index: 2;
    width: 14px;
    height: 14px;
    border-top: 1px solid rgb(var(--c-ink) / 0.08);
    border-left: 1px solid rgb(var(--c-ink) / 0.08);
    background: #faf8f4;
    content: '';
    transform: rotate(45deg);
    animation: dm-notch 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  @keyframes dm-notch { from { opacity: 0; transform: translateY(6px) rotate(45deg); } }

  /* ── Columns, split by hairlines that draw themselves down ─────────────── */
  .dm-body { display: grid; padding: 28px 30px 30px; }
  .dm-body > * + * {
    margin-left: 28px;
    padding-left: 28px;
    background: linear-gradient(rgb(var(--c-ink) / 0.09), rgb(var(--c-ink) / 0.09)) 0 0 / 1px 100% no-repeat;
  }
  .dm-col, .dm-hub { display: flex; flex-direction: column; min-width: 0; }

  .dm-title { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; margin: 0 0 14px 8px; }
  .dm-title a {
    color: rgb(var(--c-heading));
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 28px;
    font-weight: 600;
    line-height: 1.05;
    text-decoration: none;
    transition: color 150ms ease;
  }
  .dm-title a:hover { color: rgb(var(--c-forest)); }
  .dm-title-sub a { font-size: 23px; }
  .dm-count { color: rgb(var(--c-ink) / 0.5); font-size: 12.5px; font-weight: 500; font-variant-numeric: tabular-nums; }

  .dm-list { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; }
  .dm-list-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 10px; }

  /* ── A row: photo, name, one line under it; lifts to white when pointed at ─ */
  .dm-row {
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr) 16px;
    align-items: center;
    gap: 0 14px;
    padding: 8px;
    color: rgb(var(--c-ink));
    text-decoration: none;
    transition: background-color 160ms ease, box-shadow 200ms ease;
  }
  .dm-row:hover, .dm-row.is-shown, .dm-row:focus-visible {
    background: #fff;
    box-shadow: 0 1px 2px rgb(28 26 22 / 0.06), 0 12px 22px -18px rgb(28 26 22 / 0.45);
  }
  .dm-thumb { position: relative; display: block; width: 48px; height: 48px; overflow: hidden; background-color: rgb(var(--c-savanna)); }
  .dm-thumb :global(.dm-thumb-img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    animation: dm-fade 420ms ease both;
    transition: transform 500ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .dm-row:hover .dm-thumb :global(.dm-thumb-img), .dm-row.is-shown .dm-thumb :global(.dm-thumb-img) { transform: scale(1.08); }
  @keyframes dm-fade { from { opacity: 0; } }
  .dm-text { display: grid; gap: 2px; min-width: 0; }
  .dm-name { color: rgb(var(--c-heading)); font-size: 14.5px; font-weight: 600; line-height: 1.3; }
  .dm-note { overflow: hidden; color: rgb(var(--c-ink) / 0.55); font-size: 12.5px; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }
  .dm-go { display: grid; color: rgb(var(--c-forest)); opacity: 0; translate: -4px 0; transition: opacity 160ms ease, translate 200ms ease; }
  .dm-row:hover .dm-go, .dm-row.is-shown .dm-go, .dm-row:focus-visible .dm-go { opacity: 1; translate: 0 0; }

  .dm-more {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    align-self: flex-start;
    margin: 12px 0 0 8px;
    color: rgb(var(--c-forest));
    font-size: 13.5px;
    font-weight: 700;
    text-decoration: none;
    transition: color 140ms ease;
  }
  .dm-more:hover { color: rgb(var(--c-heading)); }
  .dm-arrow { display: inline-grid; transition: translate 200ms ease; }
  .dm-more:hover .dm-arrow, .dm-strip-link:hover .dm-arrow, .dm-strip-cta:hover .dm-arrow { translate: 3px 0; }

  /* Smaller hubs of the same country (Zanzibar, Kilimanjaro) under a hairline. */
  .dm-sub { display: grid; gap: 20px 24px; margin-top: 22px; padding-top: 20px; border-top: 1px solid rgb(var(--c-ink) / 0.09); }
  .dm-sub-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }

  /* ── The photograph: follows the row pointed at ───────────────────────── */
  .dm-aside { display: grid; min-width: 0; }
  .dm-preview {
    position: relative;
    isolation: isolate;
    display: grid;
    align-items: end;
    min-height: 380px;
    overflow: hidden;
    background: rgb(var(--c-deep-green));
    color: #fff;
    text-decoration: none;
  }
  .dm-preview :global(.dm-preview-img) {
    position: absolute;
    inset: 0;
    z-index: -2;
    width: 100%;
    height: 100%;
    object-fit: cover;
    /* Settles, then never quite stops: a slow push while it is on screen. */
    animation: dm-show 620ms cubic-bezier(0.16, 1, 0.3, 1) both, dm-drift 14s ease-in-out 620ms infinite alternate;
  }
  @keyframes dm-show { from { opacity: 0; transform: scale(1.1); } }
  @keyframes dm-drift { to { transform: scale(1.06) translate3d(-1%, -0.6%, 0); } }
  .dm-preview::after {
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(0deg, rgb(18 17 15 / 0.88) 0%, rgb(18 17 15 / 0.42) 36%, rgb(18 17 15 / 0) 62%);
    content: '';
  }
  .dm-caption { display: grid; gap: 8px; padding: 24px; animation: dm-rise 420ms cubic-bezier(0.16, 1, 0.3, 1) 90ms both; }
  @keyframes dm-rise { from { opacity: 0; transform: translateY(8px); } }
  .dm-caption-title { color: #fff; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 30px; font-weight: 600; line-height: 1.04; text-wrap: balance; }
  .dm-caption-text {
    display: -webkit-box;
    overflow: hidden;
    color: rgb(255 255 255 / 0.82);
    font-size: 13px;
    line-height: 1.5;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }
  .dm-cta { display: inline-flex; align-items: center; gap: 6px; color: rgb(var(--c-emnel-gold)); font-size: 13.5px; font-weight: 700; }

  /* ── The strip: charcoal, the ways out ─────────────────────────────────── */
  .dm-strip {
    position: sticky;
    bottom: 0;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 28px;
    margin-top: auto;
    padding: 12px 30px;
    background: rgb(var(--c-deep-green));
    color: #fff;
  }
  .dm-strip-link { display: inline-flex; align-items: center; gap: 12px; color: #fff; font-size: 14.5px; font-weight: 700; text-decoration: none; transition: color 140ms ease; }
  .dm-strip-link:hover { color: rgb(var(--c-emnel-gold)); }
  .dm-strip-icon { display: grid; place-items: center; width: 34px; height: 34px; background: rgb(var(--c-emnel-gold)); color: rgb(var(--c-deep-green)); }
  .dm-strip-end { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
  .dm-muted { color: rgb(255 255 255 / 0.62); font-size: 14px; }
  .dm-strip-cta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 42px;
    padding: 0 18px;
    background: rgb(var(--c-emnel-gold));
    color: rgb(var(--c-deep-green));
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
    transition: background-color 150ms ease;
  }
  .dm-strip-cta:hover { background: rgb(var(--c-savanna)); }

  .dm a:focus-visible { outline: 2px solid rgb(var(--c-emnel-gold)); outline-offset: 2px; }

  /* ── The entrance (~650 ms): the card unrolls, hairlines draw, each column's
     title and rows rise in turn, the photograph wipes up, the strip lifts in. ─ */
  .dm-body > * { --c: 0; }
  .dm-body > :nth-child(2) { --c: 1; }
  .dm-body > :nth-child(3) { --c: 2; }
  .dm-body > :nth-child(n + 4) { --c: 3; }
  .dm-body > * + * { animation: dm-line 620ms cubic-bezier(0.16, 1, 0.3, 1) calc(90ms + var(--c) * 60ms) both; }
  @keyframes dm-line { from { background-size: 1px 0; } }
  .dm-col > .dm-hub > .dm-title,
  .dm-col > .dm-hub > .dm-list > li,
  .dm-col > .dm-hub > .dm-more,
  .dm-sub {
    animation: dm-in 560ms cubic-bezier(0.16, 1, 0.3, 1) calc(110ms + var(--c, 0) * 70ms + var(--k, 0) * 34ms) both;
  }
  .dm-list > li:nth-child(1) { --k: 1; }
  .dm-list > li:nth-child(2) { --k: 2; }
  .dm-list > li:nth-child(3) { --k: 3; }
  .dm-list > li:nth-child(4) { --k: 4; }
  .dm-list > li:nth-child(5) { --k: 5; }
  .dm-list > li:nth-child(6) { --k: 6; }
  .dm-list > li:nth-child(n + 7) { --k: 7; }
  .dm-more { --k: 8; }
  .dm-sub { --k: 9; }
  .dm-col > .dm-hub > .dm-list-2 > li:nth-child(even) { animation-delay: calc(130ms + var(--c, 0) * 70ms + var(--k, 0) * 34ms); }
  @keyframes dm-in { from { opacity: 0; transform: translate3d(0, 12px, 0); } }
  .dm-aside { animation: dm-wipe 760ms cubic-bezier(0.16, 1, 0.3, 1) 140ms both; }
  @keyframes dm-wipe { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0); } }
  .dm-strip { animation: dm-strip 420ms cubic-bezier(0.16, 1, 0.3, 1) 60ms both; }
  .dm-strip > * { animation: dm-in 420ms cubic-bezier(0.16, 1, 0.3, 1) 120ms both; }
  .dm-strip > :nth-child(2) { animation-delay: 160ms; }
  @keyframes dm-strip { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0); } }

  @media (prefers-reduced-motion: reduce) {
    .dm *, .dm::before, .dm :global(*) { animation: none !important; }
    .dm-row, .dm-go, .dm-arrow, .dm-thumb :global(.dm-thumb-img) { transition: none; }
  }
</style>
