<script lang="ts">
  /**
   * Pick several tours, destinations, travel styles or guides. `value` holds
   * the ids in the order they were picked (the first tour is the review's main
   * tour). Every record is listed, drafts marked, with a search box once the
   * list is long.
   */
  import { onMount } from 'svelte';
  import { X } from '@lucide/svelte';
  import { loadEntityOptions, type EntityKind, type EntityOption } from '$lib/admin/entityOptions';

  export let label: string;
  export let kind: EntityKind;
  export let value: string[] = [];
  export let max = 0; // 0 = no limit
  export let hint = '';
  export let disabled = false;
  /** Ids never offered (a guide cannot be their own parent or sibling). */
  export let exclude: string[] = [];

  let options: EntityOption[] = [];
  let loading = true;
  let failed = false;
  let search = '';

  onMount(async () => {
    try {
      options = await loadEntityOptions(kind);
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  });

  $: labelOf = (id: string) => options.find((o) => o.id === id)?.label ?? 'Unknown or deleted record';
  $: needle = search.trim().toLowerCase();
  $: shown = options
    .filter((o) => !value.includes(o.id) && !exclude.includes(o.id) && (!needle || o.label.toLowerCase().includes(needle)))
    .slice(0, 50);
  $: full = max > 0 && value.length >= max;

  const add = (id: string) => {
    if (disabled || full || value.includes(id) || exclude.includes(id)) return;
    value = [...value, id];
    search = '';
  };
  const remove = (id: string) => {
    if (disabled) return;
    value = value.filter((x) => x !== id);
  };
</script>

<fieldset class="grid gap-2" {disabled}>
  <legend class="text-[13px] font-semibold text-ink/65">
    {label}{#if max > 0}<span class="font-normal"> ({value.length} of {max})</span>{/if}
  </legend>
  {#if hint}<p class="text-xs text-ink/60">{hint}</p>{/if}

  {#if value.length}
    <ul class="flex flex-wrap gap-1.5">
      {#each value as id (id)}
        <li class="inline-flex items-center gap-1 rounded-md border border-ink/15 bg-surface px-2 py-1 text-sm text-ink">
          {labelOf(id)}
          {#if options.find((o) => o.id === id)?.status && options.find((o) => o.id === id)?.status !== 'published'}
            <span class="text-xs text-ink/55">(draft)</span>
          {/if}
          <button type="button" class="text-ink/50 hover:text-ink" aria-label={`Remove ${labelOf(id)}`} on:click={() => remove(id)}>
            <X size={14} />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if loading}
    <p class="text-sm text-ink/60">Loading…</p>
  {:else if failed}
    <p class="text-sm text-red-700">Could not load the list. Reload the page to try again.</p>
  {:else if !full}
    <input
      type="search"
      class="h-10 w-full rounded-md border border-ink/15 bg-black/[0.02] px-3 text-sm text-ink outline-none focus:border-forest focus:bg-surface focus:ring-2 focus:ring-forest/20"
      placeholder={`Search ${options.length} to add…`}
      bind:value={search}
      aria-label={`Search ${label}`}
    />
    {#if needle || options.length <= 12}
      <ul class="max-h-56 overflow-auto rounded-md border border-ink/10">
        {#each shown as option (option.id)}
          <li>
            <button type="button" class="flex w-full items-center justify-between px-3 py-1.5 text-left text-sm hover:bg-black/[0.04]" on:click={() => add(option.id)}>
              <span>{option.label}</span>
              {#if option.status && option.status !== 'published'}<span class="text-xs text-ink/55">{option.status}</span>{/if}
            </button>
          </li>
        {:else}
          <li class="px-3 py-1.5 text-sm text-ink/60">No match.</li>
        {/each}
      </ul>
    {/if}
  {/if}
</fieldset>
