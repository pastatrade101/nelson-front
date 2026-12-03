<script lang="ts">
  import { t, lh, fmt } from '$lib/i18n/ui';
  /**
   * One airstrip: its photo, code, the area it serves, the drive to camps,
   * a few lodges near it and its destination guide. Hub block 5, and the
   * arrival card on a route page.
   */
  import { destinationPath } from '$lib/destinationHubs';
  import type { FlightAirstrip } from '$lib/flights';
  import ResponsiveImage from '../ResponsiveImage.svelte';

  export let airstrip: FlightAirstrip;
  export let headingLevel: 2 | 3 = 3;
  /** How many lodge links to show. */
  export let lodgeLimit = 3;
  /** Wide layout (photo beside the text), for the route page. */
  export let wide = false;

  $: lodges = airstrip.lodges.slice(0, lodgeLimit);
  $: guide = airstrip.destination
    ? { href: $lh(destinationPath(airstrip.destination as Parameters<typeof destinationPath>[0])), label: $t('airstrip_card.guide', { name: airstrip.destination.name }) }
    : null;
</script>

<article id={`airstrip-${airstrip.slug}`} class={`airstrip ${wide ? 'wide' : ''}`}>
  {#if airstrip.image_url}
    <div class="photo">
      <ResponsiveImage
        src={airstrip.image_url}
        alt={airstrip.image_alt || $t('airstrip_card.near_alt', { name: airstrip.name })}
        imgClass="h-full w-full object-cover"
        sizes={wide ? '(min-width:1024px) 420px, 100vw' : '(min-width:1024px) 340px, (min-width:640px) 50vw, 100vw'}
        width={720}
      />
    </div>
  {/if}
  <div class="body">
    <svelte:element this={`h${headingLevel}`} class="name">
      {airstrip.name}{#if airstrip.code}<span class="code">{airstrip.code}</span>{/if}
    </svelte:element>
    {#if airstrip.area_served}<p class="area">{airstrip.area_served}</p>{/if}
    {#if airstrip.short_description}<p class="desc">{airstrip.short_description}</p>{/if}
    <dl>
      {#if airstrip.drive_time}
        <div><dt>{$t('airstrip_card.drive_to_camps')}</dt><dd>{airstrip.drive_time}</dd></div>
      {/if}
      {#if lodges.length}
        <div>
          <dt>{$t('airstrip_card.stays_nearby')}</dt>
          <dd>
            {#each lodges as lodge, i (lodge.id)}{#if i}, {/if}<a href={$lh(`/accommodation/${lodge.slug}`)}>{lodge.name}</a>{/each}
          </dd>
        </div>
      {/if}
    </dl>
    {#if guide}<a class="guide" href={guide.href}>{guide.label} <span aria-hidden="true">→</span></a>{/if}
  </div>
</article>

<style>
  .airstrip { display: flex; flex-direction: column; min-width: 0; height: 100%; border: 1px solid rgb(var(--c-ink) / 0.1); background: #fff; scroll-margin-top: calc(var(--nav-h, 64px) + 24px); }
  .airstrip:target { outline: 2px solid rgb(var(--c-emnel-gold)); outline-offset: 2px; }
  .photo { aspect-ratio: 16 / 10; overflow: hidden; background: #efe8da; }
  .body { display: flex; flex: 1; flex-direction: column; padding: 20px; }
  .name { display: flex; align-items: baseline; gap: 10px; font-family: var(--font-serif, Georgia, serif); font-size: 22px; font-weight: 400; line-height: 1.2; color: rgb(var(--c-heading)); }
  .code { border: 1px solid rgb(var(--c-ink) / 0.25); padding: 1px 6px; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; color: rgb(var(--c-ink) / 0.7); font-family: ui-sans-serif, system-ui, sans-serif; }
  .area { margin-top: 6px; font-size: 14px; font-weight: 600; color: rgb(var(--c-ink) / 0.75); }
  .desc { margin-top: 8px; font-size: 14px; line-height: 1.65; color: rgb(var(--c-ink) / 0.7); }
  dl { margin-top: 12px; display: grid; gap: 10px; }
  dl div { border-top: 1px solid rgb(var(--c-ink) / 0.1); padding-top: 10px; }
  dt { font-size: 13px; color: rgb(var(--c-ink) / 0.55); }
  dd { margin-top: 2px; font-size: 14px; line-height: 1.6; color: rgb(var(--c-heading)); }
  dd a { font-weight: 600; color: rgb(var(--c-forest)); }
  dd a:hover { color: rgb(var(--c-heading)); }
  .guide { margin-top: auto; padding-top: 16px; font-size: 14px; font-weight: 600; color: rgb(var(--c-forest)); }
  .guide:hover { color: rgb(var(--c-heading)); }
  @media (min-width: 768px) {
    .wide { flex-direction: row; }
    .wide .photo { width: 42%; flex-shrink: 0; aspect-ratio: auto; min-height: 260px; }
  }
</style>
