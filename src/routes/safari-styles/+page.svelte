<script lang="ts">
  import FinalCtaSection from '$lib/components/public/FinalCtaSection.svelte';
  import { ArrowRight, ChevronDown, Compass, MapPin, MessageCircle, Quote, ShieldCheck, Sparkles, Users } from '@lucide/svelte';
  import { imgUrl, origUrl, thumbUrl } from '$lib/img';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import { fadeUpOnScroll, revealHeading, staggeredCardReveal } from '$lib/animations';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import EmptyState from '$lib/components/public/EmptyState.svelte';
  import type { Destination, TravelStyle } from '$lib/types';
  import { safariStyleHref } from '$lib/styleLinks';
  import { canonicalHref } from '$lib/redirects';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import { SITE_URL } from '$lib/config/env';
  import { collectionLd } from '$lib/seo';
  import { page } from '$app/stores';
  import { t, lh } from '$lib/i18n/ui';
  import type { PageData } from './$types';

  export let data: PageData;

  type Style = {
    id?: string;
    name: string;
    slug: string;
    description?: string | null;
    who_its_for?: string | null;
    fitness?: string | null;
    highlights?: string[] | null;
    image_url?: string | null;
  };
  type Stat = { count: number; from: number; currency: string };

  // All three lists are SSR-loaded in +page.ts and derived reactively here.
  $: styles = ((data.categories ?? []) as unknown as Style[]).filter((s) => s.name && s.slug);
  $: failed = data.failed;
  // A card opens the style's own page — never the tour filter, which carried none of its copy.
  $: travelStyles = (data.travelStyles ?? []) as unknown as TravelStyle[];
  // canonicalHref: a category with no travel style would otherwise link a retired /experiences page.
  $: hrefFor = (style: Style) => canonicalHref(safariStyleHref(style, travelStyles));
  $: catStats = ((): Record<string, Stat> => {
    const stats: Record<string, Stat> = {};
    for (const t of (data.tours ?? []) as Array<Record<string, unknown>>) {
      const slug = (t.tour_categories as { slug?: string } | undefined)?.slug;
      if (!slug) continue;
      const s = (stats[slug] = stats[slug] ?? { count: 0, from: Infinity, currency: 'USD' });
      s.count += 1;
      const price = Number(t.price_from) || 0;
      if (price > 0 && price < s.from) { s.from = price; s.currency = String(t.currency || 'USD'); }
    }
    for (const s of Object.values(stats)) if (s.from === Infinity) s.from = 0;
    return stats;
  })();
  $: destCount = ((data.destinations ?? []) as Destination[]).length;
  $: heroSrc = ((): Destination | null => {
    const dests = (data.destinations ?? []) as Destination[];
    const withImg = (d: Destination) => thumbUrl(d, 'banner_image_url', 'main_image_url', 'image_url');
    return dests.find((d) => d.is_featured && withImg(d)) ?? dests.find((d) => withImg(d)) ?? null;
  })();
  $: heroThumb = heroSrc ? thumbUrl(heroSrc, 'banner_image_url', 'main_image_url', 'image_url') : '';
  $: heroOrig = heroSrc ? origUrl(heroSrc, 'banner_image_url', 'main_image_url', 'image_url') : '';
  $: heroImage = heroThumb ? imgUrl(heroThumb, 1920) : '';

  const styleImg = (s: Style, w = 900) =>
    /^(https?:\/\/|\/)/.test(s.image_url ?? '') ? imgUrl(s.image_url ?? '', w) : '';
  const blurb = (text?: string | null, n = 170): string => {
    const t = (text ?? '').trim();
    return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
  };
  const activity = (s: Style): string => (s.fitness ?? '').split(/[—-]/)[0].trim();

  // A quick-decision label derived from the style's own identity — no invented facts.
  // Distinctive, category-defining keywords are matched on the NAME first so each
  // style gets its most telling label; broader audience keywords fall back to who_its_for.
  $: decisionLabel = (s: Style): string => {
    const name = `${s.slug} ${s.name}`.toLowerCase();
    const all = `${name} ${s.who_its_for ?? ''}`.toLowerCase();
    if (/big.?five/.test(name)) return $t('safari_styles_page.label_big_five');
    if (/migration/.test(name)) return $t('safari_styles_page.label_migration');
    if (/honeymoon/.test(name)) return $t('safari_styles_page.label_couples');
    if (/photograph/.test(name)) return $t('safari_styles_page.label_photography');
    if (/fly.?in/.test(name)) return $t('safari_styles_page.label_time_efficient');
    if (/luxury/.test(name)) return $t('safari_styles_page.label_luxury');
    if (/zanzibar|beach|holiday/.test(name)) return $t('safari_styles_page.label_beach');
    if (/short/.test(name)) return $t('safari_styles_page.label_short');
    if (/first.?time/.test(name)) return $t('safari_styles_page.label_first_timers');
    if (/family|families/.test(name)) return $t('safari_styles_page.label_families');
    if (/private/.test(name)) return $t('safari_styles_page.label_private');
    if (/classic|northern/.test(name)) return $t('safari_styles_page.label_classic');
    if (/honeymoon|couple/.test(all)) return $t('safari_styles_page.label_couples');
    if (/family|families|children/.test(all)) return $t('safari_styles_page.label_families');
    if (/first.?time/.test(all)) return $t('safari_styles_page.label_first_timers');
    return '';
  };

  // Featured = the style with the most itineraries (a real signal).
  $: featured = styles.length
    ? [...styles].sort((a, b) => (catStats[b.slug]?.count ?? 0) - (catStats[a.slug]?.count ?? 0))[0]
    : undefined;
  $: rest = styles.filter((s) => s.slug !== featured?.slug);
  $: restA = rest.slice(0, 6);
  $: restB = rest.slice(6);

  // Animated counter for the stat strip.
  const countUp = (node: HTMLElement, target: number) => {
    let done = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || done) return;
        done = true;
        const dur = 1100;
        const start = performance.now();
        const step = (now: number) => {
          const p = Math.min(1, (now - start) / dur);
          node.textContent = String(Math.round((1 - Math.pow(1 - p, 3)) * target));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
      { threshold: 0.5 }
    );
    io.observe(node);
    return { destroy: () => io.disconnect() };
  };

  $: heroChips = [$t('safari_styles_page.chip_luxury'), $t('safari_styles_page.chip_family'), $t('safari_styles_page.chip_honeymoon'), $t('safari_styles_page.chip_photography'), $t('safari_styles_page.chip_private'), $t('safari_styles_page.chip_migration')];
  $: trust = [$t('safari_styles_page.trust_private'), $t('safari_styles_page.trust_tailor_made'), $t('safari_styles_page.trust_guides'), $t('safari_styles_page.trust_arusha'), $t('safari_styles_page.trust_specialist')];

  // The styles in the order the page shows them: the featured one, then the rest.
  $: origin = (SITE_URL || $page.url.origin).replace(/\/+$/, '');
  $: listed = (featured ? [featured, ...rest] : rest)
    .map((style) => ({ name: style.name, path: hrefFor(style) }))
    .filter((item) => item.path.startsWith('/'));
</script>

{#if listed.length}
  <JsonLd data={collectionLd(origin, '/safari-styles', 'Find the safari that fits the way you travel', listed)} />
{/if}

<!-- ── cinematic hero ─────────────────────────────────────────────────────── -->
<section class="relative overflow-hidden bg-deep-green text-white">
  {#if heroImage}
    <ResponsiveImage src={heroOrig} fallbackSrc={heroThumb} alt="" sizes="100vw" imgClass="absolute inset-0 h-full w-full object-cover object-center" width={1920} eager priority />
    <div class="absolute inset-0 bg-[linear-gradient(90deg,rgba(28,26,22,0.5)_0%,rgba(28,26,22,0.22)_48%,transparent_100%)]"></div>
  {/if}
  <div class="container-shell relative py-20 [text-shadow:0_2px_16px_rgba(0,0,0,0.5)] md:py-28">
    <p class="eyebrow text-emnel-gold">{$t('safari_styles_page.eyebrow')}</p>
    <h1 class="type-h1 mt-4 max-w-3xl" use:revealHeading>
      {$t('safari_styles_page.title')}
    </h1>
    <p class="type-lead mt-5 max-w-2xl text-white/80">
      {$t('safari_styles_page.lead')}
    </p>
    {#if styles.length}
      <p class="mt-4 text-sm font-semibold text-emnel-gold">{$t('safari_styles_page.ways_count', { count: styles.length })}</p>
    {/if}
    <div class="mt-7 flex flex-wrap gap-2">
      {#each heroChips as chip}
        <span class="border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/85 backdrop-blur">{chip}</span>
      {/each}
    </div>
    <div class="mt-8 flex flex-wrap gap-3">
      <a href="#styles" class="group inline-flex h-12 items-center gap-2 bg-emnel-gold px-7 text-[12px] font-bold uppercase tracking-[0.14em] text-deep-green transition hover:bg-savanna">
        {$t('safari_styles_page.explore_styles')} <ArrowRight size={16} strokeWidth={2.5} class="transition-transform group-hover:translate-x-0.5" />
      </a>
      <a href={$lh('/plan-my-trip')} class="inline-flex h-12 items-center gap-2 border border-white/30 px-7 text-[12px] font-bold uppercase tracking-[0.14em] text-white transition hover:border-emnel-gold hover:text-emnel-gold">
        {$t('cta.plan_my_safari')}
      </a>
    </div>
  </div>
  <a href="#intro" aria-label={$t('safari_styles_page.scroll_to_explore')} class="absolute inset-x-0 bottom-5 mx-auto grid w-fit place-items-center text-white/60 transition hover:text-emnel-gold">
    <ChevronDown size={22} class="animate-bounce" />
  </a>
</section>

<!-- ── intro + why it matters ─────────────────────────────────────────────── -->
<section id="intro" class="container-shell py-16 md:py-20" use:fadeUpOnScroll={{ y: 16 }}>
  <div class="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
    <div>
      <p class="brand-eyebrow">{$t('safari_styles_page.intro_eyebrow')}</p>
      <h2 class="type-h2 mt-3 text-heading">{$t('safari_styles_page.intro_title')}</h2>
      <p class="mt-5 max-w-md text-base leading-[1.75] text-ink/70">
        {$t('safari_styles_page.intro_text')}
      </p>
    </div>
    <div class="grid gap-4 sm:grid-cols-3">
      {#each [{ icon: Compass, t: $t('safari_styles_page.card1_title'), d: $t('safari_styles_page.card1_text') }, { icon: Users, t: $t('safari_styles_page.card2_title'), d: $t('safari_styles_page.card2_text') }, { icon: ShieldCheck, t: $t('safari_styles_page.card3_title'), d: $t('safari_styles_page.card3_text') }] as b}
        <div class="border border-ink/10 bg-surface p-5 shadow-soft transition-shadow hover:shadow-md">
          <span class="grid h-10 w-10 place-items-center rounded-lg bg-forest/10 text-forest"><svelte:component this={b.icon} size={18} strokeWidth={2} /></span>
          <p class="mt-4 font-serif text-lg text-heading">{b.t}</p>
          <p class="mt-1.5 text-sm leading-[1.6] text-ink/60">{b.d}</p>
        </div>
      {/each}
    </div>
  </div>
</section>

{#if failed}
  <section class="container-shell py-20"><ErrorState message={$t('safari_styles_page.load_failed')} /></section>
{:else if !styles.length}
  <section class="container-shell py-20"><EmptyState title={$t('safari_styles_page.empty_title')} message={$t('safari_styles_page.empty_message')} /></section>
{:else}
  <!-- ── stat strip ───────────────────────────────────────────────────────── -->
  <section class="border-y border-white/10 bg-deep-green text-white">
    <div class="container-shell grid gap-px overflow-hidden border-x border-white/[0.07] py-0 sm:grid-cols-2 lg:grid-cols-4">
      {#each [{ n: styles.length, s: '', l: $t('safari_styles_page.stat_styles') }, { n: destCount, s: '', l: $t('nav.destinations') }, { n: 3, s: '', l: $t('safari_styles_page.stat_circuits') }, { n: 100, s: '%', l: $t('safari_styles_page.stat_private') }] as stat}
        <div class="border-b border-white/[0.07] px-6 py-9 sm:border-r lg:border-b-0">
          <p class="font-serif text-[44px] font-light leading-none text-emnel-gold md:text-[52px]">
            <span use:countUp={stat.n}>0</span>{stat.s}
          </p>
          <p class="mt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-white/45">{stat.l}</p>
        </div>
      {/each}
    </div>
  </section>

  <!-- ── trust bar ────────────────────────────────────────────────────────── -->
  <section class="border-b border-ink/[0.06] bg-sand/40">
    <div class="container-shell flex flex-wrap items-center justify-center gap-x-8 gap-y-3 py-5 text-[12px] font-semibold text-ink/65">
      {#each trust as point}
        <span class="inline-flex items-center gap-2"><ShieldCheck size={14} class="text-forest" strokeWidth={2.4} />{point}</span>
      {/each}
    </div>
  </section>

  <div id="styles" class="scroll-mt-24"></div>

  <!-- ── featured style ───────────────────────────────────────────────────── -->
  {#if featured}
    {@const fImg = styleImg(featured, 1400)}
    {@const fStat = catStats[featured.slug]}
    <section class="container-shell py-14 md:py-20" use:fadeUpOnScroll={{ y: 18 }}>
      <a href={hrefFor(featured)} class="group grid overflow-hidden border border-ink/10 bg-surface shadow-soft transition-shadow duration-300 hover:shadow-[0_28px_70px_rgba(28,26,22,0.18)] lg:grid-cols-2">
        <div class="relative min-h-[300px] overflow-hidden bg-deep-green lg:min-h-[480px]">
          {#if fImg}
            <ResponsiveImage src={featured.image_url} fallbackSrc={thumbUrl(featured, 'image_url')} alt={featured.name} imgClass="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" sizes="(min-width:1024px) 50vw, 100vw" width={1400} />
          {:else}
            <div class="absolute inset-0 bg-[linear-gradient(150deg,#153733_0%,#0f2a2a_46%,rgba(74,55,40,0.96)_100%)]"></div>
            <span class="pointer-events-none absolute inset-0 opacity-[0.06]" style="background-image: radial-gradient(circle, #fff 1px, transparent 1.5px); background-size: 22px 22px;" aria-hidden="true"></span>
          {/if}
          <span class="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,26,24,0)_45%,rgba(13,22,20,0.5)_100%)]"></span>
          {#if fStat?.count}
            <span class="absolute left-5 top-5 inline-flex items-center gap-1.5 bg-emnel-gold px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-deep-green"><Sparkles size={12} strokeWidth={2.6} /> {$t('safari_styles_page.most_itineraries')}</span>
          {/if}
        </div>
        <div class="flex flex-col justify-center p-8 md:p-12">
          {#if decisionLabel(featured)}<p class="eyebrow text-emnel-gold">{decisionLabel(featured)}</p>{/if}
          <h3 class="type-h3 mt-2 text-heading">{featured.name}</h3>
          {#if featured.description}<p class="mt-4 max-w-lg text-base leading-[1.75] text-ink/70">{blurb(featured.description, 280)}</p>{/if}
          {#if featured.highlights?.length}
            <div class="mt-5 flex flex-wrap gap-2">
              {#each featured.highlights.slice(0, 5) as h}<span class="border border-emnel-gold/40 bg-emnel-gold/10 px-2.5 py-1 text-[11px] font-semibold text-clay">{h}</span>{/each}
            </div>
          {/if}
          <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            {#if activity(featured)}<span class="text-sm text-ink/60"><span class="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/40">{$t('safari_styles_page.pace')} </span>{activity(featured)}</span>{/if}
            {#if fStat?.count}<span class="text-sm text-ink/70"><span class="font-bold text-heading">{fStat.count}</span> {$t('safari_styles_page.itineraries_word', { count: fStat.count })}{#if fStat.from} · {$t('safari_styles_page.from_lower')} <span class="font-bold text-heading">{fStat.currency} {fStat.from.toLocaleString()}</span>{/if}</span>{/if}
          </div>
          <span class="mt-8 inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.16em] text-forest transition group-hover:text-emnel-gold">
            {$t('safari_styles_page.explore_name', { name: featured.name })} <ArrowRight size={15} strokeWidth={2.6} class="transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </a>
    </section>
  {/if}

  <!-- ── styles grid (part A) ─────────────────────────────────────────────── -->
  <section class="container-shell pb-4">
    <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ selector: '.style-card', y: 18, stagger: 0.05 }}>
      {#each restA as style (style.slug)}
        {@const image = styleImg(style)}
        {@const s = catStats[style.slug]}
        {@const label = decisionLabel(style)}
        <a href={hrefFor(style)} class="style-card group flex flex-col overflow-hidden border border-ink/10 bg-surface shadow-[0_14px_40px_rgba(28,26,22,0.07)] transition-all duration-300 hover:-translate-y-1 hover:border-emnel-gold/40 hover:shadow-[0_28px_64px_rgba(28,26,22,0.18)]">
          <div class="relative aspect-[16/10] overflow-hidden bg-deep-green">
            {#if image}
              <ResponsiveImage src={style.image_url} fallbackSrc={thumbUrl(style, 'image_url')} alt={style.name} imgClass="h-full w-full object-cover transition duration-500 group-hover:scale-105" sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" width={900} />
            {:else}
              <div class="absolute inset-0 bg-[linear-gradient(150deg,#153733_0%,#0f2a2a_46%,rgba(74,55,40,0.96)_100%)]"></div>
              <span class="pointer-events-none absolute inset-0 opacity-[0.06]" style="background-image: radial-gradient(circle, #fff 1px, transparent 1.5px); background-size: 22px 22px;" aria-hidden="true"></span>
            {/if}
            <span class="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,26,24,0)_35%,rgba(13,22,20,0.85)_100%)]"></span>
            {#if label}<span class="absolute left-4 top-4 bg-deep-green/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emnel-gold backdrop-blur">{label}</span>{/if}
            <h3 class="type-card absolute inset-x-5 bottom-4 text-white">{style.name}</h3>
          </div>
          <div class="flex flex-1 flex-col p-6">
            {#if blurb(style.description)}<p class="text-sm leading-[1.6] text-ink/70">{blurb(style.description)}</p>{/if}
            {#if style.who_its_for}<p class="mt-3 text-sm leading-[1.6] text-ink/60"><span class="font-bold text-clay">{$t('safari_styles_page.best_for')} </span>{blurb(style.who_its_for, 90)}</p>{/if}
            {#if style.highlights?.length}
              <div class="mt-4 flex flex-wrap gap-1.5">
                {#each style.highlights.slice(0, 3) as h}<span class="border border-ink/10 bg-sand/50 px-2.5 py-1 text-[11px] font-semibold text-ink/70">{h}</span>{/each}
              </div>
            {/if}
            <div class="mt-auto flex items-center justify-between gap-3 pt-6">
              <span class="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-forest transition group-hover:text-emnel-gold">
                {$t('safari_styles_page.explore_safaris')} <ArrowRight size={14} strokeWidth={2.6} class="transition-transform group-hover:translate-x-0.5" />
              </span>
              {#if s?.count}<span class="shrink-0 text-[12px] text-ink/50">{$t('safari_styles_page.trips_count', { count: s.count })}{#if s.from} · {$t('safari_styles_page.from_price', { price: `${s.currency} ${s.from.toLocaleString()}` })}{/if}</span>{/if}
            </div>
          </div>
        </a>
      {/each}
    </div>
  </section>

  <!-- ── inspiration / quote band ─────────────────────────────────────────── -->
  <section class="my-6 bg-deep-green text-white" use:fadeUpOnScroll={{ y: 16 }}>
    <div class="container-shell py-16 text-center md:py-20">
      <Quote size={34} class="mx-auto text-emnel-gold/70" strokeWidth={1.6} />
      <p class="mx-auto mt-5 max-w-3xl font-serif text-2xl font-light italic leading-[1.4] text-white md:text-[34px]">
        {$t('safari_styles_page.quote')}
      </p>
      <p class="mt-6 text-[11px] font-bold uppercase tracking-[0.2em] text-emnel-gold">{$t('safari_styles_page.quote_author')}</p>
    </div>
  </section>

  <!-- ── styles grid (part B) ─────────────────────────────────────────────── -->
  {#if restB.length}
    <section class="container-shell pb-4 pt-4">
      <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal={{ selector: '.style-card', y: 18, stagger: 0.05 }}>
        {#each restB as style (style.slug)}
          {@const image = styleImg(style)}
          {@const s = catStats[style.slug]}
          {@const label = decisionLabel(style)}
          <a href={hrefFor(style)} class="style-card group flex flex-col overflow-hidden border border-ink/10 bg-surface shadow-[0_14px_40px_rgba(28,26,22,0.07)] transition-all duration-300 hover:-translate-y-1 hover:border-emnel-gold/40 hover:shadow-[0_28px_64px_rgba(28,26,22,0.18)]">
            <div class="relative aspect-[16/10] overflow-hidden bg-deep-green">
              {#if image}
                <ResponsiveImage src={style.image_url} fallbackSrc={thumbUrl(style, 'image_url')} alt={style.name} imgClass="h-full w-full object-cover transition duration-500 group-hover:scale-105" sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" width={900} />
              {:else}
                <div class="absolute inset-0 bg-[linear-gradient(150deg,#153733_0%,#0f2a2a_46%,rgba(74,55,40,0.96)_100%)]"></div>
                <span class="pointer-events-none absolute inset-0 opacity-[0.06]" style="background-image: radial-gradient(circle, #fff 1px, transparent 1.5px); background-size: 22px 22px;" aria-hidden="true"></span>
              {/if}
              <span class="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,26,24,0)_35%,rgba(13,22,20,0.85)_100%)]"></span>
              {#if label}<span class="absolute left-4 top-4 bg-deep-green/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emnel-gold backdrop-blur">{label}</span>{/if}
              <h3 class="type-card absolute inset-x-5 bottom-4 text-white">{style.name}</h3>
            </div>
            <div class="flex flex-1 flex-col p-6">
              {#if blurb(style.description)}<p class="text-sm leading-[1.6] text-ink/70">{blurb(style.description)}</p>{/if}
              {#if style.who_its_for}<p class="mt-3 text-sm leading-[1.6] text-ink/60"><span class="font-bold text-clay">{$t('safari_styles_page.best_for')} </span>{blurb(style.who_its_for, 90)}</p>{/if}
              {#if style.highlights?.length}
                <div class="mt-4 flex flex-wrap gap-1.5">
                  {#each style.highlights.slice(0, 3) as h}<span class="border border-ink/10 bg-sand/50 px-2.5 py-1 text-[11px] font-semibold text-ink/70">{h}</span>{/each}
                </div>
              {/if}
              <div class="mt-auto flex items-center justify-between gap-3 pt-6">
                <span class="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-forest transition group-hover:text-emnel-gold">
                  {$t('safari_styles_page.explore_safaris')} <ArrowRight size={14} strokeWidth={2.6} class="transition-transform group-hover:translate-x-0.5" />
                </span>
                {#if s?.count}<span class="shrink-0 text-[12px] text-ink/50">{$t('safari_styles_page.trips_count', { count: s.count })}{#if s.from} · {$t('safari_styles_page.from_price', { price: `${s.currency} ${s.from.toLocaleString()}` })}{/if}</span>{/if}
              </div>
            </div>
          </a>
        {/each}
      </div>
    </section>
  {/if}

  <!-- ── premium final CTA ────────────────────────────────────────────────── -->
  <FinalCtaSection
    eyebrow={$t('safari_styles_page.cta_eyebrow')}
    title={$t('safari_styles_page.cta_title')}
    subtitle={$t('safari_styles_page.cta_subtitle')}
    primaryLabel={$t('safari_styles_page.cta_primary')}
    primaryHref={$lh('/plan-my-trip')}
    secondaryLabel={$t('safari_styles_page.cta_secondary')}
    secondaryHref={$lh('/contact')}
    points={[$t('safari_styles_page.stat_private'), $t('safari_styles_page.trust_guides'), $t('accommodation_page.point_no_obligation')]}
  />
{/if}
