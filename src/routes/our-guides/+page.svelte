<script lang="ts">
  /**
   * /our-guides (developer brief §3, mockup pp. 6–9): hero, trust line, the
   * Laizer family, the field teams with filters, how we choose, guests' words,
   * field notes, FAQ and the closing invitation. Every section with nothing to
   * show is left out. The filters are links (?filter=…), applied on the server
   * and then in place.
   */
  import { page } from '$app/stores';
  import { replaceState } from '$app/navigation';
  import type { PageData } from './$types';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import RichText from '$lib/components/public/RichText.svelte';
  import GuidesTheme from '$lib/components/guides/GuidesTheme.svelte';
  import GuideBreadcrumb from '$lib/components/guides/GuideBreadcrumb.svelte';
  import GuideCard from '$lib/components/guides/GuideCard.svelte';
  import GuideImage from '$lib/components/guides/GuideImage.svelte';
  import ReviewCard from '$lib/components/guides/ReviewCard.svelte';
  import TrustLine from '$lib/components/guides/TrustLine.svelte';
  import { collectionPageLd, dedupeById } from '$lib/guidesLd';
  import { linkPlatforms, ratingLinks, trustItems } from '$lib/trust';
  import {
    FIELD_TEAM_PLACE,
    FIELD_TEAMS,
    GUIDE_FILTERS,
    fieldCountSentence,
    matchesFilter,
    monthYear,
    type Guide,
    type GuideFilter
  } from '$lib/guides';

  export let data: PageData;

  type Row = Record<string, unknown>;
  const asRow = (value: unknown): Row => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {});
  const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

  $: s = data.sections;
  $: hero = s.guides_hero;
  $: fieldCopy = s.guides_field;
  $: groupCopy = asRow(fieldCopy?.extra.groups);
  $: filterCopy = asRow(fieldCopy?.extra.filters);

  // Trust line: labels from site_trust, figures from rating_links (one source each).
  $: ratings = ratingLinks(($page.data.publicSettings ?? {}) as Record<string, unknown>);
  $: trust = s.site_trust ? trustItems({ extra_data: s.site_trust.extra }) : [];
  $: allReviewsLine = s.guides_reviews?.button_text ?? '';
  $: allReviewsParts = ratings.some((r) => r.url) ? linkPlatforms(allReviewsLine, ratings) : [];

  // ── The Laizer family ──
  const familyEyebrow = (guide: Guide): string => {
    const relation = guide.family_relation_directory ?? guide.family_relation ?? '';
    const role = guide.role ?? '';
    // Nelson's relation is "Founder", which his role already says.
    if (!relation || role.toLowerCase().includes(relation.toLowerCase())) return role;
    return [role, relation].filter(Boolean).join(' · ');
  };

  // ── In the field ──
  let active: GuideFilter | null = data.filter;
  $: byId = new Map(data.guides.map((g) => [g.id, g]));
  $: groups = FIELD_TEAMS.map((team) => ({
    team,
    title: text(asRow(groupCopy[team]).title),
    subtitle: text(asRow(groupCopy[team]).subtitle),
    guides: data.field.filter((g) => g.team === team)
  })).filter((group) => group.guides.length);
  $: visibleGroups = groups
    .map((group) => ({ ...group, shown: group.guides.filter((g) => matchesFilter(g, active)) }))
    .filter((group) => group.shown.length);
  $: chips = GUIDE_FILTERS.filter((f) => data.field.some((g) => matchesFilter(g, f))).map((f) => ({ id: f, label: text(filterCopy[f]) })).filter((chip) => chip.label);
  $: countLine = fieldCountSentence(
    data.field.length,
    groups.map((group) => FIELD_TEAM_PLACE[group.team]).filter((place, i, all) => place && all.indexOf(place) === i)
  );

  const choose = (event: MouseEvent, filter: GuideFilter | null) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    active = filter;
    const next = new URL(window.location.href);
    if (filter) next.searchParams.set('filter', filter);
    else next.searchParams.delete('filter');
    try {
      replaceState(next, {});
    } catch {
      history.replaceState(history.state, '', next);
    }
  };

  // ── Below the grid ──
  $: steps = (Array.isArray(s.guides_choose?.extra.steps) ? (s.guides_choose?.extra.steps as unknown[]) : [])
    .map(asRow)
    .filter((step) => step.hidden !== true && text(step.title))
    .map((step) => ({ title: text(step.title), text: text(step.text) }));

  const reviewGuide = (ids: string[]) => ids.map((id) => byId.get(id)).find(Boolean) ?? null;

  const noteEyebrow = (post: (typeof data.posts)[number]) =>
    [post.guide_ids.map((id) => byId.get(id)?.name).filter(Boolean).join(', '), post.category, monthYear(post.published_at)].filter(Boolean).join(' · ');

  $: ld = dedupeById(collectionPageLd(data.people, data.site));
</script>

<JsonLd data={{ '@graph': ld }} />

<GuidesTheme>
  <!-- 1. Hero -->
  <section class="hero" aria-labelledby="guides-title">
    <div class="g-wrap hero__inner">
      <GuideBreadcrumb tone="dark" crumbs={[{ name: 'Home', href: '/' }, { name: 'About', href: '/about' }, { name: 'Our Guides' }]} />
      {#if hero?.subtitle}<p class="g-eyebrow hero__eyebrow">{hero.subtitle}</p>{/if}
      <h1 id="guides-title" class="g-h1 hero__title">{hero?.title ?? 'Our Guides'}</h1>
      {#if hero?.content}<RichText value={hero.content} className="hero__lead" />{/if}
      {#if hero?.image_url}
        <figure class="hero__photo">
          <GuideImage
            src={hero.image_url}
            alt={text(hero.extra.image_alt)}
            width={1600}
            height={760}
            sizes="(min-width: 1200px) 1152px, 100vw"
            eager
            priority
            imgClass="hero__img"
          />
        </figure>
      {/if}
    </div>
  </section>

  <!-- 2. Trust line -->
  {#if trust.length || ratings.length}
    <div class="trustband">
      <div class="g-wrap">
        <TrustLine items={trust} {ratings} allReviews={allReviewsLine} />
      </div>
    </div>
  {/if}

  <!-- 3. The Laizer family -->
  {#if data.family.length && s.guides_family}
    <section class="g-section" aria-labelledby="family-title">
      <div class="g-wrap">
        <header class="intro">
          <h2 id="family-title" class="g-h2">{s.guides_family.title ?? ''}</h2>
          {#if s.guides_family.content || (s.guides_family.button_text && s.guides_family.button_url)}
            <p class="g-lead intro__text">
              {s.guides_family.content ?? ''}
              {#if s.guides_family.button_text && s.guides_family.button_url}
                <a class="g-link" href={s.guides_family.button_url}>{s.guides_family.button_text}</a>
              {/if}
            </p>
          {/if}
        </header>
        <ul class="grid grid--2">
          {#each data.family as guide (guide.id)}
            <li><GuideCard {guide} size="family" eyebrow={familyEyebrow(guide)} /></li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  <!-- 4. Our guides in the field -->
  {#if groups.length && fieldCopy}
    <section class="g-section field" aria-labelledby="field-title">
      <div class="g-wrap">
        <header class="field__head">
          <div class="field__intro">
            <h2 id="field-title" class="g-h2">{fieldCopy.title ?? ''}</h2>
            {#if countLine || fieldCopy.content}
              <p class="g-lead intro__text">{[countLine, fieldCopy.content].filter(Boolean).join(' ')}</p>
            {/if}
          </div>
          {#if chips.length}
            <ul class="chips">
              <li>
                <a class="g-chip" href={$page.url.pathname} aria-current={active === null ? 'true' : undefined} on:click={(e) => choose(e, null)}>
                  {text(filterCopy.all)}
                </a>
              </li>
              {#each chips as chip (chip.id)}
                <li>
                  <a class="g-chip" href={`?filter=${chip.id}`} aria-current={active === chip.id ? 'true' : undefined} on:click={(e) => choose(e, chip.id)}>
                    {chip.label}
                  </a>
                </li>
              {/each}
            </ul>
          {/if}
        </header>

        {#each visibleGroups as group (group.team)}
          <div class="group">
            {#if group.title}
              <h3 class="group__title">
                <span class="g-h3">{group.title}</span>
                {#if group.subtitle}<span class="group__sub">{group.subtitle}</span>{/if}
              </h3>
            {/if}
            <ul class="grid grid--4">
              {#each group.shown as guide (guide.id)}
                <li><GuideCard {guide} size="small" headingLevel={4} /></li>
              {/each}
            </ul>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <!-- 5. How we choose your guide -->
  {#if steps.length && s.guides_choose?.title}
    <section class="g-section g-section--tight" aria-labelledby="choose-title">
      <div class="g-wrap">
        <div class="g-card choose">
          <h2 id="choose-title" class="g-h2 choose__title">{s.guides_choose.title}</h2>
          <ol class="choose__steps">
            {#each steps as step, i}
              <li>
                <span class="choose__n" aria-hidden="true">{i + 1}</span>
                <h3 class="choose__step">{step.title}</h3>
                {#if step.text}<p>{step.text}</p>{/if}
              </li>
            {/each}
          </ol>
        </div>
      </div>
    </section>
  {/if}

  <!-- 6. In our guests' words -->
  {#if data.reviews.length && s.guides_reviews}
    <section class="g-section" aria-labelledby="reviews-title">
      <div class="g-wrap">
        <header class="row-head">
          <h2 id="reviews-title" class="g-h2">{s.guides_reviews.title ?? ''}</h2>
          {#if allReviewsParts.length}
            <p class="row-head__link">
              {#each allReviewsParts as part}{#if part.href}<a class="g-link" href={part.href} target="_blank" rel="noopener">{part.text}</a>{:else}{part.text}{/if}{/each}
            </p>
          {/if}
        </header>
        <ul class="grid grid--3">
          {#each data.reviews as item (item.id)}
            <li><ReviewCard {item} guide={reviewGuide(item.guide_ids)} variant="quote" /></li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  <!-- 7. Field notes -->
  {#if data.posts.length && s.guides_notes}
    <section class="g-section" aria-labelledby="notes-title">
      <div class="g-wrap">
        <header class="row-head">
          <h2 id="notes-title" class="g-h2">{s.guides_notes.title ?? ''}</h2>
          {#if s.guides_notes.button_text && s.guides_notes.button_url}
            <p class="row-head__link"><a class="g-link" href={s.guides_notes.button_url}>{s.guides_notes.button_text}</a></p>
          {/if}
        </header>
        <ul class="grid grid--3">
          {#each data.posts as post (post.id)}
            <li class="note">
              <div class="note__photo">
                {#if post.featured_image_url}
                  <GuideImage
                    src={post.featured_image_url}
                    fallbackSrc={post.featured_image_url_thumbnail}
                    alt=""
                    width={800}
                    height={560}
                    sizes="(min-width: 1024px) 33vw, (min-width: 600px) 50vw, 100vw"
                    imgClass="note__img"
                  />
                {/if}
              </div>
              {#if noteEyebrow(post)}<p class="g-eyebrow note__eyebrow">{noteEyebrow(post)}</p>{/if}
              <h3 class="g-h3 note__title"><a href={`/blog/${post.slug}`}>{post.title}</a></h3>
            </li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  <!-- 8. FAQ -->
  {#if data.faqs.length && s.guides_faq}
    <section class="g-section" aria-labelledby="faq-title">
      <div class="g-wrap g-wrap--narrow">
        <h2 id="faq-title" class="g-h2">{s.guides_faq.title ?? ''}</h2>
        <div class="faq">
          {#each data.faqs as faq (faq.id)}
            <details class="faq__item">
              <summary class="g-summary faq__q"><h3>{faq.question}</h3></summary>
              <RichText value={faq.answer} className="faq__a" />
            </details>
          {/each}
        </div>
      </div>
    </section>
  {/if}

  <!-- 9. Closing invitation -->
  {#if s.guides_cta?.title}
    <section class="g-section" aria-labelledby="cta-title">
      <div class="g-wrap">
        <div class="cta">
          <div class="cta__text">
            <h2 id="cta-title" class="g-h2 cta__title">{s.guides_cta.title}</h2>
            {#if s.guides_cta.content}<p>{s.guides_cta.content}</p>{/if}
          </div>
          {#if s.guides_cta.button_text && s.guides_cta.button_url}
            <a class="g-btn g-btn--gold cta__btn" href={s.guides_cta.button_url}>{s.guides_cta.button_text}</a>
          {/if}
        </div>
      </div>
    </section>
  {/if}
</GuidesTheme>

<style>
  /* ── Hero: the ink band ── */
  .hero {
    background: var(--g-ink);
    color: rgb(255 255 255 / 0.86);
  }

  .hero__inner {
    padding-top: 28px;
    padding-bottom: 56px;
  }

  .hero__eyebrow {
    margin-top: 48px;
    color: var(--g-gold);
  }

  .hero__title {
    max-width: 11.5em;
    margin-top: 14px;
    color: #fff;
  }

  .hero :global(.hero__lead) {
    max-width: 40rem;
    margin-top: 20px;
    font-size: clamp(1rem, 0.95rem + 0.25vw, 1.125rem);
    line-height: 1.7;
    color: rgb(255 255 255 / 0.86);
  }

  .hero__photo {
    position: relative;
    margin: 40px 0 0;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--g-r-card);
    background: #2c3a32;
  }

  @media (min-width: 768px) {
    .hero__inner {
      padding-bottom: 80px;
    }

    .hero__eyebrow {
      margin-top: 64px;
    }

    .hero__photo {
      aspect-ratio: 21 / 10;
    }
  }

  .hero__photo :global(.hero__img) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* ── Trust band ── */
  .trustband {
    background: var(--g-card);
    border-bottom: 1px solid var(--g-line);
    padding-block: 18px;
  }

  /* ── Shared section parts ── */
  .g-section--tight {
    padding-block: 24px;
  }

  /* Questions keep the page's left edge, at a readable measure. */
  .g-wrap--narrow > * {
    max-width: 52rem;
  }

  .intro {
    max-width: 46rem;
  }

  .intro__text {
    margin-top: 14px;
  }

  .row-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px 32px;
  }

  .row-head__link {
    margin: 0;
    font-size: 14px;
  }

  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    margin: 32px 0 0;
    padding: 0;
    list-style: none;
  }

  .grid > li {
    min-width: 0;
  }

  @media (min-width: 600px) {
    .grid--2,
    .grid--3,
    .grid--4 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (min-width: 1024px) {
    .grid--3 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .grid--4 {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 32px 20px;
    }
  }

  /* ── Field ── */
  .field__head {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .field__intro {
    max-width: 40rem;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  @media (min-width: 1024px) {
    .field__head {
      flex-direction: row;
      align-items: flex-end;
      justify-content: space-between;
      gap: 40px;
    }

    .chips {
      justify-content: flex-end;
      max-width: 34rem;
    }
  }

  .group {
    margin-top: 48px;
  }

  .group__title {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 14px;
    margin: 0;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--g-line);
    font-weight: inherit;
  }

  .group__sub {
    font-family: var(--g-sans);
    font-size: 14px;
    line-height: 1.5;
    color: var(--g-muted);
  }

  .group .grid {
    margin-top: 24px;
  }

  /* ── How we choose ── */
  .choose {
    padding: 28px 24px;
  }

  @media (min-width: 768px) {
    .choose {
      padding: 40px;
    }
  }

  .choose__steps {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    margin: 28px 0 0;
    padding: 0;
    list-style: none;
  }

  @media (min-width: 768px) {
    .choose__steps {
      grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
      gap: 32px;
    }
  }

  .choose__n {
    display: block;
    font-family: var(--g-serif);
    font-size: 2.5rem;
    font-weight: 600;
    line-height: 1;
    color: var(--g-accent);
  }

  .choose__step {
    margin: 10px 0 0;
    font-family: var(--g-sans);
    font-size: 17px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--g-ink);
  }

  .choose__steps p {
    margin: 6px 0 0;
    font-size: 15px;
    color: var(--g-body);
  }

  /* ── Field notes ── */
  .note__photo {
    position: relative;
    aspect-ratio: 10 / 7;
    overflow: hidden;
    border-radius: var(--g-r-card);
    background: var(--g-line);
  }

  .note__photo :global(.note__img) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .note__eyebrow {
    margin-top: 16px;
  }

  .note__title {
    margin-top: 6px;
  }

  .note__title a {
    color: inherit;
    text-decoration: none;
  }

  .note__title a:hover {
    color: var(--g-accent);
    text-decoration: underline;
    text-underline-offset: 4px;
    text-decoration-thickness: 1px;
  }

  /* ── FAQ ── */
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

  /* ── Closing invitation ── */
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
</style>
