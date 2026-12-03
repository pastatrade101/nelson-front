<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { ArrowRight } from '@lucide/svelte';
  import { fadeUpOnScroll, staggeredCardReveal } from '$lib/animations';

  type Step = {
    title: string;
    text: string;
  };

  export let eyebrow = '';
  export let title = '';
  export let accentTitle = '';
  export let subtitle = '';
  export let quote = '';
  export let ctaLabel = '';
  export let ctaHref = '/plan-my-trip';
  export let steps: unknown[] | undefined = undefined;

  $: fallbackSteps = [
    { title: $t('safari_process.step1_title'), text: $t('safari_process.step1_text') },
    { title: $t('safari_process.step2_title'), text: $t('safari_process.step2_text') },
    { title: $t('safari_process.step3_title'), text: $t('safari_process.step3_text') },
    { title: $t('safari_process.step4_title'), text: $t('safari_process.step4_text') }
  ] as Step[];

  const stepFrom = (item: unknown): Step | null => {
    if (!item || typeof item !== 'object') return null;
    const source = item as Record<string, unknown>;
    if (typeof source.title !== 'string' || typeof source.text !== 'string') return null;
    return { title: source.title, text: source.text };
  };

  $: displaySteps = (steps ?? []).map(stepFrom).filter(Boolean) as Step[];
  $: if (!displaySteps.length) displaySteps = fallbackSteps;
</script>

<section class="bg-linen py-16 text-ink md:py-24" use:fadeUpOnScroll={{ y: 14 }}>
  <div class="container-shell">
    <div class="max-w-[760px]">
      <p class="brand-eyebrow">{eyebrow || $t('safari_process.eyebrow')}</p>
      <h2 class="type-h2 mt-5 text-heading">
        {title || $t('safari_process.title')}
        <span class="block italic text-emnel-gold">{accentTitle || $t('safari_process.accent_title')}</span>
      </h2>
      <p class="mt-6 max-w-[700px] text-base leading-[1.75] font-medium text-ink/70">{subtitle || $t('safari_process.subtitle')}</p>
    </div>

    <div class="mt-16 border border-ink/10 bg-surface" use:staggeredCardReveal={{ selector: '.process-card', y: 16, stagger: 0.05 }}>
      <div class="grid lg:grid-cols-4">
        {#each displaySteps as step, i}
          <article class="process-card group relative flex min-h-[320px] flex-col border-b border-ink/10 p-8 transition-colors duration-300 hover:bg-savanna/30 lg:border-b-0 lg:border-r lg:p-10">
            <div class="flex items-center gap-4">
              <span class="font-serif text-[52px] font-light leading-none text-emnel-gold sm:text-[58px]">{(i + 1).toString().padStart(2, '0')}</span>
              <span class="h-px flex-1 origin-left scale-x-100 bg-gradient-to-r from-emnel-gold/50 to-transparent transition-all duration-500 group-hover:from-emnel-gold"></span>
            </div>
            <h3 class="type-card mt-8 text-heading">{step.title}</h3>
            <p class="mt-4 text-base leading-[1.75] font-medium text-ink/66">{step.text}</p>
          </article>
        {/each}
      </div>
      <div class="flex flex-col gap-6 bg-deep-green px-8 py-8 text-white md:flex-row md:items-center md:justify-between md:px-12">
        <p class="font-serif text-[22px] italic leading-8 text-white/74">{quote || $t('safari_process.quote')}</p>
        <a class="inline-flex h-[52px] items-center justify-center bg-emnel-gold px-8 text-[12px] font-bold uppercase tracking-[0.18em] text-deep-green transition hover:bg-savanna" href={$lh(ctaHref)}>
          {ctaLabel || $t('safari_process.cta')}
          <ArrowRight size={16} strokeWidth={2.5} />
        </a>
      </div>
    </div>
  </div>
</section>
