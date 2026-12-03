<script lang="ts">
  import LegalLayout from '$lib/components/public/LegalLayout.svelte';
  import { t, lh } from '$lib/i18n/ui';
  import { publicSettings, settingText } from '$lib/settings';

  $: notice = settingText($publicSettings, 'data_retention_notice');
</script>

<LegalLayout
  title={$t('data_retention.title')}
  updated={$t('data_retention.updated')}
  intro={$t('data_retention.intro')}
>
  {#if notice}
    <h2 class="type-h2">{$t('data_retention.h_notice')}</h2>
    <p>{notice}</p>
    <hr />
  {/if}

  <h2 class="type-h2">{$t('data_retention.h_what')}</h2>
  <ul>
    <li><strong>{$t('data_retention.li_chats_strong')}</strong> {$t('data_retention.li_chats_a')}</li>
    <li><strong>{$t('data_retention.li_linked_strong')}</strong> {$t('data_retention.li_linked_a')}</li>
    <li><strong>{$t('data_retention.li_contact_strong')}</strong> {$t('data_retention.li_contact_a')}</li>
    <li><strong>{$t('data_retention.li_logs_strong')}</strong> {$t('data_retention.li_logs_a')}</li>
  </ul>

  <h2 class="type-h2">{$t('data_retention.h_ip')}</h2>
  <p>{$t('data_retention.p_ip_a')} <strong>{$t('data_retention.p_ip_strong')}</strong> {$t('data_retention.p_ip_b')}</p>

  <h2 class="type-h2">{$t('data_retention.h_auto')}</h2>
  <p>{$t('data_retention.p_auto')}</p>

  <h2 class="type-h2">{$t('data_retention.h_erasure')}</h2>
  <p>{$t('data_retention.p_erasure_a')} <a href={$lh('/contact')}>{$t('data_retention.p_erasure_link')}</a>{$t('data_retention.p_erasure_b')}</p>

  <h2 class="type-h2">{$t('data_retention.h_security')}</h2>
  <p>{$t('data_retention.p_security_a')} <a href={$lh('/privacy')}>{$t('data_retention.p_security_link')}</a>{$t('data_retention.p_security_b')}</p>

  <h2 class="type-h2">{$t('data_retention.h_contact')}</h2>
  <p>{$t('data_retention.p_contact_a')} <a href={$lh('/contact')}>{$t('data_retention.p_contact_link')}</a> {$t('data_retention.p_contact_b')}</p>
</LegalLayout>
