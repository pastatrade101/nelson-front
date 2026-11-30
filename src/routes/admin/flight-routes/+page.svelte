<script lang="ts">
  /**
   * Flight routes (safari flights): one row per scheduled route, from one
   * airstrip to another, with its departures, the net fare and the schedule's
   * validity. Net fares and the markup are shown and sent only to people who
   * may edit fares (super admins and admins); everyone else sees the public
   * "from" fare. The public fare is net × (1 + markup), rounded up to the
   * step in Settings › Flights, the same sum the API makes.
   */
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { Edit, Plane, Plus, Trash2, X } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { readAllPages } from '$lib/faqEntities';
  import { mediaLibrary } from '$lib/mediaLibrary';
  import {
    daysLabel,
    fareShort,
    flightTime,
    previewFare,
    routePath,
    validityText,
    type AdminAirstrip,
    type AdminDeparture,
    type AdminFlightRoute
  } from '$lib/flights';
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
  type DepartureForm = { departs: string; arrives: string; days: number[]; aircraft: string; via: string; operator: string };
  type FaqForm = { question: string; answer: string };

  const OPERATORS = ['Flightlink', 'Coastal', 'Auric'];
  const DAYS = [
    { n: 1, label: 'Mon' },
    { n: 2, label: 'Tue' },
    { n: 3, label: 'Wed' },
    { n: 4, label: 'Thu' },
    { n: 5, label: 'Fri' },
    { n: 6, label: 'Sat' },
    { n: 7, label: 'Sun' }
  ];
  const statusOptions = [
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
    { label: 'Archived', value: 'archived' }
  ];

  const emptyDeparture = (): DepartureForm => ({ departs: '', arrives: '', days: [1, 2, 3, 4, 5, 6, 7], aircraft: '', via: '', operator: '' });
  const emptyForm = () => ({
    from_airstrip_id: '',
    to_airstrip_id: '',
    slug: '',
    operator: 'Flightlink',
    flight_minutes: '',
    routing: '' as '' | 'direct' | 'via',
    via_airstrip_ids: [] as string[],
    departures: [] as DepartureForm[],
    net_fare_usd: '',
    child_net_fare_usd: '',
    markup_percent: '',
    valid_from: '',
    valid_to: '',
    reviewed_at: '',
    intro: '',
    faqs: [] as FaqForm[],
    featured_tour_ids: [] as string[],
    meta_title: '',
    meta_description: '',
    og_image_url: '',
    noindex: false,
    sort_order: '0',
    status: 'draft' as AdminFlightRoute['status']
  });

  let rows: AdminFlightRoute[] = [];
  let airstrips: AdminAirstrip[] = [];
  let tours: { id: string; title: string; status?: string }[] = [];
  let canEditFares = false;
  let pricing: { markup_percent: number; round_to_usd: number } | null = null;
  let loading = true;
  let saving = false;
  let error = '';
  let modalOpen = false;
  let confirmOpen = false;
  let editing: AdminFlightRoute | null = null;
  let toDelete: AdminFlightRoute | null = null;
  let form = emptyForm();
  let tourSearch = '';
  let toasts: Toast[] = [];

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    toasts = [{ id, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => (toasts = toasts.filter((t) => t.id !== id)), 4500);
  };
  const dismissToast = (e: CustomEvent<string>) => (toasts = toasts.filter((t) => t.id !== e.detail));

  const load = async () => {
    loading = true;
    error = '';
    try {
      const [r, a] = await Promise.all([api.flights.admin.routes(), api.flights.admin.airstrips()]);
      rows = r.data.items;
      canEditFares = r.data.can_edit_fares;
      pricing = r.data.pricing;
      airstrips = a.data.items;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to load flight routes.';
    } finally {
      loading = false;
    }
  };
  const loadTours = async () => {
    try {
      tours = (await readAllPages<{ id: string; title: string; status?: string }>((page) => api.tours.list({ status: 'all', limit: 100, page }) as never)).sort((a, b) =>
        a.title.localeCompare(b.title)
      );
    } catch {
      tours = [];
    }
  };

  $: byId = new Map(airstrips.map((a) => [a.id, a]));
  const stripName = (id: string | null | undefined) => {
    const a = id ? byId.get(id) : null;
    return a ? `${a.name}${a.code ? ` (${a.code})` : ''}${a.status !== 'published' ? ` · ${a.status}` : ''}` : '—';
  };
  $: airstripOptions = airstrips.map((a) => ({ label: stripName(a.id), value: a.id }));
  $: routeName = (r: { from_airstrip_id: string; to_airstrip_id: string }) =>
    `${byId.get(r.from_airstrip_id)?.name ?? '?'} → ${byId.get(r.to_airstrip_id)?.name ?? '?'}`;

  // The public fare as the API will work it out, while typing.
  $: farePreview = pricing ? previewFare(form.net_fare_usd, form.markup_percent, pricing.markup_percent, pricing.round_to_usd) : null;
  $: childPreview = pricing ? previewFare(form.child_net_fare_usd, form.markup_percent, pricing.markup_percent, pricing.round_to_usd) : null;

  $: tourChoices = tours.filter(
    (t) => form.featured_tour_ids.includes(t.id) || !tourSearch.trim() || t.title.toLowerCase().includes(tourSearch.trim().toLowerCase())
  );
  const toggleTour = (id: string) => {
    form.featured_tour_ids = form.featured_tour_ids.includes(id) ? form.featured_tour_ids.filter((x) => x !== id) : [...form.featured_tour_ids, id].slice(0, 8);
  };
  const toggleVia = (id: string) => {
    form.via_airstrip_ids = form.via_airstrip_ids.includes(id) ? form.via_airstrip_ids.filter((x) => x !== id) : [...form.via_airstrip_ids, id].slice(0, 4);
  };
  const toggleDay = (i: number, n: number) => {
    const d = form.departures[i];
    d.days = d.days.includes(n) ? d.days.filter((x) => x !== n) : [...d.days, n].sort((a, b) => a - b);
    form.departures = form.departures;
  };
  const addDeparture = () => (form.departures = [...form.departures, emptyDeparture()]);
  const removeDeparture = (i: number) => (form.departures = form.departures.filter((_, j) => j !== i));
  const addFaq = () => (form.faqs = [...form.faqs, { question: '', answer: '' }].slice(0, 12));
  const removeFaq = (i: number) => (form.faqs = form.faqs.filter((_, j) => j !== i));

  const str = (v: unknown) => (v == null ? '' : String(v));

  const openCreate = () => {
    editing = null;
    form = emptyForm();
    tourSearch = '';
    modalOpen = true;
  };
  const openEdit = (r: AdminFlightRoute) => {
    editing = r;
    form = {
      from_airstrip_id: r.from_airstrip_id,
      to_airstrip_id: r.to_airstrip_id,
      slug: r.slug,
      operator: r.operator,
      flight_minutes: str(r.flight_minutes),
      routing: r.routing ?? '',
      via_airstrip_ids: [...(r.via_airstrip_ids ?? [])],
      departures: (r.departures ?? []).map((d: AdminDeparture) => ({
        departs: d.departs,
        arrives: d.arrives,
        days: [...(d.days ?? [])],
        aircraft: d.aircraft ?? '',
        via: d.via?.[0] ?? '',
        operator: d.operator ?? ''
      })),
      net_fare_usd: str(r.net_fare_usd),
      child_net_fare_usd: str(r.child_net_fare_usd),
      markup_percent: str(r.markup_percent),
      valid_from: r.valid_from ?? '',
      valid_to: r.valid_to ?? '',
      reviewed_at: r.reviewed_at ?? '',
      intro: r.intro ?? '',
      faqs: (r.faqs ?? []).map((f) => ({ question: f.question, answer: f.answer })),
      featured_tour_ids: [...(r.featured_tour_ids ?? [])],
      meta_title: r.meta_title ?? '',
      meta_description: r.meta_description ?? '',
      og_image_url: r.og_image_url ?? '',
      noindex: r.noindex,
      sort_order: String(r.sort_order ?? 0),
      status: r.status
    };
    tourSearch = '';
    modalOpen = true;
  };
  const closeModal = () => {
    modalOpen = false;
    editing = null;
  };

  // Number inputs bind numbers (or null when cleared); text inputs bind strings.
  const numOrNull = (v: unknown) => (v == null || String(v).trim() === '' ? null : Number(v));

  const save = async () => {
    if (!form.from_airstrip_id || !form.to_airstrip_id) return showToast('Pick both airstrips.', 'error');
    if (form.from_airstrip_id === form.to_airstrip_id) return showToast('A route needs two different airstrips.', 'error');
    const bad = form.departures.findIndex((d) => !d.departs || !d.arrives || !d.days.length);
    if (bad >= 0) return showToast(`Departure ${bad + 1} needs a departure time, an arrival time and at least one day.`, 'error');
    const faqs = form.faqs.filter((f) => f.question.trim() || f.answer.trim());
    if (faqs.some((f) => f.question.trim().length < 3 || f.answer.trim().length < 3)) return showToast('Each question needs both a question and an answer.', 'error');

    saving = true;
    const payload: Record<string, unknown> = {
      from_airstrip_id: form.from_airstrip_id,
      to_airstrip_id: form.to_airstrip_id,
      ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      operator: form.operator,
      flight_minutes: numOrNull(form.flight_minutes),
      routing: form.routing || null,
      via_airstrip_ids: form.routing === 'via' ? form.via_airstrip_ids : [],
      departures: form.departures.map((d) => ({
        departs: d.departs,
        arrives: d.arrives,
        days: d.days,
        aircraft: d.aircraft.trim() || null,
        via: d.via ? [d.via] : [],
        operator: d.operator || null
      })),
      valid_from: form.valid_from,
      valid_to: form.valid_to,
      reviewed_at: form.reviewed_at,
      intro: form.intro.trim() || null,
      faqs: faqs.map((f) => ({ question: f.question.trim(), answer: f.answer.trim() })),
      featured_tour_ids: form.featured_tour_ids,
      meta_title: form.meta_title.trim() || null,
      meta_description: form.meta_description.trim() || null,
      og_image_url: form.og_image_url.trim() || null,
      noindex: form.noindex,
      sort_order: Number(form.sort_order) || 0,
      status: form.status
    };
    // Fares only from people allowed to edit them; the API refuses them otherwise.
    if (canEditFares) {
      payload.net_fare_usd = numOrNull(form.net_fare_usd);
      payload.child_net_fare_usd = numOrNull(form.child_net_fare_usd);
      payload.markup_percent = numOrNull(form.markup_percent);
    }
    try {
      if (editing) await api.flights.admin.updateRoute(editing.id, payload);
      else await api.flights.admin.createRoute(payload);
      showToast(editing ? 'Route saved.' : 'Route created.');
      closeModal();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save the route.', 'error');
    } finally {
      saving = false;
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await api.flights.admin.removeRoute(toDelete.id);
      showToast('Route deleted.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete the route.', 'error');
    } finally {
      confirmOpen = false;
      toDelete = null;
    }
  };

  const departuresLine = (r: AdminFlightRoute) =>
    r.departures_per_day ? `${r.departures_per_day} a day` : r.departures_per_week ? `${r.departures_per_week} a week` : 'None yet';

  onMount(() => {
    load();
    loadTours();
  });
</script>

<ToastStack {toasts} on:dismiss={dismissToast} />

<div class="mx-auto grid w-full max-w-[1500px] gap-6">
  <AdminPageHeader
    eyebrow="Safari flights"
    title="Flight routes"
    description={canEditFares
      ? `Scheduled routes between airstrips. Public fare = net fare + ${pricing?.markup_percent ?? 15}% (unless a route sets its own), rounded up to US$${pricing?.round_to_usd ?? 5}. Net fares never leave the admin.`
      : 'Scheduled routes between airstrips. Fares are managed by administrators; you see the public fare.'}
    actionLabel="New route"
    actionIcon={Plus}
    on:action={openCreate}
  />

  {#if loading}
    <LoadingState message="Loading flight routes..." />
  {:else if error}
    <ErrorState message={error} />
  {:else if !rows.length}
    <AdminEmptyState title="No routes yet" message="Add the airstrips first, then a route between two of them." actionLabel="New route" icon={Plane} on:action={openCreate} />
  {:else}
    <div class="overflow-hidden border border-ink/10 bg-surface shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[1000px] text-sm">
          <thead class="bg-sand/70 text-xs uppercase tracking-[0.08em] text-ink/60">
            <tr>
              <th class="px-4 py-3 text-left font-semibold">Route</th>
              <th class="px-4 py-3 text-left font-semibold">Operator</th>
              <th class="px-4 py-3 text-left font-semibold">Time</th>
              <th class="px-4 py-3 text-left font-semibold">Departures</th>
              <th class="px-4 py-3 text-left font-semibold">Public fare</th>
              <th class="px-4 py-3 text-left font-semibold">Valid</th>
              <th class="px-4 py-3 text-left font-semibold">Status</th>
              <th class="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-ink/10">
            {#each rows as r (r.id)}
              <tr class="transition hover:bg-sand/25">
                <td class="px-4 py-4">
                  <div class="font-semibold text-ink">{routeName(r)}</div>
                  {#if r.status === 'published'}
                    <a class="mt-0.5 block font-mono text-xs text-forest hover:underline" href={routePath(r.slug)} target="_blank" rel="noopener">{routePath(r.slug)}</a>
                  {:else}
                    <p class="mt-0.5 font-mono text-xs text-ink/50">{routePath(r.slug)}</p>
                  {/if}
                </td>
                <td class="px-4 py-4 text-ink/60">{r.operator}</td>
                <td class="px-4 py-4 text-ink/60">{flightTime(r.flight_minutes) || '—'}</td>
                <td class="px-4 py-4 text-ink/60">{departuresLine(r)}</td>
                <td class="px-4 py-4 text-ink/60">{fareShort(r.from_fare_usd)}</td>
                <td class="px-4 py-4 text-ink/60">{validityText(r.valid_from, r.valid_to) || '—'}</td>
                <td class="px-4 py-4"><StatusBadge status={r.status} /></td>
                <td class="px-4 py-4">
                  <div class="flex justify-end gap-2">
                    <button class="inline-flex h-9 items-center gap-2 border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink transition hover:bg-sand/70" type="button" on:click={() => openEdit(r)}><Edit size={14} />Edit</button>
                    <button class="inline-flex h-9 items-center gap-2 border border-red-200 bg-surface px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50" type="button" on:click={() => { toDelete = r; confirmOpen = true; }}><Trash2 size={14} />Delete</button>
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
    <form class="max-h-[92vh] w-full max-w-4xl overflow-y-auto border border-ink/10 bg-surface p-6 shadow-[0_24px_80px_rgba(28,26,22,0.18)]" transition:scale={{ duration: 160, start: 0.98 }} on:submit|preventDefault={save}>
      <div class="flex items-start justify-between gap-4">
        <h2 class="text-2xl font-bold text-ink">{editing ? routeName(editing) : 'New flight route'}</h2>
        <button class="grid h-10 w-10 shrink-0 place-items-center border border-ink/10 bg-surface text-ink transition hover:bg-sand" type="button" aria-label="Close" on:click={closeModal}><X size={18} /></button>
      </div>

      <div class="mt-6 grid gap-6">
        <!-- The route -->
        <section class="grid gap-4">
          <h3 class="text-sm font-bold text-ink">Route</h3>
          <div class="grid gap-4 sm:grid-cols-2">
            <AdminSelect label="From" name="from_airstrip_id" bind:value={form.from_airstrip_id} options={[{ label: 'Pick an airstrip', value: '' }, ...airstripOptions]} />
            <AdminSelect label="To" name="to_airstrip_id" bind:value={form.to_airstrip_id} options={[{ label: 'Pick an airstrip', value: '' }, ...airstripOptions]} />
          </div>
          <div class="grid gap-4 sm:grid-cols-4">
            <AdminSelect label="Operator" name="operator" bind:value={form.operator} options={OPERATORS.map((o) => ({ label: o, value: o }))} />
            <AdminFormInput label="Flight time (minutes)" name="flight_minutes" type="number" bind:value={form.flight_minutes} placeholder="65" />
            <AdminSelect label="Direct or via" name="routing" bind:value={form.routing} options={[{ label: 'Not set', value: '' }, { label: 'Direct', value: 'direct' }, { label: 'Via another airstrip', value: 'via' }]} />
            <label class="grid gap-2 text-sm font-medium text-ink">
              <span>Address (slug)</span>
              <input class="h-11 border border-ink/10 bg-surface px-3 font-mono text-sm outline-none focus:border-forest" bind:value={form.slug} placeholder="Made from the airstrips" />
            </label>
          </div>
          {#if form.flight_minutes && flightTime(Number(form.flight_minutes))}<p class="-mt-2 text-xs text-ink/55">Shown as "{flightTime(Number(form.flight_minutes))}".</p>{/if}
          {#if form.routing === 'via'}
            <fieldset class="grid gap-2">
              <legend class="text-sm font-medium text-ink">Stops on the way (up to 4)</legend>
              <div class="flex flex-wrap gap-2">
                {#each airstrips.filter((a) => a.id !== form.from_airstrip_id && a.id !== form.to_airstrip_id) as a (a.id)}
                  <label class="flex cursor-pointer items-center gap-2 border border-ink/10 px-3 py-1.5 text-sm hover:bg-sand/50">
                    <input type="checkbox" class="accent-forest" checked={form.via_airstrip_ids.includes(a.id)} on:change={() => toggleVia(a.id)} />{stripName(a.id)}
                  </label>
                {/each}
              </div>
            </fieldset>
          {/if}
        </section>

        <!-- Departures -->
        <section class="grid gap-3 border-t border-ink/10 pt-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-sm font-bold text-ink">Departures <span class="font-normal text-ink/55">(24-hour East Africa Time)</span></h3>
            <AdminButton variant="secondary" type="button" on:click={addDeparture}>Add departure</AdminButton>
          </div>
          {#each form.departures as d, i (i)}
            <div class="grid gap-3 border border-ink/10 p-4">
              <div class="grid gap-3 sm:grid-cols-[120px_120px_1fr_1fr_auto] sm:items-end">
                <label class="grid gap-1.5 text-sm font-medium text-ink"><span>Departs</span><input type="time" class="h-11 border border-ink/10 px-3 text-sm" bind:value={d.departs} /></label>
                <label class="grid gap-1.5 text-sm font-medium text-ink"><span>Arrives</span><input type="time" class="h-11 border border-ink/10 px-3 text-sm" bind:value={d.arrives} /></label>
                <label class="grid gap-1.5 text-sm font-medium text-ink"><span>Aircraft</span><input class="h-11 border border-ink/10 px-3 text-sm" bind:value={d.aircraft} placeholder="Cessna Caravan" /></label>
                <label class="grid gap-1.5 text-sm font-medium text-ink"><span>Stop at</span>
                  <select class="h-11 border border-ink/10 bg-surface px-3 text-sm" bind:value={d.via}>
                    <option value="">No stop</option>
                    {#each airstrips.filter((a) => a.id !== form.from_airstrip_id && a.id !== form.to_airstrip_id) as a (a.id)}<option value={a.id}>{stripName(a.id)}</option>{/each}
                  </select>
                </label>
                <button type="button" class="h-11 border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50" on:click={() => removeDeparture(i)}>Remove</button>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                {#each DAYS as day (day.n)}
                  <label class="flex cursor-pointer items-center gap-1.5 border border-ink/10 px-2.5 py-1 text-sm hover:bg-sand/50">
                    <input type="checkbox" class="accent-forest" checked={d.days.includes(day.n)} on:change={() => toggleDay(i, day.n)} />{day.label}
                  </label>
                {/each}
                <span class="text-xs text-ink/55">{daysLabel(d.days) || 'Pick the days it flies'}</span>
                <select class="ml-auto h-9 border border-ink/10 bg-surface px-2 text-xs" bind:value={d.operator} aria-label="Operator for this departure">
                  <option value="">Route's operator</option>
                  {#each OPERATORS as o}<option value={o}>{o}</option>{/each}
                </select>
              </div>
            </div>
          {:else}
            <p class="text-sm text-ink/55">No departures yet. A route needs at least one to be published.</p>
          {/each}
        </section>

        <!-- Fares and validity -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <h3 class="text-sm font-bold text-ink">Fare and validity</h3>
          {#if canEditFares}
            <div class="grid gap-4 sm:grid-cols-3">
              <AdminFormInput label="Net fare, adult (US$, one way)" name="net_fare_usd" type="number" bind:value={form.net_fare_usd} placeholder="From the operator's fare sheet" />
              <AdminFormInput label="Net fare, child (US$)" name="child_net_fare_usd" type="number" bind:value={form.child_net_fare_usd} />
              <AdminFormInput label={`Markup % (blank = ${pricing?.markup_percent ?? 15}%)`} name="markup_percent" type="number" bind:value={form.markup_percent} />
            </div>
            <p class="-mt-1 text-sm text-ink/70">
              Public fare: <span class="font-semibold text-ink">{farePreview == null ? 'Fare on request' : `US$ ${farePreview}`}</span>
              {#if childPreview != null} · child US$ {childPreview}{/if}
              <span class="block text-xs text-ink/55">Net fares stay in the admin. Leave the net fare blank to show "Fare on request".</span>
            </p>
          {:else}
            <p class="text-sm text-ink/70">Public fare: <span class="font-semibold text-ink">{editing ? fareShort(editing.from_fare_usd) : 'Set by an administrator'}</span></p>
          {/if}
          <div class="grid gap-4 sm:grid-cols-3">
            <AdminFormInput label="Schedule valid from" name="valid_from" type="date" bind:value={form.valid_from} />
            <AdminFormInput label="Valid to" name="valid_to" type="date" bind:value={form.valid_to} />
            <AdminFormInput label="Last reviewed" name="reviewed_at" type="date" bind:value={form.reviewed_at} />
          </div>
        </section>

        <!-- Page content -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <h3 class="text-sm font-bold text-ink">Route page</h3>
          <AdminTextArea label="Introduction (optional)" name="intro" bind:value={form.intro} rows={4} placeholder="A short paragraph above the schedule. The page already opens with a 40-word answer built from the data." />

          <div class="grid gap-2">
            <div class="flex items-center justify-between gap-3">
              <span class="text-sm font-medium text-ink">Questions ({form.faqs.length} of 12)</span>
              <AdminButton variant="secondary" type="button" on:click={addFaq} disabled={form.faqs.length >= 12}>Add question</AdminButton>
            </div>
            {#each form.faqs as faq, i (i)}
              <div class="grid gap-2 border border-ink/10 p-3">
                <input class="h-10 border border-ink/10 px-3 text-sm" bind:value={faq.question} placeholder="Question" />
                <textarea class="border border-ink/10 px-3 py-2 text-sm" rows="3" bind:value={faq.answer} placeholder="Answer: say it in the first sentence"></textarea>
                <button type="button" class="justify-self-end text-xs font-semibold text-red-700" on:click={() => removeFaq(i)}>Remove</button>
              </div>
            {:else}
              <p class="text-xs text-ink/55">With none, the page answers flight time, frequency, fare, arrival airstrip and validity from the route's own data.</p>
            {/each}
          </div>

          <fieldset class="grid gap-2">
            <legend class="text-sm font-medium text-ink">Safaris to show ({form.featured_tour_ids.length} of 8)</legend>
            <input class="h-10 border border-ink/10 bg-surface px-3 text-sm outline-none focus:border-forest" placeholder="Search tours" bind:value={tourSearch} />
            <div class="grid max-h-48 gap-1 overflow-y-auto border border-ink/10 p-2 sm:grid-cols-2">
              {#each tourChoices as t (t.id)}
                <label class="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm hover:bg-sand/50">
                  <input type="checkbox" class="accent-forest" checked={form.featured_tour_ids.includes(t.id)} on:change={() => toggleTour(t.id)} />
                  {t.title}{#if t.status && t.status !== 'published'}<span class="text-xs text-ink/50">({t.status})</span>{/if}
                </label>
              {/each}
            </div>
            <p class="text-xs text-ink/55">Tours that list this flight under "Flights in this itinerary" are added after these.</p>
          </fieldset>

          <div class="grid gap-4 sm:grid-cols-2">
            <AdminFormInput label="Meta title (optional)" name="meta_title" bind:value={form.meta_title} placeholder="Defaults to “… Flight: Time, Schedule & Fare”" />
            <AdminFormInput label="Meta description (optional)" name="meta_description" bind:value={form.meta_description} />
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <MediaPicker label="Social image (optional)" media={$mediaLibrary} uploadFolder="flights" bind:value={form.og_image_url} />
            <label class="flex cursor-pointer items-center gap-3 self-end border border-ink/10 bg-surface p-3">
              <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={form.noindex} />
              <span class="text-sm font-semibold text-ink">Hide from search engines (noindex)</span>
            </label>
          </div>
        </section>

        <section class="grid gap-4 border-t border-ink/10 pt-5 sm:grid-cols-2">
          <AdminSelect label="Status" name="status" bind:value={form.status} options={statusOptions} />
          <AdminFormInput label="Order" name="sort_order" type="number" bind:value={form.sort_order} />
        </section>
      </div>

      <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <AdminButton variant="secondary" type="button" on:click={closeModal}>Cancel</AdminButton>
        <AdminButton type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create route'}</AdminButton>
      </div>
    </form>
  </div>
{/if}

<ConfirmModal
  open={confirmOpen}
  title="Delete route"
  message={`Delete the ${toDelete ? routeName(toDelete) : ''} route? Its page stops showing.`}
  on:cancel={() => { confirmOpen = false; toDelete = null; }}
  on:confirm={confirmDelete}
/>
