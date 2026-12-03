<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import BeginJourneyForm from '$lib/components/public/BeginJourneyForm.svelte';
</script>

<svelte:head>
  <title>{$t('enquiry_page.seo_title')} | Emnel Adventures</title>
  <meta
    name="description"
    content={$t('enquiry_page.seo_description')}
  />
</svelte:head>

<section class="relative min-h-[100svh] overflow-hidden bg-deep-green text-white">
  <div class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emnel-gold/10 blur-3xl"></div>
  <div class="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-savanna/10 blur-3xl"></div>

  <div class="container-shell relative py-12 md:py-16">
    <div class="mx-auto mb-8 max-w-2xl text-center">
      <p class="eyebrow text-emnel-gold">{$t('cta.begin_your_journey')}</p>
      <h1 class="type-h1 mt-3">{$t('enquiry_page.title')}</h1>
      <p class="type-lead mt-4 text-white/80">
        {$t('enquiry_page.lead')}
      </p>
    </div>

    <BeginJourneyForm />
  </div>
</section>
