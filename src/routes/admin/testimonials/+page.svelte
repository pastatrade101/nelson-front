<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { Edit, ExternalLink, Film, MapPin, MessageCircleHeart, Plus, Search, Star, Trash2, TriangleAlert, Users, X } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { cdnUrl } from '$lib/img';
  import { readAllPages } from '$lib/faqEntities';
  import { loadEntityOptions, type EntityKind } from '$lib/admin/entityOptions';
  import AdminButton from '$lib/components/admin/AdminButton.svelte';
  import AdminEmptyState from '$lib/components/admin/AdminEmptyState.svelte';
  import AdminFormInput from '$lib/components/admin/AdminFormInput.svelte';
  import AdminPageHeader from '$lib/components/admin/AdminPageHeader.svelte';
  import AdminSelect from '$lib/components/admin/AdminSelect.svelte';
  import AdminTextArea from '$lib/components/admin/AdminTextArea.svelte';
  import AdminToolbar from '$lib/components/admin/AdminToolbar.svelte';
  import MediaPicker from '$lib/components/admin/MediaPicker.svelte';
  import EntityMultiPicker from '$lib/components/admin/pickers/EntityMultiPicker.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';
  import StatusBadge from '$lib/components/admin/StatusBadge.svelte';
  import ToastStack from '$lib/components/admin/ToastStack.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import {
    clockToIsoDuration,
    dateInputValue,
    durationToSave,
    isoDurationToClock,
    monthInputValue,
    monthToSave,
    uploadDateToSave,
    youTubeId
  } from './video';

  type Kind = 'written' | 'video_testimonial' | 'video_film';
  type Platform = 'tripadvisor' | 'safaribookings' | 'google' | 'youtube';
  type LinkMode = 'review_of_guide' | 'trip_run_by_emnel';
  type Status = 'archived' | 'draft' | 'published';

  type Testimonial = {
    id: string;
    kind?: Kind | null;
    client_name?: string | null;
    client_country?: string | null;
    client_image_url?: string | null;
    message?: string | null;
    rating?: number | null;
    platform?: Platform | null;
    source_url?: string | null;
    trip_name?: string | null;
    travel_month?: string | null;
    video_url?: string | null;
    video_id?: string | null;
    video_upload_date?: string | null;
    video_duration?: string | null;
    video_title?: string | null;
    video_subtitle?: string | null;
    video_description?: string | null;
    video_transcript?: string | null;
    poster_url?: string | null;
    series?: string | null;
    series_order?: number | null;
    guide_ids?: string[] | null;
    guide_link_mode?: LinkMode | null;
    tour_ids?: string[] | null;
    tour_id?: string | null;
    destination_ids?: string[] | null;
    travel_style_ids?: string[] | null;
    show_on_about?: boolean | null;
    is_featured: boolean;
    sort_order: number;
    status: Status;
    created_at?: string;
  };

  type Option = { label: string; value: string };
  type MediaItem = { file_name: string; file_url: string; id: string; thumbnail_url?: string | null };
  type Toast = { id: string; message: string; type: 'error' | 'success' };

  const KIND_LABELS: Record<Kind, string> = {
    written: 'Written review',
    video_testimonial: 'Video testimonial',
    video_film: 'Film'
  };
  const kindOptions: Option[] = (Object.keys(KIND_LABELS) as Kind[]).map((value) => ({ label: KIND_LABELS[value], value }));

  const PLATFORM_LABELS: Record<Platform, string> = {
    tripadvisor: 'Tripadvisor',
    safaribookings: 'SafariBookings',
    google: 'Google',
    youtube: 'YouTube'
  };
  const platformOptions: Option[] = [
    { label: 'No source yet', value: '' },
    ...(Object.keys(PLATFORM_LABELS) as Platform[]).map((value) => ({ label: PLATFORM_LABELS[value], value }))
  ];

  const linkModeOptions: Option[] = [
    { label: 'Review of this guide', value: 'review_of_guide' },
    { label: 'Trip run by Emnel', value: 'trip_run_by_emnel' }
  ];

  const statusOptions: Option[] = [
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
    { label: 'Archived', value: 'archived' }
  ];

  const kindFilterOptions: Option[] = [
    { label: 'All kinds', value: 'all' },
    { label: 'Written reviews', value: 'written' },
    { label: 'Video testimonials', value: 'video_testimonial' },
    { label: 'Films', value: 'video_film' }
  ];

  const ratingFilterOptions: Option[] = [
    { label: 'All ratings', value: 'all' },
    { label: '5 stars', value: '5' },
    { label: '4 stars', value: '4' },
    { label: '3 stars', value: '3' },
    { label: '2 stars', value: '2' },
    { label: '1 star', value: '1' }
  ];

  const featuredFilterOptions: Option[] = [
    { label: 'All', value: 'all' },
    { label: 'Featured only', value: 'true' },
    { label: 'Not featured', value: 'false' }
  ];

  // No default rating: a review without one shows no stars on the site.
  const emptyForm = () => ({
    kind: 'written' as Kind,
    client_name: '',
    client_country: '',
    client_image_url: '',
    trip_name: '',
    travel_month: '',
    message: '',
    rating: null as number | null,
    platform: '' as Platform | '',
    source_url: '',
    video_url: '',
    video_upload_date: '',
    video_length: '',
    video_title: '',
    video_subtitle: '',
    video_description: '',
    video_transcript: '',
    poster_url: '',
    series: '',
    series_order: '',
    guide_ids: [] as string[],
    guide_link_mode: 'review_of_guide' as LinkMode,
    tour_ids: [] as string[],
    destination_ids: [] as string[],
    travel_style_ids: [] as string[],
    show_on_about: false,
    is_featured: false,
    sort_order: '0',
    status: 'draft' as Status
  });

  let rows: Testimonial[] = [];
  let tourFilterOptions: Option[] = [{ label: 'All tours', value: 'all' }];
  let mediaItems: MediaItem[] = [];
  // Names for the ids a testimonial links to (tours, destinations, styles, guides).
  let names: Record<EntityKind, Map<string, string>> = {
    tours: new Map(),
    destinations: new Map(),
    travel_styles: new Map(),
    guides: new Map()
  };

  let loading = true;
  let loadingMedia = false;
  let saving = false;
  let deleting = false;
  let error = '';

  let search = '';
  let kindFilter = 'all';
  let statusFilter = 'all';
  let ratingFilter = 'all';
  let featuredFilter = 'all';
  let tourFilter = 'all';

  let modalOpen = false;
  let confirmOpen = false;
  let editing: Testimonial | null = null;
  let toDelete: Testimonial | null = null;
  let form = emptyForm();
  let toasts: Toast[] = [];

  $: isVideo = form.kind !== 'written';
  $: isFilm = form.kind === 'video_film';
  $: parsedVideoId = youTubeId(form.video_url);
  $: parsedLength = clockToIsoDuration(form.video_length);
  // A written review linked to a guide, shown on About or featured must name
  // where the guest wrote it (the API refuses it otherwise).
  $: sourceRequired = form.kind === 'written' && (form.guide_ids.length > 0 || form.show_on_about || form.is_featured);
  $: sourceMissing = sourceRequired && (!form.platform || !form.source_url.trim());
  $: seriesNames = Array.from(new Set(rows.map((r) => r.series?.trim()).filter((s): s is string => Boolean(s)))).sort();

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    toasts = [{ id, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); }, 3500);
  };

  const dismissToast = (e: CustomEvent<string>) => { toasts = toasts.filter((t) => t.id !== e.detail); };

  const kindOf = (t: Testimonial): Kind => (t.kind === 'video_testimonial' || t.kind === 'video_film' ? t.kind : 'written');
  const displayName = (t: Testimonial) => t.client_name?.trim() || t.video_title?.trim() || 'Untitled';

  const initials = (name: string) =>
    name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';

  const tourIdsOf = (t: Testimonial) => (t.tour_ids?.length ? t.tour_ids : t.tour_id ? [t.tour_id] : []);

  const nameOf = (kind: EntityKind, id: string) => names[kind].get(id) ?? 'Unknown or deleted record';
  const namesOf = (kind: EntityKind, ids: string[] | null | undefined) => (ids ?? []).map((id) => nameOf(kind, id));

  const hasSource = (t: Testimonial) => Boolean(t.platform && t.source_url?.trim());

  const load = async () => {
    loading = true;
    error = '';
    try {
      // Every page: the API returns at most 100 rows per request.
      rows = (await readAllPages<Testimonial>((page) =>
        api.testimonials.list({
          search,
          kind: kindFilter,
          status: statusFilter,
          rating: ratingFilter === 'all' ? undefined : ratingFilter,
          is_featured: featuredFilter === 'all' ? undefined : featuredFilter,
          tour_id: tourFilter === 'all' ? undefined : tourFilter,
          limit: 100,
          page
        }) as never
      )) as Testimonial[];
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to load testimonials.';
    } finally {
      loading = false;
    }
  };

  const loadNames = async () => {
    const kinds: EntityKind[] = ['tours', 'destinations', 'travel_styles', 'guides'];
    const results = await Promise.allSettled(kinds.map((kind) => loadEntityOptions(kind)));
    const next = { ...names };
    results.forEach((result, i) => {
      if (result.status === 'fulfilled') next[kinds[i]] = new Map(result.value.map((o) => [o.id, o.label]));
    });
    names = next;
    if (results[0].status === 'fulfilled') {
      tourFilterOptions = [{ label: 'All tours', value: 'all' }, ...results[0].value.map((o) => ({ label: o.label, value: o.id }))];
    }
  };

  const loadMedia = async () => {
    if (mediaItems.length || loadingMedia) return;
    loadingMedia = true;
    try {
      const res = await api.media.list({ file_type: 'image', limit: 100 });
      mediaItems = (res.data.items as unknown as MediaItem[]).filter((m) => m.file_url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load media library.', 'error');
    } finally {
      loadingMedia = false;
    }
  };

  const openCreate = () => {
    editing = null;
    form = emptyForm();
    void loadMedia();
    modalOpen = true;
  };

  const openEdit = (t: Testimonial) => {
    editing = t;
    form = {
      kind: kindOf(t),
      client_name: t.client_name ?? '',
      client_country: t.client_country ?? '',
      client_image_url: t.client_image_url ?? '',
      trip_name: t.trip_name ?? '',
      travel_month: monthInputValue(t.travel_month),
      message: t.message ?? '',
      rating: typeof t.rating === 'number' ? t.rating : null,
      platform: t.platform ?? '',
      source_url: t.source_url ?? '',
      video_url: t.video_url ?? (t.video_id ? `https://www.youtube.com/watch?v=${t.video_id}` : ''),
      video_upload_date: dateInputValue(t.video_upload_date),
      video_length: isoDurationToClock(t.video_duration),
      video_title: t.video_title ?? '',
      video_subtitle: t.video_subtitle ?? '',
      video_description: t.video_description ?? '',
      video_transcript: t.video_transcript ?? '',
      poster_url: t.poster_url ?? '',
      series: t.series ?? '',
      series_order: t.series_order == null ? '' : String(t.series_order),
      guide_ids: [...(t.guide_ids ?? [])],
      guide_link_mode: t.guide_link_mode === 'trip_run_by_emnel' ? 'trip_run_by_emnel' : 'review_of_guide',
      tour_ids: [...tourIdsOf(t)],
      destination_ids: [...(t.destination_ids ?? [])],
      travel_style_ids: [...(t.travel_style_ids ?? [])],
      show_on_about: Boolean(t.show_on_about),
      is_featured: t.is_featured,
      sort_order: String(t.sort_order ?? 0),
      status: t.status
    };
    void loadMedia();
    modalOpen = true;
  };

  const closeModal = () => { modalOpen = false; editing = null; form = emptyForm(); };

  const text = (value: string) => value.trim() || null;
  // A number input hands back a number (or null when cleared), not a string.
  const asText = (value: unknown) => (value == null ? '' : String(value)).trim();

  const payload = () => {
    const video = form.kind !== 'written';
    const seriesOrder = asText(form.series_order) === '' ? null : Number(asText(form.series_order));
    return {
      kind: form.kind,
      client_name: text(form.client_name),
      client_country: text(form.client_country),
      client_image_url: text(form.client_image_url),
      trip_name: text(form.trip_name),
      travel_month: monthToSave(form.travel_month),
      message: text(form.message),
      rating: form.kind === 'video_film' ? null : form.rating,
      platform: form.platform || null,
      source_url: text(form.source_url),
      // A written review keeps no video; the API reads the id from the link.
      video_url: video ? text(form.video_url) : null,
      video_upload_date: video ? uploadDateToSave(form.video_upload_date, editing?.video_upload_date) : null,
      video_duration: video ? durationToSave(form.video_length, editing?.video_duration) : null,
      video_title: video ? text(form.video_title) : null,
      video_subtitle: video ? text(form.video_subtitle) : null,
      video_description: video ? text(form.video_description) : null,
      video_transcript: video ? text(form.video_transcript) : null,
      poster_url: video ? text(form.poster_url) : null,
      series: text(form.series),
      series_order: seriesOrder,
      guide_ids: form.guide_ids,
      guide_link_mode: form.guide_link_mode,
      // The first tour is the main tour; the API keeps tour_id equal to it.
      tour_ids: form.tour_ids,
      tour_id: form.tour_ids[0] ?? null,
      destination_ids: form.destination_ids,
      travel_style_ids: form.travel_style_ids,
      show_on_about: form.show_on_about,
      is_featured: form.is_featured,
      sort_order: Number(form.sort_order || 0),
      status: form.status
    };
  };

  const problems = (): string[] => {
    const out: string[] = [];
    if (form.kind === 'written') {
      if (!form.client_name.trim()) out.push('A written review needs the guest name as published.');
      if (!form.message.trim()) out.push('A written review needs the guest’s words.');
      if (sourceMissing) out.push('Add the platform and the link to the original review: a written review linked to a guide, shown on About or featured needs both.');
    } else {
      if (!parsedVideoId) out.push('Paste the YouTube link of the video.');
      if (form.video_length.trim() && !parsedLength) out.push('Write the length as minutes:seconds, for example 12:47.');
      if (form.status === 'published' && (!form.video_upload_date || !parsedLength)) {
        out.push('A published video needs its upload date and its length, as YouTube shows them.');
      }
    }
    if (form.source_url.trim() && !/^https:\/\//i.test(form.source_url.trim())) out.push('The source link must start with https://.');
    if (form.source_url.trim() && !form.platform) out.push('Choose the platform of the source link.');
    if (asText(form.series_order) && !/^\d+$/.test(asText(form.series_order))) out.push('Order in series must be a whole number.');
    return out;
  };

  const save = async () => {
    const found = problems();
    if (found.length) { showToast(found[0], 'error'); return; }
    saving = true;
    try {
      if (editing) {
        await api.testimonials.update(editing.id, payload());
        showToast('Testimonial updated successfully.');
      } else {
        await api.testimonials.create(payload());
        showToast('Testimonial created successfully.');
      }
      closeModal();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save testimonial.', 'error');
    } finally {
      saving = false;
    }
  };

  const toggleFeatured = async (t: Testimonial) => {
    if (!t.is_featured && kindOf(t) === 'written' && !hasSource(t)) {
      showToast('Add the platform and the link to the original review before featuring it.', 'error');
      return;
    }
    try {
      await api.testimonials.update(t.id, { is_featured: !t.is_featured });
      showToast(t.is_featured ? 'Removed from featured.' : 'Marked as featured.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update featured state.', 'error');
    }
  };

  const useVideoLinkAsSource = () => {
    form.source_url = form.video_url.trim();
    if (!form.platform) form.platform = 'youtube';
  };

  const openDelete = (t: Testimonial) => { toDelete = t; confirmOpen = true; };

  const confirmDelete = async () => {
    if (!toDelete) return;
    deleting = true;
    try {
      await api.testimonials.remove(toDelete.id);
      showToast('Testimonial deleted successfully.');
      confirmOpen = false;
      toDelete = null;
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete testimonial.', 'error');
    } finally {
      deleting = false;
    }
  };

  onMount(async () => {
    await Promise.all([load(), loadNames()]);
  });
</script>

<ToastStack {toasts} on:dismiss={dismissToast} />

<div class="mx-auto grid w-full max-w-[1500px] gap-6">
  <AdminPageHeader
    eyebrow="Content Management"
    title="Testimonials"
    description="Written reviews, video testimonials and films: who said it, where it was first published, which guides and pages it belongs to. Only written reviews count as reviews on the site."
    actionLabel="New Testimonial"
    actionIcon={Plus}
    on:action={openCreate}
  />

  <AdminToolbar className="grid gap-3 lg:grid-cols-[1fr_repeat(5,150px)_auto] lg:items-end">
    <label class="grid gap-2 text-sm font-medium text-ink">
      <span>Search</span>
      <span class="flex h-11 items-center gap-2 rounded-2xl border border-ink/10 bg-surface px-3 shadow-sm transition focus-within:border-forest/45 focus-within:ring-2 focus-within:ring-forest/10">
        <Search size={16} class="text-ink/45" />
        <input class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink/35" bind:value={search} placeholder="Name, country, message..." on:keydown={(e) => e.key === 'Enter' && load()} />
      </span>
    </label>
    <AdminSelect label="Kind" name="kind_filter" bind:value={kindFilter} options={kindFilterOptions} />
    <AdminSelect label="Status" name="status_filter" bind:value={statusFilter} options={[{ label: 'All statuses', value: 'all' }, ...statusOptions]} />
    <AdminSelect label="Rating" name="rating_filter" bind:value={ratingFilter} options={ratingFilterOptions} />
    <AdminSelect label="Featured" name="featured_filter" bind:value={featuredFilter} options={featuredFilterOptions} />
    <AdminSelect label="Tour" name="tour_filter" bind:value={tourFilter} options={tourFilterOptions} />
    <AdminButton variant="secondary" on:click={load}>Apply</AdminButton>
  </AdminToolbar>

  {#if loading}
    <LoadingState message="Loading testimonials..." />
  {:else if error}
    <ErrorState message={error} />
  {:else if rows.length === 0}
    <AdminEmptyState
      title="No testimonials yet"
      message="Add a guest's written review with a link to where they published it, or a video testimonial or film from YouTube."
      actionLabel="New Testimonial"
      icon={MessageCircleHeart}
      on:action={openCreate}
    />
  {:else}
    <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {#each rows as t (t.id)}
        {@const kind = kindOf(t)}
        {@const guides = namesOf('guides', t.guide_ids)}
        {@const tours = namesOf('tours', tourIdsOf(t))}
        {@const destinations = namesOf('destinations', t.destination_ids)}
        {@const styles = namesOf('travel_styles', t.travel_style_ids)}
        <article class="flex flex-col gap-4 rounded-none border border-ink/10 bg-surface p-5 shadow-[0_14px_44px_rgba(28,26,22,0.06)]" transition:fade={{ duration: 120 }}>
          <div class="flex items-start gap-3">
            {#if t.client_image_url}
              <img class="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-ink/10" src={cdnUrl(t.client_image_url)} alt={displayName(t)} />
            {:else if kind !== 'written'}
              <div class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-forest/10 text-forest ring-1 ring-forest/15"><Film size={18} /></div>
            {:else}
              <div class="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-forest/10 text-sm font-bold text-forest ring-1 ring-forest/15">
                {initials(displayName(t))}
              </div>
            {/if}
            <div class="min-w-0 flex-1">
              <p class="truncate font-bold text-ink">{displayName(t)}</p>
              <p class="truncate text-xs text-ink/55">
                {KIND_LABELS[kind]}{#if t.client_country} · {t.client_country}{/if}{#if t.trip_name} · {t.trip_name}{/if}
              </p>
            </div>
            {#if t.is_featured}
              <span class="flex shrink-0 items-center gap-1 rounded-full bg-emnel-gold px-2 py-0.5 text-[11px] font-bold text-heading">
                <Star size={10} fill="currentColor" />Featured
              </span>
            {/if}
          </div>

          {#if typeof t.rating === 'number'}
            <div class="flex items-center gap-0.5">
              {#each Array(5) as _, i}
                <Star size={15} class={i < (t.rating ?? 0) ? 'text-emnel-gold' : 'text-ink/15'} fill={i < (t.rating ?? 0) ? 'currentColor' : 'none'} />
              {/each}
              <span class="ml-1 text-xs font-semibold text-ink/45">{t.rating}/5</span>
            </div>
          {/if}

          {#if kind !== 'written' && (t.video_title || t.video_duration || t.series)}
            <p class="text-xs text-ink/60">
              {#if t.video_title}<span class="font-semibold text-ink/75">{t.video_title}</span>{/if}
              {#if t.video_duration} · {isoDurationToClock(t.video_duration)}{/if}
              {#if t.series} · {t.series}{#if t.series_order != null} #{t.series_order}{/if}{/if}
            </p>
          {/if}

          {#if t.message}
            <blockquote class="line-clamp-4 text-sm leading-6 text-ink/70">"{t.message}"</blockquote>
          {/if}

          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge status={t.status} />
            {#if t.platform}
              {#if t.source_url}
                <a class="inline-flex items-center gap-1 rounded-full bg-sand/70 px-2 py-0.5 text-[11px] font-semibold text-ink/65 hover:text-ink" href={t.source_url} target="_blank" rel="noopener noreferrer">
                  {PLATFORM_LABELS[t.platform] ?? t.platform}<ExternalLink size={10} />
                </a>
              {:else}
                <span class="rounded-full bg-sand/70 px-2 py-0.5 text-[11px] font-semibold text-ink/55">{PLATFORM_LABELS[t.platform] ?? t.platform}</span>
              {/if}
            {/if}
            <span class="rounded-full bg-sand/70 px-2 py-0.5 text-[11px] font-semibold text-ink/55">Sort {t.sort_order}</span>
            {#if t.show_on_about}
              <span class="rounded-full bg-forest/10 px-2 py-0.5 text-[11px] font-semibold text-forest">On About</span>
            {/if}
          </div>

          {#if kind === 'written' && !hasSource(t)}
            <p class="flex items-start gap-1.5 text-xs text-clay"><TriangleAlert size={13} class="mt-0.5 shrink-0" />No link to the original review yet.</p>
          {/if}

          {#if guides.length}
            <p class="flex items-start gap-1.5 text-xs text-ink/65">
              <Users size={13} class="mt-0.5 shrink-0" />
              <span>{guides.join(', ')} <span class="text-ink/45">({t.guide_link_mode === 'trip_run_by_emnel' ? 'trip run by Emnel' : 'review of the guide'})</span></span>
            </p>
          {/if}

          {#if tours.length || destinations.length || styles.length}
            <div class="grid gap-1 text-xs text-ink/65">
              {#if tours.length}<p class="flex items-start gap-1.5"><MapPin size={13} class="mt-0.5 shrink-0" /><span>Tours: {tours.join(', ')}</span></p>{/if}
              {#if destinations.length}<p class="pl-5">Destinations: {destinations.join(', ')}</p>{/if}
              {#if styles.length}<p class="pl-5">Travel styles: {styles.join(', ')}</p>{/if}
            </div>
          {/if}

          <div class="mt-auto flex flex-wrap gap-2 border-t border-ink/10 pt-3">
            <button class="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emnel-gold/15 px-3 text-xs font-semibold text-heading transition hover:bg-emnel-gold/30" type="button" on:click={() => toggleFeatured(t)}>
              <Star size={13} fill={t.is_featured ? 'currentColor' : 'none'} />
              {t.is_featured ? 'Unfeature' : 'Feature'}
            </button>
            <button class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" type="button" on:click={() => openEdit(t)}>
              <Edit size={13} />Edit
            </button>
            <button class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-surface px-3 text-xs font-semibold text-red-700 shadow-sm transition hover:bg-red-50" type="button" on:click={() => openDelete(t)}>
              <Trash2 size={13} />Delete
            </button>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</div>

{#if modalOpen}
  <div class="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm" transition:fade={{ duration: 140 }}>
    <form
      class="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-none border border-ink/10 bg-surface p-6 shadow-[0_24px_80px_rgba(28,26,22,0.18)]"
      transition:scale={{ duration: 160, start: 0.98 }}
      on:submit|preventDefault={save}
    >
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">{editing ? 'Edit testimonial' : 'New testimonial'}</p>
          <h2 class="mt-1 text-2xl font-bold text-ink">{editing ? 'Update testimonial' : 'Add a testimonial'}</h2>
        </div>
        <button class="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-ink/10 bg-surface text-ink shadow-sm transition hover:bg-sand" type="button" aria-label="Close" on:click={closeModal}>
          <X size={18} />
        </button>
      </div>

      <div class="mt-6 grid gap-6">
        <!-- Kind -->
        <div class="grid gap-2">
          <AdminSelect label="Kind" name="kind" bind:value={form.kind} options={kindOptions} />
          <p class="text-xs text-ink/55">Only written reviews count as reviews. Videos never add to review counts or star ratings.</p>
        </div>

        <!-- Guest and trip -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <h3 class="text-sm font-bold text-ink">Guest and trip</h3>
          <div class="grid gap-4 sm:grid-cols-2">
            <AdminFormInput label={form.kind === 'written' ? 'Guest name (as published)' : 'Guest name (as published, optional)'} name="client_name" bind:value={form.client_name} />
            <AdminFormInput label="Country (optional)" name="client_country" bind:value={form.client_country} />
            <AdminFormInput label="Trip name (optional)" name="trip_name" bind:value={form.trip_name} />
            <AdminFormInput label="Travel month (optional)" name="travel_month" type="month" bind:value={form.travel_month} />
          </div>
          <div class="rounded-none border border-ink/10 bg-sand/25 p-4">
            <MediaPicker label="Guest photo (optional)" media={mediaItems} uploadFolder="testimonials" aspect="aspect-square" bind:value={form.client_image_url} />
          </div>
        </section>

        <!-- Quote and rating -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <div class="grid gap-1.5">
            <AdminTextArea label={form.kind === 'written' ? 'Quote' : 'Quote (optional)'} name="message" bind:value={form.message} rows={5} />
            <p class="text-xs text-ink/55">Word for word from the review or film.</p>
          </div>

          {#if !isFilm}
            <div class="grid gap-2">
              <span class="text-[13px] font-semibold text-ink/65">Rating (optional)</span>
              <div class="flex flex-wrap items-center gap-1.5">
                {#each Array(5) as _, i}
                  <button type="button" class="transition hover:scale-110" aria-label={`Rate ${i + 1}`} on:click={() => (form.rating = i + 1)}>
                    <Star size={26} class={i < (form.rating ?? 0) ? 'text-emnel-gold' : 'text-ink/20'} fill={i < (form.rating ?? 0) ? 'currentColor' : 'none'} />
                  </button>
                {/each}
                <span class="ml-2 text-sm font-semibold text-ink/55">{form.rating ? `${form.rating} / 5` : 'No rating'}</span>
                {#if form.rating}
                  <button type="button" class="ml-2 text-xs font-semibold text-ink/55 underline hover:text-ink" on:click={() => (form.rating = null)}>Clear</button>
                {/if}
              </div>
              <p class="text-xs text-ink/55">Only the rating the guest gave on the original review. Without one, no stars are shown.</p>
            </div>
          {/if}
        </section>

        <!-- Source -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <h3 class="text-sm font-bold text-ink">Source</h3>
          <div class="grid gap-4 sm:grid-cols-[200px_1fr]">
            <AdminSelect label="Platform" name="platform" bind:value={form.platform} options={platformOptions} />
            <AdminFormInput label="Link to the original" name="source_url" type="url" bind:value={form.source_url} placeholder="https://" />
          </div>
          {#if form.kind === 'written'}
            <p class={`text-xs ${sourceMissing ? 'font-semibold text-red-700' : 'text-ink/55'}`}>
              Required for a written review that is linked to a guide, shown on About or featured.
            </p>
          {:else if parsedVideoId && form.source_url.trim() !== form.video_url.trim()}
            <button type="button" class="justify-self-start text-xs font-semibold text-forest underline" on:click={useVideoLinkAsSource}>Use the video link as the source</button>
          {/if}
        </section>

        <!-- Video -->
        {#if isVideo}
          <section class="grid gap-4 border-t border-ink/10 pt-5">
            <h3 class="text-sm font-bold text-ink">Video</h3>
            <div class="grid gap-1.5">
              <AdminFormInput label="YouTube link" name="video_url" type="url" bind:value={form.video_url} placeholder="https://www.youtube.com/watch?v=..." />
              {#if parsedVideoId}
                <p class="text-xs text-ink/60">Video id: <span class="font-mono">{parsedVideoId}</span></p>
              {:else if form.video_url.trim()}
                <p class="text-xs font-semibold text-red-700">This is not a YouTube link we can read. Paste the address of the video page.</p>
              {/if}
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid gap-1.5">
                <AdminFormInput label="Upload date" name="video_upload_date" type="date" bind:value={form.video_upload_date} />
                <p class="text-xs text-ink/55">As YouTube shows it under the video. Required to publish.</p>
              </div>
              <div class="grid gap-1.5">
                <AdminFormInput label="Length (m:ss)" name="video_length" bind:value={form.video_length} placeholder="12:47" />
                {#if parsedLength}
                  <p class="text-xs text-ink/60">Saved as <span class="font-mono">{parsedLength}</span>. Required to publish.</p>
                {:else if form.video_length.trim()}
                  <p class="text-xs font-semibold text-red-700">Write the length as minutes:seconds, for example 12:47.</p>
                {:else}
                  <p class="text-xs text-ink/55">Required to publish.</p>
                {/if}
              </div>
            </div>
            <p class="text-xs text-ink/55">Write the title, subtitle and description in Emnel's own words. Never copy them from YouTube.</p>
            <div class="grid gap-4 sm:grid-cols-2">
              <AdminFormInput label="Title" name="video_title" bind:value={form.video_title} />
              <AdminFormInput label="Subtitle (optional)" name="video_subtitle" bind:value={form.video_subtitle} />
            </div>
            <AdminTextArea label="Description" name="video_description" bind:value={form.video_description} rows={3} />
            <div class="grid gap-1.5">
              <AdminTextArea label="Transcript (optional)" name="video_transcript" bind:value={form.video_transcript} rows={4} />
              <p class="text-xs text-ink/55">Word for word from the film.</p>
            </div>
            <div class="rounded-none border border-ink/10 bg-sand/25 p-4">
              <MediaPicker label="Poster image (optional)" media={mediaItems} uploadFolder="testimonials" aspect="aspect-video" bind:value={form.poster_url} />
            </div>
          </section>
        {/if}

        <!-- Series -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <h3 class="text-sm font-bold text-ink">Series</h3>
          <div class="grid gap-4 sm:grid-cols-[1fr_160px]">
            <label class="grid min-w-0 gap-1.5">
              <span class="text-[13px] font-semibold text-ink/65">Series (optional)</span>
              <input
                class="h-11 w-full min-w-0 rounded-md border border-ink/15 bg-black/[0.02] px-3.5 text-sm text-ink outline-none transition placeholder:text-ink/35 hover:border-ink/25 focus:border-forest focus:bg-surface focus:ring-2 focus:ring-forest/20"
                name="series"
                list="testimonial-series"
                bind:value={form.series}
              />
              <datalist id="testimonial-series">
                {#each seriesNames as name}<option value={name}></option>{/each}
              </datalist>
            </label>
            <AdminFormInput label="Order in series" name="series_order" type="number" min={0} bind:value={form.series_order} />
          </div>
        </section>

        <!-- Guides -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <h3 class="text-sm font-bold text-ink">Guides</h3>
          <EntityMultiPicker label="Guides" kind="guides" bind:value={form.guide_ids} />
          {#if form.guide_ids.length}
            <div class="grid gap-1.5">
              <AdminSelect label="Link" name="guide_link_mode" bind:value={form.guide_link_mode} options={linkModeOptions} />
              <p class="text-xs text-ink/55">
                A “Trip run by Emnel” film never shows as praise of the guide: it appears on the guide's profile only in its series, is not linked to the guide in search data and is left out of review counts.
              </p>
            </div>
          {/if}
        </section>

        <!-- Placements -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <h3 class="text-sm font-bold text-ink">Where it shows</h3>
          <EntityMultiPicker label="Tours" kind="tours" bind:value={form.tour_ids} hint="The first tour is the main tour." />
          <EntityMultiPicker label="Destinations" kind="destinations" bind:value={form.destination_ids} />
          <EntityMultiPicker label="Travel styles" kind="travel_styles" bind:value={form.travel_style_ids} />
          <label class="flex cursor-pointer items-center gap-3 rounded-2xl border border-ink/10 bg-surface px-4 py-3 transition hover:bg-sand/30">
            <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={form.show_on_about} />
            <span class="text-sm font-semibold text-ink">Show on About</span>
          </label>
        </section>

        <!-- Publishing -->
        <section class="grid gap-4 border-t border-ink/10 pt-5">
          <div class="grid gap-4 sm:grid-cols-2">
            <AdminSelect label="Status" name="status" bind:value={form.status} options={statusOptions} />
            <AdminFormInput label="Sort order" name="sort_order" type="number" bind:value={form.sort_order} />
          </div>
          <label class="flex cursor-pointer items-center gap-3 rounded-2xl border border-ink/10 bg-surface px-4 py-3 transition hover:bg-sand/30">
            <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={form.is_featured} />
            <span class="text-sm font-semibold text-ink">Featured testimonial</span>
          </label>
        </section>
      </div>

      <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <AdminButton variant="secondary" type="button" on:click={closeModal}>Cancel</AdminButton>
        <AdminButton type="submit" disabled={saving}>
          {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Testimonial'}
        </AdminButton>
      </div>
    </form>
  </div>
{/if}

<ConfirmModal
  open={confirmOpen}
  title="Delete testimonial"
  message={`Delete "${toDelete ? displayName(toDelete) : 'this testimonial'}"? This action soft-deletes the record.`}
  on:cancel={() => { confirmOpen = false; toDelete = null; }}
  on:confirm={confirmDelete}
/>

{#if deleting}
  <div class="fixed bottom-4 right-4 z-[70] rounded-2xl bg-black px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_40px_rgba(28,26,22,0.18)]">
    Deleting testimonial...
  </div>
{/if}
