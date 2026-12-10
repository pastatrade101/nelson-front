<script lang="ts">
  /**
   * The guide workspace (/admin/guides/new and /admin/guides/[id]), laid out
   * like the CMS board in the mockup: About the guide, Guide licence, Gallery,
   * Linked guest reviews, then the film, story, Q&A, places, consent, links and
   * page settings.
   *
   * Trust rules this page keeps (docs/guides-api-contract.md):
   *  - only the last 4 characters of a licence are ever entered, never a scan;
   *  - "Checked against the original" is a tick only for those the server
   *    allows (can_verify_licence); the server stamps who and when;
   *  - only changed columns are sent, so an untouched licence keeps its check;
   *  - Publish stays disabled while anything the server would refuse is
   *    missing, and the server's own 422 message is shown if it still refuses.
   */
  import { onMount, tick } from 'svelte';
  import { beforeNavigate, goto } from '$app/navigation';
  import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Plus, Trash2, TriangleAlert, UserX, X } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import AdminButton from '$lib/components/admin/AdminButton.svelte';
  import AdminFormInput from '$lib/components/admin/AdminFormInput.svelte';
  import AdminSelect from '$lib/components/admin/AdminSelect.svelte';
  import AdminTextArea from '$lib/components/admin/AdminTextArea.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';
  import MediaPicker from '$lib/components/admin/MediaPicker.svelte';
  import RichTextEditor from '$lib/components/admin/RichTextEditor.svelte';
  import StatusBadge from '$lib/components/admin/StatusBadge.svelte';
  import ToastStack from '$lib/components/admin/ToastStack.svelte';
  import EntityMultiPicker from '$lib/components/admin/pickers/EntityMultiPicker.svelte';
  import { loadEntityOptions } from '$lib/admin/entityOptions';
  import GuideGallery from './GuideGallery.svelte';
  import GuideReviews from './GuideReviews.svelte';
  import TagListInput from './TagListInput.svelte';
  import {
    BASED_IN,
    COMMON_LANGUAGES,
    CONSENT_SCOPES,
    GUIDE_TYPES,
    TEAMS,
    adminRole,
    changedFields,
    clockToIso,
    daysUntil,
    emptyForm,
    formFrom,
    isAdminRole,
    isLanguageCode,
    isWebUrl,
    languageName,
    licenceKey,
    longDate,
    mentionHref,
    mentionTable,
    publishBlockers,
    slugify,
    snapshot,
    toPayload,
    validate,
    youTubeId,
    type AdminGuide,
    type GuideForm,
    type GuideStatus,
    type GuidesAdminList,
    type Issue
  } from './guideForm';

  /** The guide's id, or null on /admin/guides/new. */
  export let id: string | null = null;

  type Toast = { id: string; message: string; type: 'error' | 'success' };
  type FormerResult = { archived: boolean; unlinked: Record<string, number>; mentions: Array<{ table: string; id: string; column: string; label?: string }> };
  type Busy = '' | 'draft' | 'publish' | 'keep' | 'unpublish' | 'delete' | 'former';

  const SECTIONS = [
    { id: 'about', label: 'About the guide' },
    { id: 'licence', label: 'Guide licence' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'reviews', label: 'Linked guest reviews' },
    { id: 'film', label: 'Introduction film' },
    { id: 'story', label: 'Story' },
    { id: 'day', label: 'A day they still talk about' },
    { id: 'qa', label: 'Q&A' },
    { id: 'places', label: 'Places and safaris' },
    { id: 'consent', label: 'Consent' },
    { id: 'links', label: 'Links' },
    { id: 'page', label: 'Page' }
  ];

  /** How the former-guide summary names each kind of link it removed. */
  const unlinkedLabel: Record<string, string> = {
    testimonials: 'reviews and films',
    gallery_images: 'gallery photos',
    blog_posts: 'blog posts',
    guides: 'family links'
  };

  let record: AdminGuide | null = null;
  let form: GuideForm = emptyForm();
  let savedForm: GuideForm = emptyForm();
  let savedPayload: Record<string, unknown> = toPayload(savedForm);
  let savedSnap = snapshot(savedForm);
  let canVerify = false;
  let canChangeSlug = false;
  let role = '';
  let state: 'loading' | 'ready' | 'failed' = 'loading';
  let loadError = '';
  let busy: Busy = '';
  let error = '';
  let issues: Issue[] = [];
  let slugAuto = true;
  let licenceSeen = '';
  let galleryDirty = false;
  let gallery: GuideGallery | undefined;
  let discardOpen = false;
  let pendingHref = '';
  let leaving = false;
  let deleteOpen = false;
  let formerOpen = false;
  let formerResult: FormerResult | null = null;
  /** Bumped when the server changes this guide's photos and reviews (former guide), so both sections reload. */
  let linksVersion = 0;
  let toasts: Toast[] = [];
  let languagePick = '';
  let languageCode = '';
  let languageProblem = '';

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const toastId = crypto.randomUUID();
    toasts = [{ id: toastId, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => (toasts = toasts.filter((t) => t.id !== toastId)), 4000);
  };
  const errorText = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

  /** Make `saved` the state the server holds. With keepEdits, what is typed stays and is compared against it. */
  const adopt = (saved: AdminGuide | null, keepEdits = false) => {
    record = saved;
    savedForm = saved ? formFrom(saved) : emptyForm();
    savedPayload = toPayload(savedForm);
    savedSnap = snapshot(savedForm);
    if (keepEdits) form = { ...form, status: savedForm.status };
    else form = saved ? formFrom(saved) : emptyForm();
    slugAuto = !saved || (!saved.first_published_at && saved.slug === slugify(saved.name));
    licenceSeen = licenceKey(form);
  };

  const load = async () => {
    state = 'loading';
    loadError = '';
    try {
      const [list, one] = await Promise.all([api.guides.list(), id ? api.guides.get(id) : Promise.resolve(null)]);
      const data = list.data as unknown as GuidesAdminList;
      canVerify = Boolean(data?.can_verify_licence);
      canChangeSlug = Boolean(data?.can_change_published_slug);
      adopt(one ? (one.data as unknown as AdminGuide) : null);
      state = 'ready';
    } catch (err) {
      loadError = errorText(err, 'Could not load this guide.');
      state = 'failed';
    }
  };

  onMount(() => {
    role = adminRole();
    void load();
  });

  // ── Derived state ───────────────────────────────────────────────────────
  $: ready = state === 'ready';
  $: formDirty = ready && snapshot(form) !== savedSnap;
  $: dirty = formDirty || galleryDirty;
  $: creating = !record;
  $: everPublished = Boolean(record?.first_published_at);
  $: slugLocked = everPublished && !canChangeSlug;

  // The page address follows the name until someone edits it (or it is published).
  $: if (ready && slugAuto) form.slug = slugify(form.name);

  // Changing the number, title, issuer or date clears "Checked against the
  // original", as the server does. Putting them back restores the saved check.
  $: currentLicence = licenceKey(form);
  $: savedLicence = licenceKey(savedForm);
  $: licenceChanged = currentLicence !== savedLicence;
  $: if (ready && currentLicence !== licenceSeen) {
    licenceSeen = currentLicence;
    form.licence_verified = licenceChanged ? false : savedForm.licence_verified;
  }

  $: blockers = publishBlockers(form, form.licence_verified);
  $: expiryDays = daysUntil(form.licence_expiry);
  $: videoId = form.intro_video_url.trim() ? youTubeId(form.intro_video_url) : null;
  $: videoIso = form.intro_video_length.trim() ? clockToIso(form.intro_video_length) : null;
  $: consentChanged = form.publication_consent_on !== savedForm.publication_consent_on || snapshot([...form.consent_scope].sort()) !== snapshot([...savedForm.consent_scope].sort());
  $: showFamily = form.is_family || Boolean(form.family_relation || form.family_relation_directory || form.family_intro || form.parent_ids.length || form.sibling_ids.length);
  $: published = record?.status === 'published';
  $: issueFor = (field: string) => issues.find((i) => i.field === field)?.message ?? '';
  $: unlinkedText = Object.entries(formerResult?.unlinked ?? {})
    .filter(([, count]) => count > 0)
    .map(([table, count]) => `${count} ${unlinkedLabel[table] ?? table.replace(/_/g, ' ')}`)
    .join(', ');

  // ── Saving ──────────────────────────────────────────────────────────────
  /** What to send: everything for a new guide, otherwise only what changed. */
  const bodyFor = (status: GuideStatus): Record<string, unknown> => {
    const current = toPayload(form);
    const body: Record<string, unknown> = record ? changedFields(savedPayload, current) : current;
    if (slugLocked) delete body.slug;
    // Only those allowed to check a licence send the tick. With a licence field
    // changed it must be sent again, or the server clears the check.
    if (canVerify && (!record ? form.licence_verified : form.licence_verified !== savedForm.licence_verified || licenceChanged)) {
      body.licence_verified = form.licence_verified;
    }
    if (!record || status !== record.status) body.status = status;
    return body;
  };

  const reveal = async (issue: Issue) => {
    await tick();
    document.getElementById(`guide-${issue.section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.querySelector<HTMLElement>(`[name="${issue.field}"]`)?.focus({ preventScroll: true });
  };

  const refresh = async (guideId: string, fallback: AdminGuide, keepEdits = false) => {
    try {
      const res = await api.guides.get(guideId);
      adopt(res.data as unknown as AdminGuide, keepEdits);
    } catch {
      adopt(fallback, keepEdits);
    }
  };

  const save = async (mode: 'draft' | 'publish' | 'keep') => {
    if (busy || !ready) return;
    issues = validate(form);
    if (issues.length) {
      error = 'Some fields need attention before saving.';
      await reveal(issues[0]);
      return;
    }
    if (mode === 'publish' && blockers.length) {
      error = 'This profile cannot be published yet. See what is missing above.';
      return;
    }
    const status: GuideStatus = mode === 'publish' ? 'published' : mode === 'draft' ? 'draft' : (record?.status ?? 'draft');
    busy = mode;
    error = '';
    try {
      const body = bodyFor(status);
      if (!record) {
        const res = await api.guides.create(body);
        const created = res.data as unknown as AdminGuide;
        if (!created?.id) throw new Error('The server did not return the new guide. Reload the list before trying again.');
        adopt(created);
        void loadEntityOptions('guides', true).catch(() => undefined);
        showToast(status === 'published' ? 'Guide created and published.' : 'Guide saved as a draft.');
        leaving = true;
        await goto(`/admin/guides/${created.id}`, { replaceState: true });
        return;
      }
      if (Object.keys(body).length) {
        const res = await api.guides.update(record.id, body);
        const updated = { ...record, ...(res.data as unknown as Partial<AdminGuide>) } as AdminGuide;
        // The API answers with the saved guide and its computed fields; read it
        // again only if they are missing.
        if (Array.isArray(updated.publish_blockers) && 'visible' in (res.data ?? {})) adopt(updated);
        else await refresh(record.id, updated);
        if ('name' in body || 'status' in body) void loadEntityOptions('guides', true).catch(() => undefined);
      }
      const photoProblem = gallery ? await gallery.saveAll() : '';
      if (photoProblem) {
        error = `The guide is saved. ${photoProblem}`;
        return;
      }
      showToast(mode === 'publish' ? 'Profile published.' : mode === 'draft' ? 'Saved as a draft.' : 'Changes saved.');
    } catch (err) {
      error = errorText(err, 'Could not save. Your edits are still here.');
    } finally {
      busy = '';
    }
  };

  /** Takes the profile off the site. Anything typed and not saved stays on the page. */
  const unpublish = async () => {
    if (!record || busy) return;
    busy = 'unpublish';
    error = '';
    try {
      await api.guides.update(record.id, { status: 'draft' });
      await refresh(record.id, { ...record, status: 'draft', visible: false }, true);
      showToast('Profile unpublished. It is a draft again.');
    } catch (err) {
      error = errorText(err, 'Could not unpublish.');
    } finally {
      busy = '';
    }
  };

  const remove = async () => {
    deleteOpen = false;
    if (!record || busy) return;
    busy = 'delete';
    try {
      await api.guides.remove(record.id);
      void loadEntityOptions('guides', true).catch(() => undefined);
      leaving = true;
      await goto('/admin/guides');
    } catch (err) {
      error = errorText(err, 'Could not delete the guide.');
    } finally {
      busy = '';
    }
  };

  const markFormer = async () => {
    formerOpen = false;
    if (!record || busy) return;
    busy = 'former';
    error = '';
    try {
      const res = await api.guides.markFormer(record.id);
      formerResult = res.data as FormerResult;
      await refresh(record.id, { ...record, status: 'archived' });
      linksVersion += 1;
      showToast('Marked as a former guide.');
      await tick();
      document.getElementById('guide-former')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      error = errorText(err, 'Could not mark this guide as former.');
    } finally {
      busy = '';
    }
  };

  // ── Leaving with unsaved edits ──────────────────────────────────────────
  beforeNavigate(({ cancel, to, type }) => {
    if (leaving || !dirty) return;
    cancel();
    if (type === 'leave') return; // the browser asks on its own
    pendingHref = to?.url ? `${to.url.pathname}${to.url.search}${to.url.hash}` : '/admin/guides';
    discardOpen = true;
  });
  const protectUnload = (event: BeforeUnloadEvent) => {
    if (dirty && !leaving) {
      event.preventDefault();
      event.returnValue = '';
    }
  };
  const discard = async () => {
    discardOpen = false;
    leaving = true;
    await goto(pendingHref || '/admin/guides');
  };

  // ── Small list editors ─────────────────────────────────────────────────
  const toggle = (list: string[], value: string, on: boolean) => (on ? [...new Set([...list, value])] : list.filter((v) => v !== value));

  const addLanguage = (code: string) => {
    const clean = code.trim().toLowerCase();
    if (!clean) return;
    if (!isLanguageCode(clean)) {
      languageProblem = 'Use a two-letter ISO 639-1 code, for example de or sw.';
      return;
    }
    if (!form.languages.includes(clean)) form.languages = [...form.languages, clean];
    languageProblem = '';
    languageCode = '';
    languagePick = '';
  };

  const addCredential = () =>
    (form.other_credentials = [...form.other_credentials, { key: crypto.randomUUID(), title: '', issuer: '', year: '', verified: false }]);
  const removeCredential = (key: string) => (form.other_credentials = form.other_credentials.filter((c) => c.key !== key));

  const addQa = () => (form.qa = [...form.qa, { key: crypto.randomUUID(), question: '', answer: '' }]);
  const removeQa = (key: string) => (form.qa = form.qa.filter((q) => q.key !== key));
  const moveQa = (index: number, delta: number) => {
    const to = index + delta;
    if (to < 0 || to >= form.qa.length) return;
    const next = [...form.qa];
    [next[index], next[to]] = [next[to], next[index]];
    form.qa = next;
  };

  const scrollTo = (section: string) => document.getElementById(`guide-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const card = 'scroll-mt-40 grid min-w-0 gap-4 border border-ink/10 bg-surface p-5 shadow-card sm:p-6';
  const heading = 'text-lg font-bold text-ink';
  const note = 'text-xs leading-5 text-ink/60';
  const box = 'mt-0.5 h-4 w-4 shrink-0 accent-forest';
</script>

<svelte:window on:beforeunload={protectUnload} />

<ToastStack {toasts} on:dismiss={(e) => (toasts = toasts.filter((t) => t.id !== e.detail))} />

<div class="mx-auto grid w-full max-w-[1500px] gap-5">
  <!-- ── Title and actions ─────────────────────────────────────────────── -->
  <header class="sticky -top-4 z-30 border border-ink/10 bg-surface/95 p-4 shadow-card backdrop-blur before:pointer-events-none before:absolute before:inset-x-[-1px] before:bottom-full before:h-4 before:bg-[#f5f6f8] sm:-top-6 sm:p-5 sm:before:h-6 dark:before:bg-[#0b100e]">
    <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div class="min-w-0">
        <a href="/admin/guides" class="inline-flex items-center gap-1 text-xs font-semibold text-ink/60 hover:text-ink">
          <ArrowLeft size={13} /> Admin / Guides
        </a>
        <h1 class="mt-1 truncate text-2xl font-bold text-ink sm:text-3xl">{form.name.trim() || (creating ? 'New guide' : 'Guide')}</h1>
        {#if record}
          <div class="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            <StatusBadge status={record.status} />
            {#if record.visible}
              <span class="font-semibold text-forest">Visible on the site</span>
              <a class="inline-flex items-center gap-1 font-semibold text-ink/65 hover:text-ink" href={`/our-guides/${record.slug}`} target="_blank" rel="noopener noreferrer">View live <ExternalLink size={12} /></a>
            {:else}
              <span class="text-ink/55">Not on the site</span>
            {/if}
          </div>
        {/if}
      </div>

      {#if discardOpen}
        <div role="alert" class="flex flex-wrap items-center gap-3">
          <span class="text-sm font-semibold text-clay">Discard your unsaved edits?</span>
          <AdminButton variant="secondary" on:click={() => (discardOpen = false)}>Keep editing</AdminButton>
          <AdminButton variant="danger" on:click={discard}>Discard edits</AdminButton>
        </div>
      {:else}
        <div class="flex flex-wrap items-center gap-2 sm:gap-3">
          <span role="status" class="mr-1 text-xs font-semibold text-ink/55">
            {busy ? 'Saving…' : dirty ? 'Unsaved changes' : ready ? 'No unsaved changes' : state === 'failed' ? 'Not loaded' : 'Loading…'}
          </span>
          {#if record?.status === 'published'}
            <AdminButton variant="secondary" disabled={!ready || Boolean(busy)} on:click={unpublish}>{busy === 'unpublish' ? 'Unpublishing…' : 'Unpublish'}</AdminButton>
            <AdminButton disabled={!ready || Boolean(busy) || !dirty} on:click={() => save('keep')}>{busy === 'keep' ? 'Saving…' : 'Save changes'}</AdminButton>
          {:else}
            {#if record?.status === 'archived'}
              <AdminButton variant="secondary" disabled={!ready || Boolean(busy) || !dirty} on:click={() => save('keep')}>{busy === 'keep' ? 'Saving…' : 'Save changes'}</AdminButton>
            {/if}
            <AdminButton variant="secondary" disabled={!ready || Boolean(busy) || (!creating && !dirty && record?.status === 'draft')} on:click={() => save('draft')}>
              {busy === 'draft' ? 'Saving…' : 'Save as draft'}
            </AdminButton>
            <AdminButton disabled={!ready || Boolean(busy) || blockers.length > 0} on:click={() => save('publish')}>
              {busy === 'publish' ? 'Publishing…' : 'Publish profile'}
            </AdminButton>
          {/if}
        </div>
      {/if}
    </div>
  </header>

  {#if state === 'loading'}
    <p class="border border-dashed border-ink/20 px-4 py-16 text-center text-sm text-ink/55">Loading the latest copy of this guide…</p>
  {:else if state === 'failed'}
    <div class="flex flex-wrap items-center gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
      {loadError}
      <button type="button" class="font-semibold underline" on:click={load}>Try again</button>
    </div>
  {:else}
    {#if error || issues.length}
      <div role="alert" class="grid gap-1 border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {#if error}<p class="font-semibold">{error}</p>{/if}
        {#if issues.length}
          <ul class="list-disc pl-5">
            {#each issues as issue}<li><button type="button" class="text-left underline-offset-2 hover:underline" on:click={() => reveal(issue)}>{issue.message}</button></li>{/each}
          </ul>
        {/if}
      </div>
    {/if}

    {#if blockers.length && form.status !== 'archived'}
      <section class="grid gap-2 border border-emnel-gold/40 bg-emnel-gold/10 p-4 text-sm text-ink">
        <p class="font-bold">
          {published ? 'The site does not show this profile while:' : 'Before this profile can be published:'}
        </p>
        <ul class="list-disc pl-5 leading-6">
          {#each blockers as blocker}<li>{blocker}</li>{/each}
        </ul>
      </section>
    {:else if published && record && !record.visible && !dirty}
      <section class="grid gap-2 border border-emnel-gold/40 bg-emnel-gold/10 p-4 text-sm text-ink">
        <p class="font-bold">Published, but not shown on the site.</p>
        {#if record.publish_blockers?.length}
          <ul class="list-disc pl-5 leading-6">{#each record.publish_blockers as blocker}<li>{blocker}</li>{/each}</ul>
        {/if}
      </section>
    {/if}

    {#if creating}
      <p class="border border-ink/10 bg-sand/40 px-4 py-3 text-sm text-ink/70">Save the guide once to add photos and link reviews.</p>
    {/if}

    <div class="grid min-w-0 gap-5 lg:grid-cols-[210px_minmax(0,1fr)]">
      <nav aria-label="Guide editor sections" class="hidden lg:block">
        <ul class="sticky top-40 grid gap-0.5 border border-ink/10 bg-surface p-2">
          {#each SECTIONS as section}
            <li>
              <button type="button" class="w-full px-3 py-2 text-left text-sm text-ink/75 hover:bg-black/[0.04] hover:text-ink" on:click={() => scrollTo(section.id)}>{section.label}</button>
            </li>
          {/each}
          {#if record}
            <li><button type="button" class="w-full px-3 py-2 text-left text-sm text-ink/75 hover:bg-black/[0.04] hover:text-ink" on:click={() => scrollTo('former')}>Former guide and deletion</button></li>
          {/if}
        </ul>
      </nav>

      <fieldset class="grid min-w-0 gap-5" disabled={Boolean(busy)}>
        <!-- ── About the guide ─────────────────────────────────────────── -->
        <section id="guide-about" class={card}>
          <h2 class={heading}>About the guide</h2>
          <AdminFormInput label="Full name" name="name" bind:value={form.name} required />

          <div class="grid gap-1.5">
            <label class="text-[13px] font-semibold text-ink/65" for="guide-slug">Page address</label>
            {#if slugLocked}
              <p class="flex h-11 items-center border border-ink/10 bg-sand/40 px-3.5 font-mono text-sm text-ink/75">/our-guides/{form.slug}</p>
              <p class={note}>The address is fixed since the profile was first published, so links to it keep working. Only a super admin or admin can change it.</p>
            {:else}
              <div class="flex h-11 min-w-0 items-center rounded-md border border-ink/15 bg-black/[0.02] focus-within:border-forest focus-within:ring-2 focus-within:ring-forest/20">
                <span class="shrink-0 pl-3.5 font-mono text-sm text-ink/50">/our-guides/</span>
                <input
                  id="guide-slug"
                  name="slug"
                  class="h-full min-w-0 flex-1 bg-transparent pr-3.5 font-mono text-sm text-ink outline-none"
                  bind:value={form.slug}
                  on:input={() => (slugAuto = false)}
                />
              </div>
              {#if everPublished}
                <p class="text-xs font-semibold text-clay">This profile has been published. Changing the address breaks every link to the old one, and there are no redirects.</p>
              {:else if slugAuto}
                <p class={note}>Made from the name until you edit it. It is fixed once the profile is first published.</p>
              {:else}
                <button type="button" class="w-fit text-xs font-semibold text-ink underline underline-offset-4" on:click={() => (slugAuto = true)}>Make it from the name again</button>
              {/if}
            {/if}
            {#if issueFor('slug')}<p class="text-xs font-semibold text-red-700">{issueFor('slug')}</p>{/if}
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <AdminFormInput label="First name" name="first_name" bind:value={form.first_name} placeholder="Used in “Meet …”" />
            <AdminFormInput label="Role" name="role" bind:value={form.role} placeholder="e.g. Safari Guide" />
            <AdminSelect label="Team" name="team" bind:value={form.team} options={[{ label: 'Not set', value: '' }, ...TEAMS]} />
            <AdminFormInput label="Guiding since (year)" name="guiding_since_year" bind:value={form.guiding_since_year} maxLength={4} />
            <AdminSelect label="Based in" name="based_in" bind:value={form.based_in} options={[{ label: 'Not set', value: '' }, ...BASED_IN]} />
            <AdminFormInput label="Base place" name="base_place" bind:value={form.base_place} placeholder="e.g. Arusha" />
          </div>

          <fieldset class="grid gap-2">
            <legend class="text-[13px] font-semibold text-ink/65">Guide types</legend>
            <p class={note}>Safari, mountain and photography guides are shown only with a checked, unexpired licence.</p>
            <div class="flex flex-wrap gap-x-5 gap-y-2">
              {#each GUIDE_TYPES as type}
                <label class="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" class={box} checked={form.guide_types.includes(type.value)} on:change={(e) => (form.guide_types = toggle(form.guide_types, type.value, e.currentTarget.checked))} />
                  {type.label}
                </label>
              {/each}
            </div>
          </fieldset>

          <TagListInput label="Regions" name="regions" bind:value={form.regions} splitCommas placeholder="e.g. Serengeti, Ngorongoro" hint="Parks and regions this guide knows. Press Enter or Add after each." />

          <div class="grid gap-1.5">
            <label class="text-[13px] font-semibold text-ink/65" for="guide-language-pick">Languages</label>
            {#if form.languages.length}
              <ul class="flex flex-wrap gap-1.5">
                {#each form.languages as code (code)}
                  <li class="inline-flex items-center gap-1 rounded-md border border-ink/15 bg-surface px-2 py-1 text-sm text-ink">
                    {languageName(code)} <span class="font-mono text-xs text-ink/45">{code}</span>
                    <button type="button" class="text-ink/50 hover:text-ink" aria-label={`Remove ${languageName(code)}`} on:click={() => (form.languages = form.languages.filter((c) => c !== code))}><X size={14} /></button>
                  </li>
                {/each}
              </ul>
            {/if}
            <div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <select
                id="guide-language-pick"
                class="h-10 rounded-md border border-ink/15 bg-black/[0.02] px-3 text-sm text-ink outline-none focus:border-forest"
                bind:value={languagePick}
                on:change={() => addLanguage(languagePick)}
              >
                <option value="">Add a language…</option>
                {#each COMMON_LANGUAGES.filter((c) => !form.languages.includes(c)) as code}
                  <option value={code}>{languageName(code)}</option>
                {/each}
              </select>
              <div class="flex gap-2">
                <input
                  class="h-10 min-w-0 flex-1 rounded-md border border-ink/15 bg-black/[0.02] px-3 text-sm text-ink outline-none focus:border-forest"
                  placeholder="Other ISO code, e.g. ko"
                  aria-label="Other language, as a two-letter ISO 639-1 code"
                  bind:value={languageCode}
                  maxlength="2"
                  on:keydown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addLanguage(languageCode);
                    }
                  }}
                />
                <button type="button" class="h-10 rounded-md border border-ink/15 bg-surface px-3 text-sm font-semibold text-ink shadow-sm disabled:opacity-50" disabled={!languageCode.trim()} on:click={() => addLanguage(languageCode)}>Add</button>
              </div>
            </div>
            <p class={note}>Stored as ISO codes (en, de, sw…) and shown by name.</p>
            {#if languageProblem}<p class="text-xs font-semibold text-red-700">{languageProblem}</p>{/if}
          </div>

          <AdminTextArea label="Quote (one line in their own words)" name="quote" bind:value={form.quote} rows={2} />
          <AdminTextArea label="Short bio" name="short_bio" bind:value={form.short_bio} rows={3} counter={220} maxLength={220} />
          <p class="-mt-2 {note}">Used on cards and as the page description. Only what the guide or Nelson’s team wrote.</p>

          <div class="grid gap-3 border-t border-ink/10 pt-4">
            <label class="flex items-start gap-2 text-sm text-ink">
              <input type="checkbox" class={box} bind:checked={form.is_family} />
              <span>Part of the Laizer family block</span>
            </label>
            {#if showFamily}
              <div class="grid gap-4 sm:grid-cols-2">
                <AdminFormInput label="Family relation (on /about)" name="family_relation" bind:value={form.family_relation} placeholder="e.g. Nelson’s sister" />
                <AdminFormInput label="Family relation on Our Guides (optional)" name="family_relation_directory" bind:value={form.family_relation_directory} placeholder="Falls back to the relation above" />
              </div>
              <AdminTextArea label="Family card text (optional)" name="family_intro" bind:value={form.family_intro} rows={3} />
              <div class="grid gap-4 sm:grid-cols-2">
                <EntityMultiPicker label="Parents" kind="guides" bind:value={form.parent_ids} exclude={id ? [id] : []} hint="Their children are found from this automatically." />
                <EntityMultiPicker label="Brothers and sisters" kind="guides" bind:value={form.sibling_ids} exclude={id ? [id] : []} hint="Shown both ways; one link is enough." />
              </div>
            {/if}
          </div>

          <div class="grid gap-4 border-t border-ink/10 pt-4 md:grid-cols-2">
            <div class="grid content-start gap-3">
              <MediaPicker label="Portrait" uploadFolder="guides" aspect="aspect-[4/5]" bind:value={form.portrait_url} />
              <AdminFormInput label="Portrait alt text" name="portrait_alt" bind:value={form.portrait_alt} placeholder="Describe the photo" />
            </div>
            <div class="grid content-start gap-3">
              <MediaPicker label="Hero image (optional)" uploadFolder="guides" aspect="aspect-[16/9]" bind:value={form.hero_image_url} />
            </div>
          </div>
        </section>

        <!-- ── Guide licence ───────────────────────────────────────────── -->
        <section id="guide-licence" class={card}>
          <h2 class={heading}>Guide licence</h2>
          <AdminFormInput label="Licence title (exactly as printed)" name="licence_title" bind:value={form.licence_title} />
          <AdminFormInput label="Issued by" name="licence_issuer" bind:value={form.licence_issuer} />
          <div class="grid gap-4 sm:grid-cols-2">
            <AdminFormInput label="Last 4 digits shown" name="licence_last4" bind:value={form.licence_last4} maxLength={4} />
            <AdminFormInput label="Valid until" name="licence_expiry" type="date" bind:value={form.licence_expiry} />
          </div>
          <p class={note}>Only the last 4 characters of the licence number are kept. Do not enter the full number, and do not upload a scan. Changing the number, title, issuer or date clears the check.</p>
          {#if form.licence_expiry && expiryDays !== null && expiryDays < 0}
            <p class="flex items-center gap-1.5 text-sm font-semibold text-clay"><TriangleAlert size={15} />This licence expired on {longDate(form.licence_expiry)}.</p>
          {:else if form.licence_expiry && expiryDays !== null && expiryDays <= 30}
            <p class="flex items-center gap-1.5 text-sm font-semibold text-clay"><TriangleAlert size={15} />Licence expires in {expiryDays === 1 ? '1 day' : `${expiryDays} days`}.</p>
          {/if}

          <div class="grid gap-1.5 bg-sand/40 p-3.5">
            {#if canVerify}
              <label class="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" class={box} name="licence_verified" bind:checked={form.licence_verified} />
                <span>Checked against the original (shows the verified line)</span>
              </label>
            {:else}
              <p class="text-sm text-ink">
                {#if form.licence_verified}Checked against the original.{:else}Not checked against the original yet.{/if}
                <span class="text-ink/60">Only a super admin or admin can mark it.</span>
              </p>
            {/if}
            {#if savedForm.licence_verified && !licenceChanged}
              <p class={note}>
                Checked{#if record?.licence_verified_by_name} by {record.licence_verified_by_name}{/if}{#if record?.licence_verified_on} on {longDate(record.licence_verified_on)}{/if}.
              </p>
            {/if}
            {#if licenceChanged && savedForm.licence_verified && !form.licence_verified}
              <p class="text-xs font-semibold text-clay">Your changes to the licence clear the check when you save.</p>
            {/if}
            {#if canVerify && form.licence_verified && (!savedForm.licence_verified || licenceChanged)}
              <p class={note}>Your name and today’s date are recorded when you save.</p>
            {/if}
          </div>

          <div class="grid gap-3 border-t border-ink/10 pt-4 md:grid-cols-2">
            <div class="grid content-start gap-2">
              <MediaPicker label="Public licence image (optional)" uploadFolder="guides" aspect="aspect-[4/3]" fit="object-contain" bind:value={form.licence_public_image_url} />
              <p class="text-xs font-semibold text-clay">Only upload a copy with the home address and ID numbers blurred.</p>
            </div>
            <div class="grid content-start gap-2">
              <label class="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" class={box} bind:checked={form.show_licence_button} />
                <span>Show “View licence” button on the profile</span>
              </label>
              <p class={note}>It appears only while the licence is checked and unexpired, and the guide’s consent covers the licence.</p>
            </div>
          </div>

          <div class="grid gap-3 border-t border-ink/10 pt-4">
            <div>
              <p class="text-[13px] font-semibold text-ink/65">Other credentials</p>
              <p class={note}>Only qualifications we have seen the certificate for are shown.</p>
            </div>
            {#each form.other_credentials as credential (credential.key)}
              <div class="grid gap-3 border border-ink/10 p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_90px_auto_auto] sm:items-end">
                <AdminFormInput label="Title" name="other_credentials" bind:value={credential.title} />
                <AdminFormInput label="Issued by" name="credential_issuer" bind:value={credential.issuer} />
                <AdminFormInput label="Year" name="credential_year" bind:value={credential.year} maxLength={4} />
                <label class="flex h-11 items-center gap-2 text-sm text-ink">
                  <input type="checkbox" class={box} bind:checked={credential.verified} /> Certificate seen
                </label>
                <button type="button" class="grid h-11 w-11 place-items-center text-red-700 hover:bg-red-50" aria-label="Remove this credential" on:click={() => removeCredential(credential.key)}><Trash2 size={15} /></button>
              </div>
            {/each}
            <button type="button" class="inline-flex h-9 w-fit items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 text-sm font-semibold text-ink shadow-sm hover:bg-black/[0.02]" on:click={addCredential}>
              <Plus size={14} /> Add a credential
            </button>
          </div>
        </section>

        <!-- ── Gallery ─────────────────────────────────────────────────── -->
        <section id="guide-gallery" class={card}>
          <h2 class={heading}>Gallery</h2>
          {#if record}
            {#key `${record.id}:${linksVersion}`}
              <GuideGallery bind:this={gallery} bind:dirty={galleryDirty} guideId={record.id} disabled={Boolean(busy)} on:toast={(e) => showToast(e.detail.message, e.detail.type)} />
            {/key}
          {:else}
            <p class="text-sm text-ink/60">Save the guide first, then add photos here.</p>
          {/if}
        </section>

        <!-- ── Linked guest reviews ────────────────────────────────────── -->
        <section id="guide-reviews" class={card}>
          <h2 class={heading}>Linked guest reviews</h2>
          {#if record}
            {#key `${record.id}:${linksVersion}`}
              <GuideReviews guideId={record.id} disabled={Boolean(busy)} on:toast={(e) => showToast(e.detail.message, e.detail.type)} />
            {/key}
          {:else}
            <p class="text-sm text-ink/60">Save the guide first, then link reviews here.</p>
          {/if}
        </section>

        <!-- ── Introduction film ───────────────────────────────────────── -->
        <section id="guide-film" class={card}>
          <h2 class={heading}>Introduction film</h2>
          <p class={note}>Shown only when the guide’s consent covers the film. Write the title and description in Emnel’s own words; never copy them from YouTube.</p>
          <AdminFormInput label="YouTube link" name="intro_video_url" bind:value={form.intro_video_url} placeholder="https://www.youtube.com/watch?v=…" />
          {#if form.intro_video_url.trim()}
            <p class={videoId ? note : 'text-xs font-semibold text-red-700'}>{videoId ? `Video ID ${videoId}` : 'This is not a YouTube link the site can read.'}</p>
          {/if}
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="grid gap-1">
              <AdminFormInput label="Upload date (as shown on YouTube)" name="intro_video_upload_date" type="date" bind:value={form.intro_video_upload_date} />
              {#if issueFor('intro_video_upload_date')}<p class="text-xs font-semibold text-red-700">{issueFor('intro_video_upload_date')}</p>{/if}
            </div>
            <div class="grid gap-1">
              <AdminFormInput label="Length (m:ss or h:mm:ss)" name="intro_video_length" bind:value={form.intro_video_length} placeholder="2:33" />
              {#if form.intro_video_length.trim()}
                <p class={videoIso ? note : 'text-xs font-semibold text-red-700'}>{videoIso ? `Stored as ${videoIso}` : 'Use m:ss or h:mm:ss, for example 12:47 or 1:02:05.'}</p>
              {:else if issueFor('intro_video_length')}
                <p class="text-xs font-semibold text-red-700">{issueFor('intro_video_length')}</p>
              {/if}
            </div>
          </div>
          {#if form.intro_video_url.trim()}<p class={note}>The upload date and length are required with a film. Read them from the video’s YouTube page; never guess.</p>{/if}
          <AdminFormInput label="Title" name="intro_video_title" bind:value={form.intro_video_title} />
          <AdminTextArea label="Description" name="intro_video_description" bind:value={form.intro_video_description} rows={3} />
          <AdminTextArea label="Transcript (optional, word for word)" name="intro_video_transcript" bind:value={form.intro_video_transcript} rows={6} />
          <div class="max-w-md">
            <MediaPicker label="Poster (optional)" uploadFolder="guides" aspect="aspect-[16/9]" bind:value={form.intro_video_poster_url} />
          </div>
        </section>

        <!-- ── Story ───────────────────────────────────────────────────── -->
        <section id="guide-story" class={card}>
          <h2 class={heading}>Story</h2>
          <RichTextEditor label="Story (from the questionnaire)" basic allowPageHeading={false} uploadFolder="guides" minHeight="260px" placeholder="" selfPath={form.slug ? `/our-guides/${form.slug}` : ''} bind:value={form.story} />
        </section>

        <!-- ── A day they still talk about ────────────────────────────── -->
        <section id="guide-day" class={card}>
          <h2 class={heading}>A day they still talk about</h2>
          <RichTextEditor label="A day they still talk about" basic allowPageHeading={false} uploadFolder="guides" minHeight="200px" placeholder="" selfPath={form.slug ? `/our-guides/${form.slug}` : ''} bind:value={form.signature_moment} />
        </section>

        <!-- ── Q&A ─────────────────────────────────────────────────────── -->
        <section id="guide-qa" class={card}>
          <h2 class={heading}>Q&amp;A</h2>
          {#each form.qa as item, index (item.key)}
            <div class="grid gap-3 border border-ink/10 p-3.5">
              <AdminFormInput label="Question" name="qa" bind:value={item.question} />
              <AdminTextArea label="Answer" name="qa_answer" bind:value={item.answer} rows={3} />
              <div class="flex gap-1">
                <button type="button" class="grid h-9 w-9 place-items-center border border-ink/15 disabled:opacity-40" aria-label="Move up" disabled={index === 0} on:click={() => moveQa(index, -1)}><ArrowUp size={14} /></button>
                <button type="button" class="grid h-9 w-9 place-items-center border border-ink/15 disabled:opacity-40" aria-label="Move down" disabled={index === form.qa.length - 1} on:click={() => moveQa(index, 1)}><ArrowDown size={14} /></button>
                <button type="button" class="ml-auto inline-flex h-9 items-center gap-1 px-2 text-xs font-semibold text-red-700 hover:bg-red-50" on:click={() => removeQa(item.key)}><Trash2 size={13} />Remove</button>
              </div>
            </div>
          {:else}
            <p class="text-sm text-ink/60">No questions yet.</p>
          {/each}
          <button type="button" class="inline-flex h-9 w-fit items-center gap-1.5 rounded-md border border-ink/15 bg-surface px-3 text-sm font-semibold text-ink shadow-sm hover:bg-black/[0.02]" on:click={addQa}>
            <Plus size={14} /> Add a question
          </button>
        </section>

        <!-- ── Places and safaris ──────────────────────────────────────── -->
        <section id="guide-places" class={card}>
          <h2 class={heading}>Places and safaris</h2>
          <EntityMultiPicker label="Tours this guide often leads" kind="tours" bind:value={form.related_tour_ids} />
          <EntityMultiPicker label="Destinations" kind="destinations" bind:value={form.related_destination_ids} />
        </section>

        <!-- ── Consent ─────────────────────────────────────────────────── -->
        <section id="guide-consent" class={card}>
          <h2 class={heading}>Consent</h2>
          <p class={note}>The guide’s own agreement to be published, and to what. Nothing outside it is shown on the site.</p>
          <div class="max-w-xs">
            <AdminFormInput label="Date the guide agreed" name="publication_consent_on" type="date" bind:value={form.publication_consent_on} />
          </div>
          <fieldset class="grid gap-2">
            <legend class="text-[13px] font-semibold text-ink/65">The guide agreed to show</legend>
            <div class="flex flex-wrap gap-x-5 gap-y-2">
              {#each CONSENT_SCOPES as scope}
                <label class="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" class={box} checked={form.consent_scope.includes(scope.value)} on:change={(e) => (form.consent_scope = toggle(form.consent_scope, scope.value, e.currentTarget.checked))} />
                  {scope.label}
                </label>
              {/each}
            </div>
          </fieldset>
          <AdminTextArea label="Note (not shown on the site)" name="consent_note" bind:value={form.consent_note} rows={2} placeholder="e.g. signed form kept in the office" />
          <p class={note}>
            {#if consentChanged}
              Your name is recorded as the person who recorded consent when you save.
            {:else if record?.consent_recorded_by_name}
              Recorded by {record.consent_recorded_by_name}.
            {:else if record?.consent_recorded_by}
              Recorded by an admin user.
            {:else}
              No consent recorded yet.
            {/if}
          </p>
        </section>

        <!-- ── Links ───────────────────────────────────────────────────── -->
        <section id="guide-links" class={card}>
          <h2 class={heading}>Links</h2>
          <TagListInput
            label="The guide elsewhere"
            name="same_as"
            type="url"
            bind:value={form.same_as}
            placeholder="https://"
            hint="LinkedIn, Instagram or a public registry. Shown only when the guide’s consent covers social links."
            check={(entry) => (isWebUrl(entry) ? '' : 'Enter a full web address starting with https://')}
          />
        </section>

        <!-- ── Page ────────────────────────────────────────────────────── -->
        <section id="guide-page" class={card}>
          <h2 class={heading}>Page</h2>
          <AdminFormInput label="SEO title" name="seo_title" bind:value={form.seo_title} counter={60} placeholder="Falls back to the name and role" />
          <AdminTextArea label="SEO description" name="seo_description" bind:value={form.seo_description} rows={2} counter={160} placeholder="Falls back to the short bio" />
          <div class="grid gap-4 sm:grid-cols-3">
            <AdminFormInput label="Display order" name="display_order" type="number" bind:value={form.display_order} />
            <AdminFormInput label="Last reviewed" name="last_reviewed" type="date" bind:value={form.last_reviewed} />
            <label class="flex items-center gap-2 pt-6 text-sm text-ink">
              <input type="checkbox" class={box} bind:checked={form.is_featured} /> Featured
            </label>
          </div>
        </section>

        <!-- ── Former guide and deletion ───────────────────────────────── -->
        {#if record}
          <section id="guide-former" class={card}>
            <h2 class={heading}>Former guide and deletion</h2>
            {#if formerResult}
              <div class="grid gap-2 border border-ink/10 bg-sand/40 p-4 text-sm text-ink">
                <p class="font-semibold">Marked as a former guide. The profile is archived and its licence details are cleared.</p>
                <p class="text-ink/70">{unlinkedText ? `Unlinked from ${unlinkedText}.` : 'They were not linked to any review, photo, post or family member.'}</p>
                {#if formerResult.mentions?.length}
                  <p class="font-semibold">These texts still name them. Edit each one:</p>
                  <ul class="grid gap-1.5">
                    {#each formerResult.mentions as mention}
                      <li class="flex flex-wrap items-baseline gap-x-2 border-b border-ink/[0.07] pb-1.5 last:border-0">
                        <span class="font-semibold">{mentionTable(mention.table)}</span>
                        <span class="text-ink/70">{mention.label || mention.id}</span>
                        <span class="text-xs text-ink/50">field {mention.column}</span>
                        {#if mentionHref(mention.table, mention.id)}
                          <a class="text-xs font-semibold text-ink underline underline-offset-4" href={mentionHref(mention.table, mention.id)} target="_blank" rel="noopener">Open</a>
                        {/if}
                      </li>
                    {/each}
                  </ul>
                {:else}
                  <p class="text-ink/70">No other text names them.</p>
                {/if}
              </div>
            {/if}
            <div class="grid gap-4 md:grid-cols-2">
              {#if isAdminRole(role) && record.status !== 'archived'}
                <div class="grid content-start gap-2 border border-ink/10 p-4">
                  <p class="text-sm font-semibold text-ink">Mark as former guide</p>
                  <p class={note}>For someone who no longer guides with Emnel. Unlinks them everywhere and archives the profile.</p>
                  <AdminButton variant="danger" className="w-fit" disabled={Boolean(busy) || dirty} on:click={() => (formerOpen = true)}>
                    <UserX size={15} /> Mark as former guide
                  </AdminButton>
                  {#if dirty}<p class={note}>Save or discard your changes first.</p>{/if}
                </div>
              {/if}
              <div class="grid content-start gap-2 border border-ink/10 p-4">
                <p class="text-sm font-semibold text-ink">Delete this guide</p>
                <p class={note}>Removes the profile from the CMS and the site.</p>
                <AdminButton variant="danger" className="w-fit" disabled={Boolean(busy)} on:click={() => (deleteOpen = true)}>
                  <Trash2 size={15} /> Delete
                </AdminButton>
              </div>
            </div>
          </section>
        {/if}
      </fieldset>
    </div>
  {/if}
</div>

<ConfirmModal
  open={deleteOpen}
  title={`Delete ${record?.name ?? 'this guide'}?`}
  message="The profile leaves the CMS and the site. Reviews, photos and posts linked to this guide are kept. Unsaved edits on this page are lost."
  on:cancel={() => (deleteOpen = false)}
  on:confirm={remove}
/>

<ConfirmModal
  open={formerOpen}
  title={`Mark ${record?.name ?? 'this guide'} as a former guide?`}
  message="This unlinks them everywhere: from every guest review and film, gallery photo and blog post, and from other guides’ family links. Their licence details are cleared and the profile is archived. Afterwards you get a list of texts that still name them, to edit by hand. It cannot be undone from here."
  on:cancel={() => (formerOpen = false)}
  on:confirm={markFormer}
/>
