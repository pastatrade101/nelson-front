import { get } from 'svelte/store';
import { formatterFor, locale, tr, translateIn, type Params } from '$lib/i18n/ui';
import type { Tour } from './types';

/** Text in `lang`; without it, in the language of the page being rendered (these helpers run in handlers and renders). */
const say = (lang: string | undefined, key: string, params?: Params): string => (lang ? translateIn(lang, key, params) : tr(key, params));
// The quote request at /plan-my-trip: four short steps (the founder's brief, Nov 2026).
// English values: the count of the steps. Show them with stepLabel().
export const STEPS = ['Trip details', 'Travellers', 'Budget', 'Contact details'];
export const stepLabel = (index: number, lang?: string) => say(lang, `trip_planner.step_${index}`);
// The English label is the value the form stores and sends; show safariTypeOptions() / safariTypeLabel().
export const SAFARI_TYPES = [
  { key: 'tanzania', label: 'Tanzania Safari only', description: 'Wildlife and national parks across Tanzania.' },
  { key: 'zanzibar', label: 'Tanzania Safari with Zanzibar', description: 'Safari first, then time on Zanzibar’s beaches.' },
  { key: 'kenya', label: 'Tanzania & Kenya', description: 'One safari across both countries.' },
  { key: 'kenya_zanzibar', label: 'Tanzania, Kenya & Zanzibar', description: 'Both safari countries, then Zanzibar’s beaches.' }
];
/** The choices for PlannerChoices: `value` is what is stored, label and description are what is shown. */
export const safariTypeOptions = (lang?: string) =>
  SAFARI_TYPES.map((t) => ({ value: t.label, label: say(lang, `trip_planner.safari_${t.key}`), description: say(lang, `trip_planner.safari_${t.key}_desc`) }));
export const safariTypeLabel = (value: string, lang?: string) => {
  const type = SAFARI_TYPES.find((t) => t.label === value);
  return type ? say(lang, `trip_planner.safari_${type.key}`) : value;
};
/** Indicative prices per person sharing, per night, as the team quotes them. */
export const BUDGETS = [
  { key: 'classic', label: 'Classic', stays: 'classic lodges, hotels and tented camps', price: 'US$300 – 450' },
  { key: 'mid_luxury', label: 'Mid-Luxury', stays: 'mid-luxury lodges, hotels and tented camps', price: 'US$500 – 600' },
  { key: 'luxury', label: 'Luxury', stays: 'luxury lodges, hotels and tented camps', price: 'US$650 – 750' },
  { key: 'ultra_luxury', label: 'Ultra Luxury', stays: 'ultra-luxury lodges, hotels and tented camps', price: 'US$800+' }
];
/** What a budget level is called and which stays it means, in the page's language (the English `label`/`stays` are what is sent). */
export const budgetLabel = (key: string, lang?: string) => say(lang, `trip_planner.budget_${key}`);
export const budgetStays = (key: string, lang?: string) => say(lang, `trip_planner.budget_${key}_stays`);
export const CUSTOM_BUDGET = 'custom';
export const MAX_DAYS = 60;
export type PlannerCatalog = { tours: Tour[]; destinations: Array<{ name: string; slug: string }>; available: boolean };
export type Entry = {
  url: string;
  params: Record<string, string[]>;
  tour?: { id: string; slug: string; title: string };
  lodge?: { slug: string; name: string };
  /** A published guide the traveller asked for (/plan-my-trip?guide={slug}, from their profile). */
  guide?: { slug: string; name: string };
};
/** The guide most recently asked for, if any. */
export const requestedGuide = (entries: Entry[]) => [...entries].reverse().find((e) => e.guide)?.guide;
export type PlannerDraft = {
  safariType: string; days: string; startDate: string; month: string; adults: number; children: number;
  budgetTier: string; budget: string; fullName: string; email: string; phone: string; notes: string;
};
export const emptyDraft = (): PlannerDraft => ({ safariType: '', days: '', startDate: '', month: '', adults: 2, children: 0, budgetTier: '', budget: '', fullName: '', email: '', phone: '', notes: '' });
export const localToday = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
export const pretty = (v: string) => v.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const tourText = (t: Tour) => [t.title, t.experience_type, t.tour_categories?.name, t.tour_categories?.slug, t.destinations?.name, ...(t.persona_tags || [])].join(' ');
/** The safari type a tour (or a trip-finder answer) points to. */
export const typeFor = (text: string) => {
  const kenya = /kenya|maasai mara|masai mara|amboseli/i.test(text), zanzibar = /zanzibar|beach|island/i.test(text);
  return kenya && zanzibar ? SAFARI_TYPES[3].label : kenya ? SAFARI_TYPES[2].label : zanzibar ? SAFARI_TYPES[1].label : SAFARI_TYPES[0].label;
};
/** Prefill from where the traveller came from; anything unmapped still travels in entry_points. */
export function applyEntry(draft: PlannerDraft, entry: Entry, catalog: PlannerCatalog): PlannerDraft {
  const d = { ...draft }; const p = entry.params;
  const first = (k: string) => p[k]?.[0] || '';
  const tour = entry.tour ? catalog.tours.find((t) => t.id === entry.tour?.id) : undefined;
  if (!d.safariType) {
    const hints = [...(p.experience || []), ...(p.destination || [])].join(' ');
    if (tour) d.safariType = typeFor(tourText(tour));
    else if (hints) d.safariType = typeFor(hints);
  }
  if (!d.days) {
    const days = Number(tour?.duration_days) || Number(first('days'));
    if (Number.isInteger(days) && days >= 1 && days <= MAX_DAYS) d.days = String(days);
  }
  if (first('persona') === 'solo' && draft.adults === emptyDraft().adults) d.adults = 1;
  const when = first('month') || first('date') || first('when');
  if (when && !d.month && !d.startDate) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(when) && when >= localToday()) d.startDate = when;
    else if (/^\d{4}-\d{2}$/.test(when)) d.month = when;
    else { const month = ['January','February','March','April','May','June','July','August','September','October','November','December'].findIndex((m) => m.toLowerCase() === when.toLowerCase()); if (month >= 0) { const now = new Date(); d.month = `${now.getFullYear() + (month < now.getMonth() ? 1 : 0)}-${String(month + 1).padStart(2, '0')}`; } }
  }
  if (!d.budgetTier && /^\d+(\.\d+)?$/.test(first('budget')) && Number(first('budget')) > 0) { d.budgetTier = CUSTOM_BUDGET; d.budget = first('budget'); }
  return d;
}
const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const validBudget = (v: string) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0 && Number(v) <= 1000000;
export function validateStep(d: PlannerDraft, step: number, lang?: string): string[] {
  const e: string[] = [];
  if (step === 0 && !SAFARI_TYPES.some((t) => t.label === d.safariType)) e.push(say(lang, 'trip_planner.err_safari'));
  if (step === 1) {
    if (!/^\d+$/.test(d.days) || Number(d.days) < 1 || Number(d.days) > MAX_DAYS) e.push(say(lang, 'trip_planner.err_days', { max: MAX_DAYS }));
    if (d.startDate && (!validDate(d.startDate) || d.startDate < localToday())) e.push(say(lang, 'trip_planner.err_start_date'));
    if (!Number.isInteger(d.adults) || d.adults < 1 || d.adults > 100) e.push(say(lang, 'trip_planner.err_adults'));
    if (!Number.isInteger(d.children) || d.children < 0 || d.children > 50) e.push(say(lang, 'trip_planner.err_children'));
  }
  if (step === 2) {
    if (d.budgetTier !== CUSTOM_BUDGET && !BUDGETS.some((b) => b.key === d.budgetTier)) e.push(say(lang, 'trip_planner.err_budget_level'));
    if (d.budgetTier === CUSTOM_BUDGET && !validBudget(d.budget)) e.push(say(lang, 'trip_planner.err_budget_amount'));
  }
  if (step === 3) {
    if (d.fullName.trim().length < 2) e.push(say(lang, 'trip_planner.err_name'));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.push(say(lang, 'trip_planner.err_email'));
    if (d.phone.trim() && (!/^\+?[\d\s().-]{7,25}$/.test(d.phone.trim()) || d.phone.replace(/\D/g, '').length < 7)) e.push(say(lang, 'trip_planner.err_whatsapp'));
  }
  return e;
}
export const whenText = (d: PlannerDraft, lang?: string) => {
  const f = formatterFor(lang ?? get(locale));
  return d.startDate && validDate(d.startDate)
    ? f.date(new Date(`${d.startDate}T12:00:00`), { day: 'numeric', month: 'long', year: 'numeric' })
    : d.month ? say(lang, 'trip_planner.around', { date: f.date(new Date(`${d.month}-01T12:00:00`), { month: 'long', year: 'numeric' }) }) : say(lang, 'tour_request.not_sure');
};
export const budgetText = (d: PlannerDraft, lang?: string) => {
  const f = formatterFor(lang ?? get(locale));
  if (d.budgetTier === CUSTOM_BUDGET) return validBudget(d.budget) ? say(lang, 'trip_planner.budget_custom', { amount: `US$${f.number(Number(d.budget))}` }) : say(lang, 'trip_planner.budget_own');
  const tier = BUDGETS.find((b) => b.key === d.budgetTier);
  return tier ? say(lang, 'trip_planner.budget_line', { label: budgetLabel(tier.key, lang), price: tier.price }) : say(lang, 'trip_planner.to_be_decided');
};
export const briefRows = (d: PlannerDraft, lang?: string) => [
  [say(lang, 'trip_planner.row_safari'), d.safariType ? safariTypeLabel(d.safariType, lang) : say(lang, 'trip_planner.to_be_decided')],
  [say(lang, 'trip_planner.row_days'), d.days ? say(lang, 'trip_planner.n_days', { count: Number(d.days) }) : say(lang, 'trip_planner.to_be_decided')],
  [say(lang, 'trip_planner.row_start'), whenText(d, lang)],
  [say(lang, 'common.travellers'), `${say(lang, 'trip_planner.n_adults', { count: d.adults })} · ${say(lang, 'trip_planner.n_children', { count: d.children })}`],
  [say(lang, 'trip_planner.row_budget'), budgetText(d, lang)]
];
export function recommendations(d: PlannerDraft, tours: Tour[], selectedTourId = '') {
  const days = Number(d.days);
  return tours.filter((t) => !(d.budgetTier === CUSTOM_BUDGET && validBudget(d.budget) && (!t.currency || t.currency === 'USD') && Number(t.price_from) > Number(d.budget)))
    .map((tour) => { let score = 0; const reasons: string[] = []; const text = tourText(tour);
      if (tour.id === selectedTourId) { score += 8; reasons.push(tr('trip_planner.reason_start')); }
      if (d.safariType && typeFor(text) === d.safariType) { score += 4; reasons.push(tr('trip_planner.reason_type')); }
      const gap = Math.abs(Number(tour.duration_days) - days);
      if (days > 0 && gap <= 1) { score += 5; reasons.push(tr('trip_planner.reason_length')); } else if (days > 0 && gap <= 2) score += 2;
      return { tour, score, reason: reasons.slice(0, 2).join(' · ') };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 2);
}
export function submission(d: PlannerDraft, entries: Entry[], savedTrips: unknown[], key: string, selectedCurrency: string, url: string, honeypot: string) {
  const latestTour = [...entries].reverse().find((e) => e.tour)?.tour;
  // A guide asked for on their profile leads the message, so it is the first thing the team reads.
  const guide = requestedGuide(entries);
  const message = [guide ? `Requested guide: ${guide.name}` : '', d.notes.trim()].filter(Boolean).join('\n\n');
  const tier = BUDGETS.find((b) => b.key === d.budgetTier);
  const custom = d.budgetTier === CUSTOM_BUDGET;
  return {
    tour_id: latestTour?.id || null, full_name: d.fullName.trim(), email: d.email.trim(), phone: d.phone.trim() || null, country: null,
    travel_date: d.startDate || null, number_of_adults: d.adults, number_of_children: d.children, special_requests: '', message,
    source: 'plan_my_trip', currency: 'USD', selected_currency: selectedCurrency, idempotency_key: key, hp_company: honeypot,
    lead_context: {
      v: 3, form_type: 'emnel_safari_quote', lead_source: 'Website Plan My Trip', source_page_url: url, selected_trip: latestTour?.title || '',
      destination_interest: d.safariType, travel_interests: d.safariType, trip_duration: `${d.days} days`,
      travel_month: whenText(d, 'en'), exact_start_date: d.startDate || null,
      accommodation_preference: custom ? 'Team to suggest within the budget' : tier ? `${tier.label}: ${tier.stays}` : '',
      budget_per_person: custom ? `US$${Number(d.budget).toLocaleString('en-US')} per person for the whole trip` : tier ? `${tier.price} per person sharing, per night` : '',
      budget_basis: custom ? 'Per person for the whole trip' : 'Per person sharing, per night',
      whatsapp: d.phone.trim(), preferred_contact: d.phone.trim() ? 'WhatsApp or email' : 'Email',
      consent_scope: 'Contact about this quote request only; not marketing',
      entry_points: entries, saved_trips: savedTrips, answers: JSON.parse(JSON.stringify(d)), submitted_at: new Date().toISOString()
    }
  };
}
export function readDraft(raw: string | null): { draft: PlannerDraft; entries: Entry[]; savedTrips: unknown[]; step: number; key: string; pending: ReturnType<typeof submission> | null } | null {
  try { const p = JSON.parse(raw || 'null'); if (!p || p.v !== 3 || (!p.pending && Date.now() - p.at > 86400000)) return null;
    if (!p.draft || Object.entries(emptyDraft()).some(([k, v]) => typeof p.draft[k] !== typeof v)) return null;
    if (!Array.isArray(p.entries) || !Array.isArray(p.savedTrips) || typeof p.key !== 'string') return null;
    return { ...p, step: Math.max(0, Math.min(STEPS.length - 1, Number(p.step) || 0)) };
  } catch { return null; }
}
