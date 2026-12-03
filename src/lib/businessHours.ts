import { derived } from 'svelte/store';
import { DEFAULT_LOCALE, LOCALE_TAGS, isKnownLocale } from './i18n/locale';
import { locale } from './i18n/ui';
import { parseBusinessHours } from './organizationLd';

// 5 January 2026 is a Monday.
const DAY_OF_MONTH: Record<string, number> = { Monday: 5, Tuesday: 6, Wednesday: 7, Thursday: 8, Friday: 9, Saturday: 10, Sunday: 11 };

/**
 * The office hours as the CMS holds them ("Mon–Sat, 8am–6pm EAT") in a
 * language: day names and times written the language's way
 * ("Mo.–Sa., 08:00–18:00 EAT"). English, and any text the parser cannot read
 * with certainty, shows exactly as written.
 */
export const businessHoursIn = (lang: string, text: string | null | undefined): string => {
  const value = String(text ?? '').trim();
  if (!value || !isKnownLocale(lang) || lang === DEFAULT_LOCALE) return value;
  const hours = parseBusinessHours(value);
  if (!hours?.dayOfWeek.length) return value;
  try {
    const tag = LOCALE_TAGS[lang];
    const dayFormat = new Intl.DateTimeFormat(tag, { weekday: 'short', timeZone: 'UTC' });
    const timeFormat = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });
    const day = (name: string) => dayFormat.format(new Date(Date.UTC(2026, 0, DAY_OF_MONTH[name])));
    const time = (clock: string) => {
      const [hour, minute] = clock.split(':').map(Number);
      return timeFormat.format(new Date(Date.UTC(2026, 0, 5, hour, minute)));
    };
    const first = hours.dayOfWeek[0];
    const last = hours.dayOfWeek[hours.dayOfWeek.length - 1];
    const days = first === last ? day(first) : `${day(first)}–${day(last)}`;
    const zone = /\b(EAT|(?:GMT|UTC)[+-]\d{1,2})\b/.exec(value)?.[1];
    return `${days}, ${time(hours.opens)}–${time(hours.closes)}${zone ? ` ${zone}` : ''}`;
  } catch {
    return value;
  }
};

/** `{$businessHours(settings.business_hours)}` */
export const businessHours = derived(locale, ($locale) => (text: string | null | undefined) => businessHoursIn($locale, text));
