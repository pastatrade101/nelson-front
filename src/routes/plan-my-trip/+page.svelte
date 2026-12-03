<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import PlanMyTripForm from '$lib/components/public/PlanMyTripForm.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
</script>
<!-- Title, description and canonical come from the layout: the CMS page-SEO
     entry for /plan-my-trip is what editors change. -->
<section class="bg-savanna/35">
  <div class="container-shell py-10 md:py-16">
    <header class="mb-8 max-w-3xl md:mb-10">
      <p class="eyebrow text-clay">{$t('plan_my_trip_page.eyebrow')}</p>
      <h1 class="type-h1 mt-3 text-heading">{$t('plan_my_trip_page.title')}</h1>
      <p class="type-lead mt-4 max-w-2xl text-ink/70">{$t('plan_my_trip_page.lead')}</p>
    </header>
    <PlanMyTripForm catalog={data.catalog} entry={data.entry} />
  </div>
</section>
