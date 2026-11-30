<script lang="ts">
  /**
   * Tanzania safari flights (Nelson's brief, 21 Nov 2026): the hub. Everything
   * is in the server HTML: the answer, the facts, the route map, the route
   * finder table, the airstrips, the editor's guide, the fly-in safaris, the
   * enquiry and the sources. JavaScript only adds the From/To filter and the
   * map's tap-to-filter, which hide rows already on the page.
   */
  import { page } from '$app/stores';
  import { SITE_URL } from '$lib/config/env';
  import { trackEvent } from '$lib/analytics';
  import { publicSettings, settingText } from '$lib/settings';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import WhatsAppCta from '$lib/components/public/WhatsAppCta.svelte';
  import AirstripCard from '$lib/components/public/flights/AirstripCard.svelte';
  import FlightEnquiry from '$lib/components/public/flights/FlightEnquiry.svelte';
  import FlightGuideBlocks from '$lib/components/public/flights/FlightGuideBlocks.svelte';
  import FlightHero from '$lib/components/public/flights/FlightHero.svelte';
  import FlightMap from '$lib/components/public/flights/FlightMap.svelte';
  import FlightRouteTable from '$lib/components/public/flights/FlightRouteTable.svelte';
  import FlyInTours from '$lib/components/public/flights/FlyInTours.svelte';
  import { FLIGHTS_PATH, FLIGHT_PROMISE, TIMEZONE_NOTE, dayMonthYear, guideFaqs, splitGuide, validityText } from '$lib/flights';
  import { hubLd } from '$lib/flightsLd';
  import type { GuideBlock } from '$lib/types';
  import type { PageData } from './$types';

  export let data: PageData;

  $: flights = data.flights;
  $: hub = flights.hub;
  $: title = data.flightsSeo.title;
  $: origin = (SITE_URL || $page.url.origin).replace(/\/$/, '');
  $: siteName = settingText($publicSettings, 'company_name') || settingText($publicSettings, 'site_name') || 'Emnel Adventures';

  $: validity = validityText(hub.valid_from, hub.valid_to);
  $: reviewed = dayMonthYear(hub.reviewed_at);
  $: dateLine = [validity ? `Schedules ${validity}` : '', reviewed ? `Last reviewed ${reviewed}` : ''].filter(Boolean).join(' · ');

  $: facts = [
    flights.airstrips.length ? { label: 'Airstrips served', value: String(flights.airstrips.length) } : null,
    flights.routes.length ? { label: 'Scheduled routes', value: String(flights.routes.length) } : null,
    ...(hub.key_facts ?? []).filter((f) => f?.label && f?.value)
  ]
    .filter((f): f is { label: string; value: string } => Boolean(f))
    .slice(0, 8);

  $: guide = splitGuide((hub.guide ?? []) as GuideBlock[]);
  $: marker = guide.marker as { title?: string; intro?: string } | null;
  $: faqs = guideFaqs(hub.guide ?? []);

  // The map's tap filters the finder; picking From/To clears it again.
  let picked = '';
  const onPick = (event: CustomEvent<string>) => {
    picked = event.detail;
    if (picked) {
      const code = flights.airstrips.find((a) => a.id === picked)?.code ?? '';
      trackEvent('flights_filter', { flight_from: code || 'map', flight_to: 'any', page: 'flights' });
      document.getElementById('routes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
  // Blocks 1–12 follow the brief's page order; 13 is the phones' sticky bar.
  const cta = (block: number) => () => trackEvent('flights_cta_click', { block, page: 'flights' });

  const SECTION = 'scroll-mt-[calc(var(--nav-h)+24px)]';
</script>

<JsonLd
  data={hubLd({
    origin,
    path: FLIGHTS_PATH,
    hub,
    title,
    description: data.flightsSeo.meta_description,
    routes: flights.routes,
    airstrips: flights.airstrips,
    faqs,
    publisherName: siteName
  })}
/>

<FlightHero
  crumbs={[{ name: 'Home', path: '/' }, { name: 'Safari flights' }]}
  {title}
  answer={hub.answer ?? ''}
  {dateLine}
  imageUrl={hub.hero_image_url}
  imageAlt={hub.hero_image_alt || title}
  {facts}
/>

<div class="bg-canvas">
  {#if flights.routes.length}
    <!-- 3. The map and 4. the route finder. -->
    <section id="routes" class={`${SECTION} py-14 md:py-20`}>
      <div class="container-shell max-w-[1100px]">
        <div class="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:items-start lg:gap-14">
          <div>
            <h2 id="route-finder-title" class="type-h2 text-heading">Which safari flight do you need?</h2>
            <p class="mt-3 max-w-[64ch] text-[15px] leading-[1.7] text-ink/70">
              Scheduled light-aircraft routes between Arusha, the parks and the coast. {TIMEZONE_NOTE}
            </p>
          </div>
          <div class="mt-8 max-w-[560px] lg:mt-0">
            <FlightMap airstrips={flights.airstrips} routes={flights.routes} selected={picked} on:select={onPick} />
          </div>
        </div>
        <div class="mt-10">
          <FlightRouteTable routes={flights.routes} bind:airstripId={picked} labelledBy="route-finder-title" />
        </div>
        <p class="mt-6 max-w-[64ch] text-[15px] leading-[1.7] text-ink/75">{FLIGHT_PROMISE}</p>
      </div>
    </section>
  {/if}

  {#if flights.airstrips.length}
    <!-- 5. The airstrips. -->
    <section id="airstrips" class={`${SECTION} border-t border-ink/10 py-14 md:py-20`}>
      <div class="container-shell max-w-[1100px]">
        <h2 class="type-h2 text-heading">Which airstrip serves which park?</h2>
        <p class="mt-3 max-w-[64ch] text-[15px] leading-[1.7] text-ink/70">Each airstrip with the area it serves, the drive to camp and the stays nearby.</p>
        <ul class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {#each flights.airstrips as airstrip (airstrip.id)}
            <li><AirstripCard {airstrip} /></li>
          {/each}
        </ul>
      </div>
    </section>
  {/if}

  {#if guide.before.length || guide.after.length || flights.tours.length}
    <!-- 6–10. The editor's guide, with the fly-in safaris among its parts. -->
    <section class="border-t border-ink/10 py-14 md:py-20">
      <div class="container-shell max-w-[760px]">
        {#if guide.before.length}<FlightGuideBlocks blocks={guide.before} />{/if}
        {#if flights.tours.length}
          <div class={guide.before.length ? 'mt-16' : ''}>
            <FlyInTours
              tours={flights.tours}
              title={marker?.title?.trim() || 'Which safaris use these flights?'}
              intro={marker?.intro?.trim() || 'Itineraries that fly between the parks, so you spend the time on game drives rather than on the road.'}
            />
          </div>
        {/if}
        {#if guide.after.length}<div class="mt-16"><FlightGuideBlocks blocks={guide.after} /></div>{/if}
      </div>
    </section>
  {/if}

  <!-- 11. The enquiry. -->
  <section id="plan" class={`${SECTION} border-t border-ink/10 bg-linen/45 py-14 md:py-20`}>
    <div class="container-shell max-w-[760px]">
      <FlightEnquiry sourcePage="tanzania-safari-flights" />
    </div>
  </section>

  <!-- 12. Sources and review. -->
  {#if hub.sources_note || reviewed || validity}
    <section class="border-t border-ink/10 py-10">
      <div class="container-shell max-w-[760px] text-[14px] leading-[1.7] text-ink/65">
        <h2 class="text-[15px] font-semibold text-heading">Where these schedules come from</h2>
        {#if hub.sources_note}<p class="mt-2 whitespace-pre-line">{hub.sources_note}</p>{/if}
        <p class="mt-2">
          {#if validity}Schedules valid {validity}.{/if}
          {#if reviewed}Last reviewed {reviewed}.{/if}
          Times and fares can change; we confirm both when we quote.
        </p>
      </div>
    </section>
  {/if}
</div>

<!-- Phones and tablets: the two ways to start, always in reach. -->
<div class="flights-mobile-bar fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white lg:hidden" style="padding-bottom: env(safe-area-inset-bottom);">
  <div class="grid auto-cols-fr grid-flow-col gap-2 px-3 py-2.5">
    <WhatsAppCta
      variant="ghost"
      context="flights_mobile_bar"
      meta={{ page: 'flights' }}
      message="Hello Emnel, I would like to plan a fly-in safari."
      className="inline-flex h-12 w-full items-center justify-center border border-ink/20 text-[15px] font-semibold text-heading"
      label="WhatsApp"
    >WhatsApp</WhatsAppCta>
    <a class="inline-flex h-12 items-center justify-center bg-deep-green text-[15px] font-semibold text-white" href="#plan" on:click={cta(13)}>Plan a fly-in safari</a>
  </div>
</div>

<style>
  @media (max-width: 1023px) {
    :global(body:has(.flights-mobile-bar)) {
      padding-bottom: calc(72px + env(safe-area-inset-bottom));
    }
  }
</style>
