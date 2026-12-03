<script lang="ts">
  /**
   * One safari flight route: the 40-word answer, the schedule as a real table,
   * the airstrip you land at, the safaris that use the flight, the questions
   * (the editor's, or ones built only from the route's own data), related
   * routes and the enquiry, prefilled with the route.
   */
  import { page } from '$app/stores';
  import { SITE_URL } from '$lib/config/env';
  import { trackEvent } from '$lib/analytics';
  import { publicSettings, settingText } from '$lib/settings';
  import FAQAccordion from '$lib/components/public/FAQAccordion.svelte';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import RichText from '$lib/components/public/RichText.svelte';
  import WhatsAppCta from '$lib/components/public/WhatsAppCta.svelte';
  import AirstripCard from '$lib/components/public/flights/AirstripCard.svelte';
  import FlightEnquiry from '$lib/components/public/flights/FlightEnquiry.svelte';
  import FlightHero from '$lib/components/public/flights/FlightHero.svelte';
  import FlyInTours from '$lib/components/public/flights/FlyInTours.svelte';
  import {
    FLIGHTS_PATH,
    airstripLabel,
    dayMonthYear,
    daysLabel,
    defaultRouteFaqs,
    fareLine,
    fareShort,
    frequencyLabel,
    routeAnswer,
    routePath,
    routingLabel,
    validityText
  } from '$lib/flights';
  import { routeLd } from '$lib/flightsLd';
  import type { PageData } from './$types';
  import { t, lh } from '$lib/i18n/ui';

  export let data: PageData;

  $: flight = data.flight;
  $: route = flight.route;
  $: from = route.from?.name ?? '';
  $: to = route.to?.name ?? '';
  $: title = data.flightsSeo.title;
  $: origin = (SITE_URL || $page.url.origin).replace(/\/$/, '');
  $: siteName = settingText($publicSettings, 'company_name') || settingText($publicSettings, 'site_name') || 'Emnel Adventures';

  $: answer = routeAnswer(route, flight.price_label);
  $: validity = validityText(route.valid_from, route.valid_to);
  $: reviewed = dayMonthYear(route.reviewed_at);
  $: dateLine = [validity ? $t('flight_route_page.schedule', { validity }) : '', reviewed ? $t('flight_route_page.last_reviewed', { date: reviewed }) : ''].filter(Boolean).join(' · ');
  $: facts = [
    route.flight_time ? { label: $t('flight_route_page.fact_flight_time'), value: route.flight_time } : null,
    frequencyLabel(route) ? { label: $t('flight_route_page.fact_departures'), value: frequencyLabel(route) } : null,
    routingLabel(route) ? { label: $t('flight_route_page.fact_routing'), value: routingLabel(route) } : null,
    { label: $t('flight_route_page.fact_fare'), value: route.from_fare_usd == null ? $t('common.on_request') : $t('flight_route_page.fare_pp', { fare: fareShort(route.from_fare_usd) }) }
  ].filter((f): f is { label: string; value: string } => Boolean(f));

  $: faqs = (route.faqs?.length ? route.faqs : defaultRouteFaqs(route, flight.to_airstrip, flight.price_label)).map((f, i) => ({
    id: `route-faq-${i}`,
    question: f.question,
    answer: f.answer
  }));
  $: crumbs = [
    { name: $t('nav.home'), path: '/' },
    ...(flight.hub_published ? [{ name: $t('flight_route_page.crumb'), path: FLIGHTS_PATH }] : []),
    { name: $t('flight_route_page.route_name', { name: route.name }) }
  ];
  $: interested = `${from} → ${to}`;
  $: waMessage = $t('flight_route_page.wa_message', { from, to });

  const cta = (block: number) => () => trackEvent('flights_cta_click', { block, page: 'flights', route_slug: route.slug });
  const SECTION = 'scroll-mt-[calc(var(--nav-h)+24px)]';
</script>

<JsonLd
  data={routeLd({
    origin,
    hubPath: FLIGHTS_PATH,
    route,
    title,
    description: data.flightsSeo.meta_description,
    faqs: faqs.map((f) => ({ question: f.question, answer: f.answer })),
    fromAirstrip: flight.from_airstrip,
    toAirstrip: flight.to_airstrip,
    publisherName: siteName,
    hubPublished: flight.hub_published
  })}
/>

<FlightHero
  {crumbs}
  {title}
  {answer}
  {dateLine}
  ctaLabel={$t('flight_route_page.add_flight')}
  whatsappMessage={waMessage}
  imageUrl={flight.to_airstrip?.image_url ?? null}
  imageAlt={flight.to_airstrip?.image_alt || $t('flight_route_page.near_airstrip', { to })}
  {facts}
  routeSlug={route.slug}
/>

<div class="bg-canvas">
  <!-- 2. The schedule. -->
  <section id="schedule" class={`${SECTION} py-14 md:py-20`}>
    <div class="container-shell max-w-[900px]">
      <h2 id="schedule-title" class="type-h2 text-heading">{$t('flight_route_page.schedule_title', { from, to })}</h2>
      {#if route.intro}<RichText value={route.intro} className="mt-4 max-w-[68ch] text-base leading-[1.8] text-ink/75" />{/if}
      {#if route.departures.length}
        <table class="schedule mt-8" aria-labelledby="schedule-title">
          <thead>
            <tr>
              <th scope="col">{$t('flight_route_page.departs', { from })}</th>
              <th scope="col">{$t('flight_route_page.arrives', { to })}</th>
              <th scope="col">{$t('flight_route_page.days')}</th>
              <th scope="col">{$t('flight_route_page.stops')}</th>
              <th scope="col">{$t('flight_route_page.aircraft')}</th>
            </tr>
          </thead>
          <tbody>
            {#each route.departures as d, i (i)}
              <tr>
                <th scope="row" data-label={$t('flight_route_page.departs', { from })} class="tnum">{d.departs}</th>
                <td data-label={$t('flight_route_page.arrives', { to })} class="tnum">{d.arrives}</td>
                <td data-label={$t('flight_route_page.days')}>{daysLabel(d.days) || '—'}</td>
                <td data-label={$t('flight_route_page.stops')}>{d.via.length ? d.via.map(airstripLabel).join(', ') : route.routing === 'direct' ? $t('flight_route_page.direct') : '—'}</td>
                <td data-label={$t('flight_route_page.aircraft')}>{d.aircraft || '—'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {:else}
        <p class="mt-6 text-[15px] leading-[1.7] text-ink/70">{$t('flight_route_page.no_timetable')}</p>
      {/if}
      <div class="mt-6 grid gap-2 text-[14px] leading-[1.7] text-ink/70">
        <p>{$t('flights.timezone_note')}{#if route.flight_time} {$t('flight_route_page.flight_time_line', { time: route.flight_time })}{/if}{#if route.operator} {$t('flight_route_page.operated_by', { operator: route.operator })}{/if}</p>
        {#if validity}<p>{$t('flight_route_page.schedule_runs', { validity })}</p>{/if}
        <p class="font-semibold text-heading">{fareLine(flight.price_label, route.from_fare_usd)}</p>
      </div>
    </div>
  </section>

  {#if flight.to_airstrip}
    <!-- 3. Where you land. -->
    <section class="border-t border-ink/10 py-14 md:py-20">
      <div class="container-shell max-w-[900px]">
        <h2 class="type-h2 text-heading">{$t('flight_route_page.land_title', { to })}</h2>
        <div class="mt-8"><AirstripCard airstrip={flight.to_airstrip} wide /></div>
      </div>
    </section>
  {/if}

  {#if flight.tours.length}
    <!-- 4. Safaris that use the flight. -->
    <section class="border-t border-ink/10 py-14 md:py-20">
      <div class="container-shell max-w-[900px]">
        <FlyInTours tours={flight.tours} id="safaris" title={$t('flight_route_page.tours_title', { from, to })} />
      </div>
    </section>
  {/if}

  {#if faqs.length}
    <!-- 5. Questions. -->
    <section id="questions" class={`${SECTION} border-t border-ink/10 py-14 md:py-20`}>
      <div class="container-shell max-w-[900px]">
        <h2 class="type-h2 text-heading">{$t('flight_route_page.questions_title', { from, to })}</h2>
        <div class="mt-7"><FAQAccordion {faqs} /></div>
      </div>
    </section>
  {/if}

  {#if flight.related.length}
    <!-- 6. Related routes. -->
    <section class="border-t border-ink/10 py-14 md:py-20">
      <div class="container-shell max-w-[900px]">
        <h2 class="type-h2 text-heading">{$t('flight_route_page.related_title')}</h2>
        <ul class="related mt-7">
          {#each flight.related as r (r.id)}
            <li>
              <a href={$lh(routePath(r.slug))} on:click={() => trackEvent('flights_route_click', { route_slug: r.slug, page: 'flights' })}>
                <span class="name">{$t('flight_route_page.route_name', { name: r.name })} <span aria-hidden="true">→</span></span>
                <span class="meta">{[r.flight_time, frequencyLabel(r), fareShort(r.from_fare_usd)].filter(Boolean).join(' · ')}</span>
              </a>
            </li>
          {/each}
        </ul>
        {#if flight.hub_published}
          <a class="all mt-6 inline-block text-[14px] font-semibold text-forest transition hover:text-heading" href={$lh(FLIGHTS_PATH)}>{$t('flight_route_page.all_flights')}</a>
        {/if}
      </div>
    </section>
  {/if}

  <!-- 7. The enquiry, prefilled with this route. -->
  <section id="plan" class={`${SECTION} border-t border-ink/10 bg-linen/45 py-14 md:py-20`}>
    <div class="container-shell max-w-[760px]">
      <FlightEnquiry sourcePage={route.slug} routeSlug={route.slug} interestedIn={interested} heading={$t('flight_route_page.add_flight')} intro={$t('flights.promise')} />
    </div>
  </section>
</div>

<!-- Phones and tablets: the two ways to start, always in reach. -->
<div class="flights-mobile-bar fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white lg:hidden" style="padding-bottom: env(safe-area-inset-bottom);">
  <div class="grid auto-cols-fr grid-flow-col gap-2 px-3 py-2.5">
    <WhatsAppCta
      variant="ghost"
      context="flights_mobile_bar"
      meta={{ page: 'flights', route_slug: route.slug }}
      message={waMessage}
      className="inline-flex h-12 w-full items-center justify-center border border-ink/20 text-[15px] font-semibold text-heading"
      label={$t('cta.whatsapp')}
    >{$t('cta.whatsapp')}</WhatsAppCta>
    <a class="inline-flex h-12 items-center justify-center bg-deep-green text-[15px] font-semibold text-white" href="#plan" on:click={cta(13)}>{$t('flight_route_page.plan_fly_in')}</a>
  </div>
</div>

<style>
  .schedule { width: 100%; border-collapse: collapse; font-size: 15px; }
  .schedule thead th {
    padding: 10px 12px 10px 0; border-bottom: 1px solid rgb(var(--c-ink) / 0.25);
    text-align: left; font-size: 13px; font-weight: 600; color: rgb(var(--c-ink) / 0.6);
  }
  .schedule tbody th,
  .schedule tbody td { padding: 14px 12px 14px 0; border-bottom: 1px solid rgb(var(--c-ink) / 0.1); text-align: left; vertical-align: top; }
  .schedule tbody th { font-weight: 600; color: rgb(var(--c-heading)); }
  .tnum { font-variant-numeric: tabular-nums; }

  .related { display: grid; gap: 0; border-top: 1px solid rgb(var(--c-ink) / 0.12); }
  .related li { border-bottom: 1px solid rgb(var(--c-ink) / 0.12); }
  .related a { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 16px; padding: 14px 0; }
  .related .name { font-weight: 600; color: rgb(var(--c-forest)); }
  .related a:hover .name { color: rgb(var(--c-heading)); }
  .related .meta { font-size: 14px; color: rgb(var(--c-ink) / 0.6); font-variant-numeric: tabular-nums; }

  @media (max-width: 767px) {
    .schedule thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .schedule tbody tr { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; padding: 16px 0; border-bottom: 1px solid rgb(var(--c-ink) / 0.12); }
    .schedule tbody th,
    .schedule tbody td { padding: 0; border: 0; }
    .schedule tbody [data-label]::before { content: attr(data-label); display: block; font-size: 12px; font-weight: 400; color: rgb(var(--c-ink) / 0.55); }
  }
  @media (max-width: 1023px) {
    :global(body:has(.flights-mobile-bar)) { padding-bottom: calc(72px + env(safe-area-inset-bottom)); }
  }
</style>
