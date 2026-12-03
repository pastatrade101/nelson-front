import { get } from 'svelte/store';
import { redirectFor } from './redirects';
import { localizeUrl } from './i18n/locale';
import { locale } from './i18n/ui';

// Shared helpers for admin-authored rich text (the TipTap HTML produced by
// RichTextEditor). Content managers write it in the admin; the same HTML is
// rendered on the public site — so links added for SEO carry straight through.

// Detect block-level markup: new content is rich HTML, legacy content is plain
// text. Lets each be rendered the correct way (and stay backward-compatible).
export const isHtml = (content?: string | null): boolean =>
  !!content && /<(p|h[1-6]|ul|ol|li|blockquote|pre|table|img|figure|hr|strong|em|a|br|div)\b/i.test(content);

// Normalise editor output for storage: empty rich text (e.g. TipTap's bare
// "<p></p>") collapses to null so an emptied body falls back to its design
// default instead of rendering an empty block.
export const richTextToStore = (html?: string | null): string | null => {
  const raw = (html ?? '').trim();
  if (!raw) return null;
  const text = raw.replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').trim();
  const hasMedia = /<(img|hr|table|iframe)\b/i.test(raw);
  return text || hasMedia ? raw : null;
};

// Upgrade a legacy plain-text value to simple paragraph HTML so its paragraph
// breaks survive the first time it is opened in the rich-text editor (TipTap
// would otherwise collapse the newlines into a single paragraph).
export const plainTextToHtml = (content?: string | null): string => {
  const text = (content ?? '').replace(/\\n/g, '\n').trim();
  if (!text || isHtml(text)) return content ?? '';
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
};

/**
 * Carry the links of `before` into `after` (plain paragraphs from an AI rewrite):
 * each link is put back on its exact words, at their first unlinked mention,
 * with its address and page reference unchanged. Links whose words did not
 * survive the rewrite are reported, not guessed at.
 */
export const carryLinks = (before: string, after: string): { html: string; kept: number; lost: string[] } => {
  const anchors = [...String(before ?? '').matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => ({
    attrs: m[1],
    text: m[2].replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim()
  }));
  let html = String(after ?? '');
  let kept = 0;
  const lost: string[] = [];
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const isWordChar = (ch: string) => /[\p{L}\p{N}]/u.test(ch);
  for (const anchor of anchors) {
    if (anchor.text.length < 2) continue;
    const needle = esc(anchor.text);
    let from = 0;
    let placed = false;
    while (!placed) {
      const at = html.indexOf(needle, from);
      if (at === -1) break;
      const end = at + needle.length;
      const head = html.slice(0, at);
      const insideTag = head.lastIndexOf('<') > head.lastIndexOf('>');
      const insideLink = head.toLowerCase().lastIndexOf('<a ') > head.toLowerCase().lastIndexOf('</a>');
      const bounded = !isWordChar(html.charAt(at - 1)) && !isWordChar(html.charAt(end));
      if (!insideTag && !insideLink && bounded) {
        html = `${head}<a${anchor.attrs}>${needle}</a>${html.slice(end)}`;
        kept += 1;
        placed = true;
      } else {
        from = at + 1;
      }
    }
    if (!placed) lost.push(anchor.text);
  }
  return { html, kept, lost };
};

// ---------------------------------------------------------------------------
// Public rich-text RENDER helpers (used by RichText.svelte). A self-contained,
// dependency-free sanitizer that re-serialises from an allowlist rather than
// stripping bad parts out — anything the tokeniser doesn't recognise becomes
// inert escaped text. This is a second, independent gate over what reaches the
// DOM (long-form CMS body copy: tour overview, day notes, FAQ answers).
// ---------------------------------------------------------------------------

const ALLOWED_TAGS = new Set(['p', 'br', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote']);
const VOID_TAGS = new Set(['br']);
const BLOCK_TAGS = new Set(['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'blockquote']);
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'textarea', 'title']);
const ALLOWED_ATTRS: Record<string, Set<string>> = { a: new Set(['href', 'title', 'target', 'rel']) };
// rel values an editor may set on a link to another site. Internal links never
// carry rel: they stay followed.
const KEPT_REL = new Set(['nofollow', 'sponsored', 'ugc']);
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', colon: ':', tab: '\t', newline: '\n', sol: '/' };

const decodeEntities = (value: string): string =>
  value.replace(/&(#x?[0-9a-f]+|[a-z]+);?/gi, (match, body: string) => {
    if (body.charAt(0) === '#') {
      const code = body.charAt(1).toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    const named = ENTITIES[body.toLowerCase()];
    return named === undefined ? match : named;
  });

const escapeText = (value: string): string =>
  value.replace(/&(?!#?[a-z0-9]+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (value: string): string => escapeText(value).replace(/"/g, '&quot;');
const escapeHref = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const fullyDecode = (raw: string): string | null => {
  let current = raw;
  for (let pass = 0; pass < 6; pass += 1) {
    const next = decodeEntities(current);
    if (next === current) return current;
    current = next;
  }
  return null;
};

const safeHref = (raw: string): string | null => {
  const unwrapped = fullyDecode(raw);
  if (unwrapped === null) return null;
  const stripped = unwrapped.replace(/[\u0000-\u0020\u007f-\u00a0\u2028\u2029\ufeff]/g, '').trim();
  // Browsers read a backslash at the start of a URL as a slash, so `/\evil.com`
  // and `\\evil.com` are really `//evil.com` — another site. Normalise them to
  // what the browser will follow, so the check below calls them external.
  const decoded = stripped.replace(/^((?:https?:)?)([\\/]+)/i, (_m, scheme: string, slashes: string) => scheme + slashes.replace(/\\/g, '/'));
  if (!decoded) return null;
  if (/^(?:https?|mailto|tel):/i.test(decoded)) return decoded;
  if (/^[/#?]/.test(decoded)) return decoded;
  if (/^[a-z][a-z0-9+.-]*:/i.test(decoded)) return null;
  return decoded;
};

// Query parameters that only carry campaign or click tracking. Links in body
// copy are often pasted from tagged addresses — a chatbot answer appends
// utm_source=chatgpt.com — and on our own pages those tags would misattribute
// every click to that source.
const TRACKING_PARAMS = new Set(['gclid', 'fbclid', 'msclkid', 'mc_cid', 'mc_eid', 'igshid', 'ref_src', '_ga']);
const isTrackingParam = (key: string): boolean => {
  let name = key;
  try {
    name = decodeURIComponent(key.replace(/\+/g, ' '));
  } catch {
    // A malformed escape: judge the key as written.
  }
  name = name.trim().toLowerCase();
  return name.startsWith('utm_') || TRACKING_PARAMS.has(name);
};

// Our own domain, www or not. Links to it become site-relative so they stay on
// whichever host is serving the page (staging, a preview) and open in-app.
const OWN_ORIGIN = /^(?:https?:)?\/\/(?:www\.)?emneladventures\.com(?::(?:80|443))?(?=[/?#]|$)/i;

/** A site-relative link to an address that moved points straight at its new one. */
const pastRedirect = (href: string): string => {
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const moved = redirectFor(path);
  return moved ? moved + (cut === -1 ? '' : href.slice(cut)) : href;
};

/**
 * Make own-domain links site-relative, skip retired addresses and drop tracking
 * parameters, then point site links at the page's language (/sw/...), so the
 * HTML search engines read links to the same language. Runs on an already-safe href.
 */
const tidyHref = (href: string): string => localizeUrl(pastRedirect(tidyOwnHref(href)), get(locale));

const tidyOwnHref = (href: string): string => {
  if (/^(?:mailto|tel):/i.test(href)) return href;
  let value = href;
  const own = OWN_ORIGIN.exec(value);
  // Leading slashes (and backslashes, which browsers read as slashes) collapse
  // to one: `/\evil.com` or `//evil.com` would otherwise point off-site.
  if (own) value = `/${value.slice(own[0].length).replace(/^[/\\]+/, '')}`;

  const hashAt = value.indexOf('#');
  const hash = hashAt === -1 ? '' : value.slice(hashAt);
  const beforeHash = hashAt === -1 ? value : value.slice(0, hashAt);
  const queryAt = beforeHash.indexOf('?');
  if (queryAt === -1) return value;
  const kept = beforeHash
    .slice(queryAt + 1)
    .split('&')
    .filter((pair) => pair && !isTrackingParam(pair.split('=')[0]));
  const tidy = `${beforeHash.slice(0, queryAt)}${kept.length ? `?${kept.join('&')}` : ''}${hash}`;
  return tidy || value;
};

type Attr = { name: string; value: string };
const parseAttrs = (source: string): Attr[] => {
  const attrs: Attr[] = [];
  const pattern = /([a-z_:][-a-z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`=<>]+)))?/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    attrs.push({ name: match[1].toLowerCase(), value: match[2] ?? match[3] ?? match[4] ?? '' });
  }
  return attrs;
};

const renderOpenTag = (name: string, attrSource: string): string => {
  const allowed = ALLOWED_ATTRS[name];
  if (!allowed) return `<${name}>`;
  const parts: string[] = [];
  const rel = new Set<string>();
  let external = false;
  for (const attr of parseAttrs(attrSource)) {
    if (!allowed.has(attr.name)) continue;
    if (attr.name === 'href') {
      const safe = safeHref(attr.value);
      if (!safe) return '';
      const href = tidyHref(safe);
      external = /^(?:https?:)?\/\//i.test(href);
      parts.push(`href="${escapeHref(href)}"`);
      continue;
    }
    if (attr.name === 'target') {
      if (attr.value.trim().toLowerCase() === '_blank') parts.push('target="_blank"');
      continue;
    }
    if (attr.name === 'rel') {
      for (const token of attr.value.toLowerCase().split(/\s+/)) if (KEPT_REL.has(token)) rel.add(token);
      continue;
    }
    parts.push(`${attr.name}="${escapeAttr(attr.value)}"`);
  }
  if (!parts.some((part) => part.startsWith('href='))) return '';
  // Another site: safe-opening rel plus whatever the editor chose (nofollow).
  // A site link keeps no rel at all, so it passes link equity.
  if (external || parts.includes('target="_blank"')) {
    parts.push(`rel="${['noopener', 'noreferrer', ...(external ? [...rel] : [])].join(' ')}"`);
  }
  return `<${name} ${parts.join(' ')}>`;
};

/** Sanitise rich-text HTML down to the allowlist. Plain text passes through escaped. */
export const sanitizeRichText = (input: unknown): string => {
  const html = String(input ?? '');
  if (!html) return '';
  const out: string[] = [];
  const stack: string[] = [];
  let index = 0;

  const closeTo = (name: string) => {
    const at = stack.lastIndexOf(name);
    if (at === -1) return;
    for (let depth = stack.length - 1; depth >= at; depth -= 1) out.push(`</${stack[depth]}>`);
    stack.length = at;
  };

  const closeImplied = (name: string) => {
    if (name === 'li') {
      const at = stack.lastIndexOf('li');
      if (at !== -1 && !stack.slice(at + 1).some((tag) => tag === 'ul' || tag === 'ol')) closeTo('li');
      return;
    }
    if (!BLOCK_TAGS.has(name)) return;
    for (let depth = stack.length - 1; depth >= 0; depth -= 1) {
      const open = stack[depth];
      if (open === 'li' || open === 'ul' || open === 'ol' || open === 'blockquote') return;
      if (open === 'p' || open === 'h2' || open === 'h3' || open === 'h4') {
        closeTo(open);
        return;
      }
    }
  };

  while (index < html.length) {
    const lt = html.indexOf('<', index);
    if (lt === -1) {
      out.push(escapeText(html.slice(index)));
      break;
    }
    if (lt > index) out.push(escapeText(html.slice(index, lt)));
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      index = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html.charAt(lt + 1) === '!' || html.charAt(lt + 1) === '?') {
      const end = html.indexOf('>', lt);
      index = end === -1 ? html.length : end + 1;
      continue;
    }
    const nameMatch = /^<\/?([a-z][a-z0-9]*)/i.exec(html.slice(lt, lt + 24));
    if (!nameMatch) {
      out.push('&lt;');
      index = lt + 1;
      continue;
    }
    let cursor = lt + 1;
    let quote = '';
    while (cursor < html.length) {
      const char = html.charAt(cursor);
      if (quote) {
        if (char === quote) quote = '';
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '>') {
        break;
      }
      cursor += 1;
    }
    if (cursor >= html.length) break;
    const rawTag = html.slice(lt, cursor + 1);
    const name = nameMatch[1].toLowerCase();
    const isClosing = html.charAt(lt + 1) === '/';
    index = cursor + 1;
    if (DROP_WITH_CONTENT.has(name)) {
      if (isClosing) continue;
      const closer = new RegExp(`</\\s*${name}[^>]*>`, 'i');
      const rest = html.slice(index);
      const found = closer.exec(rest);
      index = found ? index + found.index + found[0].length : html.length;
      continue;
    }
    if (!ALLOWED_TAGS.has(name)) continue;
    if (isClosing) {
      if (!VOID_TAGS.has(name)) closeTo(name);
      continue;
    }
    if (VOID_TAGS.has(name)) {
      out.push(`<${name}>`);
      continue;
    }
    closeImplied(name);
    if (name === 'a' && stack.includes('a')) continue;
    const attrSource = rawTag.slice(nameMatch[0].length, -1).replace(/\/$/, '');
    const open = renderOpenTag(name, attrSource);
    if (!open) continue;
    out.push(open);
    stack.push(name);
  }
  while (stack.length) out.push(`</${stack.pop()}>`);
  return out
    .join('')
    .replace(/<p>(?:\s|&nbsp;|<br>)*<\/p>/g, '')
    .trim();
};

// ── Stray Markdown ───────────────────────────────────────────────────────────
// Imported or pasted copy sometimes carries Markdown ("## Day 1", "**Note**")
// into a field the site renders as plain text or rich text, where the marks
// showed literally. It is converted on display, so no field can show them.

const MD_HEADING = /^(#{1,6})\s+(.+)$/;
const headingTag = (hashes: string) => (hashes.length <= 2 ? 'h2' : hashes.length === 3 ? 'h3' : 'h4');
const mdInline = (escaped: string): string =>
  escaped
    .replace(/\[([^\]\n]+)\]\(((?:https?:\/\/|\/)[^\s)]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*(?=\S)([^*\n]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(?=\S)([^_\n]+?)__/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*(?=\S)([^*\n]+?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');

/** Does plain text carry Markdown worth converting? */
export const hasMarkdown = (text: string): boolean =>
  /(^|\n)[ \t]{0,3}(#{1,6}[ \t]|[-*+][ \t]|\d+[.)][ \t])|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\((?:https?:\/\/|\/)/.test(text);

/** Plain text with Markdown → simple HTML (headings, lists, bold, italics, links). Sanitise the result. */
export const markdownToHtml = (text: string): string =>
  String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.split('\n').map((line) => line.trim()).filter(Boolean))
    .filter((lines) => lines.length)
    .map((lines) => {
      if (lines.every((l) => /^[-*+]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${mdInline(escapeText(l.replace(/^[-*+]\s+/, '')))}</li>`).join('')}</ul>`;
      if (lines.every((l) => /^\d+[.)]\s+/.test(l))) return `<ol>${lines.map((l) => `<li>${mdInline(escapeText(l.replace(/^\d+[.)]\s+/, '')))}</li>`).join('')}</ol>`;
      const heading = lines[0].match(MD_HEADING);
      const head = heading ? `<${headingTag(heading[1])}>${mdInline(escapeText(heading[2].replace(/\s+#+$/, '')))}</${headingTag(heading[1])}>` : '';
      const rest = heading ? lines.slice(1) : lines;
      return head + (rest.length ? `<p>${rest.map((l) => mdInline(escapeText(l))).join('<br>')}</p>` : '');
    })
    .join('');

/**
 * One line of copy from a plain field (a tier card note, a panel bullet) with
 * its links live: Markdown `[text](/accommodation/…)` or a pasted
 * `<a href="…">`, plus **bold** and *italics*. Safe inline HTML for
 * `{@html}` inside a <p>/<li>/<span>: block tags are dropped, links sanitised.
 */
export const inlineRichText = (text: string): string => {
  const raw = String(text ?? '');
  const html = looksLikeHtml(raw) ? repairMarkdown(raw) : mdInline(escapeText(raw));
  return sanitizeRichText(html)
    .replace(/<\/?(?:p|h[1-6]|ul|ol|li|blockquote)\b[^>]*>/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
};

/** Markdown pasted into the rich-text editor: `<p>## Title</p>` and `**bold**`. */
export const repairMarkdown = (html: string): string =>
  String(html ?? '')
    .replace(/<p>\s*(#{1,6})\s+([\s\S]*?)<\/p>/g, (_, hashes: string, body: string) => `<${headingTag(hashes)}>${body}</${headingTag(hashes)}>`)
    .replace(/\*\*(?=\S)([^*<>\n]+?)\*\*/g, '<strong>$1</strong>');

/** Markdown marks removed, for teasers and meta text. */
const stripMarkdown = (text: string): string =>
  text
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '$1');

/** Does this value carry markup we would render, rather than being plain text? */
export const looksLikeHtml = (value: unknown): boolean =>
  /<(?:p|br|strong|em|u|s|a|ul|ol|li|h[234]|blockquote)\b[^>]*>/i.test(String(value ?? ''));

/** Flatten rich text to plain text, preserving block boundaries as newlines. */
export const toPlainText = (value: unknown): string => {
  const raw = String(value ?? '');
  if (!raw) return '';
  if (!looksLikeHtml(raw)) return stripMarkdown(raw);
  return stripMarkdown(decodeEntities(
    raw
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|h[1-6]|li|blockquote|ul|ol)>/gi, '\n\n')
      .replace(/<[^>]*>/g, '')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim());
};

/** Single-line plain text for meta tags / teasers. Truncates on a word boundary. */
export const toMetaText = (value: unknown, max = 300): string => {
  const text = toPlainText(value).replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.–—-]+$/, '')}…`;
};

/** Is there anything a reader would actually see (vs an empty `<p></p>`)? */
export const hasRichContent = (value: unknown): boolean => toPlainText(value).trim().length > 0;

/**
 * An article body as the page shows it. The page title is the page's one h1,
 * so a Heading 1 written in the body is shown as a Heading 2, and headings or
 * paragraphs the editor left empty (a bare `<h1></h1>`) are left out, and
 * in-site links point to the page's language (/sw/blog/… on a Swahili page).
 * Every other part of the body is passed through as is.
 */
export const articleBodyHtml = (html: string | null | undefined): string => {
  const lang = get(locale);
  return String(html ?? '')
    .replace(/<(h[1-6]|p)\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/\1>/gi, '')
    .replace(/<(\/?)h1\b/gi, '<$1h2')
    .replace(/(<a\b[^>]*?\shref=")(\/[^"]*)"/gi, (_match, start: string, href: string) => `${start}${localizeUrl(href, lang)}"`);
};
