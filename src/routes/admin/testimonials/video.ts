/**
 * Small helpers for the video fields the CMS edits (testimonials and the
 * /about "How it began" film). Nothing here guesses a value: an upload date or
 * a length the editor did not enter stays empty, and the page that shows the
 * video hides what is missing.
 */

export { youTubeId } from '$lib/youtube';

const ISO_DURATION = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/;

/** Seconds in an ISO 8601 length (PT12M47S), or null when it is not one. */
export const durationSeconds = (iso: string | null | undefined): number | null => {
  const value = String(iso ?? '').trim();
  const match = ISO_DURATION.exec(value);
  if (!match || value === 'PT') return null;
  const total = Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
  return total > 0 ? total : null;
};

const isoFromSeconds = (total: number) => {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s ? `${s}S` : ''}`;
};

/**
 * What the editor typed as a length ("12:47", "1:02:03", or an ISO value such
 * as "PT12M47S") as ISO 8601, or null when it cannot be read.
 */
export const clockToIsoDuration = (clock: string | null | undefined): string | null => {
  const value = String(clock ?? '').trim();
  if (!value) return null;
  const iso = durationSeconds(value.toUpperCase());
  if (iso) return isoFromSeconds(iso);
  const parts = value.split(':');
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  const [h, m, s] = nums.length === 3 ? nums : [0, nums[0], nums[1]];
  if (s >= 60 || (nums.length === 3 && m >= 60)) return null;
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? isoFromSeconds(total) : null;
};

/** An ISO 8601 length as the editor reads it: "12:47" or "1:02:03". */
export const isoDurationToClock = (iso: string | null | undefined): string => {
  const total = durationSeconds(iso);
  if (!total) return '';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

/**
 * The length to save: the stored value when the editor left it as it was (so
 * "PT1M" is not rewritten), otherwise the new ISO value. Null when empty.
 */
export const durationToSave = (clock: string, original: string | null | undefined): string | null => {
  const next = clockToIsoDuration(clock);
  if (!next) return null;
  return original && durationSeconds(original) === durationSeconds(next) ? original : next;
};

/** The YYYY-MM-DD part of a stored date or timestamp, for a date input. */
export const dateInputValue = (stamp: string | null | undefined): string => {
  const value = String(stamp ?? '').trim();
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isNaN(date.getTime()) && /T/.test(value)) return date.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0] ?? '';
};

/**
 * The upload date to save: the stored timestamp when the editor kept its date
 * (the exact time read from YouTube stays), otherwise the new date.
 */
export const uploadDateToSave = (input: string, original: string | null | undefined): string | null => {
  const value = input.trim();
  if (!value) return null;
  return original && dateInputValue(original) === value ? original : value;
};

/** "2021-03-01" → "2021-03" for a month input. */
export const monthInputValue = (date: string | null | undefined): string => /^\d{4}-\d{2}/.exec(String(date ?? ''))?.[0] ?? '';

/** "2021-03" → "2021-03-01" (travel months are stored as the 1st of the month). */
export const monthToSave = (month: string): string | null => (/^\d{4}-\d{2}$/.test(month.trim()) ? `${month.trim()}-01` : null);
