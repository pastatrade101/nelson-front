<script lang="ts">
  import { t } from '$lib/i18n/ui';
  import PlannerCta from './PlannerCta.svelte';
  export let title: string | undefined = undefined;
  export let compact = false;
  export let capturePoint = 'lead_capture_form';
</script>
<div class:max-w-lg={compact}><PlannerCta title={title ?? $t('lead_capture.title')} source={capturePoint} /></div>
