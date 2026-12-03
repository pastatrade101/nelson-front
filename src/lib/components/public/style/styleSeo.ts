import { plainText } from '$lib/seo';
import type { Section } from './styleContent';
import { canonicalHref } from '$lib/redirects';

/** Describe only content the page actually renders; no invented offers or ratings. */
export function styleStructuredData(input: {
  name: string; description: string; url: string; origin: string; image?: string; sections: Section[];
}): Record<string, unknown> {
  const { name, description, url, origin, image, sections } = input;
  let imageUrl = '';
  try {
    const parsed = image ? new URL(image, origin) : null;
    if (parsed && ['https:', 'http:'].includes(parsed.protocol)) imageUrl = parsed.href;
  } catch { /* Invalid optional media must not prevent the page from rendering. */ }
  const parts: Record<string, unknown>[] = [];
  const pageId = `${url}#webpage`;
  // One FAQPage for the whole page, however many FAQ blocks the editor added:
  // a page is one FAQ page to a search engine, and two FAQPage nodes compete.
  // Only the questions this page owns; a general one shown here is marked up
  // on its own page (FaqItem.markup), once per site.
  const faqSections = sections.filter((section): section is Extract<Section, { kind: 'faq' }> => section.kind === 'faq');
  const owned = faqSections
    .flatMap((section) => section.items)
    .filter((item) => item.markup !== false)
    .map((item) => ({ q: plainText(item.q), a: plainText(item.a) }))
    .filter((item, i, all) => item.q && item.a && all.findIndex((other) => other.q === item.q) === i);
  if (owned.length) {
    parts.push({
      '@type': 'FAQPage', '@id': `${url}#${faqSections[0].id}`, name: faqSections[0].title || 'Frequently asked questions',
      isPartOf: { '@id': pageId },
      mainEntity: owned.map((item) => ({
        '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a }
      }))
    });
  }
  for (const section of sections) {
    if (section.kind === 'tours' || section.kind === 'destinations') {
      const items = section.kind === 'tours'
        ? section.tours.map((tour) => ({ name: tour.title, url: `${origin}/tours/${tour.slug}` }))
        : section.destinations.map((place) => ({ name: place.name, url: `${origin}${canonicalHref(`/destinations/${place.slug}`)}` }));
      parts.push({
        '@type': 'ItemList', '@id': `${url}#${section.id}`, name: section.title,
        numberOfItems: items.length,
        itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, ...item }))
      });
    }
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [{
      '@type': 'WebPage', '@id': pageId, url, name, description,
      isPartOf: { '@id': `${origin}/#website` },
      publisher: { '@id': `${origin}/#organization` },
      inLanguage: 'en',
      ...(imageUrl ? { primaryImageOfPage: { '@type': 'ImageObject', url: imageUrl } } : {}),
      ...(parts.length ? { hasPart: parts.map((part) => ({ '@id': part['@id'] })) } : {})
    }, ...parts]
  };
}
