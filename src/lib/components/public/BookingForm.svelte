<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import type { Tour } from '$lib/types';
  import PlannerCta from './PlannerCta.svelte';
  export let tour: Tour | null = null;
</script>
<PlannerCta tourSlug={tour?.slug || ''} title={tour ? $t('booking_form.title_tour') : $t('booking_form.title_default')} />
