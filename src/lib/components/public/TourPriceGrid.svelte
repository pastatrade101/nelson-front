<script lang="ts">
  import { t } from '$lib/i18n/ui';
  /**
   * "Prices for this safari": comfort level x group size (Nelson's brief,
   * 16 Nov 2026). Every adult price opens the request form at step 2 with that
   * level and group size filled in; an empty cell says "On request" and opens
   * it too. Below the grid, "Plan this trip" opens the form at step 1.
   *
   * Wide screens get a table; phones get one card per comfort level, each
   * listing the traveller rows, with every price at least 44px tall.
   */
  import { createEventDispatcher } from 'svelte';
  import { ArrowRight, MessageCircle } from '@lucide/svelte';
  import { currency, formatUsdWhole } from '$lib/currency';
  import type { GridBand, GridColumn, TierKey } from '$lib/tiers';

  export let columns: GridColumn[] = [];
  /** The first sentence under the heading; the site adds the call to choose. */
  export let note = '';
  export let waHref = '';

  const dispatch = createEventDispatcher<{ cell: { tier: TierKey; band: GridBand }; plan: void; whatsapp: void }>();

  $: intro = `${(note || '').trim() || $t('tour_price_grid.default_note')} ${$t('tour_price_grid.choose')}`;
  // Four levels need more room than three before the table fits beside its labels.
  $: wide = columns.length >= 4 ? 'lg' : 'md';
  $: bands = columns[0]?.cells.map((cell) => cell.band) ?? [];

  const price = (amount: number | null) => (amount ? formatUsdWhole(amount, $currency) : '');
</script>

<h2 class="type-h2 mt-4 text-heading">{$t('tour_price_grid.title')}</h2>
<p class="mt-4 max-w-[680px] text-base leading-[1.75] text-ink/70">{intro}</p>

<!-- Table: wide screens -->
<div class={`mt-8 hidden border border-ink/10 bg-surface ${wide === 'lg' ? 'lg:block' : 'md:block'}`}>
  <div class="grid" style={`grid-template-columns: minmax(150px, 0.8fr) repeat(${columns.length}, minmax(0, 1fr));`} role="table" aria-label={$t('tour_price_grid.table_aria')}>
    <div class="contents" role="row">
      <div class="flex items-end border-b border-ink/10 px-5 pb-4 pt-6 text-[13px] text-ink/60" role="columnheader">{$t('common.travellers')}</div>
      {#each columns as column (column.tier)}
        <div class="border-b border-l border-ink/10 px-4 pb-4 pt-6" role="columnheader">
          <h3 class="font-serif text-[24px] font-normal leading-tight text-heading">{column.label}</h3>
          {#if column.lodges}
            <p class="mt-2 text-[12.5px] leading-[1.55] text-ink/60">{column.lodges}</p>
          {/if}
        </div>
      {/each}
    </div>

    {#each bands as band, row (band.key)}
      <div class="contents" role="row">
        <div class="flex flex-col justify-center border-b border-ink/[0.07] px-5 py-3" role="rowheader">
          <span class="text-[15px] font-semibold text-heading">{band.label}</span>
          {#if band.note}<span class="text-[12.5px] text-ink/55">{band.note}</span>{/if}
        </div>
        {#each columns as column (column.tier)}
          {@const amount = column.cells[row]?.price ?? null}
          <div class="border-b border-l border-ink/[0.07] p-2.5" role="cell">
            <button
              class="price-cell group flex min-h-[64px] w-full flex-col justify-center border border-ink/15 bg-surface px-4 py-2.5 text-left transition hover:border-clay hover:bg-savanna/45 focus-visible:border-clay focus-visible:bg-savanna/45 focus-visible:outline-none"
              type="button"
              aria-label={amount ? $t('tour_price_grid.aria_price', { tier: column.label, band: band.label, price: price(amount) }) : $t('tour_price_grid.aria_request', { tier: column.label, band: band.label })}
              on:click={() => dispatch('cell', { tier: column.tier, band })}
            >
              {#if amount}
                <span class="text-[17px] font-bold leading-tight text-heading [font-variant-numeric:tabular-nums]">{price(amount)}</span>
              {:else}
                <span class="text-[15px] font-semibold leading-tight text-heading">{$t('common.on_request')}</span>
              {/if}
              <span class="mt-0.5 text-[12px] text-ink/55 group-hover:text-clay group-focus-visible:text-clay">
                {amount ? $t('common.per_person') : $t('tour_price_grid.ask_price')}<span class="cell-cta">&nbsp;· {$t('tour_price_grid.request_this')} <ArrowRight size={11} class="inline -translate-y-px" /></span>
              </span>
            </button>
          </div>
        {/each}
      </div>
    {/each}

    <div class="contents" role="row">
      <div class="flex flex-col justify-center bg-savanna/25 px-5 py-4" role="rowheader">
        <span class="text-[15px] font-semibold text-heading">{$t('tour_price_grid.child')}</span>
        <span class="text-[12.5px] text-ink/55">{$t('tour_price_grid.sharing')}</span>
      </div>
      {#each columns as column (column.tier)}
        <div class="flex items-center border-l border-ink/[0.07] bg-savanna/25 px-6 py-4" role="cell">
          <span class="text-[15px] font-semibold text-heading [font-variant-numeric:tabular-nums]">{column.child ? price(column.child) : $t('common.on_request')}</span>
        </div>
      {/each}
    </div>
  </div>
</div>

<!-- Cards: phones and small tablets -->
<div class={`mt-7 grid gap-4 ${wide === 'lg' ? 'lg:hidden' : 'md:hidden'}`}>
  {#each columns as column (column.tier)}
    <article class="border border-ink/10 bg-surface">
      <header class="border-b border-ink/10 px-4 pb-3.5 pt-4">
        <h3 class="font-serif text-[24px] font-normal leading-tight text-heading">{column.label}</h3>
        {#if column.lodges}<p class="mt-1.5 text-[13px] leading-[1.55] text-ink/60">{column.lodges}</p>{/if}
      </header>
      <ul>
        {#each column.cells as cell (cell.band.key)}
          <li class="flex items-center justify-between gap-3 border-b border-ink/[0.07] px-4 py-2">
            <span class="min-w-0">
              <span class="block text-[15px] font-semibold text-heading">{cell.band.label}</span>
              {#if cell.band.note}<span class="block text-[12.5px] text-ink/55">{cell.band.note}</span>{/if}
            </span>
            <button
              class="flex min-h-11 min-w-[132px] shrink-0 flex-col items-end justify-center border border-ink/15 px-3 py-1.5 text-right transition hover:border-clay hover:bg-savanna/45"
              type="button"
              aria-label={cell.price ? $t('tour_price_grid.aria_price', { tier: column.label, band: cell.band.label, price: price(cell.price) }) : $t('tour_price_grid.aria_request', { tier: column.label, band: cell.band.label })}
              on:click={() => dispatch('cell', { tier: column.tier, band: cell.band })}
            >
              <span class="text-[16px] font-bold leading-tight text-heading [font-variant-numeric:tabular-nums]">{cell.price ? price(cell.price) : $t('common.on_request')}</span>
              <span class="text-[11.5px] text-ink/55">{cell.price ? $t('common.per_person') : $t('tour_price_grid.ask_price')}</span>
            </button>
          </li>
        {/each}
        <li class="flex items-center justify-between gap-3 bg-savanna/25 px-4 py-3">
          <span>
            <span class="block text-[15px] font-semibold text-heading">{$t('tour_price_grid.child')}</span>
            <span class="block text-[12.5px] text-ink/55">{$t('tour_price_grid.sharing')}</span>
          </span>
          <span class="pr-3 text-[15px] font-semibold text-heading [font-variant-numeric:tabular-nums]">{column.child ? price(column.child) : $t('common.on_request')}</span>
        </li>
      </ul>
    </article>
  {/each}
</div>

<div class="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
  <p class="max-w-[60ch] text-sm leading-[1.6] text-ink/65">
    {$t('tour_price_grid.indicative')}
  </p>
  <div class="flex shrink-0 flex-col gap-2.5 sm:flex-row">
    <button class="inline-flex min-h-12 items-center justify-center gap-2 bg-deep-green px-6 text-[14px] font-semibold text-white transition hover:bg-forest" type="button" on:click={() => dispatch('plan')}>
      {$t('cta.plan_this_trip')} <ArrowRight size={15} />
    </button>
    {#if waHref}
      <a class="inline-flex min-h-12 items-center justify-center gap-2 border border-ink/20 bg-surface px-6 text-[14px] font-semibold text-heading transition hover:border-deep-green" href={waHref} target="_blank" rel="noopener noreferrer" on:click={() => dispatch('whatsapp')}>
        <MessageCircle size={16} /> {$t('tour_price_grid.ask_wa')}
      </a>
    {/if}
  </div>
</div>

<style>
  /* "Request this" shows on hover and keyboard focus only, as in the layout. */
  .cell-cta {
    display: none;
  }
  .price-cell:hover .cell-cta,
  .price-cell:focus-visible .cell-cta {
    display: inline;
  }
  @media (hover: none) {
    .price-cell:hover .cell-cta {
      display: none;
    }
  }
</style>
