<script lang="ts">
  import { ArrowRight } from '@lucide/svelte';
  import DestinationFeatureCard from '$lib/components/public/DestinationFeatureCard.svelte';
  import FAQAccordion from '$lib/components/public/FAQAccordion.svelte';
  import FinalCtaSection from '$lib/components/public/FinalCtaSection.svelte';
  import FounderStorySection from '$lib/components/public/FounderStorySection.svelte';
  import GallerySection from '$lib/components/public/GallerySection.svelte';
  import GuestReviewsSection from '$lib/components/public/GuestReviewsSection.svelte';
  import HeroSection from '$lib/components/public/HeroSection.svelte';
  import HomeProofStrip from '$lib/components/public/HomeProofStrip.svelte';
  import JourneyStylesSection from '$lib/components/public/JourneyStylesSection.svelte';
  import JournalFeatureSection from '$lib/components/public/JournalFeatureSection.svelte';
  import PartnerStrip from '$lib/components/public/PartnerStrip.svelte';
  import PriceRangeBlock from '$lib/components/public/PriceRangeBlock.svelte';
  import QuickEnquiryForm from '$lib/components/public/QuickEnquiryForm.svelte';
  import SafariParksIntroSection from '$lib/components/public/SafariParksIntroSection.svelte';
  import SafariProcessSection from '$lib/components/public/SafariProcessSection.svelte';
  import SafariShowcaseGrid from '$lib/components/public/SafariShowcaseGrid.svelte';
  import SectionHeader from '$lib/components/public/SectionHeader.svelte';
  import WhyEmnelSection from '$lib/components/public/WhyEmnelSection.svelte';
  import { sectionReveal, staggeredCardReveal } from '$lib/animations';
  import { orderedHomeSections } from '$lib/homeSections';
  import { t, lh } from '$lib/i18n/ui';
  import { ratingLinks, sectionLive, trustItems } from '$lib/trust';
  import type { BlogPost, Destination, FAQ, GalleryItem, Testimonial, Tour, TravelStyle } from '$lib/types';
  import type { PageData } from './$types';

  export let data: PageData;

  type HomeSection = {
    button_text?: string | null;
    button_url?: string | null;
    content?: string | null;
    extra_data?: Record<string, unknown> | null;
    image_url?: string | null;
    is_active?: boolean | null;
    section_key: string;
    sort_order?: number | null;
    subtitle?: string | null;
    title?: string | null;
  };

  // All conversion-critical collections arrive SSR-loaded from +page.ts. The
  // first commercial section therefore contains real products, prices and
  // durations in the initial HTML instead of appearing after hydration.
  $: tours = (data.tours ?? []) as Tour[];
  $: destinations = (data.destinations ?? []) as Destination[];
  $: faqs = (data.faqs ?? []) as FAQ[];
  $: gallery = (data.gallery ?? []) as GalleryItem[];
  $: testimonials = (data.testimonials ?? []) as Testimonial[];
  $: posts = (data.posts ?? []) as BlogPost[];
  $: styles = (data.styles ?? []) as TravelStyle[];
  $: styleTours = (data.styleTours ?? []) as Tour[];
  $: rows = (data.sectionRows ?? []) as unknown as HomeSection[];

  // The page, top to bottom, exactly as the CMS homepage editor orders it
  // (Admin › Homepage): its sort order, its Active switches. See
  // $lib/homeSections for the list both sides share. A section whose content is
  // empty (no reviews, no posts yet…) hides itself and appears once there is some.
  $: sections = orderedHomeSections(rows).filter(({ def, row }) => hasContent(def.key, row));

  // Reactive so `sections` recomputes after the collections it reads.
  $: hasContent = (key: string, row: HomeSection | null) => {
    switch (key) {
      case 'travel_styles': return styles.length > 0;
      case 'featured_tours': return tours.length > 0;
      case 'cost_ranges': return costRows(row).length > 0;
      case 'testimonials': return testimonials.length > 0;
      case 'featured_destinations': return destinations.length > 0;
      case 'gallery': return gallery.length > 0;
      case 'blog_preview': return posts.length > 0;
      case 'faq': return faqs.length > 0;
      case 'partners': return (list(row, 'logos') ?? []).length > 0;
      default: return true;
    }
  };

  // Why Emnel is a dark band unless a dark section sits right next to it (the
  // founder story does whenever there are no reviews between them): two dark
  // bands in a row read as one.
  const DARK = new Set(['founder_story', 'blog_preview', 'safari_parks_intro', 'final_cta']);
  $: toneAt = (index: number): 'dark' | 'light' =>
    [sections[index - 1], sections[index + 1]].some((s) => s && DARK.has(s.def.key)) ? 'light' : 'dark';

  // ── reading one section's CMS fields ──────────────────────────────────────
  // A field the editor filled in always wins. Built-in text only stands in for
  // a field left empty, so a saved section never shows stale default copy.
  const text = (row: HomeSection | null, field: 'title' | 'subtitle' | 'content' | 'image_url' | 'button_text' | 'button_url', fallback: string) => {
    const value = row?.[field];
    return typeof value === 'string' && value.trim() ? value : fallback;
  };
  const extra = (row: HomeSection | null): Record<string, unknown> =>
    row?.extra_data && typeof row.extra_data === 'object' && !Array.isArray(row.extra_data) ? row.extra_data : {};
  const extraText = (row: HomeSection | null, key: string, fallback: string) => {
    const value = extra(row)[key];
    return typeof value === 'string' && value.trim() ? value : fallback;
  };
  /** "Choose your journey" card images set in Admin › Homepage, by style slug. */
  const cardImagesOf = (row: HomeSection | null): Record<string, string> => {
    const raw = extra(row).card_images;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([, v]) => typeof v === 'string' && v.trim())) as Record<string, string>;
  };
  /**
   * The italic second half of a split heading. Its default only belongs to the
   * default title: under an edited title ("Signature Journeys") the old accent
   * ("Safaris") would read as one garbled headline, so it is left blank unless
   * the editor wrote one.
   */
  const accent = (row: HomeSection | null, fallback: string) => {
    if (!row?.title?.trim()) return fallback;
    const value = extra(row).accent_title;
    return typeof value === 'string' ? value : '';
  };
  const list = (row: HomeSection | null, key: string) => {
    const value = extra(row)[key];
    return Array.isArray(value) ? value : undefined;
  };

  // Overlay settings shared by the hero and the closing band.
  const overlay = (row: HomeSection | null, opacity: number) => {
    const ex = extra(row);
    return {
      overlayColor: typeof ex.overlay_color === 'string' ? ex.overlay_color : '#1C1A16',
      overlayOpacity: typeof ex.overlay_opacity === 'number' ? ex.overlay_opacity : opacity,
      overlayGradient: ex.overlay_gradient !== false,
      imagePosition: typeof ex.media_position === 'string' ? ex.media_position : 'center',
      videoUrl: typeof ex.background_video === 'string' ? ex.background_video : ''
    };
  };

  // Cost ranges: only complete rows (a label and a price) are shown.
  const costRows = (row: HomeSection | null) =>
    (list(row, 'ranges') ?? [])
      .map((r) => r as Record<string, unknown>)
      .filter((r) => typeof r.label === 'string' && r.label.trim() && typeof r.from === 'string' && r.from.trim())
      .map((r) => ({ label: String(r.label), from: String(r.from), note: typeof r.note === 'string' ? r.note : undefined, image: typeof r.image === 'string' ? r.image : undefined }));

  // Reviews show once: in their own section when it is on, else beside the photos.
  $: reviewsSectionOn = sections.some(({ def }) => def.key === 'testimonials');
  // The hero's score line links to the reviews section when it is on the page.
  $: reviewsHref = reviewsSectionOn ? '#guest-reviews' : '#recent-safaris';
  // The review figures from Settings (rating_links), the same everywhere.
  $: ratings = ratingLinks((data.publicSettings ?? {}) as Record<string, unknown>);
  // The trust line from the shared site_trust row (Admin › Homepage); the
  // hero's own line stands in only while that row is missing or switched off.
  $: siteTrust = (() => {
    const row = ((data.sections ?? {}) as Record<string, Record<string, unknown> | undefined>).site_trust ?? null;
    return sectionLive(row) ? trustItems(row).map((item) => item.label).join(' · ') : '';
  })();

  const lines = (row: HomeSection | null) => {
    const value = list(row, 'points');
    return value?.filter((p): p is string => typeof p === 'string' && p.trim().length > 0);
  };

  // Built-in defaults, reactive so they follow the page language.
  $: DEFAULT_PARKS_CONTENT = $t('home_page.parks_content');
  $: DEFAULT_FOUNDER_CONTENT = $t('home_page.founder_content');
  $: DEFAULT_WHY_CONTENT = $t('home_page.parks_content');
  $: DEFAULT_PROMISES = [$t('home_page.promise_1'), $t('home_page.promise_2'), $t('home_page.promise_3'), $t('home_page.promise_4')];
  $: DEFAULT_SHOWCASE_CONTENT = $t('home_page.showcase_content');
</script>

{#each sections as { def, row }, index (def.key)}
  {#if def.key === 'hero'}
    {@const o = overlay(row, 0.3)}
    <HeroSection
      title={text(row, 'title', $t('home_page.hero_title'))}
      description={text(row, 'subtitle', $t('home_page.hero_description'))}
      eyebrow={extraText(row, 'eyebrow', $t('home_page.hero_eyebrow'))}
      imageUrl={text(row, 'image_url', '')}
      videoUrl={o.videoUrl}
      imagePosition={o.imagePosition}
      primaryCta={text(row, 'button_text', $t('cta.plan_my_safari'))}
      primaryCtaUrl={$lh(text(row, 'button_url', '/plan-my-trip'))}
      secondaryCta={extraText(row, 'secondary_cta_text', $t('home_page.hero_secondary'))}
      secondaryCtaUrl={$lh(extraText(row, 'secondary_cta_url', '/tours'))}
      trustLine={siteTrust || extraText(row, 'trust_line', $t('home_page.hero_trust'))}
      overlayColor={o.overlayColor}
      overlayOpacity={o.overlayOpacity}
      overlayGradient={o.overlayGradient}
      {ratings}
      {reviewsHref}
    />
    <HomeProofStrip />

  {:else if def.key === 'travel_styles'}
    <div id="choose-your-journey" class="scroll-mt-20">
      <JourneyStylesSection
        eyebrow={extraText(row, 'eyebrow', $t('home_page.styles_eyebrow'))}
        title={text(row, 'title', $t('home_page.styles_title'))}
        accentTitle={accent(row, $t('home_page.styles_accent'))}
        subtitle={text(row, 'subtitle', $t('home_page.styles_subtitle'))}
        ctaLabel={text(row, 'button_text', $t('home_page.styles_cta'))}
        ctaHref={$lh(text(row, 'button_url', '/travel-styles'))}
        {styles}
        tours={styleTours}
        cardImages={cardImagesOf(row)}
      />
    </div>

  {:else if def.key === 'featured_tours'}
    <div id="popular-safaris" class="scroll-mt-20">
      <SafariShowcaseGrid
        eyebrow={extraText(row, 'eyebrow', $t('home_page.showcase_eyebrow'))}
        title={text(row, 'title', $t('home_page.showcase_title'))}
        accentTitle={accent(row, $t('home_page.showcase_accent'))}
        content={text(row, 'content', text(row, 'subtitle', DEFAULT_SHOWCASE_CONTENT))}
        ctaLabel={text(row, 'button_text', $t('home_page.showcase_cta'))}
        ctaHref={$lh(text(row, 'button_url', '/tours'))}
        {tours}
      />
    </div>

  {:else if def.key === 'why_emnel'}
    <div id="why-emnel" class="scroll-mt-20">
      <WhyEmnelSection
        eyebrow={extraText(row, 'eyebrow', $t('home_page.why_eyebrow'))}
        title={text(row, 'title', $t('home_page.why_title'))}
        accentTitle={accent(row, $t('home_page.why_accent'))}
        content={text(row, 'content', DEFAULT_WHY_CONTENT)}
        quote={extraText(row, 'quote', $t('home_page.why_quote'))}
        ctaLabel={text(row, 'button_text', $t('home_page.why_cta'))}
        ctaHref={$lh(text(row, 'button_url', '/about'))}
        promises={lines(row) ?? DEFAULT_PROMISES}
        tone={toneAt(index)}
      />
    </div>

  {:else if def.key === 'cost_ranges'}
    <section id="typical-costs" class="scroll-mt-20 bg-canvas py-16 md:py-24" use:sectionReveal>
      <div class="container-shell">
        <PriceRangeBlock title={text(row, 'title', '')} subtitle={text(row, 'subtitle', '')} ranges={costRows(row)} />
      </div>
    </section>

  {:else if def.key === 'safari_parks_intro'}
    <div id="safari-parks" class="scroll-mt-20">
      <SafariParksIntroSection
        eyebrow={extraText(row, 'eyebrow', $t('home_page.parks_eyebrow'))}
        title={text(row, 'title', $t('home_page.parks_title'))}
        accentTitle={accent(row, $t('home_page.parks_accent'))}
        content={text(row, 'content', DEFAULT_PARKS_CONTENT)}
        quote={extraText(row, 'quote', $t('home_page.parks_quote'))}
        closing={extraText(row, 'closing', '')}
        ctaLabel={text(row, 'button_text', $t('home_page.parks_cta'))}
        ctaHref={$lh(text(row, 'button_url', '/destinations'))}
        stats={list(row, 'stats')}
        parks={list(row, 'parks')}
      />
    </div>

  {:else if def.key === 'how_it_works'}
    <div id="how-it-works" class="scroll-mt-20">
      <SafariProcessSection
        eyebrow={extraText(row, 'eyebrow', $t('home_page.process_eyebrow'))}
        title={text(row, 'title', $t('home_page.process_title'))}
        accentTitle={accent(row, $t('home_page.process_accent'))}
        subtitle={text(row, 'subtitle', $t('home_page.process_subtitle'))}
        quote={extraText(row, 'quote', $t('home_page.process_quote'))}
        ctaLabel={text(row, 'button_text', $t('cta.begin_your_journey'))}
        ctaHref={$lh(text(row, 'button_url', '/plan-my-trip'))}
        steps={list(row, 'steps')}
      />
    </div>

  {:else if def.key === 'founder_story'}
    <div id="founder-story" class="scroll-mt-20">
      <FounderStorySection
        eyebrow={extraText(row, 'eyebrow', $t('home_page.founder_eyebrow'))}
        title={text(row, 'title', $t('home_page.founder_title'))}
        accentTitle={accent(row, $t('home_page.founder_accent'))}
        content={text(row, 'content', DEFAULT_FOUNDER_CONTENT)}
        quote={extraText(row, 'quote', $t('home_page.founder_quote'))}
        imageUrl={text(row, 'image_url', '')}
        imageCaption={extraText(row, 'image_caption', $t('home_page.founder_caption'))}
        primaryCta={text(row, 'button_text', $t('home_page.founder_cta'))}
        primaryHref={$lh(text(row, 'button_url', '/about'))}
        secondaryCta={extraText(row, 'secondary_cta_text', $t('home_page.founder_secondary'))}
        secondaryHref={$lh(extraText(row, 'secondary_cta_url', '/contact'))}
        showSecondary={Boolean(extraText(row, 'secondary_cta_text', ''))}
        trim={false}
        compact
      />
    </div>

  {:else if def.key === 'testimonials'}
    <div id="guest-reviews" class="scroll-mt-20">
      <GuestReviewsSection
        {testimonials}
        eyebrow={extraText(row, 'eyebrow', $t('home_page.reviews_eyebrow'))}
        title={text(row, 'title', $t('home_page.reviews_title'))}
        accentTitle={accent(row, $t('home_page.reviews_accent'))}
        subtitle={text(row, 'subtitle', $t('home_page.reviews_subtitle'))}
        quote={extraText(row, 'quote', '')}
        ctaLabel={text(row, 'button_text', $t('home_page.reviews_cta'))}
        ctaHref={$lh(text(row, 'button_url', '/plan-my-trip'))}
      />
    </div>

  {:else if def.key === 'featured_destinations'}
    <section id="destinations" class="scroll-mt-20 bg-sand/40 py-16 md:py-24" use:sectionReveal>
      <div class="container-shell">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader
            eyebrow={extraText(row, 'eyebrow', $t('home_page.dest_eyebrow'))}
            title={text(row, 'title', $t('home_page.dest_title'))}
            description={text(row, 'subtitle', $t('home_page.dest_subtitle'))}
          />
          <a class="inline-flex items-center gap-1.5 text-sm font-semibold text-forest transition hover:text-heading" href={$lh(text(row, 'button_url', '/destinations'))}>
            {text(row, 'button_text', $t('home_page.dest_cta'))} <ArrowRight size={16} />
          </a>
        </div>
        <div class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" use:staggeredCardReveal>
          {#each destinations.slice(0, 6) as destination (destination.slug)}
            <DestinationFeatureCard {destination} />
          {/each}
        </div>
      </div>
    </section>

  {:else if def.key === 'gallery'}
    <div id="recent-safaris" class="scroll-mt-20">
      <GallerySection
        images={gallery}
        testimonials={reviewsSectionOn ? [] : testimonials}
        eyebrow={extraText(row, 'eyebrow', $t('home_page.gallery_eyebrow'))}
        title={text(row, 'title', $t('home_page.gallery_title'))}
        description={text(row, 'subtitle', $t('home_page.gallery_description'))}
      />
    </div>

  {:else if def.key === 'blog_preview'}
    <div id="journal" class="scroll-mt-20">
      <JournalFeatureSection
        {posts}
        eyebrow={extraText(row, 'eyebrow', $t('home_page.journal_eyebrow'))}
        title={text(row, 'title', $t('home_page.journal_title'))}
        accentTitle={accent(row, $t('home_page.journal_accent'))}
        ctaLabel={text(row, 'button_text', $t('home_page.journal_cta'))}
        ctaHref={$lh(text(row, 'button_url', '/blog'))}
      />
    </div>

  {:else if def.key === 'faq'}
    <!-- Shown in full in the server HTML, but not marked up as FAQPage here: every
         question on the homepage is marked up on the page that owns it (see
         ownedFaqs in $lib/faqEntities), and Google asks for one instance per site. -->
    <section id="faq" class="scroll-mt-20 bg-canvas py-16 md:py-24" use:sectionReveal>
      <div class="container-shell grid gap-10 md:grid-cols-[0.8fr_1.2fr] md:gap-12">
        <SectionHeader
          eyebrow={extraText(row, 'eyebrow', $t('common.good_to_know'))}
          title={text(row, 'title', $t('home_page.faq_title'))}
          description={text(row, 'subtitle', $t('home_page.faq_subtitle'))}
        />
        <FAQAccordion {faqs} />
      </div>
    </section>

  {:else if def.key === 'partners'}
    <PartnerStrip title={text(row, 'title', '')} logos={(list(row, 'logos') ?? []) as Array<{ image_url: string; name?: string; url?: string }>} />

  {:else if def.key === 'final_cta'}
    {@const o = overlay(row, 0.7)}
    <div id="enquire" class="scroll-mt-20">
      <FinalCtaSection
        eyebrow={extraText(row, 'eyebrow', '')}
        title={text(row, 'title', $t('home_page.final_title'))}
        subtitle={text(row, 'subtitle', $t('home_page.final_subtitle'))}
        primaryLabel={text(row, 'button_text', $t('cta.plan_my_safari'))}
        primaryHref={$lh(text(row, 'button_url', '/plan-my-trip'))}
        imageUrl={text(row, 'image_url', '')}
        videoUrl={o.videoUrl}
        imagePosition={o.imagePosition}
        overlayColor={o.overlayColor}
        overlayOpacity={o.overlayOpacity}
        overlayGradient={o.overlayGradient}
      >
        <QuickEnquiryForm slot="aside" plannerHref={$lh(text(row, 'button_url', '/plan-my-trip'))} />
      </FinalCtaSection>
    </div>
  {/if}
{/each}
