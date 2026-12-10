<script context="module" lang="ts">
  /**
   * The `rating_links` setting: the review figures the site shows on the
   * homepage, /about and Our Guides, one row per platform. Edited as strings
   * (so an untouched row is not marked changed) and converted on save.
   */
  export type RatingRow = { platform: string; label: string; rating: string; count: string; url: string; checked_on: string };
  export type RatingLink = { platform: string; label: string; rating: number | null; count: number | null; url: string; checked_on: string | null };

  export const PLATFORM_LABELS: Record<string, string> = {
    safaribookings: 'SafariBookings',
    tripadvisor: 'Tripadvisor',
    google: 'Google'
  };

  const text = (value: unknown) => (value == null ? '' : String(value));

  export const ratingRowsFrom = (raw: unknown): RatingRow[] =>
    (Array.isArray(raw) ? raw : [])
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => ({
        platform: text(item.platform),
        label: text(item.label),
        rating: text(item.rating),
        count: text(item.count),
        url: text(item.url),
        checked_on: text(item.checked_on).slice(0, 10)
      }));

  /** The rows as the setting stores them, or the first problem found. */
  export const ratingLinksFrom = (rows: RatingRow[]): { value: RatingLink[]; error?: undefined } | { value?: undefined; error: string } => {
    const value: RatingLink[] = [];
    for (const [index, row] of rows.entries()) {
      const n = index + 1;
      const platform = row.platform.trim();
      const label = row.label.trim();
      const rating = row.rating.trim().replace(',', '.');
      const count = row.count.trim();
      const url = row.url.trim();
      const checked = row.checked_on.trim();
      if (!platform && !label && !rating && !count && !url && !checked) continue; // an empty row is dropped
      if (!platform) return { error: `Review figures, row ${n}: choose the platform.` };
      if (!label) return { error: `Review figures, row ${n}: add the name shown on the site.` };
      const ratingNumber = rating === '' ? null : Number(rating);
      if (ratingNumber !== null && (!Number.isFinite(ratingNumber) || ratingNumber < 1 || ratingNumber > 5)) {
        return { error: `Review figures, row ${n}: the rating must be a number from 1 to 5, for example 4.9.` };
      }
      if (count !== '' && !/^\d+$/.test(count)) return { error: `Review figures, row ${n}: the review count must be a whole number.` };
      if (url && !/^https:\/\/.+/i.test(url)) return { error: `Review figures, row ${n}: the link must start with https://.` };
      if (checked && !/^\d{4}-\d{2}-\d{2}$/.test(checked)) return { error: `Review figures, row ${n}: choose the date you checked the figures.` };
      value.push({
        platform,
        label,
        rating: ratingNumber,
        count: count === '' ? null : Number(count),
        url,
        checked_on: checked || null
      });
    }
    return { value };
  };
</script>

<script lang="ts">
  import { ArrowDown, ArrowUp, Plus, Trash2 } from '@lucide/svelte';

  export let rows: RatingRow[] = [];

  $: platformOptions = [
    ...Object.entries(PLATFORM_LABELS).map(([value, label]) => ({ value, label })),
    // Keep a platform already saved that this list does not name.
    ...Array.from(new Set(rows.map((r) => r.platform).filter((p) => p && !(p in PLATFORM_LABELS)))).map((p) => ({ value: p, label: p }))
  ];

  const add = () => {
    rows = [...rows, { platform: '', label: '', rating: '', count: '', url: '', checked_on: '' }];
  };
  const remove = (index: number) => {
    rows = rows.filter((_, i) => i !== index);
  };
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    rows = next;
  };
  // Choosing a platform fills in its usual name when none is written yet.
  const choosePlatform = (index: number) => {
    const row = rows[index];
    if (row && !row.label.trim() && PLATFORM_LABELS[row.platform]) {
      row.label = PLATFORM_LABELS[row.platform];
      rows = rows;
    }
  };

  // Edits change the row objects in place; handing the list back keeps a parent
  // that binds to it (and its unsaved-changes count) up to date.
  const touch = () => {
    rows = rows;
  };

  const input =
    'h-10 w-full min-w-0 rounded-md border border-ink/15 bg-black/[0.02] px-3 text-sm text-ink outline-none transition placeholder:text-ink/35 hover:border-ink/25 focus:border-forest focus:bg-surface focus:ring-2 focus:ring-forest/20';
  const fieldLabel = 'grid min-w-0 gap-1 text-[12px] font-semibold text-ink/60';
</script>

<div class="grid gap-3" on:input={touch} on:change={touch}>
  {#if rows.length === 0}
    <p class="rounded-xl border border-dashed border-ink/15 bg-sand/25 py-4 text-center text-xs text-ink/50">No review figures yet. Nothing is shown on the site until you add a row.</p>
  {/if}

  {#each rows as row, i}
    <div class="grid gap-3 rounded-none border border-ink/10 bg-sand/20 p-4">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-bold text-ink/55">{row.label || row.platform || `Row ${i + 1}`}</span>
        <div class="flex gap-1">
          <button type="button" class="grid h-8 w-8 place-items-center rounded-lg border border-ink/10 bg-surface text-ink/55 transition hover:bg-sand/70 disabled:opacity-30" aria-label="Move up" disabled={i === 0} on:click={() => move(i, -1)}><ArrowUp size={14} /></button>
          <button type="button" class="grid h-8 w-8 place-items-center rounded-lg border border-ink/10 bg-surface text-ink/55 transition hover:bg-sand/70 disabled:opacity-30" aria-label="Move down" disabled={i === rows.length - 1} on:click={() => move(i, 1)}><ArrowDown size={14} /></button>
          <button type="button" class="grid h-8 w-8 place-items-center rounded-lg border border-red-200 bg-surface text-red-600 transition hover:bg-red-50" aria-label="Remove row" on:click={() => remove(i)}><Trash2 size={14} /></button>
        </div>
      </div>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[160px_1fr_90px_110px]">
        <label class={fieldLabel}>
          <span>Platform</span>
          <select class={input} bind:value={row.platform} on:change={() => choosePlatform(i)}>
            <option value="">Choose…</option>
            {#each platformOptions as option}<option value={option.value}>{option.label}</option>{/each}
          </select>
        </label>
        <label class={fieldLabel}>
          <span>Name shown on the site</span>
          <input class={input} bind:value={row.label} />
        </label>
        <label class={fieldLabel}>
          <span>Rating</span>
          <input class={input} inputmode="decimal" placeholder="4.9" bind:value={row.rating} />
        </label>
        <label class={fieldLabel}>
          <span>Review count</span>
          <input class={input} inputmode="numeric" placeholder="15" bind:value={row.count} />
        </label>
      </div>
      <div class="grid gap-3 sm:grid-cols-[1fr_180px]">
        <label class={fieldLabel}>
          <span>Link to the reviews</span>
          <input class={input} type="url" placeholder="https://" bind:value={row.url} />
        </label>
        <label class={fieldLabel}>
          <span>Checked on</span>
          <input class={input} type="date" bind:value={row.checked_on} />
        </label>
      </div>
    </div>
  {/each}

  <button type="button" class="inline-flex h-9 items-center gap-1.5 justify-self-start rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" on:click={add}>
    <Plus size={14} />Add platform
  </button>
</div>
