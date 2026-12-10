import type { PageLoad } from './$types';
import { cachedJson } from '$lib/cache';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';
import { withImageMeta } from '$lib/responsiveImage';
import { ldSite } from '$lib/guidesLd';
import { apiData, normaliseTestimonials, type GuideTestimonial } from '$lib/guides';
import { guidesLive, loadLiveGuides } from '$lib/pageVideos';

// SSR-load the About page's CMS sections (the `about_*` keys in the shared
// homepage_sections table) so the hero copy/image is in the initial HTML and the
// page is fully editable from the admin.
//
// `all=true` returns inactive sections too — the page needs to SEE a disabled
// section in order to hide it. A section that is missing entirely (not seeded
// yet) falls back to the built-in copy, so the page looks right before any edit.
//
// Also read here (guides brief §6): the shared trust line (`site_trust`), the
// published guides once the guides pages are live (the team then reads from
// Guides), and up to three guest reviews or videos chosen for About that can
// be checked at their source.
const loadSections = async (fetch: typeof globalThis.fetch): Promise<Record<string, Record<string, unknown>>> => {
  try {
    const body = await cachedJson<{ data?: Array<Record<string, unknown> & { section_key: string }> }>('/api/homepage?all=true', fetch);
    const list = body?.data ?? [];
    return Object.fromEntries(
      list
        .filter((s) => typeof s.section_key === 'string' && (s.section_key.startsWith('about_') || s.section_key === 'site_trust'))
        .map((s) => [s.section_key, s])
    );
  } catch {
    // fall through — the component keeps its built-in default copy/imagery
    return {};
  }
};

export const load: PageLoad = async ({ fetch: rawFetch, url, parent }) => {
  // Every API read below asks for the page's language (see $lib/i18n/locale).
  const fetch = localizedFetch(rawFetch, localeFromPath(url.pathname));
  const { publicSettings } = await parent();
  const settings = (publicSettings ?? {}) as Record<string, unknown>;
  const live = guidesLive(settings);

  const [sections, guides, wordsRes] = await Promise.all([
    loadSections(fetch),
    // Guide records are English, like their pages; [] while the guides pages are off.
    loadLiveGuides(rawFetch, settings),
    apiData(fetch, '/api/testimonials?status=published&kind=all&show_on_about=true&has_source=true&limit=12')
  ]);

  // Guests' words: a source to check (platform and link), and a video id for
  // the videos; featured first, at most three.
  const guestWords: GuideTestimonial[] = normaliseTestimonials(wordsRes.data)
    .filter((item) => item.platform && item.source_url && (item.kind === 'written' ? !!item.message : !!item.video_id))
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order)
    .slice(0, 3);

  return withImageMeta(
    fetch,
    {
      sections,
      guidesLive: live,
      guides,
      guestWords,
      site: ldSite(settings, url.origin)
    },
    [sections.about_hero?.image_url, ...guides.filter((g) => g.is_family).map((g) => g.portrait_url)]
  );
};
