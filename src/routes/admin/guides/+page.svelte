<script lang="ts">
  /**
   * Admin › Guides: every guide with what the site needs to show them (portrait,
   * consent, a checked licence for field guides), and the one switch that puts
   * Our Guides live. Every figure comes from GET /api/guides/admin; the server
   * decides what blocks publishing and going live, this page only says it.
   */
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { Edit, IdCard, Plus, Search } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { imgUrl } from '$lib/img';
  import AdminButton from '$lib/components/admin/AdminButton.svelte';
  import AdminEmptyState from '$lib/components/admin/AdminEmptyState.svelte';
  import AdminPageHeader from '$lib/components/admin/AdminPageHeader.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';
  import StatusBadge from '$lib/components/admin/StatusBadge.svelte';
  import ToastStack from '$lib/components/admin/ToastStack.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import { adminRole, isAdminRole, licenceStateText, longDate, teamLabel, type AdminGuide, type GuidesAdminList } from './guideForm';

  type Toast = { id: string; message: string; type: 'error' | 'success' };

  let items: AdminGuide[] = [];
  let live = false;
  let goLiveBlockers: string[] = [];
  let loading = true;
  let error = '';
  let role = '';
  let search = '';
  let confirmOpen = false;
  let switching = false;
  let goLiveError = '';
  let toasts: Toast[] = [];

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    toasts = [{ id, message, type }, ...toasts].slice(0, 4);
    setTimeout(() => (toasts = toasts.filter((t) => t.id !== id)), 4000);
  };

  const load = async () => {
    loading = true;
    error = '';
    try {
      const res = await api.guides.list();
      const data = res.data as unknown as GuidesAdminList;
      items = data?.items ?? [];
      live = Boolean(data?.live);
      goLiveBlockers = data?.go_live_blockers ?? [];
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to load the guides.';
    } finally {
      loading = false;
    }
  };

  onMount(() => {
    role = adminRole();
    void load();
  });

  $: needle = search.trim().toLowerCase();
  $: shown = [...items]
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0) || a.name.localeCompare(b.name))
    .filter((g) => !needle || `${g.name} ${g.role ?? ''} ${teamLabel(g.team)}`.toLowerCase().includes(needle));
  $: canSwitch = isAdminRole(role);

  const switchLive = async () => {
    confirmOpen = false;
    switching = true;
    goLiveError = '';
    try {
      const res = await api.guides.goLive(!live);
      live = Boolean(res.data?.live);
      goLiveBlockers = res.data?.go_live_blockers ?? [];
      showToast(live ? 'Our Guides is live.' : 'Our Guides is off the site.');
    } catch (err) {
      goLiveError = err instanceof Error ? err.message : 'The switch was refused.';
      void load();
    } finally {
      switching = false;
    }
  };

  const licenceTone = (g: AdminGuide) =>
    g.licence_state === 'expired' ? 'text-clay' : g.licence_state === 'expiring' ? 'text-amber-700' : g.licence_state === 'ok' ? 'text-forest' : 'text-ink/55';

  const initials = (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
</script>

<svelte:head><title>Guides | Emnel CMS</title></svelte:head>

<ToastStack {toasts} on:dismiss={(e) => (toasts = toasts.filter((t) => t.id !== e.detail))} />

<div class="mx-auto grid w-full max-w-[1500px] gap-6">
  <AdminPageHeader
    eyebrow="Content Management"
    title="Guides"
    description="The people who lead Emnel’s journeys: profiles on /our-guides and the team on /about. A guide is shown only with a portrait and their recorded consent; safari, mountain and photography guides also need a checked, unexpired licence."
    actionLabel="New guide"
    actionIcon={Plus}
    on:action={() => goto('/admin/guides/new')}
  />

  <!-- ── Go live ──────────────────────────────────────────────────────── -->
  {#if !loading && !error}
    <section class="grid gap-3 border border-ink/10 bg-surface p-5 shadow-card sm:p-6">
      <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div class="max-w-3xl">
          <h2 class="text-lg font-bold text-ink">Go live</h2>
          {#if live}
            <p class="mt-1 text-sm leading-6 text-ink/70">
              <span class="font-semibold text-forest">Our Guides is live.</span>
              /about reads its team from the published guides, and Our Guides is in the site menu and the sitemap.
            </p>
          {:else}
            <p class="mt-1 text-sm leading-6 text-ink/70">
              <span class="font-semibold text-ink">Our Guides is not live yet.</span>
              /about keeps its current team list, and Our Guides stays out of the menu and the sitemap; its pages ask search engines not to index them.
            </p>
          {/if}
        </div>
        {#if canSwitch}
          <AdminButton variant={live ? 'secondary' : 'primary'} className="shrink-0" disabled={switching || (!live && goLiveBlockers.length > 0)} on:click={() => (confirmOpen = true)}>
            {switching ? 'Switching…' : live ? 'Take Our Guides off the site' : 'Go live'}
          </AdminButton>
        {/if}
      </div>
      {#if !live && goLiveBlockers.length}
        <div class="grid gap-1.5 border border-emnel-gold/40 bg-emnel-gold/10 p-3.5 text-sm text-ink">
          <p class="font-semibold">Before Our Guides can go live:</p>
          <ul class="list-disc pl-5 leading-6">
            {#each goLiveBlockers as blocker}<li>{blocker}</li>{/each}
          </ul>
        </div>
      {:else if !live}
        <p class="text-sm text-ink/70">Everything needed to go live is in place.</p>
      {/if}
      {#if goLiveError}<p class="border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{goLiveError}</p>{/if}
      {#if !canSwitch}<p class="text-xs text-ink/55">Only a super admin or admin can switch this.</p>{/if}
    </section>
  {/if}

  {#if loading}
    <LoadingState message="Loading guides..." />
  {:else if error}
    <ErrorState message={error} />
  {:else if items.length === 0}
    <AdminEmptyState title="No guides yet" message="Add the first guide profile." actionLabel="New guide" icon={IdCard} on:action={() => goto('/admin/guides/new')} />
  {:else}
    <label class="flex h-11 max-w-md items-center gap-2 border border-ink/10 bg-surface px-3 shadow-sm focus-within:border-forest/45">
      <Search size={16} class="text-ink/45" />
      <input class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink/35" type="search" bind:value={search} placeholder="Search by name, role or team" aria-label="Search guides" />
    </label>

    <div class="overflow-hidden border border-ink/10 bg-surface shadow-[0_18px_50px_rgba(28,26,22,0.06)]">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[980px] text-sm">
          <thead class="bg-sand/70 text-left text-xs text-ink/60">
            <tr>
              <th class="px-4 py-3 font-semibold">Guide</th>
              <th class="px-4 py-3 font-semibold">Team</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 font-semibold">Licence</th>
              <th class="px-4 py-3 font-semibold">On the site</th>
              <th class="px-4 py-3 font-semibold">Still needed to publish</th>
              <th class="px-4 py-3 text-right font-semibold"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-ink/10">
            {#each shown as guide (guide.id)}
              <tr class="align-top transition hover:bg-sand/25">
                <td class="px-4 py-3.5">
                  <a class="flex min-w-0 items-center gap-3" href={`/admin/guides/${guide.id}`}>
                    {#if guide.portrait_url}
                      <img class="h-12 w-12 shrink-0 bg-sand/40 object-cover" src={imgUrl(guide.portrait_url, 120)} alt={guide.portrait_alt || guide.name} loading="lazy" />
                    {:else}
                      <span class="grid h-12 w-12 shrink-0 place-items-center bg-forest/10 text-sm font-bold text-forest" title="No portrait">{initials(guide.name)}</span>
                    {/if}
                    <span class="min-w-0">
                      <span class="block font-semibold text-ink">{guide.name}</span>
                      <span class="block text-xs text-ink/60">{guide.role || 'No role yet'}</span>
                    </span>
                  </a>
                </td>
                <td class="px-4 py-3.5 text-ink/70">{teamLabel(guide.team) || '—'}</td>
                <td class="px-4 py-3.5"><StatusBadge status={guide.status} /></td>
                <td class="px-4 py-3.5">
                  <span class="font-semibold {licenceTone(guide)}">{licenceStateText(guide.licence_state, guide.licence_expiry)}</span>
                  {#if guide.licence_expiry && (guide.licence_state === 'expiring' || guide.licence_state === 'expired')}
                    <span class="block text-xs text-ink/55">{guide.licence_state === 'expired' ? 'Expired' : 'Valid until'} {longDate(guide.licence_expiry)}</span>
                  {/if}
                </td>
                <td class="px-4 py-3.5">
                  {#if guide.visible}
                    <a class="font-semibold text-ink underline underline-offset-4" href={`/our-guides/${guide.slug}`} target="_blank" rel="noopener noreferrer">Visible</a>
                  {:else}
                    <span class="text-ink/55">Not shown</span>
                  {/if}
                </td>
                <td class="max-w-[360px] px-4 py-3.5">
                  {#if guide.publish_blockers?.length && !(guide.status === 'published' && guide.visible)}
                    <ul class="grid gap-0.5 text-xs leading-5 text-ink/75">
                      {#each guide.publish_blockers as blocker}<li>{blocker}</li>{/each}
                    </ul>
                  {:else if guide.status === 'published'}
                    <span class="text-xs text-ink/50">—</span>
                  {:else}
                    <span class="text-xs font-semibold text-forest">Ready to publish</span>
                  {/if}
                </td>
                <td class="px-4 py-3.5 text-right">
                  <a class="inline-flex h-9 items-center gap-1.5 border border-ink/10 bg-surface px-3 text-xs font-semibold text-ink shadow-sm transition hover:bg-sand/70" href={`/admin/guides/${guide.id}`}>
                    <Edit size={13} />Edit
                  </a>
                </td>
              </tr>
            {:else}
              <tr><td colspan="7" class="px-4 py-8 text-center text-sm text-ink/55">No guide matches “{search}”.</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  {/if}
</div>

<ConfirmModal
  open={confirmOpen}
  title={live ? 'Take Our Guides off the site?' : 'Put Our Guides live?'}
  message={live
    ? 'Three things change at once: /about goes back to its current team list, Our Guides leaves the site menu, and its pages leave the sitemap (they stay reachable but ask search engines not to index them). The profiles themselves are not changed.'
    : 'Three things change at once: the team on /about becomes exactly the published guides (anyone not published will not appear there), Our Guides appears in the site menu, and its pages are added to the sitemap and may be indexed by search engines.'}
  on:cancel={() => (confirmOpen = false)}
  on:confirm={switchLive}
/>
