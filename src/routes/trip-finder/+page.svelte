<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { onMount } from 'svelte';
  import { ArrowLeft, ArrowRight, Check, MessageCircle, Sparkles } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { currency, formatUsd, type CurrencyStoreState } from '$lib/currency';
  import { revealHeading } from '$lib/animations';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import { origUrl, thumbUrl } from '$lib/img';
  import type { Tour } from '$lib/types';
  import { fmt } from '$lib/i18n/ui';

  type Opt = { value: string; label: string; hint?: string };
  type Question = { key: string; title: string; subtitle?: string; options: Opt[] };

  const budgetBands: Record<string, string> = { '1500': 'Under $1,500', '3000': '$1,500 – $3,000', '5000': '$3,000 – $5,000', '99999': '$5,000+' };
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  let questions: Question[] = [];
  $: questions = [
    {
      key: 'persona',
      title: $t('trip_finder.q_persona_title'),
      subtitle: $t('trip_finder.q_persona_subtitle'),
      options: [
        { value: 'family', label: $t('trip_finder.persona_family') },
        { value: 'couple', label: $t('trip_finder.persona_couple') },
        { value: 'group', label: $t('trip_finder.persona_group') },
        { value: 'solo', label: $t('trip_finder.persona_solo') }
      ]
    },
    {
      key: 'experience',
      title: $t('trip_finder.q_experience_title'),
      options: [
        { value: 'safari', label: $t('trip_finder.exp_safari') },
        { value: 'kilimanjaro', label: $t('trip_finder.exp_kilimanjaro') },
        { value: 'beach', label: $t('trip_finder.exp_beach') },
        { value: 'cultural', label: $t('trip_finder.exp_cultural') },
        { value: '', label: $t('trip_finder.exp_not_sure') }
      ]
    },
    {
      key: 'when',
      title: $t('trip_finder.q_when_title'),
      options: [
        { value: 'Flexible', label: $t('trip_finder.when_flexible') },
        ...monthNames.map((value, i) => ({ value, label: $fmt.month(i, 'short') }))
      ]
    },
    {
      key: 'length',
      title: $t('trip_finder.q_length_title'),
      options: [
        { value: 'short', label: $t('trip_finder.length_short'), hint: $t('trip_finder.length_short_hint') },
        { value: 'medium', label: $t('trip_finder.length_medium'), hint: $t('trip_finder.length_medium_hint') },
        { value: 'long', label: $t('trip_finder.length_long'), hint: $t('trip_finder.length_long_hint') },
        { value: '', label: $t('trip_finder.length_any') }
      ]
    },
    {
      key: 'budget',
      title: $t('trip_finder.q_budget_title'),
      subtitle: $t('trip_finder.q_budget_subtitle'),
      options: [
        { value: '1500', label: $t('trip_finder.budget_under', { amount: '$1,500' }) },
        { value: '3000', label: '$1,500 – $3,000' },
        { value: '5000', label: '$3,000 – $5,000' },
        { value: '99999', label: '$5,000+' },
        { value: '', label: $t('trip_finder.budget_not_sure') }
      ]
    }
  ];

  let step = 0;
  let answers: Record<string, string> = {};
  let tours: Tour[] = [];
  let loading = true;

  $: isResults = step >= questions.length;
  $: current = questions[step];

  const select = (key: string, value: string) => {
    answers = { ...answers, [key]: value };
    step += 1;
  };
  const back = () => {
    if (step > 0) step -= 1;
  };
  const restart = () => {
    answers = {};
    step = 0;
  };

  onMount(async () => {
    try {
      const res = await api.tours.list({ status: 'published', limit: 60 });
      tours = res.data.items ?? [];
    } catch {
      tours = [];
    } finally {
      loading = false;
    }
  });

  // Embedded category/destination names come through the tours select.
  const catName = (t: Tour) =>
    String((t as unknown as { tour_categories?: { name?: string } }).tour_categories?.name ?? '').toLowerCase();
  const destName = (t: Tour) =>
    String((t as unknown as { destinations?: { name?: string } }).destinations?.name ?? '');

  const expKeywords: Record<string, string[]> = {
    safari: ['safari'],
    kilimanjaro: ['kilimanjaro', 'climb'],
    beach: ['beach', 'zanzibar', 'coast'],
    cultural: ['cultur']
  };
  const expMatches = (cat: string, exp: string) =>
    exp ? (expKeywords[exp] ?? [exp]).some((k) => cat.includes(k)) : false;

  const lengthMatches = (dur: number, len: string) =>
    (len === 'short' && dur <= 4) ||
    (len === 'medium' && dur >= 5 && dur <= 8) ||
    (len === 'long' && dur >= 9);

  const score = (t: Tour) => {
    let s = 0;
    if (expMatches(catName(t), answers.experience)) s += 5;
    if (lengthMatches(t.duration_days ?? 0, answers.length)) s += 3;
    const cap = Number(answers.budget || 0);
    if (cap && t.price_from && t.price_from <= cap) s += 2;
    if (t.is_featured) s += 1;
    return s;
  };

  const why = (tr: Tour) => {
    const r: string[] = [];
    if (expMatches(catName(tr), answers.experience)) {
      const label = questions[1].options.find((o) => o.value === answers.experience)?.label.toLowerCase();
      if (label) r.push($t('trip_finder.why_kind', { kind: label }));
    }
    if (lengthMatches(tr.duration_days ?? 0, answers.length)) r.push($t('common.days', { count: tr.duration_days ?? 0 }));
    const cap = Number(answers.budget || 0);
    if (cap && tr.price_from && tr.price_from <= cap) r.push($t('trip_finder.why_budget'));
    return r.length ? $t('trip_finder.why_matches', { reasons: r.join(' · ') }) : $t('trip_finder.why_fallback');
  };

  $: recommendations = (() => {
    void $t;
    if (!isResults) return [] as Array<{ tour: Tour; reason: string }>;
    const scored = tours.map((t) => ({ tour: t, s: score(t) }));
    scored.sort((a, b) => b.s - a.s);
    const picks = scored.filter((x) => x.s > 0).slice(0, 3);
    const list = picks.length ? picks : scored.slice(0, 3);
    return list.map((x) => ({ tour: x.tour, reason: why(x.tour) }));
  })();

  const experienceCategorySlug: Record<string, string> = {
    safari: 'safari',
    beach: 'beach-holiday',
    kilimanjaro: 'kilimanjaro'
  };

  const plannerQuery = (slug = '', selection = answers) => {
    const p = new URLSearchParams({ from: 'trip-finder' });
    for (const [key, value] of Object.entries(selection)) if (value) p.set(key, value);
    // Finder budgets are bands, not exact dollar amounts.
    const budgetLabel = budgetBands[answers.budget];
    p.delete('budget');
    if (budgetLabel) p.set('budget_band', budgetLabel);
    if (slug) p.set('tour', slug);
    return $lh('/plan-my-trip?' + p.toString());
  };
  $: specialistHref = plannerQuery('', answers);
  $: allToursHref = experienceCategorySlug[answers.experience]
    ? $lh(`/tours?category=${experienceCategorySlug[answers.experience]}`)
    : $lh('/tours');

  const planHref = (slug: string) =>
    $lh(`/plan-my-trip?tour=${slug}${answers.persona ? `&persona=${answers.persona}` : ''}`);
  const fmtPrice = (tr: Tour, cur: CurrencyStoreState) =>
    tr.price_from ? formatUsd(tr.price_from, cur) : $t('common.on_request');
</script>


<section class="bg-sand/40">
  <div class="container-shell flex min-h-[70vh] flex-col items-center py-12 md:py-16">
    <div class="w-full max-w-2xl">
      <div class="text-center">
        <p class="font-serif text-xl italic text-clay">{$t('trip_finder.eyebrow')}</p>
        {#key isResults}
          <h1 class="type-h1 mx-auto mt-4 max-w-xl text-heading" use:revealHeading>
            {isResults ? $t('trip_finder.title_results') : $t('trip_finder.title')}
          </h1>
        {/key}
        {#if !isResults}
          <p class="type-lead mx-auto mt-3 max-w-md text-ink/70">{$t('trip_finder.lead')}</p>
        {/if}
      </div>

      {#if !isResults}
        <!-- progress -->
        <div class="mt-8 flex items-center gap-3">
          {#if step > 0}
            <button type="button" class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ink/15 bg-surface text-ink/70 transition hover:bg-surface" aria-label={$t('cta.back')} on:click={back}>
              <ArrowLeft size={16} />
            </button>
          {/if}
          <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-black/10">
            <div class="h-full rounded-full bg-emnel-gold transition-all duration-300" style:width={`${(step / questions.length) * 100}%`}></div>
          </div>
          <span class="shrink-0 text-xs font-semibold text-ink/70">{step + 1} / {questions.length}</span>
        </div>

        <!-- question -->
        <div class="mt-8 rounded-none border border-ink/10 bg-surface p-6 shadow-[0_18px_50px_rgba(28,26,22,0.07)] md:p-8">
          <h2 class="type-h2 text-heading">{current.title}</h2>
          {#if current.subtitle}<p class="mt-1 text-sm text-ink/70">{current.subtitle}</p>{/if}

          <div class={`mt-6 grid gap-3 ${current.key === 'when' ? 'grid-cols-3 sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
            {#each current.options as opt (opt.value)}
              <button
                type="button"
                class={`group flex items-center justify-between gap-2 rounded-2xl border px-4 py-3.5 text-left transition ${
                  answers[current.key] === opt.value
                    ? 'border-forest bg-forest/[0.06] ring-1 ring-forest/20'
                    : 'border-ink/12 bg-surface hover:border-forest/40 hover:bg-sand/40'
                }`}
                on:click={() => select(current.key, opt.value)}
              >
                <span class="min-w-0">
                  <span class="block font-semibold text-ink">{opt.label}</span>
                  {#if opt.hint}<span class="block text-xs text-ink/70">{opt.hint}</span>{/if}
                </span>
                <ArrowRight size={16} class="shrink-0 text-ink/25 transition group-hover:text-forest" />
              </button>
            {/each}
          </div>
        </div>

        <p class="mt-6 text-center text-sm text-ink/70">
          {$t('trip_finder.skip_ahead')}
          <a class="font-semibold text-forest hover:text-heading" href={$lh('/plan-my-trip')}>{$t('cta.talk_to_specialist')}</a>
          ·
          <a class="font-semibold text-forest hover:text-heading" href={$lh('/tours')}>{$t('trip_finder.see_all_tours')}</a>
        </p>
      {:else if loading}
        <div class="mt-10"><LoadingState message={$t('trip_finder.finding')} /></div>
      {:else}
        <!-- results -->
        <div class="mt-8 grid gap-4">
          <h2 class="type-h2 sr-only">{$t('trip_finder.recommended_trips')}</h2>
          {#if recommendations.length}
            {#each recommendations as rec (rec.tour.id)}
              <article class="flex flex-col overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_14px_40px_rgba(28,26,22,0.07)] sm:flex-row">
                <div class="aspect-[16/10] w-full shrink-0 overflow-hidden bg-skywash sm:aspect-auto sm:w-44">
                  {#if rec.tour.main_image_url}
                    <ResponsiveImage src={origUrl(rec.tour, 'main_image_url', 'banner_image_url')} fallbackSrc={thumbUrl(rec.tour, 'main_image_url', 'banner_image_url')} imgClass="h-full w-full object-cover" alt={rec.tour.title} width={420} sizes="(min-width:640px) 176px, 100vw" />
                  {/if}
                </div>
                <div class="flex flex-1 flex-col p-5">
                  <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
                    {#if destName(rec.tour)}<span class="text-clay">{destName(rec.tour)}</span>{/if}
                    {#if rec.tour.duration_days}<span class="text-ink/70">{$t('common.days', { count: rec.tour.duration_days })}</span>{/if}
                    <span class="text-ink/70">{$t('shortlist_page.from_lower')} <span class="text-heading">{fmtPrice(rec.tour, $currency)}</span></span>
                  </div>
                  <h3 class="type-card mt-1 text-heading">{rec.tour.title}</h3>
                  <p class="mt-1.5 inline-flex items-start gap-1.5 text-sm font-medium text-forest">
                    <Sparkles size={15} class="mt-0.5 shrink-0 text-emnel-gold" />{rec.reason}
                  </p>
                  <div class="mt-4 flex flex-wrap gap-2.5">
                    <a class="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emnel-gold px-4 text-sm font-bold text-heading transition hover:brightness-105" href={planHref(rec.tour.slug)}>
                      <Sparkles size={15} /> {$t('shortlist_page.plan_this_trip')}
                    </a>
                    <a class="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-ink/15 bg-surface px-4 text-sm font-semibold text-ink/70 transition hover:bg-sand/60" href={$lh(`/tours/${rec.tour.slug}`)}>
                      {$t('trip_finder.view_trip')}
                    </a>
                  </div>
                </div>
              </article>
            {/each}
          {:else}
            <div class="rounded-none border border-dashed border-ink/15 bg-surface p-8 text-center">
              <p class="font-semibold text-heading">{$t('trip_finder.no_match_title')}</p>
              <p class="mt-1 text-sm text-ink/70">{$t('trip_finder.no_match_lead')}</p>
            </div>
          {/if}
        </div>

        <!-- escape hatches -->
        <div class="mt-6 grid gap-3 sm:grid-cols-2">
          <a class="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-deep-green px-5 font-bold text-white shadow-sm transition hover:bg-forest" href={specialistHref}>
            <MessageCircle size={18} /> {$t('cta.talk_to_specialist')}
          </a>
          <a class="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-ink/15 bg-surface px-5 font-semibold text-ink transition hover:bg-sand/60" href={allToursHref}>
            {$t('trip_finder.see_all_tours')} <ArrowRight size={16} />
          </a>
        </div>
        <div class="mt-5 text-center">
          <button type="button" class="inline-flex items-center gap-1.5 text-sm font-semibold text-forest transition hover:text-heading" on:click={restart}>
            <Check size={15} /> {$t('trip_finder.start_over')}
          </button>
        </div>
      {/if}
    </div>
  </div>
</section>
