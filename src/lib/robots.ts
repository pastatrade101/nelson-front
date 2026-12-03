// robots.txt, one group per crawler purpose. Every group is open (`Allow: /`)
// and repeats the closed paths, because a crawler that matches a named group
// ignores the `*` group. Allowing model training is a business decision; it
// does not affect search either way.

/** Never pages: the CMS, the API proxy, private trip links and form steps. */
export const CLOSED_PATHS = ['/admin', '/api/', '/trip/', '/shortlist', '/enquiry', '/booking/', '/quote/', '/guest-details/'];

export const CRAWLER_GROUPS: { purpose: string; agents: string[] }[] = [
  { purpose: 'Search engines', agents: ['Googlebot', 'Bingbot', 'Applebot', 'DuckDuckBot', 'YandexBot'] },
  { purpose: 'AI search and answer engines', agents: ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'] },
  { purpose: 'Assistants fetching a page because a person asked', agents: ['ChatGPT-User', 'Claude-User', 'Perplexity-User'] },
  {
    purpose: 'Model training',
    agents: ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'Google-Extended', 'Applebot-Extended', 'Amazonbot', 'Bytespider', 'CCBot']
  }
];

const rules = (closed: string[]) => ['Allow: /', ...closed.map((path) => `Disallow: ${path}`)].join('\n');

/** The whole file. With indexing switched off in Settings, every crawler is turned away. */
export function robotsTxt(origin: string, indexingEnabled: boolean): string {
  if (!indexingEnabled) return 'User-agent: *\nDisallow: /\n';
  const groups = CRAWLER_GROUPS.map(
    ({ purpose, agents }) => `# ${purpose}\n${agents.map((agent) => `User-agent: ${agent}`).join('\n')}\n${rules(CLOSED_PATHS)}`
  );
  return [
    `# A plain-text map of the site for language models: ${origin}/llms.txt`,
    ...groups,
    `# Everyone else\nUser-agent: *\n${rules(CLOSED_PATHS)}`,
    `Sitemap: ${origin}/sitemap.xml`
  ].join('\n\n') + '\n';
}
