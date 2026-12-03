import type { PageLoad } from './$types';
import { localeFromPath, localizedFetch } from '$lib/i18n/locale';
import { loadPlanner } from '$lib/plannerEntry';
export const load: PageLoad = ({ fetch, url }) => loadPlanner(localizedFetch(fetch, localeFromPath(url.pathname)), url);
