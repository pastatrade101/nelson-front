// Traveler personas (SRS v2.0 type 8) — used to tailor the Tours page copy and the
// "concerns we plan around" list. Kept as static config (no schema change).
import { tr } from '$lib/i18n/ui';

export type Persona = {
  label: string;
  headline: string;
  sub: string;
  concerns: string[];
};

// `honeymoon` was already the most-used tag in the catalogue (6 tours) and has
// its own travel style, but was missing from the vocabulary — so the Honeymoon
// style pointed at `couple` and the tag matched nothing.
export const PERSONA_ORDER = ['family', 'couple', 'honeymoon', 'group', 'solo'] as const;
export type PersonaKey = (typeof PERSONA_ORDER)[number];

export const PERSONAS: Record<string, Persona> = {
  family: {
    get label() { return tr('personas.family_label'); },
    get headline() { return tr('personas.family_headline'); },
    get sub() { return tr('personas.family_sub'); },
    get concerns() { return [1, 2, 3, 4].map((n) => tr(`personas.family_concern_${n}`)); }
  },
  couple: {
    get label() { return tr('personas.couple_label'); },
    get headline() { return tr('personas.couple_headline'); },
    get sub() { return tr('personas.couple_sub'); },
    get concerns() { return [1, 2, 3, 4].map((n) => tr(`personas.couple_concern_${n}`)); }
  },
  group: {
    get label() { return tr('personas.group_label'); },
    get headline() { return tr('personas.group_headline'); },
    get sub() { return tr('personas.group_sub'); },
    get concerns() { return [1, 2, 3, 4].map((n) => tr(`personas.group_concern_${n}`)); }
  },
  honeymoon: {
    get label() { return tr('personas.honeymoon_label'); },
    get headline() { return tr('personas.honeymoon_headline'); },
    get sub() { return tr('personas.honeymoon_sub'); },
    get concerns() { return [1, 2, 3, 4].map((n) => tr(`personas.honeymoon_concern_${n}`)); }
  },
  solo: {
    get label() { return tr('personas.solo_label'); },
    get headline() { return tr('personas.solo_headline'); },
    get sub() { return tr('personas.solo_sub'); },
    get concerns() { return [1, 2, 3, 4].map((n) => tr(`personas.solo_concern_${n}`)); }
  }
};

// Maps an experience slug (?experience=) to a tour category slug for filtering.
export const EXPERIENCE_TO_CATEGORY: Record<string, string> = {
  safari: 'safari',
  beach: 'beach-holiday',
  'beach-holiday': 'beach-holiday',
  zanzibar: 'beach-holiday',
  kilimanjaro: 'kilimanjaro',
  'kilimanjaro-trekking': 'kilimanjaro'
};
