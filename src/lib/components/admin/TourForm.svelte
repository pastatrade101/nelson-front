<script lang="ts">
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { ArrowLeft, Save } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { TIER_OPTIONS } from '$lib/tiers';
  import { PERSONAS, PERSONA_ORDER } from '$lib/data/personas';
  import AdminButton from '$lib/components/admin/AdminButton.svelte';
  import AdminFormInput from '$lib/components/admin/AdminFormInput.svelte';
  import AdminPageHeader from '$lib/components/admin/AdminPageHeader.svelte';
  import AdminSelect from '$lib/components/admin/AdminSelect.svelte';
  import AdminTextArea from '$lib/components/admin/AdminTextArea.svelte';
  import RichTextEditor from '$lib/components/admin/RichTextEditor.svelte';
  import { carryLinks, plainTextToHtml, richTextToStore, toPlainText } from '$lib/richtext';
  import type { LinkHint } from '$lib/linkAssist';
  import AiAssistButton from '$lib/components/admin/AiAssistButton.svelte';
  import AdminToolbar from '$lib/components/admin/AdminToolbar.svelte';
  import MediaPicker from '$lib/components/admin/MediaPicker.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import ToastStack from '$lib/components/admin/ToastStack.svelte';

  type Option = {
    label: string;
    value: string;
  };

  type MediaItem = {
    file_name: string;
    file_url: string;
    thumbnail_url?: string | null;
    id: string;
  };

  type PublishStatus = 'draft' | 'published' | 'archived';

  type Toast = {
    id: string;
    message: string;
    type: 'error' | 'success';
  };

  export let mode: 'create' | 'edit' = 'create';
  export let tourId = '';

  const statusOptions = [
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
    { label: 'Archived', value: 'archived' }
  ];

  const budgetTierOptions = [{ label: 'Not set', value: '' }, ...TIER_OPTIONS];

  let loading = mode === 'edit';
  let loadingOptions = true;
  let saving = false;
  let error = '';
  let slugManuallyEdited = false;
  let toasts: Toast[] = [];

  let destinationOptions: Option[] = [{ label: 'No destination', value: '' }];
  /** Name of the tour's saved destination, for when it is no longer in the list (deleted). */
  let savedDestinationName = '';
  // A saved destination that is no longer listed (soft-deleted) stays visible,
  // labelled, instead of the select going blank — so an editor can see it needs re-pointing.
  $: destinationNotLive =
    Boolean(form?.destination_id) && destinationOptions.length > 1 && !destinationOptions.some((o) => o.value === form.destination_id);
  $: destinationSelectOptions = destinationNotLive
    ? [...destinationOptions, { label: `${savedDestinationName || 'Unknown destination'} (deleted — pick the current one)`, value: form.destination_id }]
    : destinationOptions;
  let categoryOptions: Option[] = [{ label: 'No category', value: '' }];
  let mediaItems: MediaItem[] = [];

  let form = {
    banner_image_url: '',
    budget_tier: '',
    category_id: '',
    currency: 'USD',
    destination_id: '',
    countries: 'Tanzania',
    difficulty_level: '',
    duration_days: '1',
    duration_nights: '0',
    end_location: '',
    experience_type: '',
    full_description: '',
    group_size_max: '',
    group_size_min: '',
    highlights: '',
    is_available: true,
    is_featured: false,
    is_popular: false,
    main_image_url: '',
    meta_description: '',
    minimum_age: '',
    og_image_url: '',
    persona_tags: '',
    price_from: '0',
    seo_title: '',
    short_description: '',
    slug: '',
    start_location: '',
    status: 'draft' as PublishStatus,
    title: '',
    // "Reason to exist" (task list 2.9)
    target_traveller: '',
    duration_rationale: '',
    best_season: '',
    not_suited_for: '',
    comfort_tiers: [] as string[],
    // The line under "Prices for this safari" (2026-11-18-tour-price-grid.sql)
    price_note: '',
    // Scheduled flights the itinerary uses (2026-11-30-flights.sql), in order.
    flight_route_ids: [] as string[]
  };

  // Flight routes to pick from, named by their airstrips ("Arusha → Kogatende").
  let flightOptions: { id: string; label: string; status: string }[] = [];
  let flightsLive = true;
  const loadFlightOptions = async () => {
    try {
      const [routes, strips] = await Promise.all([api.flights.admin.routes(), api.flights.admin.airstrips()]);
      const name = new Map(strips.data.items.map((a) => [a.id, a.name]));
      flightOptions = routes.data.items.map((r) => ({
        id: r.id,
        label: `${name.get(r.from_airstrip_id) ?? '?'} → ${name.get(r.to_airstrip_id) ?? '?'}`,
        status: r.status
      }));
    } catch {
      flightOptions = [];
    }
  };
  const toggleFlight = (id: string) => {
    form.flight_route_ids = form.flight_route_ids.includes(id)
      ? form.flight_route_ids.filter((x) => x !== id)
      : [...form.flight_route_ids, id].slice(0, 12);
  };

  // persona_tags is stored as free text and has drifted (couple/couples,
  // family/families). The checkboxes drive the canonical vocabulary; anything
  // outside it is preserved rather than silently dropped on save, because those
  // values are real data even when they are not personas.
  $: allPersonaTags = (form.persona_tags ?? '').split(',').map((t) => t.trim()).filter(Boolean);
  $: selectedPersonas = allPersonaTags.filter((t) => (PERSONA_ORDER as readonly string[]).includes(t));
  $: extraPersonaTags = allPersonaTags.filter((t) => !(PERSONA_ORDER as readonly string[]).includes(t));

  const togglePersona = (key: string) => {
    const on = allPersonaTags.includes(key);
    form.persona_tags = (on ? allPersonaTags.filter((t) => t !== key) : [...allPersonaTags, key]).join(', ');
  };


  // Live context handed to the AI co-pilot so its drafts fit the trip.
  const aiContext = () => ({
    title: form.title || undefined,
    destination: destinationOptions.find((o) => o.value === form.destination_id)?.label,
    duration_days: Number(form.duration_days) || undefined,
    budget_tier: form.budget_tier || undefined,
    highlights: form.highlights || undefined,
    short_description: form.short_description || undefined,
    // The model reads prose, not the editor's HTML.
    full_description: toPlainText(form.full_description) || undefined
  });

  // An AI rewrite comes back as plain prose. Its links are carried over onto
  // the same words where they survived, and the editor is told about any that
  // did not — a rewrite must never quietly strip the page's internal links.
  const applyRewrite = (text?: string) => {
    if (!text) return;
    const { html, kept, lost } = carryLinks(form.full_description, plainTextToHtml(text));
    form.full_description = html;
    if (lost.length) {
      showToast(`${kept ? `Kept ${kept} link${kept === 1 ? '' : 's'}; ` : ''}${lost.length === 1 ? 'one link' : `${lost.length} links`} lost with the rewritten words (${lost.slice(0, 3).join(', ')}) — re-add from Link suggestions.`, 'error');
    } else if (kept) {
      showToast(`Rewritten — all ${kept} link${kept === 1 ? '' : 's'} kept.`);
    }
  };

  // Pages this trip is about, for the editor's link suggestions, and its own
  // public address so the text can never link to itself.
  $: linkHints = [
    form.destination_id ? { type: 'destinations', id: form.destination_id, reason: "This trip's destination" } : null,
    form.category_id ? { type: 'tour_categories', id: form.category_id, reason: "This trip's experience" } : null
  ].filter((hint): hint is LinkHint => Boolean(hint));
  $: selfPath = mode === 'edit' && form.slug ? `/tours/${form.slug}` : '';

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    toasts = [{ id, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => {
      toasts = toasts.filter((toast) => toast.id !== id);
    }, 3500);
  };

  const dismissToast = (event: CustomEvent<string>) => {
    toasts = toasts.filter((toast) => toast.id !== event.detail);
  };

  // Coerce to string first — number <input>s bind as numbers in Svelte, so these
  // helpers must tolerate non-string values (otherwise .trim() throws on save).
  const slugify = (value: unknown) =>
    String(value ?? '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const stringList = (value: unknown) =>
    String(value ?? '')
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter(Boolean);

  const lineList = (value: unknown) =>
    String(value ?? '')
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);

  const nullableNumber = (value: unknown) => {
    const text = String(value ?? '').trim();
    return text === '' ? null : Number(text);
  };

  $: if (!slugManuallyEdited) {
    form.slug = slugify(form.title);
  }

  const loadOptions = async () => {
    loadingOptions = true;

    try {
      const [destinations, categories, media] = await Promise.all([
        api.destinations.list({ limit: 100, status: 'all' }),
        api.categories.list({ limit: 100, status: 'all' }),
        api.media.list({ file_type: 'image', limit: 100 })
      ]);

      destinationOptions = [
        { label: 'No destination', value: '' },
        ...destinations.data.items.map((destination) => ({
          label: String(destination.name ?? destination.slug ?? 'Untitled destination'),
          value: String(destination.id)
        }))
      ];

      categoryOptions = [
        { label: 'No category', value: '' },
        ...categories.data.items.map((category) => ({
          label: String(category.name ?? category.slug ?? 'Untitled category'),
          value: String(category.id)
        }))
      ];

      mediaItems = media.data.items as MediaItem[];
    } catch (requestError) {
      showToast(requestError instanceof Error ? requestError.message : 'Unable to load form options.', 'error');
    } finally {
      loadingOptions = false;
    }
  };

  const loadTour = async () => {
    if (mode !== 'edit' || !tourId) return;
    loading = true;
    error = '';

    try {
      const response = await api.tours.get(tourId);
      const tour = response.data as Record<string, unknown>;
      savedDestinationName = String((tour.destinations as { name?: string } | null)?.name ?? '');

      form = {
        banner_image_url: String(tour.banner_image_url ?? ''),
        budget_tier: String(tour.budget_tier ?? ''),
        category_id: String(tour.category_id ?? ''),
        currency: String(tour.currency ?? 'USD'),
        destination_id: String(tour.destination_id ?? ''),
        countries: (Array.isArray(tour.countries) ? (tour.countries as string[]) : ['Tanzania']).join(', '),
        difficulty_level: String(tour.difficulty_level ?? ''),
        duration_days: String(tour.duration_days ?? '1'),
        duration_nights: String(tour.duration_nights ?? '0'),
        end_location: String(tour.end_location ?? ''),
        experience_type: String(tour.experience_type ?? ''),
        // Written before the field was rich text? Paragraph breaks are kept
        // by wrapping them once, here; the editor would otherwise merge them.
        full_description: plainTextToHtml(String(tour.full_description ?? '')),
        group_size_max: tour.group_size_max === null || tour.group_size_max === undefined ? '' : String(tour.group_size_max),
        group_size_min: tour.group_size_min === null || tour.group_size_min === undefined ? '' : String(tour.group_size_min),
        highlights: Array.isArray(tour.highlights) ? tour.highlights.join('\n') : '',
        is_available: Boolean(tour.is_available ?? true),
        is_featured: Boolean(tour.is_featured),
        is_popular: Boolean(tour.is_popular),
        main_image_url: String(tour.main_image_url ?? ''),
        meta_description: String(tour.meta_description ?? ''),
        minimum_age: tour.minimum_age === null || tour.minimum_age === undefined ? '' : String(tour.minimum_age),
        og_image_url: String(tour.og_image_url ?? tour.og_image ?? ''),
        persona_tags: Array.isArray(tour.persona_tags) ? tour.persona_tags.join(', ') : '',
        price_from: String(tour.price_from ?? '0'),
        seo_title: String(tour.seo_title ?? tour.meta_title ?? ''),
        short_description: String(tour.short_description ?? ''),
        slug: String(tour.slug ?? ''),
        start_location: String(tour.start_location ?? ''),
        status: (tour.status ?? 'draft') as PublishStatus,
        title: String(tour.title ?? ''),
        target_traveller: String(tour.target_traveller ?? ''),
        duration_rationale: String(tour.duration_rationale ?? ''),
        best_season: String(tour.best_season ?? ''),
        not_suited_for: String(tour.not_suited_for ?? ''),
        comfort_tiers: Array.isArray(tour.comfort_tiers) ? (tour.comfort_tiers as string[]).filter((k) => TIER_OPTIONS.some((o) => o.value === k)) : [],
        price_note: String(tour.price_note ?? ''),
        flight_route_ids: Array.isArray(tour.flight_route_ids) ? (tour.flight_route_ids as string[]) : []
      };
      flightsLive = 'flight_route_ids' in tour;
      reasonFieldsLive = 'comfort_tiers' in tour;
      priceNoteLive = 'price_note' in tour;

      slugManuallyEdited = true;
    } catch (requestError) {
      error = requestError instanceof Error ? requestError.message : 'Unable to load tour.';
    } finally {
      loading = false;
    }
  };

  const payload = () => ({
    banner_image_url: form.banner_image_url || null,
    budget_tier: form.budget_tier || null,
    category_id: form.category_id || null,
    currency: String(form.currency ?? '').trim().toUpperCase() || 'USD',
    destination_id: form.destination_id || null,
    countries: (() => {
      const list = [...new Set(form.countries.split(',').map((c) => c.trim()).filter(Boolean))];
      return list.length ? list : ['Tanzania'];
    })(),
    difficulty_level: form.difficulty_level || null,
    duration_days: Number(form.duration_days || 1),
    duration_nights: Number(form.duration_nights || 0),
    end_location: form.end_location || null,
    experience_type: form.experience_type || null,
    full_description: richTextToStore(form.full_description),
    group_size_max: nullableNumber(form.group_size_max),
    group_size_min: nullableNumber(form.group_size_min),
    highlights: lineList(form.highlights),
    is_available: form.is_available,
    is_featured: form.is_featured,
    is_popular: form.is_popular,
    main_image_url: form.main_image_url || null,
    meta_description: form.meta_description || null,
    minimum_age: nullableNumber(form.minimum_age),
    og_image_url: form.og_image_url || null,
    persona_tags: stringList(form.persona_tags),
    price_from: Number(form.price_from || 0),
    seo_title: form.seo_title || null,
    short_description: form.short_description || null,
    slug: String(form.slug ?? '').trim(),
    start_location: form.start_location || null,
    status: form.status,
    title: String(form.title ?? '').trim(),
    ...reasonPayload(),
    // Sent only once the column exists (edit) or when filled (new tour), so
    // saving keeps working before the price-grid SQL has run.
    ...(priceNoteLive && (mode === 'edit' || form.price_note.trim()) ? { price_note: form.price_note.trim() || null } : {}),
    // Same rule for the flights column: sent once it exists, or when picked.
    ...(flightsLive && (mode === 'edit' || form.flight_route_ids.length) ? { flight_route_ids: form.flight_route_ids } : {})
  });

  let priceNoteLive = true;

  // The "reason to exist" columns arrive with a database migration
  // (2026-11-10-tour-reason-fields.sql). Until it has run, a tour loaded for
  // editing has no such keys: the section is hidden and nothing is sent, so
  // saving keeps working. A new tour sends them only when something is filled.
  let reasonFieldsLive = true;
  const reasonPayload = () => {
    const fields = {
      target_traveller: form.target_traveller.trim() || null,
      duration_rationale: form.duration_rationale.trim() || null,
      best_season: form.best_season.trim() || null,
      not_suited_for: form.not_suited_for.trim() || null,
      // In the tiers' own order, whatever order they were ticked in.
      comfort_tiers: TIER_OPTIONS.map((o) => o.value).filter((k) => form.comfort_tiers.includes(k))
    };
    const filled = Object.values(fields).some((v) => (Array.isArray(v) ? v.length : v));
    return reasonFieldsLive && (mode === 'edit' || filled) ? fields : {};
  };

  const toggleComfortTier = (key: string) => {
    form.comfort_tiers = form.comfort_tiers.includes(key) ? form.comfort_tiers.filter((k) => k !== key) : [...form.comfort_tiers, key];
  };

  const saveTour = async () => {
    saving = true;

    try {
      if (mode === 'edit') {
        await api.tours.update(tourId, payload());
        showToast('Tour updated successfully.');
      } else {
        await api.tours.create(payload());
        showToast('Tour created successfully.');
      }

      await goto('/admin/tours');
    } catch (requestError) {
      showToast(requestError instanceof Error ? requestError.message : 'Unable to save tour.', 'error');
    } finally {
      saving = false;
    }
  };

  onMount(async () => {
    loadFlightOptions();
    await loadOptions();
    await loadTour();
  });
</script>

<ToastStack {toasts} on:dismiss={dismissToast} />

<div class="mx-auto grid w-full max-w-[1500px] gap-6">
  <AdminPageHeader
    eyebrow="Tour Management"
    title={mode === 'edit' ? 'Edit Tour' : 'New Tour'}
    description={mode === 'edit'
      ? 'Update tour details, CMS publishing status, AI matching data, media, and SEO metadata.'
      : 'Create a CMS-ready tour package with publishing controls, AI matching data, image assets, and SEO metadata.'}
    secondaryLabel="Back to tours"
    actionLabel={mode === 'edit' ? 'Save Changes' : 'Create Tour'}
    actionIcon={Save}
    on:secondary={() => goto('/admin/tours')}
    on:action={saveTour}
  />

  {#if loading}
    <LoadingState message="Loading tour..." />
  {:else if error}
    <ErrorState message={error} />
  {:else}
    <form class="grid gap-6" on:submit|preventDefault={saveTour}>
      <section class="rounded-none border border-ink/10 bg-surface p-5 shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
        <div class="mb-5 flex items-start justify-between gap-4">
          <div>
            <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">Core details</p>
            <h2 class="mt-1 text-xl font-bold text-ink">Tour information</h2>
          </div>
          <AdminButton variant="secondary" type="button" on:click={() => goto('/admin/tours')}>
            <ArrowLeft size={16} />
            Back
          </AdminButton>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
          <AdminFormInput label="Title" name="title" bind:value={form.title} required />
          <label class="grid gap-2 text-sm font-medium text-ink">
            <span>Slug</span>
            <input
              class="h-11 rounded-2xl border border-ink/10 bg-surface px-3 text-sm outline-none shadow-sm transition focus:border-forest focus:ring-2 focus:ring-forest/15"
              name="slug"
              bind:value={form.slug}
              required
              on:input={() => (slugManuallyEdited = true)}
            />
          </label>
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-3">
          <AdminSelect label="Status" name="status" bind:value={form.status} options={statusOptions} />
          <div class="grid gap-1.5">
            <AdminSelect label="Destination" name="destination_id" bind:value={form.destination_id} options={destinationSelectOptions} />
            {#if destinationNotLive}
              <p class="text-xs leading-5 text-clay">This points at a destination that has been deleted, so the tour is missing from destination pages. Pick the current one.</p>
            {/if}
          </div>
          <AdminSelect label="Category" name="category_id" bind:value={form.category_id} options={categoryOptions} />
        </div>

        <div class="mt-4 grid gap-4">
          <AdminFormInput
            label="Countries visited"
            name="countries"
            bind:value={form.countries}
            placeholder="Tanzania"
          />
          <p class="-mt-2 text-xs text-ink/55">
            Comma-separated. A trip that crosses borders lists each country — e.g.
            <code class="font-mono">Kenya, Tanzania</code> — so it appears under every country hub it
            visits. Typing a new country here is enough; it does not need a destination first.
          </p>
        </div>

        <div class="mt-4 grid gap-4">
          <div class="grid gap-1.5">
            <div class="flex justify-end gap-1.5">
              <AiAssistButton task="write_short" label="Write" getContext={aiContext} on:apply={(e) => (form.short_description = e.detail.text ?? form.short_description)} />
              <AiAssistButton task="improve" label="Improve" getContext={aiContext} getText={() => form.short_description} on:apply={(e) => (form.short_description = e.detail.text ?? form.short_description)} />
            </div>
            <AdminTextArea label="Short description" name="short_description" bind:value={form.short_description} rows={3} />
          </div>
          <div class="grid gap-1.5">
            <div class="flex justify-end gap-1.5">
              <AiAssistButton task="write_description" label="Write" getContext={aiContext} on:apply={(e) => (form.full_description = e.detail.text ? plainTextToHtml(e.detail.text) : form.full_description)} />
              <AiAssistButton task="improve" label="Improve" getContext={aiContext} getText={() => toPlainText(form.full_description)} on:apply={(e) => applyRewrite(e.detail.text)} />
              <AiAssistButton task="shorten" label="Shorten" getContext={aiContext} getText={() => toPlainText(form.full_description)} on:apply={(e) => applyRewrite(e.detail.text)} />
            </div>
            <!-- Rich text so the overview can link to the destinations, properties
                 and experiences it names — the links crawlers follow from this page. -->
            <RichTextEditor
              label="Full description"
              bind:value={form.full_description}
              allowPageHeading={false}
              minHeight="260px"
              placeholder="What makes this trip special, who it suits, and what the days feel like…"
              basic
              assistant
              hints={linkHints}
              {selfPath}
            />
          </div>
        </div>
      </section>

      <section class="rounded-none border border-ink/10 bg-surface p-5 shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
        <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">Pricing and logistics</p>
        <div class="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <AdminFormInput label="Duration days" name="duration_days" type="number" bind:value={form.duration_days} required />
          <AdminFormInput label="Duration nights" name="duration_nights" type="number" bind:value={form.duration_nights} />
          <AdminFormInput label="Price from" name="price_from" type="number" bind:value={form.price_from} />
          <AdminFormInput label="Currency" name="currency" bind:value={form.currency} />
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <AdminFormInput label="Group size min" name="group_size_min" type="number" bind:value={form.group_size_min} />
          <AdminFormInput label="Group size max" name="group_size_max" type="number" bind:value={form.group_size_max} />
          <AdminFormInput label="Minimum age" name="minimum_age" type="number" bind:value={form.minimum_age} />
          <AdminFormInput label="Difficulty level" name="difficulty_level" bind:value={form.difficulty_level} placeholder="Easy, Moderate, Challenging" />
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-2">
          <AdminFormInput label="Start location" name="start_location" bind:value={form.start_location} />
          <AdminFormInput label="End location" name="end_location" bind:value={form.end_location} />
        </div>

        {#if flightsLive && flightOptions.length}
          <fieldset class="mt-4 grid gap-2">
            <legend class="text-[13px] font-semibold text-ink/65">Flights in this itinerary ({form.flight_route_ids.length})</legend>
            <div class="flex flex-wrap gap-2">
              {#each flightOptions as f (f.id)}
                <label class="flex cursor-pointer items-center gap-2 border border-ink/10 px-3 py-1.5 text-sm hover:bg-sand/50">
                  <input type="checkbox" class="accent-forest" checked={form.flight_route_ids.includes(f.id)} on:change={() => toggleFlight(f.id)} />
                  {f.label}{#if f.status !== 'published'}<span class="text-xs text-ink/50">({f.status})</span>{/if}
                </label>
              {/each}
            </div>
            <p class="text-xs leading-5 text-ink/55">Listed under the day-by-day itinerary, linked to each route page, in the order picked. Draft routes are kept but not shown until published.</p>
          </fieldset>
        {/if}

        {#if priceNoteLive}
          <div class="mt-4 grid gap-1.5">
            <AdminFormInput label="Price note" name="price_note" bind:value={form.price_note} maxLength={240} placeholder="Per person, sharing, including park fees and the flight to Zanzibar." />
            <p class="text-xs leading-5 text-ink/55">The first line under “Prices for this safari” on the tour page; the site adds “Choose your comfort level and group size to request this safari.” Left empty, it reads “Per person, sharing.”</p>
          </div>
        {/if}
      </section>

      {#if reasonFieldsLive}
      <section class="rounded-none border border-ink/10 bg-surface p-5 shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
        <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">Why this trip</p>
        <p class="mt-2 max-w-[70ch] text-sm leading-6 text-ink/60">Each filled answer appears on the tour page, so a traveller can tell at a glance whether this itinerary is the one for them.</p>
        <div class="mt-5 grid gap-4 md:grid-cols-2">
          <AdminTextArea label="Target traveller" name="target_traveller" rows={3} bind:value={form.target_traveller} placeholder="First-time visitors who want the Big Five without long drives" />
          <AdminTextArea label="Why this duration" name="duration_rationale" rows={3} bind:value={form.duration_rationale} placeholder="Six days gives two full days in the Serengeti, the minimum for the migration herds" />
          <AdminTextArea label="Best season" name="best_season" rows={3} bind:value={form.best_season} placeholder="June to October; January to February for the calving" />
          <AdminTextArea label="Not suited for" name="not_suited_for" rows={3} bind:value={form.not_suited_for} placeholder="Travellers who want beach time: choose a safari and Zanzibar itinerary" />
        </div>
        <div class="mt-5 grid gap-2">
          <span class="text-[13px] font-semibold text-ink/65">Available comfort tiers</span>
          <div class="flex flex-wrap gap-2">
            {#each TIER_OPTIONS as option (option.value)}
              <label class="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition {form.comfort_tiers.includes(option.value) ? 'border-forest bg-forest/10 text-forest' : 'border-ink/15 bg-surface text-ink/70 hover:border-ink/30'}">
                <input class="h-4 w-4 accent-forest" type="checkbox" checked={form.comfort_tiers.includes(option.value)} on:change={() => toggleComfortTier(option.value)} />
                {option.label}
              </label>
            {/each}
          </div>
          <p class="text-xs leading-5 text-ink/55">Every level this itinerary can be run at. The tour is listed under each ticked level in the Comfort level filter on /tours, and its cards show them all. The budget tier below is the level the “From” price is for; enter each level’s prices by group size, child price and lodges in the Price grid below.</p>
        </div>
      </section>
      {/if}

      <section class="rounded-none border border-ink/10 bg-surface p-5 shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
        <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">AI matching</p>
        <div class="mt-5 grid gap-4 md:grid-cols-3">
          <AdminFormInput label="Experience type" name="experience_type" bind:value={form.experience_type} placeholder="safari, beach, trekking" />
          <AdminSelect label="Budget tier" name="budget_tier" bind:value={form.budget_tier} options={budgetTierOptions} />
          <div class="grid gap-2">
            <span class="text-[13px] font-semibold text-ink/65">Who this suits</span>
            <div class="flex flex-wrap gap-2">
              {#each PERSONA_ORDER as key (key)}
                <label
                  class="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition {selectedPersonas.includes(key)
                    ? 'border-forest bg-forest/10 text-forest'
                    : 'border-ink/15 bg-surface text-ink/70 hover:border-ink/30'}"
                >
                  <input
                    class="h-4 w-4 accent-forest"
                    type="checkbox"
                    checked={selectedPersonas.includes(key)}
                    on:change={() => togglePersona(key)}
                  />
                  {PERSONAS[key].label}
                </label>
              {/each}
            </div>
            <p class="text-xs leading-5 text-ink/55">
              Drives the “who is travelling” filter on /tours and the travel-style pages. A trip can
              suit more than one.
            </p>
            {#if extraPersonaTags.length}
              <p class="text-xs leading-5 text-ink/55">
                Also tagged (older free-text values, kept as they are):
                <span class="font-mono text-ink/70">{extraPersonaTags.join(', ')}</span>
              </p>
            {/if}
          </div>
        </div>

        <div class="mt-4 grid gap-1.5">
          <div class="flex justify-end">
            <AiAssistButton task="suggest_highlights" label="Suggest highlights" getContext={aiContext} on:apply={(e) => (form.highlights = (e.detail.items ?? []).join('\n') || form.highlights)} />
          </div>
          <AdminTextArea label="Highlights" name="highlights" bind:value={form.highlights} rows={4} placeholder="One highlight per line. Day-by-day itinerary is managed separately in Itineraries." />
        </div>
      </section>

      <section class="rounded-none border border-ink/10 bg-surface p-5 shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
        <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">Media</p>
        <p class="mt-1 text-sm text-ink/60">Choose images from the Media Library or paste a URL manually.</p>

        {#if loadingOptions}
          <p class="mt-4 rounded-2xl bg-sand/45 px-4 py-3 text-sm text-ink/60">Loading image options...</p>
        {/if}

        <div class="mt-5 grid gap-4 lg:grid-cols-3">
          <div class="rounded-none border border-ink/10 bg-sand/20 p-4">
            <MediaPicker label="Main image" media={mediaItems} bind:value={form.main_image_url} />
          </div>
          <div class="rounded-none border border-ink/10 bg-sand/20 p-4">
            <MediaPicker label="Banner image" media={mediaItems} bind:value={form.banner_image_url} />
          </div>
          <div class="rounded-none border border-ink/10 bg-sand/20 p-4">
            <MediaPicker label="Open Graph image" media={mediaItems} bind:value={form.og_image_url} />
          </div>
        </div>
      </section>

      <section class="rounded-none border border-ink/10 bg-surface p-5 shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
        <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">Publishing flags</p>
        <div class="mt-5 grid gap-3 md:grid-cols-3">
          <label class="flex items-center gap-3 rounded-2xl border border-ink/10 bg-sand/20 px-4 py-3 text-sm font-semibold text-ink">
            <input class="h-4 w-4 rounded border-ink/20 text-forest focus:ring-forest" type="checkbox" bind:checked={form.is_available} />
            Available for booking
          </label>
          <label class="flex items-center gap-3 rounded-2xl border border-ink/10 bg-sand/20 px-4 py-3 text-sm font-semibold text-ink">
            <input class="h-4 w-4 rounded border-ink/20 text-forest focus:ring-forest" type="checkbox" bind:checked={form.is_featured} />
            Featured tour
          </label>
          <label class="flex items-center gap-3 rounded-2xl border border-ink/10 bg-sand/20 px-4 py-3 text-sm font-semibold text-ink">
            <input class="h-4 w-4 rounded border-ink/20 text-forest focus:ring-forest" type="checkbox" bind:checked={form.is_popular} />
            Popular tour
          </label>
        </div>
      </section>

      <section class="rounded-none border border-ink/10 bg-surface p-5 shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
        <div class="flex items-center justify-between">
          <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">SEO</p>
          <AiAssistButton task="seo_meta" label="Generate SEO" getContext={aiContext} on:apply={(e) => { form.seo_title = e.detail.seo_title || form.seo_title; form.meta_description = e.detail.meta_description || form.meta_description; }} />
        </div>
        <div class="mt-5 grid gap-4 md:grid-cols-2">
          <AdminFormInput label="SEO title" name="seo_title" bind:value={form.seo_title} />
          <AdminTextArea label="Meta description" name="meta_description" bind:value={form.meta_description} rows={3} />
        </div>
      </section>

      <AdminToolbar className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-sm text-ink/60">Save changes to make this tour available in the CMS.</p>
        <div class="flex gap-3">
          <AdminButton variant="secondary" type="button" on:click={() => goto('/admin/tours')}>Cancel</AdminButton>
          <AdminButton type="submit" disabled={saving}>
            <Save size={16} />
            {saving ? 'Saving...' : mode === 'edit' ? 'Save Changes' : 'Create Tour'}
          </AdminButton>
        </div>
      </AdminToolbar>
    </form>
  {/if}
</div>
