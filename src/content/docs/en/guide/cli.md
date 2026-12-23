---
title: Command-line reference
description: Manage the service, read JSON status and check the core and its local control API.
---

Run `lazyclash --help` for the command tree. The bare command opens the TUI when both standard input and output are terminals. Add `--lang auto`, `--lang en` or `--lang zh-Hans` to choose the interface language for that invocation.

## Automation commands

Read status without opening the interface. For the options on any command, append `--help`, as in `lazyclash core install --help`.

| Command | Purpose |
| --- | --- |
| `lazyclash status` | Print the current instance, Mihomo, proxy and TUN state. |
| `lazyclash status --json` | Print the same snapshot as JSON. |
| `lazyclash doctor` | Diagnose service, local control API and TUN problems. |
| `lazyclash --version` | Print the client version and exit. |
| `lazyclash about` | Show project information. An interactive terminal also opens the About screen. |
| `lazyclash completion bash` | Print a Bash completion script. Also accepts `zsh`, `fish` or `powershell`. |
| `lazyclash --help` | Show commands and global flags. |

A successful `status` means the snapshot was available. It can succeed even when the core is absent or stopped. For an exit-code check, see [Non-interactive use](#non-interactive-use).

## Terminal proxy

In an interactive Bash, Zsh or Fish shell, run `lazyclash on` to enable the terminal proxy for that shell. Mihomo starts automatically when it is stopped. Run `lazyclash off` to clear the variables managed by lazyclash. Use `lazyclash off --stop` when the same action should also stop Mihomo for the instance.

The command updates the shell at the next prompt through the installed integration. If the shell has not loaded the integration, lazyclash prints a `source` command. Run it in the same terminal before using the proxy. Commands in the same shell line after `lazyclash on` still see the old environment.

`on` and `off` toggle the proxy for this shell only. They leave the default for new terminals, the system proxy switch and the TUN preference unchanged. `off --stop` also stops the core, disconnecting every app using that instance.

## Core management

The `core` group manages Mihomo and its service.

| Command | Purpose |
| --- | --- |
| `lazyclash core start` | Start Mihomo for the current instance. |
| `lazyclash core stop` | Stop Mihomo and disconnect its clients. |
| `lazyclash core restart` | Restart Mihomo and disconnect its clients. |
| `lazyclash core enable` | Enable systemd autostart. User instances require [lingering](../background/#keep-running-after-logout) first. |
| `lazyclash core disable` | Disable systemd autostart. |

Starting or stopping the core preserves the shell proxy request, TUN preference and active profile. When you stop the core from the local desktop, lazyclash tries to restore the [previous desktop proxy settings](../proxy/#desktop-apps) after confirming the stop. If needed, turn the system proxy back on after starting the core again. The [built-in supervisor](../background/#who-runs-the-core) has no autostart switch.

## Installation and updates

`lazyclash core install` installs or replaces Mihomo without restarting a running service. Use `--core-version vX.Y.Z` for a specific stable release or `--bin` for a local file. These options are mutually exclusive. Add `--reinstall` to replace the same version.

Add `--dry-run` to preview the plan without installing or replacing the core. Preflight checks may still access the network and create lock or temporary files. With `--bin`, the check runs the supplied executable with `-v` to read its version. Use a trusted file.

For the first online Mihomo install, `lazyclash core install` uses saved download settings first. If none exist, it reuses the mirror selected when installing lazyclash. The options below apply only to this installation.

**Direct** works when your network can reach GitHub directly.

```sh
lazyclash core install --download-method direct
```

**Environment proxy** uses `HTTPS_PROXY` or `ALL_PROXY` and respects `NO_PROXY`.

```sh
lazyclash core install --download-method environment
```

**GitHub acceleration** requires a trusted [mirror URL](../start/#mirror-urls). Replace the example URL first.

```sh
lazyclash core install --download-method accelerated \
  --acceleration-prefix https://mirror.example/
```

**Custom proxy** requires a running proxy. Choose the matching protocol and substitute its listening address. Keep credentials out of shell history.

```sh
lazyclash core install --download-method proxy \
  --download-proxy http://127.0.0.1:8080
```

```sh
lazyclash core install --download-method proxy \
  --download-proxy socks5://127.0.0.1:1080
```

**Local install** requires the absolute path to your Mihomo executable.

```sh
lazyclash core install --bin "$HOME/bin/mihomo"
```

Use `lazyclash core upgrade --check` to query the installed and available versions. The `--channel alpha` option supports checks only. Run `lazyclash core upgrade --yes` in automation to confirm the upgrade and the restart of an active service. Without `--yes`, an interactive upgrade asks for confirmation. A stopped service remains stopped after the upgrade.

[Check your proxy and TUN settings](../updates/#before-removing-the-core) before running `lazyclash core uninstall`. After confirmation, lazyclash stops Mihomo, disables autostart and removes the core and service for this instance. Profiles and general settings are kept.

`lazyclash upgrade --check` queries the client version. When self-update is available, `lazyclash upgrade --yes` confirms client replacement. See [Updates and removal](../updates/).

## Status and diagnostics

Use `lazyclash status` first when a page reports an unexpected state. It shows the instance scope, service backend, installed and running versions, proxy address, control API state, active profile, routing mode, TUN state and terminal proxy state when those values are available.

Run `lazyclash doctor` if Mihomo fails to start, the local control API is unreachable, TUN authorization fails or a user service may stop after logout. For a service failure, [check the service for your instance](../troubleshoot/#the-core-will-not-start).

## Non-interactive use

With `jq` installed, extract only the fields you need. Keys are case-sensitive. Full snapshots can include profile names and network addresses. Keep them out of public logs.

```sh
lazyclash status --json | jq '{scope: .Capabilities.scope, active: .Service.Active, port: .MixedPort}'
```

This Bash check requires an installed, active core with no reported service or control API errors. It does not check reachability of any particular site.

```bash
set -o pipefail
lazyclash status --json | jq -e '
  .Installed and .Service.Active and
  (.ServiceError == "") and (.APIError == "")
' >/dev/null
```

`pipefail` propagates a failure earlier in the pipeline. `jq -e` exits with a nonzero status if the condition is false. To check the shell proxy as well, [make a separate request](../proxy/#verify-a-request).

The client returns `0` on success, `1` for a general execution error and `2` for incorrect usage. Use `--check` for unattended update checks. You cannot combine it with `--yes`.

Starting with v0.2.0, scripts must run `lazyclash core uninstall --yes` (or use `-y`) to remove the core. Piping `y` alone exits with status `2` and leaves the core and autostart unchanged.

All commands operate on the current instance. A command run with `sudo` uses the independent system instance and does not read the invoking user's profiles or preferences. Use `--help` on the exact command to see its flags and current defaults.
