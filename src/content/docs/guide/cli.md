---
title: Command-line reference
description: Use lazyclash from scripts, an interactive shell or a service manager.
---

Run `lazyclash --help` for the command tree. The bare command opens the TUI when both standard input and output are terminals. Add `--lang auto`, `--lang en` or `--lang zh-Hans` to choose the interface language for that invocation.

## Automation commands

These commands are useful in scripts and health checks.

| Command | Purpose |
| --- | --- |
| `lazyclash status` | Print the current instance, Mihomo, proxy and TUN state. |
| `lazyclash status --json` | Print the same snapshot as JSON. |
| `lazyclash doctor` | Diagnose service, local control API and TUN problems. |
| `lazyclash about` | Print client version and project information. |
| `lazyclash --help` | Show commands and global flags. |

`status` and `doctor` do not require an interactive TUI. Their output follows the selected language. A non-zero exit status indicates that the command could not complete or found a reported problem.

## Terminal proxy

In an interactive Bash, Zsh or Fish shell, run `lazyclash on` to enable the terminal proxy for that shell. Mihomo starts automatically when it is stopped. Run `lazyclash off` to clear the variables managed by lazyclash. Use `lazyclash off --stop` when the same action should also stop Mihomo for the instance.

The command updates the shell at the next prompt through the installed integration. If the shell has not loaded the integration, lazyclash prints a `source` command. Run it in the same terminal before using the proxy. Commands in the same shell line after `lazyclash on` still see the old environment.

`on` and `off` are session actions. They do not switch the system proxy, enable TUN or change the default for new terminals. Use the TUI's Proxy Settings page for those controls.

## Core management

The `core` group manages Mihomo and its service.

| Command | Purpose |
| --- | --- |
| `lazyclash core start` | Start Mihomo for the current instance. |
| `lazyclash core stop` | Stop Mihomo and disconnect its clients. |
| `lazyclash core restart` | Restart Mihomo and disconnect its clients. |
| `lazyclash core enable` | Enable systemd autostart when the scope supports it. |
| `lazyclash core disable` | Disable systemd autostart. |

Starting or stopping the core does not change the terminal proxy request, system proxy, TUN preference or selected profile. The built-in supervisor is used on hosts without systemd. Autostart is unavailable for that backend.

## Installation and updates

Use `lazyclash core install` to install or update Mihomo without restarting a running service. Add `--core-version vX.Y.Z` to choose a stable version, `--bin /absolute/path/to/mihomo` to install a local executable, or `--dry-run` to inspect the plan without writing files.

Use `lazyclash core upgrade --check` to query the installed and available versions. Run `lazyclash core upgrade --yes` in automation to confirm the upgrade and the restart of an active service. Without `--yes`, an interactive upgrade asks for confirmation. A stopped service remains stopped after the upgrade.

Use `lazyclash core uninstall` after stopping Mihomo and disabling autostart. Uninstall removes the core and its service registration for the current instance while keeping saved profiles and general preferences.

`lazyclash upgrade --check` and `lazyclash upgrade --yes` update the lazyclash client. This command is separate from `lazyclash core upgrade`.

## Status and diagnostics

Use `status` first when a page reports an unexpected state. It shows the instance scope, service backend, installed and running versions, proxy address, control API state, active profile, routing mode, TUN state and terminal proxy state when those values are available.

Use `doctor` when Mihomo is marked failed, the local control API cannot be reached, TUN authorization failed or a systemd user service may stop after logout. On a systemd host, inspect the service journal with the client account after `doctor` identifies a service failure.

## Non-interactive use

Commands that change a service or install files keep confirmation boundaries in non-interactive environments. Prefer `--check` for a read-only update query and `--yes` only when the restart or replacement is part of the intended automation.

All commands operate on the current instance. A command run with `sudo` uses the independent system instance and does not read the invoking user's profiles or preferences. Use `--help` on the exact command to see its flags and current defaults.
