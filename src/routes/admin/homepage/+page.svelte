<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import {
    ArrowDown,
    ArrowUp,
    Edit,
    Image as ImageIcon,
    LayoutTemplate,
    Plus,
    Save,
    Trash2,
    X
  } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { cdnUrl, imgUrl } from '$lib/img';
  import AdminButton from '$lib/components/admin/AdminButton.svelte';
  import AdminEmptyState from '$lib/components/admin/AdminEmptyState.svelte';
  import AdminFormInput from '$lib/components/admin/AdminFormInput.svelte';
  import AdminPageHeader from '$lib/components/admin/AdminPageHeader.svelte';
  import AdminSelect from '$lib/components/admin/AdminSelect.svelte';
  import MediaPicker from '$lib/components/admin/MediaPicker.svelte';
  import RichTextEditor from '$lib/components/admin/RichTextEditor.svelte';
  import { plainTextToHtml, richTextToStore } from '$lib/richtext';
  import { HOME_SECTIONS, OTHER_SECTION_LABELS, homeSectionDef, type HomeExtra, type HomeField } from '$lib/homeSections';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';
  import ToastStack from '$lib/components/admin/ToastStack.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';

  type Section = {
    button_text?: string | null;
    button_url?: string | null;
    content?: string | null;
    extra_data?: Record<string, unknown> | unknown[] | null;
    id: string;
    image_url?: string | null;
    is_active: boolean;
    section_key: string;
    sort_order: number;
    subtitle?: string | null;
    title?: string | null;
  };

  type MediaItem = { file_name: string; file_url: string; id: string; thumbnail_url?: string | null };
  type Option = { label: string; value: string };
  type Toast = { id: string; message: string; type: 'error' | 'success' };

  // The sections the homepage renders, and the fields each one uses, come from
  // $lib/homeSections — the same list the public homepage reads — so a section
  // or field offered here is one the page shows. About-page sections (about_*)
  // share this table but are edited under Admin › About Page.
  const SECTION_LABELS: Record<string, string> = {
    ...Object.fromEntries(HOME_SECTIONS.map((def) => [def.key, def.label])),
    ...OTHER_SECTION_LABELS
  };
  const ALLOWED_KEYS = Object.keys(SECTION_LABELS);

  // The section being edited, as the homepage sees it: which standard fields it
  // shows (the rest are hidden here) and which heading extras it reads.
  $: formDef = homeSectionDef(form.section_key.trim());
  const uses = (def: ReturnType<typeof homeSectionDef>, field: HomeField) => !def || def.fields.includes(field);
  // Parks intro, how it works and founder story edit their extras in their own blocks.
  const OWN_EXTRAS_BLOCK = ['safari_parks_intro', 'how_it_works', 'founder_story'];
  $: genericExtras = (formDef && !OWN_EXTRAS_BLOCK.includes(formDef.key) ? formDef.extras : []) as HomeExtra[];
  const emptyHeadingExtras = (): Record<HomeExtra, string> => ({ eyebrow: '', accent_title: '', quote: '', points: '' });
  let headingExtras = emptyHeadingExtras();
  const EXTRA_LABELS: Record<HomeExtra, { label: string; placeholder: string }> = {
    eyebrow: { label: 'Eyebrow (small label above the heading)', placeholder: 'e.g. Explore Real Itineraries' },
    accent_title: { label: 'Accent (italic end of the heading)', placeholder: 'Leave empty for none' },
    quote: { label: 'Quote', placeholder: 'Optional pull quote' },
    points: { label: 'Promises (one per line)', placeholder: 'One local team from first conversation to final transfer' }
  };

  const emptyForm = () => ({
    button_text: '',
    button_url: '',
    content: '',
    image_url: '',
    is_active: true,
    section_key: '',
    sort_order: '0',
    subtitle: '',
    title: ''
  });

  let rows: Section[] = [];
  let mediaItems: MediaItem[] = [];

  let loading = true;
  let loadingMedia = false;
  let saving = false;
  let deleting = false;
  let reordering = false;
  let error = '';

  let modalOpen = false;
  let confirmOpen = false;
  let editing: Section | null = null;
  let toDelete: Section | null = null;
  let form = emptyForm();
  let extraDataText = '{}';
  let toasts: Toast[] = [];

  // ── background & overlay (stored inside extra_data) ───────────────────────
  const positionOptions = [
    { label: 'Center', value: 'center' },
    { label: 'Top', value: 'center top' },
    { label: 'Bottom', value: 'center bottom' },
    { label: 'Left', value: 'left center' },
    { label: 'Right', value: 'right center' },
    { label: 'Top left', value: 'left top' },
    { label: 'Top right', value: 'right top' },
    { label: 'Bottom left', value: 'left bottom' },
    { label: 'Bottom right', value: 'right bottom' }
  ];
  const BG_KEYS = ['background_video', 'overlay_color', 'overlay_opacity', 'overlay_gradient', 'media_position'];
  const emptyBg = () => ({ video: '', overlay_color: '#1C1A16', overlay_opacity: '60', overlay_gradient: true, media_position: 'center' });
  let bg = emptyBg();

  const hexToRgba = (hex: string, alpha: number) => {
    const match = /^#?([0-9a-fA-F]{6})$/.exec(hex);
    if (!match) return `rgba(28,26,22,${alpha})`;
    const n = parseInt(match[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  };

  $: bgHasMedia = Boolean(form.image_url.trim() || bg.video.trim());
  $: overlayAlpha = Math.max(0, Math.min(100, Number(bg.overlay_opacity) || 0)) / 100;
  $: overlayStyle = bg.overlay_gradient
    ? `background:linear-gradient(135deg, ${hexToRgba(bg.overlay_color, overlayAlpha)}, ${hexToRgba(bg.overlay_color, overlayAlpha * 0.55)})`
    : `background:${hexToRgba(bg.overlay_color, overlayAlpha)}`;

  const extraToBg = (ed: Record<string, unknown>) => ({
    video: typeof ed.background_video === 'string' ? ed.background_video : '',
    overlay_color: typeof ed.overlay_color === 'string' ? ed.overlay_color : '#1C1A16',
    overlay_opacity: ed.overlay_opacity != null ? String(Math.round(Number(ed.overlay_opacity) * 100)) : '60',
    overlay_gradient: ed.overlay_gradient !== false,
    media_position: typeof ed.media_position === 'string' ? ed.media_position : 'center'
  });

  const bgToExtra = (): Record<string, unknown> => ({
    ...(bg.video.trim() ? { background_video: bg.video.trim() } : {}),
    overlay_color: bg.overlay_color || '#1C1A16',
    overlay_opacity: overlayAlpha,
    overlay_gradient: bg.overlay_gradient,
    media_position: bg.media_position || 'center'
  });

  // ── repeaters stored inside extra_data (partner logos + login slides) ──────
  type LogoRow = { image_url: string; name: string; url: string };
  type SlideRow = { image_url: string; title: string; subtitle: string };
  let logos: LogoRow[] = [];
  let slides: SlideRow[] = [];

  // Shared media-library picker — targets either a logo row or a slide row.
  let mediaPicker: { list: 'logos' | 'slides'; index: number } | null = null;

  // "Choose your journey" card images: one per travel style, saved on this
  // section (extra_data.card_images, keyed by style slug). An empty one uses the
  // style's own image from Admin › Travel Styles.
  type JourneyStyle = { slug: string; name: string; image_url?: string | null; hero_image_url?: string | null };
  let cardImages: Record<string, string> = {};
  let journeyStyles: JourneyStyle[] = [];
  let loadingStyles = false;
  const extraToCardImages = (ed: Record<string, unknown>): Record<string, string> => {
    const raw = ed.card_images;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([, v]) => typeof v === 'string' && v.trim()) as [string, string][]);
  };
  const loadJourneyStyles = async () => {
    if (journeyStyles.length || loadingStyles) return;
    loadingStyles = true;
    try {
      const res = await api.travelStyles.list({ status: 'published', limit: 100 });
      journeyStyles = (res.data.items as unknown as Array<JourneyStyle & { sort_order?: number | null }>)
        .filter((style) => style.slug && style.name)
        .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || a.name.localeCompare(b.name));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load travel styles.', 'error');
    } finally {
      loadingStyles = false;
    }
  };
  $: if (modalOpen && form.section_key.trim() === 'travel_styles') void loadJourneyStyles();

  const MANAGED_KEYS = [...BG_KEYS, 'logos', 'slides', 'ranges', 'parks', 'steps', 'eyebrow', 'accent_title', 'quote', 'points', 'card_images', 'closing', 'image_caption', 'secondary_cta_text', 'secondary_cta_url'];

  const openMediaPicker = async (list: 'logos' | 'slides', index: number) => {
    mediaPicker = { list, index };
    await loadMedia();
  };
  const pickMedia = (url: string) => {
    if (mediaPicker?.list === 'logos' && logos[mediaPicker.index]) {
      logos[mediaPicker.index].image_url = url;
      logos = logos;
    } else if (mediaPicker?.list === 'slides' && slides[mediaPicker.index]) {
      slides[mediaPicker.index].image_url = url;
      slides = slides;
    }
    mediaPicker = null;
  };

  const addLogo = () => {
    logos = [...logos, { name: '', image_url: '', url: '' }];
  };
  const removeLogo = (index: number) => {
    logos = logos.filter((_, i) => i !== index);
  };
  const extraToLogos = (ed: Record<string, unknown>): LogoRow[] =>
    Array.isArray(ed.logos)
      ? (ed.logos as Array<Record<string, unknown>>).map((l) => ({
          name: String(l?.name ?? ''),
          image_url: String(l?.image_url ?? ''),
          url: String(l?.url ?? '')
        }))
      : [];
  const logosToExtra = () =>
    logos
      .filter((l) => l.image_url.trim())
      .map((l) => ({
        name: l.name.trim() || undefined,
        image_url: l.image_url.trim(),
        ...(l.url.trim() ? { url: l.url.trim() } : {})
      }));

  const addSlide = () => {
    slides = [...slides, { image_url: '', title: '', subtitle: '' }];
  };
  const removeSlide = (index: number) => {
    slides = slides.filter((_, i) => i !== index);
  };
  const extraToSlides = (ed: Record<string, unknown>): SlideRow[] =>
    Array.isArray(ed.slides)
      ? (ed.slides as Array<Record<string, unknown>>).map((s) => ({
          image_url: String(s?.image_url ?? ''),
          title: String(s?.title ?? ''),
          subtitle: String(s?.subtitle ?? '')
        }))
      : [];
  const slidesToExtra = () =>
    slides
      .filter((s) => s.image_url.trim())
      .map((s) => ({
        image_url: s.image_url.trim(),
        ...(s.title.trim() ? { title: s.title.trim() } : {}),
        ...(s.subtitle.trim() ? { subtitle: s.subtitle.trim() } : {})
      }));

  // ── cost ranges repeater (stored in extra_data.ranges) ────────────────────
  type CostRow = { label: string; from: string; note: string };
  let costRanges: CostRow[] = [];
  const addCostRange = () => {
    costRanges = [...costRanges, { label: '', from: '', note: '' }];
  };
  const removeCostRange = (index: number) => {
    costRanges = costRanges.filter((_, i) => i !== index);
  };
  const extraToCostRanges = (ed: Record<string, unknown>): CostRow[] =>
    Array.isArray(ed.ranges)
      ? (ed.ranges as Array<Record<string, unknown>>).map((r) => ({
          label: String(r?.label ?? ''),
          from: String(r?.from ?? ''),
          note: String(r?.note ?? '')
        }))
      : [];
  const costRangesToExtra = () =>
    costRanges
      .filter((r) => r.label.trim() && r.from.trim())
      .map((r) => ({
        label: r.label.trim(),
        from: r.from.trim(),
        ...(r.note.trim() ? { note: r.note.trim() } : {})
      }));

  // ── safari destinations section (extra_data: eyebrow/accent_title/quote/closing + parks[]) ──
  type ParkRow = { title: string; description: string; href: string };
  let parksIntro = { eyebrow: '', accent_title: '', quote: '', closing: '' };
  let parkRows: ParkRow[] = [];
  const addPark = () => { parkRows = [...parkRows, { title: '', description: '', href: '' }]; };
  const removePark = (index: number) => { parkRows = parkRows.filter((_, i) => i !== index); };
  const emptyParksIntro = () => ({ eyebrow: '', accent_title: '', quote: '', closing: '' });
  const extraToParksIntro = (ed: Record<string, unknown>) => ({
    eyebrow: typeof ed.eyebrow === 'string' ? ed.eyebrow : '',
    accent_title: typeof ed.accent_title === 'string' ? ed.accent_title : '',
    quote: typeof ed.quote === 'string' ? ed.quote : '',
    closing: typeof ed.closing === 'string' ? ed.closing : ''
  });
  const extraToParkRows = (ed: Record<string, unknown>): ParkRow[] =>
    Array.isArray(ed.parks)
      ? (ed.parks as Array<Record<string, unknown>>).map((p) => ({
          title: String(p?.title ?? ''),
          description: String(p?.description ?? ''),
          href: String(p?.href ?? '')
        }))
      : [];
  const parksIntroToExtra = () => ({
    ...(parksIntro.eyebrow.trim() ? { eyebrow: parksIntro.eyebrow.trim() } : {}),
    ...(parksIntro.accent_title.trim() ? { accent_title: parksIntro.accent_title.trim() } : {}),
    ...(parksIntro.quote.trim() ? { quote: parksIntro.quote.trim() } : {}),
    ...(parksIntro.closing.trim() ? { closing: parksIntro.closing.trim() } : {})
  });
  const parkRowsToExtra = () =>
    parkRows
      .filter((p) => p.title.trim() && p.description.trim())
      .map((p) => ({ title: p.title.trim(), description: p.description.trim(), ...(p.href.trim() ? { href: p.href.trim() } : {}) }));

  // ── "how it works" section (extra_data: eyebrow/accent_title/quote + steps[]) ──
  type StepRow = { title: string; description: string };
  let processIntro = { eyebrow: '', accent_title: '', quote: '' };
  let stepRows: StepRow[] = [];
  const addStep = () => { stepRows = [...stepRows, { title: '', description: '' }]; };
  const removeStep = (index: number) => { stepRows = stepRows.filter((_, i) => i !== index); };
  const emptyProcessIntro = () => ({ eyebrow: '', accent_title: '', quote: '' });
  const extraToProcessIntro = (ed: Record<string, unknown>) => ({
    eyebrow: typeof ed.eyebrow === 'string' ? ed.eyebrow : '',
    accent_title: typeof ed.accent_title === 'string' ? ed.accent_title : '',
    quote: typeof ed.quote === 'string' ? ed.quote : ''
  });
  const extraToStepRows = (ed: Record<string, unknown>): StepRow[] =>
    Array.isArray(ed.steps)
      ? (ed.steps as Array<Record<string, unknown>>).map((s) => ({ title: String(s?.title ?? ''), description: String(s?.description ?? '') }))
      : [];
  const processIntroToExtra = () => ({
    ...(processIntro.eyebrow.trim() ? { eyebrow: processIntro.eyebrow.trim() } : {}),
    ...(processIntro.accent_title.trim() ? { accent_title: processIntro.accent_title.trim() } : {}),
    ...(processIntro.quote.trim() ? { quote: processIntro.quote.trim() } : {})
  });
  const stepRowsToExtra = () =>
    stepRows.filter((s) => s.title.trim() && s.description.trim()).map((s) => ({ title: s.title.trim(), description: s.description.trim() }));

  // ── founder story section (extra_data: eyebrow/accent_title/quote/caption/secondary CTA) ──
  let founderIntro = { eyebrow: '', accent_title: '', quote: '', image_caption: '', secondary_cta_text: '', secondary_cta_url: '' };
  const emptyFounderIntro = () => ({ eyebrow: '', accent_title: '', quote: '', image_caption: '', secondary_cta_text: '', secondary_cta_url: '' });
  const extraToFounderIntro = (ed: Record<string, unknown>) => ({
    eyebrow: typeof ed.eyebrow === 'string' ? ed.eyebrow : '',
    accent_title: typeof ed.accent_title === 'string' ? ed.accent_title : '',
    quote: typeof ed.quote === 'string' ? ed.quote : '',
    image_caption: typeof ed.image_caption === 'string' ? ed.image_caption : '',
    secondary_cta_text: typeof ed.secondary_cta_text === 'string' ? ed.secondary_cta_text : '',
    secondary_cta_url: typeof ed.secondary_cta_url === 'string' ? ed.secondary_cta_url : ''
  });
  const founderIntroToExtra = () => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(founderIntro)) if (v.trim()) out[k] = v.trim();
    return out;
  };

  // Rows in this table that are edited elsewhere: the shared trust line
  // (Admin › About page) and the Our Guides page copy (its own group below).
  const isGuidesPageKey = (key: string) => key.startsWith('guides_');
  const isEditedElsewhere = (key: string) => key === 'site_trust' || isGuidesPageKey(key);

  // Homepage sections (and the login slider) only — not the About page's rows.
  const isHere = (key: string) => !isEditedElsewhere(key) && (Boolean(homeSectionDef(key)) || key in OTHER_SECTION_LABELS);
  $: sorted = rows.filter((r) => isHere(r.section_key)).sort((a, b) => a.sort_order - b.sort_order || a.section_key.localeCompare(b.section_key));
  // Renderable section keys not already used — the choices offered when adding a section.
  // A section exists once, under its current key or a renamed one.
  $: availableKeys = ALLOWED_KEYS.filter((k) => !isEditedElsewhere(k) && !rows.some((r) => r.section_key === k || homeSectionDef(r.section_key)?.key === k));

  // ── Our Guides page (homepage_sections rows guides_*) ─────────────────────
  // Edited as one group, like the About page's about_* rows. Only rows that
  // already exist are listed and saved: this page never creates one.
  const GUIDES_LABELS: Record<string, string> = {
    guides_hero: 'Hero',
    guides_family: 'The family',
    guides_field: 'Guides in the field',
    guides_choose: 'How we choose your guide',
    guides_reviews: 'Guest reviews',
    guides_notes: 'Field notes',
    guides_faq: 'Questions',
    guides_cta: 'Closing call to action',
    guides_profile: 'Guide profiles: call to action'
  };
  const GUIDE_GROUPS: Array<{ key: string; label: string }> = [
    { key: 'tanzania_safari_guides', label: 'Tanzania safari guides' },
    { key: 'kenya_safari_guides', label: 'Kenya safari guides' },
    { key: 'mountain_guides', label: 'Mountain guides' }
  ];
  const GUIDE_FILTERS: Array<{ key: string; label: string }> = [
    { key: 'all', label: 'All guides' },
    { key: 'german', label: 'German speaking' },
    { key: 'photography', label: 'Photography' },
    { key: 'kenya', label: 'Kenya' },
    { key: 'kilimanjaro', label: 'Kilimanjaro' }
  ];
  const CHOOSE_STEPS = 3;

  type GuidesStep = { title: string; text: string; hidden: boolean; rest: Record<string, unknown> };
  type GuidesRow = {
    id: string;
    section_key: string;
    title: string;
    subtitle: string;
    content: string;
    button_text: string;
    button_url: string;
    image_url: string;
    image_alt: string;
    is_active: boolean;
    groups: Record<string, { title: string; subtitle: string }>;
    filters: Record<string, string>;
    steps: GuidesStep[];
    extra: Record<string, unknown>;
  };

  let guidesRows: GuidesRow[] = [];
  let guidesSnapshot: Record<string, string> = {};
  let savingGuides = false;

  const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

  const toGuidesRow = (section: Section): GuidesRow => {
    const extra = isRecord(section.extra_data) ? section.extra_data : {};
    const groups = isRecord(extra.groups) ? extra.groups : {};
    const filters = isRecord(extra.filters) ? extra.filters : {};
    const steps = (Array.isArray(extra.steps) ? extra.steps : []).filter(isRecord).map((step) => {
      const { title, text, hidden, ...rest } = step;
      return { title: textOf(title), text: textOf(text), hidden: hidden === true, rest };
    });
    if (section.section_key === 'guides_choose') {
      while (steps.length < CHOOSE_STEPS) steps.push({ title: '', text: '', hidden: false, rest: {} });
    }
    return {
      id: section.id,
      section_key: section.section_key,
      title: section.title ?? '',
      subtitle: section.subtitle ?? '',
      content: section.content ?? '',
      button_text: section.button_text ?? '',
      button_url: section.button_url ?? '',
      image_url: section.image_url ?? '',
      image_alt: textOf(extra.image_alt),
      is_active: section.is_active !== false,
      groups: Object.fromEntries(
        GUIDE_GROUPS.map(({ key }) => {
          const group = isRecord(groups[key]) ? groups[key] : {};
          return [key, { title: textOf(group.title), subtitle: textOf(group.subtitle) }];
        })
      ),
      filters: Object.fromEntries(GUIDE_FILTERS.map(({ key }) => [key, textOf(filters[key])])),
      steps,
      extra
    };
  };

  // What the editor can change, to tell an edited row from an untouched one.
  const guidesEditable = (row: GuidesRow) => JSON.stringify({ ...row, extra: undefined });

  const buildGuidesRows = () => {
    guidesRows = rows
      .filter((r) => isGuidesPageKey(r.section_key))
      .sort((a, b) => a.sort_order - b.sort_order || a.section_key.localeCompare(b.section_key))
      .map(toGuidesRow);
    guidesSnapshot = Object.fromEntries(guidesRows.map((row) => [row.id, guidesEditable(row)]));
  };

  $: guidesDirty = guidesRows.filter((row) => guidesEditable(row) !== guidesSnapshot[row.id]);

  const guidesExtra = (row: GuidesRow): Record<string, unknown> => {
    const extra: Record<string, unknown> = { ...row.extra };
    if (row.section_key === 'guides_hero') extra.image_alt = row.image_alt.trim();
    if (row.section_key === 'guides_field') {
      const groups = isRecord(extra.groups) ? extra.groups : {};
      extra.groups = {
        ...groups,
        ...Object.fromEntries(
          GUIDE_GROUPS.map(({ key }) => [
            key,
            { ...(isRecord(groups[key]) ? groups[key] : {}), title: row.groups[key].title.trim(), subtitle: row.groups[key].subtitle.trim() }
          ])
        )
      };
      const filters = isRecord(extra.filters) ? extra.filters : {};
      extra.filters = { ...filters, ...Object.fromEntries(GUIDE_FILTERS.map(({ key }) => [key, row.filters[key].trim()])) };
    }
    if (row.section_key === 'guides_choose') {
      extra.steps = row.steps
        .filter((step) => step.title.trim() || step.text.trim())
        .map((step) => ({ ...step.rest, title: step.title.trim(), text: step.text.trim(), hidden: step.hidden }));
    }
    return extra;
  };

  const saveGuides = async () => {
    const changed = guidesDirty;
    if (!changed.length || savingGuides) return;
    savingGuides = true;
    try {
      for (const row of changed) {
        await api.homepage.updateSection(row.id, {
          title: row.title.trim() || null,
          subtitle: row.subtitle.trim() || null,
          content: row.content.trim() || null,
          button_text: row.button_text.trim() || null,
          button_url: row.button_url.trim() || null,
          image_url: row.image_url.trim() || null,
          is_active: row.is_active,
          extra_data: guidesExtra(row)
        });
      }
      showToast(`Saved ${changed.length} Our Guides section${changed.length === 1 ? '' : 's'}.`);
      await load();
      buildGuidesRows();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save the Our Guides page.', 'error');
    } finally {
      savingGuides = false;
    }
  };

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    toasts = [{ id, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); }, 3500);
  };

  const dismissToast = (e: CustomEvent<string>) => { toasts = toasts.filter((t) => t.id !== e.detail); };

  const prettyKey = (key: string) => key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const load = async () => {
    loading = true;
    error = '';
    try {
      const res = await api.homepage.get({ all: true });
      rows = res.data as unknown as Section[];
      // Keep unsaved Our Guides edits when another section is saved.
      if (!guidesRows.length || !guidesRows.some((row) => guidesEditable(row) !== guidesSnapshot[row.id])) buildGuidesRows();
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to load homepage sections.';
    } finally {
      loading = false;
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

  const nextOrder = () => (sorted.length ? Math.max(...sorted.map((s) => s.sort_order)) + 1 : 0);

  const openCreate = () => {
    editing = null;
    form = { ...emptyForm(), sort_order: String(nextOrder()) };
    extraDataText = '{}';
    bg = emptyBg();
    logos = [];
    slides = [];
    costRanges = [];
    cardImages = {};
    headingExtras = emptyHeadingExtras();
    void loadMedia();
    modalOpen = true;
  };

  const openEdit = (section: Section) => {
    editing = section;
    form = {
      button_text: section.button_text ?? '',
      button_url: section.button_url ?? '',
      // Upgrade legacy plain-text bodies to paragraph HTML so their breaks
      // survive the first open in the rich-text editor.
      content: plainTextToHtml(section.content),
      image_url: section.image_url ?? '',
      is_active: section.is_active,
      section_key: section.section_key,
      sort_order: String(section.sort_order ?? 0),
      subtitle: section.subtitle ?? '',
      title: section.title ?? ''
    };
    const ed = (section.extra_data ?? {}) as Record<string, unknown>;
    bg = extraToBg(ed);
    logos = extraToLogos(ed);
    slides = extraToSlides(ed);
    costRanges = extraToCostRanges(ed);
    cardImages = extraToCardImages(ed);
    parksIntro = extraToParksIntro(ed);
    parkRows = extraToParkRows(ed);
    processIntro = extraToProcessIntro(ed);
    stepRows = extraToStepRows(ed);
    founderIntro = extraToFounderIntro(ed);
    headingExtras = {
      eyebrow: typeof ed.eyebrow === 'string' ? ed.eyebrow : '',
      accent_title: typeof ed.accent_title === 'string' ? ed.accent_title : '',
      quote: typeof ed.quote === 'string' ? ed.quote : '',
      points: Array.isArray(ed.points) ? ed.points.filter((p) => typeof p === 'string').join('\n') : ''
    };
    const rest = Object.fromEntries(Object.entries(ed).filter(([key]) => !MANAGED_KEYS.includes(key)));
    extraDataText = Object.keys(rest).length ? JSON.stringify(rest, null, 2) : '{}';
    void loadMedia();
    modalOpen = true;
  };

  const closeModal = () => { modalOpen = false; editing = null; form = emptyForm(); extraDataText = '{}'; bg = emptyBg(); logos = []; slides = []; costRanges = []; cardImages = {}; parksIntro = emptyParksIntro(); parkRows = []; processIntro = emptyProcessIntro(); stepRows = []; founderIntro = emptyFounderIntro(); headingExtras = emptyHeadingExtras(); mediaPicker = null; };

  const save = async () => {
    const key = form.section_key.trim();
    if (!/^[a-z0-9_]{2,}$/.test(key)) {
      showToast('Please choose a section type.', 'error');
      return;
    }
    // Backstop: only renderable keys, and no duplicates (creation only — editing
    // never changes an existing section's key, incl. legacy ones).
    if (!editing) {
      if (!ALLOWED_KEYS.includes(key)) {
        showToast('Please choose a section type from the list.', 'error');
        return;
      }
      if (rows.some((r) => r.section_key === key)) {
        showToast('That section already exists — edit the existing one instead.', 'error');
        return;
      }
    }

    let extra: Record<string, unknown> = {};
    try {
      extra = extraDataText.trim() ? JSON.parse(extraDataText) : {};
    } catch {
      showToast('Extra data must be valid JSON.', 'error');
      return;
    }

    // Merge the friendly background/overlay controls back into extra_data when
    // this section actually has a background image or video.
    if (form.image_url.trim() || bg.video.trim()) {
      extra = { ...extra, ...bgToExtra() };
    }

    // Merge partner logos when this is a logo-strip section.
    if (form.section_key.trim() === 'partners' || logos.some((l) => l.image_url.trim())) {
      extra = { ...extra, logos: logosToExtra() };
    }

    // Merge login slides when this is the login slider section.
    if (form.section_key.trim() === 'login_slider' || slides.some((s) => s.image_url.trim())) {
      extra = { ...extra, slides: slidesToExtra() };
    }

    // Merge cost ranges for the typical-cost band.
    if (form.section_key.trim() === 'cost_ranges' || costRanges.some((r) => r.label.trim())) {
      extra = { ...extra, ranges: costRangesToExtra() };
    }

    // Merge the safari destinations section (eyebrow/accent/quote/closing + parks list).
    if (form.section_key.trim() === 'safari_parks_intro') {
      extra = { ...extra, ...parksIntroToExtra(), parks: parkRowsToExtra() };
    }

    // Merge the "how it works" section (eyebrow/accent/quote + numbered steps).
    if (form.section_key.trim() === 'how_it_works') {
      extra = { ...extra, ...processIntroToExtra(), steps: stepRowsToExtra() };
    }

    // Merge the founder story section (eyebrow/accent/quote/caption + secondary CTA).
    if (form.section_key.trim() === 'founder_story') {
      extra = { ...extra, ...founderIntroToExtra() };
    }

    // "Choose your journey" card images; a cleared one falls back to the style's image.
    if (form.section_key.trim() === 'travel_styles') {
      const chosen = Object.fromEntries(Object.entries(cardImages).map(([slug, url]) => [slug, url.trim()]).filter(([, url]) => url));
      if (Object.keys(chosen).length) extra.card_images = chosen;
      else delete extra.card_images;
    }

    // Heading extras for sections without their own block: a blank field clears it.
    for (const key of genericExtras) {
      const value = headingExtras[key].trim();
      // A list (promises) is saved one item per line.
      const saved = key === 'points' ? value.split('\n').map((line) => line.trim()).filter(Boolean) : value;
      if (saved.length) extra[key] = saved;
      else delete extra[key];
    }

    saving = true;
    const payload = {
      button_text: form.button_text.trim() || null,
      button_url: form.button_url.trim() || null,
      content: richTextToStore(form.content),
      extra_data: extra,
      image_url: form.image_url.trim() || null,
      is_active: form.is_active,
      section_key: form.section_key.trim(),
      sort_order: Number(form.sort_order || 0),
      subtitle: form.subtitle.trim() || null,
      title: form.title.trim() || null
    };

    try {
      if (editing) {
        await api.homepage.updateSection(editing.id, payload);
        showToast('Section updated successfully.');
      } else {
        await api.homepage.createSection(payload);
        showToast('Section created successfully.');
      }
      closeModal();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save section.', 'error');
    } finally {
      saving = false;
    }
  };

  const toggleActive = async (section: Section) => {
    try {
      await api.homepage.updateSection(section.id, { is_active: !section.is_active });
      showToast(section.is_active ? 'Section deactivated.' : 'Section activated.');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to toggle section.', 'error');
    }
  };

  const move = async (section: Section, direction: 'down' | 'up') => {
    // Move the section one position in the *displayed* order, then re-number every
    // section 0..n-1. Swapping two sort_order values fails when they're equal or
    // gappy (which they often are) — a full re-index always reorders cleanly.
    const arr = [...sorted];
    const idx = arr.findIndex((s) => s.id === section.id);
    const target = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || target < 0 || target >= arr.length) return;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];

    // Optimistic: reflect the new order immediately, then persist the changed rows.
    const reindexed = arr.map((s, i) => ({ ...s, sort_order: i }));
    const changed = reindexed.filter((s) => {
      const prev = rows.find((r) => r.id === s.id);
      return prev && prev.sort_order !== s.sort_order;
    });
    rows = reindexed;
    reordering = true;
    try {
      await Promise.all(changed.map((s) => api.homepage.updateSection(s.id, { sort_order: s.sort_order })));
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to reorder sections.', 'error');
      await load();
    } finally {
      reordering = false;
    }
  };

  const openDelete = (section: Section) => { toDelete = section; confirmOpen = true; };

  const confirmDelete = async () => {
    if (!toDelete) return;
    deleting = true;
    try {
      await api.homepage.removeSection(toDelete.id);
      showToast('Section deleted successfully.');
      confirmOpen = false;
      toDelete = null;
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete section.', 'error');
    } finally {
      deleting = false;
    }
  };

  onMount(load);
</script>

<ToastStack {toasts} on:dismiss={dismissToast} />

<div class="mx-auto grid w-full max-w-[1500px] gap-6">
  <AdminPageHeader
    eyebrow="Content Management"
    title="Homepage Sections"
    description="Manage homepage content blocks without editing code. Reorder, activate, and edit each section."
    actionLabel="New Section"
    actionIcon={Plus}
    on:action={openCreate}
  />

  {#if loading}
    <LoadingState message="Loading homepage sections..." />
  {:else if error}
    <ErrorState message={error} />
  {:else if rows.length === 0}
    <AdminEmptyState
      title="No homepage sections yet"
      message="Create your first homepage section. Use recommended keys like hero, featured_tours, or final_cta."
      actionLabel="New Section"
      icon={LayoutTemplate}
      on:action={openCreate}
    />
  {:else}
    <div class="grid gap-4">
      {#each sorted as section, index (section.id)}
        <article class={`grid gap-4 rounded-none border bg-surface p-5 shadow-[0_14px_44px_rgba(28,26,22,0.06)] lg:grid-cols-[auto_140px_1fr_auto] lg:items-center ${section.is_active ? 'border-ink/10' : 'border-dashed border-ink/20 opacity-75'}`} transition:fade={{ duration: 120 }}>
          <!-- reorder -->
          <div class="flex flex-row gap-1 lg:flex-col">
            <button class="grid h-8 w-8 place-items-center rounded-lg border border-ink/10 bg-surface text-ink/55 transition hover:bg-sand/70 disabled:opacity-30" type="button" aria-label="Move up" disabled={index === 0 || reordering} on:click={() => move(section, 'up')}>
              <ArrowUp size={15} />
            </button>
            <button class="grid h-8 w-8 place-items-center rounded-lg border border-ink/10 bg-surface text-ink/55 transition hover:bg-sand/70 disabled:opacity-30" type="button" aria-label="Move down" disabled={index === sorted.length - 1 || reordering} on:click={() => move(section, 'down')}>
              <ArrowDown size={15} />
            </button>
          </div>

          <!-- thumb -->
          <div class="aspect-video overflow-hidden rounded-xl bg-sand/40 ring-1 ring-ink/10">
            {#if section.image_url}
              <img class="h-full w-full object-cover" src={cdnUrl(section.image_url)} alt={section.title || section.section_key} />
            {:else}
              <div class="grid h-full w-full place-items-center text-ink/25"><ImageIcon size={22} /></div>
            {/if}
          </div>

          <!-- details -->
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-full bg-forest/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-forest">{section.section_key}</span>
              <span class="rounded-full bg-sand/70 px-2 py-0.5 text-[11px] font-semibold text-ink/55">Sort {section.sort_order}</span>
              {#if section.is_active}
                <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-600 ring-1 ring-emerald-200/60">Active</span>
              {:else}
                <span class="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-bold text-ink/45">Inactive</span>
              {/if}
            </div>
            <h3 class="mt-2 truncate text-lg font-bold text-ink">{section.title || prettyKey(section.section_key)}</h3>
            <p class="mt-0.5 text-xs text-ink/45">{SECTION_LABELS[homeSectionDef(section.section_key)?.key ?? section.section_key] ?? prettyKey(section.section_key)}{section.section_key === 'login_slider' ? ' · shown on the admin login screen' : ' · shown on the homepage'}</p>
            {#if section.subtitle}<p class="mt-0.5 line-clamp-1 text-sm text-ink/60">{section.subtitle}</p>{/if}
            {#if section.button_text}
              <span class="mt-2 inline-flex items-center gap-1 rounded-lg bg-emnel-gold/20 px-2 py-0.5 text-[11px] font-semibold text-heading">Button: {section.button_text}</span>
            {/if}
          </div>

          <!-- actions -->
          <div class="flex flex-wrap items-center gap-2 lg:justify-end">
            <label class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-ink/10 bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-sm">
              <input class="h-4 w-4 accent-forest" type="checkbox" checked={section.is_active} on:change={() => toggleActive(section)} />
              {section.is_active ? 'Active' : 'Inactive'}
            </label>
            <button class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" type="button" on:click={() => openEdit(section)}>
              <Edit size={14} />Edit
            </button>
            <button class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-surface px-3 text-xs font-semibold text-red-700 shadow-sm transition hover:bg-red-50" type="button" on:click={() => openDelete(section)}>
              <Trash2 size={14} />Delete
            </button>
          </div>
        </article>
      {/each}
    </div>
  {/if}

  {#if !loading && !error}
    <section class="grid gap-4 rounded-none border border-ink/10 bg-surface p-5 shadow-[0_14px_44px_rgba(28,26,22,0.06)]">
      <div>
        <h2 class="text-lg font-bold text-ink">Our Guides page</h2>
        <p class="mt-1 text-xs text-ink/55">
          The words on /our-guides and on each guide's profile. The guides themselves are edited in Admin › Guides. The trust line, shared by the homepage, /about and Our Guides, is edited in Admin › About page.
        </p>
      </div>

      {#if guidesRows.length === 0}
        <p class="text-sm text-ink/55">The Our Guides page copy is not set up in the database yet.</p>
      {:else}
        {#each guidesRows as row (row.id)}
          <details class="border border-ink/10 bg-sand/15" on:toggle={() => { if (row.section_key === 'guides_hero') void loadMedia(); }}>
            <summary class="flex cursor-pointer flex-wrap items-center gap-2 px-4 py-3">
              <span class="text-sm font-bold text-ink">{GUIDES_LABELS[row.section_key] ?? prettyKey(row.section_key)}</span>
              <span class="font-mono text-[11px] text-ink/45">{row.section_key}</span>
              {#if !row.is_active}<span class="text-[11px] font-semibold text-ink/50">· hidden</span>{/if}
              {#if guidesDirty.includes(row)}<span class="text-[11px] font-semibold text-emnel-gold">· unsaved</span>{/if}
            </summary>
            <div class="grid gap-4 border-t border-ink/10 p-4">
              <label class="flex cursor-pointer items-center gap-3">
                <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={row.is_active} />
                <span class="text-sm font-semibold text-ink">Visible on the site</span>
              </label>
              <div class="grid gap-4 sm:grid-cols-2">
                <AdminFormInput label="Title" name={`${row.section_key}_title`} bind:value={row.title} />
                <AdminFormInput label="Subtitle" name={`${row.section_key}_subtitle`} bind:value={row.subtitle} />
              </div>
              <label class="grid gap-1.5 text-sm font-medium text-ink">
                <span class="text-[13px] font-semibold text-ink/65">Content</span>
                <textarea class="min-h-[96px] rounded-md border border-ink/15 bg-black/[0.02] px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-forest focus:bg-surface focus:ring-2 focus:ring-forest/20" bind:value={row.content}></textarea>
              </label>
              {#if row.section_key === 'guides_profile'}
                <p class="text-xs text-ink/55">{'{firstName}'} is replaced by the guide's first name.</p>
              {/if}
              <div class="grid gap-4 sm:grid-cols-2">
                <AdminFormInput label="Button text" name={`${row.section_key}_button_text`} bind:value={row.button_text} />
                <AdminFormInput label="Button URL" name={`${row.section_key}_button_url`} bind:value={row.button_url} />
              </div>

              {#if row.section_key === 'guides_hero'}
                <div class="grid gap-4 rounded-none border border-ink/10 bg-surface p-4">
                  <MediaPicker label="Hero image" media={mediaItems} uploadFolder="homepage" bind:value={row.image_url} />
                  <AdminFormInput label="Image alt text" name="guides_hero_image_alt" bind:value={row.image_alt} />
                </div>
              {/if}

              {#if row.section_key === 'guides_field'}
                <div class="grid gap-3 rounded-none border border-ink/10 bg-surface p-4">
                  <p class="text-sm font-bold text-ink">Field groups</p>
                  {#each GUIDE_GROUPS as group (group.key)}
                    <div class="grid gap-3 sm:grid-cols-2">
                      <AdminFormInput label={`${group.label}: title`} name={`group_${group.key}_title`} bind:value={row.groups[group.key].title} />
                      <AdminFormInput label={`${group.label}: subtitle`} name={`group_${group.key}_subtitle`} bind:value={row.groups[group.key].subtitle} />
                    </div>
                  {/each}
                </div>
                <div class="grid gap-3 rounded-none border border-ink/10 bg-surface p-4">
                  <p class="text-sm font-bold text-ink">Filter labels</p>
                  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {#each GUIDE_FILTERS as filter (filter.key)}
                      <AdminFormInput label={filter.label} name={`filter_${filter.key}`} bind:value={row.filters[filter.key]} />
                    {/each}
                  </div>
                </div>
              {/if}

              {#if row.section_key === 'guides_choose'}
                <div class="grid gap-3 rounded-none border border-ink/10 bg-surface p-4">
                  <p class="text-sm font-bold text-ink">Steps</p>
                  {#each row.steps as step, i}
                    <div class="grid gap-3 border border-ink/10 bg-sand/20 p-3">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-bold text-ink/55">Step {i + 1}</span>
                        <label class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                          <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={step.hidden} />
                          Hidden
                        </label>
                      </div>
                      <AdminFormInput label="Title" name={`step_${i}_title`} bind:value={step.title} />
                      <label class="grid gap-1.5">
                        <span class="text-[13px] font-semibold text-ink/65">Text</span>
                        <textarea class="min-h-[64px] rounded-md border border-ink/15 bg-black/[0.02] px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-forest focus:bg-surface focus:ring-2 focus:ring-forest/20" bind:value={step.text}></textarea>
                      </label>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          </details>
        {/each}

        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-xs text-ink/55">
            {#if guidesDirty.length}{guidesDirty.length} unsaved section{guidesDirty.length === 1 ? '' : 's'}{:else}All changes saved{/if}
          </p>
          <AdminButton type="button" disabled={!guidesDirty.length || savingGuides} on:click={saveGuides}>
            <Save size={16} />{savingGuides ? 'Saving...' : 'Save Our Guides page'}
          </AdminButton>
        </div>
      {/if}
    </section>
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
          <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-forest/70">{editing ? 'Edit section' : 'New section'}</p>
          <h2 class="mt-1 text-2xl font-bold text-ink">{editing ? prettyKey(editing.section_key) : 'Create homepage section'}</h2>
        </div>
        <button class="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-ink/10 bg-surface text-ink shadow-sm transition hover:bg-sand" type="button" aria-label="Close" on:click={closeModal}>
          <X size={18} />
        </button>
      </div>

      <div class="mt-6 grid gap-4">
        <div>
          {#if editing}
            <div class="grid gap-1.5 text-sm font-medium text-ink">
              <span>Section type</span>
              <div class="flex h-11 items-center rounded-lg border border-ink/10 bg-sand/30 px-3 font-mono text-sm text-ink/55">{form.section_key}</div>
              <span class="text-xs text-ink/45">{formDef ? `${formDef.label} — ${formDef.help}` : "A section's type can't be changed once created."}</span>
            </div>
          {:else if availableKeys.length}
            <AdminSelect
              label="Section type"
              name="section_key"
              bind:value={form.section_key}
              options={[{ label: 'Choose a section…', value: '' }, ...availableKeys.map((k) => ({ label: `${SECTION_LABELS[k]} (${k})`, value: k }))]}
            />
            <p class="mt-1.5 text-xs text-ink/50">Only sections the homepage can render are listed — so a new section can't end up invisible.</p>
          {:else}
            <div class="rounded-lg border border-dashed border-ink/15 bg-sand/25 p-4 text-sm text-ink/55">Every homepage section already exists — edit or reorder the ones above instead.</div>
          {/if}
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          {#if uses(formDef, 'title')}
          <AdminFormInput label="Title" name="title" bind:value={form.title} placeholder="Section heading" />
          {/if}
          {#if uses(formDef, 'subtitle')}
          <AdminFormInput label="Subtitle" name="subtitle" bind:value={form.subtitle} placeholder="Supporting line" />
          {/if}
        </div>
        {#if genericExtras.length}
          <div class="grid gap-4 sm:grid-cols-2">
            {#each genericExtras as key (key)}
              {#if key === 'points'}
                <label class="grid gap-1.5 text-sm font-semibold text-ink sm:col-span-2">
                  {EXTRA_LABELS[key].label}
                  <textarea class="min-h-[110px] rounded-lg border border-ink/10 bg-surface px-3 py-2 text-sm font-normal outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder={EXTRA_LABELS[key].placeholder} bind:value={headingExtras[key]}></textarea>
                  <span class="text-xs font-normal text-ink/45">Leave empty to show the standard four promises.</span>
                </label>
              {:else}
                <AdminFormInput label={EXTRA_LABELS[key].label} name={key} bind:value={headingExtras[key]} placeholder={EXTRA_LABELS[key].placeholder} />
              {/if}
            {/each}
          </div>
        {/if}
        {#if uses(formDef, 'content')}

        <RichTextEditor
          label="Content"
          bind:value={form.content}
          media={mediaItems}
          uploadFolder="homepage"
          minHeight="220px"
          placeholder="Optional body text — add headings, links (internal links keep SEO value), lists and images…"
        />
        {/if}

        <!-- image -->
        {#if uses(formDef, 'image_url')}
        <div class="rounded-none border border-ink/10 bg-sand/25 p-4">
          <MediaPicker label="Section image" media={mediaItems} uploadFolder="homepage" bind:value={form.image_url} />
        </div>
        {/if}

        <!-- background video + overlay -->
        {#if uses(formDef, 'background')}
        <div class="grid gap-4 rounded-none border border-ink/10 bg-sand/25 p-4">
          <div>
            <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Background &amp; overlay</p>
            <p class="mt-1 text-xs text-ink/50">Used by full-width sections (e.g. final CTA, hero). A video takes priority over the image. The overlay keeps text readable.</p>
          </div>
          <MediaPicker label="Background video (optional · mp4/webm/mov)" kind="video" uploadFolder="homepage" bind:value={bg.video} />
          <div class="grid gap-4 sm:grid-cols-3">
            <label class="grid gap-2 text-sm font-medium text-ink">
              <span>Overlay color</span>
              <span class="flex h-11 items-center gap-2 rounded-2xl border border-ink/10 bg-surface px-2 shadow-sm">
                <input class="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-ink/10 bg-surface p-0.5" type="color" bind:value={bg.overlay_color} aria-label="Overlay color" />
                <input class="min-w-0 flex-1 bg-transparent font-mono text-sm uppercase outline-none" bind:value={bg.overlay_color} spellcheck="false" />
              </span>
            </label>
            <label class="grid gap-2 text-sm font-medium text-ink">
              <span>Overlay opacity · {bg.overlay_opacity}%</span>
              <input class="mt-3 w-full accent-forest" type="range" min="0" max="100" step="5" bind:value={bg.overlay_opacity} aria-label="Overlay opacity" />
            </label>
            <AdminSelect label="Crop / focus" name="media_position" bind:value={bg.media_position} options={positionOptions} />
          </div>
          <label class="flex cursor-pointer items-center gap-3 rounded-2xl border border-ink/10 bg-surface p-3">
            <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={bg.overlay_gradient} />
            <span class="text-sm font-semibold text-ink">Gradient overlay <span class="font-normal text-ink/50">(fades diagonally for depth)</span></span>
          </label>
        </div>
        {/if}

        <!-- partner logos repeater -->
        {#if form.section_key.trim() === 'partners'}
          <div class="grid gap-3 rounded-none border border-ink/10 bg-sand/25 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Partner logos</p>
                <p class="mt-1 text-xs text-ink/50">Shown as an auto-scrolling strip. Transparent PNG or SVG works best.</p>
              </div>
              <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" on:click={addLogo}>
                <Plus size={14} />Add logo
              </button>
            </div>

            {#if logos.length === 0}
              <p class="rounded-xl border border-dashed border-ink/15 bg-surface/60 py-4 text-center text-xs text-ink/45">No logos yet — add your first partner.</p>
            {/if}

            {#each logos as logo, i (i)}
              <div class="grid gap-2 rounded-xl border border-ink/10 bg-surface p-3 sm:grid-cols-[64px_1fr_auto] sm:items-start">
                <div class="grid h-12 w-16 place-items-center overflow-hidden rounded-lg bg-sand/40 ring-1 ring-ink/10">
                  {#if logo.image_url}
                    <img class="max-h-10 max-w-[56px] object-contain" src={cdnUrl(logo.image_url)} alt={logo.name || 'Logo'} />
                  {:else}
                    <ImageIcon size={16} class="text-ink/30" />
                  {/if}
                </div>
                <div class="grid gap-2">
                  <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Partner name" bind:value={logo.name} />
                  <div class="flex gap-2">
                    <input class="h-9 min-w-0 flex-1 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Logo image URL" bind:value={logo.image_url} />
                    <button type="button" class="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-ink/10 bg-surface px-2.5 text-xs font-semibold text-ink shadow-sm transition hover:bg-sand/60" on:click={() => openMediaPicker('logos', i)}><ImageIcon size={13} />Media</button>
                  </div>
                  <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Link URL (optional)" bind:value={logo.url} />
                </div>
                <button type="button" class="grid h-9 w-9 place-items-center justify-self-end rounded-lg border border-red-200 bg-surface text-red-600 shadow-sm transition hover:bg-red-50" aria-label="Remove logo" on:click={() => removeLogo(i)}><Trash2 size={15} /></button>
              </div>
            {/each}
          </div>
        {/if}

        <!-- login page slider repeater -->
        {#if form.section_key.trim() === 'login_slider'}
          <div class="grid gap-3 rounded-none border border-ink/10 bg-sand/25 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Login page slides</p>
                <p class="mt-1 text-xs text-ink/50">Shown on the admin login screen — each slide has an image, a heading and a short line. Rotates automatically.</p>
              </div>
              <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" on:click={addSlide}>
                <Plus size={14} />Add slide
              </button>
            </div>

            {#if slides.length === 0}
              <p class="rounded-xl border border-dashed border-ink/15 bg-surface/60 py-4 text-center text-xs text-ink/45">No slides yet — add your first slide.</p>
            {/if}

            {#each slides as slide, i (i)}
              <div class="grid gap-2 rounded-xl border border-ink/10 bg-surface p-3 sm:grid-cols-[96px_1fr_auto] sm:items-start">
                <div class="grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-lg bg-sand/40 ring-1 ring-ink/10 sm:w-24">
                  {#if slide.image_url}
                    <img class="h-full w-full object-cover" src={cdnUrl(slide.image_url)} alt={slide.title || 'Slide'} />
                  {:else}
                    <ImageIcon size={16} class="text-ink/30" />
                  {/if}
                </div>
                <div class="grid gap-2">
                  <div class="flex gap-2">
                    <input class="h-9 min-w-0 flex-1 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Image URL" bind:value={slide.image_url} />
                    <button type="button" class="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-ink/10 bg-surface px-2.5 text-xs font-semibold text-ink shadow-sm transition hover:bg-sand/60" on:click={() => openMediaPicker('slides', i)}><ImageIcon size={13} />Media</button>
                  </div>
                  <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Heading (e.g. Plan Tanzania with confidence)" bind:value={slide.title} />
                  <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Short line (optional)" bind:value={slide.subtitle} />
                </div>
                <button type="button" class="grid h-9 w-9 place-items-center justify-self-end rounded-lg border border-red-200 bg-surface text-red-600 shadow-sm transition hover:bg-red-50" aria-label="Remove slide" on:click={() => removeSlide(i)}><Trash2 size={15} /></button>
              </div>
            {/each}
          </div>
        {/if}

        <!-- typical cost ranges repeater -->
        {#if form.section_key.trim() === 'travel_styles'}
          <div class="rounded-none border border-ink/10 bg-sand/25 p-4">
            <p class="text-sm font-bold text-ink">Card images</p>
            <p class="mt-1 text-xs text-ink/50">One card per published travel style, in the order set in Admin › Travel Styles. Choose or upload a new image for any card. "Default" is the style's own image, used until you choose one; removing a chosen image goes back to it. Names, short lines and prices come from the travel styles and their itineraries.</p>
            {#if loadingStyles && !journeyStyles.length}
              <p class="mt-3 text-xs text-ink/50">Loading travel styles…</p>
            {/if}
            <div class="mt-4 grid gap-4 sm:grid-cols-3">
              {#each journeyStyles as style (style.slug)}
                <!-- Two lines for every name, so a long one doesn't push its picture out of line. -->
                <div class="min-w-0 rounded-none border border-ink/10 bg-surface p-3 [&>div>p:first-child]:min-h-[2.5rem]">
                  <MediaPicker label={style.name} media={mediaItems} uploadFolder="homepage" aspect="aspect-[4/5]" fallback={style.image_url || style.hero_image_url || ''} value={cardImages[style.slug] ?? ''} on:change={(e) => (cardImages = { ...cardImages, [style.slug]: String(e.detail ?? '') })} />
                </div>
              {/each}
            </div>
          </div>
        {/if}

        {#if form.section_key.trim() === 'cost_ranges'}
          <div class="grid gap-3 rounded-none border border-ink/10 bg-sand/25 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Typical cost ranges</p>
                <p class="mt-1 text-xs text-ink/50">The "What trips typically cost" band on the homepage. Each row: trip type, a "from" price, and an optional note. (Built-in defaults show until you add rows.)</p>
              </div>
              <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" on:click={addCostRange}>
                <Plus size={14} />Add row
              </button>
            </div>

            {#if costRanges.length === 0}
              <p class="rounded-xl border border-dashed border-ink/15 bg-surface/60 py-4 text-center text-xs text-ink/45">No rows yet — add your first trip type.</p>
            {/if}

            {#each costRanges as row, i (i)}
              <div class="grid gap-2 rounded-xl border border-ink/10 bg-surface p-3 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-center">
                <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Trip type (e.g. Safari)" bind:value={row.label} />
                <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="from $1,500" bind:value={row.from} />
                <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Note (e.g. Guiding &amp; park fees)" bind:value={row.note} />
                <button type="button" class="grid h-9 w-9 place-items-center justify-self-end rounded-lg border border-red-200 bg-surface text-red-600 shadow-sm transition hover:bg-red-50" aria-label="Remove row" on:click={() => removeCostRange(i)}><Trash2 size={15} /></button>
              </div>
            {/each}
          </div>
        {/if}

        <!-- safari destinations section editor -->
        {#if form.section_key.trim() === 'safari_parks_intro'}
          <div class="grid gap-3 rounded-none border border-ink/10 bg-sand/25 p-4">
            <div>
              <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Safari destinations section</p>
              <p class="mt-1 text-xs text-ink/50">The "Best Safari Destinations" band. The heading &amp; intro use the Title and Content fields above; the button uses the Button text/URL fields below.</p>
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
              <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Eyebrow (e.g. Tanzania's Greatest Safari Parks)" bind:value={parksIntro.eyebrow} />
              <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Accent title (e.g. in Tanzania)" bind:value={parksIntro.accent_title} />
            </div>
            <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Pull quote" bind:value={parksIntro.quote} />
            <textarea class="min-h-[70px] rounded-lg border border-ink/10 bg-surface px-3 py-2 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Closing paragraph" bind:value={parksIntro.closing}></textarea>

            <div class="mt-1 flex flex-wrap items-center justify-between gap-2">
              <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Parks / destinations list</p>
              <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" on:click={addPark}><Plus size={14} />Add park</button>
            </div>
            {#if parkRows.length === 0}
              <p class="rounded-xl border border-dashed border-ink/15 bg-surface/60 py-4 text-center text-xs text-ink/45">No parks yet — add your first destination.</p>
            {/if}
            {#each parkRows as row, i (i)}
              <div class="grid gap-2 rounded-xl border border-ink/10 bg-surface p-3 sm:grid-cols-[1fr_1.6fr_1fr_auto] sm:items-center">
                <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Park name" bind:value={row.title} />
                <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Short description" bind:value={row.description} />
                <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Link (e.g. /destinations/serengeti)" bind:value={row.href} />
                <button type="button" class="grid h-9 w-9 place-items-center justify-self-end rounded-lg border border-red-200 bg-surface text-red-600 shadow-sm transition hover:bg-red-50" aria-label="Remove park" on:click={() => removePark(i)}><Trash2 size={15} /></button>
              </div>
            {/each}
          </div>
        {/if}

        <!-- "how it works" section editor -->
        {#if form.section_key.trim() === 'how_it_works'}
          <div class="grid gap-3 rounded-none border border-ink/10 bg-sand/25 p-4">
            <div>
              <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">How it works section</p>
              <p class="mt-1 text-xs text-ink/50">The numbered "How a Private Safari Works" band. Heading uses the Title field; the intro paragraph uses the Subtitle field; the button uses Button text/URL below.</p>
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
              <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Eyebrow (e.g. Simple From the Start)" bind:value={processIntro.eyebrow} />
              <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Accent title (e.g. With Emnel Works)" bind:value={processIntro.accent_title} />
            </div>
            <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Closing quote (e.g. One conversation. One contact…)" bind:value={processIntro.quote} />
            <div class="mt-1 flex flex-wrap items-center justify-between gap-2">
              <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Steps</p>
              <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:border-emnel-gold/35 hover:bg-sand/70" on:click={addStep}><Plus size={14} />Add step</button>
            </div>
            {#if stepRows.length === 0}
              <p class="rounded-xl border border-dashed border-ink/15 bg-surface/60 py-4 text-center text-xs text-ink/45">No steps yet — add your first step.</p>
            {/if}
            {#each stepRows as row, i (i)}
              <div class="grid gap-2 rounded-xl border border-ink/10 bg-surface p-3 sm:grid-cols-[1fr_1.8fr_auto] sm:items-start">
                <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Step title" bind:value={row.title} />
                <textarea class="min-h-[64px] rounded-lg border border-ink/10 bg-surface px-3 py-2 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Step description" bind:value={row.description}></textarea>
                <button type="button" class="grid h-9 w-9 place-items-center justify-self-end rounded-lg border border-red-200 bg-surface text-red-600 shadow-sm transition hover:bg-red-50" aria-label="Remove step" on:click={() => removeStep(i)}><Trash2 size={15} /></button>
              </div>
            {/each}
          </div>
        {/if}

        <!-- founder story section editor -->
        {#if form.section_key.trim() === 'founder_story'}
          <div class="grid gap-3 rounded-none border border-ink/10 bg-sand/25 p-4">
            <div>
              <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Founder story section</p>
              <p class="mt-1 text-xs text-ink/50">The "Built in Tanzania" band. Heading uses Title; the story paragraphs use Content; the portrait uses Image URL; the primary button uses Button text/URL below.</p>
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
              <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Eyebrow (e.g. The Founder's Story)" bind:value={founderIntro.eyebrow} />
              <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Accent title (e.g. For Those Who Want Africa Properly.)" bind:value={founderIntro.accent_title} />
            </div>
            <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Pull quote" bind:value={founderIntro.quote} />
            <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Image caption" bind:value={founderIntro.image_caption} />
            <div class="grid gap-3 sm:grid-cols-2">
              <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Secondary button text (e.g. Speak to Nelson)" bind:value={founderIntro.secondary_cta_text} />
              <input class="h-9 rounded-lg border border-ink/10 bg-surface px-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" placeholder="Secondary button URL (e.g. /contact)" bind:value={founderIntro.secondary_cta_url} />
            </div>
          </div>
        {/if}

        <div class="grid gap-4 sm:grid-cols-2">
          {#if uses(formDef, 'button')}
            <AdminFormInput label="Button text" name="button_text" bind:value={form.button_text} placeholder="e.g. Plan My Safari" />
            <AdminFormInput label="Button URL" name="button_url" bind:value={form.button_url} placeholder="e.g. /plan-my-trip" />
          {/if}
        </div>

        <label class="grid gap-2 text-sm font-medium text-ink">
          <span>Extra data (JSON)</span>
          <textarea class="min-h-[120px] rounded-2xl border border-ink/10 bg-surface px-3 py-2 font-mono text-xs shadow-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15" bind:value={extraDataText} spellcheck="false" placeholder={'{\n  "secondary_cta_text": "Talk to a Safari Advisor"\n}'}></textarea>
          <span class="text-xs text-ink/45">Advanced configuration stored as JSON (e.g. secondary CTA, feature lists).</span>
        </label>

        <div class="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <AdminFormInput label="Sort order" name="sort_order" type="number" bind:value={form.sort_order} />
          <label class="flex h-11 cursor-pointer items-center gap-3 rounded-2xl border border-ink/10 bg-surface px-4 transition hover:bg-sand/30">
            <input class="h-4 w-4 accent-forest" type="checkbox" bind:checked={form.is_active} />
            <span class="text-sm font-semibold text-ink">Active (visible on site)</span>
          </label>
        </div>

        <!-- live preview -->
        <div class="overflow-hidden rounded-none border border-ink/10">
          <div class="border-b border-ink/10 bg-sand/40 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-forest/70">Live preview</div>
          <div class="relative grid min-h-[180px] place-items-center overflow-hidden bg-gradient-to-br from-deep-green via-forest to-deep-green p-6 text-center text-white">
            {#if bg.video}
              <!-- svelte-ignore a11y-media-has-caption -->
              <video class="absolute inset-0 h-full w-full object-cover" style={`object-position:${bg.media_position}`} src={cdnUrl(bg.video)} autoplay muted loop playsinline></video>
            {:else if form.image_url}
              <img class="absolute inset-0 h-full w-full object-cover" style={`object-position:${bg.media_position}`} src={cdnUrl(form.image_url)} alt="" />
            {/if}
            {#if bgHasMedia}
              <div class="absolute inset-0" style={overlayStyle}></div>
            {/if}
            <div class="relative z-10">
              <h3 class="text-xl font-extrabold">{form.title || prettyKey(form.section_key || 'section')}</h3>
              {#if form.subtitle}<p class="mx-auto mt-2 max-w-md text-sm text-white/80">{form.subtitle}</p>{/if}
              {#if form.button_text}
                <span class="mt-4 inline-flex h-10 items-center rounded-xl bg-emnel-gold px-5 text-sm font-bold text-heading">{form.button_text}</span>
              {/if}
            </div>
          </div>
        </div>
      </div>

      <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <AdminButton variant="secondary" type="button" on:click={closeModal}>Cancel</AdminButton>
        <AdminButton type="submit" disabled={saving}>
          <Save size={16} />
          {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Section'}
        </AdminButton>
      </div>
    </form>
  </div>
{/if}

<ConfirmModal
  open={confirmOpen}
  title="Delete homepage section"
  message={`Delete the "${toDelete?.section_key ?? 'this'}" section? This action soft-deletes the record.`}
  on:cancel={() => { confirmOpen = false; toDelete = null; }}
  on:confirm={confirmDelete}
/>

{#if deleting}
  <div class="fixed bottom-4 right-4 z-[70] rounded-2xl bg-black px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_40px_rgba(28,26,22,0.18)]">
    Deleting section...
  </div>
{/if}

{#if mediaPicker}
  <div
    class="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
    transition:fade={{ duration: 140 }}
  >
    <div
      class="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_24px_80px_rgba(28,26,22,0.18)]"
      transition:scale={{ duration: 160, start: 0.98 }}
    >
      <div class="flex items-center justify-between border-b border-ink/10 bg-sand/30 p-4">
        <h3 class="text-base font-bold text-ink">Choose an image</h3>
        <button
          class="grid h-9 w-9 place-items-center rounded-xl border border-ink/10 bg-surface text-ink shadow-sm transition hover:bg-sand"
          type="button"
          aria-label="Close"
          on:click={() => (mediaPicker = null)}
        >
          <X size={16} />
        </button>
      </div>
      <div class="overflow-y-auto p-4">
        {#if loadingMedia}
          <p class="py-8 text-center text-sm text-ink/50">Loading media...</p>
        {:else if mediaItems.length === 0}
          <p class="py-8 text-center text-sm text-ink/50">No images in the Media Library yet.</p>
        {:else}
          <div class="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {#each mediaItems as m (m.id)}
              <button
                class="group grid aspect-square place-items-center overflow-hidden rounded-xl border border-ink/10 bg-sand/30 p-2 transition hover:border-emnel-gold/50 hover:bg-sand/60"
                type="button"
                title={m.file_name}
                on:click={() => pickMedia(m.file_url)}
              >
                <img class="max-h-full max-w-full object-contain" src={imgUrl(m.thumbnail_url || m.file_url, 300)} alt={m.file_name} loading="lazy" />
              </button>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}
