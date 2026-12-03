<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import { ArrowRight, Check, Compass } from '@lucide/svelte';
  import { page } from '$app/stores';
  import { planTripHref } from '$lib/planHref';
  export let tourSlug = '';
  export let title = '';
  export let topic = '';
  export let source = '';
  $: shownTitle = title || $t('planner_cta.title');
  $: href = planTripHref({ tour: tourSlug, topic, from: source || $page.url.pathname });
</script>
<section class="border border-ink/10 bg-white p-6 sm:p-8">
  <Compass size={28} class="text-clay" strokeWidth={1.3} />
  <p class="eyebrow mt-5 text-clay">{$t('planner_cta.eyebrow')}</p>
  <h3 class="type-card mt-3 text-heading">{shownTitle}</h3>
  <p class="mt-4 text-base leading-[1.75] text-ink/65">{$t('planner_cta.text')}</p>
  <div class="my-6 space-y-2 text-xs text-ink/65"><p class="flex items-center gap-2"><Check size={14} /> {$t('planner_cta.point_route')}</p><p class="flex items-center gap-2"><Check size={14} /> {$t('planner_cta.point_free')}</p></div>
  <a {href} class="flex min-h-12 items-center justify-center gap-3 bg-deep-green px-4 py-3 text-sm font-semibold text-white hover:bg-forest">{$t('planner_cta.button')} <ArrowRight size={16} /></a>
</section>
