// Length rules for what search results show. These only format text the page
// already has: a title loses its brand suffix, a description is cut at a
// sentence or word. They never write new words. Social cards keep the full text.

/** Search results show about 60 characters of a title. */
export const TITLE_MAX = 60;
/** …and about 160 of a description. */
export const DESCRIPTION_MAX = 160;
/** Social cards show about two lines; X cuts its description at 200 characters. */
export const CARD_DESCRIPTION_MAX = 200;

const SEPARATORS = [' | ', ' — ', ' – ', ' - '];

/**
 * The text for `<title>`. Over 60 characters, a title that ends with the brand
 * (" | Emnel Adventures") drops that suffix, as the page name is what searchers
 * read first. Any other title is returned unchanged.
 */
export function fitTitle(title: string, brand: string, max = TITLE_MAX): string {
  const clean = title.replace(/\s+/g, ' ').trim();
  const name = brand.replace(/\s+/g, ' ').trim();
  if (clean.length <= max || !name) return clean;
  for (const separator of SEPARATORS) {
    const suffix = `${separator}${name}`;
    if (clean.length > suffix.length && clean.toLowerCase().endsWith(suffix.toLowerCase())) {
      return clean.slice(0, clean.length - suffix.length).trim();
    }
  }
  return clean;
}

// A full stop after these words, or after a single letter (an initial), ends
// an abbreviation, not a sentence: "the summit of Mt. Kilimanjaro".
const ABBREVIATIONS = new Set(['mt', 'mts', 'st', 'dr', 'mr', 'mrs', 'ms', 'jr', 'sr', 'no', 'nos', 'vs', 'approx', 'est', 'ca', 'etc', 'e.g', 'i.e', 'incl', 'min', 'max', 'hrs', 'km']);

/** The index of the last sentence-ending mark before `end`, or -1. */
function lastSentenceEnd(text: string, end: number): number {
  let last = -1;
  for (const match of text.slice(0, end + 1).matchAll(/[.!?](?=\s)/g)) {
    const i = match.index ?? -1;
    if (i < 0 || i >= end) break;
    if (text[i] === '.') {
      const word = (text.slice(0, i).match(/([\p{L}.]+)$/u)?.[1] ?? '').toLowerCase();
      if (word.length === 1 || ABBREVIATIONS.has(word)) continue;
    }
    last = i;
  }
  return last;
}

/**
 * A description that fits `max` characters. Whitespace collapses. A long text
 * ends at its last full sentence when that keeps at least 60% of the room;
 * otherwise it is cut at the last whole word, trailing punctuation removed, and
 * "…" added. Never mid-word.
 */
export function clampDescription(text: string, max = DESCRIPTION_MAX): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const sentence = lastSentenceEnd(clean, max);
  if (sentence >= max * 0.6) return clean.slice(0, sentence + 1);
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, '')}…`;
}
