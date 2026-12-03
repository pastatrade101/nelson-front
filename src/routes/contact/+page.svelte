<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import { SITE_URL } from '$lib/config/env';
  import { companyPageLd } from '$lib/seo';
  import { page } from '$app/stores';
  import { Clock, MessageSquare, ShieldCheck } from '@lucide/svelte';
  import ContactChannels from '$lib/components/public/ContactChannels.svelte';
  import ContactForm from '$lib/components/public/ContactForm.svelte';

  $: assurances = [
    { icon: MessageSquare, text: $t('contact_page.assurance_conversation') },
    { icon: Clock, text: $t('contact_page.assurance_response') },
    { icon: ShieldCheck, text: $t('contact_page.assurance_no_pressure') }
  ];
</script>

<JsonLd data={companyPageLd((SITE_URL || $page.url.origin).replace(/\/+$/, ''), '/contact', 'ContactPage')} />

<!-- Header band -->
<section class="relative overflow-hidden bg-deep-green text-white">
  <div class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emnel-gold/10 blur-3xl"></div>
  <div class="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-savanna/10 blur-3xl"></div>
  <div class="container-shell relative py-14 md:py-20">
    <p class="eyebrow text-emnel-gold">{$t('nav.contact')}</p>
    <h1 class="type-h1 mt-4 max-w-3xl">{$t('contact_page.title')}</h1>
    <p class="type-lead mt-5 max-w-2xl text-white/80">
      {$t('contact_page.lead')}
    </p>
    <div class="mt-8 flex flex-wrap gap-x-7 gap-y-3">
      {#each assurances as item}
        <span class="inline-flex items-center gap-2 text-sm font-medium text-white/85">
          <svelte:component this={item.icon} size={17} class="text-emnel-gold" strokeWidth={2.2} />
          {item.text}
        </span>
      {/each}
    </div>
  </div>
</section>

<!-- Channels + form -->
<section class="container-shell grid gap-10 py-14 lg:grid-cols-2 lg:gap-12 lg:py-16">
  <div>
    <p class="brand-eyebrow">{$t('contact_page.channels_eyebrow')}</p>
    <h2 class="type-h2 mt-2 text-heading">{$t('contact_page.channels_title')}</h2>
    <p class="mt-3 max-w-md text-base leading-[1.75] text-ink/70">
      {$t('contact_page.channels_lead')}
    </p>
    <div class="mt-6">
      <ContactChannels />
    </div>
  </div>

  <div>
    <div class="mb-4 hidden lg:block">
      <p class="brand-eyebrow">{$t('contact_page.form_eyebrow')}</p>
      <h2 class="type-h2 mt-2 text-heading">{$t('contact_page.form_title')}</h2>
    </div>
    <ContactForm />
    <p class="mt-3 text-center text-sm leading-[1.6] text-ink/50">
      {$t('contact_page.privacy_before_link')} <a href={$lh('/privacy')} class="font-semibold text-forest underline-offset-2 hover:underline">{$t('nav.privacy_policy')}</a>.
      {$t('contact_page.privacy_after_link')}
    </p>
  </div>
</section>
