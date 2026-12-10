import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { withImageMeta } from '$lib/responsiveImage';
import { settingBool } from '$lib/settings';
import { toMetaText } from '$lib/richtext';
import { ldSite } from '$lib/guidesLd';
import {
  apiData,
  FIELD_TEAMS,
  guideSections,
  inFieldTeam,
  isCheckableReview,
  isGuideFilter,
  normaliseFaqs,
  normaliseGuides,
  normalisePosts,
  normaliseTestimonials,
  toStub,
  type GuideFilter
} from '$lib/guides';

/**
 * /our-guides, rendered on the server: every section's content is in the
 * first response. Reads only the public API, whose answers hold published
 * records only; the normalisers keep the fields the page shows and drop
 * anything that is not published, so nothing private reaches page data.
 *
 * Guide pages are English only (contract: `englishOnly`); while the setting
 * `guides_live` is off they answer with noindex.
 */

const SECTION_KEYS = ['site_trust', 'guides_hero', 'guides_family', 'guides_field', 'guides_choose', 'guides_reviews', 'guides_notes', 'guides_faq', 'guides_cta'];

export const load: PageLoad = async ({ fetch, url, parent }) => {
  const { publicSettings } = await parent();
  const settings = (publicSettings ?? {}) as Record<string, unknown>;

  const [guidesRes, homeRes, reviewsRes, postsRes, faqsRes] = await Promise.all([
    apiData(fetch, '/api/guides'),
    apiData(fetch, '/api/homepage?all=true'),
    apiData(fetch, '/api/testimonials?kind=written&has_source=true&has_guide=true&guide_link_mode=review_of_guide&limit=30'),
    apiData(fetch, '/api/blog?status=published&has_guide=true&limit=3'),
    apiData(fetch, `/api/faqs?category=${encodeURIComponent('Our guides')}&entity_type=null&limit=50`)
  ]);

  // Without the guides there is no page to show; a 503 is not cached as an empty directory.
  if (!guidesRes.ok) error(503, 'Our guides could not be loaded just now. Please try again in a moment.');

  const guides = normaliseGuides(guidesRes.data);
  const published = new Set(guides.map((g) => g.id));
  const sections = guideSections(homeRes.data, SECTION_KEYS);

  // The Laizer family block, then the field teams (Stanley is in both).
  const family = guides.filter((g) => g.is_family);
  const field = guides.filter(inFieldTeam);

  const filterParam = url.searchParams.get('filter');
  const filter: GuideFilter | null = isGuideFilter(filterParam) ? filterParam : null;

  // Up to three written reviews of a guide that can be checked at the source; featured ones first.
  const reviews = normaliseTestimonials(reviewsRes.data)
    .filter((item) => isCheckableReview(item, published))
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured))
    .slice(0, 3)
    .map((item) => ({ ...item, guide_ids: item.guide_ids.filter((id) => published.has(id)) }));

  // Field notes: posts written with a guide. Only published guides are named.
  const posts = normalisePosts(postsRes.data)
    .filter((post) => post.guide_ids.length)
    .slice(0, 3)
    .map((post) => ({ ...post, guide_ids: post.guide_ids.filter((id) => published.has(id)) }));

  const faqs = normaliseFaqs(faqsRes.data, 'Our guides');

  // Every person once, in the order the page shows them (family, then field teams).
  const seen = new Set<string>();
  const people = [...family, ...FIELD_TEAMS.flatMap((team) => field.filter((g) => g.team === team))].filter(
    (g) => !seen.has(g.id) && (seen.add(g.id), true)
  );

  const hero = sections.guides_hero;
  const title = 'Our Guides | Emnel Adventures';
  const noindex = !settingBool(settings, 'guides_live', false);

  return withImageMeta(
    fetch,
    {
      englishOnly: true as const,
      noindex,
      // Read by the root layout's SEO (see open issue: seo-policy entitySeo).
      guidesSeo: {
        title: 'Our Guides',
        meta_title: title,
        meta_description: toMetaText(hero?.content ?? '', 160) || null,
        image_url: hero?.image_url ?? null,
        noindex
      },
      site: ldSite(settings, url.origin),
      sections,
      // Names and links only; the cards get the full records below.
      guides: guides.map(toStub),
      family,
      field,
      people: people.map(toStub),
      filter,
      reviews,
      posts,
      faqs
    },
    [hero?.image_url, ...family.map((g) => g.portrait_url), ...field.map((g) => g.portrait_url)]
  );
};
