<script lang="ts">
  import { t } from '$lib/i18n/ui';
  export let message: string | undefined = undefined;
</script>

<div class="rounded-lg border border-ink/10 bg-surface p-6 text-sm text-ink/70">{message ?? $t('loading_state.message')}</div>
