import { test } from 'node:test';
import assert from 'node:assert/strict';

const { visitorAddress, isApiCall } = await import('../src/lib/visitor-address.ts');

const SITE = 'https://www.emneladventures.com';
const BACKEND = 'http://emnel-api-server:5000';

test('the visitor is the address Caddy forwards, else the socket', () => {
  const socket = () => '172.18.0.5';
  assert.equal(visitorAddress(new Headers({ 'x-forwarded-for': '197.250.70.131' }), socket), '197.250.70.131');
  assert.equal(visitorAddress(new Headers({ 'x-forwarded-for': '10.0.0.9, 197.250.70.131' }), socket), '197.250.70.131', 'the last hop is the one Caddy wrote');
  assert.equal(visitorAddress(new Headers(), socket), '172.18.0.5');
  assert.equal(visitorAddress(new Headers({ 'x-forwarded-for': ' , ' }), socket), '172.18.0.5');
  assert.equal(visitorAddress(new Headers(), () => { throw new Error('no address'); }), '');
});

test('only calls to the API are tagged', () => {
  assert.ok(isApiCall(new URL(`${SITE}/api/tours?limit=3`), SITE, BACKEND));
  assert.ok(isApiCall(new URL(`${BACKEND}/api/branding`), SITE, BACKEND));
  assert.ok(!isApiCall(new URL(`${SITE}/apiary`), SITE, BACKEND));
  assert.ok(!isApiCall(new URL(`${SITE}/tours`), SITE, BACKEND));
  assert.ok(!isApiCall(new URL('https://www.googletagmanager.com/api/x'), SITE, BACKEND));
  assert.ok(!isApiCall(new URL('https://example.com/api/x'), SITE, ''));
});
