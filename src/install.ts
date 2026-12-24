export interface Installer {
  id: import('./site-events').InstallMethod;
  name: string;
  command: string;
  note?: string;
  script?: boolean;
  source?: boolean;
}

export const mirrors = ['https://gh-proxy.org/', 'https://ghproxy.net/'] as const;

export function mirrorInstaller(lang: string) {
  const mirror = mirrors[0];
  return `curl -fsSL ${mirror}https://raw.githubusercontent.com/lazyclash/lazyclash.github.io/HEAD/scripts/install.sh | sh -s -- --lang ${lang} --mirror ${mirror}`;
}
