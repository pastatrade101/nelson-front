import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeRichText } from '../src/lib/richtext.ts';

test('backslash tricks are treated as the other site they lead to', () => {
  assert.equal(sanitizeRichText('<a href="/\\evil.com/x">a</a>'), '<a href="//evil.com/x" rel="noopener noreferrer">a</a>');
  assert.equal(sanitizeRichText('<a href="\\\\evil.com">b</a>'), '<a href="//evil.com" rel="noopener noreferrer">b</a>');
  assert.equal(sanitizeRichText('<a href="/&#92;evil.com">c</a>'), '<a href="//evil.com" rel="noopener noreferrer">c</a>');
});

test('site links stay clean and followed; references and rel never reach the page', () => {
  assert.equal(sanitizeRichText('<a href="/destinations/tarangire" data-link-type="destinations" data-link-id="x">T</a>'), '<a href="/destinations/tarangire">T</a>');
  assert.equal(sanitizeRichText('<a href="/tours/x" rel="nofollow">f</a>'), '<a href="/tours/x">f</a>');
  assert.equal(sanitizeRichText('<a href="https://www.emneladventures.com/tours/x?utm_source=chatgpt.com">i</a>'), '<a href="/tours/x">i</a>');
});

test('links to other sites keep the editor\'s nofollow and open safely', () => {
  assert.equal(
    sanitizeRichText('<a href="https://other.site" target="_blank" rel="noopener noreferrer nofollow">e</a>'),
    '<a href="https://other.site" target="_blank" rel="noopener noreferrer nofollow">e</a>'
  );
});

test('script URLs and handlers never survive', () => {
  assert.equal(sanitizeRichText('<p><a href="javascript:alert(1)">h</a></p>'), '<p>h</p>');
  assert.equal(sanitizeRichText('<a href="/x" onclick="alert(1)">x</a><script>alert(1)</script>'), '<a href="/x">x</a>');
});

test('an article body keeps one h1 on the page: empty headings go, a body Heading 1 becomes a Heading 2', async () => {
  const { articleBodyHtml } = await import('../src/lib/richtext.ts');
  assert.equal(articleBodyHtml('<h1></h1><p></p><p>There are few wildlife spectacles</p>'), '<p>There are few wildlife spectacles</p>');
  assert.equal(articleBodyHtml('<h1 class="x">The river</h1><p>Text</p>'), '<h2 class="x">The river</h2><p>Text</p>');
  assert.equal(articleBodyHtml('<h2> &nbsp; <br></h2><h3>Keep</h3>'), '<h3>Keep</h3>');
  const untouched = '<p><img src="https://cdn/x.jpg" alt="Herd"></p><table><tr><td>1</td></tr></table>';
  assert.equal(articleBodyHtml(untouched), untouched, 'images and tables pass through');
  assert.equal(articleBodyHtml(null), '');
});
