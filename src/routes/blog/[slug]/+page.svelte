<script lang="ts">
  import { ArrowRight } from '@lucide/svelte';
  import { browser } from '$app/environment';
  import { page } from '$app/stores';
  import { api } from '$lib/api/client';
  import { thumbUrl } from '$lib/img';
  import { articleBodyHtml } from '$lib/richtext';
  import { staggeredCardReveal } from '$lib/animations/motion';
  import BlogCard from '$lib/components/public/BlogCard.svelte';
  import DestinationCard from '$lib/components/public/DestinationCard.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import SectionHeader from '$lib/components/public/SectionHeader.svelte';
  import { blogPostingLd, breadcrumbLd } from '$lib/seo';
  import { SITE_URL } from '$lib/config/env';
  import { ldSite, personId } from '$lib/guidesLd';
  import type { BlogPost, Destination } from '$lib/types';
  import type { PageData } from './$types';
  import { t, lh } from '$lib/i18n/ui';

  export let data: PageData;

  // The same base as the canonical, so @id links reach the company node.
  $: origin = (SITE_URL || $page.url.origin).replace(/\/+$/, '');
  // A byline naming the founder points at his Person (the same @id as his
  // profile and the sitewide founder), once his profile is published.
  $: founder = ($page.data as { founder?: { slug: string; name: string } | null }).founder ?? null;
  $: bylinePeople = founder
    ? { [founder.name]: personId(ldSite(($page.data.publicSettings ?? {}) as Record<string, unknown>, $page.url.origin), founder.slug) }
    : {};

  // New posts are stored as rich HTML (admin editor); legacy posts are plain
  // text. Detect block-level markup to decide how to render each safely.
  const isHtml = (content?: string | null) =>
    !!content && /<(p|h[1-6]|ul|ol|li|blockquote|pre|table|img|figure|hr|strong|em|a|br|div)\b/i.test(content);

  let post: BlogPost | null = data.post ?? null;
  let loading = !post && !data.notFound;

  // Relevant content for onward navigation (loaded best-effort after the article).
  let morePosts: BlogPost[] = [];
  let exploreDestinations: Destination[] = [];

  const loadRelated = async (current: BlogPost) => {
    const [postRes, destRes] = await Promise.allSettled([
      api.blog.list({ limit: 4 }),
      api.destinations.list({ limit: 3 })
    ]);

    if (postRes.status === 'fulfilled') {
      morePosts = (postRes.value.data.items ?? [])
        .filter((item) => item.id !== current.id && item.slug !== current.slug)
        .slice(0, 3);
    }
    if (destRes.status === 'fulfilled') {
      exploreDestinations = destRes.value.data.items ?? [];
    }
  };

  const load = async (slug: string) => {
    loading = true;
    post = null;
    morePosts = [];
    exploreDestinations = [];
    try {
      const response = await api.blog.get(slug);
      post = response.data?.status === 'published' ? response.data : null;
    } catch {
      post = null;
    } finally {
      loading = false;
    }

    if (post) void loadRelated(post);
  };

  // The component is reused across /blog/[slug] navigations, so a one-shot
  // onMount would leave the page stale. Re-load whenever the slug changes.
  $: slug = $page.params.slug ?? '';
  let loadedSlug = '';
  $: if (browser && slug && slug !== loadedSlug) {
    loadedSlug = slug;
    post = data.post ?? null;
    morePosts = [];
    exploreDestinations = [];
    if (post) {
      loading = false;
      void loadRelated(post);
    } else if (data.notFound) {
      loading = false;
    } else {
      void load(slug);
    }
  }
</script>
<article class="container-shell py-14">
  {#if loading}
    <LoadingState message={$t('blog_post.loading')} />
  {:else if !post}
    <!-- The page still needs its one h1 when the article is unavailable. -->
    <h1 class="type-h1 sr-only">{$t('blog_post.unavailable_title')}</h1>
    <ErrorState message={$t('blog_post.unavailable_message')} />
  {:else}
    <!-- The trail as the page shows it: Blog / article. -->
    <JsonLd data={breadcrumbLd(origin, [{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blog' }, { name: post.title, path: `/blog/${post.slug}` }])} />
    <JsonLd data={blogPostingLd(origin, post, bylinePeople)} />
    <nav class="mb-6 flex items-center gap-2 text-sm">
      <a class="font-medium text-ink/70 transition hover:text-forest" href={$lh('/blog')}>{$t('blog_post.crumb_blog')}</a>
      <span class="text-ink/30">/</span>
      <span class="max-w-[60vw] truncate font-medium text-ink/80">{post.title}</span>
    </nav>

    <div class="max-w-3xl">
      <p class="font-serif text-lg italic text-clay">{post.author_name ?? $t('blog_post.default_author')}</p>
      <h1 class="type-h1 mt-3 text-ink">{post.title}</h1>
      <p class="type-lead mt-4 text-ink/70">{post.excerpt}</p>
    </div>
    {#if post.featured_image_url}
      <ResponsiveImage imgClass="mt-8 aspect-[16/8] w-full rounded-lg object-cover shadow-soft" src={post.featured_image_url} fallbackSrc={thumbUrl(post, 'featured_image_url')} alt={post.title} sizes="100vw" eager priority />
    {/if}
    <div class="rich-content mt-8 max-w-3xl">
      {#if isHtml(post.content)}
        <!-- Body is authored via the admin rich-text editor (trusted CMS input),
             whose TipTap schema constrains output to safe formatting nodes. -->
        {@html articleBodyHtml(post.content)}
      {:else}
        {#each String(post.content ?? '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean) as para}
          <p style="white-space: pre-line;">{para}</p>
        {/each}
      {/if}
    </div>
  {/if}
</article>

{#if !loading && post}
  <!-- guide → primary action (SRS v2.0 §4.8: every guide ends with Plan My Safari) -->
  <section class="container-shell pb-4 pt-2 md:pb-8">
    <div class="flex flex-col items-start justify-between gap-4 rounded-2xl border border-emnel-gold/30 bg-savanna/20 p-5 sm:flex-row sm:items-center md:p-6">
      <p class="text-base font-semibold text-heading">{$t('blog_post.cta_lead')}</p>
      <a class="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-deep-green px-6 font-bold text-white transition hover:bg-forest" href={$lh('/plan-my-trip')}>
        {$t('cta.plan_my_safari')} <ArrowRight size={16} />
      </a>
    </div>
  </section>

  <!-- Continue reading -->
  {#if morePosts.length}
    <section class="border-t border-ink/[0.06] bg-sand/30 py-14 md:py-20">
      <div class="container-shell">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader
            eyebrow={$t('blog_post.more_eyebrow')}
            title={$t('blog_post.more_title')}
            description={$t('blog_post.more_description')}
          />
          <a
            class="inline-flex items-center gap-1.5 text-sm font-semibold text-forest transition hover:text-heading"
            href={$lh('/blog')}
          >
            {$t('blog_post.all_articles')} <ArrowRight size={16} />
          </a>
        </div>
        <div class="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ y: 18, stagger: 0.07 }}>
          {#each morePosts as item (item.id)}
            <BlogCard post={item} />
          {/each}
        </div>
      </div>
    </section>
  {/if}

  <!-- Explore destinations -->
  {#if exploreDestinations.length}
    <section class="py-14 md:py-20">
      <div class="container-shell">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader
            eyebrow={$t('blog_post.dest_eyebrow')}
            title={$t('blog_post.dest_title')}
            description={$t('blog_post.dest_description')}
          />
          <a
            class="inline-flex items-center gap-1.5 text-sm font-semibold text-forest transition hover:text-heading"
            href={$lh('/destinations')}
          >
            {$t('blog_post.all_destinations')} <ArrowRight size={16} />
          </a>
        </div>
        <div class="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ y: 18, stagger: 0.07 }}>
          {#each exploreDestinations as item (item.id)}
            <DestinationCard destination={item} />
          {/each}
        </div>
      </div>
    </section>
  {/if}
{/if}
