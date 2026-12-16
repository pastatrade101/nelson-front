import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanProfileUrl, founderSlugOf, organizationGraph, parseBusinessHours } from '../src/lib/organizationLd.ts';

// The live CMS values as of 2026-10-26.
const settings = {
  company_name: 'Emnel Adventures',
  contact_email: 'safari@emneladventures.com',
  contact_phone: '+255 758 500 037',
  office_address: 'Njiro Complex, Njiro Road',
  city: 'Arusha',
  country: 'Tanzania',
  google_maps_url: 'https://maps.google.com/?cid=13288381676320957514',
  business_hours: 'Mon–Sat, 8am–6pm EAT',
  instagram_url: 'https://www.instagram.com/emneladventures/',
  linkedin_url: 'https://www.linkedin.com/company/emnel-adventures/?originalSubdomain=tz',
  tripadvisor_url: 'https://www.tripadvisor.com/Attraction_Review-g297913-d17634875-Reviews-Emnel_Adventures-Arusha_Arusha_Region.html',
  facebook_url: '',
  logo_url: '',
  // Admin › Settings › Brand.
  founder_name: 'Nelson Laizer',
  founder_guide_slug: 'nelson-laizer'
};
const branding = { company_name: 'Emnel Adventures ', site_name: 'Emnel Adventures Africa', tagline: 'Private Tanzania Safaris, Crafted by Locals.' };

test('the company entity carries the real business details from the CMS', () => {
  const [org, site] = organizationGraph({ origin: 'https://www.emneladventures.com', settings, branding })['@graph'];
  assert.equal(org['@type'], 'TravelAgency');
  assert.equal(org['@id'], 'https://www.emneladventures.com/#organization');
  assert.equal(org.name, 'Emnel Adventures');
  assert.equal(org.legalName, 'Emnel Adventures');
  assert.equal(org.telephone, '+255 758 500 037');
  assert.equal(org.email, 'safari@emneladventures.com');
  assert.deepEqual(org.address, { '@type': 'PostalAddress', streetAddress: 'Njiro Complex, Njiro Road', addressLocality: 'Arusha', addressRegion: 'Arusha', addressCountry: 'TZ' });
  assert.equal(org.logo.url, 'https://www.emneladventures.com/emnel-icon.png');
  assert.equal(org.hasMap, 'https://maps.google.com/?cid=13288381676320957514');
  assert.equal(org.founder.name, 'Nelson Laizer');
  assert.equal(org.foundingDate, '2016');
  assert.deepEqual(org.openingHoursSpecification[0].dayOfWeek, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
  // Every profile, deduped, empty ones dropped, SafariBookings added.
  assert.equal(org.sameAs.length, 4);
  assert.ok(org.sameAs.includes('https://www.safaribookings.com/p6339'));
  // One name everywhere: the Branding record's "Emnel Adventures Africa" is not an alternate.
  assert.equal(site.name, 'Emnel Adventures');
  assert.ok(!('alternateName' in site));
  assert.equal(site.publisher['@id'], org['@id']);
});

test('nothing invented when a detail is missing', () => {
  const [org] = organizationGraph({ origin: 'https://x.test', settings: { company_name: 'Emnel Adventures' }, branding: {} })['@graph'];
  for (const key of ['telephone', 'email', 'address', 'hasMap', 'openingHoursSpecification', 'contactPoint']) assert.ok(!(key in org), key);
});

test('business hours are parsed only when certain', () => {
  assert.deepEqual(parseBusinessHours('Mon–Sat, 8am–6pm EAT'), {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    opens: '08:00',
    closes: '18:00'
  });
  assert.equal(parseBusinessHours('Mon-Fri 8:30am - 5:15pm').closes, '17:15');
  assert.equal(parseBusinessHours('By appointment'), null);
  assert.equal(parseBusinessHours('Sat–Mon, 8am–6pm'), null);
});

test('profile links lose tracking tags', () => {
  assert.equal(
    cleanProfileUrl('https://www.google.com/maps/search/?api=1&query=Emnel+Adventures&utm_source=chatgpt.com'),
    'https://www.google.com/maps/search/?api=1&query=Emnel+Adventures'
  );
  assert.equal(cleanProfileUrl('javascript:alert(1)'), '');
});

test('the company carries its licence, membership and expertise, and the ministry is one node', () => {
  const graph = organizationGraph({ origin: 'https://www.emneladventures.com', settings: { ...settings, default_meta_description: 'Plan private Tanzania safaris.' }, branding })['@graph'];
  const [org, site, mnrt] = graph;
  assert.equal(org.description, 'Plan private Tanzania safaris.');
  assert.equal(org.knowsAbout.length, 6);
  assert.equal(org.hasCredential.identifier.value, '019092');
  assert.deepEqual(org.hasCredential.recognizedBy, { '@id': 'https://www.emneladventures.com/#mnrt' });
  assert.equal(org.memberOf.name, 'Tanzania Local Tour Operators Association (TLTO)');
  assert.equal(mnrt['@id'], 'https://www.emneladventures.com/#mnrt');
  assert.equal(mnrt['@type'], 'GovernmentOrganization');
  assert.equal(mnrt.name, 'Ministry of Natural Resources and Tourism');
  assert.equal(mnrt.alternateName, 'MNRT');
  assert.equal(mnrt.address.addressCountry, 'TZ');
  assert.ok(!('url' in mnrt), 'the ministry address waits for confirmation');
  assert.equal(site.inLanguage, 'en-GB');
  assert.equal(graph.filter((n) => n['@type'] === 'TravelAgency').length, 1);
  assert.equal(graph.filter((n) => n['@type'] === 'WebSite').length, 1);
});

test('the founder is his guide profile by @id only once it is published', () => {
  const [draft] = organizationGraph({ origin: 'https://www.emneladventures.com', settings, branding })['@graph'];
  assert.deepEqual(draft.founder, { '@type': 'Person', name: 'Nelson Laizer' });
  assert.ok(!('description' in organizationGraph({ origin: 'https://x.test', settings: {}, branding: {} })['@graph'][0]));
  const [live] = organizationGraph({ origin: 'https://www.emneladventures.com', settings, branding, founder: { slug: 'nelson-laizer', name: 'Nelson Laizer' } })['@graph'];
  assert.equal(live.founder['@id'], 'https://www.emneladventures.com/our-guides/nelson-laizer#person');
  assert.equal(live.founder.url, 'https://www.emneladventures.com/our-guides/nelson-laizer');
  assert.equal(live.founder.name, 'Nelson Laizer');
});

test('the founder comes from Settings: no name there, no founder in the data', () => {
  const { founder_name, ...noFounder } = settings;
  const [org] = organizationGraph({ origin: 'https://www.emneladventures.com', settings: noFounder, branding })['@graph'];
  assert.ok(!('founder' in org));
  const [renamed] = organizationGraph({ origin: 'https://www.emneladventures.com', settings: { ...settings, founder_name: '  Jane  Doe ' }, branding })['@graph'];
  assert.deepEqual(renamed.founder, { '@type': 'Person', name: 'Jane Doe' });
  assert.equal(founderSlugOf(settings), 'nelson-laizer');
  assert.equal(founderSlugOf({ founder_guide_slug: ' Not A Slug ' }), '');
  assert.equal(founderSlugOf({ founder_guide_slug: '../admin' }), '');
  assert.equal(founderSlugOf({}), '');
});
