<script lang="ts">
  import { ArrowRight, Check, Sparkles } from '@lucide/svelte';
  import { browser } from '$app/environment';
  import { page } from '$app/stores';
  import { api } from '$lib/api/client';
  import { thumbUrl } from '$lib/img';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import TourCardRich from '$lib/components/public/TourCardRich.svelte';
  import { breadcrumbLd, faqLd, faqPairs } from '$lib/seo';
  import { ownedFaqs } from '$lib/faqEntities';
  import { canonicalHref } from '$lib/redirects';
  import FAQAccordion from '$lib/components/public/FAQAccordion.svelte';
  import type { Tour } from '$lib/types';
  import { t, lh } from '$lib/i18n/ui';
  import type { PageData } from './$types';

  // The experiences index now lives at its own address; link there directly.
  const allExperiences = canonicalHref('/experiences');

  export let data: PageData;

  $: origin = $page.url.origin;

  // The category arrives from +page.ts, so the page is server-rendered; the
  // fetch below only fills it in when that lookup could not reach the API.
  let exp: Record<string, unknown> | null = data.category;
  let tours: Tour[] = [];
  let loading = !exp;

  const load = async (slug: string, seeded: Record<string, unknown> | null) => {
    loading = !seeded;
    exp = seeded;
    tours = [];
    try {
      if (!exp) exp = (await api.categories.get(slug)).data;
      if (exp?.id) {
        const res = await api.tours.list({ category_id: String(exp.id), status: 'published', limit: 6 });
        tours = res.data.items ?? [];
      }
    } catch {
      exp = seeded;
    } finally {
      loading = false;
    }
  };

  $: expName = exp ? String(exp.name ?? exp.title ?? '').trim() : '';
  $: expDescription = exp ? String(exp.short_description ?? exp.description ?? '').trim() : '';
  $: slug = $page.params.slug ?? '';
  $: if (browser && slug) void load(slug, data.category);
  // Enrichment (who it's for / fitness / highlights) comes only from the CMS
  // category — the block hides when the category has not been given that copy.
  $: info = (() => {
    const w = exp?.who_its_for;
    const f = exp?.fitness;
    const h = exp?.highlights;
    if (!w && !(Array.isArray(h) && h.length)) return null;
    return {
      whoItsFor: w ? String(w) : '',
      fitness: f ? String(f) : undefined,
      highlights: Array.isArray(h) ? h.map(String) : []
    };
  })();
  $: name = exp ? String(exp.name ?? slug) : slug;
  $: image = exp ? String(exp.image_url ?? '') : '';
  $: faqs = data.faqs ?? [];
  // Marked up here: the questions attached to this category. Its tours show them
  // too, but the markup belongs to the page that owns them (ownedFaqs).
  $: ownFaqPairs = faqPairs(ownedFaqs(faqs, { type: 'tour_categories', id: exp?.id ? String(exp.id) : null }));
</script>

{#if loading}
  <section class="container-shell py-20"><LoadingState message={$t('experience_page.loading')} /></section>
{:else if exp}
  <JsonLd data={breadcrumbLd(origin, [{ name: 'Home', path: '/' }, { name: 'Experiences', path: allExperiences }, { name, path: `/experiences/${slug}` }])} />
  {#if ownFaqPairs.length}<JsonLd data={faqLd(ownFaqPairs)} />{/if}
  <section class="relative overflow-hidden bg-deep-green text-white">
    {#if image}
      <ResponsiveImage imgClass="absolute inset-0 h-full w-full object-cover opacity-45" src={image} fallbackSrc={thumbUrl(exp, 'image_url')} alt={name} sizes="100vw" eager priority />
    {/if}
    <div class="absolute inset-0 bg-gradient-to-t from-deep-green via-deep-green/80 to-deep-green/40"></div>
    <div class="container-shell relative py-14 md:py-20">
      <nav class="mb-5 flex items-center gap-2 text-sm text-white/70">
        <a class="font-medium transition hover:text-white" href={$lh(allExperiences)}>{$t('nav.experiences')}</a>
        <span class="text-white/30">/</span>
        <span class="font-medium text-white">{name}</span>
      </nav>
      <h1 class="type-h1 max-w-3xl">{name}</h1>
      {#if exp.description}<p class="type-lead mt-4 max-w-2xl text-white/85">{String(exp.description)}</p>{/if}
      <div class="mt-6 flex flex-wrap gap-3">
        <a class="inline-flex h-12 items-center gap-2 rounded-xl bg-emnel-gold px-6 font-bold text-heading transition hover:brightness-105" href={$lh(`/plan-my-trip?experience=${slug}`)}>
          <Sparkles size={18} /> {$t('experience_page.plan_trip', { name })}
        </a>
        <a class="inline-flex h-12 items-center gap-2 rounded-xl border border-white/30 px-6 font-semibold text-white transition hover:bg-surface/10" href={$lh(`/tours?experience=${slug}`)}>
          {$t('experience_page.see_tours', { name })} <ArrowRight size={18} />
        </a>
      </div>
    </div>
  </section>

  <section class="container-shell py-12 md:py-16">
    {#if info}
      <div class="grid gap-6 md:grid-cols-[1fr_1fr]">
        <div class="rounded-2xl border border-ink/10 bg-surface p-6 shadow-soft">
          <p class="eyebrow text-clay">{$t('experience_page.who_its_for')}</p>
          <p class="mt-2 text-base leading-[1.75] text-ink/75">{info.whoItsFor}</p>
          {#if info.fitness}
            <p class="mt-4 inline-flex items-center gap-2 rounded-full bg-sand/60 px-3 py-1.5 text-sm font-semibold text-heading">{$t('experience_page.fitness', { value: info.fitness })}</p>
          {/if}
        </div>
        <div class="rounded-2xl border border-ink/10 bg-surface p-6 shadow-soft">
          <p class="eyebrow text-clay">{$t('experience_page.highlights')}</p>
          <div class="mt-3 grid gap-2.5">
            {#each info.highlights as h}
              <span class="inline-flex items-center gap-2 text-sm font-medium text-ink/75">
                <span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-forest/10 text-forest"><Check size={12} strokeWidth={3} /></span>{h}
              </span>
            {/each}
          </div>
        </div>
      </div>
    {/if}

    {#if tours.length}
      <div class="mt-12">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <h2 class="type-h2 text-heading">{$t('experience_page.name_trips', { name })}</h2>
          <a class="inline-flex items-center gap-1.5 text-sm font-semibold text-forest transition hover:text-heading" href={$lh(`/tours?experience=${slug}`)}>
            {$t('experience_page.see_all')} <ArrowRight size={16} />
          </a>
        </div>
        <div class="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {#each tours as tour (tour.slug)}
            <TourCardRich {tour} />
          {/each}
        </div>
      </div>
    {/if}

    {#if faqs.length}
      <div id="faqs" class="mt-12 grid scroll-mt-28 gap-6 md:grid-cols-[0.7fr_1.3fr] md:gap-10">
        <div>
          <p class="eyebrow text-clay">{$t('common.good_to_know')}</p>
          <h2 class="type-h2 mt-2 text-heading">{$t('experience_page.questions_answered', { name })}</h2>
        </div>
        <FAQAccordion {faqs} />
      </div>
    {/if}
  </section>
{:else}
  <section class="container-shell py-20 text-center">
    <h1 class="type-h1 text-heading">{$t('experience_page.not_found')}</h1>
    <a class="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-forest hover:text-heading" href={$lh(allExperiences)}>{$t('nav.all_experiences')} <ArrowRight size={16} /></a>
  </section>
{/if}
