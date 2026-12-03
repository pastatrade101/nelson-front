<script lang="ts">
  import FinalCtaSection from '$lib/components/public/FinalCtaSection.svelte';
  import { onMount } from 'svelte';
  import { ArrowRight, GitCompare } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { fadeUpOnScroll, revealHeading, staggeredCardReveal } from '$lib/animations';
  import BlogCard from '$lib/components/public/BlogCard.svelte';
  import EmptyState from '$lib/components/public/EmptyState.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import FAQAccordion from '$lib/components/public/FAQAccordion.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import type { BlogPost, FAQ } from '$lib/types';
  import type { PageData } from './$types';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import { faqLd, faqPairs } from '$lib/seo';
  import { ownedFaqs } from '$lib/faqEntities';
  import { t, lh } from '$lib/i18n/ui';

  export let data: PageData;

  let posts: BlogPost[] = [];
  // From the SSR load (+page.ts), so the answers are in the server HTML.
  $: faqs = (data.faqs ?? []) as FAQ[];
  let loading = true;
  let postsFailed = false;

  onMount(async () => {
    const [postRes] = await Promise.allSettled([api.blog.list({ status: 'published', limit: 24 })]);
    if (postRes.status === 'fulfilled') {
      posts = postRes.value.data.items;
    } else {
      posts = [];
      postsFailed = true;
    }
    loading = false;
  });
</script>

<!-- GENERAL_FAQ_HOME: the general library is marked up here and nowhere else. -->
{#if faqPairs(ownedFaqs(faqs, 'general')).length}<JsonLd data={faqLd(faqPairs(ownedFaqs(faqs, 'general')))} />{/if}

<!-- Hero -->
<section class="relative overflow-hidden bg-gradient-to-br from-deep-green via-forest to-deep-green text-white">
  <div class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emnel-gold/20 blur-3xl"></div>
  <div class="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-savanna/15 blur-3xl"></div>
  <div class="container-shell relative py-16 text-center md:py-20">
    <p class="font-serif text-xl italic text-savanna">{$t('expert_advice.eyebrow')}</p>
    <h1 class="type-h1 mx-auto mt-5 max-w-3xl" use:revealHeading>
      {$t('expert_advice.hero_title')}
    </h1>
    <p class="type-lead mx-auto mt-4 max-w-2xl text-white/75">
      {$t('expert_advice.hero_lead')}
    </p>
    <div class="mt-7 flex flex-wrap justify-center gap-3">
      <a href={$lh('/plan-my-trip')} class="inline-flex h-12 items-center gap-2 bg-emnel-gold px-7 text-sm font-semibold text-deep-green transition hover:brightness-95">
        {$t('cta.plan_my_safari')} <ArrowRight size={18} />
      </a>
    </div>
  </div>
</section>

<!-- Latest guides -->
<section class="bg-sand/30 py-12 md:py-16">
  <div class="container-shell">
    <p class="font-serif text-xl italic text-clay">{$t('expert_advice.guides_eyebrow')}</p>
    <h2 class="type-h2 mt-2 text-heading" use:revealHeading>{$t('expert_advice.latest_title')}</h2>
    <p class="mt-3 max-w-2xl text-base leading-[1.75] text-ink/70">{$t('expert_advice.latest_lead')}</p>

    <div class="mt-8">
      {#if loading}
        <LoadingState message={$t('expert_advice.loading')} />
      {:else if postsFailed}
        <ErrorState message={$t('expert_advice.load_failed')} />
      {:else if posts.length === 0}
        <EmptyState title={$t('expert_advice.empty_title')} message={$t('expert_advice.empty_message')} />
      {:else}
        <div class="grid gap-6 md:grid-cols-3" use:staggeredCardReveal={{ y: 16, stagger: 0.06 }}>
          {#each posts as post (post.slug)}
            <BlogCard {post} />
          {/each}
        </div>
      {/if}
    </div>

    <!-- compare promo -->
    <div class="group mt-10 flex flex-col items-start justify-between gap-3 rounded-none border border-ink/10 bg-surface p-6 shadow-[0_14px_40px_rgba(28,26,22,0.07)] transition hover:border-emnel-gold/40 hover:shadow-[0_26px_60px_rgba(28,26,22,0.16)] sm:flex-row sm:items-center">
      <div class="flex items-start gap-3">
        <span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-forest/10 text-forest"><GitCompare size={20} /></span>
        <div>
          <p class="font-serif text-lg italic text-clay">{$t('expert_advice.decision_help')}</p>
          <p class="mt-0.5 text-lg font-serif font-normal text-heading">{$t('expert_advice.compare_title')}</p>
        </div>
      </div>
      <a href={$lh('/compare')} class="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-forest/20 bg-surface px-5 font-semibold text-forest transition group-hover:bg-sand/40">
        {$t('expert_advice.see_comparisons')} <ArrowRight size={16} />
      </a>
    </div>
  </div>
</section>

<!-- FAQ -->
{#if faqs.length}
  <section class="container-shell grid gap-8 py-12 md:grid-cols-[0.7fr_1.3fr] md:py-16" use:fadeUpOnScroll={{ y: 16 }}>
    <div>
      <p class="font-serif text-xl italic text-clay">{$t('common.good_to_know')}</p>
      <h2 class="type-h2 mt-2 text-heading" use:revealHeading>{$t('expert_advice.faq_title')}</h2>
      <p class="mt-3 text-base leading-[1.75] text-ink/70">{$t('expert_advice.faq_lead')}</p>
    </div>
    <FAQAccordion {faqs} />
  </section>
{/if}

<!-- Closing CTA -->
<FinalCtaSection
  eyebrow={$t('expert_advice.cta_eyebrow')}
  title={$t('common.still_have_questions')}
  subtitle={$t('expert_advice.cta_subtitle')}
  primaryLabel={$t('cta.plan_my_safari')}
  primaryHref={$lh('/plan-my-trip')}
/>
