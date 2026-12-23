// Rule-mode fixtures used by both the interactive TUI and the route examples.
export const connections = [
  ['api.github.com', 'TCP', 'git', 'DomainSuffix(github.com)', 'PROXY', '4.0 KiB/s', '514 B/s'],
  ['www.google.com', 'TCP', 'browser', 'RuleSet(google_domain)', 'AUTO', '8.0 KiB/s', '1.0 KiB/s'],
  ['example.com', 'UDP', 'browser', 'DomainSuffix(example.com)', 'DIRECT', '12.1 KiB/s', '1.5 KiB/s'],
] as const;
