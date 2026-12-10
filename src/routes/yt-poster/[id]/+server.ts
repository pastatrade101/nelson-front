import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * A YouTube video's poster, served from this site so a page makes no request
 * to YouTube or Google before a visitor clicks play (contract trust rule 5).
 *
 * The server fetches i.ytimg.com's hqdefault.jpg once, keeps it in memory and
 * returns it with long cache headers. Only an 11-character video id is
 * accepted, so the route cannot be used to fetch anything else.
 */

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const MAX_BYTES = 1024 * 1024; // hqdefault is ~20–60 KB
const MAX_ENTRIES = 300;
const KEEP_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 8000;

type Entry = { body: ArrayBuffer; type: string; at: number };
const posters = new Map<string, Entry>();
const pending = new Map<string, Promise<Entry | null>>();

const fetchPoster = async (id: string): Promise<Entry | null> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // The global fetch: this is a plain server-to-server read (no cookies, no
    // visitor headers forwarded).
    const response = await globalThis.fetch(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`, {
      signal: controller.signal,
      headers: { accept: 'image/jpeg,image/*;q=0.8' }
    });
    if (!response.ok) return null;
    const type = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!type.startsWith('image/')) return null;
    const buffer = await response.arrayBuffer();
    if (!buffer.byteLength || buffer.byteLength > MAX_BYTES) return null;
    return { body: buffer, type, at: Date.now() };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const remember = (id: string, entry: Entry) => {
  posters.delete(id);
  posters.set(id, entry);
  // Oldest out first; the map keeps insertion order.
  while (posters.size > MAX_ENTRIES) {
    const oldest = posters.keys().next().value;
    if (oldest === undefined) break;
    posters.delete(oldest);
  }
};

export const GET: RequestHandler = async ({ params }) => {
  const id = params.id;
  if (!VIDEO_ID.test(id)) error(404, 'Not found');

  let entry = posters.get(id);
  if (!entry || Date.now() - entry.at > KEEP_MS) {
    let request = pending.get(id);
    if (!request) {
      request = fetchPoster(id).finally(() => pending.delete(id));
      pending.set(id, request);
    }
    const fresh = await request;
    if (fresh) {
      remember(id, fresh);
      entry = fresh;
    }
  }

  if (!entry) {
    return new Response('Not found', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300' }
    });
  }

  return new Response(entry.body, {
    headers: {
      'content-type': entry.type,
      'content-length': String(entry.body.byteLength),
      // A video's thumbnail rarely changes; a week in browsers and shared caches.
      'cache-control': 'public, max-age=604800, stale-while-revalidate=86400',
      'x-robots-tag': 'noindex'
    }
  });
};
