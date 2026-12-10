import { api } from '$lib/api/client';
import { readAllPages } from '$lib/faqEntities';

/**
 * Options for the admin pickers that link a record to tours, destinations,
 * travel styles or guides. Reads EVERY page (the API caps a page at 100, so a
 * single `limit: 200` request used to drop the rest without a word). Drafts
 * are included and marked, so an editor can link to a page that is still being
 * written; it shows on the site once both are published.
 */
export type EntityKind = 'tours' | 'destinations' | 'travel_styles' | 'guides';
export type EntityOption = { id: string; label: string; status?: string };

const cache = new Map<EntityKind, Promise<EntityOption[]>>();

const byLabel = (a: EntityOption, b: EntityOption) => a.label.localeCompare(b.label);

const read = async (kind: EntityKind): Promise<EntityOption[]> => {
  const params = (page: number) => ({ status: 'all', limit: 100, page });
  if (kind === 'tours') {
    const rows = await readAllPages<{ id: string; title?: string; status?: string }>((page) => api.tours.list(params(page)) as never);
    return rows.map((r) => ({ id: r.id, label: r.title ?? r.id, status: r.status })).sort(byLabel);
  }
  if (kind === 'destinations') {
    const rows = await readAllPages<{ id: string; name?: string; status?: string }>((page) => api.destinations.list(params(page)) as never);
    return rows.map((r) => ({ id: r.id, label: r.name ?? r.id, status: r.status })).sort(byLabel);
  }
  if (kind === 'travel_styles') {
    const rows = await readAllPages<{ id: string; name?: string; status?: string }>((page) => api.travelStyles.list(params(page)) as never);
    return rows.map((r) => ({ id: r.id, label: r.name ?? r.id, status: r.status })).sort(byLabel);
  }
  const res = await api.guides.list();
  return (res.data.items ?? [])
    .map((g) => ({ id: String(g.id), label: String(g.name ?? g.id), status: typeof g.status === 'string' ? g.status : undefined }))
    .sort(byLabel);
};

/** Loaded once per admin session and kind; `fresh` re-reads (after a create). */
export const loadEntityOptions = (kind: EntityKind, fresh = false): Promise<EntityOption[]> => {
  if (fresh || !cache.has(kind)) {
    const pending = read(kind).catch((error) => {
      cache.delete(kind);
      throw error;
    });
    cache.set(kind, pending);
  }
  return cache.get(kind)!;
};
