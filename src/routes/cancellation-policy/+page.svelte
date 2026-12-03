<script lang="ts">
  import LegalLayout from '$lib/components/public/LegalLayout.svelte';
  import { t, lh } from '$lib/i18n/ui';
</script>

<LegalLayout
  title={$t('cancellation_policy.title')}
  updated={$t('cancellation_policy.updated')}
  intro={$t('cancellation_policy.intro')}
>
  <h2 class="type-h2">{$t('cancellation_policy.h_enquiry')}</h2>
  <p>{$t('cancellation_policy.p_enquiry_a')} <strong>{$t('cancellation_policy.p_enquiry_strong')}</strong>{$t('cancellation_policy.p_enquiry_b')} <a href={$lh('/contact')}>{$t('cancellation_policy.p_enquiry_link')}</a>{$t('cancellation_policy.p_enquiry_c')}</p>

  <h2 class="type-h2">{$t('cancellation_policy.h_confirmed')}</h2>
  <p>{$t('cancellation_policy.p_confirmed_a')} <strong>{$t('cancellation_policy.p_confirmed_strong')}</strong>{$t('cancellation_policy.p_confirmed_b')}</p>

  <h2 class="type-h2">{$t('cancellation_policy.h_deposits')}</h2>
  <p>{$t('cancellation_policy.p_deposits')}</p>
  <ul>
    <li><strong>{$t('cancellation_policy.li_kili_strong')}</strong>{$t('cancellation_policy.li_kili_a')}</li>
    <li><strong>{$t('cancellation_policy.li_peak_strong')}</strong> {$t('cancellation_policy.li_peak_a')}</li>
    <li>{$t('cancellation_policy.li_late')}</li>
  </ul>
  <p>{$t('cancellation_policy.p_quote')}</p>

  <h2 class="type-h2">{$t('cancellation_policy.h_changing')}</h2>
  <p>{$t('cancellation_policy.p_changing')}</p>

  <h2 class="type-h2">{$t('cancellation_policy.h_refunds')}</h2>
  <p>{$t('cancellation_policy.p_refunds')}</p>

  <h2 class="type-h2">{$t('cancellation_policy.h_insurance')}</h2>
  <p>{$t('cancellation_policy.p_insurance')}</p>

  <h2 class="type-h2">{$t('cancellation_policy.h_beyond')}</h2>
  <p>{$t('cancellation_policy.p_beyond')}</p>

  <h2 class="type-h2">{$t('cancellation_policy.h_contact')}</h2>
  <p>{$t('cancellation_policy.p_contact_a')} <a href={$lh('/contact')}>{$t('cancellation_policy.p_contact_link')}</a> {$t('cancellation_policy.p_contact_b')}</p>
</LegalLayout>
