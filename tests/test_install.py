"""Exercise the website installer through a pipe and a controlling terminal, offline."""

import errno
import fcntl
import gzip
import hashlib
import io
import os
from pathlib import Path
import pty
import random
import re
import shutil
import struct
import subprocess
import sys
import tarfile
import tempfile
import termios
import threading
import unicodedata
import unittest


ROOT = Path(__file__).resolve().parents[1]
INSTALLER = ROOT / "scripts/install.sh"
RELEASES = "https://github.com/lazyclash/lazyclash/releases"
VERSION = "v1.2.3"


def cell_width(text):
    return sum(2 if unicodedata.east_asian_width(c) in ("W", "F") else 1 for c in text)


class Screen:
    """Replay just the cursor, color and erase sequences emitted by install.sh."""

    def __init__(self, columns, rows):
        self.columns = columns
        self.cells = [[" "] * columns for _ in range(rows)]
        self.x = self.y = 0
        self.saved = (0, 0)

    def text(self):
        return "\n".join("".join(row).rstrip() for row in self.cells)

    def newline(self):
        if self.y == len(self.cells) - 1:
            self.cells.pop(0)
            self.cells.append([" "] * self.columns)
        else:
            self.y += 1

    def feed(self, data):
        for token in re.findall(r"\x1b(?:[78]|\[\d*[AJKm])|.", data.decode(), re.S):
            if token == "\r":
                self.x = 0
            elif token == "\n":
                self.newline()
            elif token == "\x1b7":
                self.saved = self.x, self.y
            elif token == "\x1b8":
                self.x, self.y = self.saved
            elif token.startswith("\x1b["):
                if token.endswith("A"):
                    self.y = max(0, self.y - int(token[2:-1] or 1))
                elif token.endswith(("J", "K")):
                    self.cells[self.y][self.x:] = [" "] * (self.columns - self.x)
                    if token.endswith("J"):
                        for row in self.cells[self.y + 1:]:
                            row[:] = [" "] * self.columns
            else:
                width = cell_width(token)
                if self.x + width > self.columns:
                    self.x = 0
                    self.newline()
                self.cells[self.y][self.x:self.x + width] = [token] + [""] * (width - 1)
                self.x += width


class InstallTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.home = self.root / "user home"
        self.binary = self.home / ".local/bin/lazyclash"
        self.cache = self.home / ".cache/lazyclash/installer"
        self.binary.parent.mkdir(parents=True)
        self.binary.write_text("old version")
        self.tools = self.root / "tools"
        self.tools.mkdir()
        self.log = self.root / "requests"
        self.log.touch()
        self.release = self.root / "release"
        self.release.mkdir()
        self.marker = self.release / "version.txt"
        self.marker.write_text(VERSION + "\n")
        self.env = {
            "HOME": str(self.home),
            "PATH": str(self.tools) + os.pathsep + os.environ["PATH"],
            "RELEASE": str(self.release),
            "LOG": str(self.log),
        }
        self.tool("uname", """
case "$1" in
    -s) echo "${OS:-Linux}" ;;
    -m) echo "${ARCH:-x86_64}" ;;
    *) exit 2 ;;
esac""")
        self.tool("curl", """
offset=0
while [ "$#" -gt 0 ] && [ "$1" != --output ]; do
    case "$1" in
        --dump-header) headers=$2 ;;
        --continue-at) offset=$2 ;;
        --max-time) timeout=$2 ;;
        --max-filesize) maxsize=$2 ;;
        --speed-limit) limit=$2 ;;
        --speed-time) seconds=$2 ;;
    esac
    shift
done
test "$limit:$seconds" = 1:20
test "$#" = 3
case "$3" in
    */version.txt|*_SHA256SUMS) test "$timeout:$maxsize" = 30:65536 ;;
    *.gz) test "$timeout:$maxsize" = 1800:67108864 ;;
esac
printf '%s\\n' "$3" >> "$LOG"
file="$RELEASE/${3##*/}"
attempt=$(wc -l < "$LOG")
if [ "$attempt" -eq 5 ] && [ -n "${FAIL_RESTART_AT_BYTES:-}" ]; then
    head -c "$FAIL_RESTART_AT_BYTES" "$file" > "$2"
    printf '000 0'
    exit 28
fi
if [ "$attempt" -eq "${FAIL_AT:-0}" ]; then
    head -c 512 "$file" > "$2"
    printf 'HTTP/2 200\\r\\nContent-Length: %s\\r\\n' "$(wc -c < "$file")" > "$headers"
    printf '%s' "${HTTP_STATUS:-000}"
    exit "${CURL_ERROR:-28}"
fi
if [ "$offset" -gt 0 ]; then
    test "$(wc -c < "$2")" -eq "$offset"
    printf '%s\\n' "$offset" >> "$LOG.offsets"
    total=$(wc -c < "$file")
    start=$offset
    case "${RESUME:-}" in
        ignored) printf '200 0'; exit 33 ;;
        rejected) printf '416 0'; exit 22 ;;
        wrong) start=0 ;;
        changed) total=$((total + 1)) ;;
    esac
    printf 'HTTP/1.1 302 Found\\r\\nContent-Length: 0\\r\\n\\r\\nHTTP/2 206\\r\\n' > "$headers"
    printf 'Content-Length: %s\\r\\ncontent-range: bytes %s-%s/%s\\r\\n' \\
        "$((total - offset))" "$start" "$((total - 1))" "$((total + 0))" >> "$headers"
    if [ "${RESUME:-}" = interrupted ] && [ "$offset" = 512 ]; then
        tail -c +513 "$file" | head -c 256 >> "$2"
        printf '206 256'
        exit 18
    fi
    tail -c "+$((offset + 1))" "$file" >> "$2"
    case "${RESUME:-}" in
        changed) printf 'x' >> "$2" ;;
        corrupt) printf 'x' | dd of="$2" bs=1 seek=0 conv=notrunc 2>/dev/null ;;
    esac
    printf '206 2048'
    exit 0
fi
test ! -s "$2"
case "$3" in
    *.gz)
        if [ -n "${SLOW:-}" ]; then
            printf 'HTTP/1.1 302 Found\\r\\nContent-Length: 32\\r\\n\\r\\nHTTP/2 200\\r\\n' > "$headers"
            if [ "$SLOW" = known ]; then
                printf 'content-length: 1024\\r\\n' >> "$headers"
            elif [ "$SLOW" = early ]; then
                printf 'content-length: 20480\\r\\n' >> "$headers"
            elif [ "$SLOW" = resumable ]; then
                printf 'content-length: %s\\r\\n' "$(wc -c < "$file")" >> "$headers"
            elif [ "$SLOW" = nearly-done ]; then
                printf 'Content-Length: 540\\r\\n' >> "$headers"
            fi
            if [ "$SLOW" = at-limit ]; then
                dd if=/dev/zero bs=1024 count=1024 > "$2" 2>/dev/null
            else
                head -c 512 "$RELEASE/${3##*/}" > "$2"
            fi
            sleep 2
        fi ;;
esac
cp "$RELEASE/${3##*/}" "$2.complete"
mv -fT -- "$2.complete" "$2"
printf '200 2048'
""")
        if sys.platform == "darwin":
            # macOS mv lacks GNU -T. Exercise the same replacement on a file.
            self.tool("mv", 'test "$1" = -fT; /bin/mv -f "$3" "$4"')
            self.tool("stat", """
case "$2" in
    %u) fmt=%u ;;
    %a) fmt=%Lp ;;
    %u:%a:%h) fmt=%u:%Lp:%l ;;
    *) exit 2 ;;
esac
exec /usr/bin/stat -f "$fmt" "$3"
""")
        if not shutil.which("flock"):
            # Keep the macOS Python launcher's Library cache out of the test HOME.
            self.tool("flock", f"""export HOME="$RELEASE"
exec "{sys.executable}" -B -S -c '
import fcntl, sys
try:
    fcntl.flock(int(sys.argv[1]), fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    sys.exit(1)
' "$2" """)
        if not shutil.which("sha256sum"):
            self.tool("sha256sum", 'exec shasum -a 256 "$@"')
        self.package()

    def tool(self, name, body):
        path = self.tools / name
        path.write_text("#!/bin/sh\nset -eu\n" + body + "\n")
        path.chmod(0o755)

    def package(self, arch="amd64", binary=None, version=VERSION, *, legacy=False, name="lazyclash"):
        if binary is None:
            binary = f'#!/bin/sh\ncase "$1" in --version) echo {version} ;; --help) exit 0 ;; __install-mirror) echo "$LAZYCLASH_INSTALL_MIRROR" > "$LOG.mirror" ;; *) exit 1 ;; esac\n'.encode()
        self.sums = self.release / f"lazyclash_{version}_SHA256SUMS"
        suffix = ".tar.gz" if legacy else ".gz"
        self.archive = self.release / f"lazyclash_{version}_linux_{arch}{suffix}"
        # Keep the compressed fixture large enough for multiple Range retries.
        if binary:
            binary += b"\n# " + random.Random(0).randbytes(2048).hex().encode() + b"\n"
        if legacy:
            with tarfile.open(self.archive, "w:gz") as bundle:
                script = b'#!/bin/sh\ntouch "$LOG.invoked"\nexit 77\n'
                for path, data in (("install.sh", script), (name, binary)):
                    entry = tarfile.TarInfo(path)
                    entry.mode = 0o755
                    entry.size = len(data)
                    bundle.addfile(entry, io.BytesIO(data))
        else:
            self.archive.write_bytes(gzip.compress(binary, mtime=0))
        self.checksum()

    def checksum(self):
        digest = hashlib.sha256(self.archive.read_bytes()).hexdigest()
        self.sums.write_text("0" * 64 + "  other.tar.gz\n" + digest + "  " + self.archive.name + "\n")

    def install(self, *args, success=True, answers=None, columns=80, rows=24, **env):
        # Keep these fixtures unprivileged even in a root-run CI container.
        # The separate VM test covers system installs in a private mount namespace.
        credentials = {}
        if os.geteuid() == 0:
            credentials = dict(user=65534, group=65534, extra_groups=[])
            for path in [self.root, *self.root.rglob("*")]:
                os.chown(path, 65534, 65534, follow_symlinks=False)
        argv = ["sh", "-s", "--", *args]
        stderr = subprocess.PIPE
        if answers is not None:
            # Keep stdin piped while /dev/tty supplies the answers, like curl | sh.
            master, stderr = pty.openpty()
            self.addCleanup(os.close, master)
            fcntl.ioctl(stderr, termios.TIOCSWINSZ, struct.pack("HHHH", rows, columns, 0, 0))
            pending = list(answers) if isinstance(answers, list) else []
            # Drain while the child runs. macOS waits for pending terminal
            # output before the session leader can exit.
            transcript = bytearray()

            def drain():
                start = 0
                while True:
                    try:
                        data = os.read(master, 4096)
                    except OSError as err:
                        if err.errno != errno.EIO:
                            raise
                        return
                    if not data:
                        return
                    transcript.extend(data)
                    if pending and pending[0][0] in transcript[start:]:
                        _, reply = pending.pop(0)
                        os.write(master, reply)
                        start = len(transcript)

            reader = threading.Thread(target=drain, daemon=True)
            reader.start()
            if isinstance(answers, bytes):
                os.write(master, answers)
            argv = [sys.executable, "-c", """
import fcntl, os, sys, termios
fcntl.ioctl(2, termios.TIOCSCTTY, 0)
os.execvp("sh", sys.argv[1:])
""", *argv]
        try:
            result = subprocess.run(argv, input=INSTALLER.read_bytes(), **credentials, start_new_session=True,
                                    stdout=subprocess.PIPE, stderr=stderr, env={**self.env, **env},
                                    cwd=self.root, timeout=10)
        finally:
            if answers is not None:
                os.close(stderr)
                reader.join(timeout=2)
        if answers is not None:
            result.stderr = bytes(transcript)
        self.assertEqual(result.returncode == 0, success, result.stderr)
        self.assertEqual(list(self.home.glob(".lazyclash-install.*")), [])
        self.assertEqual(list(self.binary.parent.glob(".lazyclash.*")), [])
        if success:
            self.assertTrue(os.access(self.binary, os.X_OK))
            shell_hint = b"No interactive shell" in result.stdout or "未检测到交互式 Shell".encode() in result.stdout
            self.assertEqual(shell_hint, answers is None or "--non-interactive" in args, result.stdout)
        else:
            self.assertEqual(self.binary.read_text(), "old version")
        return result

    def test_raw_gzip_does_not_require_tar_or_use_the_header_filename(self):
        self.tool("tar", "exit 92")
        data = gzip.decompress(self.archive.read_bytes())
        buf = io.BytesIO()
        with gzip.GzipFile(filename="untrusted", fileobj=buf, mode="wb") as stream:
            stream.write(data)
        self.archive.write_bytes(buf.getvalue())
        self.checksum()
        self.install()
        self.assertEqual(self.binary.read_bytes(), data)
        self.assertFalse((self.root / "untrusted").exists())

    def test_damaged_gzip_with_matching_checksum_preserves_original(self):
        self.archive.write_bytes(self.archive.read_bytes()[:-1])
        self.checksum()
        self.install(success=False)

    def test_ambiguous_archive_formats_stop_before_download(self):
        self.sums.write_text(self.sums.read_text() + "0" * 64 + "  " +
                             self.archive.name.replace(".gz", ".tar.gz") + "\n")
        self.install(success=False)
        self.assertEqual(len(self.log.read_text().splitlines()), 2)

    def test_legacy_package_script_is_ignored(self):
        self.package(legacy=True)
        self.install()
        self.assertFalse(self.log.with_suffix(".invoked").exists())

    def test_missing_empty_or_nested_client_preserves_installed_client(self):
        self.package(binary=b"")
        self.install(success=False)
        for name in ("other", "lazyclash/other"):
            self.package(legacy=True, name=name)
            self.install(success=False)

    def test_only_staged_copy_is_checked_before_replacement(self):
        self.package(binary=f"""#!/bin/sh
case "$1" in
    --version|--help)
        test "$(cat "$HOME/.local/bin/lazyclash")" = "old version" || exit 80
        printf '%s %s\\n' "$1" "$0" >> "$LOG.checks"
        echo {VERSION} ;;
    __install-mirror) echo "$0" >> "$LOG.checks" ;;
    *) exit 81 ;;
esac
""".encode())
        self.install()
        version, help_check, installed = self.log.with_suffix(".checks").read_text().splitlines()
        stage = version.removeprefix("--version ")
        self.assertEqual(Path(stage).parent, self.binary.parent)
        self.assertNotEqual(stage, str(self.binary))
        self.assertEqual(help_check, f"--help {stage}")
        self.assertEqual(installed, str(self.binary))
        self.assertEqual(self.binary.stat().st_mode & 0o777, 0o755)

    def test_other_channels_stop_before_download_without_running_the_command(self):
        entry = self.tools / "lazyclash"
        for package, name in (("lib/node_modules/lazyclash", "npm"),
                              ("Caskroom/lazyclash/0.1.0", "Homebrew")):
            binary = self.root / "prefix [1]" / package / "bin/lazyclash"
            binary.parent.mkdir(parents=True)
            binary.write_text('#!/bin/sh\necho invoked >> "$LOG"\n')
            binary.chmod(0o755)
            entry.symlink_to(binary)
            result = self.install("--lang", "zh-Hans", success=False)
            self.assertIn(f"检测到已有 lazyclash（{name}）：{entry}".encode(), result.stderr)
            self.assertEqual(self.log.read_text(), "")
            entry.unlink()
        self.tool("lazyclash", "exit 99")
        self.install(LAZYCLASH_ALLOW_MULTIPLE="1")

    def test_script_does_not_replace_package_link_even_with_override(self):
        existing = self.root / "old version"
        self.binary.rename(existing)
        self.binary.symlink_to(existing)
        self.install(LAZYCLASH_ALLOW_MULTIPLE="1", success=False)
        self.assertTrue(self.binary.is_symlink())
        self.assertEqual(self.log.read_text(), "")

    def test_path_suggestions_and_scope_follow_effective_user(self):
        # Inherited sudo metadata alone must never grant system scope.
        first = self.install(SUDO_UID="501")
        self.assertIn(b'export PATH="$PATH:$HOME/.local/bin"', first.stdout)
        self.assertIn(b'fish_add_path --path --append', first.stdout)
        second = self.install(PATH=str(self.binary.parent) + os.pathsep + self.env["PATH"])
        self.assertIn(b"Run lazyclash to get started.", second.stdout)
        self.assertNotIn(b'export PATH=', second.stdout)
        self.tool("lazyclash", "exit 99")
        shadowed = self.install()
        self.assertIn(b'Another lazyclash', shadowed.stdout)
        self.assertNotIn(b'export PATH=', shadowed.stdout)

    def test_first_install_leaves_shell_startup_files_alone(self):
        self.binary.unlink()
        self.binary.parent.rmdir()
        startup = self.home / ".bashrc"
        startup.write_text("# existing\n")
        self.install()
        self.assertEqual(startup.read_text(), "# existing\n")
        self.assertEqual(sorted(p.name for p in self.home.iterdir()), [".bashrc", ".cache", ".local"])
        self.assertEqual(list(self.cache.iterdir()), [])

    def test_latest_pins_both_downloads_and_ignores_current_directory(self):
        (self.root / "lazyclash").write_text("not the package")
        self.install()
        self.assertEqual(self.log.read_text().splitlines(), [
            RELEASES + "/latest/download/version.txt",
            f"{RELEASES}/download/{VERSION}/{self.sums.name}",
            f"{RELEASES}/download/{VERSION}/{self.archive.name}",
        ])

    def test_pinned_arm64_does_not_request_latest(self):
        self.marker.unlink()
        self.package("arm64")
        self.install(VERSION, ARCH="aarch64")
        self.assertEqual(len(self.log.read_text().splitlines()), 2)

    def test_terminal_shows_progress_and_speed_with_or_without_length(self):
        for length, indicator in (("known", b"[##########>---------]  50%  512 B / 1.0 KiB"), ("unknown", b"[...]")):
            with self.subTest(length=length):
                result = self.install(answers=b"\n", SLOW=length, columns=100)
                self.assertIn(indicator, result.stderr)
                estimate = b"00:01" if length == "known" else b"--:--"
                self.assertIn(b"512 B/s  1s  ETA " + estimate, result.stderr)
                self.assertNotIn(b"ETA", result.stderr.split(b"100%")[-1])
                self.assertIn(b"100%", result.stderr)
                self.assertIn(b"2.0 KB/s", result.stderr)
                self.assertNotIn(b"B/s", result.stdout)

    def test_remaining_time_uses_recent_samples_and_remaining_bytes(self):
        # Drive the real progress formatter without waiting for a long transfer.
        functions = INSTALLER.read_bytes().split(b"main() {", 1)[0]
        result = subprocess.run(["sh"], input=functions + b"""
cols=100 version=v1.2.3 source='' stacked=yes
lang=zh-Hans
ansi=yes
prompt_open=no
green='' gray='' reset='' accent='' warning='' blocks=0
progress 3072 256 3 34816 '512 768 256'
progress 1024 1 1 4685 '1'
progress 1024 0 7 4685 '0 0 0 0 0'
progress 1024 256 8 0 '256'
progress 4685 256 ''
""", capture_output=True, check=True)
        lines = result.stderr.decode().replace("\x1b[K", "").splitlines()
        self.assertTrue(lines[1].endswith("剩余 01:02"), lines)
        self.assertTrue(lines[2].endswith("剩余 01:01:01"), lines)
        self.assertTrue(lines[3].endswith("剩余 --:--"), lines)
        self.assertTrue(lines[4].endswith("剩余 --:--"), lines)
        self.assertNotIn("剩余", lines[5])

    def test_progress_colors_include_speed_units_and_preserve_plain_labels(self):
        green, gray, reset = b"\x1b[32m", b"\x1b[90m", b"\x1b[0m"
        for length, left, right, percent in [
            ("early", "▍", "░" * 19, 2),
            ("known", "█" * 10, "░" * 10, 50),
        ]:
            with self.subTest(length=length):
                result = self.install(answers=b"", SLOW=length, TERM="xterm-256color", LANG="C.UTF-8")
                bar = green + left.encode() + gray + right.encode() + reset
                self.assertIn(b"[" + bar + f"] {percent:3}%".encode(), result.stderr)
                self.assertIn(green + ("█" * 20).encode() + reset + b"] 100%", result.stderr)
                eta = b"00:39" if length == "early" else b"00:01"
                self.assertIn(b"\x1b[36m512 B/s\x1b[0m  1s  ETA \x1b[33m" + eta + reset, result.stderr)
                self.assertIn(b"\x1b[36m2.0 KB/s\x1b[0m", result.stderr)
                self.assertNotIn(b"\x1b", result.stdout)

    def test_progress_uses_ascii_without_utf8_or_color(self):
        result = self.install(answers=b"", SLOW="known", TERM="xterm", LC_ALL="C")
        self.assertIn(b"[\x1b[32m##########\x1b[90m>---------\x1b[0m]  50%", result.stderr)
        result = self.install(answers=b"", SLOW="known", TERM="xterm", LANG="C.UTF-8", NO_COLOR="1")
        self.assertIn(b"[##########>---------]  50%", result.stderr)
        self.assertNotRegex(result.stderr, rb"\x1b\[[0-9;]*m")

    def test_redirected_and_noninteractive_downloads_only_log_steps(self):
        for args, answers in [((), None), (("--non-interactive",), b"\n")]:
            result = self.install(*args, answers=answers)
            self.assertIn(b"Checking the latest version (GitHub)", result.stderr)
            self.assertIn(b"Downloading SHA256 checksums (GitHub)", result.stderr)
            self.assertIn(self.archive.name.encode(), result.stderr)
            self.assertIn(b"Verifying SHA256", result.stderr)
            self.assertIn(f"Installing lazyclash {VERSION}".encode(), result.stderr)
            self.assertNotIn(b"B/s", result.stderr)
            self.assertNotIn(b"\x1b", result.stderr)

    def read_completed_meter(self, screen, data, *, site="", stacked=True):
        # stdout is separate. The path should replace the entire download
        # display, without clearing previous warnings or leaving empty rows.
        end = data.index(b"\r", data.rindex(b"100%"))
        screen.feed(data[:end])
        row = screen.y
        before = screen.text().split("\n")
        meter = before[row]
        self.assertIn("100%", meter)
        title = f"lazyclash {VERSION}" + (f" · {site}" if site else "")
        before[row] = ""
        if stacked:
            self.assertTrue(meter.startswith("  ["), meter)
            self.assertGreater(row, 0)
            row -= 1
            self.assertEqual(before[row], title)
            before[row] = ""
        else:
            self.assertTrue(meter.startswith(title + " "), meter)
        screen.feed(data[end:])
        self.assertEqual((screen.x, screen.y), (0, row))
        self.assertEqual(screen.text().split("\n"), before)
        return meter

    def test_direct_terminal_install_replaces_the_meter_with_the_install_path(self):
        for term in ("xterm", "dumb"):
            with self.subTest(term=term):
                result = self.install(answers=b"", TERM=term, PATH=str(self.binary.parent) + os.pathsep + self.env["PATH"])
                self.assertIn(b"Checking the latest version...", result.stderr)
                self.assertIn(b"Downloading SHA256 checksums...", result.stderr)
                self.assertNotIn(b"GitHub", result.stderr)
                screen = Screen(80, 24)
                meter = self.read_completed_meter(screen, result.stderr, stacked=term != "dumb")
                self.assertIn("2.0 KB/s", meter)
                self.assertEqual(screen.y, 0)
                self.assertEqual(screen.text().strip(), "")
                self.assertEqual(result.stdout, f"Installed {self.binary}\n".encode())

    def test_terminal_keeps_mirror_fallback_warning_without_checksum_success_line(self):
        for lang, warning in [("zh-Hans", "无法连接 GitHub"), ("en", "GitHub unavailable")]:
            with self.subTest(lang=lang):
                self.log.write_text("")
                result = self.install("--lang", lang, "--mirror", "https://example.org/proxy/", VERSION,
                                      answers=b"", TERM="xterm", FAIL_AT="1")
                screen = Screen(80, 24)
                self.read_completed_meter(screen, result.stderr, site="example.org")
                self.assertIn(warning, screen.text())
                self.assertIn(b'export PATH=', result.stdout)

    def test_terminal_install_keeps_warnings_after_clearing_progress(self):
        self.package(binary=f"""#!/bin/sh
case "$1" in
    --version) echo {VERSION} ;;
    --help) exit 0 ;;
    __install-mirror) exit 1 ;;
esac
""".encode())
        self.tool("lazyclash", "exit 99")
        self.binary.chmod(0o755)
        result = self.install("--lang", "zh-Hans", answers=b"", TERM="xterm")
        screen = Screen(120, 12)
        screen.feed(result.stderr)
        self.assertNotIn("100%", screen.text())
        self.assertIn("未能记录下载来源", screen.text())
        self.assertIn(f"已安装到 {self.binary}", result.stdout.decode())
        self.assertIn("PATH 中另一个 lazyclash", result.stdout.decode())

    def test_terminal_failure_preserves_progress_and_exit_status(self):
        for diagnostic in ("", "self-check failed"):
            with self.subTest(diagnostic=diagnostic):
                self.package(binary=f"""#!/bin/sh
if [ "$1" = --version ]; then echo {VERSION}; exit 0; fi
printf '%s' '{diagnostic}' >&2
exit 17
""".encode())
                result = self.install(answers=b"", TERM="xterm", success=False)
                self.assertEqual(result.returncode, 17)
                self.assertEqual(result.stdout, b"")
                screen = Screen(80, 24)
                screen.feed(result.stderr)
                title, meter, error = screen.text().rstrip().splitlines()
                self.assertEqual(title, f"lazyclash {VERSION}")
                self.assertIn("100%", meter)
                self.assertEqual(error, diagnostic or "Installation failed.")

    def accelerate_meter(self):
        # Shorten only the meter's one-second ticks, not curl's two-second delay.
        self.tool("sleep", 'if [ "$1" = 1 ]; then exec /bin/sleep 0.08; fi; exec /bin/sleep "$@"')

    def test_slow_direct_download_continues_without_an_answer(self):
        self.accelerate_meter()
        result = self.install(answers=b"", SLOW="unknown", TERM="xterm-256color")
        self.assertEqual(result.stderr.count(b"GitHub is slow"), 1, result.stderr)
        self.assertIn(b"[...]", result.stderr)
        self.assertIn(b"ETA --:--", result.stderr)
        self.assertNotIn(b"\x1b[90m", result.stderr)
        self.assertIn(b"Continue directly (default)", result.stderr)
        screen = Screen(80, 24)
        self.read_completed_meter(screen, result.stderr)
        self.assertEqual(screen.text().strip(), "")
        self.assertEqual(len(self.log.read_text().splitlines()), 3)

    def test_slow_prompt_preserves_input_while_the_meter_updates(self):
        self.accelerate_meter()
        result = self.install(answers=[(b"\x1b[36m:\x1b[0m ", b"2"), (b"  10s", b"\n")],
                              TERM="xterm", SLOW="resumable", columns=60, LANG="C.UTF-8")
        self.assertIn(b"\x1b[33mGitHub is slow. You can use a mirror.\x1b[0m", result.stderr)
        self.assertIn(b"\x1b[36m[2]\x1b[0m gh-proxy.org", result.stderr)
        self.assertIn(b"\x1b[36m:\x1b[0m 2", result.stderr)
        screen = Screen(60, 24)
        end = result.stderr.index(b"\x1b8", result.stderr.index(b"  9s")) + 2
        screen.feed(result.stderr[:end])
        visible = screen.text()
        self.assertIn("GitHub is slow. You can use a mirror.\n  [1] Continue directly (default)\n"
                      "  [2] gh-proxy.org\n  [3] ghproxy.net", visible)
        self.assertTrue(visible.startswith(f"lazyclash {VERSION}\n  ["), visible)
        self.assertIn("512 B  0 B/s  9s", visible)
        self.assertLess(visible.index("  9s"), visible.index("GitHub is slow"))
        prompt = "Choice: 2"
        self.assertEqual(visible.rstrip().splitlines()[-1], prompt)
        self.assertEqual(len(visible[visible.index("GitHub is slow"):].rstrip().splitlines()), 5)
        self.assertEqual(screen.y, len(visible.rstrip().splitlines()) - 1)
        self.assertEqual(screen.x, len(prompt))
        self.read_completed_meter(screen, result.stderr[end:], site="gh-proxy.org")
        self.assertEqual(screen.text().strip(), "")
        self.assertIn("https://gh-proxy.org/", self.log.read_text())
        self.assertEqual(self.log.with_suffix(".offsets").read_text(), "512\n")

    def test_narrow_slow_prompt_and_meter_are_cleared_on_success(self):
        self.accelerate_meter()
        result = self.install("--lang", "zh-Hans", answers=[(b"  10s", b"\n")],
                              TERM="xterm", NO_COLOR="1", SLOW="known", columns=40, rows=8)
        self.assertNotRegex(result.stderr, rb"\x1b\[[0-9;]*m")
        screen = Screen(40, 8)
        end = result.stderr.index(b"\x1b8", result.stderr.index(b"  9s")) + 2
        screen.feed(result.stderr[:end])
        visible = screen.text().rstrip()
        self.assertTrue(visible.startswith(f"lazyclash {VERSION}  50% 512 B"), visible)
        self.assertLess(visible.index("  9s"), visible.index("GitHub 直连较慢"))
        self.assertNotIn("剩余", visible)
        self.assertIn("GitHub 直连较慢，可切换加速站\n  [1] 继续直连（默认）\n"
                      "  [2] gh-proxy.org\n  [3] ghproxy.net", visible)
        self.assertEqual(len(visible[visible.index("GitHub 直连较慢"):].splitlines()), 5)
        self.assertEqual(visible.splitlines()[-1], "请选择：")
        self.assertEqual(screen.x, cell_width("请选择："))
        self.assertEqual(screen.y, len(visible.splitlines()) - 1)
        self.read_completed_meter(screen, result.stderr[end:], stacked=False)
        self.assertEqual(screen.text().strip(), "")
        self.assertEqual(len(self.log.read_text().splitlines()), 3)

    def test_slow_prompt_accepts_default_without_terminal_controls(self):
        self.accelerate_meter()
        result = self.install(answers=[(b"Choice: ", b"\n")], TERM="dumb", SLOW="known")
        self.assertIn(b"[1] Continue directly (default)", result.stderr)
        self.assertNotIn(b"\x1b", result.stderr)
        self.assertEqual(len(self.log.read_text().splitlines()), 3)

    def test_slow_direct_download_can_switch_without_refetching_checksum(self):
        self.accelerate_meter()
        result = self.install("--lang", "zh-Hans", answers=b"3\n", SLOW="resumable", TERM="dumb")
        self.assertEqual(result.stderr.count("GitHub 直连较慢".encode()), 1, result.stderr)
        self.assertEqual(self.log.with_suffix(".offsets").read_text(), "512\n")
        self.assertEqual(self.log.with_suffix(".mirror").read_text(), "https://ghproxy.net/\n")
        self.assertIn(f"lazyclash {VERSION} · ghproxy.net".encode(), result.stderr)
        self.assertNotIn(b"\x1b", result.stderr)
        self.assertNotIn("下载失败".encode(), result.stderr)
        asset = f"{RELEASES}/download/{VERSION}/{self.archive.name}"
        self.assertEqual(self.log.read_text().splitlines(), [
            RELEASES + "/latest/download/version.txt",
            f"{RELEASES}/download/{VERSION}/{self.sums.name}",
            asset, "https://ghproxy.net/" + asset,
        ])

    def test_terminal_switch_updates_the_meter_and_leaves_only_the_path(self):
        self.accelerate_meter()
        for cols, rows, choice, host in ((80, 24, b"2\n", "gh-proxy.org"),
                                         (60, 24, b"3\n", "ghproxy.net"),
                                         (40, 24, b"3\n", "ghproxy.net"),
                                         (40, 8, b"2\n", "gh-proxy.org")):
            with self.subTest(cols=cols, rows=rows, host=host):
                result = self.install("--lang", "zh-Hans", answers=[("请选择：".encode(), choice)],
                                      SLOW="resumable", TERM="xterm", NO_COLOR="1", columns=cols, rows=rows,
                                      PATH=str(self.binary.parent) + os.pathsep + self.env["PATH"])
                screen = Screen(cols, rows)
                screen.feed(b"Previous output\r\n")
                meter = self.read_completed_meter(screen, result.stderr, site=host, stacked=rows != 8)
                self.assertLess(cell_width(meter), cols)
                self.assertEqual(screen.text().rstrip(), "Previous output")
                self.assertEqual(screen.y, 1)
                self.assertEqual(result.stdout.decode(), f"已安装到 {self.binary}\n")

    def test_progress_keeps_the_same_meter_below_direct_and_mirror_titles(self):
        functions = INSTALLER.read_bytes().split(b"main() {", 1)[0]
        result = subprocess.run(["sh"], input=functions + b"""
terminal=yes version=v1.2.3 lang=zh-Hans prompt_open=no ansi=yes rows=24
green='' gray='' reset='' accent='' warning='' blocks=1
for cols in 40 60 80 120; do
    for source in '' https://gh-proxy.org/; do
        host=gh-proxy.org
        expected=0 offset=0
        archive_status
        offset=557056 expected=16148070
        archive_status
        progress "$offset" 12288 20 "$expected" '12288 12288'
        progress "$offset" 12288 20 0 '12288 12288'
        progress "$expected" 3040870 ''
    done
done
""", capture_output=True, check=True)
        lines = iter(result.stderr.decode().replace("\x1b[K", "").split("\r")[1:])
        for cols in (40, 60, 80, 120):
            direct = None
            for suffix in ("", " · gh-proxy.org"):
                with self.subTest(cols=cols, suffix=suffix):
                    start, resumed, active, unknown, done = [next(lines) for _ in range(5)]
                    title = f"lazyclash {VERSION}{suffix}"
                    self.assertLess(cell_width(title), cols)
                    self.assertEqual(start, title + "\n  [...]")
                    heading, resumed = resumed.splitlines()
                    self.assertEqual(heading, title)
                    frames = resumed, active, unknown, done
                    if direct is None:
                        direct = frames
                    else:
                        self.assertEqual(frames, direct)
                    for line in frames:
                        self.assertTrue(line.startswith("  ["), line)
                        self.assertLess(cell_width(line), cols, line)
                    self.assertIn("3%", resumed)
                    self.assertIn("3%", active)
                    self.assertIn("[...]", unknown)
                    self.assertIn("100%", done)
                    self.assertIn("544.0 KiB", resumed)
                    self.assertIn("12.0 KB/s", active)
                    self.assertIn("15.4 MiB", done)
                    self.assertIn("2.9 MB/s", done)
                    if cols >= 60:
                        self.assertIn("20s  剩余", active)
                    self.assertEqual(" / 15.4 MiB" in active, cols == 120)
        self.assertEqual(list(lines), [])

    def test_narrow_progress_shows_the_domain_instead_of_a_truncated_port(self):
        for host, label in (("example.org:8443", "example.org:8443"),
                            ("mirror.example.org:8443", "mirror.example.org"),
                            ("very.long.proxy.example.org:8443", "…proxy.example.org")):
            with self.subTest(host=host):
                result = self.install("--mirror", f"https://{host}/", VERSION,
                                      answers=b"", columns=40, TERM="xterm")
                screen = Screen(40, 24)
                self.read_completed_meter(screen, result.stderr, site=label)
                self.assertIn(f"https://{host}/", self.log.read_text())

    def test_stopping_monitor_during_a_meter_update_keeps_the_pipe_open(self):
        # Finish the transfer while the monitor is reading a command
        # substitution. An inherited ignored SIGPIPE makes awk report EPIPE.
        functions = INSTALLER.read_bytes().split(b"main() {", 1)[0]
        result = subprocess.run(["sh"], input=functions + b"""
offset=0 expected=0 source='' prompt_open=no
sleep() { :; }
archive_size() { echo 1024; }
progress() {
    line=$(
        : > formatting
        /bin/sleep 0.10
        awk 'BEGIN { print "frame" }'
    )
}
watch_download /dev/null &
monitor=$!
until [ -f formatting ]; do /bin/sleep 0.01; done
kill "$monitor"
wait "$monitor"
""", cwd=self.root, capture_output=True, restore_signals=False, timeout=5)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, b"")

    def test_no_slow_prompt_for_mirror_nearly_complete_or_fast_download(self):
        self.accelerate_meter()
        for args, speed in [(("--mirror", "https://example.org"), "known"), ((), "nearly-done"),
                            ((), "at-limit"), (("--non-interactive",), "unknown")]:
            result = self.install(*args, answers=b"2\n", SLOW=speed)
            self.assertNotIn(b"GitHub is slow", result.stderr)
            self.assertNotIn(b"awk:", result.stderr)

    def test_language_follows_locale_and_can_be_overridden(self):
        result = self.install("--lang", "auto", LANG="en", LC_MESSAGES="zh_CN.UTF-8",
                              answers=b"2\n", FAIL_AT="1")
        self.assertIn("下载超时".encode(), result.stderr)
        self.assertIn("请选择".encode(), result.stderr)
        self.assertIn("正在下载 SHA256 校验清单…".encode(), result.stderr)
        self.assertIn("正在查询最新版本（gh-proxy.org）…".encode(), result.stderr)
        self.assertIn("已安装到".encode(), result.stdout)
        result = self.install("--lang", "en", LANG="zh_CN.UTF-8")
        self.assertIn(b"No interactive shell", result.stdout)
        result = self.install(LC_ALL="C", LC_MESSAGES="zh_CN.UTF-8")
        self.assertIn(b"Checking the latest version", result.stderr)
        self.binary.write_text("old version")
        self.archive.write_bytes(b"broken")
        result = self.install("--lang", "zh-Hans", VERSION, success=False)
        self.assertIn("SHA256 校验失败".encode(), result.stderr)
        self.log.write_text("")
        self.install("--lang", "invalid", success=False)
        self.assertEqual(self.log.read_text(), "")

    def test_network_failure_prompts_on_tty_and_remembers_choice(self):
        result = self.install(answers=b"2\n", FAIL_AT="1")
        self.assertIn(b"Checking the latest version...\r\nDownload timed out", result.stderr)
        self.assertIn("[2] Use mirror · gh-proxy.org\n  [3] Use mirror · ghproxy.net",
                      result.stderr.decode().replace("\r", ""))
        marker = RELEASES + "/latest/download/version.txt"
        self.assertEqual(self.log.read_text().splitlines(), [
            marker, "https://gh-proxy.org/" + marker,
            f"{RELEASES}/download/{VERSION}/{self.sums.name}",
            f"https://gh-proxy.org/{RELEASES}/download/{VERSION}/{self.archive.name}",
        ])

    def test_retry_custom_and_cancel(self):
        self.install(answers=b"\n", FAIL_AT="1")
        self.assertTrue(all(s.startswith(RELEASES) for s in self.log.read_text().splitlines()))
        self.log.write_text("")
        self.install(answers=b"4\nhttp://invalid/\n4\nhttps://example.org/gh\n", FAIL_AT="1")
        self.assertTrue(self.log.read_text().splitlines()[-1].startswith("https://example.org/gh/" + RELEASES))
        self.log.write_text("")
        self.binary.write_text("old version")
        self.install(answers=b"5\n", FAIL_AT="1", success=False)
        self.assertEqual(len(self.log.read_text().splitlines()), 1)

    def test_archive_retry_keeps_the_official_checksum_and_pinned_version(self):
        result = self.install(answers=[(b"Choice: ", b"3\n")], FAIL_AT="3", TERM="xterm", NO_COLOR="1")
        screen = Screen(80, 24)
        self.read_completed_meter(screen, result.stderr, site="ghproxy.net")
        self.assertIn("Download timed out", screen.text())
        self.assertIn("[1] Retry GitHub directly (default)", screen.text())
        self.assertIn("Choice: 3", screen.text())
        self.assertEqual(self.log.with_suffix(".offsets").read_text(), "512\n")
        asset = f"{RELEASES}/download/{VERSION}/{self.archive.name}"
        self.assertEqual(self.log.read_text().splitlines(), [
            RELEASES + "/latest/download/version.txt",
            f"{RELEASES}/download/{VERSION}/{self.sums.name}",
            asset, "https://ghproxy.net/" + asset,
        ])

    def test_interrupted_resume_advances_offset_across_sources(self):
        self.install(answers=b"2\n1\n", FAIL_AT="3", RESUME="interrupted")
        self.assertEqual(self.log.with_suffix(".offsets").read_text(), "512\n768\n")
        self.assertEqual(len(self.log.read_text().splitlines()), 5)

    def test_next_install_resumes_after_cancel_or_unattended_failure(self):
        for answers in (b"5\n", None):
            with self.subTest(answers=answers):
                self.binary.write_text("old version")
                self.log.write_text("")
                result = self.install(answers=answers, FAIL_AT="3", success=False)
                self.assertNotIn(b"Download saved", result.stderr)
                part, = self.cache.iterdir()
                self.assertEqual(part.read_bytes(), self.archive.read_bytes()[:512])
                self.assertEqual(part.stat().st_mode & 0o777, 0o600)
                self.assertEqual(self.cache.stat().st_mode & 0o777, 0o700)
                result = self.install("--mirror", "https://example.org", VERSION,
                                      answers=b"" if answers is not None else None, TERM="xterm")
                if answers is None:
                    self.assertIn(b"Resuming at byte 512", result.stderr)
                else:
                    screen = Screen(80, 24)
                    self.read_completed_meter(screen, result.stderr, site="example.org")
                    self.assertEqual(screen.text().strip(), "")
                self.assertEqual(self.log.with_suffix(".offsets").read_text().splitlines()[-1], "512")
                self.assertEqual(self.log.read_text().splitlines()[-2:], [
                    f"{RELEASES}/download/{VERSION}/{self.sums.name}",
                    f"https://example.org/{RELEASES}/download/{VERSION}/{self.archive.name}",
                ])
                self.assertEqual(list(self.cache.iterdir()), [])

    def test_rechecks_release_digest_before_using_cached_prefix(self):
        self.install(FAIL_AT="3", success=False)
        self.package(binary=b"#!/bin/sh\necho v1.2.3\nexit 0\n")
        self.install()
        self.assertFalse(self.log.with_suffix(".offsets").exists())

    def test_user_cache_respects_xdg_and_rejects_writable_parent(self):
        base = self.root / "custom cache"
        self.install(FAIL_AT="3", success=False, XDG_CACHE_HOME=str(base))
        part, = (base / "lazyclash/installer").iterdir()
        self.assertFalse(self.cache.exists())
        base.chmod(0o777)
        result = self.install(XDG_CACHE_HOME=str(base))
        self.assertIn(b"temporary download", result.stderr)
        self.assertEqual(part.read_bytes(), self.archive.read_bytes()[:512])

    def test_cache_is_specific_to_linux_architecture(self):
        self.install(FAIL_AT="3", success=False)
        self.package("arm64")
        self.install(ARCH="arm64")
        self.assertFalse(self.log.with_suffix(".offsets").exists())

    def test_successful_upgrade_prunes_only_older_private_downloads(self):
        self.install(FAIL_AT="3", success=False)
        old, = self.cache.iterdir()

        def cached(version, arch="amd64", digest="a" * 64):
            return self.cache / f"lazyclash_{version}_linux_{arch}.gz.{digest}.part"

        older = [cached("v0.99.0"), cached("v1.9.100"), cached("v1.10.9"),
                 Path(str(cached("v0.2.0")).replace(".gz.", ".tar.gz."))]
        keep = [cached("v1.10.10"), cached("v1.10.11"), cached("v2.0.0"), cached("v1.0.0", "arm64"),
                cached("v01.0.0"), cached("v1.0.0", digest="invalid"), self.cache / "other.part"]
        for path in older + keep:
            path.write_bytes(b"partial")
            path.chmod(0o600)
        link = cached("v1.1.0")
        link.symlink_to(keep[0])
        alias = cached("v1.1.1")
        os.link(keep[1], alias)

        self.package(version="v1.10.10")
        self.marker.write_text("v1.10.10\n")
        self.install()
        self.assertFalse(old.exists())
        self.assertEqual(set(self.cache.iterdir()), set(keep + [link, alias]))

    def test_failed_upgrade_preserves_older_download(self):
        self.install(FAIL_AT="3", success=False)
        old, = self.cache.iterdir()
        self.package(version="v1.3.0", binary=b'#!/bin/sh\ntest "$1" = --version && echo v1.3.0\n')
        self.install("v1.3.0", success=False)
        self.assertTrue(old.exists())
        self.assertIn(b"Resuming at byte 512", self.install(VERSION).stderr)

    def test_complete_cache_does_not_request_archive(self):
        for answers, label in [(None, b"Found a complete cached archive."),
                               (b"", f"Using cached lazyclash {VERSION}".encode())]:
            with self.subTest(answers=answers):
                self.log.write_text("")
                self.binary.write_text("old version")
                self.install(FAIL_AT="3", success=False)
                part, = self.cache.iterdir()
                part.write_bytes(self.archive.read_bytes())
                self.log.write_text("")
                result = self.install(answers=answers)
                self.assertIn(label, result.stderr)
                if answers is not None:
                    self.assertNotIn(b"amd64", result.stderr)
                    screen = Screen(80, 24)
                    screen.feed(result.stderr)
                    self.assertEqual((screen.x, screen.y), (0, 0))
                    self.assertEqual(screen.text().strip(), "")
                self.assertEqual(len(self.log.read_text().splitlines()), 2)
                self.assertEqual(list(self.cache.iterdir()), [])

    def test_busy_cache_never_shares_a_writable_archive(self):
        self.install(FAIL_AT="3", success=False)
        part, = self.cache.iterdir()
        self.package(version="v1.3.0")
        fd = os.open(self.cache, os.O_RDONLY)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            before = part.read_bytes()
            for version in (VERSION, "v1.3.0"):
                result = self.install(version)
                self.assertIn(b"temporary download", result.stderr)
                self.assertEqual(part.read_bytes(), before)
        finally:
            os.close(fd)

    def test_never_writes_through_cache_links(self):
        self.install(FAIL_AT="3", success=False)
        part, = self.cache.iterdir()
        protected = self.home / "protected"
        protected.write_bytes(b"untouched")
        part.unlink()
        part.symlink_to(protected)
        result = self.install()
        self.assertIn(b"temporary download", result.stderr)
        self.assertEqual(protected.read_bytes(), b"untouched")
        self.assertTrue(part.is_symlink())

    def test_corrupt_cached_prefix_cannot_replace_installed_binary(self):
        self.install(FAIL_AT="3", success=False)
        part, = self.cache.iterdir()
        part.write_bytes(b"x" * 512)
        result = self.install(success=False)
        self.assertIn(b"SHA256 verification failed", result.stderr)
        self.assertEqual(list(self.cache.iterdir()), [])

    def test_unsupported_or_invalid_range_restarts_once_on_the_chosen_mirror(self):
        asset = f"https://gh-proxy.org/{RELEASES}/download/{VERSION}/{self.archive.name}"
        for response in ("ignored", "rejected", "wrong", "changed"):
            with self.subTest(response=response):
                self.log.write_text("")
                result = self.install(answers=b"2\n", FAIL_AT="3", RESUME=response)
                self.assertEqual(result.stderr.count(b"Restarting the download"), 1)
                self.assertEqual(self.log.read_text().splitlines()[3:], [asset, asset])

    def test_corrupt_resumed_archive_fails_original_checksum(self):
        result = self.install(answers=b"2\n", FAIL_AT="3", RESUME="corrupt", success=False)
        self.assertIn(b"SHA256 verification failed", result.stderr)
        self.assertEqual(len(self.log.read_text().splitlines()), 4)

    def test_failed_restart_keeps_the_longer_prefix_for_next_install(self):
        for response, received in (("ignored", 0), ("wrong", 128), ("rejected", 768)):
            with self.subTest(response=response, received=received):
                self.log.write_text("")
                self.binary.write_text("old version")
                self.install(answers=b"2\n5\n", FAIL_AT="3", RESUME=response,
                             FAIL_RESTART_AT_BYTES=str(received), success=False)
                part, = self.cache.iterdir()
                size = max(512, received)
                self.assertEqual(part.read_bytes(), self.archive.read_bytes()[:size])
                result = self.install()
                self.assertIn(f"Resuming at byte {size}".encode(), result.stderr)
                self.assertEqual(list(self.cache.iterdir()), [])

    def test_large_responses_fail_before_processing_or_installing(self):
        self.marker.write_bytes(VERSION.encode() + b"\n" * 200)
        self.assertIn(b"size limit", self.install(success=False).stderr)
        self.assertEqual(len(self.log.read_text().splitlines()), 1)
        self.sums.write_bytes(self.sums.read_bytes() + b"\n" * 65536)
        self.assertIn(b"size limit", self.install(VERSION, success=False).stderr)
        self.assertEqual(len(self.log.read_text().splitlines()), 2)
        self.package()
        result = self.install(VERSION, FAIL_AT="4", CURL_ERROR="63", success=False)
        self.assertIn(b"size limit", result.stderr)
        self.assertEqual(list(self.cache.iterdir()), [])

    def test_final_download_choice_reaches_installed_client(self):
        choice = self.log.with_suffix(".mirror")
        self.install(VERSION, LAZYCLASH_INSTALL_MIRROR="https://stale.example/")
        self.assertEqual(choice.read_text(), "\n")
        self.install("--mirror", "https://example.org/proxy", VERSION)
        self.assertEqual(choice.read_text(), "https://example.org/proxy/\n")
        self.log.write_text("")
        self.install(answers=b"3\n", FAIL_AT="1")
        self.assertEqual(choice.read_text(), "https://ghproxy.net/\n")

    def test_offline_github_and_explicit_mirror(self):
        self.install(answers=b"3\n", FAIL_AT="1", CURL_ERROR="22", HTTP_STATUS="503")
        self.assertIn("https://ghproxy.net/" + RELEASES, self.log.read_text())
        self.log.write_text("")
        self.install("--mirror", "https://example.org", VERSION, FAIL_AT="1")
        self.assertEqual(self.log.read_text().splitlines(), [
            f"{RELEASES}/download/{VERSION}/{self.sums.name}",
            f"https://example.org/{RELEASES}/download/{VERSION}/{self.sums.name}",
            f"https://example.org/{RELEASES}/download/{VERSION}/{self.archive.name}",
        ])

    def test_no_unrequested_mirror_or_prompt(self):
        for prefix in ("", "http://example.org", "https://user@host", "https://host/?a", "https://x\ny",
                       "https://example.org:0/", "https://example.org:65536/path"):
            self.install("--mirror", prefix, success=False)
        self.assertEqual(self.log.read_text(), "")
        for args, answers, error in [((), None, "28"), (("--non-interactive",), b"2\n", "28"),
                                     ((), b"2\n", "60"), ((), b"2\n", "22")]:
            self.log.write_text("")
            result = self.install(*args, answers=answers, FAIL_AT="1", CURL_ERROR=error,
                                  HTTP_STATUS="404", success=False)
            self.assertNotIn(b"Choice", result.stderr)
            self.assertEqual(len(self.log.read_text().splitlines()), 1)

    def test_bad_checksum_never_offers_a_mirror(self):
        self.archive.write_bytes(b"bad archive")
        for lang, error in [("en", "SHA256 verification failed"), ("zh-Hans", "SHA256 校验失败")]:
            with self.subTest(lang=lang):
                self.log.write_text("")
                result = self.install("--lang", lang, answers=b"", TERM="xterm", success=False)
                self.assertIn(error.encode(), result.stderr)
                screen = Screen(120, 24)
                screen.feed(result.stderr)
                title, meter, detail = screen.text().rstrip().splitlines()
                self.assertEqual(title, f"lazyclash {VERSION}")
                self.assertIn("100%", meter)
                self.assertIn(error, detail)
                self.assertEqual(result.stdout, b"")
                self.assertNotIn(b"[1]", result.stderr)
                self.assertEqual(len(self.log.read_text().splitlines()), 3)

    def test_unsupported_host_and_invalid_arguments_fail_before_download(self):
        for env in ({"OS": "Darwin"}, {"ARCH": "i686"}, {"HOME": "relative"}):
            self.install(success=False, **env)
        for args in [("",), ("v1.2.3/other",), ("v01.2.3",), (VERSION, VERSION)]:
            self.install(*args, success=False)
        self.assertEqual(self.log.read_text(), "")

    def test_no_stable_release_or_invalid_marker(self):
        self.marker.unlink()
        self.install(success=False)
        for marker in ("v1.0.0-rc.1", "v1.0.0\nother", "<html>404</html>"):
            self.marker.write_text(marker)
            self.install(success=False)
        self.assertNotIn("/releases/download/", self.log.read_text())

    def test_missing_or_ambiguous_checksum(self):
        valid = self.sums.read_text()
        for sums in ("", valid + valid, valid.replace(self.archive.name, "other.tar.gz")):
            self.sums.write_text(sums)
            self.install(success=False)

    def test_corrupted_or_missing_archive(self):
        with self.archive.open("ab") as f:
            f.write(b"corrupt")
        self.install(success=False)
        self.archive.unlink()
        self.install(success=False)

    def test_broken_binary_preserves_installed_client(self):
        self.package(binary=b"#!/bin/sh\nexit 1\n")
        self.install(success=False)

    def test_wrong_version_preserves_installed_client(self):
        self.package(binary=b"#!/bin/sh\necho v1.2.2\n")
        self.install(success=False)

    def test_failing_package_self_check_preserves_installed_client(self):
        self.package(binary=f'#!/bin/sh\ntest "$1" = --version && echo {VERSION}\n'.encode())
        self.install(success=False)
