<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import { MessageCircle } from '@lucide/svelte';
  import { thumbUrl } from '$lib/img';
  import type { Specialist } from '$lib/types';
  import WhatsAppCta from './WhatsAppCta.svelte';

  export let specialist: Specialist;
  export let heading: string | null = null;

  // Prefer the specialist's own WhatsApp number; WhatsAppCta falls back to the
  // site number from settings when the specialist has none.
  $: waMessage = `Hi ${specialist.name}, I'd like help planning a trip.`;
  $: initials =
    specialist.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?';
  $: firstName = specialist.name.split(' ')[0];
  $: shownHeading = heading === null ? $t('specialist_card.heading') : heading;
</script>

<div class="rounded-2xl border border-ink/10 bg-surface p-5 shadow-soft">
  {#if shownHeading}<p class="eyebrow text-clay">{shownHeading}</p>{/if}
  <div class="mt-3 flex items-center gap-3">
    {#if specialist.photo_url || specialist.photo}
      <img class="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm" src={thumbUrl(specialist, 'photo_url', 'photo')} alt={specialist.name} />
    {:else}
      <span class="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-forest/10 text-base font-bold text-forest">{initials}</span>
    {/if}
    <div class="min-w-0">
      <p class="font-bold text-ink">{specialist.name}</p>
      <p class="text-sm font-medium text-clay">{specialist.role}</p>
    </div>
  </div>
  {#if specialist.blurb}<p class="mt-3 text-sm leading-[1.6] text-ink/65">{specialist.blurb}</p>{/if}
  <WhatsAppCta
    variant="ghost"
    className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-bold text-white transition hover:brightness-105"
    message={waMessage}
    number={specialist.whatsapp_number}
    context="specialist_card"
  >
    <MessageCircle size={16} /> {$t('specialist_card.message_name', { name: firstName })}
  </WhatsAppCta>
</div>
