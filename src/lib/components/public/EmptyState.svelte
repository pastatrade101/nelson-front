<script lang="ts">
  import { t } from '$lib/i18n/ui';
  export let title: string | undefined = undefined;
  export let message: string | undefined = undefined;
</script>

<div class="rounded-lg border border-dashed border-ink/20 bg-surface p-8 text-center">
  <h3 class="type-card text-ink">{title ?? $t('empty_state.title')}</h3>
  <p class="mt-2 text-base leading-[1.75] text-ink/70">{message ?? $t('empty_state.message')}</p>
</div>
