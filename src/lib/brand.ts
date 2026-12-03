import { tr } from '$lib/i18n/ui';

// Text a visitor reads follows the page language (getters); names stay as they are.
export const brand = {
  adminName: 'Emnel CMS',
  companyName: 'Emnel Adventures Limited',
  name: 'Emnel Adventures',
  platformName: 'Emnel Adventures Platform',
  get positioning() { return tr('brand.positioning'); },
  get primaryCta() { return tr('cta.plan_my_safari'); },
  productName: 'Private Tanzania Safari Platform',
  get secondaryCta() { return tr('brand.secondary_cta'); },
  get tagline() { return tr('brand.tagline'); },
  get whatsappCta() { return tr('dest_hero.chat_whatsapp'); }
};
