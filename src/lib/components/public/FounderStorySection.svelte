<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { ArrowRight } from '@lucide/svelte';
  import { fadeUpOnScroll } from '$lib/animations';
  import ResponsiveImage from './ResponsiveImage.svelte';
  import { isHtml } from '$lib/richtext';

  export let eyebrow: string | undefined = undefined;
  export let title: string | undefined = undefined;
  export let accentTitle: string | undefined = undefined;
  export let content: string | undefined = undefined;
  export let quote: string | undefined = undefined;
  export let imageUrl = 'https://images.unsplash.com/photo-1523805009345-7448845a9e53';
  export let imageCaption: string | undefined = undefined;
  export let primaryCta: string | undefined = undefined;
  export let primaryHref = '/about';
  export let secondaryCta: string | undefined = undefined;
  export let secondaryHref = '/contact';
  export let compact = false;
  /** Cut the story to two paragraphs. Defaults to `compact`; a page showing CMS copy turns it off so every paragraph an editor writes appears. */
  export let trim: boolean | undefined = undefined;
  /** Show the second button. Compact layouts hide it unless asked. */
  export let showSecondary: boolean | undefined = undefined;

  $: body = content ?? $t('founder_story.content');
  $: trimmed = trim ?? compact;
  $: secondaryOn = showSecondary ?? !compact;

  const shortenHtml = (html: string, cut: boolean): string => {
    const htmlParagraphs = html.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi);
    return cut && htmlParagraphs?.length ? htmlParagraphs.slice(0, 2).join('') : html;
  };

  $: displayHtml = isHtml(body) ? shortenHtml(body, trimmed) : '';
  $: paragraphs = body
    .replace(/\\n/g, '\n')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, trimmed ? 2 : undefined);
</script>

<section class={`bg-deep-green py-16 text-white ${compact ? 'md:py-20' : 'md:py-24'}`} use:fadeUpOnScroll={{ y: 14 }}>
  <div class={`container-shell grid gap-12 ${compact ? 'lg:grid-cols-[0.8fr_1.2fr]' : 'lg:grid-cols-[0.92fr_1.08fr]'} lg:gap-16`}>
    <figure class={`relative overflow-hidden border border-white/[0.08] bg-midnight ${compact ? 'min-h-[440px] md:min-h-[560px]' : 'min-h-[520px] md:min-h-[680px]'}`}>
      <ResponsiveImage
        src={imageUrl}
        alt={$t('founder_story.image_alt')}
        imgClass="absolute inset-0 h-full w-full object-cover"
        sizes="(min-width:1024px) 50vw, 100vw"
        width={1000}
      />
      <span class="absolute inset-0 bg-[linear-gradient(180deg,rgba(28,26,22,0.03)_0%,rgba(28,26,22,0.16)_52%,rgba(28,26,22,0.86)_100%)]"></span>
      <figcaption class="absolute inset-x-0 bottom-0 border-l-4 border-emnel-gold px-7 py-8 font-serif text-xl italic leading-8 text-white/82">
        {imageCaption ?? $t('founder_story.image_caption')}
      </figcaption>
    </figure>

    <div class="max-w-[760px] self-center">
      <p class="brand-eyebrow">{eyebrow ?? $t('founder_story.eyebrow')}</p>
      <h2 class="type-h2 mt-6 text-white">
        {title ?? $t('founder_story.title')}
        <span class="block italic text-emnel-gold">{accentTitle ?? $t('founder_story.accent_title')}</span>
      </h2>

      {#if displayHtml}
        <div class="cms-rich mt-8 text-base leading-[1.75] font-medium text-white/66">{@html displayHtml}</div>
      {:else}
        <div class="mt-8 space-y-6 text-base leading-[1.75] font-medium text-white/66">
          {#each paragraphs as paragraph}
            <p>{paragraph}</p>
          {/each}
        </div>
      {/if}

      <blockquote class="mt-8 border-l-2 border-emnel-gold pl-6 font-serif text-[23px] italic leading-[1.5] text-emnel-gold md:text-[28px]">
        {quote ?? $t('founder_story.quote')}
      </blockquote>

      <div class="mt-10 flex flex-col gap-4 sm:flex-row">
        <a class="inline-flex h-[52px] items-center justify-center gap-3 bg-emnel-gold px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-deep-green transition hover:bg-savanna" href={$lh(primaryHref)}>
          {primaryCta ?? $t('founder_story.primary_cta')}
          <ArrowRight size={16} strokeWidth={2.5} />
        </a>
        {#if secondaryOn}
          <a class="inline-flex h-[52px] items-center justify-center border border-white/22 px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-white transition hover:border-emnel-gold hover:text-emnel-gold" href={$lh(secondaryHref)}>
            {secondaryCta ?? $t('founder_story.secondary_cta')}
          </a>
        {/if}
      </div>
    </div>
  </div>
</section>
