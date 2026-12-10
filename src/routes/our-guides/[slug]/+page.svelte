<script lang="ts">
  /**
   * A guide's profile (developer brief §4, mockup pp. 10–12). Every block is
   * filled from the guide's published record and linked content, and a block
   * with nothing in it is left out: no placeholder text, nothing guessed.
   * Wording is neutral (the guide's first name, never he or she).
   */
  import type { PageData } from './$types';
  import { ShieldCheck } from '@lucide/svelte';
  import { quoted, t } from '$lib/i18n/ui';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import RichText from '$lib/components/public/RichText.svelte';
  import PhotoLightbox, { type LightboxPhoto } from '$lib/components/public/PhotoLightbox.svelte';
  import GuidesTheme from '$lib/components/guides/GuidesTheme.svelte';
  import GuideBreadcrumb from '$lib/components/guides/GuideBreadcrumb.svelte';
  import GuideImage from '$lib/components/guides/GuideImage.svelte';
  import LiteYouTube from '$lib/components/guides/LiteYouTube.svelte';
  import FeaturedVideoTestimonial from '$lib/components/guides/FeaturedVideoTestimonial.svelte';
  import ReviewCard from '$lib/components/guides/ReviewCard.svelte';
  import VideoSeriesGrid from '$lib/components/guides/VideoSeriesGrid.svelte';
  import { dedupeById, guideUrl, introVideoItem, personLd, personStub, profilePageLd, videoLd, videoId as videoLdId, type LdNode } from '$lib/guidesLd';
  import {
    basedIn,
    firstNameOf,
    isTravelDesigner,
    languageNames,
    monthYear,
    possessive,
    relationsOf,
    withFirstName,
    type GuideTestimonial
  } from '$lib/guides';

  export let data: PageData;

  $: guide = data.guide;
  $: first = firstNameOf(guide);

  // ── Hero ──
  $: facts = [
    { label: 'Guiding since', value: guide.guiding_since_year ? String(guide.guiding_since_year) : '' },
    { label: 'Guides in', value: languageNames(guide).join(' · ') },
    { label: 'Based in', value: basedIn(guide) }
  ].filter((fact) => fact.value);
  $: askHref = `/plan-my-trip?guide=${encodeURIComponent(guide.slug)}`;
  $: eyebrow = [guide.role, 'Emnel Adventures'].filter(Boolean).join(' · ');
  $: introTitle = guide.intro_video_title || `${possessive(first)} introduction`;

  // ── Licence ──
  $: licenceShown = guide.licence_badge && !!guide.licence_title;
  $: licenceExpiry = monthYear(guide.licence_expiry);
  $: licenceChecked = monthYear(guide.licence_verified_on);
  let licenceBox: PhotoLightbox;
  $: licencePhotos = guide.licence_public_image_url
    ? ([{ url: guide.licence_public_image_url, alt: guide.licence_title ?? 'Guide licence' }] satisfies LightboxPhoto[])
    : [];

  // ── Gallery ──
  type Tab = 'all' | 'with_guests' | 'in_the_field';
  let tab: Tab = 'all';
  let galleryBox: PhotoLightbox;
  $: hasGuests = data.photos.some((p) => p.guide_tag === 'with_guests');
  $: hasField = data.photos.some((p) => p.guide_tag === 'in_the_field');
  $: showTabs = hasGuests && hasField;
  $: shownPhotos = tab === 'all' ? data.photos : data.photos.filter((p) => p.guide_tag === tab);
  $: lightboxPhotos = shownPhotos.map((p) => ({ url: p.image_url, alt: p.alt_text || p.caption || '', caption: p.caption })) satisfies LightboxPhoto[];
  // The consent line only when guest photos are shown and every one of them has the guests' recorded consent.
  $: guestPhotos = shownPhotos.filter((p) => p.guide_tag === 'with_guests');
  $: consentLine = guestPhotos.length > 0 && guestPhotos.every((p) => p.guest_consent);
  $: galleryTitle = `In the field with ${first}`;
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'with_guests', label: 'With guests' },
    { id: 'in_the_field', label: 'In the field' }
  ];

  // ── Guests ──
  $: guestsTitle = isTravelDesigner(guide) ? `Guests who planned their safari with ${first}` : `Guests who travelled with ${first}`;
  $: reviewCount = data.written.length;
  $: countLine =
    reviewCount === 1 ? `1 published review mentions ${first} by name` : reviewCount > 1 ? `${reviewCount} published reviews mention ${first} by name` : '';
  $: tourLinks = data.tours.map((tour) => ({ id: tour.id, title: tour.title, slug: tour.slug }));

  // ── Closing ──
  $: cta = data.profileCta;
  $: ctaHref = cta?.button_url
    ? cta.button_url.split(/[?#]/)[0] === '/plan-my-trip'
      ? askHref
      : cta.button_url
    : null;
  $: updated = monthYear(guide.last_reviewed) || monthYear(guide.updated_at);

  // ── Structured data ──
  $: pageUrl = guideUrl(data.site, guide.slug);
  const videoNodes = (list: GuideTestimonial[]) => list.map((item) => videoLd(item, pageUrl, data.site, data.guides)).filter((node): node is LdNode => !!node);
  $: introItem = introVideoItem(guide);
  $: introNode = introItem ? videoLd(introItem, pageUrl, data.site, data.guides, introTitle) : null;
  $: featuredNodes = videoNodes(data.featured);
  $: seriesNodes = videoNodes(data.series.flatMap((s) => s.items));
  // subjectOf: the introduction and the videos that are about this guide; never a "trip run by Emnel" film.
  $: aboutGuide = [
    ...new Set([
      ...(introNode ? [introNode['@id'] as string] : []),
      ...[...data.featured, ...data.series.flatMap((s) => s.items)]
        .filter((item) => item.guide_link_mode === 'review_of_guide' && item.video_id)
        .map((item) => videoLdId(pageUrl, item.video_id as string))
        .filter((id) => [...featuredNodes, ...seriesNodes].some((node) => node['@id'] === id))
    ])
  ];
  $: family = relationsOf(guide, data.guides);
  $: ld = dedupeById([
    ...profilePageLd(guide, data.site, data.guidesSeo.meta_title),
    personLd(guide, data.guides, data.site, aboutGuide),
    ...[...family.parents, ...family.children, ...family.siblings].map((g) => personStub(g, data.site)),
    introNode,
    ...featuredNodes,
    ...seriesNodes
  ]);
</script>

<JsonLd data={{ '@graph': ld }} />

<GuidesTheme>
  <div class="g-wrap top">
    <GuideBreadcrumb
      crumbs={[{ name: 'Home', href: '/' }, { name: 'About', href: '/about' }, { name: 'Our Guides', href: '/our-guides' }, { name: guide.name }]}
    />
  </div>

  <!-- Hero -->
  <section class="g-wrap hero" aria-labelledby="guide-name">
    {#if guide.portrait_url}
      <div class="hero__portrait">
        <GuideImage
          src={guide.portrait_url}
          alt={guide.portrait_alt || guide.name}
          width={800}
          height={1000}
          sizes="(min-width: 900px) 40vw, 100vw"
          eager
          priority
          imgClass="hero__img"
        />
      </div>
    {/if}
    <div class="hero__text">
      {#if eyebrow}<p class="g-eyebrow">{eyebrow}</p>{/if}
      <h1 id="guide-name" class="g-h1 hero__name">{guide.name}</h1>
      {#if guide.quote}<p class="g-quote hero__quote">{$quoted(guide.quote)}</p>{/if}
      {#if facts.length}
        <dl class="facts">
          {#each facts as fact}
            <div>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          {/each}
        </dl>
      {/if}
      <div class="hero__actions">
        <a class="g-btn" href={askHref}>Ask for {first} on your safari</a>
        {#if guide.intro_video_id}
          <a class="g-btn g-btn--outline" href="#introduction">Watch {possessive(first)} introduction</a>
        {/if}
      </div>
    </div>
  </section>

  <!-- Story, introduction film, licence -->
  {#if guide.story || guide.signature_moment || guide.intro_video_id || licenceShown || guide.other_credentials.length}
    <div class="g-wrap body">
      <div class="body__main">
        {#if guide.story}
          <section aria-labelledby="story-title">
            <h2 id="story-title" class="g-h2">{possessive(first)} story</h2>
            <RichText value={guide.story} className="prose" />
          </section>
        {/if}
        {#if guide.signature_moment}
          <section class="moment" aria-labelledby="moment-title">
            <h2 id="moment-title" class="g-h3">A day they still talk about</h2>
            <RichText value={guide.signature_moment} className="prose" />
          </section>
        {/if}
        {#if guide.intro_video_id}
          <section id="introduction" class="intro-film" aria-label={introTitle}>
            <LiteYouTube videoId={guide.intro_video_id} title={introTitle} poster={guide.intro_video_poster_url} duration={guide.intro_video_duration} />
            {#if guide.intro_video_transcript}
              <details class="transcript">
                <summary class="g-summary">Read the transcript</summary>
                <p data-lenis-prevent>{guide.intro_video_transcript}</p>
              </details>
            {/if}
          </section>
        {/if}
      </div>

      {#if licenceShown || guide.other_credentials.length}
        <aside class="body__side">
          {#if licenceShown}
            <section class="g-card side-card" aria-labelledby="licence-title">
              <h2 id="licence-title" class="side-card__title">
                <ShieldCheck size={20} strokeWidth={1.75} aria-hidden="true" />
                Guide licence
              </h2>
              <p class="licence__name">{guide.licence_title}</p>
              {#if guide.licence_issuer}<p class="licence__issuer">Issued by {guide.licence_issuer}</p>{/if}
              {#if guide.licence_last4 || licenceExpiry}
                <dl class="licence__facts">
                  {#if guide.licence_last4}
                    <div><dt>Licence no.</dt><dd>•••• {guide.licence_last4}</dd></div>
                  {/if}
                  {#if licenceExpiry}
                    <div><dt>Valid until</dt><dd>{licenceExpiry}</dd></div>
                  {/if}
                </dl>
              {/if}
              {#if licenceChecked}
                <p class="licence__checked">Checked against the original by Emnel, {licenceChecked}</p>
              {/if}
              {#if licencePhotos.length}
                <button type="button" class="g-btn g-btn--outline licence__view" on:click={() => licenceBox?.show(0)}>View licence</button>
                <PhotoLightbox bind:this={licenceBox} photos={licencePhotos} label="Guide licence" />
              {/if}
            </section>
          {/if}
          {#if guide.other_credentials.length}
            <section class="g-card side-card" aria-labelledby="training-title">
              <h2 id="training-title" class="side-card__title">Other training</h2>
              <ul class="training">
                {#each guide.other_credentials as credential}
                  <li>{[credential.title, credential.issuer, credential.year].filter(Boolean).join(' · ')}</li>
                {/each}
              </ul>
              <p class="g-small training__note">Only qualifications we have seen the certificate for are shown.</p>
            </section>
          {/if}
        </aside>
      {/if}
    </div>
  {/if}

  <!-- Gallery -->
  {#if data.photos.length}
    <section class="g-section" aria-labelledby="gallery-title">
      <div class="g-wrap">
        <header class="row-head">
          <h2 id="gallery-title" class="g-h2">{galleryTitle}</h2>
          {#if showTabs}
            <div class="tabs">
              {#each tabs as item (item.id)}
                <button type="button" class="g-chip" aria-pressed={tab === item.id} on:click={() => (tab = item.id)}>{item.label}</button>
              {/each}
            </div>
          {/if}
        </header>
        <ul class="grid grid--3 gallery">
          {#each shownPhotos as photo, i (photo.id)}
            <li>
              <figure>
                <button type="button" class="gallery__open" on:click={() => galleryBox?.show(i)} aria-label={photo.caption || photo.alt_text || galleryTitle}>
                  <GuideImage
                    src={photo.image_url}
                    fallbackSrc={photo.image_url_thumbnail}
                    alt={photo.alt_text || ''}
                    width={800}
                    height={600}
                    sizes="(min-width: 1024px) 33vw, (min-width: 600px) 50vw, 100vw"
                    imgClass="gallery__img"
                  />
                </button>
                {#if photo.caption}<figcaption>{photo.caption}</figcaption>{/if}
              </figure>
            </li>
          {/each}
        </ul>
        {#if consentLine}<p class="g-small consent">Guest photos are shared only with the guests’ permission.</p>{/if}
        <PhotoLightbox bind:this={galleryBox} photos={lightboxPhotos} label={galleryTitle} />
      </div>
    </section>
  {/if}

  <!-- Guests who travelled with … -->
  {#if data.featured.length || data.written.length}
    <section class="g-section" aria-labelledby="guests-title">
      <div class="g-wrap">
        <header class="row-head">
          <h2 id="guests-title" class="g-h2">{guestsTitle}</h2>
          {#if countLine}<p class="row-head__note">{countLine}</p>{/if}
        </header>
        {#each data.featured as item (item.id)}
          <div class="featured">
            <FeaturedVideoTestimonial {item} guides={data.guides} tours={tourLinks} />
          </div>
        {/each}
        {#if data.written.length}
          <ul class="grid grid--3">
            {#each data.written as item (item.id)}
              <li><ReviewCard {item} /></li>
            {/each}
          </ul>
        {/if}
      </div>
    </section>
  {/if}

  <!-- Video series -->
  {#each data.series as block, i (block.name)}
    <section class="g-section" aria-labelledby={`series-${i}`}>
      <div class="g-wrap">
        <VideoSeriesGrid
          title={block.name}
          headingId={`series-${i}`}
          intro={block.tripRun ? 'Films from climbs run by our mountain team. Shown as climbs with Emnel, not as reviews of one guide.' : null}
          items={block.items}
        />
      </div>
    </section>
  {/each}

  <!-- Where they guide -->
  {#if data.places.length}
    <section class="g-section g-section--tight" aria-labelledby="where-title">
      <div class="g-wrap">
        <h2 id="where-title" class="g-h2">Where {first} guides</h2>
        <ul class="places">
          {#each data.places as place}
            <li>
              {#if place.href}<a class="g-chip" href={place.href}>{place.name}</a>{:else}<span class="g-chip">{place.name}</span>{/if}
            </li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  <!-- Safaris they often guide -->
  {#if data.relatedTours.length}
    <section class="g-section" aria-labelledby="tours-title">
      <div class="g-wrap">
        <h2 id="tours-title" class="g-h2">Safaris {first} often guides</h2>
        <ul class="grid grid--3">
          {#each data.relatedTours as tour (tour.id)}
            <li class="tour">
              <div class="tour__photo">
                {#if tour.main_image_url}
                  <GuideImage
                    src={tour.main_image_url}
                    fallbackSrc={tour.main_image_url_thumbnail}
                    alt=""
                    width={800}
                    height={560}
                    sizes="(min-width: 1024px) 33vw, (min-width: 600px) 50vw, 100vw"
                    imgClass="tour__img"
                  />
                {/if}
              </div>
              <h3 class="g-h3 tour__title"><a href={`/tours/${tour.slug}`}>{tour.title}</a></h3>
              {#if tour.duration_days}<p class="g-small">{$t('common.days', { count: tour.duration_days })}</p>{/if}
            </li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  <!-- Q&A -->
  {#if guide.qa.length}
    <section class="g-section" aria-labelledby="qa-title">
      <div class="g-wrap g-wrap--narrow">
        <h2 id="qa-title" class="g-h2">Q&amp;A</h2>
        <div class="faq">
          {#each guide.qa as item, i (i)}
            <details class="faq__item">
              <summary class="g-summary faq__q"><h3>{item.question}</h3></summary>
              <RichText value={item.answer} className="faq__a" />
            </details>
          {/each}
        </div>
      </div>
    </section>
  {/if}

  <!-- Closing invitation -->
  {#if cta?.title}
    <section class="g-section" aria-labelledby="cta-title">
      <div class="g-wrap">
        <div class="cta">
          <div class="cta__text">
            <h2 id="cta-title" class="g-h2 cta__title">{withFirstName(cta.title, first)}</h2>
            {#if cta.content}<p>{withFirstName(cta.content, first)}</p>{/if}
          </div>
          {#if cta.button_text && ctaHref}
            <a class="g-btn g-btn--gold cta__btn" href={ctaHref}>{withFirstName(cta.button_text, first)}</a>
          {/if}
        </div>
      </div>
    </section>
  {/if}

  <!-- Footer line -->
  <div class="g-wrap closing">
    <p>
      <a href="/about">Emnel Adventures, Arusha</a> · Tour operator licensed by TALA, Ministry of Natural Resources and Tourism (MNRT) · Member of TLTO ·
      <a href="/our-guides">Meet all our guides</a>{#if updated}{' · '}Profile updated {updated}{/if}
    </p>
  </div>
</GuidesTheme>

<style>
  .top {
    padding-top: 24px;
  }

  /* ── Hero ── */
  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
    padding-top: 24px;
    padding-bottom: 48px;
  }

  @media (min-width: 900px) {
    .hero {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      align-items: center;
      gap: 56px;
      padding-top: 32px;
      padding-bottom: 72px;
    }
  }

  .hero__portrait {
    position: relative;
    aspect-ratio: 4 / 5;
    max-height: 640px;
    overflow: hidden;
    border-radius: var(--g-r-card);
    background: var(--g-line);
  }

  .hero__portrait :global(.hero__img) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 25%;
  }

  .hero__name {
    margin-top: 14px;
  }

  .hero__quote {
    max-width: 36rem;
    margin-top: 18px;
  }

  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
    gap: 16px 28px;
    margin: 28px 0 0;
    padding: 18px 0;
    border-top: 1px solid var(--g-line);
    border-bottom: 1px solid var(--g-line);
  }

  .facts dt {
    font-size: 13px;
    line-height: 1.4;
    color: var(--g-muted);
  }

  .facts dd {
    margin: 4px 0 0;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--g-ink);
  }

  .hero__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 28px;
  }

  @media (max-width: 599px) {
    .hero__actions .g-btn {
      width: 100%;
    }
  }

  /* ── Story and sidebar ── */
  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 40px;
    padding-bottom: 24px;
  }

  @media (min-width: 900px) {
    .body {
      grid-template-columns: minmax(0, 1fr) 320px;
      align-items: start;
      gap: 56px;
    }
  }

  .body__main {
    display: flex;
    flex-direction: column;
    gap: 36px;
    min-width: 0;
  }

  .body__main :global(.prose) {
    max-width: 44rem;
    margin-top: 16px;
    font-size: clamp(1rem, 0.96rem + 0.2vw, 1.0625rem);
    line-height: 1.7;
    color: var(--g-body);
  }

  .transcript {
    margin-top: 14px;
  }

  .transcript summary {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    font-size: 15px;
    font-weight: 600;
    color: var(--g-ink);
  }

  .transcript p {
    max-height: 24rem;
    overflow-y: auto;
    margin: 8px 0 0;
    white-space: pre-line;
    font-size: 15px;
    line-height: 1.7;
  }

  .body__side {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  @media (min-width: 900px) {
    .body__side {
      position: sticky;
      top: 112px;
    }
  }

  .side-card {
    padding: 24px;
  }

  .side-card__title {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    font-family: var(--g-sans);
    font-size: 17px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--g-ink);
  }

  .side-card__title :global(svg) {
    flex-shrink: 0;
    color: var(--g-green);
  }

  .licence__name {
    margin: 14px 0 0;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.5;
    color: var(--g-ink);
  }

  .licence__issuer {
    margin: 4px 0 0;
    font-size: 14px;
    line-height: 1.55;
    color: var(--g-body);
  }

  .licence__facts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin: 16px 0 0;
  }

  .licence__facts dt {
    font-size: 12px;
    color: var(--g-muted);
  }

  .licence__facts dd {
    margin: 2px 0 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--g-ink);
    font-variant-numeric: tabular-nums;
  }

  .licence__checked {
    margin: 16px 0 0;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.5;
    color: var(--g-green);
  }

  .licence__view {
    width: 100%;
    margin-top: 18px;
  }

  .training {
    margin: 12px 0 0;
    padding: 0;
    list-style: none;
    font-size: 14px;
    line-height: 1.55;
    color: var(--g-body);
  }

  .training li + li {
    margin-top: 6px;
  }

  .training__note {
    margin: 14px 0 0;
  }

  /* ── Shared ── */
  .g-section--tight {
    padding-block: 32px;
  }

  /* Questions keep the page's left edge, at a readable measure. */
  .g-wrap--narrow > * {
    max-width: 52rem;
  }

  .row-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px 32px;
  }

  .row-head__note {
    margin: 0;
    font-size: 14px;
    color: var(--g-muted);
  }

  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    margin: 28px 0 0;
    padding: 0;
    list-style: none;
  }

  .grid > li {
    min-width: 0;
  }

  @media (min-width: 600px) {
    .grid--3 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (min-width: 1024px) {
    .grid--3 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  /* ── Gallery ── */
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .gallery figure {
    margin: 0;
  }

  .gallery__open {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    padding: 0;
    border: 0;
    overflow: hidden;
    border-radius: var(--g-r-card);
    background: var(--g-line);
    cursor: zoom-in;
  }

  .gallery__open :global(.gallery__img) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.4s ease;
  }

  .gallery__open:hover :global(.gallery__img) {
    transform: scale(1.03);
  }

  .gallery figcaption {
    margin-top: 10px;
    font-size: 14px;
    line-height: 1.5;
    color: var(--g-muted);
  }

  .consent {
    margin: 20px 0 0;
  }

  /* ── Guests ── */
  .featured {
    margin-top: 28px;
  }

  .featured + .featured {
    margin-top: 20px;
  }

  /* ── Where and tours ── */
  .places {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 20px 0 0;
    padding: 0;
    list-style: none;
  }

  .tour__photo {
    position: relative;
    aspect-ratio: 10 / 7;
    overflow: hidden;
    border-radius: var(--g-r-card);
    background: var(--g-line);
  }

  .tour__photo :global(.tour__img) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .tour__title {
    margin-top: 14px;
  }

  .tour__title a {
    color: inherit;
    text-decoration: none;
  }

  .tour__title a:hover {
    color: var(--g-accent);
    text-decoration: underline;
    text-underline-offset: 4px;
    text-decoration-thickness: 1px;
  }

  .tour p {
    margin: 4px 0 0;
  }

  /* ── Q&A ── */
  .faq {
    margin-top: 24px;
    border-top: 1px solid var(--g-line);
  }

  .faq__item {
    border-bottom: 1px solid var(--g-line);
  }

  .faq__q {
    display: flex;
    align-items: baseline;
    padding: 18px 0;
    color: var(--g-ink);
  }

  .faq__q h3 {
    display: inline;
    margin: 0;
    font-family: var(--g-sans);
    font-size: 17px;
    font-weight: 600;
    line-height: 1.45;
  }

  .faq__item :global(.faq__a) {
    padding: 0 0 20px 18px;
    font-size: 16px;
    line-height: 1.7;
    color: var(--g-body);
  }

  /* ── Closing ── */
  .cta {
    display: flex;
    flex-direction: column;
    gap: 24px;
    padding: 32px 24px;
    border-radius: var(--g-r-card);
    background: var(--g-ink);
    color: rgb(255 255 255 / 0.86);
  }

  @media (min-width: 900px) {
    .cta {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 48px;
      padding: 48px 56px;
    }
  }

  .cta__text {
    max-width: 40rem;
  }

  .cta__title {
    color: #fff;
  }

  .cta__text p {
    margin: 12px 0 0;
    font-size: 16px;
    line-height: 1.7;
  }

  .cta__btn {
    flex-shrink: 0;
    align-self: flex-start;
  }

  @media (min-width: 900px) {
    .cta__btn {
      align-self: center;
    }
  }

  .closing {
    padding-top: 8px;
    padding-bottom: 56px;
  }

  .closing p {
    margin: 0;
    padding-top: 20px;
    border-top: 1px solid var(--g-line);
    font-size: 13px;
    line-height: 1.7;
    color: var(--g-muted);
  }

  .closing a {
    color: var(--g-ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .closing a:hover {
    color: var(--g-accent);
  }

  @media (prefers-reduced-motion: reduce) {
    .gallery__open :global(.gallery__img) {
      transition: none;
    }
  }
</style>
