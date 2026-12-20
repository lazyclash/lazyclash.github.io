export function mirrorInstaller(lang: string) {
  return `curl -fsSL https://gh-proxy.org/https://raw.githubusercontent.com/lazyclash/lazyclash.github.io/HEAD/scripts/install.sh | sh -s -- --lang ${lang} --mirror https://gh-proxy.org/`;
}
