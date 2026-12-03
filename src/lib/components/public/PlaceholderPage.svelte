<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import { brand } from '$lib/brand';
  import LeadCaptureForm from './LeadCaptureForm.svelte';
  import SectionHeader from './SectionHeader.svelte';

  export let description = '';
  export let showLeadForm = false;
  export let title = brand.name;
  $: shownDescription = description || $t('placeholder_page.description');
</script>

<svelte:head>
  <title>{title} | {brand.name}</title>
  <meta name="description" content={shownDescription} />
</svelte:head>

<section class="bg-sand py-16 md:py-20">
  <div class="container-shell grid gap-8 md:grid-cols-[1fr_0.8fr] md:items-start">
    <div>
      <SectionHeader eyebrow={brand.tagline} {title} description={shownDescription} />
      <div class="mt-8 grid gap-4 rounded-lg border border-ink/10 bg-surface p-5 text-sm leading-6 text-ink/70 shadow-soft">
        <p>{brand.positioning}</p>
        <p>{$t('placeholder_page.hooks')}</p>
      </div>
    </div>

    {#if showLeadForm}
      <LeadCaptureForm compact />
    {/if}
  </div>
</section>
