<script lang="ts">
  import { t, quoted, locale } from '$lib/i18n/ui';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import { SITE_URL } from '$lib/config/env';
  import { page } from '$app/stores';
  import { ArrowRight, Check, ChevronDown } from '@lucide/svelte';
  import { fadeUpOnScroll, staggeredCardReveal } from '$lib/animations';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import GuidesTheme from '$lib/components/guides/GuidesTheme.svelte';
  import TrustLine from '$lib/components/guides/TrustLine.svelte';
  import GuideCard from '$lib/components/guides/GuideCard.svelte';
  import ReviewCard from '$lib/components/guides/ReviewCard.svelte';
  import FeaturedVideoTestimonial from '$lib/components/guides/FeaturedVideoTestimonial.svelte';
  import LiteYouTube from '$lib/components/guides/LiteYouTube.svelte';
  import { youTubeId } from '$lib/youtube';
  import { thumbUrl } from '$lib/img';
  import { ratingText, trustFromData } from '$lib/trust';
  import { breadcrumbLd, dedupeById, orgId, personId, personStub, videoLd, websiteId, type LdNode } from '$lib/guidesLd';
  import { firstNameOf, guidePath, relationsOf, toStub, type Guide, type GuideTestimonial } from '$lib/guides';
  import { founderSlugOf } from '$lib/organizationLd';
  import type { PageData } from './$types';

  export let data: PageData;

  type Section = {
    section_key: string;
    title?: string | null;
    subtitle?: string | null;
    content?: string | null;
    image_url?: string | null;
    button_text?: string | null;
    button_url?: string | null;
    extra_data?: Record<string, unknown> | null;
    is_active?: boolean;
  };

  // The `about_*` rows of the shared homepage_sections table, SSR-loaded in +page.ts.
  $: sections = (data.sections ?? {}) as unknown as Record<string, Section>;

  $: cms = (key: string, field: keyof Section, fallback = ''): string => {
    const value = sections[key]?.[field];
    return typeof value === 'string' && value.trim() ? value : fallback;
  };
  $: extra = (key: string): Record<string, unknown> => (sections[key]?.extra_data ?? {}) as Record<string, unknown>;
  $: ex = (key: string, field: string, fallback = ''): string => {
    const value = extra(key)[field];
    return typeof value === 'string' && value.trim() ? value : fallback;
  };
  $: on = (key: string): boolean => Boolean(sections[key]) && sections[key]?.is_active !== false;
  const list = <T,>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
  const paras = (value: string): string[] => value.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  type TeamEntry = { name: string; title: string; speciality?: string; years?: string; quote?: string; author?: string; image_url?: string };
  type Block = { title?: string; body?: string; items?: string[] };

  $: teamList = list<TeamEntry>(extra('about_guides').guides);
  $: givingBlocks = list<Block>(extra('about_giving').blocks);

  $: seoTitle = ex('about_seo', 'meta_title', $t('about_page.seo_title'));

  // ── Trust line: labels from site_trust, figures from rating_links (one source each) ──
  $: trust = trustFromData({ publicSettings: ($page.data.publicSettings ?? {}) as Record<string, unknown>, sections: data.sections });

  // ── The team reads from Guides once the guides pages are live (plan §6, phase B) ──
  $: live = data.guidesLive === true;
  $: published = (data.guides ?? []) as Guide[];
  const byOrder = (a: Guide, b: Guide) => a.display_order - b.display_order || a.name.localeCompare(b.name);
  $: family = published.filter((g) => g.is_family).sort(byOrder);
  $: otherGuides = published.filter((g) => !g.is_family).sort(byOrder);
  // While the setting is off, or if the guides could not be read, the existing list stays.
  $: teamFromGuides = live && published.length > 0;
  $: stubs = published.map(toStub);
  // A link from the founder's story to one guide's profile: the guide and the words
  // are chosen in Admin › About, and it shows only while that profile is published.
  $: storyGuideSlug = ex('about_founder', 'guide_link_slug').trim();
  $: storyGuide = live && storyGuideSlug ? published.find((g) => g.slug === storyGuideSlug) ?? null : null;
  $: storyGuideText = storyGuide ? ex('about_founder', 'guide_link_text', $t('guides.meet', { name: firstNameOf(storyGuide) })) : '';

  // ── Licences: the CMS list, with the per-guide licence line only once guides are live ──
  const PROFILE_LINE = /licen[cs]e is shown on (?:their|his|her) own profile/i;
  $: cmsLicences = list<unknown>(extra('about_licences').items).filter((item): item is string => typeof item === 'string' && !!item.trim());
  $: licences = live
    ? cmsLicences.some((item) => PROFILE_LINE.test(item))
      ? cmsLicences
      : [...cmsLicences, $t('about_page.licences_on_profiles')]
    : cmsLicences.filter((item) => !PROFILE_LINE.test(item));
  $: showLicences = on('about_licences') && (licences.length > 0 || trust.ratings.length > 0);

  // ── In our guests' words: up to three items chosen for About, each with a source ──
  $: guestWords = (data.guestWords ?? []) as GuideTestimonial[];
  $: guestVideos = guestWords.filter((item) => item.kind !== 'written');
  $: guestReviews = guestWords.filter((item) => item.kind === 'written');
  const reviewGuide = (item: GuideTestimonial, guides: Guide[]) =>
    item.guide_link_mode === 'review_of_guide' ? guides.find((g) => item.guide_ids.includes(g.id)) ?? null : null;

  // ── How it began: the film loads nothing from YouTube until it is clicked ──
  // The same parser the admin uses, so every link it accepts plays here. A
  // Vimeo link saved before the admin went YouTube-only still plays in Vimeo's
  // own player; any other link shows nothing rather than a frame that would
  // load a third-party page on arrival.
  const vimeoEmbed = (raw: string): string => {
    const vimeo = raw.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : '';
  };
  $: beginningVideo = ex('about_beginning', 'video_url');
  $: beginningId = youTubeId(beginningVideo) ?? '';
  $: beginningVimeo = beginningId ? '' : vimeoEmbed(beginningVideo);
  $: filmTitle = ex('about_beginning', 'video_title', ex('about_beginning', 'video_caption', $t('about_page.film_caption')));

  const eyebrowCls = 'g-eyebrow';

  // Editorial typography for CMS prose. The copy is written in short, deliberate
  // beats ("He's still in Arusha.") — rendering every paragraph at the same size
  // flattens that. So: the opening paragraph leads, and the short standalone
  // lines are set as serif statements, which is how they read out loud.
  const isStatement = (p: string) => p.length <= 72;
  const paraClass = (p: string, i: number, tone: 'light' | 'dark' = 'light'): string => {
    const body = tone === 'dark' ? 'text-white/75' : 'text-ink/80';
    const lead = tone === 'dark' ? 'text-white/85' : 'text-ink/85';
    const strong = tone === 'dark' ? 'text-white' : 'text-heading';
    // Short beats become serif statements that punctuate the column.
    if (isStatement(p)) return `font-serif text-[21px] font-medium italic leading-[1.45] md:text-[23px] ${strong}`;
    // The opening paragraph carries a drop cap as the entry point.
    if (i === 0) return `dropcap text-base leading-[1.75] ${lead}`;
    return `text-base leading-[1.75] ${body}`;
  };

  // ── Structured data: AboutPage, its breadcrumb, and (once live) the team ──
  const ref = (id: string) => ({ '@id': id });
  $: site = String(data.site || (SITE_URL || $page.url.origin)).replace(/\/+$/, '');
  $: aboutUrl = `${site}/about`;
  $: liveTitle = String(($page.data as { seoOverride?: { title?: string | null } | null }).seoOverride?.title ?? '').trim() || seoTitle;
  $: filmLd = beginningId
    ? videoLd(
        {
          id: 'beginning',
          kind: 'video_film',
          client_name: null,
          client_country: null,
          rating: null,
          message: null,
          platform: null,
          source_url: null,
          trip_name: null,
          travel_month: null,
          video_id: beginningId,
          video_upload_date: ex('about_beginning', 'video_upload_date') || null,
          video_duration: ex('about_beginning', 'video_duration') || null,
          video_title: ex('about_beginning', 'video_title') || null,
          video_subtitle: null,
          video_description: ex('about_beginning', 'video_description') || null,
          video_transcript: null,
          poster_url: null,
          series: null,
          series_order: null,
          guide_ids: [],
          guide_link_mode: 'trip_run_by_emnel',
          tour_ids: [],
          is_featured: false,
          sort_order: 0
        },
        aboutUrl,
        site
      )
    : null;
  const personNode = (guide: Guide, all: Guide[], base: string): LdNode => {
    const { parents, children, siblings } = relationsOf(guide, all);
    const ids = (people: Guide[]) => people.map((p) => ref(personId(base, p.slug)));
    return {
      ...personStub(toStub(guide), base),
      ...(parents.length ? { parent: ids(parents) } : {}),
      ...(children.length ? { children: ids(children) } : {}),
      ...(siblings.length ? { sibling: ids(siblings) } : {})
    };
  };
  // The founder is the guide chosen in Admin › Settings › Brand.
  $: founderSlug = founderSlugOf(($page.data.publicSettings ?? {}) as Record<string, unknown>);
  $: founderGuide = founderSlug ? published.find((g) => g.slug === founderSlug) ?? null : null;
  $: ld = {
    '@graph': dedupeById([
      {
        '@type': 'AboutPage',
        '@id': `${aboutUrl}#webpage`,
        url: aboutUrl,
        name: liveTitle,
        isPartOf: ref(websiteId(site)),
        about: ref(orgId(site)),
        mainEntity: ref(orgId(site)),
        breadcrumb: ref(`${aboutUrl}#breadcrumb`),
        ...(live ? { significantLink: `${site}/our-guides` } : {}),
        // Like the rest of the site, translated copies point at the English page's
        // url and @id, so the language is only stated on the English page itself.
        ...($locale === 'en' ? { inLanguage: 'en-GB' } : {})
      },
      breadcrumbLd(aboutUrl, [
        { name: 'Home', url: `${site}/` },
        { name: 'About', url: aboutUrl }
      ]),
      ...(teamFromGuides
        ? [
            {
              '@id': orgId(site),
              employee: published.map((g) => ref(personId(site, g.slug))),
              ...(founderGuide ? { founder: ref(personId(site, founderGuide.slug)) } : {})
            },
            ...published.map((g) => personNode(g, published, site))
          ]
        : []),
      filmLd,
      ...guestVideos.map((item) => videoLd(item, aboutUrl, site, stubs))
    ])
  };
</script>

<JsonLd data={ld} />

<GuidesTheme className="about">
  <!-- ── Hero (original design, now CMS-driven) ────────────────────────────── -->
  {#if on('about_hero')}
    <section class="relative overflow-hidden bg-deep-green text-white">
      {#if cms('about_hero', 'image_url')}
        <ResponsiveImage
          imgClass="absolute inset-0 h-full w-full object-cover object-center"
          src={cms('about_hero', 'image_url')}
          fallbackSrc={thumbUrl(sections.about_hero ?? {}, 'image_url')}
          alt={ex('about_hero', 'image_alt', cms('about_hero', 'title'))}
          width={1900}
          sizes="100vw"
          eager
          priority
        />
        <div class="absolute inset-0 bg-[linear-gradient(90deg,rgba(28,26,22,0.52)_0%,rgba(28,26,22,0.28)_38%,transparent_100%)]"></div>
        <div class="absolute inset-0 bg-[linear-gradient(180deg,rgba(28,26,22,0.12)_0%,transparent_32%,rgba(28,26,22,0.4)_100%)]"></div>
      {/if}

      <div class="relative z-10 mx-auto flex min-h-[560px] w-full max-w-[1500px] items-center px-5 py-24 md:min-h-[660px] md:px-8 md:py-28">
        <div class="max-w-[840px] [text-shadow:0_2px_18px_rgba(0,0,0,0.5)]">
          {#if ex('about_hero', 'eyebrow')}
            <p class="brand-eyebrow">{ex('about_hero', 'eyebrow')}</p>
          {/if}
          <h1 class="type-h1 mt-6">
            {cms('about_hero', 'title')}
          </h1>
          {#if cms('about_hero', 'subtitle')}
            <p class="type-lead mt-7 max-w-[680px] text-white/85">{cms('about_hero', 'subtitle')}</p>
          {/if}

          <div class="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center">
            {#if cms('about_hero', 'button_text') && cms('about_hero', 'button_url')}
              <a class="g-btn g-btn--gold" href={cms('about_hero', 'button_url')}>
                {cms('about_hero', 'button_text')} <ArrowRight size={17} strokeWidth={2.4} />
              </a>
            {/if}
            {#if ex('about_hero', 'secondary_cta') && ex('about_hero', 'secondary_href')}
              <a class="g-btn hero-outline" href={ex('about_hero', 'secondary_href')}>
                {ex('about_hero', 'secondary_cta')}
              </a>
            {/if}
          </div>
        </div>
      </div>
    </section>
  {/if}

  <!-- ── Trust line (site_trust, shared with the homepage and /our-guides) ──── -->
  {#if trust.items.length}
    <div class="trust-strip">
      <div class="container-shell">
        <TrustLine items={trust.items} />
      </div>
    </div>
  {/if}

  <!-- ── Story behind the name — two columns ───────────────────────────────── -->
  {#if on('about_founder')}
    <section class="py-14 md:py-20">
      <div class="container-shell grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:gap-14">
        <div class="lg:sticky lg:top-28">
          {#if ex('about_founder', 'eyebrow')}<p class={eyebrowCls}>{ex('about_founder', 'eyebrow')}</p>{/if}
          <h2 class="type-h2 mt-3 text-heading">
            {cms('about_founder', 'title')}
          </h2>
          {#if ex('about_founder', 'quote')}
            <blockquote class="mt-6 font-serif text-[21px] italic leading-8 text-heading">
              {ex('about_founder', 'quote')}
            </blockquote>
          {/if}
          {#if cms('about_founder', 'image_url')}
            <figure class="mt-7">
              <div class="aspect-[4/5] overflow-hidden rounded-[6px] bg-deep-green">
                <ResponsiveImage
                  imgClass="h-full w-full object-cover"
                  src={cms('about_founder', 'image_url')}
                  fallbackSrc={thumbUrl(sections.about_founder ?? {}, 'image_url')}
                  alt={ex('about_founder', 'image_caption', cms('about_founder', 'title'))}
                  width={900}
                  sizes="(min-width:1024px) 45vw, 100vw"
                />
              </div>
              {#if ex('about_founder', 'image_caption')}
                <figcaption class="mt-2.5 text-sm leading-[1.6] text-ink/70">{ex('about_founder', 'image_caption')}</figcaption>
              {/if}
            </figure>
          {/if}
          {#if cms('about_founder', 'button_text') && cms('about_founder', 'button_url')}
            <a class="g-link mt-6 inline-flex items-center gap-2 text-[15px]" href={cms('about_founder', 'button_url')}>
              {cms('about_founder', 'button_text')} <ArrowRight size={15} />
            </a>
          {/if}
        </div>

        <!-- narrative: constrained measure, with the short beats set as statements -->
        <div class="max-w-[62ch] space-y-5 lg:pt-2">
          {#each paras(cms('about_founder', 'content')) as p, i}
            <p class={paraClass(p, i)}>{p}</p>
          {/each}
          {#if storyGuide}
            <p><a class="g-link" href={guidePath(storyGuide.slug)}>{storyGuideText}</a></p>
          {/if}
        </div>
      </div>
    </section>
  {/if}

  <!-- ── How it began (text + film side by side) ───────────────────────────── -->
  {#if on('about_beginning')}
    <section class="border-t border-ink/10 py-14 md:py-20" use:fadeUpOnScroll={{ y: 14 }}>
      <div class="container-shell grid gap-10 lg:grid-cols-2 lg:items-start lg:gap-14">
        <div>
          {#if ex('about_beginning', 'eyebrow')}<p class={eyebrowCls}>{ex('about_beginning', 'eyebrow')}</p>{/if}
          <h2 class="type-h2 mt-3 text-heading">
            {cms('about_beginning', 'title')}
          </h2>
          <div class="mt-6 max-w-[62ch] space-y-5">
            {#each paras(cms('about_beginning', 'content')) as p, i}
              <p class={paraClass(p, i)}>{p}</p>
            {/each}
          </div>
        </div>

        <div class="lg:sticky lg:top-28">
          {#if beginningId || beginningVimeo}
            <figure>
              {#if beginningId}
                <LiteYouTube videoId={beginningId} title={filmTitle} duration={ex('about_beginning', 'video_duration') || null} />
              {:else}
                <div class="aspect-video w-full overflow-hidden rounded-[6px] bg-deep-green">
                  <iframe
                    class="h-full w-full"
                    src={beginningVimeo}
                    title={filmTitle}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowfullscreen
                  ></iframe>
                </div>
              {/if}
              {#if ex('about_beginning', 'video_caption')}
                <figcaption class="g-small mt-2.5">{ex('about_beginning', 'video_caption')}</figcaption>
              {/if}
            </figure>
          {/if}
          {#if ex('about_beginning', 'closing')}
            <div class="space-y-4 {beginningId || beginningVimeo ? 'mt-7 border-t border-ink/10 pt-6' : ''}">
              {#each paras(ex('about_beginning', 'closing')) as p, i}
                <p class={paraClass(p, i)}>{p}</p>
              {/each}
            </div>
          {/if}
        </div>
      </div>
    </section>
  {/if}

  <!-- ── What we do today ──────────────────────────────────────────────────── -->
  {#if on('about_what_we_do')}
    <section class="border-t border-ink/10 py-14 md:py-20">
      <div class="container-shell">
        {#if ex('about_what_we_do', 'eyebrow')}<p class={eyebrowCls}>{ex('about_what_we_do', 'eyebrow')}</p>{/if}
        <h2 class="type-h2 mt-3 text-heading">
          {cms('about_what_we_do', 'title')}
        </h2>
        <div class="mt-6 max-w-[66ch] space-y-5">
          {#each paras(cms('about_what_we_do', 'content')) as p, i}
            <p class={paraClass(p, i)}>{p}</p>
          {/each}
        </div>
      </div>
    </section>
  {/if}

  <!-- ── The team (#team and its heading always render) ────────────────────── -->
  <section id="team" class="scroll-mt-24 border-t border-ink/10 py-14 md:py-20" aria-labelledby="team-title" use:fadeUpOnScroll={{ y: 14 }}>
    <div class="container-shell">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="max-w-[720px]">
          {#if on('about_guides') && cms('about_guides', 'subtitle')}<p class={eyebrowCls}>{cms('about_guides', 'subtitle')}</p>{/if}
          <h2 id="team-title" class="type-h2 mt-3 text-heading">
            {cms('about_guides', 'title', $t('about_page.team_title'))}
          </h2>
          {#if on('about_guides') && cms('about_guides', 'content')}
            <p class="mt-4 text-base leading-[1.75] text-ink/80">{paras(cms('about_guides', 'content')).join(' ')}</p>
          {/if}
        </div>
        {#if !teamFromGuides && on('about_guides') && cms('about_guides', 'button_text') && cms('about_guides', 'button_url')}
          <a class="g-link inline-flex items-center gap-2 text-[15px]" href={cms('about_guides', 'button_url')}>
            {cms('about_guides', 'button_text')} <ArrowRight size={15} />
          </a>
        {/if}
      </div>

      {#if teamFromGuides}
        {#if family.length}
          <h3 class="g-eyebrow mt-10">{ex('about_guides', 'family_heading', $t('about_page.laizer_family'))}</h3>
          <ul class="team-grid team-grid--family mt-5" role="list">
            {#each family as guide (guide.id)}
              <li><GuideCard {guide} size="family" eyebrow={guide.family_relation} headingLevel={4} /></li>
            {/each}
          </ul>
        {/if}
        {#if otherGuides.length}
          <h3 class="g-eyebrow mt-12">{ex('about_guides', 'guides_heading', $t('about_page.our_guides'))}</h3>
          <ul class="team-grid team-grid--small mt-5" role="list">
            {#each otherGuides as guide (guide.id)}
              <li><GuideCard {guide} size="small" headingLevel={4} /></li>
            {/each}
          </ul>
        {/if}
        <div class="mt-10 border-t border-ink/10 pt-8">
          <a class="g-btn" href="/our-guides">{ex('about_guides', 'all_guides_button', $t('about_page.meet_all_guides'))}</a>
        </div>
      {:else if on('about_guides') && teamList.length}
        <div class="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" use:staggeredCardReveal={{ y: 14, stagger: 0.05 }}>
          {#each teamList as g (g.name)}
            <article class="g-card flex h-full flex-col p-5">
              {#if g.image_url}
                <div class="mb-4 aspect-square overflow-hidden rounded-[4px] bg-deep-green">
                  <ResponsiveImage imgClass="h-full w-full object-cover" src={g.image_url} alt={g.name} width={600} sizes="(min-width:1024px) 25vw, 50vw" />
                </div>
              {/if}
              <h3 class="type-card text-heading">{g.name}</h3>
              {#if g.title}<p class="role mt-1 text-[13px] font-semibold">{g.title}</p>{/if}
              {#if g.speciality}<p class="mt-2.5 text-sm leading-[1.6] text-ink/80">{g.speciality}</p>{/if}
              {#if g.years}<p class="mt-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink/70">{g.years}</p>{/if}
              {#if g.quote}
                <blockquote class="mt-4 border-t border-ink/10 pt-4 font-serif text-base italic leading-[1.6] text-ink/80">{$quoted(g.quote)}</blockquote>
                {#if g.author}<p class="mt-2 text-[12px] font-medium text-ink/70">— {g.author}</p>{/if}
              {/if}
            </article>
          {/each}
        </div>
      {/if}
    </div>
  </section>

  <!-- ── In our guests' words (only items chosen for About that have a source) ── -->
  {#if guestWords.length}
    <section class="border-t border-ink/10 py-14 md:py-20" aria-labelledby="guest-words-title">
      <div class="container-shell">
        <h2 id="guest-words-title" class="type-h2 text-heading">{$t('about_page.guest_words')}</h2>
        {#if guestVideos.length}
          <div class="mt-8 grid gap-12">
            {#each guestVideos as item (item.id)}
              <FeaturedVideoTestimonial {item} guides={teamFromGuides ? published : []} />
            {/each}
          </div>
        {/if}
        {#if guestReviews.length}
          <div class="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {#each guestReviews as item (item.id)}
              <ReviewCard {item} guide={teamFromGuides ? reviewGuide(item, published) : null} />
            {/each}
          </div>
        {/if}
      </div>
    </section>
  {/if}

  <!-- ── Licences & certifications ─────────────────────────────────────────── -->
  {#if showLicences}
    <section class="py-14 md:py-20">
      <div class="container-shell">
        <div class="g-card p-6 md:p-8">
          <h2 class="type-card text-heading">{cms('about_licences', 'title')}</h2>
          {#if cms('about_licences', 'content')}
            <p class="mt-3 text-sm leading-[1.6] text-ink/80">{paras(cms('about_licences', 'content'))[0]}</p>
          {/if}
          <ul class="mt-5 grid gap-3">
            {#each licences as item}
              <li class="flex items-start gap-2.5 text-sm leading-[1.6] text-heading">
                <Check size={16} class="licence-tick mt-0.5 shrink-0" strokeWidth={2.6} />
                {item}
              </li>
            {/each}
            {#if trust.ratings.length}
              <li class="flex items-start gap-2.5 text-sm leading-[1.6] text-heading">
                <Check size={16} class="licence-tick mt-0.5 shrink-0" strokeWidth={2.6} />
                <span>
                  {#each trust.ratings as rating, i (rating.platform + rating.label)}{#if i > 0}{' · '}{/if}{#if rating.url}<a class="g-link font-normal" href={rating.url} target="_blank" rel="noopener">{ratingText(rating, $locale)}</a>{:else}{ratingText(rating, $locale)}{/if}{/each}
                </span>
              </li>
            {/if}
          </ul>
        </div>
      </div>
    </section>
  {/if}

  <!-- ── Giving back — intro + collapsible detail (keeps the page short) ───── -->
  {#if on('about_giving')}
    <section class="bg-deep-green py-14 text-white md:py-20">
      <div class="container-shell">
        <div class="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-start lg:gap-14">
          <!-- Intro lives here (not in the right column) so the two sides carry
               comparable weight; sticky keeps it alongside the accordion stack. -->
          <div class="lg:sticky lg:top-28 lg:self-start">
            {#if cms('about_giving', 'title')}
              <p class="eyebrow text-emnel-gold">{cms('about_giving', 'title')}</p>
            {/if}
            {#if cms('about_giving', 'subtitle')}
              <h2 class="type-h2 mt-3 text-white">{cms('about_giving', 'subtitle')}</h2>
            {/if}
            {#if cms('about_giving', 'content')}
              <div class="mt-6 max-w-[58ch] space-y-4">
                {#each paras(cms('about_giving', 'content')) as p, i}
                  <p class={paraClass(p, i, 'dark')}>{p}</p>
                {/each}
              </div>
            {/if}
            {#if ex('about_giving', 'highlight')}
              <p class="mt-6 rounded-[6px] border border-emnel-gold/40 bg-emnel-gold/10 p-4 font-serif text-lg italic leading-[1.6] text-emnel-gold">
                {ex('about_giving', 'highlight')}
              </p>
            {/if}
            {#if cms('about_giving', 'button_text') && cms('about_giving', 'button_url')}
              <a
                class="g-btn mt-6 border-emnel-gold bg-transparent text-emnel-gold hover:bg-emnel-gold hover:text-deep-green"
                href={cms('about_giving', 'button_url')}
                target="_blank"
                rel="noopener noreferrer"
              >
                {cms('about_giving', 'button_text')} <ArrowRight size={15} />
              </a>
            {/if}
          </div>

          <div>
            {#if givingBlocks.length}
              <div class="grid gap-2">
                {#each givingBlocks as block, i}
                  <details class="group rounded-[6px] border border-white/[0.12] bg-white/[0.04]" open={i === 0}>
                    <summary class="flex cursor-pointer list-none items-center justify-between gap-4 p-4">
                      <h3 class="type-card text-white">{block.title}</h3>
                      <span class="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/25 text-white/70 transition group-open:rotate-180">
                        <ChevronDown size={15} />
                      </span>
                    </summary>
                    <div class="border-t border-white/10 px-4 pb-5 pt-4">
                      {#if block.body}
                        <div class="grid gap-3.5 text-base leading-[1.75] text-emnel-gold/90">
                          {#each paras(block.body) as p}
                            <p>{p}</p>
                          {/each}
                        </div>
                      {/if}
                      {#if block.items?.length}
                        <ul class="mt-4 grid gap-2 sm:grid-cols-2">
                          {#each block.items as item}
                            <li class="flex items-start gap-2.5 text-base leading-[1.6] text-emnel-gold/90">
                              <span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emnel-gold"></span>{item}
                            </li>
                          {/each}
                        </ul>
                      {/if}
                    </div>
                  </details>
                {/each}
              </div>
            {/if}
          </div>
        </div>
      </div>
    </section>
  {/if}

  <!-- ── Closing narrative + final CTA (merged) ────────────────────────────── -->
  {#if on('about_closing') || on('about_cta')}
    <section class="py-14 md:py-20">
      <div class="container-shell grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-14">
        {#if on('about_closing')}
          <div class="g-card p-7 md:p-9">
            <h2 class="type-h2 text-heading">{cms('about_closing', 'title')}</h2>
            <div class="mt-5 max-w-[62ch] space-y-4">
              {#each paras(cms('about_closing', 'content')) as p, i}
                <p class={paraClass(p, i)}>{p}</p>
              {/each}
            </div>
          </div>
        {/if}

        {#if on('about_cta')}
          <div class="cta-card rounded-[6px] p-7 text-white md:p-9">
            <h2 class="type-h2">{cms('about_cta', 'title')}</h2>
            {#if cms('about_cta', 'subtitle')}
              <p class="mt-4 text-base leading-[1.75] text-white/80">{cms('about_cta', 'subtitle')}</p>
            {/if}
            {#if cms('about_cta', 'button_text') && cms('about_cta', 'button_url')}
              <a class="g-btn g-btn--gold mt-7" href={cms('about_cta', 'button_url')}>
                {cms('about_cta', 'button_text')} <ArrowRight size={16} strokeWidth={2.5} />
              </a>
            {/if}
            {#if ex('about_cta', 'footnote')}
              <p class="mt-7 border-t border-white/15 pt-5 text-[13px] text-white/75">
                {ex('about_cta', 'footnote')}
              </p>
            {/if}
          </div>
        {/if}
      </div>
    </section>
  {/if}
</GuidesTheme>

<style>
  /* Native disclosure marker off — the chevron button is the affordance. */
  details > summary::-webkit-details-marker {
    display: none;
  }

  /* Drop cap on the opening paragraph of each narrative, in the accent
     (gold on the light ground is too faint to read). */
  .dropcap::first-letter {
    float: left;
    margin: 0.06em 0.09em 0 0;
    font-family: var(--g-serif, 'Cormorant Garamond', Georgia, serif);
    font-size: 3.5em;
    font-weight: 600;
    line-height: 0.8;
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  /* The outline button on the dark hero. */
  .hero-outline {
    background: transparent;
    border-color: var(--g-gold);
    color: #fff;
  }

  .hero-outline:hover {
    background: var(--g-gold);
    color: var(--g-ink);
  }

  /* The trust line as a white band under the hero, as on the board. */
  .trust-strip {
    padding-block: 18px;
    background: var(--g-card);
    border-bottom: 1px solid var(--g-line);
  }

  /* Old team list (until the guides go live): role in the accent, not gold. */
  .role {
    color: var(--g-accent);
  }

  .team-grid {
    display: grid;
    gap: 20px;
    margin-inline: 0;
    padding: 0;
    list-style: none;
  }

  .team-grid--family {
    grid-template-columns: 1fr;
  }

  .team-grid--small {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (min-width: 640px) {
    .team-grid--family {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .team-grid--small {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @media (min-width: 1024px) {
    .team-grid--family {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .team-grid--small {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }

  :global(.theme-guides .licence-tick) {
    color: var(--g-green);
  }

  .cta-card {
    background: var(--g-ink);
  }
</style>
