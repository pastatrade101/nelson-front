<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import { Check, Minus } from '@lucide/svelte';

  // Two-card "What's included / Not included" block, extracted verbatim from the
  // tour detail page. Driven by PLAIN STRING ARRAYS so campaign/landing pages can
  // pass their own copy — call sites holding records map them to titles themselves.
  export let included: string[] = [];
  export let excluded: string[] = [];
  export let includedTitle: string | undefined = undefined;
  export let excludedTitle: string | undefined = undefined;
  export let includedEmpty: string | undefined = undefined;
  export let excludedEmpty: string | undefined = undefined;
</script>

<div class="mt-8 grid gap-4 md:grid-cols-2">
  <div class="border border-ink/10 bg-surface p-5">
    <h3 class="type-card text-heading">{includedTitle ?? $t('common.included')}</h3>
    {#if included.length}
      <ul class="mt-5 grid gap-3.5">
        {#each included as inc}
          <li class="flex gap-3 text-base leading-[1.75] text-heading">
            <Check size={17} class="mt-0.5 shrink-0 text-clay" strokeWidth={2.4} />
            {inc}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="mt-4 text-base leading-[1.75] text-ink/55">{includedEmpty ?? $t('inclusions_grid.included_empty')}</p>
    {/if}
  </div>
  <div class="border border-ink/10 bg-savanna/45 p-5">
    <h3 class="type-card text-heading">{excludedTitle ?? $t('common.not_included')}</h3>
    {#if excluded.length}
      <ul class="mt-5 grid gap-3.5">
        {#each excluded as exc}
          <li class="flex gap-3 text-base leading-[1.75] text-ink/70">
            <Minus size={17} class="mt-0.5 shrink-0 text-ink/40" strokeWidth={2.4} />
            {exc}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="mt-4 text-base leading-[1.75] text-ink/55">{excludedEmpty ?? $t('inclusions_grid.excluded_empty')}</p>
    {/if}
  </div>
</div>
