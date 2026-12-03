<script lang="ts">
  import LegalLayout from '$lib/components/public/LegalLayout.svelte';
  import { t, lh } from '$lib/i18n/ui';
</script>

<LegalLayout
  title={$t('terms.title')}
  updated={$t('terms.updated')}
  intro={$t('terms.intro')}
>
  <h2 class="type-h2">{$t('terms.h_accept')}</h2>
  <p>{$t('terms.p_accept')}</p>

  <h2 class="type-h2">{$t('terms.h_what')}</h2>
  <p>{$t('terms.p_what')}</p>

  <h2 class="type-h2">{$t('terms.h_requests')}</h2>
  <p>{$t('terms.p_requests_a')} <strong>{$t('terms.p_requests_strong')}</strong>{$t('terms.p_requests_b')}</p>

  <h2 class="type-h2">{$t('terms.h_payment')}</h2>
  <p>{$t('terms.p_payment_a')} <strong>{$t('terms.p_payment_strong')}</strong> {$t('terms.p_payment_b')}</p>

  <h2 class="type-h2">{$t('terms.h_prices')}</h2>
  <p>{$t('terms.p_prices_a')} <strong>{$t('terms.p_prices_strong')}</strong> {$t('terms.p_prices_b')}</p>

  <h2 class="type-h2">{$t('terms.h_resp')}</h2>
  <ul>
    <li>{$t('terms.li_accurate')}</li>
    <li>{$t('terms.li_docs')}</li>
    <li>{$t('terms.li_lawful')}</li>
  </ul>

  <h2 class="type-h2">{$t('terms.h_ip')}</h2>
  <p>{$t('terms.p_ip')}</p>

  <h2 class="type-h2">{$t('terms.h_links')}</h2>
  <p>{$t('terms.p_links')}</p>

  <h2 class="type-h2">{$t('terms.h_liability')}</h2>
  <p>{$t('terms.p_liability')}</p>

  <h2 class="type-h2">{$t('terms.h_law')}</h2>
  <p>{$t('terms.p_law')}</p>

  <h2 class="type-h2">{$t('terms.h_changes')}</h2>
  <p>{$t('terms.p_changes')}</p>

  <h2 class="type-h2">{$t('terms.h_contact')}</h2>
  <p>{$t('terms.p_contact_a')} <a href={$lh('/contact')}>{$t('terms.p_contact_link')}</a> {$t('terms.p_contact_b')}</p>
</LegalLayout>
