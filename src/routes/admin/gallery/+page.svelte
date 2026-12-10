<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import {
    CalendarDays,
    Edit,
    FileText,
    Film,
    Image as ImageIcon,
    Images,
    LayoutGrid,
    List,
    MapPin,
    Map as MapIcon,
    Plus,
    Quote,
    Search,
    Star,
    Trash2,
    TriangleAlert,
    Users,
    X
  } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { cdnUrl } from '$lib/img';
  import { readAllPages } from '$lib/faqEntities';
  import { loadEntityOptions } from '$lib/admin/entityOptions';
  import EntityMultiPicker from '$lib/components/admin/pickers/EntityMultiPicker.svelte';
  import AdminButton from '$lib/components/admin/AdminButton.svelte';
  import AdminEmptyState from '$lib/components/admin/AdminEmptyState.svelte';
  import AdminFormInput from '$lib/components/admin/AdminFormInput.svelte';
  import AdminPageHeader from '$lib/components/admin/AdminPageHeader.svelte';
  import AdminSelect from '$lib/components/admin/AdminSelect.svelte';
  import MediaPicker from '$lib/components/admin/MediaPicker.svelte';
  import AdminTextArea from '$lib/components/admin/AdminTextArea.svelte';
  import AdminToolbar from '$lib/components/admin/AdminToolbar.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';
  import StatusBadge from '$lib/components/admin/StatusBadge.svelte';
  import ToastStack from '$lib/components/admin/ToastStack.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import { GALLERY_CATEGORY_OPTIONS, galleryCategoryLabel } from '$lib/galleryCategories';

  type Relation = { id: string; name?: string; slug: string; title?: string } | null;

  type GalleryItem = {
    alt_text?: string | null;
    caption?: string | null;
    category?: string | null;
    guest_quote?: string | null;
    created_at?: string;
    destination_id?: string | null;
    destinations?: Relation;
    id: string;
    image_url: string;
    media_type: 'document' | 'image' | 'video';
    sort_order: number;
    status: 'archived' | 'draft' | 'published';
    title?: string | null;
    travel_month?: string | null;
    tour_id?: string | null;
    tours?: Relation;
    guide_ids?: string[] | null;
    guide_tag?: GuideTag | null;
    guest_consent?: boolean | null;
    consent_recorded_on?: string | null;
  };

  type GuideTag = 'in_the_field' | 'with_guests';

  type MediaItem = { file_name: string; file_url: string; id: string; thumbnail_url?: string | null };
  type Option = { label: string; value: string };
  type Toast = { id: string; message: string; type: 'error' | 'success' };
  type ViewMode = 'grid' | 'list';

  const statusOptions: Option[] = [
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
    { label: 'Archived', value: 'archived' }
  ];

  const GUIDE_TAG_LABELS: Record<GuideTag, string> = { with_guests: 'With guests', in_the_field: 'In the field' };
  const guideTagOptions: Option[] = [
    { label: 'No tag', value: '' },
    { label: GUIDE_TAG_LABELS.with_guests, value: 'with_guests' },
    { label: GUIDE_TAG_LABELS.in_the_field, value: 'in_the_field' }
  ];

  const mediaTypeOptions: Option[] = [
    { label: 'Image', value: 'image' },
    { label: 'Video', value: 'video' },
    { label: 'Document', value: 'document' }
  ];

  const emptyForm = () => ({
    alt_text: '',
    caption: '',
    guest_quote: '',
    destination_id: '',
    image_url: '',
    category: '',
    media_type: 'image' as GalleryItem['media_type'],
    sort_order: '0',
    status: 'draft' as GalleryItem['status'],
    title: '',
    travel_month: '',
    tour_id: '',
    guide_ids: [] as string[],
    guide_tag: '' as GuideTag | '',
    guest_consent: false,
    consent_recorded_on: ''
  });

  let rows: GalleryItem[] = [];
  let mediaItems: MediaItem[] = [];
  let destinationOptions: Option[] = [{ label: 'No destination', value: '' }];
  let tourOptions: Option[] = [{ label: 'No tour', value: '' }];
  let destinationFilterOptions: Option[] = [{ label: 'All destinations', value: 'all' }];
  let tourFilterOptions: Option[] = [{ label: 'All tours', value: 'all' }];

  let loading = true;
  let loadingMedia = false;
  let saving = false;
  let deleting = false;
  let error = '';

  let search = '';
  let statusFilter = 'all';
  let mediaTypeFilter = 'all';
  let categoryFilter = 'all';
  let destinationFilter = 'all';
  let tourFilter = 'all';
  let viewMode: ViewMode = 'grid';

  let modalOpen = false;
  let confirmOpen = false;
  let editing: GalleryItem | null = null;
  let toDelete: GalleryItem | null = null;
  let form = emptyForm();
  let toasts: Toast[] = [];
  let heroBusy = '';
  let guideNames = new Map<string, string>();

  // backend orders by sort_order; apply stable secondary sort by created_at
  $: sorted = [...rows].sort((a, b) => {
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    return String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''));
  });
  // The public gallery hero = the lowest-sort_order published image. "Make hero"
  // gives an image the lowest sort_order so it leads the gallery page.
  $: heroId = (sorted.find((i) => i.status === 'published') ?? sorted[0])?.id ?? '';

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    toasts = [{ id, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); }, 3500);
  };

  const dismissToast = (e: CustomEvent<string>) => { toasts = toasts.filter((t) => t.id !== e.detail); };

  const relationLabel = (rel: Relation | undefined, key: 'name' | 'title') => {
    if (rel && typeof rel === 'object') return String(rel[key] ?? '');
    return '';
  };

  const guidesOf = (item: GalleryItem) => (item.guide_ids ?? []).map((id) => guideNames.get(id) ?? 'Unknown or deleted guide');
  // A "with guests" photo is published only once the guests' consent is recorded.
  const lacksGuestConsent = (item: { guide_tag?: string | null; guest_consent?: boolean | null; consent_recorded_on?: string | null }) =>
    item.guide_tag === 'with_guests' && !(item.guest_consent && item.consent_recorded_on);

  const load = async () => {
    loading = true;
    error = '';
    try {
      // Every page: the API returns at most 100 rows per request.
      rows = await readAllPages<GalleryItem>((page) =>
        api.gallery.list({
          search,
          status: statusFilter,
          media_type: mediaTypeFilter === 'all' ? undefined : mediaTypeFilter,
          category: categoryFilter === 'all' ? undefined : categoryFilter,
          destination_id: destinationFilter === 'all' ? undefined : destinationFilter,
          tour_id: tourFilter === 'all' ? undefined : tourFilter,
          limit: 100,
          page
        }) as never
      );
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to load gallery items.';
    } finally {
      loading = false;
    }
  };

  const loadRelations = async () => {
    try {
      const [dest, tour] = await Promise.all([
        api.destinations.list({ limit: 200, status: 'all' }),
        api.tours.list({ limit: 200, status: 'all' })
      ]);
      const destinations = dest.data.items.map((d) => ({ label: String(d.name ?? d.slug ?? 'Untitled'), value: String(d.id) }));
      const tours = tour.data.items.map((t) => ({ label: String(t.title ?? t.slug ?? 'Untitled'), value: String(t.id) }));
      destinationOptions = [{ label: 'No destination', value: '' }, ...destinations];
      tourOptions = [{ label: 'No tour', value: '' }, ...tours];
      destinationFilterOptions = [{ label: 'All destinations', value: 'all' }, ...destinations];
      tourFilterOptions = [{ label: 'All tours', value: 'all' }, ...tours];
    } catch {
      // non-critical
    }
    try {
      guideNames = new Map((await loadEntityOptions('guides')).map((o) => [o.id, o.label]));
    } catch {
      // non-critical: the cards then show no guide names
    }
  };

  const loadMedia = async () => {
    if (mediaItems.length || loadingMedia) return;
    loadingMedia = true;
    try {
      const res = await api.media.list({ file_type: 'image', limit: 200 });
      mediaItems = (res.data.items as unknown as MediaItem[]).filter((m) => m.file_url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load media library.', 'error');
    } finally {
      loadingMedia = false;
    }
  };

  const openCreate = async () => {
    editing = null;
    form = emptyForm();
    modalOpen = true;
    await loadMedia();
  };

  const openEdit = async (item: GalleryItem) => {
    editing = item;
    form = {
      alt_text: item.alt_text ?? '',
      caption: item.caption ?? '',
      guest_quote: item.guest_quote ?? '',
      destination_id: item.destination_id ?? '',
      image_url: item.image_url,
      category: item.category ?? '',
      media_type: item.media_type,
      sort_order: String(item.sort_order ?? 0),
      status: item.status,
      title: item.title ?? '',
      travel_month: item.travel_month ?? '',
      tour_id: item.tour_id ?? '',
      guide_ids: [...(item.guide_ids ?? [])],
      guide_tag: item.guide_tag ?? '',
      guest_consent: Boolean(item.guest_consent),
      consent_recorded_on: item.consent_recorded_on ? String(item.consent_recorded_on).slice(0, 10) : ''
    };
    modalOpen = true;
    await loadMedia();
  };

  const closeModal = () => { modalOpen = false; editing = null; form = emptyForm(); };

  const payload = () => ({
    alt_text: form.alt_text.trim() || null,
    caption: form.caption.trim() || null,
    guest_quote: form.guest_quote.trim() || null,
    destination_id: form.destination_id || null,
    image_url: form.image_url.trim(),
    category: form.category || null,
    media_type: form.media_type,
    sort_order: Number(form.sort_order || 0),
    status: form.status,
    title: form.title.trim() || null,
    travel_month: form.travel_month.trim() || null,
    tour_id: form.tour_id || null,
    guide_ids: form.guide_ids,
    guide_tag: form.guide_tag || null,
    guest_consent: form.guest_consent,
    consent_recorded_on: form.consent_recorded_on || null
  });

  const save = async () => {
    if (!form.image_url.trim()) { showToast('Image URL is required. Select from Media Library or paste a URL.', 'error'); return; }
    if (form.travel_month.trim() && !/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}$/i.test(form.travel_month.trim())) {
      showToast('Travel month must use the format Month YYYY, for example August 2026.', 'error');
      return;
    }
    if (form.guest_quote.trim().length > 180) { showToast('Guest quote must be 180 characters or fewer.', 'error'); return; }
    if (form.status === 'published' && lacksGuestConsent(form)) {
      showToast('A photo with guests can be published only with the guests’ consent and the date it was recorded.', 'error');
      return;
    }
    saving = true;
    try {
      if (editing) {
        await api.gallery.update(editing.id, payload());
        showToast('Gallery item updated successfully.');
      } else {
        await api.gallery.create(payload());
        showToast('Gallery item created successfully.');
      }
      closeModal();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save gallery item.', 'error');
    } finally {
      saving = false;
    }
  };

  const openDelete = (item: GalleryItem) => { toDelete = item; confirmOpen = true; };

  const confirmDelete = async () => {
    if (!toDelete) return;
    deleting = true;
    try {
      await api.gallery.remove(toDelete.id);
      showToast('Gallery item deleted successfully.');
      confirmOpen = false;
      toDelete = null;
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete gallery item.', 'error');
    } finally {
      deleting = false;
    }
  };

  // Promote an image to the gallery hero: it takes sort_order 0 (the lowest the
  // API accepts) and leads the public /gallery page. Every other image keeps
  // its place behind it, in the same order: rows are moved up only where they
  // would otherwise tie with or pass the one before, leaving gaps so the next
  // change rarely has to move many rows. Reads every image (not only those the
  // filters show), so the order holds across the whole gallery.
  const STEP = 10;
  const orderAfterHero = (all: GalleryItem[], heroItemId: string): Array<{ id: string; sort_order: number }> => {
    const others = all
      .filter((r) => r.id !== heroItemId)
      .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) || String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
    const groups: Array<{ old: number; rows: GalleryItem[] }> = [];
    for (const row of others) {
      const old = Math.max(0, Number(row.sort_order) || 0);
      const last = groups[groups.length - 1];
      if (last && last.old === old) last.rows.push(row);
      else groups.push({ old, rows: [row] });
    }
    const updates: Array<{ id: string; sort_order: number }> = [];
    let lastNew = 0;
    groups.forEach((group, k) => {
      let next = group.old;
      if (group.old <= lastNew) {
        const following = groups[k + 1]?.old;
        next = following !== undefined && following - lastNew >= 2 ? lastNew + Math.floor((following - lastNew) / 2) : lastNew + STEP;
      }
      lastNew = next;
      for (const row of group.rows) if ((Number(row.sort_order) || 0) !== next) updates.push({ id: row.id, sort_order: next });
    });
    return updates;
  };

  const makeHero = async (item: GalleryItem) => {
    if (item.id === heroId || heroBusy) return;
    heroBusy = item.id;
    try {
      const all = await readAllPages<GalleryItem>((page) => api.gallery.list({ status: 'all', limit: 100, page }) as never);
      const updates = orderAfterHero(all, item.id);
      // A few at a time, then the hero last, so an interrupted run never leaves two rows at 0.
      for (let i = 0; i < updates.length; i += 4) {
        await Promise.all(updates.slice(i, i + 4).map((u) => api.gallery.update(u.id, { sort_order: u.sort_order })));
      }
      if ((Number(item.sort_order) || 0) !== 0) await api.gallery.update(item.id, { sort_order: 0 });
      showToast('Set as gallery hero — it now leads the gallery page.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to set the hero image.', 'error');
      await load();
    } finally {
      heroBusy = '';
    }
  };

  const mediaTypeMeta = (type: GalleryItem['media_type']) => {
    if (type === 'video') return { icon: Film, classes: 'bg-purple-50 text-purple-600 ring-purple-200/60' };
    if (type === 'document') return { icon: FileText, classes: 'bg-slate-100 text-slate-600 ring-slate-200/70' };
    return { icon: ImageIcon, classes: 'bg-sky-50 text-sky-600 ring-sky-200/60' };
  };

  onMount(async () => {
    await Promise.all([load(), loadRelations()]);
  });
</script>

<ToastStack {toasts} on:dismiss={dismissToast} />

<div class="mx-auto grid w-full max-w-[1500px] gap-6">
  <AdminPageHeader
    eyebrow="Content Management"
    title="Gallery"
    description="Curate published images and videos for the gallery page, homepage proof, destinations, and tours — separate from the Media Library."
    actionLabel="New Gallery Item"
    actionIcon={Plus}
    on:action={openCreate}
  />

  <AdminToolbar className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end lg:grid-cols-3 xl:grid-cols-[minmax(200px,1.6fr)_repeat(4,minmax(0,1fr))_auto]">
    <label class="grid gap-2 text-sm font-medium text-ink">
      <span>Search</span>
      <span class="flex h-11 items-center gap-2 rounded-2xl border border-ink/10 bg-surface px-3 shadow-sm transition focus-within:border-forest/45 focus-within:ring-2 focus-within:ring-forest/10">
        <Search size={16} class="text-ink/45" />
        <input class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink/35" bind:value={search} placeholder="Title, caption, alt text..." on:keydown={(e) => e.key === 'Enter' && load()} />
      </span>
    </label>
    <AdminSelect label="Status" name="status_filter" bind:value={statusFilter} options={[{ label: 'All statuses', value: 'all' }, ...statusOptions]} />
    <AdminSelect label="Type" name="media_type_filter" bind:value={mediaTypeFilter} options={[{ label: 'All types', value: 'all' }, ...mediaTypeOptions]} />
    <AdminSelect
      label="Category"
      name="category_filter"
      bind:value={categoryFilter}
      options={[{ label: 'All categories', value: 'all' }, ...GALLERY_CATEGORY_OPTIONS.filter((o) => o.value)]}
    />
    <AdminSelect label="Destination" name="destination_filter" bind:value={destinationFilter} options={destinationFilterOptions} />
    <AdminSelect label="Tour" name="tour_filter" bind:value={tourFilter} options={tourFilterOptions} />
    <AdminButton variant="secondary" on:click={load}>Apply</AdminButton>
  </AdminToolbar>

  {#if !loading && !error && rows.length > 0}
    <div class="flex items-center justify-between">
      <p class="text-sm text-ink/55">{sorted.length} item{sorted.length === 1 ? '' : 's'}</p>
      <div class="flex gap-1 rounded-xl border border-ink/10 bg-surface p-1 shadow-sm">
        <button class={`grid h-9 w-9 place-items-center rounded-lg transition ${viewMode === 'grid' ? 'bg-forest text-white' : 'text-ink/50 hover:bg-sand/60'}`} type="button" aria-label="Grid view" on:click={() => (viewMode = 'grid')}>
          <LayoutGrid size={16} />
        </button>
        <button class={`grid h-9 w-9 place-items-center rounded-lg transition ${viewMode === 'list' ? 'bg-forest text-white' : 'text-ink/50 hover:bg-sand/60'}`} type="button" aria-label="List view" on:click={() => (viewMode = 'list')}>
          <List size={16} />
        </button>
      </div>
    </div>
  {/if}

  {#if loading}
    <LoadingState message="Loading gallery..." />
  {:else if error}
    <ErrorState message={error} />
  {:else if rows.length === 0}
    <AdminEmptyState
      title="No gallery items yet"
      message="Publish your first gallery image. Pick from the Media Library or paste a URL, then link it to a destination or tour."
      actionLabel="New Gallery Item"
      icon={Images}
      on:action={openCreate}
    />
  {:else if viewMode === 'grid'}
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {#each sorted as item (item.id)}
        {@const meta = mediaTypeMeta(item.media_type)}
        <article class="group overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_12px_36px_rgba(28,26,22,0.06)]" transition:fade={{ duration: 120 }}>
          <div class="relative aspect-[4/3] overflow-hidden bg-sand/40">
            {#if item.media_type === 'video'}
              <!-- svelte-ignore a11y-media-has-caption -->
              <video class="h-full w-full object-cover" src={cdnUrl(item.image_url)} muted playsinline preload="metadata"></video>
            {:else}
              <img class="h-full w-full object-cover transition duration-300 group-hover:scale-105" src={cdnUrl(item.image_url)} alt={item.alt_text || item.title || 'Gallery image'} loading="lazy" />
            {/if}
            <span class={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${meta.classes}`}>
              <svelte:component this={meta.icon} size={10} />{item.media_type}
            </span>
            <span class="absolute right-2.5 top-2.5"><StatusBadge status={item.status} /></span>
            {#if item.id === heroId}
              <span class="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-emnel-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-deep-green shadow"><Star size={10} fill="currentColor" strokeWidth={0} />Hero</span>
            {/if}
          </div>
          <div class="grid gap-2 p-4">
            <p class="truncate font-semibold text-ink">{item.title || 'Untitled'}</p>
            {#if item.caption}<p class="line-clamp-1 text-xs text-ink/55">{item.caption}</p>{/if}
            {#if item.guest_quote}<p class="line-clamp-2 inline-flex items-start gap-1.5 text-xs italic leading-5 text-ink/65"><Quote class="mt-0.5 shrink-0 text-emnel-gold" size={12} />{item.guest_quote}</p>{/if}
            <div class="flex flex-wrap gap-1.5">
              <span class="rounded-full bg-sand/70 px-2 py-0.5 text-[11px] font-semibold text-ink/55">Sort {item.sort_order}</span>
              {#if galleryCategoryLabel(item.category)}
                <span class="inline-flex items-center gap-1 rounded-full bg-deep-green/10 px-2 py-0.5 text-[11px] font-semibold text-deep-green">{galleryCategoryLabel(item.category)}</span>
              {/if}
              {#if item.travel_month}
                <span class="inline-flex items-center gap-1 rounded-full bg-clay/10 px-2 py-0.5 text-[11px] font-semibold text-clay"><CalendarDays size={10} />{item.travel_month}</span>
              {/if}
              {#if relationLabel(item.destinations, 'name')}
                <span class="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2 py-0.5 text-[11px] font-semibold text-forest"><MapPin size={10} />{relationLabel(item.destinations, 'name')}</span>
              {/if}
              {#if relationLabel(item.tours, 'title')}
                <span class="inline-flex items-center gap-1 rounded-full bg-emnel-gold/20 px-2 py-0.5 text-[11px] font-semibold text-heading"><MapIcon size={10} />{relationLabel(item.tours, 'title')}</span>
              {/if}
              {#if item.guide_tag && GUIDE_TAG_LABELS[item.guide_tag]}
                <span class="inline-flex items-center gap-1 rounded-full bg-sand/70 px-2 py-0.5 text-[11px] font-semibold text-ink/65">{GUIDE_TAG_LABELS[item.guide_tag]}</span>
              {/if}
            </div>
            {#if guidesOf(item).length}
              <p class="flex items-start gap-1.5 text-xs text-ink/60"><Users size={12} class="mt-0.5 shrink-0" />{guidesOf(item).join(', ')}</p>
            {/if}
            {#if lacksGuestConsent(item)}
              <p class="flex items-start gap-1.5 text-xs font-semibold text-red-700"><TriangleAlert size={12} class="mt-0.5 shrink-0" />No guest consent recorded</p>
            {/if}
            <div class="mt-1 flex gap-2">
              <button
                class={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border shadow-sm transition disabled:cursor-default ${item.id === heroId ? 'border-emnel-gold/50 bg-emnel-gold/20 text-heading' : 'border-ink/10 bg-surface text-ink hover:border-emnel-gold/35 hover:bg-sand/70'}`}
                type="button"
                title={item.id === heroId ? 'Current gallery hero' : 'Make gallery hero'}
                aria-label={item.id === heroId ? 'Current gallery hero' : 'Make gallery hero'}
                disabled={item.id === heroId || heroBusy === item.id}
                on:click={() => makeHero(item)}
              >
                <Star size={13} fill={item.id === heroId ? 'currentColor' : 'none'} strokeWidth={item.id === heroId ? 0 : 2} />
              </button>
              <button class="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" type="button" on:click={() => openEdit(item)}>
                <Edit size={13} />Edit
              </button>
              <button class="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-surface px-3 text-xs font-semibold text-red-700 shadow-sm transition hover:bg-red-50" type="button" on:click={() => openDelete(item)}>
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        </article>
      {/each}
    </div>
  {:else}
    <div class="overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[900px] text-sm">
          <thead class="bg-sand/70 text-xs uppercase tracking-[0.08em] text-ink/60">
            <tr>
              <th class="px-4 py-3 text-left font-semibold">Preview</th>
              <th class="px-4 py-3 text-left font-semibold">Title</th>
              <th class="px-4 py-3 text-left font-semibold">Type</th>
              <th class="px-4 py-3 text-left font-semibold">Linked to</th>
              <th class="px-4 py-3 text-left font-semibold">Status</th>
              <th class="px-4 py-3 text-left font-semibold">Sort</th>
              <th class="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-ink/10">
            {#each sorted as item (item.id)}
              <tr class="transition hover:bg-sand/25">
                <td class="px-4 py-3">
                  {#if item.media_type === 'video'}
                    <!-- svelte-ignore a11y-media-has-caption -->
                    <video class="h-12 w-16 rounded-lg object-cover ring-1 ring-ink/10" src={cdnUrl(item.image_url)} muted playsinline preload="metadata"></video>
                  {:else}
                    <img class="h-12 w-16 rounded-lg object-cover ring-1 ring-ink/10" src={cdnUrl(item.image_url)} alt={item.alt_text || item.title || 'Gallery image'} loading="lazy" />
                  {/if}
                </td>
                <td class="px-4 py-3">
                  <div class="font-semibold text-ink">{item.title || 'Untitled'}</div>
                  {#if item.caption}<p class="line-clamp-1 max-w-xs text-xs text-ink/50">{item.caption}</p>{/if}
                  {#if item.travel_month}<p class="mt-0.5 text-xs font-semibold text-clay">{item.travel_month}</p>{/if}
                  {#if galleryCategoryLabel(item.category)}<p class="mt-0.5 text-xs font-semibold text-deep-green">{galleryCategoryLabel(item.category)}</p>{/if}
                  {#if item.guest_quote}<p class="line-clamp-1 max-w-xs text-xs italic text-ink/50">“{item.guest_quote}”</p>{/if}
                </td>
                <td class="px-4 py-3 capitalize text-ink/65">{item.media_type}</td>
                <td class="px-4 py-3 text-ink/65">
                  {#if relationLabel(item.destinations, 'name')}<div class="text-xs">{relationLabel(item.destinations, 'name')}</div>{/if}
                  {#if relationLabel(item.tours, 'title')}<div class="text-xs text-ink/50">{relationLabel(item.tours, 'title')}</div>{/if}
                  {#if guidesOf(item).length}<div class="text-xs text-ink/50">Guides: {guidesOf(item).join(', ')}</div>{/if}
                  {#if item.guide_tag && GUIDE_TAG_LABELS[item.guide_tag]}<div class="text-xs text-ink/50">{GUIDE_TAG_LABELS[item.guide_tag]}</div>{/if}
                  {#if lacksGuestConsent(item)}<div class="text-xs font-semibold text-red-700">No guest consent recorded</div>{/if}
                  {#if !relationLabel(item.destinations, 'name') && !relationLabel(item.tours, 'title') && !guidesOf(item).length}<span class="text-ink/35">—</span>{/if}
                </td>
                <td class="px-4 py-3"><StatusBadge status={item.status} /></td>
                <td class="px-4 py-3 text-ink/65">
                  {item.sort_order}
                  {#if item.id === heroId}<span class="ml-1.5 inline-flex items-center gap-1 rounded-full bg-emnel-gold px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase tracking-wide text-deep-green"><Star size={9} fill="currentColor" strokeWidth={0} />Hero</span>{/if}
                </td>
                <td class="px-4 py-3">
                  <div class="flex justify-end gap-2">
                    <button
                      class={`inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition disabled:cursor-default ${item.id === heroId ? 'border-emnel-gold/50 bg-emnel-gold/20 text-heading' : 'border-ink/10 bg-surface text-ink hover:border-emnel-gold/35 hover:bg-sand/70'}`}
                      type="button"
                      title={item.id === heroId ? 'Current gallery hero' : 'Make gallery hero'}
                      aria-label={item.id === heroId ? 'Current gallery hero' : 'Make gallery hero'}
                      disabled={item.id === heroId || heroBusy === item.id}
                      on:click={() => makeHero(item)}
                    >
                      <Star size={14} fill={item.id === heroId ? 'currentColor' : 'none'} strokeWidth={item.id === heroId ? 0 : 2} />
                    </button>
                    <button class="inline-flex h-9 items-center gap-2 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" type="button" on:click={() => openEdit(item)}>
                      <Edit size={14} />Edit
                    </button>
                    <button class="inline-flex h-9 items-center gap-2 rounded-xl border border-red-200 bg-surface px-3 text-xs font-semibold text-red-700 shadow-sm transition hover:bg-red-50" type="button" on:click={() => openDelete(item)}>
                      <Trash2 size={14} />Delete
                    </button>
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
    <form
      class="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-none border border-ink/10 bg-surface p-6 shadow-[0_24px_80px_rgba(28,26,22,0.18)]"
      transition:scale={{ duration: 160, start: 0.98 }}
      on:submit|preventDefault={save}
    >
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">{editing ? 'Edit gallery item' : 'New gallery item'}</p>
          <h2 class="mt-1 text-2xl font-bold text-ink">{editing ? 'Update image' : 'Publish image'}</h2>
        </div>
        <button class="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-ink/10 bg-surface text-ink shadow-sm transition hover:bg-sand" type="button" aria-label="Close" on:click={closeModal}>
          <X size={18} />
        </button>
      </div>

      <div class="mt-6 grid gap-4 lg:grid-cols-[300px_1fr]">
        <!-- image picker + preview -->
        <div class="grid content-start gap-3 rounded-none border border-ink/10 bg-sand/25 p-4">
          <MediaPicker
            label={form.media_type === 'video' ? 'Video' : 'Image'}
            media={form.media_type === 'video' ? [] : mediaItems}
            uploadFolder="gallery"
            aspect="aspect-[4/3]"
            kind={form.media_type === 'video' ? 'video' : 'image'}
            bind:value={form.image_url}
          />
        </div>

        <!-- fields -->
        <div class="grid content-start gap-4">
          <AdminFormInput label="Title" name="title" bind:value={form.title} placeholder="e.g. Sunrise over the Serengeti" />
          <AdminFormInput label="Alt text" name="alt_text" bind:value={form.alt_text} placeholder="Describe the image for accessibility & SEO" />
          <AdminTextArea label="Caption" name="caption" bind:value={form.caption} rows={2} placeholder="Optional caption shown beneath the image" />
          <div class="grid gap-4 sm:grid-cols-2">
            <AdminFormInput
              label="Travel month (optional)"
              name="travel_month"
              bind:value={form.travel_month}
              placeholder="August 2026"
              maxLength={30}
            />
            <AdminTextArea
              label="Short guest quote (optional)"
              name="guest_quote"
              bind:value={form.guest_quote}
              rows={2}
              placeholder="One or two authentic lines from the guest"
              maxLength={180}
              counter={180}
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <AdminSelect
              label="Category"
              name="category"
              bind:value={form.category}
              options={GALLERY_CATEGORY_OPTIONS}
            />
            <AdminSelect label="Media type" name="media_type" bind:value={form.media_type} options={mediaTypeOptions} />
            <AdminSelect label="Status" name="status" bind:value={form.status} options={statusOptions} />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <AdminSelect label="Linked destination (optional)" name="destination_id" bind:value={form.destination_id} options={destinationOptions} />
            <AdminSelect label="Linked tour (optional)" name="tour_id" bind:value={form.tour_id} options={tourOptions} />
          </div>

          <div class="grid gap-4 rounded-none border border-ink/10 bg-sand/25 p-4">
            <EntityMultiPicker label="Guides (optional)" kind="guides" bind:value={form.guide_ids} />
            <AdminSelect label="Guide photo tag" name="guide_tag" bind:value={form.guide_tag} options={guideTagOptions} />
            {#if form.guide_tag === 'with_guests'}
              <div class="grid gap-3 sm:grid-cols-2 sm:items-end">
                <label class="flex h-11 cursor-pointer items-center gap-3 rounded-2xl border border-ink/10 bg-surface px-4 transition hover:bg-sand/30">
                  <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={form.guest_consent} />
                  <span class="text-sm font-semibold text-ink">Guests' consent recorded</span>
                </label>
                <AdminFormInput label="Consent recorded on" name="consent_recorded_on" type="date" bind:value={form.consent_recorded_on} />
              </div>
              <p class={`text-xs ${form.status === 'published' && lacksGuestConsent(form) ? 'font-semibold text-red-700' : 'text-ink/55'}`}>
                Required before a photo with guests can be published.
              </p>
            {/if}
          </div>

          <AdminFormInput label="Sort order" name="sort_order" type="number" bind:value={form.sort_order} />
        </div>
      </div>

      <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <AdminButton variant="secondary" type="button" on:click={closeModal}>Cancel</AdminButton>
        <AdminButton type="submit" disabled={saving}>
          {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Gallery Item'}
        </AdminButton>
      </div>
    </form>
  </div>
{/if}

<ConfirmModal
  open={confirmOpen}
  title="Delete gallery item"
  message={`Delete "${toDelete?.title || 'this gallery item'}"? This action soft-deletes the record.`}
  on:cancel={() => { confirmOpen = false; toDelete = null; }}
  on:confirm={confirmDelete}
/>

{#if deleting}
  <div class="fixed bottom-4 right-4 z-[70] rounded-2xl bg-black px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_40px_rgba(28,26,22,0.18)]">
    Deleting gallery item...
  </div>
{/if}
