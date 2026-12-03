<script lang="ts">
  import LegalLayout from '$lib/components/public/LegalLayout.svelte';
  import { t, lh } from '$lib/i18n/ui';
</script>

<LegalLayout
  title={$t('privacy.title')}
  updated={$t('privacy.updated')}
  intro={$t('privacy.intro')}
>
  <h2 class="type-h2">{$t('privacy.h_who')}</h2>
  <p>{$t('privacy.p_who1')}</p>
  <p>{$t('privacy.p_who2')}</p>

  <h2 class="type-h2">{$t('privacy.h_collect')}</h2>
  <h3 class="type-h3">{$t('privacy.h_given')}</h3>
  <ul>
    <li><strong>{$t('privacy.li_contact_strong')}</strong> {$t('privacy.li_contact_a')}</li>
    <li><strong>{$t('privacy.li_trip_strong')}</strong> {$t('privacy.li_trip_a')}</li>
    <li><strong>{$t('privacy.li_messages_strong')}</strong> {$t('privacy.li_messages_a')}</li>
  </ul>
  <h3 class="type-h3">{$t('privacy.h_auto')}</h3>
  <ul>
    <li>{$t('privacy.li_tech')}</li>
    <li>{$t('privacy.li_ip_a')} <strong>{$t('privacy.li_ip_strong')}</strong> {$t('privacy.li_ip_b')}</li>
  </ul>

  <h2 class="type-h2">{$t('privacy.h_use')}</h2>
  <ul>
    <li>{$t('privacy.li_answer')}</li>
    <li>{$t('privacy.li_plan')}</li>
    <li>{$t('privacy.li_request_a')} <strong>{$t('privacy.li_request_strong')}</strong> {$t('privacy.li_request_b')}</li>
    <li>{$t('privacy.li_improve')}</li>
    <li>{$t('privacy.li_secure')}</li>
    <li>{$t('privacy.li_legal')}</li>
  </ul>
  <p>{$t('privacy.p_nosell')}</p>

  <h2 class="type-h2">{$t('privacy.h_share')}</h2>
  <p>{$t('privacy.p_share')}</p>
  <ul>
    <li><strong>{$t('privacy.li_hosting_strong')}</strong> {$t('privacy.li_hosting_a')}</li>
    <li><strong>{$t('privacy.li_bot_strong')}</strong> {$t('privacy.li_bot_a')}</li>
    <li><strong>{$t('privacy.li_crm_strong')}</strong> {$t('privacy.li_crm_a')}</li>
    <li><strong>{$t('privacy.li_messaging_strong')}</strong> {$t('privacy.li_messaging_a')}</li>
  </ul>
  <p>{$t('privacy.p_law')}</p>

  <h2 class="type-h2">{$t('privacy.h_cookies')}</h2>
  <p>{$t('privacy.p_cookies')}</p>

  <h2 class="type-h2">{$t('privacy.h_keep')}</h2>
  <p>{$t('privacy.p_keep_a')} <a href={$lh('/data-retention')}>{$t('privacy.p_keep_link')}</a> {$t('privacy.p_keep_b')}</p>

  <h2 class="type-h2">{$t('privacy.h_rights')}</h2>
  <p>{$t('privacy.p_rights_a')} <a href={$lh('/contact')}>{$t('privacy.p_rights_link')}</a>{$t('privacy.p_rights_b')}</p>

  <h2 class="type-h2">{$t('privacy.h_transfers')}</h2>
  <p>{$t('privacy.p_transfers')}</p>

  <h2 class="type-h2">{$t('privacy.h_children')}</h2>
  <p>{$t('privacy.p_children')}</p>

  <h2 class="type-h2">{$t('privacy.h_changes')}</h2>
  <p>{$t('privacy.p_changes')}</p>

  <h2 class="type-h2">{$t('privacy.h_contact')}</h2>
  <p>{$t('privacy.p_contact_a')} <a href={$lh('/contact')}>{$t('privacy.p_contact_link')}</a> {$t('privacy.p_contact_b')}</p>
</LegalLayout>
