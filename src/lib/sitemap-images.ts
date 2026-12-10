// Image-search entries for a sitemap row: the photo the page itself opens with.
// The fields follow the pages' own hero order (a tour shows its banner before
// its main photo; a stay its hero; an article its featured image). A
// comparison shows both sides' photos.

// A guide profile is about the person, so their portrait comes first (only guides have one).
const HERO_FIELDS = ['portrait_url', 'hero_image_url', 'banner_image_url', 'featured_image_url', 'main_image_url', 'image_url'];
const PAIR_FIELDS = ['a_image_url', 'b_image_url'];

const webUrl = (value: unknown): string => {
  const text = typeof value === 'string' ? value.trim() : '';
  return /^https?:\/\/[^\s]+$/i.test(text) ? text : '';
};

/** Absolute photo URLs for a published record, at most one hero plus a comparison's two sides. */
export function recordImages(row: Record<string, unknown>, mapUrl: (url: string) => string = (url) => url): string[] {
  const hero = HERO_FIELDS.map((field) => webUrl(row[field])).find(Boolean);
  const pair = PAIR_FIELDS.map((field) => webUrl(row[field])).filter(Boolean);
  const urls = (pair.length ? pair : hero ? [hero] : []).map((url) => webUrl(mapUrl(url))).filter(Boolean);
  return [...new Set(urls)];
}
