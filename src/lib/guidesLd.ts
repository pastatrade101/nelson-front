// Structured data for the guides: one graph that ties /about, /our-guides and
// each profile together (structured-data brief). Every @id is built here, from
// one origin (the `canonical_base_url` setting), so a person's @id is
// byte-identical on every page type.
//
// Rules kept here, not by callers:
// - a Person is only ever built from a published guide (the caller passes the
//   public list), so no @id points at a 404;
// - hasCredential only with the licence badge (checked and unexpired);
// - a "trip run by Emnel" video never names a person: no `mentions`, and it
//   is never in anyone's `subjectOf`;
// - a video without its real upload date and length gets no VideoObject.

import { cdnUrl } from '$lib/img';
import { safeSiteOrigin } from '$lib/seo-policy';
import { SITE_URL } from '$lib/config/env';
import { toPlainText } from '$lib/richtext';
import { relationsOf, type Guide, type GuideStub, type GuideTestimonial } from '$lib/guides';

export type LdNode = Record<string, unknown>;

/** The origin every @id uses: the canonical_base_url setting, as the root layout reads it. */
export const ldSite = (settings: Record<string, unknown> | null | undefined, requestOrigin: string): string => {
  const configured = typeof settings?.canonical_base_url === 'string' ? settings.canonical_base_url.trim() : '';
  return safeSiteOrigin(configured || SITE_URL, requestOrigin);
};

export const orgId = (site: string): string => `${site}/#organization`;
export const mnrtId = (site: string): string => `${site}/#mnrt`;
export const websiteId = (site: string): string => `${site}/#website`;
export const personId = (site: string, slug: string): string => `${site}/our-guides/${slug}#person`;
export const videoId = (pageUrl: string, id: string): string => `${pageUrl}#video-${id}`;
export const guideUrl = (site: string, slug: string): string => `${site}/our-guides/${slug}`;

const ref = (id: string) => ({ '@id': id });
const plain = (value: string | null | undefined, max = 0): string => {
  const out = toPlainText(value ?? '').replace(/\s+/g, ' ').trim();
  return max && out.length > max ? `${out.slice(0, max - 1).trimEnd()}…` : out;
};
const absolute = (site: string, url: string | null | undefined): string => {
  const value = cdnUrl(url ?? '');
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `${site}${value.startsWith('/') ? '' : '/'}${value}`;
};
const isoDate = (value: string | null | undefined): string => {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value ?? '').trim());
  return match ? match[1] : '';
};

/** Today's date (UTC), YYYY-MM-DD. */
const todayIso = (): string => new Date().toISOString().slice(0, 10);

/** Whether an issuer is Tanzania's Ministry of Natural Resources and Tourism (then recognizedBy is #mnrt). */
export const isMnrt = (issuer: string | null | undefined): boolean => /\bMNRT\b|Ministry of Natural Resources/i.test(issuer ?? '');

/** A Person by reference, for every page but the guide's own: name, jobTitle and url only. */
export const personStub = (guide: GuideStub, site: string): LdNode => ({
  '@type': 'Person',
  '@id': personId(site, guide.slug),
  name: guide.name,
  ...(guide.role ? { jobTitle: guide.role } : {}),
  url: guideUrl(site, guide.slug),
  worksFor: ref(orgId(site))
});

/**
 * The full Person, for the guide's own profile. `related` is every published
 * guide (for family links, published only); `videoIds` are the @ids of the
 * videos on the page that are about this guide (review_of_guide only).
 */
export const personLd = (guide: Guide, related: GuideStub[], site: string, videoIds: string[] = []): LdNode => {
  const { parents, children, siblings } = relationsOf(guide, related);
  const workLocation = guide.base_place ? [guide.base_place, guide.based_in].filter(Boolean).join(', ') : '';
  const image = absolute(site, guide.portrait_url);
  const description = plain(guide.short_bio);
  const credential: LdNode | null =
    guide.licence_badge && guide.licence_title
      ? {
          '@type': 'EducationalOccupationalCredential',
          credentialCategory: 'Professional guide licence',
          name: guide.licence_title,
          recognizedBy: isMnrt(guide.licence_issuer)
            ? ref(mnrtId(site))
            : { '@type': 'Organization', name: guide.licence_issuer ?? '' },
          // schema.org gives a credential `expires` (from CreativeWork); validUntil is only defined on Permit.
          ...(isoDate(guide.licence_expiry) ? { expires: isoDate(guide.licence_expiry) } : {})
        }
      : null;
  const list = (people: GuideStub[]) => people.map((p) => ref(personId(site, p.slug)));
  return {
    '@type': 'Person',
    '@id': personId(site, guide.slug),
    name: guide.name,
    url: guideUrl(site, guide.slug),
    ...(image ? { image } : {}),
    ...(guide.role ? { jobTitle: guide.role } : {}),
    ...(description ? { description } : {}),
    worksFor: ref(orgId(site)),
    ...(guide.languages.length ? { knowsLanguage: guide.languages } : {}),
    ...(guide.regions.length ? { knowsAbout: guide.regions } : {}),
    ...(guide.role
      ? {
          hasOccupation: {
            '@type': 'Occupation',
            name: guide.role,
            ...(guide.based_in ? { occupationLocation: [{ '@type': 'Country', name: guide.based_in }] } : {})
          }
        }
      : {}),
    ...(workLocation ? { workLocation: { '@type': 'Place', name: workLocation } } : {}),
    ...(credential ? { hasCredential: credential } : {}),
    ...(videoIds.length ? { subjectOf: videoIds.map(ref) } : {}),
    ...(guide.same_as.length ? { sameAs: guide.same_as } : {}),
    ...(parents.length ? { parent: list(parents) } : {}),
    ...(children.length ? { children: list(children) } : {}),
    ...(siblings.length ? { sibling: list(siblings) } : {})
  };
};

/** A guide's introduction film in the shape of a video testimonial, so it shares videoLd. */
export const introVideoItem = (guide: Guide): GuideTestimonial | null =>
  guide.intro_video_id
    ? {
        id: `intro-${guide.id}`,
        kind: 'video_film',
        client_name: null,
        client_country: null,
        rating: null,
        message: null,
        platform: 'youtube',
        source_url: `https://www.youtube.com/watch?v=${guide.intro_video_id}`,
        trip_name: null,
        travel_month: null,
        video_id: guide.intro_video_id,
        video_upload_date: guide.intro_video_upload_date,
        video_duration: guide.intro_video_duration,
        video_title: guide.intro_video_title,
        video_subtitle: null,
        video_description: guide.intro_video_description,
        video_transcript: guide.intro_video_transcript,
        poster_url: guide.intro_video_poster_url,
        series: null,
        series_order: null,
        guide_ids: [guide.id],
        guide_link_mode: 'review_of_guide',
        tour_ids: [],
        is_featured: false,
        sort_order: 0
      }
    : null;

/**
 * A VideoObject for a video embedded on `pageUrl`. `guides` are the published
 * guides the page knows: those linked to a review_of_guide video become its
 * `mentions`. Null when the real upload date or length is missing (never guessed).
 */
export const videoLd = (item: GuideTestimonial, pageUrl: string, site: string, guides: GuideStub[] = [], fallbackName = ''): LdNode | null => {
  if (!item.video_id || !isoDate(item.video_upload_date) || !item.video_duration) return null;
  const name = plain(item.video_title) || plain(fallbackName);
  if (!name) return null;
  const mentions =
    item.guide_link_mode === 'review_of_guide'
      ? guides.filter((g) => item.guide_ids.includes(g.id)).map((g) => ref(personId(site, g.slug)))
      : [];
  const transcript = plain(item.video_transcript);
  return {
    '@type': 'VideoObject',
    '@id': videoId(pageUrl, item.video_id),
    name,
    description: plain(item.video_description) || name,
    // YouTube's own still unless the site holds a poster. Browsers never fetch
    // JSON-LD, so this loads nothing for visitors; it is for Google, which can
    // crawl i.ytimg.com. The /yt-poster proxy is for the page's <img> only (it
    // answers noindex, so it is not offered to search as a thumbnail).
    thumbnailUrl: item.poster_url ? absolute(site, item.poster_url) : `https://i.ytimg.com/vi/${item.video_id}/hqdefault.jpg`,
    uploadDate: String(item.video_upload_date),
    duration: item.video_duration,
    embedUrl: `https://www.youtube.com/embed/${item.video_id}`,
    url: `https://www.youtube.com/watch?v=${item.video_id}`,
    publisher: ref(orgId(site)),
    ...(mentions.length ? { mentions } : {}),
    ...(transcript ? { transcript } : {})
  };
};

/** BreadcrumbList for a page: `crumbs` from Home down to the page itself. */
export const breadcrumbLd = (pageUrl: string, crumbs: Array<{ name: string; url: string }>): LdNode => ({
  '@type': 'BreadcrumbList',
  '@id': `${pageUrl}#breadcrumb`,
  itemListElement: crumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: crumb.url }))
});

/** The trail every guides page shares: Home › About › Our Guides (› name). */
export const guidesCrumbs = (site: string, guide?: Guide | null) => [
  { name: 'Home', url: `${site}/` },
  { name: 'About', url: `${site}/about` },
  { name: 'Our Guides', url: `${site}/our-guides` },
  ...(guide ? [{ name: guide.name, url: guideUrl(site, guide.slug) }] : [])
];

/**
 * /our-guides: CollectionPage, BreadcrumbList, an ItemList of the people in
 * the order the page shows them (each once), and a stub for each person.
 */
export const collectionPageLd = (guides: GuideStub[], site: string, name = 'Our Guides | Emnel Adventures'): LdNode[] => {
  const pageUrl = `${site}/our-guides`;
  const seen = new Set<string>();
  const people = guides.filter((g) => !seen.has(g.id) && (seen.add(g.id), true));
  return [
    {
      '@type': 'CollectionPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name,
      isPartOf: ref(websiteId(site)),
      about: ref(orgId(site)),
      breadcrumb: ref(`${pageUrl}#breadcrumb`),
      ...(people.length ? { mainEntity: ref(`${pageUrl}#list`) } : {}),
      relatedLink: `${site}/about`,
      inLanguage: 'en-GB'
    },
    breadcrumbLd(pageUrl, guidesCrumbs(site)),
    ...(people.length
      ? [
          {
            '@type': 'ItemList',
            '@id': `${pageUrl}#list`,
            name: 'The Emnel Adventures team',
            numberOfItems: people.length,
            itemListElement: people.map((g, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              url: guideUrl(site, g.slug),
              item: ref(personId(site, g.slug))
            }))
          },
          ...people.map((g) => personStub(g, site))
        ]
      : [])
  ];
};

/** ProfilePage + BreadcrumbList for /our-guides/{slug}. The Person itself comes from personLd. */
export const profilePageLd = (guide: Guide, site: string, name?: string): LdNode[] => {
  const pageUrl = guideUrl(site, guide.slug);
  // The same date as the profile's sitemap lastmod: the later of last reviewed and last updated, never after today.
  const modified = [isoDate(guide.last_reviewed), isoDate(guide.updated_at)].filter((day) => day && day <= todayIso()).sort().pop() || '';
  return [
    {
      '@type': 'ProfilePage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: name || [guide.name, guide.role].filter(Boolean).join(', ') + ' | Emnel Adventures',
      isPartOf: ref(websiteId(site)),
      breadcrumb: ref(`${pageUrl}#breadcrumb`),
      mainEntity: ref(personId(site, guide.slug)),
      ...(modified ? { dateModified: modified } : {}),
      inLanguage: 'en-GB'
    },
    breadcrumbLd(pageUrl, guidesCrumbs(site, guide))
  ];
};

/**
 * One node per @id. Where two share an @id the first is kept and the later one
 * only fills in properties the first lacks, so a full Person is never cut back
 * to a stub. Nodes without an @id are kept as they are; nulls are dropped.
 */
export const dedupeById = (nodes: Array<LdNode | null | undefined>): LdNode[] => {
  const out: LdNode[] = [];
  const byId = new Map<string, number>();
  for (const node of nodes) {
    if (!node) continue;
    const id = typeof node['@id'] === 'string' ? (node['@id'] as string) : '';
    if (!id) {
      out.push(node);
      continue;
    }
    const at = byId.get(id);
    if (at === undefined) {
      byId.set(id, out.length);
      out.push(node);
    } else {
      out[at] = { ...node, ...out[at] };
    }
  }
  return out;
};
