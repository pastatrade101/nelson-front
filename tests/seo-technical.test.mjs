import test from 'node:test';
import assert from 'node:assert/strict';
import { clampDescription, fitTitle } from '../src/lib/seo-text.ts';
import { safetyHeaders, withSafetyHeaders } from '../src/lib/response-headers.ts';
import { CLOSED_PATHS, robotsTxt } from '../src/lib/robots.ts';
import { recordImages } from '../src/lib/sitemap-images.ts';

const BRAND = 'Emnel Adventures';

test('a title within 60 characters is left as it is', () => {
  assert.equal(fitTitle('Tarangire Sopa Lodge | Emnel Adventures', BRAND), 'Tarangire Sopa Lodge | Emnel Adventures');
});

test('a long title drops only the brand suffix', () => {
  const title = 'Ngorongoro Oldeani Mountain Lodge, Karatu | Emnel Adventures';
  const long = `${title} Extra`;
  assert.equal(fitTitle('The Manor at Ngorongoro: Luxury Lodge Stay | Emnel Adventures', BRAND), 'The Manor at Ngorongoro: Luxury Lodge Stay');
  assert.equal(fitTitle(long, BRAND), long, 'no brand at the end: unchanged');
  assert.equal(fitTitle('About Emnel Adventures — Private Tanzania Safaris from Arusha and beyond', BRAND), 'About Emnel Adventures — Private Tanzania Safaris from Arusha and beyond');
  assert.equal(fitTitle('A very long safari page name that goes past the limit — Emnel Adventures', BRAND), 'A very long safari page name that goes past the limit');
});

test('a long description ends at a sentence when that keeps most of it', () => {
  const text = 'Hand-picked lodges in the Serengeti and Ngorongoro, chosen for their guiding and their position near the herds. Each one is visited by our team before we book it for you, every season.';
  const out = clampDescription(text);
  assert.ok(out.length <= 160);
  assert.equal(out, 'Hand-picked lodges in the Serengeti and Ngorongoro, chosen for their guiding and their position near the herds.');
});

test('otherwise it is cut at a whole word with an ellipsis', () => {
  const text = 'A '.repeat(5) + 'safari lodge on the rim of the crater with views over the caldera floor and its rhinos, lions and flamingos, run by a local family who have hosted travellers for years';
  const out = clampDescription(text);
  assert.ok(out.length <= 160, String(out.length));
  assert.ok(out.endsWith('…'));
  assert.ok(text.startsWith(out.slice(0, -1)), 'only the end is cut');
});

test('an abbreviation is not a sentence end', () => {
  const text = 'Climb Mt. Kilimanjaro with guides who have reached the summit hundreds of times, on routes chosen for the acclimatisation they give and the views on the way up the mountain.';
  assert.ok(!clampDescription(text).endsWith('Mt.'));
});

test('short descriptions only lose extra spaces', () => {
  assert.equal(clampDescription('  Private   safaris\nfrom Arusha. '), 'Private safaris from Arusha.');
});

test('every response gets nosniff and a referrer policy; CMS and private links are never indexed', () => {
  assert.deepEqual(safetyHeaders('/tours/x').set, {});
  assert.equal(safetyHeaders('/admin/tours').set['x-robots-tag'], 'noindex, nofollow');
  assert.equal(safetyHeaders('/quote/abc').set['referrer-policy'], 'no-referrer');
  assert.equal(safetyHeaders('/trip/abc').set['cache-control'], 'no-store');
  assert.equal(safetyHeaders('/api/tours').set['x-robots-tag'], 'noindex');
  assert.deepEqual(safetyHeaders('/administrator').set, {}, 'only the /admin path itself');
});

test('immutable headers are copied, not dropped', async () => {
  const frozen = await fetch('data:text/plain,hello');
  const out = withSafetyHeaders(frozen, '/api/x');
  assert.equal(out.headers.get('x-robots-tag'), 'noindex');
  assert.equal(out.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await out.text(), 'hello');
  const own = new Response('x', { headers: { 'referrer-policy': 'origin' } });
  assert.equal(withSafetyHeaders(own, '/').headers.get('referrer-policy'), 'origin', 'a page’s own policy is kept');
});

test('robots.txt repeats the closed paths in every group and ends with the sitemap', () => {
  const txt = robotsTxt('https://www.emneladventures.com', true);
  const groups = txt.split('\n\n').filter((g) => g.includes('User-agent:'));
  assert.equal(groups.length, 5);
  for (const g of groups) for (const p of CLOSED_PATHS) assert.ok(g.includes(`Disallow: ${p}\n`) || g.endsWith(`Disallow: ${p}`), `${p} in ${g.split('\n')[0]}`);
  assert.match(txt, /Sitemap: https:\/\/www\.emneladventures\.com\/sitemap\.xml\n$/);
  assert.match(txt, /User-agent: ClaudeBot/);
  assert.equal(robotsTxt('https://x', false), 'User-agent: *\nDisallow: /\n');
});

test('sitemap images: the hero the page opens with, or both sides of a comparison', () => {
  assert.deepEqual(recordImages({ banner_image_url: 'https://a/banner.jpg', main_image_url: 'https://a/main.jpg' }), ['https://a/banner.jpg']);
  assert.deepEqual(recordImages({ main_image_url: ' https://a/main.jpg ' }), ['https://a/main.jpg']);
  assert.deepEqual(recordImages({ a_image_url: 'https://u/a.jpg', b_image_url: null, image_url: 'https://u/x.jpg' }), ['https://u/a.jpg']);
  assert.deepEqual(recordImages({ image_url: '/relative.jpg' }), []);
  // A guide profile is listed with the portrait it opens with, not an unused hero field.
  assert.deepEqual(recordImages({ portrait_url: 'https://a/portrait.jpg', hero_image_url: 'https://a/hero.jpg' }), ['https://a/portrait.jpg']);
  assert.deepEqual(recordImages({ image_url: 'https://s/storage/x.jpg' }, (u) => u.replace('https://s/storage', 'https://cdn')), ['https://cdn/x.jpg']);
});

const { blogPostingLd, collectionLd, companyPageLd, COMPANY_NAME } = await import('../src/lib/seo.ts');
const SITE = 'https://www.emneladventures.com';

test('an article names the byline it prints: the person and the job title', async () => {
  const ld = blogPostingLd(SITE, {
    title: 'What is a game drive?', slug: 'what-is-a-game-drive', excerpt: '<p>Out at dawn, back for breakfast.</p>',
    featured_image_url: 'https://cdn/x.jpg', author_name: 'Nelson Laizer, Founder & Travel Designer',
    published_at: '2026-11-20T08:00:00+00:00', updated_at: '2026-12-01T10:00:00Z'
  });
  assert.equal(ld.headline, 'What is a game drive?');
  assert.equal(ld.description, 'Out at dawn, back for breakfast.');
  assert.deepEqual(ld.author, { '@type': 'Person', name: 'Nelson Laizer', jobTitle: 'Founder & Travel Designer', worksFor: { '@id': `${SITE}/#organization` } });
  assert.equal(ld.datePublished, '2026-11-20T08:00:00.000Z');
  assert.equal(ld.url, `${SITE}/blog/what-is-a-game-drive`);
  const team = blogPostingLd(SITE, { title: 'T', slug: 't', author_name: null, featured_image_url: '/local.jpg' });
  assert.deepEqual(team.author, { '@id': `${SITE}/#organization` }, 'the team byline is the company');
  assert.equal(team.image, undefined);
  assert.equal(team.datePublished, undefined);
  const { COMPANY_FACTS } = await import('../src/lib/organizationLd.ts');
  assert.equal(COMPANY_NAME, COMPANY_FACTS.legalName, 'the byline check uses the organisation node name');
  for (const byline of ['Emnel Adventures', 'emnel adventures, Arusha', 'The Emnel Team']) {
    const ld = blogPostingLd(SITE, { title: 'T', slug: 't', author_name: byline });
    assert.deepEqual(ld.author, { '@id': `${SITE}/#organization` }, `${byline} is the company`);
  }
});

test('a listing names the items it shows, in order, as absolute URLs', () => {
  const ld = collectionLd(SITE + '/', '/blog', 'Travel Notes', [{ name: 'A', path: '/blog/a' }, { name: 'B', path: '/blog/b' }]);
  assert.equal(ld.url, `${SITE}/blog`);
  assert.equal(ld.mainEntity.numberOfItems, 2);
  assert.deepEqual(ld.mainEntity.itemListElement[1], { '@type': 'ListItem', position: 2, name: 'B', url: `${SITE}/blog/b` });
  assert.deepEqual(companyPageLd(SITE, '/about', 'AboutPage').mainEntity, { '@id': `${SITE}/#organization` });
});

test('a byline whose guide profile is published names that Person by @id', () => {
  const people = { 'Nelson Laizer': `${SITE}/our-guides/nelson-laizer#person` };
  const ld = blogPostingLd(SITE, { title: 'T', slug: 't', author_name: 'Nelson Laizer, Founder & Travel Designer' }, people);
  assert.deepEqual(ld.author, { '@id': `${SITE}/our-guides/nelson-laizer#person` });
  const other = blogPostingLd(SITE, { title: 'T', slug: 't', author_name: 'Someone Else' }, people);
  assert.equal(other.author.name, 'Someone Else');
  const team = blogPostingLd(SITE, { title: 'T', slug: 't', author_name: 'The Emnel Team' }, people);
  assert.deepEqual(team.author, { '@id': `${SITE}/#organization` });
});
