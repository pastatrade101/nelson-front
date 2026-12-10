// schema.org JSON-LD builders (SRS v2.0 §7.4). Pair with <JsonLd data={...} />.

/** The organisation's name as the TravelAgency node gives it (COMPANY_FACTS.legalName). */
export const COMPANY_NAME = 'Emnel Adventures';

export const breadcrumbLd = (origin: string, items: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.name,
    item: `${origin}${it.path}`
  }))
});

export const faqLd = (faqs: { q: string; a: string }[]) => ({
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a }
  }))
});

/** Plain text for structured data — CMS FAQ answers are rich text. */
export const plainText = (value: string | null | undefined): string =>
  String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();

/** CMS FAQ rows → the { q, a } pairs faqLd takes, dropping any without both. */
export const faqPairs = (faqs: { question?: string | null; answer?: string | null }[] = []) =>
  faqs.map((f) => ({ q: plainText(f.question), a: plainText(f.answer) })).filter((f) => f.q && f.a);

const pageUrl = (origin: string, path: string) => `${origin.replace(/\/+$/, '')}${path}`;

/**
 * A listing page: a CollectionPage whose main entity is the list it renders,
 * in the order it renders it. Pass only the items in the page's own HTML.
 */
export const collectionLd = (origin: string, path: string, name: string, items: { name: string; path: string }[]) => ({
  '@type': 'CollectionPage',
  name,
  url: pageUrl(origin, path),
  isPartOf: { '@id': pageUrl(origin, '/#website') },
  publisher: { '@id': pageUrl(origin, '/#organization') },
  mainEntity: {
    '@type': 'ItemList',
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, url: pageUrl(origin, item.path) }))
  }
});

/** About and contact pages: the page type, tied to the company node every page carries. */
export const companyPageLd = (origin: string, path: string, type: 'AboutPage' | 'ContactPage') => ({
  '@type': type,
  url: pageUrl(origin, path),
  isPartOf: { '@id': pageUrl(origin, '/#website') },
  mainEntity: { '@id': pageUrl(origin, '/#organization') }
});

/** The @id passed for a byline's name, matched without regard to case or spacing. */
const personRef = (people: Record<string, string>, name: string): string => {
  const key = name.replace(/\s+/g, ' ').trim().toLowerCase();
  if (!key) return '';
  const hit = Object.entries(people).find(([who]) => who.replace(/\s+/g, ' ').trim().toLowerCase() === key);
  return hit?.[1] ?? '';
};

const isoDate = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

/**
 * An article, from what its page shows: the headline, the standfirst, the
 * featured photo and the byline (a named author, or the company when the page
 * credits the team). Dates come from the record.
 */
export const blogPostingLd = (
  origin: string,
  post: { title: string; slug: string; excerpt?: string | null; featured_image_url?: string | null; author_name?: string | null; published_at?: string | null; created_at?: string | null; updated_at?: string | null },
  // A published guide profile for a byline's person, by name: { 'Nelson Laizer':
  // '…/our-guides/nelson-laizer#person' }. The author is then that Person by @id
  // (the sitewide graph defines it). Only published profiles are ever passed.
  people: Record<string, string> = {}
) => {
  const url = pageUrl(origin, `/blog/${post.slug}`);
  // The byline as printed: "Nelson Laizer, Founder & Travel Designer" is a
  // name and a job title.
  const [authorName, ...role] = (post.author_name ?? '').split(',').map((part) => part.trim());
  const jobTitle = role.filter(Boolean).join(', ');
  // A byline that names the company ("Emnel Adventures") or a team ("The
  // Emnel Team") is the organisation itself, not a person.
  const byCompany = !authorName
    || authorName.toLowerCase() === COMPANY_NAME.toLowerCase()
    || /\bteam$/i.test(authorName);
  const published = isoDate(post.published_at) ?? isoDate(post.created_at);
  const modified = isoDate(post.updated_at);
  return {
    '@type': 'BlogPosting',
    headline: post.title,
    url,
    mainEntityOfPage: url,
    ...(post.excerpt?.trim() ? { description: plainText(post.excerpt) } : {}),
    ...(post.featured_image_url && /^https?:\/\//i.test(post.featured_image_url) ? { image: post.featured_image_url } : {}),
    author: byCompany
      ? { '@id': pageUrl(origin, '/#organization') }
      : personRef(people, authorName)
        ? { '@id': personRef(people, authorName) }
        : { '@type': 'Person', name: authorName, ...(jobTitle ? { jobTitle } : {}), worksFor: { '@id': pageUrl(origin, '/#organization') } },
    publisher: { '@id': pageUrl(origin, '/#organization') },
    ...(published ? { datePublished: published } : {}),
    ...(modified ? { dateModified: modified } : {})
  };
};
