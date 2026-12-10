<script lang="ts">
  /**
   * A short list of words or links (regions, web addresses), added one at a
   * time with Enter or the Add button and removed with the x on each.
   * `check` returns a message when a value cannot be added.
   */
  import { X } from '@lucide/svelte';

  export let label: string;
  export let name: string;
  export let value: string[] = [];
  export let placeholder = '';
  export let hint = '';
  export let type: 'text' | 'url' = 'text';
  /** Split a typed or pasted "Serengeti, Ngorongoro" into two entries. */
  export let splitCommas = false;
  export let check: (entry: string) => string = () => '';
  export let display: (entry: string) => string = (entry) => entry;

  let draft = '';
  let problem = '';

  const add = () => {
    const entries = (splitCommas ? draft.split(',') : [draft]).map((e) => e.trim()).filter(Boolean);
    if (!entries.length) return;
    for (const entry of entries) {
      const message = check(entry);
      if (message) {
        problem = message;
        return;
      }
    }
    const next = [...value];
    for (const entry of entries) if (!next.some((v) => v.toLowerCase() === entry.toLowerCase())) next.push(entry);
    value = next;
    draft = '';
    problem = '';
  };

  const remove = (entry: string) => (value = value.filter((v) => v !== entry));

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      add();
    }
  };
</script>

<div class="grid min-w-0 gap-1.5">
  <label class="text-[13px] font-semibold text-ink/65" for={`tags-${name}`}>{label}</label>
  {#if hint}<p class="text-xs text-ink/55">{hint}</p>{/if}
  {#if value.length}
    <ul class="flex flex-wrap gap-1.5">
      {#each value as entry (entry)}
        <li class="inline-flex max-w-full items-center gap-1 rounded-md border border-ink/15 bg-surface px-2 py-1 text-sm text-ink">
          <span class="min-w-0 break-all">{display(entry)}</span>
          <button type="button" class="shrink-0 text-ink/50 hover:text-ink" aria-label={`Remove ${display(entry)}`} on:click={() => remove(entry)}>
            <X size={14} />
          </button>
        </li>
      {/each}
    </ul>
  {/if}
  <div class="flex min-w-0 gap-2">
    <input
      id={`tags-${name}`}
      {name}
      {type}
      class="h-10 w-full min-w-0 rounded-md border border-ink/15 bg-black/[0.02] px-3 text-sm text-ink outline-none transition placeholder:text-ink/35 focus:border-forest focus:bg-surface focus:ring-2 focus:ring-forest/20"
      {placeholder}
      bind:value={draft}
      on:keydown={onKey}
      on:input={() => (problem = '')}
    />
    <button
      type="button"
      class="h-10 shrink-0 rounded-md border border-ink/15 bg-surface px-3 text-sm font-semibold text-ink shadow-sm transition hover:bg-black/[0.02] disabled:opacity-50"
      disabled={!draft.trim()}
      on:click={add}
    >Add</button>
  </div>
  {#if problem}<p class="text-xs font-semibold text-red-700" role="alert">{problem}</p>{/if}
</div>
