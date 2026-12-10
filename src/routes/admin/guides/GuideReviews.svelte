<script lang="ts">
  /**
   * Guest reviews and films that name this guide. Reviews live in their own
   * collection (Admin › Testimonials); linking one here adds this guide to its
   * guide_ids, so it shows on every profile it names. Changes are written
   * straight away.
   *
   * A written review can only be linked to a guide when it has its platform and
   * a link to the original: the API refuses it otherwise, so this says so first.
   */
  import { createEventDispatcher, onMount } from 'svelte';
  import { ExternalLink, Link2, Search, TriangleAlert } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { readAllPages } from '$lib/faqEntities';
  import StatusBadge from '$lib/components/admin/StatusBadge.svelte';
  import { monthLabel } from './guideForm';

  type Review = {
    id: string;
    kind: string;
    client_name: string;
    video_title: string;
    platform: string;
    rating: number | null;
    travel_month: string;
    source_url: string;
    guide_link_mode: string;
    status: string;
    guide_ids: string[];
  };

  export let guideId: string;
  export let disabled = false;

  const dispatch = createEventDispatcher<{ toast: { message: string; type: 'error' | 'success' } }>();

  const PLATFORMS: Record<string, string> = { tripadvisor: 'Tripadvisor', safaribookings: 'SafariBookings', google: 'Google', youtube: 'YouTube' };
  const KINDS: Record<string, string> = { written: 'Written review', video_testimonial: 'Video testimonial', video_film: 'Film' };
  const MODES: Record<string, string> = { review_of_guide: 'Review of this guide', trip_run_by_emnel: 'Trip run by Emnel' };

  const toReview = (row: Record<string, unknown>): Review => ({
    id: String(row.id),
    kind: String(row.kind ?? 'written'),
    client_name: String(row.client_name ?? ''),
    video_title: String(row.video_title ?? ''),
    platform: String(row.platform ?? ''),
    rating: typeof row.rating === 'number' ? row.rating : row.rating ? Number(row.rating) : null,
    travel_month: String(row.travel_month ?? ''),
    source_url: String(row.source_url ?? ''),
    guide_link_mode: String(row.guide_link_mode ?? 'review_of_guide'),
    status: String(row.status ?? 'draft'),
    guide_ids: Array.isArray(row.guide_ids) ? row.guide_ids.map(String) : []
  });

  let linked: Review[] = [];
  let state: 'loading' | 'ready' | 'failed' = 'loading';
  let busy = '';

  let pickerOpen = false;
  let all: Review[] = [];
  let allState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  let search = '';

  const read = (params: Record<string, string>) =>
    readAllPages<Record<string, unknown>>((page) => api.testimonials.list({ ...params, kind: 'all', status: 'all', limit: 100, page }) as never);

  const load = async () => {
    state = 'loading';
    try {
      linked = (await read({ guide_id: guideId })).map(toReview).filter((r) => r.guide_ids.includes(guideId));
      state = 'ready';
    } catch {
      linked = [];
      state = 'failed';
    }
  };

  const openPicker = async () => {
    pickerOpen = true;
    if (allState === 'ready' || allState === 'loading') return;
    allState = 'loading';
    try {
      all = (await read({})).map(toReview);
      allState = 'ready';
    } catch {
      allState = 'failed';
    }
  };

  onMount(load);

  const toast = (message: string, type: 'error' | 'success' = 'success') => dispatch('toast', { message, type });
  const message = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

  /** A written review without its platform and original link cannot be tied to a guide. */
  const missingSource = (r: Review) => r.kind === 'written' && (!r.platform || !r.source_url);
  const title = (r: Review) => r.client_name || r.video_title || 'Untitled';

  $: needle = search.trim().toLowerCase();
  $: candidates = all
    .filter((r) => !r.guide_ids.includes(guideId) && !linked.some((l) => l.id === r.id))
    .filter((r) => !needle || `${r.client_name} ${r.video_title} ${r.platform}`.toLowerCase().includes(needle))
    .slice(0, 40);

  const link = async (r: Review) => {
    busy = r.id;
    try {
      const ids = [...r.guide_ids.filter((id) => id !== guideId), guideId];
      await api.testimonials.update(r.id, { guide_ids: ids });
      const updated = { ...r, guide_ids: ids };
      linked = [...linked, updated];
      all = all.map((x) => (x.id === r.id ? updated : x));
      toast(`${title(r)} is now linked to this guide.`);
    } catch (err) {
      toast(message(err, 'Could not link the review.'), 'error');
    } finally {
      busy = '';
    }
  };

  const unlink = async (r: Review) => {
    busy = r.id;
    try {
      const ids = r.guide_ids.filter((id) => id !== guideId);
      await api.testimonials.update(r.id, { guide_ids: ids });
      linked = linked.filter((x) => x.id !== r.id);
      all = all.map((x) => (x.id === r.id ? { ...r, guide_ids: ids } : x));
      toast(`${title(r)} is no longer linked to this guide.`);
    } catch (err) {
      toast(message(err, 'Could not unlink the review.'), 'error');
    } finally {
      busy = '';
    }
  };
</script>

<div class="grid gap-4">
  <p class="text-sm text-ink/65">
    Reviews live in their own Guest Reviews collection. Tick the guides each guest named, and the review appears on every one of their profiles.
    Edit the words, rating and placements in <a class="font-semibold text-ink underline underline-offset-4" href="/admin/testimonials">Testimonials</a>.
  </p>

  {#if state === 'loading'}
    <p class="text-sm text-ink/60">Loading linked reviews…</p>
  {:else if state === 'failed'}
    <div class="flex flex-wrap items-center gap-3 border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
      Could not load the linked reviews.
      <button type="button" class="font-semibold underline" on:click={load}>Try again</button>
    </div>
  {:else}
    {#if linked.length}
      <ul class="grid gap-3">
        {#each linked as review (review.id)}
          <li class="flex items-start gap-3 border border-ink/10 bg-surface p-3.5">
            <input
              type="checkbox"
              class="mt-1 h-4 w-4 shrink-0"
              checked
              disabled={disabled || busy === review.id}
              aria-label={`${title(review)}: linked to this guide. Untick to unlink.`}
              title="Untick to unlink this review from the guide"
              on:change={(e) => {
                e.currentTarget.checked = true;
                void unlink(review);
              }}
            />
            <div class="grid min-w-0 flex-1 gap-1.5">
              <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <p class="font-semibold text-ink">
                  {title(review)}{#if review.travel_month} · {monthLabel(review.travel_month)}{/if}
                </p>
                <StatusBadge status={review.status} />
              </div>
              <p class="text-sm text-ink/70">
                {KINDS[review.kind] ?? review.kind}
                {#if review.platform} · {PLATFORMS[review.platform] ?? review.platform}{/if}
                {#if review.rating} · {review.rating} of 5{/if}
                · {MODES[review.guide_link_mode] ?? review.guide_link_mode}
              </p>
              {#if review.source_url}
                <a class="inline-flex w-fit items-center gap-1 text-sm font-semibold text-ink underline underline-offset-4" href={review.source_url} target="_blank" rel="noopener noreferrer">
                  Original review link <ExternalLink size={12} />
                </a>
              {/if}
              {#if missingSource(review)}
                <p class="flex items-start gap-1.5 text-xs font-semibold text-clay">
                  <TriangleAlert size={13} class="mt-0.5 shrink-0" />
                  This written review has no {review.platform ? 'source link' : 'platform or source link'}. The site will not show it with this guide until it has one.
                </p>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="border border-dashed border-ink/15 px-4 py-6 text-center text-sm text-ink/55">No reviews are linked to this guide yet.</p>
    {/if}

    {#if !pickerOpen}
      <button type="button" class="inline-flex h-10 items-center justify-center gap-2 border border-dashed border-ink/25 bg-surface text-sm font-semibold text-ink hover:bg-black/[0.02] disabled:opacity-50" {disabled} on:click={openPicker}>
        <Link2 size={15} /> Link another review
      </button>
    {:else}
      <div class="grid gap-3 border border-ink/15 p-3.5">
        <div class="flex items-center justify-between gap-3">
          <p class="text-[13px] font-semibold text-ink/65">Link another review</p>
          <button type="button" class="text-xs font-semibold text-ink/60 underline" on:click={() => (pickerOpen = false)}>Close</button>
        </div>
        {#if allState === 'loading'}
          <p class="text-sm text-ink/60">Loading reviews…</p>
        {:else if allState === 'failed'}
          <p class="text-sm text-red-700">Could not load the reviews. Close and try again.</p>
        {:else}
          <label class="flex h-10 items-center gap-2 rounded-md border border-ink/15 bg-black/[0.02] px-3 focus-within:border-forest">
            <Search size={15} class="text-ink/45" />
            <input class="min-w-0 flex-1 bg-transparent text-sm outline-none" type="search" placeholder="Search by guest name, film title or platform" bind:value={search} aria-label="Search reviews" />
          </label>
          <ul class="grid max-h-80 gap-1 overflow-auto">
            {#each candidates as review (review.id)}
              <li class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink/[0.07] py-2 last:border-0">
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold text-ink">{title(review)}</span>
                  <span class="block text-xs text-ink/60">
                    {KINDS[review.kind] ?? review.kind}{#if review.platform} · {PLATFORMS[review.platform] ?? review.platform}{/if}{#if review.travel_month} · {monthLabel(review.travel_month)}{/if} · {review.status}
                  </span>
                  {#if missingSource(review)}
                    <span class="mt-0.5 block text-xs font-semibold text-clay">Needs its platform and a link to the original before it can be linked.</span>
                  {/if}
                </span>
                <button
                  type="button"
                  class="h-8 shrink-0 rounded-md border border-ink/15 bg-surface px-3 text-xs font-semibold text-ink shadow-sm hover:bg-black/[0.02] disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={disabled || busy === review.id || missingSource(review)}
                  on:click={() => link(review)}
                >Link</button>
              </li>
            {:else}
              <li class="py-2 text-sm text-ink/60">{needle ? 'No match.' : 'Every review is already linked.'}</li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}
  {/if}
</div>
