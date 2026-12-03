<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  /**
   * The top of the flights hub and route pages: breadcrumb, the H1, the short
   * answer, the review and validity line, the two ways to start, and a strip
   * of facts. A photograph sits beside the text when the editor set one.
   */
  import { trackEvent } from '$lib/analytics';
  import ResponsiveImage from '../ResponsiveImage.svelte';
  import WhatsAppCta from '../WhatsAppCta.svelte';

  export let crumbs: { name: string; path?: string }[] = [];
  export let title = '';
  export let answer = '';
  /** "Schedules Mar 2027 – May 2028 · Last reviewed 1 Dec 2026". */
  export let dateLine = '';
  export let ctaLabel = '';
  export let ctaHref = '#plan';
  export let whatsappMessage = 'Hello Emnel, I would like to plan a fly-in safari.';
  export let imageUrl: string | null = null;
  export let imageAlt = '';
  export let facts: { label: string; value: string }[] = [];
  export let routeSlug = '';
</script>

<section class="bg-deep-green text-white">
  <div class={`container-shell grid gap-0 ${imageUrl ? 'lg:grid-cols-2 lg:gap-12' : ''} lg:py-14`}>
    <div class={`order-2 py-10 lg:order-1 lg:py-4 ${imageUrl ? '' : 'max-w-3xl'}`}>
      {#if crumbs.length}
        <nav aria-label={$t('a11y.breadcrumb')} class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-white/75">
          {#each crumbs as crumb, i (i)}
            {#if i > 0}<span aria-hidden="true">›</span>{/if}
            {#if i === crumbs.length - 1}
              <span class="text-white" aria-current="page">{crumb.name}</span>
            {:else if crumb.path}
              <a class="transition hover:text-white" href={$lh(crumb.path)}>{crumb.name}</a>
            {:else}
              <span>{crumb.name}</span>
            {/if}
          {/each}
        </nav>
      {/if}
      <h1 class="type-h1 mt-5 max-w-[20ch]">{title}</h1>
      {#if answer}<p class="mt-5 max-w-[56ch] text-[17px] leading-[1.65] text-white/85">{answer}</p>{/if}
      {#if dateLine}<p class="mt-4 text-[13px] leading-[1.6] text-white/65">{dateLine}</p>{/if}
      <div class="mt-8 flex flex-wrap gap-3">
        <a
          class="inline-flex h-12 items-center bg-emnel-gold px-6 text-[15px] font-semibold text-deep-green transition hover:bg-savanna"
          href={ctaHref}
          on:click={() => trackEvent('flights_cta_click', { block: 1, page: 'flights', route_slug: routeSlug || undefined })}
        >{ctaLabel || $t('flight_hero.plan')}</a>
        <WhatsAppCta
          variant="ghost"
          context="flights_hero"
          meta={{ page: 'flights', route_slug: routeSlug || undefined }}
          message={whatsappMessage}
          className="inline-flex h-12 items-center border border-white/30 px-6 text-[15px] font-semibold text-white transition hover:bg-white/10"
          label={$t('dest_hero.chat_whatsapp')}
        >{$t('dest_hero.chat_whatsapp')}</WhatsAppCta>
      </div>
    </div>

    {#if imageUrl}
      <div class="relative order-1 -mx-6 aspect-[4/3] overflow-hidden bg-white/5 sm:mx-0 lg:order-2 lg:aspect-auto lg:min-h-[360px]">
        <ResponsiveImage
          src={imageUrl}
          alt={imageAlt}
          imgClass="absolute inset-0 h-full w-full object-cover"
          sizes="(min-width: 1024px) 50vw, 100vw"
          width={1400}
          eager
          priority
        />
      </div>
    {/if}
  </div>

  {#if facts.length}
    <div class="border-t border-white/10 bg-white/[0.04]">
      <dl class={`container-shell grid grid-cols-2 gap-x-5 pb-6 pt-1 lg:gap-8 lg:py-6 ${facts.length === 3 ? 'lg:grid-cols-3' : facts.length >= 4 ? 'lg:grid-cols-4' : ''}`}>
        {#each facts as fact, i (`${fact.label}-${i}`)}
          <div class={`py-4 lg:border-0 lg:py-0 ${i >= 2 ? 'border-t border-white/10' : ''}`}>
            <dt class="text-[13px] text-white/60">{fact.label}</dt>
            <dd class="mt-1.5 text-[15px] leading-[1.5] text-white">{fact.value}</dd>
          </div>
        {/each}
      </dl>
    </div>
  {/if}
</section>
