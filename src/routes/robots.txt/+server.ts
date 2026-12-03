import { SITE_URL } from '$lib/config/env';
import { safeSiteOrigin } from '$lib/seo-policy';
import { robotsTxt } from '$lib/robots';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, fetch }) => {
  let canonicalBase = '';
  let indexingEnabled = true;
  try {
    const response = await fetch('/api/public/settings');
    if (response.ok) {
      const body = (await response.json()) as { data?: Record<string, unknown> };
      canonicalBase = typeof body.data?.canonical_base_url === 'string' ? body.data.canonical_base_url : '';
      indexingEnabled = typeof body.data?.robots_indexing_enabled === 'boolean' ? body.data.robots_indexing_enabled : true;
    }
  } catch {
    // Fall through to the configured public origin and the safe default of indexing.
  }
  const origin = safeSiteOrigin(canonicalBase || SITE_URL, url.origin);
  return new Response(robotsTxt(origin, indexingEnabled), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    }
  });
};
