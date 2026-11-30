<script lang="ts">
  /**
   * The safari flights page (/tanzania-safari-flights). The map, the route
   * finder and the airstrip cards are built from Flight Routes and Airstrips;
   * this screen holds what the editor writes: the H1 and short answer, the key
   * facts, the guide sections (fly in or drive, the bush flight, practical
   * notes, questions), the safaris to feature, the sources and the dates.
   * Publishing needs the H1, the answer, a reviewed date and the validity
   * dates; the API checks the same.
   */
  import { onMount } from 'svelte';
  import { ExternalLink, Plus, Trash2 } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { readAllPages } from '$lib/faqEntities';
  import { mediaLibrary } from '$lib/mediaLibrary';
  import { FLIGHTS_PATH, type AdminFlightHub } from '$lib/flights';
  import AdminButton from '$lib/components/admin/AdminButton.svelte';
  import AdminFormInput from '$lib/components/admin/AdminFormInput.svelte';
  import AdminPageHeader from '$lib/components/admin/AdminPageHeader.svelte';
  import AdminSelect from '$lib/components/admin/AdminSelect.svelte';
  import AdminTextArea from '$lib/components/admin/AdminTextArea.svelte';
  import DestinationGuideEditor from '$lib/components/admin/DestinationGuideEditor.svelte';
  import MediaPicker from '$lib/components/admin/MediaPicker.svelte';
  import StatusBadge from '$lib/components/admin/StatusBadge.svelte';
  import ToastStack from '$lib/components/admin/ToastStack.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';

  type Toast = { id: string; message: string; type: 'error' | 'success' };

  // The hub's guide: reading blocks and the fly-in safaris marker; no tour,
  // stay or flight-access pickers (the page builds those from its data).
  const HUB_BLOCKS = ['part', 'richtext', 'field_notes', 'callout', 'did_you_know', 'table', 'facts', 'photo', 'faq', 'flyin_tours'];
  const statusOptions = [
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
    { label: 'Archived', value: 'archived' }
  ];

  let loading = true;
  let saving = false;
  let error = '';
  let saved: AdminFlightHub | null = null;
  let toasts: Toast[] = [];
  let tours: { id: string; title: string; status?: string }[] = [];
  let tourSearch = '';

  let form = {
    status: 'draft' as AdminFlightHub['status'],
    h1: '',
    answer: '',
    hero_image_url: '',
    hero_image_alt: '',
    key_facts: [] as { label: string; value: string }[],
    guide: [] as any[],
    featured_tour_ids: [] as string[],
    sources_note: '',
    reviewed_at: '',
    valid_from: '',
    valid_to: '',
    meta_title: '',
    meta_description: '',
    og_image_url: '',
    noindex: false
  };

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    toasts = [{ id, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => (toasts = toasts.filter((t) => t.id !== id)), 5000);
  };
  const dismissToast = (e: CustomEvent<string>) => (toasts = toasts.filter((t) => t.id !== e.detail));

  const fill = (hub: AdminFlightHub) => {
    saved = hub;
    form = {
      status: hub.status,
      h1: hub.h1 ?? '',
      answer: hub.answer ?? '',
      hero_image_url: hub.hero_image_url ?? '',
      hero_image_alt: hub.hero_image_alt ?? '',
      key_facts: (hub.key_facts ?? []).map((f) => ({ ...f })),
      guide: JSON.parse(JSON.stringify(hub.guide ?? [])),
      featured_tour_ids: [...(hub.featured_tour_ids ?? [])],
      sources_note: hub.sources_note ?? '',
      reviewed_at: hub.reviewed_at ?? '',
      valid_from: hub.valid_from ?? '',
      valid_to: hub.valid_to ?? '',
      meta_title: hub.meta_title ?? '',
      meta_description: hub.meta_description ?? '',
      og_image_url: hub.og_image_url ?? '',
      noindex: hub.noindex
    };
  };

  const load = async () => {
    loading = true;
    error = '';
    try {
      fill((await api.flights.admin.hub()).data);
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to load the flights page.';
    } finally {
      loading = false;
    }
  };

  $: words = form.answer.trim() ? form.answer.trim().split(/\s+/).length : 0;
  $: tourChoices = tours.filter(
    (t) => form.featured_tour_ids.includes(t.id) || !tourSearch.trim() || t.title.toLowerCase().includes(tourSearch.trim().toLowerCase())
  );
  const toggleTour = (id: string) => {
    form.featured_tour_ids = form.featured_tour_ids.includes(id) ? form.featured_tour_ids.filter((x) => x !== id) : [...form.featured_tour_ids, id].slice(0, 6);
  };
  const addFact = () => (form.key_facts = [...form.key_facts, { label: '', value: '' }].slice(0, 6));
  const removeFact = (i: number) => (form.key_facts = form.key_facts.filter((_, j) => j !== i));

  const save = async () => {
    const facts = form.key_facts.filter((f) => f.label.trim() || f.value.trim());
    if (facts.some((f) => !f.label.trim() || !f.value.trim())) return showToast('Each key fact needs a label and a value.', 'error');
    saving = true;
    try {
      const res = await api.flights.admin.updateHub({
        status: form.status,
        h1: form.h1.trim() || null,
        answer: form.answer.trim() || null,
        hero_image_url: form.hero_image_url.trim() || null,
        hero_image_alt: form.hero_image_alt.trim() || null,
        key_facts: facts.map((f) => ({ label: f.label.trim(), value: f.value.trim() })),
        guide: form.guide,
        featured_tour_ids: form.featured_tour_ids,
        sources_note: form.sources_note.trim() || null,
        reviewed_at: form.reviewed_at,
        valid_from: form.valid_from,
        valid_to: form.valid_to,
        meta_title: form.meta_title.trim() || null,
        meta_description: form.meta_description.trim() || null,
        og_image_url: form.og_image_url.trim() || null,
        noindex: form.noindex
      });
      fill(res.data);
      showToast('Flights page saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save the flights page.', 'error');
    } finally {
      saving = false;
    }
  };

  onMount(async () => {
    load();
    try {
      tours = (await readAllPages<{ id: string; title: string; status?: string }>((page) => api.tours.list({ status: 'all', limit: 100, page }) as never)).sort((a, b) =>
        a.title.localeCompare(b.title)
      );
    } catch {
      tours = [];
    }
  });
</script>

<ToastStack {toasts} on:dismiss={dismissToast} />

<div class="mx-auto grid w-full max-w-[1100px] gap-6">
  <AdminPageHeader
    eyebrow="Safari flights"
    title="Safari flights page"
    description="The words on /tanzania-safari-flights. The map, route table and airstrip cards come from Flight Routes and Airstrips."
  />

  {#if loading}
    <LoadingState message="Loading the flights page..." />
  {:else if error}
    <ErrorState message={error} />
  {:else}
    <form class="grid gap-6" on:submit|preventDefault={save}>
      <section class="grid gap-4 border border-ink/10 bg-surface p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <h2 class="text-base font-bold text-ink">Status</h2>
            {#if saved}<StatusBadge status={saved.status} />{/if}
          </div>
          {#if saved?.status === 'published'}
            <a class="inline-flex items-center gap-1.5 text-sm font-semibold text-forest" href={FLIGHTS_PATH} target="_blank" rel="noopener">View the page <ExternalLink size={14} /></a>
          {/if}
        </div>
        <div class="grid gap-4 sm:grid-cols-4">
          <AdminSelect label="Status" name="status" bind:value={form.status} options={statusOptions} />
          <AdminFormInput label="Last reviewed" name="reviewed_at" type="date" bind:value={form.reviewed_at} />
          <AdminFormInput label="Schedules valid from" name="valid_from" type="date" bind:value={form.valid_from} />
          <AdminFormInput label="Valid to" name="valid_to" type="date" bind:value={form.valid_to} />
        </div>
        <p class="text-xs text-ink/55">To publish, the page needs its H1, the short answer, a reviewed date and both validity dates. The dates are shown on the page as text.</p>
      </section>

      <section class="grid gap-4 border border-ink/10 bg-surface p-5">
        <h2 class="text-base font-bold text-ink">Top of the page</h2>
        <AdminFormInput label="H1" name="h1" bind:value={form.h1} maxLength={160} />
        <div>
          <AdminTextArea label="Short answer" name="answer" bind:value={form.answer} rows={3} maxLength={1200} placeholder="Answer the main question in the first sentence: how safari flights work in Tanzania, from where, and that they are part of your Emnel quote." />
          <p class={`mt-1 text-xs ${words > 60 ? 'text-clay' : 'text-ink/55'}`}>{words} words. Aim for about 40.</p>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <MediaPicker label="Hero photo (optional)" media={$mediaLibrary} uploadFolder="flights" bind:value={form.hero_image_url} />
          <AdminFormInput label="Hero photo description (alt text)" name="hero_image_alt" bind:value={form.hero_image_alt} />
        </div>

        <div class="grid gap-2">
          <div class="flex items-center justify-between gap-3">
            <span class="text-sm font-medium text-ink">Key facts ({form.key_facts.length} of 6)</span>
            <AdminButton variant="secondary" type="button" on:click={addFact} disabled={form.key_facts.length >= 6}><Plus size={14} /> Add fact</AdminButton>
          </div>
          <p class="text-xs text-ink/55">Shown after "Airstrips served" and "Scheduled routes", which the page counts itself. Only facts you can stand behind, e.g. the baggage allowance from the operator.</p>
          {#each form.key_facts as fact, i (i)}
            <div class="flex items-center gap-2">
              <input class="h-10 w-48 border border-ink/15 px-3 text-sm" placeholder="Label" maxlength="60" bind:value={fact.label} />
              <input class="h-10 flex-1 border border-ink/15 px-3 text-sm" placeholder="Value" maxlength="80" bind:value={fact.value} />
              <button type="button" class="grid h-10 w-10 place-items-center border border-red-200 text-red-600 hover:bg-red-50" aria-label="Remove fact" on:click={() => removeFact(i)}><Trash2 size={14} /></button>
            </div>
          {/each}
        </div>
      </section>

      <section class="grid gap-4 border border-ink/10 bg-surface p-5">
        <h2 class="text-base font-bold text-ink">Guide sections</h2>
        <p class="text-sm text-ink/65">
          Below the airstrip cards, in one reading column. Use Part headings as questions ("Fly in or drive?", "What is a bush flight like?").
          Place the "Fly-in safaris" block where the safaris should appear; without it they go before the third part.
          FAQ groups here are also the page's FAQ structured data.
        </p>
        <DestinationGuideEditor bind:blocks={form.guide} media={$mediaLibrary} types={HUB_BLOCKS} uploadFolder="flights" saveNoun="the flights page" />
      </section>

      <section class="grid gap-3 border border-ink/10 bg-surface p-5">
        <h2 class="text-base font-bold text-ink">Fly-in safaris ({form.featured_tour_ids.length} of 6)</h2>
        <p class="text-xs text-ink/55">With none picked, the page shows up to four tours whose itinerary lists these flights.</p>
        <input class="h-10 border border-ink/10 bg-surface px-3 text-sm outline-none focus:border-forest" placeholder="Search tours" bind:value={tourSearch} />
        <div class="grid max-h-60 gap-1 overflow-y-auto border border-ink/10 p-2 sm:grid-cols-2">
          {#each tourChoices as t (t.id)}
            <label class="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm hover:bg-sand/50">
              <input type="checkbox" class="accent-forest" checked={form.featured_tour_ids.includes(t.id)} on:change={() => toggleTour(t.id)} />
              {t.title}{#if t.status && t.status !== 'published'}<span class="text-xs text-ink/50">({t.status})</span>{/if}
            </label>
          {/each}
        </div>
      </section>

      <section class="grid gap-4 border border-ink/10 bg-surface p-5">
        <h2 class="text-base font-bold text-ink">Sources and search</h2>
        <AdminTextArea label="Where these schedules come from" name="sources_note" bind:value={form.sources_note} rows={3} maxLength={600} />
        <div class="grid gap-4 sm:grid-cols-2">
          <AdminFormInput label="Meta title" name="meta_title" bind:value={form.meta_title} maxLength={120} counter={60} />
          <AdminFormInput label="Meta description" name="meta_description" bind:value={form.meta_description} maxLength={300} counter={160} />
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <MediaPicker label="Social image (optional)" media={$mediaLibrary} uploadFolder="flights" bind:value={form.og_image_url} />
          <label class="flex cursor-pointer items-center gap-3 self-end border border-ink/10 bg-surface p-3">
            <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={form.noindex} />
            <span class="text-sm font-semibold text-ink">Hide from search engines (noindex)</span>
          </label>
        </div>
      </section>

      <div class="sticky bottom-0 z-10 flex justify-end gap-3 border-t border-ink/10 bg-canvas/95 py-3 backdrop-blur">
        <AdminButton variant="secondary" type="button" on:click={load}>Discard changes</AdminButton>
        <AdminButton type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save flights page'}</AdminButton>
      </div>
    </form>
  {/if}
</div>
