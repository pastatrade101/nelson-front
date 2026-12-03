import test from 'node:test';
import assert from 'node:assert/strict';
import { tagId, verificationCode, googleTagHead, googleTagBody } from '../src/lib/googleTag.ts';

test('tag ids are checked against their format; the first valid one wins', () => {
  assert.equal(tagId('ga4', ' g-h39l5rhrnc '), 'G-H39L5RHRNC');
  assert.equal(tagId('ga4', '', 'G-H39L5RHRNC'), 'G-H39L5RHRNC', 'falls back to the next candidate');
  assert.equal(tagId('ga4', 'UA-12345-1'), '');
  assert.equal(tagId('ads', 'AW-1234567890'), 'AW-1234567890');
  assert.equal(tagId('ads', 'AW-12345/abcDEF'), '', 'a conversion label is not a tag id');
  assert.equal(tagId('gtm', 'GTM-ABC1234'), 'GTM-ABC1234');
  assert.equal(tagId('gtm', "GTM-X');alert(1)//"), '', 'nothing but the id reaches the script');
});

test('the Search Console code is read from any form it is pasted in', () => {
  const code = 'abcDEF_123-xyz7890abcDEF_123-xyz7890abcDEF1';
  assert.equal(verificationCode(code), code);
  assert.equal(verificationCode(`<meta name="google-site-verification" content="${code}" />`), code);
  assert.equal(verificationCode(`google-site-verification=${code}`), code);
  assert.equal(verificationCode('"><script>'), '');
  assert.equal(verificationCode(''), '');
});

test('no ids, no tags', () => {
  assert.equal(googleTagHead({ ga4: '', ads: '', gtm: '' }), '');
  assert.equal(googleTagBody({ ga4: 'G-H39L5RHRNC', ads: '', gtm: '' }), '');
});

test('consent defaults to denied before any tag loads, and gtag.js loads once for GA4 and Ads', () => {
  const head = googleTagHead({ ga4: 'G-H39L5RHRNC', ads: 'AW-1234567890', gtm: '' });
  assert.ok(head.indexOf("gtag('consent','default'") < head.indexOf('googletagmanager.com'));
  assert.equal(head.match(/gtag\/js\?id=/g).length, 1);
  assert.ok(head.includes("gtag('config','G-H39L5RHRNC'"));
  assert.ok(head.includes("gtag('config','AW-1234567890')"));
  assert.ok(head.includes('if(!window.emnelGoogleTag)'), 'guarded against a second run');
  assert.ok(!head.includes('gtm.js'));
});

test('a GTM container adds its loader and the no-JavaScript fallback', () => {
  const ids = { ga4: '', ads: '', gtm: 'GTM-ABC1234' };
  assert.ok(googleTagHead(ids).includes('gtm.js?id=GTM-ABC1234'));
  assert.ok(googleTagHead(ids).includes('window.emnelGtm=true'));
  assert.ok(!googleTagHead(ids).includes('gtag/js'));
  assert.ok(googleTagBody(ids).includes('ns.html?id=GTM-ABC1234'));
});

// Runs the head snippet in a bare sandbox: a document that is still loading,
// event listeners we can fire, and a head that records what is appended.
const runHead = async (ids, search = '') => {
  const { default: vm } = await import('node:vm');
  const listeners = {};
  const appended = [];
  const idle = [];
  const sandbox = {
    document: { readyState: 'loading', head: { appendChild: (el) => appended.push(el.src) }, createElement: () => ({}) },
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    removeEventListener: (type, fn) => { listeners[type] = (listeners[type] || []).filter((f) => f !== fn); },
    requestIdleCallback: (fn) => idle.push(fn),
    localStorage: { getItem: () => null },
    location: { search }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(googleTagHead(ids).replace(/^<script>|<\/script>$/g, ''), sandbox);
  const fire = (type) => (listeners[type] || []).slice().forEach((fn) => fn());
  return { sandbox, appended, fire, idle };
};

test('tag scripts wait for the page to load, then load once', async () => {
  const { sandbox, appended, fire, idle } = await runHead({ ga4: 'G-H39L5RHRNC', ads: '', gtm: 'GTM-ABC1234' });
  assert.equal(appended.length, 0, 'nothing loads while the page is loading');
  assert.ok(sandbox.dataLayer.length >= 2, 'consent and config are queued at once');
  assert.equal(typeof sandbox.gtag, 'function', 'gtag stays a page global');
  assert.equal(sandbox.load, undefined, 'the loader does not leak globals');
  fire('load');
  assert.equal(appended.length, 0, 'still waiting for the browser to be idle');
  idle.forEach((fn) => fn());
  assert.deepEqual(appended, ['https://www.googletagmanager.com/gtag/js?id=G-H39L5RHRNC', 'https://www.googletagmanager.com/gtm.js?id=GTM-ABC1234']);
  fire('pointerdown');
  assert.equal(appended.length, 2, 'a later tap does not load them again');
});

test('a first tap loads the tags before the page finishes loading', async () => {
  const { appended, fire, idle } = await runHead({ ga4: 'G-H39L5RHRNC', ads: 'AW-1234567890', gtm: '' });
  fire('pointerdown');
  assert.deepEqual(appended, ['https://www.googletagmanager.com/gtag/js?id=G-H39L5RHRNC']);
  fire('load');
  idle.forEach((fn) => fn());
  assert.equal(appended.length, 1);
});

test('a landing from an ad loads the tags at once, before the address can change', async () => {
  const { appended } = await runHead({ ga4: 'G-H39L5RHRNC', ads: 'AW-1234567890', gtm: '' }, '?gclid=abc');
  assert.deepEqual(appended, ['https://www.googletagmanager.com/gtag/js?id=G-H39L5RHRNC']);
  const tagged = await runHead({ ga4: 'G-H39L5RHRNC', ads: '', gtm: '' }, '?ref=x&utm_source=newsletter');
  assert.equal(tagged.appended.length, 1);
  const plain = await runHead({ ga4: 'G-H39L5RHRNC', ads: '', gtm: '' }, '?page=2');
  assert.equal(plain.appended.length, 0, 'other query strings still wait');
});

test('Tag Manager start event is queued before anything the site pushes', async () => {
  const { sandbox } = await runHead({ ga4: '', ads: '', gtm: 'GTM-ABC1234' });
  const events = sandbox.dataLayer.map((entry) => entry.event).filter(Boolean);
  assert.equal(events[0], 'gtm.js');
});
