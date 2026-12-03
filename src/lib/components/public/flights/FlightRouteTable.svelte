<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  /**
   * The route finder (hub block 4): every live route in a real <table> that
   * is fully in the server HTML. From and To only hide rows already there;
   * nothing is fetched and the address never changes. On phones each row
   * becomes a small card (CSS only; it is still a table).
   */
  import { onMount } from 'svelte';
  import { trackEvent } from '$lib/analytics';
  import {
    airstripLabel,
    fareShort,
    frequencyLabel,
    routePath,
    type AirstripRef,
    type FlightRouteSummary
  } from '$lib/flights';

  export let routes: FlightRouteSummary[] = [];
  /** An airstrip picked on the map: show routes to or from it. Bound by the page. */
  export let airstripId = '';
  /** The heading id this table is labelled by. */
  export let labelledBy = '';

  let from = '';
  let to = '';
  let ready = false;
  onMount(() => (ready = true));

  const ends = (pick: (r: FlightRouteSummary) => AirstripRef | null) => {
    const seen = new Map<string, AirstripRef>();
    for (const r of routes) {
      const a = pick(r);
      if (a && !seen.has(a.id)) seen.set(a.id, a);
    }
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  };
  $: froms = ends((r) => r.from);
  $: tos = ends((r) => r.to);
  $: picked = airstripId ? [...froms, ...tos].find((a) => a.id === airstripId) ?? null : null;

  $: visible = (r: FlightRouteSummary) =>
    (!from || r.from?.id === from) &&
    (!to || r.to?.id === to) &&
    (!airstripId || r.from?.id === airstripId || r.to?.id === airstripId);
  $: shown = routes.filter(visible).length;

  const changed = () => {
    airstripId = '';
    const code = (id: string) => [...froms, ...tos].find((a) => a.id === id)?.code ?? '';
    trackEvent('flights_filter', { flight_from: code(from) || 'any', flight_to: code(to) || 'any' });
  };
  const reset = () => {
    from = '';
    to = '';
    airstripId = '';
  };
</script>

<div class="finder">
  <!-- Works with JavaScript; without it the full table below is the finder. -->
  <div class="finder-bar" hidden={!ready}>
    <label>{$t('flight_table.from')}
      <select bind:value={from} on:change={changed}>
        <option value="">{$t('flight_table.any_airstrip')}</option>
        {#each froms as a (a.id)}<option value={a.id}>{airstripLabel(a)}</option>{/each}
      </select>
    </label>
    <label>{$t('flight_table.to')}
      <select bind:value={to} on:change={changed}>
        <option value="">{$t('flight_table.any_airstrip')}</option>
        {#each tos as a (a.id)}<option value={a.id}>{airstripLabel(a)}</option>{/each}
      </select>
    </label>
    <p class="finder-count" aria-live="polite">
      {#if picked}{$t('flight_table.routes_for', { name: airstripLabel(picked), shown })}{:else}{$t('flight_table.shown_of', { shown, total: routes.length })}{/if}
      {#if from || to || airstripId}<button type="button" on:click={reset}>{$t('flight_table.show_all')}</button>{/if}
    </p>
  </div>

  <table class="routes" aria-labelledby={labelledBy || undefined}>
    <thead>
      <tr>
        <th scope="col">{$t('flight_table.from')}</th>
        <th scope="col">{$t('flight_table.to')}</th>
        <th scope="col">{$t('flight_table.flight_time')}</th>
        <th scope="col">{$t('flight_table.direct_or_via')}</th>
        <th scope="col">{$t('flight_table.departures')}</th>
        <th scope="col" class="num">{$t('flight_table.from_fare')}</th>
        <th scope="col"><span class="sr-only">{$t('flight_table.route_page')}</span></th>
      </tr>
    </thead>
    <tbody>
      {#each routes as route (route.id)}
        <tr hidden={!visible(route)}>
          <th scope="row" data-label={$t('flight_table.from')}>{airstripLabel(route.from)}</th>
          <td data-label={$t('flight_table.to')}>{airstripLabel(route.to)}</td>
          <td data-label={$t('flight_table.flight_time')} class="tnum">{route.flight_time || '—'}</td>
          <td data-label={$t('flight_table.direct_or_via')}>
            {#if route.routing === 'direct'}{$t('flight_table.direct')}
            {:else if route.routing === 'via'}<span class="via">{$t('flight_table.via', { stops: route.via.map((a) => a.name).join(', ') || $t('flight_table.a_stop') })}</span>
            {:else}—{/if}
          </td>
          <td data-label={$t('flight_table.departures')} class="tnum">{frequencyLabel(route) || '—'}</td>
          <td data-label={$t('flight_table.from_fare')} class="num tnum">{fareShort(route.from_fare_usd)}</td>
          <td class="go">
            <a href={$lh(routePath(route.slug))} on:click={() => trackEvent('flights_route_click', { route_slug: route.slug, page: 'flights' })}>
              {$t('flight_table.route_flight', { name: route.name })}<span aria-hidden="true"> →</span>
            </a>
          </td>
        </tr>
      {/each}
      {#if !shown}
        <tr class="none">
          <td colspan="7">{$t('flight_table.none')}</td>
        </tr>
      {/if}
    </tbody>
  </table>
  <p class="finder-note">{$t('flight_table.note')}</p>
</div>

<style>
  .finder-bar {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px 16px;
    align-items: end;
    padding: 14px 0;
    background: rgb(var(--c-canvas));
  }
  .finder-bar[hidden] { display: none; }
  .finder-bar label { display: block; min-width: 0; font-size: 13px; font-weight: 600; color: rgb(var(--c-heading)); }
  .finder-bar select {
    display: block; width: 100%; margin-top: 6px; border: 1px solid rgb(var(--c-ink) / 0.2); border-radius: 0;
    background: #fff; padding: 10px 12px; font-size: 16px; font-weight: 400; color: rgb(var(--c-ink));
  }
  .finder-bar select:focus { outline: 2px solid rgb(var(--c-emnel-gold)); outline-offset: 1px; }
  .finder-count { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: rgb(var(--c-ink) / 0.65); }
  .finder-count button { font-weight: 600; color: rgb(var(--c-forest)); }
  .finder-count button:hover { color: rgb(var(--c-heading)); }

  .routes { width: 100%; border-collapse: collapse; font-size: 15px; }
  .routes thead th {
    padding: 10px 12px 10px 0; border-bottom: 1px solid rgb(var(--c-ink) / 0.25);
    text-align: left; font-size: 13px; font-weight: 600; color: rgb(var(--c-ink) / 0.6);
  }
  .routes tbody th,
  .routes tbody td { padding: 14px 12px 14px 0; border-bottom: 1px solid rgb(var(--c-ink) / 0.1); text-align: left; vertical-align: top; }
  .routes tbody th { font-weight: 600; color: rgb(var(--c-heading)); }
  .routes tr[hidden] { display: none; }
  .num { text-align: right !important; }
  .tnum { font-variant-numeric: tabular-nums; }
  .via { color: rgb(var(--c-ink) / 0.6); }
  .go { text-align: right !important; white-space: nowrap; }
  .go a { font-weight: 600; color: rgb(var(--c-forest)); }
  .go a:hover { color: rgb(var(--c-heading)); }
  .none td { color: rgb(var(--c-ink) / 0.7); }
  .finder-note { margin-top: 12px; font-size: 13px; color: rgb(var(--c-ink) / 0.6); }

  /* Phones: each row a card, the column names beside the values. */
  @media (max-width: 767px) {
    .finder-bar { position: sticky; top: var(--nav-h, 64px); z-index: 5; }
    .routes thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .routes tbody tr { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; padding: 16px 0; border-bottom: 1px solid rgb(var(--c-ink) / 0.12); }
    .routes tbody th,
    .routes tbody td { padding: 0; border: 0; }
    .routes tbody [data-label]::before {
      content: attr(data-label); display: block; font-size: 12px; font-weight: 400; color: rgb(var(--c-ink) / 0.55);
    }
    .num { text-align: left !important; }
    .go { grid-column: 1 / -1; text-align: left !important; white-space: normal; padding-top: 6px !important; }
    .none td { grid-column: 1 / -1; }
  }
</style>
