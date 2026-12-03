<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import PlannerCta from './PlannerCta.svelte';
  export let onClose: () => void = () => {};
</script>
<div><PlannerCta title={$t('begin_journey_form.title')} source="legacy-enquiry" /><button type="button" class="mt-3 min-h-11 text-sm underline" on:click={onClose}>{$t('cta.close')}</button></div>
