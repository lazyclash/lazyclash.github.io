---
title: Settings reference
description: Find port, DNS, bypass, icon and download settings and see how changes affect the current instance.
---

Press `7` or choose **Settings** from the sidebar. The page keeps separate sections for client preferences, proxy integration, Mihomo configuration and core management. A change is saved only after its validation and, when needed, its safety review succeed.

| Goal | Where to start |
| --- | --- |
| Change language, theme, icons or test URL | [General preferences](#general-preferences) |
| Set the mixed port or limit LAN access | [Ports and access](#ports-and-access) |
| Use the same DNS across profiles | [Connections and DNS](#connections-and-dns) |
| Bypass the terminal proxy for a domain | [Proxy integration](#proxy-integration) |
| Route a request directly after it reaches Mihomo | [Profile overrides and rules](../overrides/) |
| Update the core or set up autostart | [Updates and removal](../updates/) · [Background services](../background/) |

## General preferences

General settings control lazyclash itself. You can choose the language, start page, light or dark theme, icon style and shortcut hints. The external editor is used for YAML editing. Leave it blank to try `$VISUAL`, `$EDITOR`, `nano`, `vi`, `nvim` and `vim` in that order.

**Advanced Settings** contains the default User-Agent and timeout for remote profile downloads. It also contains the URL and timeout used by manual proxy latency tests. A profile-specific User-Agent takes priority over the default. These values do not change Mihomo's health-check configuration.

**Settings → General → Resource Downloads** controls Mihomo installation and upgrades, default GEO file setup and client updates.

| Method | When to use it |
| --- | --- |
| Direct | Your network can reach the download source. |
| GitHub acceleration | Choose a trusted address from the [mirror URLs](../start/#mirror-urls) and paste it into **Acceleration URL**. |
| Environment proxy | You use variables such as `HTTPS_PROXY` or `ALL_PROXY`. This option appears when a proxy is detected or this method is already selected. |
| Custom proxy | Enter the address of a running HTTP(S) or SOCKS5 proxy. |

You can test a proxy URL containing credentials, but you cannot save it. The field may show the credentials during testing. Avoid sharing screenshots. For command examples, see [Installation and updates](../cli/#installation-and-updates).

## Core configuration

Core Settings has three tabs. **Ports & Access** covers proxy listeners, user authentication, LAN access and the optional HTTP(S) control listener. **Connections & DNS** covers IPv6, DNS override, TCP concurrency, keep-alive and process matching. **Runtime & Resources** covers log level, ETag support, GEO updates, GEO loading mode and Fake-IP mapping cache.

Most settings are stored as managed values on top of the active profile. Applying another profile does not silently erase the instance's managed listener or access settings. The page reports whether a value is inherited from the profile or overridden by the instance.

## Ports and access

The proxy port is the mixed port used by the terminal and system proxy integrations. Set it to `0` to disable it. User authentication is shared by HTTP(S), SOCKS and mixed listeners. When authentication is enabled, the copied proxy address includes the selected username and password.

**Allow LAN** exposes the proxy listener on the saved bind address. A bind address of `*` listens on all interfaces. Source IP restrictions and user authentication can narrow access, but opening a listener on a LAN still exposes a service to other devices on that network.

The optional HTTP(S) listener exposes Mihomo's external control API. The local management socket remains available when this listener is disabled. Use a separate port for each listener and keep the API bound to a trusted address. Changes to an active external listener restart the managed core and interrupt active connections. Port and access changes are checked again at apply time, and a failed change restores the previous configuration.

## Connections and DNS

To change DNS for one profile, use a [profile YAML override](../overrides/#use-a-yaml-override). To apply shared settings across this instance, open **DNS Override → Enable instance override**. This enables core DNS and gives priority to the enhanced mode, IPv6 resolution and upstream servers you specify. Unspecified options inherit the values merged from the source, global override and profile YAML override. Turn the instance override off and save to restore those merged values.

**Resolve IPv6 addresses** controls DNS resolution. The core’s IPv6 switch controls network connections. TUN forces both core IPv6 and DNS on while active.

TCP Concurrency lets Mihomo try resolved addresses in parallel. TCP Keep Alive periodically probes idle connections. Process Matching controls whether Mihomo looks up the local process behind a connection. Unified Delay changes how manual latency tests account for handshake time. ETag Support lets external resource requests skip unchanged downloads.

These options describe the value sent to Mihomo. They do not guarantee that a remote server supports IPv6, that a process can be identified or that a DNS response will be reachable from the selected route.

## Runtime and resources

Log Level controls the events Mihomo sends to the log stream. It does not change the number of records already kept by the Logs page. GEO auto-update downloads GEO files at the configured interval. The GEO loading mode trades memory use against the standard loading behavior.

The action under **Core Settings → Runtime & Resources → GEO Data** depends on the core state. Changes to the automatic update schedule take effect on the next core start.

- **Running** — Mihomo uses the sources and routing in its active configuration. **Resource Downloads** does not control these requests. If you stop waiting, the core may continue downloading.
- **Stopped** — lazyclash uses **Resource Downloads** to fetch missing files from default sources and skips custom sources. You can cancel the download.

If the active profile uses Fake-IP, enable the mapping cache to reuse domain-to-Fake-IP mappings after a restart.

## Proxy integration

Proxy Settings contains the terminal proxy, system proxy, TUN and bypass rules. The terminal proxy writes variables in the current Bash, Zsh or Fish session. The system proxy updates the supported desktop session. TUN handles new local connections according to the current instance scope.

Terminal and system proxy are independent switches. Bypass rules have a shared list plus terminal-specific and system-specific lists. Existing shell sessions update at their next prompt after a saved change. Manual connections must use the newly copied command or address.

TUN authorization is scoped to the user or system instance. A user instance handles new connections from the current account. The root system instance can handle the whole host after explicit confirmation. See [permissions and TUN](../permissions/).

## Downloads and updates

The first Mihomo install uses your saved download method. If you have no saved preference and installed lazyclash through a mirror, the installer uses that mirror once. The client ships without preset mirror URLs. Later downloads follow your saved settings.

`lazyclash core install` installs Mihomo without changing the current service state. `lazyclash core upgrade` checks a reviewed release and asks before restarting an active service. The Settings page shows installed and running versions separately.

Choose **Check for updates** in **About** to check the lazyclash version. On v0.2.0 or earlier, [update through your original channel](../updates/#update-the-client-by-channel) once. Clients with `.gz` support can upgrade through trusted HTTPS mirrors. HTTP mirrors only support checks. Both client and core updates preserve profiles and general preferences.

## User and system instances

The user instance lives in the invoking user's data and service scope. The system instance is a separate root-managed service with its own data, settings and profile store. Running `sudo lazyclash` does not select or copy the user's instance.

Use the same scope for daily operations. Check the current scope in the page header or with `lazyclash status`. If a proxy, profile or TUN state appears to be missing, first confirm that the command and TUI are using the intended instance.
