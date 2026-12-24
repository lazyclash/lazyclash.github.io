export const siteOrigin = 'https://lazyclash.pages.dev';
export const methods = ['online', 'mirror', 'npm', 'homebrew', 'source'] as const;
export type InstallMethod = typeof methods[number];

export type SiteEvent =
  | ['demo_start' | 'quickstart_view' | 'download_click']
  | ['install_copy', InstallMethod];

export function track(...[event, method]: SiteEvent) {
  if (location.origin !== siteOrigin) return;
  const page = location.pathname.replace(/^\/en\//, '/');
  if (page !== '/' && page !== '/guide/start/') return;
  // Keep user input, URLs, cookies and command text out of the event.
  void fetch('/api/site-event', {
    method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'origin',
    headers: {
      'X-Event': event,
      'X-Page': page === '/' ? 'home' : 'quickstart',
      'X-Lang': document.documentElement.lang === 'en' ? 'en' : 'zh',
      ...(method && { 'X-Method': method }),
    },
  }).catch(() => {});
}

let demoStarted = false;
export function trackDemo() {
  if (demoStarted) return;
  demoStarted = true;
  track('demo_start');
}
