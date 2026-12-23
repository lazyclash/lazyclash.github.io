---
title: Shortcuts and CLI
description: Use keyboard shortcuts to browse pages, test nodes and inspect diagnostics. Manage Mihomo from the command line.
---

Use number keys to open pages. Move between controls with `Tab` and `Shift+Tab`, use the arrow keys to move, press `Enter` to confirm and `Esc` to go back. When editing text, press `Esc` before using page shortcuts.

Click the **lazyclash** logo at the top of the sidebar to see the client version and project link. On narrow screens, open the menu first. You can also press **A** with navigation focused. In **About**, press **Q** or `Esc` to return. Mihomo version and updates are under **Settings → Core Management → Core Version**.

## Page reference

| Key | Page | Common actions |
| --- | --- | --- |
| `1` | Overview | Start or stop the core, change routing mode and view Live Traffic |
| `2` | Proxies | `/` searches, `t` tests a node, `Shift+T` tests a group and `s` sorts |
| `3` | Profiles | `m` opens the menu and `Enter` opens profile settings |
| `4` | Connections | `/` searches, `p` pauses and `v` switches active or closed connections |
| `5` | Rules | `/` filters rules and `→` opens the target proxy group |
| `6` | Logs | `/` searches, `f` pauses or resumes and `End` goes to the latest entry |
| `7` | Settings | Configure ports, DNS, language and theme |

Scroll down in Overview with the mouse wheel or `PgDn`. Press `End` to jump to **Live Traffic**. The graph shows the last 60 seconds. Upload and download readings are current rates. Session totals reset when Mihomo restarts.

Before the first core installation, press `L` or click the language name in the bottom bar. If a text field has focus, press `Tab` to leave it first. After installation, use **Settings → General → Language**.

The `S` and `Z` shortcuts work only in **About** and the interactive views of `lazyclash about` and `lazyclash cat`. Press `S` to switch between day and night or `Z` to pet the cat. The `U` update check is available only when you open **About** from the dashboard.

Shortcut hints follow the focused control. Press `Ctrl+T` to hide or show the bottom bar, or toggle **Settings → General → Shortcut Hints**.

## Choose a node by latency

You can click a node in a manual group or test latency first.

[Try testing and switching nodes](../../#demo/nodes)

1. Press `2` for **Proxies**, then press `Shift+T` on a manual group of type `Selector`.
2. When the test finishes, press `s` to sort by latency. The button shows `ms`, or a speedometer with Nerd Fonts enabled.
3. Choose a node with the arrow keys and press `Enter`. Press `f` to locate the current node.

Set the test URL and per-node timeout under **Settings → General → Advanced Settings → Proxy Latency Test**.

![PROXY group results showing 38 ms for HK 02 and a timeout for SG 01](../../../../assets/guides/shortcuts-en.png)

## Status and diagnostics

After [installation](../start/), run `lazyclash` when it is in your `PATH`. Otherwise use `~/.local/bin/lazyclash` for a user install, `/usr/local/bin/lazyclash` for a system install or `./bin/lazyclash` from the project directory for a source build.

Choose one command for the task. Terminal proxy changes take effect at the next shell prompt.

| Task | Command |
| --- | --- |
| Enable the proxy in this shell | `lazyclash on` |
| Disable the proxy in this shell | `lazyclash off` |
| Check the core, profile and port | `lazyclash status` |
| [Read status in a script](../cli/#non-interactive-use) | `lazyclash status --json` |
| Diagnose the service and control API | `lazyclash doctor` |
| Check for Mihomo updates | `lazyclash core upgrade --check` |
| List all commands | `lazyclash --help` |

## Start and stop the core

Press `q` to leave the interface. The core keeps running. To stop it, choose **Stop** in Overview or run `lazyclash core stop`. Start it with `lazyclash core start`, or restart it with `lazyclash core restart`. Restarting interrupts current connections.
