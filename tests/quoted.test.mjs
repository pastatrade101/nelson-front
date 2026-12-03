import test from 'node:test';
import assert from 'node:assert/strict';
import { quotedIn } from '../src/lib/i18n/ui.ts';

test('quotations use each language\'s marks, never doubled', () => {
  assert.equal(quotedIn('en', 'A wonderful safari.'), '“A wonderful safari.”');
  assert.equal(quotedIn('sw', 'Safari nzuri.'), '“Safari nzuri.”');
  assert.equal(quotedIn('de', 'Eine wunderbare Safari.'), '„Eine wunderbare Safari.“');
  assert.equal(quotedIn('fr', 'Un safari merveilleux.'), '« Un safari merveilleux. »');
  assert.equal(quotedIn('es', 'Un safari maravilloso.'), '«Un safari maravilloso.»');
  assert.equal(quotedIn('it', 'Un safari meraviglioso.'), '«Un safari meraviglioso.»');
  assert.equal(quotedIn('de', '"Already quoted."'), '„Already quoted.“');
  assert.equal(quotedIn('en', 'He said "wow" twice'), '“He said "wow" twice”');
  assert.equal(quotedIn('en', ''), '');
  assert.equal(quotedIn('xx', 'Unknown language'), '“Unknown language”');
});
