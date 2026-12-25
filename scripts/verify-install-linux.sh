#!/bin/sh
# Use a disposable Linux VM. Optionally pass a trusted stable release archive
# with the matching SHA256SUMS file next to it. No network requests are made.
set -eu
[ "$(id -u)" != 0 ] && [ "$#" -le 1 ] || { echo "Usage: $0 [release.gz]" >&2; exit 2; }
input=''
if [ "$#" = 1 ]; then input=$(realpath -e -- "$1"); fi
cd "$(dirname "$0")/.."
sudo -n unshare --mount --propagation private -- sh -eu -s -- "$input" <<'TEST'
mount -t tmpfs -o mode=0755 tmpfs /usr/local
mount -t tmpfs -o mode=0700 tmpfs /root
mount -t tmpfs -o mode=0755 tmpfs /var/lib
mkdir /root/release /root/caller
cp scripts/install.sh /root/install.sh
cd /root/release
case "$(uname -m)" in
    aarch64|arm64) arch=arm64 ;;
    x86_64|amd64) arch=amd64 ;;
    *) exit 2 ;;
esac
if [ -n "$1" ]; then
    archive=${1##*/}
    version=${archive#lazyclash_}
    version=${version%_linux_*}
    printf '%s\n' "$version" | grep -Eq '^v[0-9]+\.[0-9]+\.[0-9]+$'
    stem="lazyclash_${version}_linux_${arch}"
    case "$archive" in "$stem.gz"|"$stem.tar.gz") ;; *) exit 2 ;; esac
    cp -- "$1" "${1%/*}/lazyclash_${version}_SHA256SUMS" .
    sha256sum --check --ignore-missing "lazyclash_${version}_SHA256SUMS"
    case "$archive" in
        *.tar.gz) tar -xOzf "$archive" lazyclash > lazyclash ;;
        *.gz) gzip -dc "$archive" > lazyclash ;;
    esac
else
    version=v1.2.3
    archive="lazyclash_${version}_linux_${arch}.gz"
    cat >lazyclash <<'CLIENT'
#!/bin/sh
case "$1" in
    --version) echo v1.2.3 ;;
    --help|__install-mirror) exit 0 ;;
    *) exit 1 ;;
esac
CLIENT
    gzip -c lazyclash > "$archive"
    sha256sum "$archive" > "lazyclash_${version}_SHA256SUMS"
fi
printf '%s\n' "$version" > version.txt
# Serve the same files even though the root installer resets PATH.
cat >/root/curl <<'CURL'
#!/bin/sh
set -eu
while [ "$1" != --output ]; do shift; done
cp "/root/release/${3##*/}" "$2"
CURL
chmod 755 /root/curl
mount --bind /root/curl /usr/bin/curl
export HOME=/root/caller XDG_CACHE_HOME=/root/caller/cache
dest=/usr/local/bin/lazyclash
check() {
    cmp lazyclash "$dest"
    test "$(stat -c '%u:%g:%a' "$dest")" = 0:0:755
    test "$(stat -c '%u:%g:%a' /usr/local/bin)" = 0:0:755
    test -z "$(ls -A /root/caller)"
    test ! -e /root/.local
    test -z "$(find /root /usr/local -name '.lazyclash*' -print -quit)"
}
test -n "$SUDO_UID"
result=$(dash -s -- --lang en < /root/install.sh)
test "$result" = "Installed $dest"
check
# Replace the file without truncating the executable just used for --help.
printf 'old version' > "$dest.old"
chmod 0755 "$dest.old"
mv -fT "$dest.old" "$dest"
result=$(dash -s -- --lang zh-Hans < /root/install.sh)
test "$result" = "已安装到 $dest"
check
if command -v flock >/dev/null; then
    test "$(stat -c '%u:%a' /root/.cache/lazyclash/installer)" = 0:700
    test -z "$(ls -A /root/.cache/lazyclash/installer)"
fi
unset SUDO_UID SUDO_GID SUDO_USER SUDO_COMMAND
bash /root/install.sh "$version"
check
# Never follow unsafe paths or change permissions on an existing prefix.
chmod 0777 /usr/local/bin
if sh /root/install.sh; then exit 1; fi
test "$(stat -c %a /usr/local/bin)" = 777
chmod 0755 /usr/local/bin
check
mv /usr/local/bin /usr/local/real
ln -s real /usr/local/bin
if sh /root/install.sh; then exit 1; fi
unlink /usr/local/bin
mv /usr/local/real /usr/local/bin
mv "$dest" /root/original
ln -s /root/original "$dest"
if LAZYCLASH_ALLOW_MULTIPLE=1 sh /root/install.sh; then exit 1; fi
test -L "$dest"
mv -fT /root/original "$dest"
chown 65534:65534 "$dest"
if sh /root/install.sh; then exit 1; fi
test "$(stat -c %u "$dest")" = 65534
chown 0:0 "$dest"
check
# A verified download whose --help fails must leave the previous client intact.
mkdir broken
printf '#!/bin/sh\ntest "$1" = --version && echo %s\n' "$version" >broken/lazyclash
archive="lazyclash_${version}_linux_${arch}.gz"
gzip -c broken/lazyclash > "$archive"
sha256sum "$archive" > "lazyclash_${version}_SHA256SUMS"
if sh /root/install.sh; then exit 1; fi
check
echo 'System installer checks passed.'
TEST
