import test from 'node:test';
import assert from 'node:assert/strict';
import { REDIRECTS, redirectFor, canonicalHref, wwwRedirectFor } from '../src/lib/redirects.ts';

test('retired addresses land on their replacement, whatever the slash or case', () => {
  assert.equal(redirectFor('/experiences/family-safaris'), '/travel-styles/tanzania-family-safari');
  assert.equal(redirectFor('/experiences/family-safaris/'), '/travel-styles/tanzania-family-safari');
  assert.equal(redirectFor('/Experiences/Family-Safaris'), '/travel-styles/tanzania-family-safari');
  assert.equal(redirectFor('/tanzania-safaris'), '/destinations/tanzania');
  assert.equal(redirectFor('/destinations/tanzania-safari'), '/destinations/tanzania');
  assert.equal(redirectFor('/destinations/Arusha/'), '/destinations/arusha-national-park');
  assert.equal(redirectFor('/destinations/arusha-tanzania'), null, 'Arusha town keeps its address');
  assert.equal(redirectFor('/travel-styles/great-migration-safari'), null, 'live pages are not redirected');
  assert.equal(redirectFor('/'), null);
});

test('no redirect leads to another redirect', () => {
  for (const [from, to] of Object.entries(REDIRECTS)) assert.equal(redirectFor(to), null, `${from} → ${to} chains`);
});

test('site links skip past redirects', () => {
  assert.equal(canonicalHref('/tanzania-safaris'), '/destinations/tanzania');
  assert.equal(canonicalHref('/destinations/tanzania-safari'), '/destinations/tanzania');
  assert.equal(canonicalHref('/tours'), '/tours');
});

test('only page requests on the bare domain move to www', () => {
  const at = (href) => new URL(href);
  assert.equal(wwwRedirectFor(at('https://emneladventures.com/tours?x=1'), 'GET'), 'https://www.emneladventures.com/tours?x=1');
  assert.equal(wwwRedirectFor(at('https://emneladventures.com/'), 'HEAD'), 'https://www.emneladventures.com/');
  assert.equal(wwwRedirectFor(at('https://emneladventures.com/plan-my-trip'), 'POST'), null, 'a redirected POST would lose its body');
  assert.equal(wwwRedirectFor(at('https://emneladventures.com/api/public/settings'), 'GET'), null);
  assert.equal(wwwRedirectFor(at('https://www.emneladventures.com/tours'), 'GET'), null);
  assert.equal(wwwRedirectFor(at('http://localhost:5176/tours'), 'GET'), null);
});

test('a destination still under a forwarded slug is linked at, and found from, its new address', async () => {
  const { formerPathsOf } = await import('../src/lib/redirects.ts');
  const { destinationPath } = await import('../src/lib/destinationHubs.ts');
  // The Tanzania hub's record kept its old slug; every link must skip the hop.
  assert.equal(destinationPath({ slug: 'tanzania-safari', kind: 'hub', hub: 'tanzania' }), '/destinations/tanzania');
  assert.equal(destinationPath({ slug: 'arusha', kind: 'place', hub: 'tanzania' }), '/destinations/arusha-national-park');
  assert.equal(destinationPath({ slug: 'serengeti-national-park-tanzania', kind: 'place', hub: 'tanzania' }), '/destinations/serengeti-national-park-tanzania');
  // ...and the page at the new address can find the record under the old one.
  assert.deepEqual(formerPathsOf('/destinations/tanzania'), ['/tanzania-safaris', '/destinations/tanzania-safari']);
  assert.deepEqual(formerPathsOf('/destinations/arusha-national-park'), ['/destinations/arusha']);
  assert.deepEqual(formerPathsOf('/destinations/serengeti-national-park-tanzania'), []);
});

test('links in CMS rich text skip retired addresses, keeping query and hash', async () => {
  const { sanitizeRichText } = await import('../src/lib/richtext.ts');
  const html = sanitizeRichText('<p><a href="/destinations/arusha#when">Arusha NP</a> and <a href="https://www.emneladventures.com/destinations/tanzania-safari?x=1">Tanzania</a></p>');
  assert.match(html, /href="\/destinations\/arusha-national-park#when"/);
  assert.match(html, /href="\/destinations\/tanzania\?x=1"/);
});
