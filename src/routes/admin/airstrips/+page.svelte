<script lang="ts">
  /**
   * Airstrips (safari flights): the strips the flight routes fly between.
   * Each one feeds the route map (latitude and longitude), the airstrip cards
   * on the flights page, "Getting there" on its destination and the "Nearest
   * airstrip" line on the lodges it lists. Publishing needs a name, a code,
   * coordinates and the area it serves; the API checks the same.
   */
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { Edit, Plane, Plus, Trash2, X } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { readAllPages } from '$lib/faqEntities';
  import { mediaLibrary } from '$lib/mediaLibrary';
  import type { AdminAirstrip } from '$lib/flights';
  import MediaPicker from '$lib/components/admin/MediaPicker.svelte';
  import AdminButton from '$lib/components/admin/AdminButton.svelte';
  import AdminEmptyState from '$lib/components/admin/AdminEmptyState.svelte';
  import AdminFormInput from '$lib/components/admin/AdminFormInput.svelte';
  import AdminPageHeader from '$lib/components/admin/AdminPageHeader.svelte';
  import AdminSelect from '$lib/components/admin/AdminSelect.svelte';
  import AdminTextArea from '$lib/components/admin/AdminTextArea.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';
  import StatusBadge from '$lib/components/admin/StatusBadge.svelte';
  import ToastStack from '$lib/components/admin/ToastStack.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';

  type Toast = { id: string; message: string; type: 'error' | 'success' };
  type LodgeOption = { id: string; name: string; destination_id?: string | null };

  const statusOptions = [
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
    { label: 'Archived', value: 'archived' }
  ];

  const emptyForm = () => ({
    name: '',
    slug: '',
    code: '',
    code_is_iata: false,
    area_served: '',
    destination_id: '',
    lodge_ids: [] as string[],
    drive_time: '',
    latitude: '',
    longitude: '',
    short_description: '',
    image_url: '',
    image_alt: '',
    sort_order: '0',
    status: 'draft' as AdminAirstrip['status']
  });

  let rows: AdminAirstrip[] = [];
  let destinations: { label: string; value: string }[] = [];
  let lodges: LodgeOption[] = [];
  let loading = true;
  let saving = false;
  let error = '';
  let modalOpen = false;
  let confirmOpen = false;
  let slugTouched = false;
  let editing: AdminAirstrip | null = null;
  let toDelete: AdminAirstrip | null = null;
  let form = emptyForm();
  let lodgeSearch = '';
  let allLodges = false;
  let toasts: Toast[] = [];

  const slugify = (v: string) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  $: if (modalOpen && !slugTouched && !editing) form.slug = slugify(form.name);

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    toasts = [{ id, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => (toasts = toasts.filter((t) => t.id !== id)), 4000);
  };
  const dismissToast = (e: CustomEvent<string>) => (toasts = toasts.filter((t) => t.id !== e.detail));

  const load = async () => {
    loading = true;
    error = '';
    try {
      rows = (await api.flights.admin.airstrips()).data.items;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to load airstrips.';
    } finally {
      loading = false;
    }
  };
  const loadOptions = async () => {
    try {
      // Every status, so a link to a draft destination or lodge is shown, not dropped on save.
      const [d, l] = await Promise.all([
        readAllPages<{ id: string; name: string; status?: string }>((page) => api.destinations.list({ status: 'all', limit: 100, page }) as never),
        readAllPages<LodgeOption & { status?: string }>((page) => api.lodges.list({ status: 'all', limit: 100, page }) as never)
      ]);
      const tag = (x: { name: string; status?: string }) => (x.status && x.status !== 'published' ? `${x.name} (${x.status})` : x.name);
      destinations = d.map((x) => ({ label: tag(x), value: x.id })).sort((a, b) => a.label.localeCompare(b.label));
      lodges = l.map((x) => ({ ...x, name: tag(x) })).sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      // The pickers stay empty; the rest of the form still works.
    }
  };

  // Lodges in the airstrip's destination by default, the picked ones always.
  $: lodgeChoices = lodges.filter(
    (l) =>
      form.lodge_ids.includes(l.id) ||
      ((allLodges || !form.destination_id || l.destination_id === form.destination_id) &&
        (!lodgeSearch.trim() || l.name.toLowerCase().includes(lodgeSearch.trim().toLowerCase())))
  );
  const toggleLodge = (id: string) => {
    form.lodge_ids = form.lodge_ids.includes(id) ? form.lodge_ids.filter((x) => x !== id) : [...form.lodge_ids, id].slice(0, 12);
  };

  const openCreate = () => {
    editing = null;
    form = emptyForm();
    slugTouched = false;
    lodgeSearch = '';
    allLodges = false;
    modalOpen = true;
  };
  const openEdit = (a: AdminAirstrip) => {
    editing = a;
    form = {
      name: a.name,
      slug: a.slug,
      code: a.code ?? '',
      code_is_iata: a.code_is_iata,
      area_served: a.area_served ?? '',
      destination_id: a.destination_id ?? '',
      lodge_ids: [...(a.lodge_ids ?? [])],
      drive_time: a.drive_time ?? '',
      latitude: a.latitude != null ? String(a.latitude) : '',
      longitude: a.longitude != null ? String(a.longitude) : '',
      short_description: a.short_description ?? '',
      image_url: a.image_url ?? '',
      image_alt: a.image_alt ?? '',
      sort_order: String(a.sort_order ?? 0),
      status: a.status
    };
    slugTouched = true;
    lodgeSearch = '';
    allLodges = false;
    modalOpen = true;
  };
  const closeModal = () => {
    modalOpen = false;
    editing = null;
  };

  const num = (v: string) => (v.trim() === '' ? null : Number(v));

  const save = async () => {
    if (form.name.trim().length < 2) return showToast('Give the airstrip a name.', 'error');
    const lat = num(form.latitude);
    const lng = num(form.longitude);
    if ((lat != null && !Number.isFinite(lat)) || (lng != null && !Number.isFinite(lng))) return showToast('Latitude and longitude are decimal numbers, like -1.5833 and 34.8833.', 'error');
    saving = true;
    const payload = {
      name: form.name.trim(),
      ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      code: form.code.trim().toUpperCase() || null,
      code_is_iata: form.code_is_iata,
      area_served: form.area_served.trim() || null,
      destination_id: form.destination_id || null,
      lodge_ids: form.lodge_ids,
      drive_time: form.drive_time.trim() || null,
      latitude: lat,
      longitude: lng,
      short_description: form.short_description.trim() || null,
      image_url: form.image_url.trim() || null,
      image_alt: form.image_alt.trim() || null,
      sort_order: Number(form.sort_order) || 0,
      status: form.status
    };
    try {
      if (editing) await api.flights.admin.updateAirstrip(editing.id, payload);
      else await api.flights.admin.createAirstrip(payload);
      showToast(editing ? 'Airstrip saved.' : 'Airstrip created.');
      closeModal();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save the airstrip.', 'error');
    } finally {
      saving = false;
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await api.flights.admin.removeAirstrip(toDelete.id);
      showToast('Airstrip deleted.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete the airstrip.', 'error');
    } finally {
      confirmOpen = false;
      toDelete = null;
    }
  };

  $: destinationName = (id: string | null) => destinations.find((d) => d.value === id)?.label ?? '—';
  $: missing = (a: AdminAirstrip) =>
    [!a.code && 'code', (a.latitude == null || a.longitude == null) && 'coordinates', !a.area_served && 'area served'].filter(Boolean).join(', ');

  onMount(() => {
    load();
    loadOptions();
  });
</script>

<ToastStack {toasts} on:dismiss={dismissToast} />

<div class="mx-auto grid w-full max-w-[1500px] gap-6">
  <AdminPageHeader
    eyebrow="Safari flights"
    title="Airstrips"
    description="The airstrips the safari flights use. Their coordinates draw the route map; each one can list the lodges near it."
    actionLabel="New airstrip"
    actionIcon={Plus}
    on:action={openCreate}
  />

  {#if loading}
    <LoadingState message="Loading airstrips..." />
  {:else if error}
    <ErrorState message={error} />
  {:else if !rows.length}
    <AdminEmptyState title="No airstrips yet" message="Add Arusha first, then the park airstrips." actionLabel="New airstrip" icon={Plane} on:action={openCreate} />
  {:else}
    <div class="overflow-hidden border border-ink/10 bg-surface shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[900px] text-sm">
          <thead class="bg-sand/70 text-xs uppercase tracking-[0.08em] text-ink/60">
            <tr>
              <th class="px-4 py-3 text-left font-semibold">Airstrip</th>
              <th class="px-4 py-3 text-left font-semibold">Destination</th>
              <th class="px-4 py-3 text-left font-semibold">Area served</th>
              <th class="px-4 py-3 text-left font-semibold">Routes</th>
              <th class="px-4 py-3 text-left font-semibold">Status</th>
              <th class="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-ink/10">
            {#each rows as a (a.id)}
              <tr class="transition hover:bg-sand/25">
                <td class="px-4 py-4">
                  <div class="font-semibold text-ink">
                    {a.name}{#if a.code}<span class="ml-2 bg-forest/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-forest">{a.code}</span>{/if}
                    {#if a.code && a.code_is_iata}<span class="ml-1 text-[11px] font-normal text-ink/50">IATA</span>{/if}
                  </div>
                  <p class="mt-0.5 font-mono text-xs text-ink/50">{a.slug}</p>
                  {#if missing(a)}<p class="mt-1 text-xs text-[#9a5b12]">Needed to publish: {missing(a)}</p>{/if}
                </td>
                <td class="px-4 py-4 text-ink/60">{destinationName(a.destination_id)}</td>
                <td class="px-4 py-4 text-ink/60">{a.area_served || '—'}</td>
                <td class="px-4 py-4 text-ink/60">{a.route_count}</td>
                <td class="px-4 py-4"><StatusBadge status={a.status} /></td>
                <td class="px-4 py-4">
                  <div class="flex justify-end gap-2">
                    <button class="inline-flex h-9 items-center gap-2 border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink transition hover:bg-sand/70" type="button" on:click={() => openEdit(a)}><Edit size={14} />Edit</button>
                    <button class="inline-flex h-9 items-center gap-2 border border-red-200 bg-surface px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50" type="button" on:click={() => { toDelete = a; confirmOpen = true; }}><Trash2 size={14} />Delete</button>
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  {/if}
</div>

{#if modalOpen}
  <div class="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm" transition:fade={{ duration: 140 }}>
    <form class="max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-ink/10 bg-surface p-6 shadow-[0_24px_80px_rgba(28,26,22,0.18)]" transition:scale={{ duration: 160, start: 0.98 }} on:submit|preventDefault={save}>
      <div class="flex items-start justify-between gap-4">
        <h2 class="text-2xl font-bold text-ink">{editing ? editing.name : 'New airstrip'}</h2>
        <button class="grid h-10 w-10 shrink-0 place-items-center border border-ink/10 bg-surface text-ink transition hover:bg-sand" type="button" aria-label="Close" on:click={closeModal}><X size={18} /></button>
      </div>

      <div class="mt-6 grid gap-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <AdminFormInput label="Name" name="name" bind:value={form.name} required placeholder="Kogatende" />
          <label class="grid gap-2 text-sm font-medium text-ink">
            <span>Address (slug)</span>
            <input class="h-11 border border-ink/10 bg-surface px-3 font-mono text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" name="slug" bind:value={form.slug} on:input={() => (slugTouched = true)} placeholder="serengeti-kogatende" />
          </label>
        </div>

        <div class="grid gap-4 sm:grid-cols-[160px_1fr]">
          <AdminFormInput label="Code" name="code" bind:value={form.code} placeholder="KOT" />
          <label class="flex cursor-pointer items-start gap-3 self-end border border-ink/10 bg-surface p-3">
            <input class="mt-0.5 h-4 w-4 accent-forest" type="checkbox" bind:checked={form.code_is_iata} />
            <span class="text-sm text-ink"><span class="font-semibold">This is an IATA airport code</span><span class="block text-xs text-ink/55">Tick for Arusha (ARK), Zanzibar (ZNZ), Dar es Salaam (DAR), Mwanza (MWZ), Wilson (WIL), Nairobi (NBO). Leave it off for park airstrip codes.</span></span>
          </label>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <AdminFormInput label="Area served" name="area_served" bind:value={form.area_served} placeholder="Northern Serengeti, Mara River crossings" />
          <AdminFormInput label="Drive to camps" name="drive_time" bind:value={form.drive_time} placeholder="20 to 60 minutes" />
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
          <AdminSelect label="Destination" name="destination_id" bind:value={form.destination_id} options={[{ label: 'None', value: '' }, ...destinations]} />
          <AdminFormInput label="Latitude" name="latitude" bind:value={form.latitude} placeholder="-1.5833" />
          <AdminFormInput label="Longitude" name="longitude" bind:value={form.longitude} placeholder="34.8833" />
        </div>
        <p class="-mt-2 text-xs text-ink/55">Decimal degrees, south and west as negative numbers. Use the strip's published coordinates; they place it on the route map.</p>

        <AdminTextArea label="Short description" name="short_description" bind:value={form.short_description} rows={2} placeholder="One or two sentences for the airstrip card (300 characters at most)." />

        <fieldset class="grid gap-2">
          <legend class="text-sm font-medium text-ink">Lodges near this airstrip ({form.lodge_ids.length} of 12)</legend>
          <div class="flex flex-wrap items-center gap-3">
            <input class="h-10 min-w-[220px] flex-1 border border-ink/10 bg-surface px-3 text-sm outline-none focus:border-forest" placeholder="Search lodges" bind:value={lodgeSearch} />
            {#if form.destination_id}
              <label class="flex items-center gap-2 text-xs text-ink/70"><input type="checkbox" class="accent-forest" bind:checked={allLodges} />Show lodges in other destinations</label>
            {/if}
          </div>
          <div class="grid max-h-56 gap-1 overflow-y-auto border border-ink/10 p-2 sm:grid-cols-2">
            {#each lodgeChoices as lodge (lodge.id)}
              <label class="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm hover:bg-sand/50">
                <input type="checkbox" class="accent-forest" checked={form.lodge_ids.includes(lodge.id)} on:change={() => toggleLodge(lodge.id)} />
                {lodge.name}
              </label>
            {:else}
              <p class="px-2 py-1.5 text-sm text-ink/55">No lodges match.</p>
            {/each}
          </div>
          <p class="text-xs text-ink/55">These lodges show "Nearest airstrip" with this strip's flights, and appear on its card.</p>
        </fieldset>

        <div class="grid gap-4 sm:grid-cols-2">
          <MediaPicker label="Photo" media={$mediaLibrary} uploadFolder="airstrips" bind:value={form.image_url} />
          <AdminFormInput label="Photo description (alt text)" name="image_alt" bind:value={form.image_alt} placeholder="Caravan aircraft on the Kogatende strip" />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <AdminSelect label="Status" name="status" bind:value={form.status} options={statusOptions} />
          <AdminFormInput label="Order" name="sort_order" type="number" bind:value={form.sort_order} />
        </div>
      </div>

      <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <AdminButton variant="secondary" type="button" on:click={closeModal}>Cancel</AdminButton>
        <AdminButton type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create airstrip'}</AdminButton>
      </div>
    </form>
  </div>
{/if}

<ConfirmModal
  open={confirmOpen}
  title="Delete airstrip"
  message={`Delete "${toDelete?.name ?? 'this airstrip'}"? An airstrip a route still uses cannot be deleted.`}
  on:cancel={() => { confirmOpen = false; toDelete = null; }}
  on:confirm={confirmDelete}
/>
