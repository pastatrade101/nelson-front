/**
 * YouTube link parsing shared by the CMS and the public pages, so a link the
 * admin accepts is always one the site can show without loading YouTube
 * before a click.
 */

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * The 11-character id of a pasted YouTube link, or null when the link is not
 * one we can read. Accepts watch, youtu.be, embed, shorts and live links, on
 * www., m. and youtube-nocookie.com.
 */
export const youTubeId = (raw: string | null | undefined): string | null => {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase().replace(/^(?:www\.|m\.|music\.)/, '');
  let candidate: string | null = null;
  if (host === 'youtu.be') {
    candidate = url.pathname.split('/')[1] ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') candidate = url.searchParams.get('v');
    else candidate = /^\/(?:embed|shorts|live|v)\/([^/?#]+)/.exec(url.pathname)?.[1] ?? null;
  }
  return candidate && YOUTUBE_ID.test(candidate) ? candidate : null;
};
