import { tr } from '$lib/i18n/ui';

/**
 * A copy of an English label map whose values follow the language of the page
 * being rendered. Same keys, same enumeration order; each value is looked up as
 * `${namespace}.${key}` when it is read, so a constant built once at import
 * still speaks the visitor's language (and stays English in the CMS editor).
 */
export const localised = <T extends Record<string, unknown>>(namespace: string, english: T): { [K in keyof T]: string } => {
  const out = {} as { [K in keyof T]: string };
  for (const key of Object.keys(english)) {
    Object.defineProperty(out, key, { enumerable: true, get: () => tr(`${namespace}.${key}`) });
  }
  return out;
};
