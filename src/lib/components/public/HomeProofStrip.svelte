<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import { Handshake, MapPin, Route, ShieldCheck } from '@lucide/svelte';

  $: proof = [
    { icon: ShieldCheck, title: $t('home_proof.private_title'), text: $t('home_proof.private_text') },
    { icon: MapPin, title: $t('home_proof.team_title'), text: $t('home_proof.team_text') },
    { icon: Route, title: $t('home_proof.routes_title'), text: $t('home_proof.routes_text') },
    { icon: Handshake, title: $t('home_proof.expertise_title'), text: $t('home_proof.expertise_text') }
  ];
</script>

<section class="border-y border-ink/10 bg-surface" aria-label={$t('home_proof.section_label')}>
  <div class="mx-auto grid max-w-[1500px] sm:grid-cols-2 lg:grid-cols-4">
    {#each proof as item}
      {@const Icon = item.icon}
      <article class="flex min-h-[118px] items-start gap-4 border-b border-ink/[0.08] px-5 py-6 sm:border-r lg:border-b-0 lg:px-7">
        <span class="grid h-10 w-10 shrink-0 place-items-center bg-emnel-gold/12 text-emnel-gold">
          <Icon size={19} strokeWidth={2.1} />
        </span>
        <div>
          <p class="eyebrow text-heading">{item.title}</p>
          <p class="mt-1.5 text-sm font-medium leading-[1.6] text-ink/62">{item.text}</p>
        </div>
      </article>
    {/each}
  </div>
</section>
