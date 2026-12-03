<script lang="ts">
  /**
   * The site's error page. For a missing page it never dead-ends: it offers the
   * real pages closest to the address that was asked for (an old link, a typo,
   * an address a chatbot made up), then the main hubs. The status stays a real
   * 404 — SvelteKit sets it — so search engines drop the dead address.
   */
  import { onMount } from 'svelte';
  import { ArrowRight } from '@lucide/svelte';
  import { page } from '$app/stores';
  import { t, lh } from '$lib/i18n/ui';
  import { KIND_LABEL, loadSitePages, rankSuggestions, type SitePage } from '$lib/siteIndex';

  $: status = $page.status;
  $: notFound = status === 404;

  $: HUBS = [
    { label: $t('error_page.hub_safaris'), href: '/tours' },
    { label: $t('nav.travel_styles'), href: '/travel-styles' },
    { label: $t('nav.destinations'), href: '/destinations' },
    { label: $t('error_page.hub_accommodation'), href: '/accommodation' },
    { label: $t('error_page.hub_plan'), href: '/plan-my-trip' }
  ];

  let suggestions: SitePage[] = [];
  let looked = false;
  onMount(async () => {
    if ($page.status !== 404) return;
    try {
      const { pages } = await loadSitePages(fetch);
      suggestions = rankSuggestions($page.url.pathname, pages, 4);
    } catch {
      suggestions = [];
    } finally {
      looked = true;
    }
  });
</script>

<svelte:head>
  <title>{notFound ? $t('error_page.title_not_found') : $t('error_page.title_error')} | Emnel Adventures</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<section class="bg-canvas py-20 md:py-28">
  <div class="container-shell grid gap-12 lg:grid-cols-12 lg:gap-16">
    <div class="lg:col-span-5">
      <p class="eyebrow text-clay">{notFound ? $t('error_page.code_404') : $t('error_page.code_n', { status })}</p>
      <h1 class="type-h1 mt-4 text-heading">
        {notFound ? $t('error_page.h_not_found') : $t('error_page.h_error')}
      </h1>
      <p class="type-lead mt-6 max-w-[48ch] text-ink/70">
        {#if notFound}
          {$t('error_page.lead_not_found')}
        {:else}
          {$t('error_page.lead_error')}
        {/if}
      </p>
      <a class="mt-9 inline-flex h-12 items-center gap-2 bg-deep-green px-7 text-sm font-semibold text-white transition hover:bg-forest" href={$lh('/')}>
        {$t('error_page.back_home')} <ArrowRight size={16} />
      </a>
    </div>

    <div class="lg:col-span-7">
      {#if notFound && suggestions.length}
        <p class="eyebrow text-heading">{$t('error_page.did_you_mean')}</p>
        <ul class="mt-4 divide-y divide-ink/10 border-y border-ink/10">
          {#each suggestions as s (s.href)}
            <li>
              <a class="group flex items-center justify-between gap-6 py-5 transition hover:bg-linen/40" href={$lh(s.href)}>
                <span class="min-w-0">
                  <span class="eyebrow block text-clay">{KIND_LABEL[s.kind]}</span>
                  <span class="mt-1 block truncate font-serif text-[22px] leading-snug text-heading">{s.title}</span>
                </span>
                <ArrowRight size={18} class="shrink-0 text-ink/30 transition group-hover:translate-x-0.5 group-hover:text-deep-green" />
              </a>
            </li>
          {/each}
        </ul>
      {:else if notFound && !looked}
        <p class="border-y border-ink/10 py-8 text-sm text-ink/50">{$t('error_page.looking')}</p>
      {/if}

      <p class={`eyebrow text-heading ${notFound && (suggestions.length || !looked) ? 'mt-12' : ''}`}>{$t('error_page.main_sections')}</p>
      <ul class="mt-4 flex flex-wrap gap-x-7 gap-y-3">
        {#each HUBS as hub (hub.href)}
          <li>
            <a class="inline-flex items-center gap-1.5 border-b border-deep-green/30 pb-0.5 text-sm font-semibold text-deep-green transition hover:border-deep-green" href={$lh(hub.href)}>
              {hub.label} <ArrowRight size={14} />
            </a>
          </li>
        {/each}
      </ul>
    </div>
  </div>
</section>
