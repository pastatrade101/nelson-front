<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { ArrowRight } from '@lucide/svelte';
  import { fadeUpOnScroll, staggeredCardReveal } from '$lib/animations';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { origUrl, thumbUrl } from '$lib/img';
  import type { BlogPost } from '$lib/types';

  type JournalCard = {
    category: string;
    title: string;
    excerpt: string;
    image: string;
    imageThumb?: string;
    href: string;
  };

  export let eyebrow: string | undefined = undefined;
  export let title: string | undefined = undefined;
  export let accentTitle: string | undefined = undefined;
  export let ctaLabel: string | undefined = undefined;
  export let ctaHref = '/blog';
  export let posts: BlogPost[] = [];

  $: fallbackCards = [
    {
      category: $t('journal.c1_category'),
      title: $t('journal.c1_title'),
      excerpt: $t('journal.c1_excerpt'),
      image: 'https://images.unsplash.com/photo-1516426122078-c23e76319801',
      href: '/blog'
    },
    {
      category: $t('journal.c2_category'),
      title: $t('journal.c2_title'),
      excerpt: $t('journal.c2_excerpt'),
      image: 'https://images.unsplash.com/photo-1534177616072-ef7dc120449d',
      href: '/blog'
    },
    {
      category: $t('journal.c3_category'),
      title: $t('journal.c3_title'),
      excerpt: $t('journal.c3_excerpt'),
      image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05',
      href: '/blog'
    }
  ] as JournalCard[];

  const toCard = (post: BlogPost): JournalCard => ({
    category: post.author_name ?? $t('journal.fallback_category'),
    title: post.title,
    excerpt: post.excerpt ?? $t('journal.fallback_excerpt'),
    image: origUrl(post as unknown as Record<string, unknown>, 'featured_image_url') || post.featured_image_url || fallbackCards[0].image,
    imageThumb: thumbUrl(post as unknown as Record<string, unknown>, 'featured_image_url') || undefined,
    href: `/blog/${post.slug}`
  });

  $: cards = [...posts.map(toCard), ...fallbackCards].slice(0, 3);
</script>

<section class="bg-deep-green py-16 text-white md:py-24" use:fadeUpOnScroll={{ y: 14 }}>
  <div class="container-shell">
    <div class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div>
        <p class="brand-eyebrow">{eyebrow ?? $t('journal.eyebrow')}</p>
        <h2 class="type-h2 mt-5 text-white">
          {title ?? $t('journal.title')}
          <span class="block italic text-emnel-gold">{accentTitle ?? $t('journal.accent_title')}</span>
        </h2>
      </div>
      <a class="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.18em] text-emnel-gold transition hover:text-white" href={$lh(ctaHref)}>
        {ctaLabel ?? $t('journal.cta')}
        <ArrowRight size={15} strokeWidth={2.5} />
      </a>
    </div>

    <div class="mt-14 grid border border-white/[0.07] bg-white/[0.07] md:grid-cols-3" use:staggeredCardReveal={{ selector: '.journal-card', y: 16, stagger: 0.06 }}>
      {#each cards as card}
        <article class="journal-card border-b border-white/[0.07] bg-[#25221b] md:border-b-0 md:border-r">
          <a href={$lh(card.href)} class="group block h-full">
            <div class="aspect-[16/9] overflow-hidden bg-midnight">
              <ResponsiveImage
                src={card.image}
                fallbackSrc={card.imageThumb}
                alt={card.title}
                sizes="(min-width:768px) 33vw, 100vw"
                width={900}
                imgClass="h-full w-full object-cover transition duration-[800ms] group-hover:scale-105"
              />
            </div>
            <div class="p-7 md:p-8">
              <p class="eyebrow text-white/42">{card.category}</p>
              <h3 class="type-card mt-7 text-white">{card.title}</h3>
              <p class="mt-5 line-clamp-4 text-sm font-medium leading-[1.6] text-white/58">{card.excerpt}</p>
              <span class="mt-8 inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.18em] text-emnel-gold">
                {$t('journal.read_article')} <ArrowRight size={14} strokeWidth={2.5} />
              </span>
            </div>
          </a>
        </article>
      {/each}
    </div>
  </div>
</section>
