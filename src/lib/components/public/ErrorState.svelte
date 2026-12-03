<script lang="ts">
  import { t } from '$lib/i18n/ui';
  export let message: string | undefined = undefined;
</script>

<div class="rounded-lg border border-red-200 bg-red-50 p-5 text-sm text-red-800">{message ?? $t('error_state.message')}</div>
