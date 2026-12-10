<script lang="ts">
  /**
   * The guide's photos. They are ordinary gallery rows (one store for every
   * photo, plan C7) carrying this guide in guide_ids, a tag and, for photos
   * with guests, the guests' consent and when it was recorded.
   *
   * Adding a photo creates its gallery row straight away, as a draft. Caption,
   * tag, consent and status are edited on the card and saved with the guide (or
   * with the card's own Save). The "guests have agreed" box writes consent and
   * today's date to every photo with guests at once.
   */
  import { createEventDispatcher, onMount, tick } from 'svelte';
  import { ImagePlus, RotateCcw, Unlink, Upload } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { readAllPages } from '$lib/faqEntities';
  import { imgUrl } from '$lib/img';
  import MediaPicker from '$lib/components/admin/MediaPicker.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';
  import { today, longDate } from './guideForm';

  type Tag = '' | 'with_guests' | 'in_the_field';
  type Status = 'draft' | 'published' | 'archived';
  type Photo = {
    id: string;
    image_url: string;
    alt_text: string;
    caption: string;
    guide_tag: Tag;
    guest_consent: boolean;
    consent_recorded_on: string;
    status: Status;
    guide_ids: string[];
  };

  export let guideId: string;
  /** Edits on the cards that are not saved yet (the page's unsaved-changes guard reads it). */
  export let dirty = false;
  export let disabled = false;

  const dispatch = createEventDispatcher<{ toast: { message: string; type: 'error' | 'success' } }>();

  let photos: Photo[] = [];
  let saved: Record<string, Photo> = {};
  let state: 'loading' | 'ready' | 'failed' = 'loading';
  let busy = '';
  let picked = '';
  let fileInput: HTMLInputElement;
  let uploadNote = '';
  let withdrawOpen = false;
  let cardErrors: Record<string, string> = {};

  const toPhoto = (row: Record<string, unknown>): Photo => ({
    id: String(row.id),
    image_url: String(row.image_url ?? ''),
    alt_text: String(row.alt_text ?? ''),
    caption: String(row.caption ?? ''),
    guide_tag: row.guide_tag === 'with_guests' || row.guide_tag === 'in_the_field' ? row.guide_tag : '',
    guest_consent: Boolean(row.guest_consent),
    consent_recorded_on: row.consent_recorded_on ? String(row.consent_recorded_on).slice(0, 10) : '',
    status: row.status === 'published' || row.status === 'archived' ? row.status : 'draft',
    guide_ids: Array.isArray(row.guide_ids) ? row.guide_ids.map(String) : []
  });

  const copy = (p: Photo): Photo => ({ ...p, guide_ids: [...p.guide_ids] });
  const same = (a: Photo, b: Photo | undefined) => Boolean(b) && JSON.stringify(a) === JSON.stringify(b);

  const load = async () => {
    state = 'loading';
    try {
      const rows = await readAllPages<Record<string, unknown>>(
        (page) => api.gallery.list({ guide_id: guideId, status: 'all', limit: 100, page }) as never
      );
      photos = rows.map(toPhoto).filter((p) => p.guide_ids.includes(guideId));
      saved = Object.fromEntries(photos.map((p) => [p.id, copy(p)]));
      state = 'ready';
    } catch {
      photos = [];
      saved = {};
      state = 'failed';
    }
  };

  onMount(load);

  $: changed = photos.filter((p) => !same(p, saved[p.id]));
  $: dirty = state === 'ready' && changed.length > 0;
  $: withGuests = photos.filter((p) => p.guide_tag === 'with_guests');
  $: allAgreed = withGuests.length > 0 && withGuests.every((p) => p.guest_consent && p.consent_recorded_on);

  const toast = (message: string, type: 'error' | 'success' = 'success') => dispatch('toast', { message, type });
  const message = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

  // ── Adding ──────────────────────────────────────────────────────────────
  const create = async (urls: string[]) => {
    const fresh = urls.map((u) => u.trim()).filter((u) => u && !photos.some((p) => p.image_url === u));
    if (urls.length && !fresh.length) {
      toast('That photo is already on this profile.', 'error');
      return;
    }
    for (const url of fresh) {
      try {
        const res = await api.gallery.create({ image_url: url, media_type: 'image', status: 'draft', guide_ids: [guideId] });
        const row = res.data as Record<string, unknown> | null;
        if (row?.id) {
          const photo = toPhoto(row);
          photos = [...photos, photo];
          saved = { ...saved, [photo.id]: copy(photo) };
        }
      } catch (err) {
        toast(message(err, 'Could not add the photo.'), 'error');
        return;
      }
    }
    if (fresh.length) toast(fresh.length === 1 ? 'Photo added as a draft.' : `${fresh.length} photos added as drafts.`);
  };

  const pick = async (url: string) => {
    picked = '';
    if (!url) return;
    busy = 'add';
    await create([url]);
    busy = '';
  };

  const uploadMany = async (event: Event) => {
    const files = Array.from((event.currentTarget as HTMLInputElement).files ?? []);
    if (!files.length) return;
    busy = 'upload';
    const urls: string[] = [];
    try {
      for (const [i, file] of files.entries()) {
        uploadNote = `Uploading ${i + 1} of ${files.length}…`;
        const res = await api.upload.image(file, 'gallery');
        if (res.data?.url) urls.push(res.data.url);
      }
    } catch (err) {
      toast(message(err, 'An upload failed.') + (urls.length ? ' The photos uploaded before it are added.' : ''), 'error');
    } finally {
      uploadNote = urls.length ? 'Adding to the profile…' : '';
      if (fileInput) fileInput.value = '';
    }
    await create(urls);
    uploadNote = '';
    busy = '';
  };

  // ── Editing ─────────────────────────────────────────────────────────────
  const problemOf = (p: Photo) =>
    p.status === 'published' && p.guide_tag === 'with_guests' && !(p.guest_consent && p.consent_recorded_on)
      ? 'A published photo with guests needs the guests’ consent and the date it was recorded.'
      : '';

  const setConsent = (p: Photo, agreed: boolean) => {
    p.guest_consent = agreed;
    p.consent_recorded_on = agreed ? p.consent_recorded_on || today() : '';
    photos = photos;
  };

  const patchOf = (p: Photo) => {
    const before = saved[p.id];
    const patch: Record<string, unknown> = {};
    const fields = ['alt_text', 'caption', 'guide_tag', 'guest_consent', 'consent_recorded_on', 'status'] as const;
    for (const field of fields) {
      if (before && p[field] === before[field]) continue;
      const value = p[field];
      patch[field] = typeof value === 'string' ? value.trim() || null : value;
    }
    return patch;
  };

  const saveOne = async (p: Photo): Promise<boolean> => {
    const problem = problemOf(p);
    if (problem) {
      cardErrors = { ...cardErrors, [p.id]: problem };
      return false;
    }
    try {
      await api.gallery.update(p.id, patchOf(p));
      saved = { ...saved, [p.id]: copy(p) };
      const { [p.id]: _cleared, ...rest } = cardErrors;
      cardErrors = rest;
      return true;
    } catch (err) {
      cardErrors = { ...cardErrors, [p.id]: message(err, 'Could not save this photo.') };
      return false;
    }
  };

  const saveCard = async (p: Photo) => {
    busy = p.id;
    if (await saveOne(p)) toast('Photo saved.');
    busy = '';
  };

  /** Saves every edited card. Used by the page's Save. Returns an error message, or '' when all saved. */
  export async function saveAll(): Promise<string> {
    if (state !== 'ready') return '';
    const pending = photos.filter((p) => !same(p, saved[p.id]));
    let failed = 0;
    for (const p of pending) if (!(await saveOne(p))) failed += 1;
    photos = photos;
    return failed ? `${failed} ${failed === 1 ? 'photo was' : 'photos were'} not saved. See the Gallery section.` : '';
  }

  const undo = (p: Photo) => {
    const before = saved[p.id];
    if (!before) return;
    photos = photos.map((x) => (x.id === p.id ? copy(before) : x));
    const { [p.id]: _cleared, ...rest } = cardErrors;
    cardErrors = rest;
  };

  /** Takes this guide off the photo. The photo stays in the gallery. */
  const unlink = async (p: Photo) => {
    busy = p.id;
    try {
      const ids = (saved[p.id]?.guide_ids ?? p.guide_ids).filter((id) => id !== guideId);
      await api.gallery.update(p.id, { guide_ids: ids });
      photos = photos.filter((x) => x.id !== p.id);
      const { [p.id]: _gone, ...rest } = saved;
      saved = rest;
      toast('Photo removed from this profile. It is still in the gallery.');
    } catch (err) {
      toast(message(err, 'Could not remove the photo.'), 'error');
    } finally {
      busy = '';
    }
  };

  // ── Guests' consent for every photo with guests ─────────────────────────
  const writeConsent = async (agreed: boolean) => {
    busy = 'consent';
    const date = today();
    let done = 0;
    let failedMessage = '';
    for (const p of photos.filter((x) => x.guide_tag === 'with_guests')) {
      const before = saved[p.id];
      if (agreed && before?.guest_consent && before?.consent_recorded_on) continue;
      // Withdrawing consent takes a published photo with guests back to draft,
      // which the database requires.
      const unpublish = !agreed && before?.status === 'published' && before?.guide_tag === 'with_guests';
      const patch: Record<string, unknown> = agreed
        ? { guest_consent: true, consent_recorded_on: date }
        : { guest_consent: false, consent_recorded_on: null, ...(unpublish ? { status: 'draft' } : {}) };
      try {
        await api.gallery.update(p.id, patch);
        const apply = (x: Photo) => ({
          ...x,
          guest_consent: agreed,
          consent_recorded_on: agreed ? date : '',
          ...(unpublish ? { status: 'draft' as Status } : {})
        });
        photos = photos.map((x) => (x.id === p.id ? apply(x) : x));
        if (before) saved = { ...saved, [p.id]: apply(before) };
        done += 1;
      } catch (err) {
        failedMessage = message(err, 'Could not record consent on every photo.');
        break;
      }
    }
    busy = '';
    if (failedMessage) toast(failedMessage, 'error');
    else if (done) toast(agreed ? `Consent recorded on ${done} ${done === 1 ? 'photo' : 'photos'} with guests.` : `Consent withdrawn on ${done} ${done === 1 ? 'photo' : 'photos'}.`);
  };

  const onAgreeChange = async (event: Event) => {
    const box = event.currentTarget as HTMLInputElement;
    if (box.checked) {
      await writeConsent(true);
      await tick();
      box.checked = allAgreed; // unticked again if a write failed
    } else {
      box.checked = true; // stays ticked until the withdrawal is confirmed
      withdrawOpen = true;
    }
  };

  const tagLabel = (tag: Tag) => (tag === 'with_guests' ? 'With guests' : tag === 'in_the_field' ? 'In the field' : 'No tag');
</script>

{#if state === 'loading'}
  <p class="text-sm text-ink/60">Loading this guide’s photos…</p>
{:else if state === 'failed'}
  <div class="flex flex-wrap items-center gap-3 border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
    Could not load the photos. Nothing here can be changed until they load.
    <button type="button" class="font-semibold underline" on:click={load}>Try again</button>
  </div>
{:else}
  <div class="grid gap-4">
    <p class="text-sm text-ink/65">Upload several photos at once, then add a caption and a tag to each. New photos start as drafts.</p>

    <div class="grid gap-3 border border-dashed border-ink/20 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div class="grid content-start gap-2">
        <p class="text-[13px] font-semibold text-ink/65">Upload from your computer</p>
        <input bind:this={fileInput} class="sr-only" id="guide-gallery-files" type="file" accept="image/*" multiple disabled={disabled || Boolean(busy)} on:change={uploadMany} />
        <label for="guide-gallery-files" class="inline-flex h-10 w-fit cursor-pointer items-center gap-2 rounded-md border border-ink/15 bg-surface px-4 text-sm font-semibold text-ink shadow-sm hover:bg-black/[0.02]" class:opacity-50={disabled || Boolean(busy)}>
          <Upload size={15} /> Choose photos
        </label>
        <p class="text-xs text-ink/55">You can select several files at once.</p>
        {#if uploadNote}<p class="text-xs font-semibold text-ink/70" role="status">{uploadNote}</p>{/if}
      </div>
      <div class="grid content-start gap-2">
        <p class="text-[13px] font-semibold text-ink/65"><ImagePlus size={14} class="mr-1 inline" />Or pick from the media library</p>
        <MediaPicker label="" uploadFolder="gallery" aspect="aspect-[4/3]" commitUrlOnType={false} bind:value={picked} on:change={(e) => pick(e.detail)} />
        <p class="text-xs text-ink/55">Each photo you pick is added, and the picker clears for the next.</p>
      </div>
    </div>

    {#if photos.length}
      <ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {#each photos as photo (photo.id)}
          {@const edited = !same(photo, saved[photo.id])}
          <li class="grid content-start gap-3 border border-ink/10 bg-surface p-3">
            <img class="aspect-[4/3] w-full bg-sand/40 object-cover" src={imgUrl(photo.image_url, 480)} alt={photo.alt_text || photo.caption || 'Guide photo'} loading="lazy" />
            <label class="grid gap-1">
              <span class="text-[12px] font-semibold text-ink/65">Caption</span>
              <input class="h-9 rounded-md border border-ink/15 bg-black/[0.02] px-2.5 text-sm outline-none focus:border-forest focus:bg-surface" bind:value={photo.caption} {disabled} />
            </label>
            <label class="grid gap-1">
              <span class="text-[12px] font-semibold text-ink/65">Alt text</span>
              <input class="h-9 rounded-md border border-ink/15 bg-black/[0.02] px-2.5 text-sm outline-none focus:border-forest focus:bg-surface" bind:value={photo.alt_text} placeholder="What the photo shows" {disabled} />
            </label>
            <div class="grid grid-cols-2 gap-2">
              <label class="grid gap-1">
                <span class="text-[12px] font-semibold text-ink/65">Tag</span>
                <select class="h-9 rounded-md border border-ink/15 bg-black/[0.02] px-2 text-sm outline-none focus:border-forest" bind:value={photo.guide_tag} {disabled}>
                  <option value="">{tagLabel('')}</option>
                  <option value="with_guests">{tagLabel('with_guests')}</option>
                  <option value="in_the_field">{tagLabel('in_the_field')}</option>
                </select>
              </label>
              <label class="grid gap-1">
                <span class="text-[12px] font-semibold text-ink/65">Status</span>
                <select class="h-9 rounded-md border border-ink/15 bg-black/[0.02] px-2 text-sm outline-none focus:border-forest" bind:value={photo.status} {disabled}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            {#if photo.guide_tag === 'with_guests'}
              <div class="grid gap-2 bg-sand/40 p-2.5">
                <label class="flex items-start gap-2 text-sm text-ink">
                  <input type="checkbox" class="mt-0.5" checked={photo.guest_consent} {disabled} on:change={(e) => setConsent(photo, e.currentTarget.checked)} />
                  <span>The guests in this photo agreed to it being shared</span>
                </label>
                {#if photo.guest_consent}
                  <label class="grid gap-1">
                    <span class="text-[12px] font-semibold text-ink/65">Consent recorded on</span>
                    <input type="date" class="h-9 rounded-md border border-ink/15 bg-surface px-2.5 text-sm outline-none focus:border-forest" bind:value={photo.consent_recorded_on} {disabled} />
                  </label>
                {/if}
              </div>
            {/if}
            {#if cardErrors[photo.id]}<p class="text-xs font-semibold text-red-700" role="alert">{cardErrors[photo.id]}</p>{/if}
            <div class="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-2">
              {#if edited}
                <button type="button" class="h-8 rounded-md bg-forest px-3 text-xs font-semibold text-white disabled:opacity-50" disabled={disabled || busy === photo.id} on:click={() => saveCard(photo)}>Save photo</button>
                <button type="button" class="inline-flex h-8 items-center gap-1 rounded-md border border-ink/15 px-2.5 text-xs font-semibold text-ink" disabled={busy === photo.id} on:click={() => undo(photo)}><RotateCcw size={12} />Undo</button>
              {:else}
                <span class="text-xs text-ink/50">Saved{photo.guide_tag === 'with_guests' && photo.consent_recorded_on ? ` · consent ${longDate(photo.consent_recorded_on)}` : ''}</span>
              {/if}
              <button type="button" class="ml-auto inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50" disabled={disabled || busy === photo.id} on:click={() => unlink(photo)} title="Remove from this profile; the photo stays in the gallery">
                <Unlink size={12} />Remove
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="border border-dashed border-ink/15 px-4 py-8 text-center text-sm text-ink/55">No photos on this profile yet.</p>
    {/if}

    {#if withGuests.length}
      <label class="flex items-start gap-3 text-sm text-ink">
        <input type="checkbox" class="mt-0.5 h-4 w-4" checked={allAgreed} disabled={disabled || busy === 'consent'} on:change={onAgreeChange} />
        <span>
          Guests in these photos have agreed to them being shared
          <span class="block text-xs text-ink/55">
            Ticking records consent with today’s date on every photo tagged With guests ({withGuests.length}).
          </span>
        </span>
      </label>
    {/if}
  </div>
{/if}

<ConfirmModal
  open={withdrawOpen}
  title="Withdraw the guests’ consent?"
  message={`This clears the consent record on all ${withGuests.length} photos tagged With guests. Any of them that are published go back to draft.`}
  on:cancel={() => (withdrawOpen = false)}
  on:confirm={() => {
    withdrawOpen = false;
    void writeConsent(false);
  }}
/>
