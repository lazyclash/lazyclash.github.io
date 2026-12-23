export const mirrors = ['https://gh-proxy.org/', 'https://ghproxy.net/'] as const;

export function mirrorInstaller(lang: string) {
  const mirror = mirrors[0];
  return `curl -fsSL ${mirror}https://raw.githubusercontent.com/lazyclash/lazyclash.github.io/HEAD/scripts/install.sh | sh -s -- --lang ${lang} --mirror ${mirror}`;
}
