---
title: Settings reference
description: Configure the current lazyclash instance without editing generated files by hand.
---

Press `7` or choose **Settings** from the sidebar. The page keeps separate sections for client preferences, proxy integration, Mihomo configuration and core management. A change is saved only after its validation and, when needed, its safety review succeed.

## General preferences

General settings control lazyclash itself. You can choose the language, start page, light or dark theme, icon style and shortcut hints. The external editor is used for YAML editing. Leave it blank to try `$VISUAL`, `$EDITOR`, `nano`, `vi`, `nvim` and `vim` in that order.

**Advanced Settings** contains the default User-Agent and timeout for remote profile downloads. It also contains the URL and timeout used by manual proxy latency tests. A profile-specific User-Agent takes priority over the default. These values do not change Mihomo's health-check configuration.

The resource download method applies to Mihomo, GEO data and client update checks. Choose a direct connection, a GitHub accelerator or a specified proxy. A saved proxy URL can contain credentials for the current test, so avoid sharing screenshots of the dialog.

## Core configuration

Core Settings has three tabs. **Ports & Access** covers proxy listeners, user authentication, LAN access and the optional HTTP(S) control listener. **Connections & DNS** covers IPv6, DNS override, TCP concurrency, keep-alive and process matching. **Runtime & Resources** covers log level, ETag support, GEO updates, GEO loading mode and Fake-IP mapping cache.

Most settings are stored as managed values on top of the active profile. Applying another profile does not silently erase the instance's managed listener or access settings. The page reports whether a value is inherited from the profile or overridden by the instance.

## Ports and access

The proxy port is the mixed port used by the terminal and system proxy integrations. Set it to `0` to disable it. User authentication is shared by HTTP(S), SOCKS and mixed listeners. When authentication is enabled, the copied proxy address includes the selected username and password.

**Allow LAN** exposes the proxy listener on the saved bind address. A bind address of `*` listens on all interfaces. Source IP restrictions and user authentication can narrow access, but opening a listener on a LAN still exposes a service to other devices on that network.

The optional HTTP(S) listener exposes Mihomo's external control API. The local management socket remains available when this listener is disabled. Use a separate port for each listener and keep the API bound to a trusted address. Changes to an active external listener restart the managed core and interrupt active connections. Port and access changes are checked again at apply time, and a failed change restores the previous configuration.

## Connections and DNS

DNS Override applies one managed DNS block to every profile in the current instance. Turn it off to restore each profile's original DNS settings. IPv6 controls the core's IPv6 support. TUN requires IPv6 and can force it on while TUN is active.

TCP Concurrency lets Mihomo try resolved addresses in parallel. TCP Keep Alive periodically probes idle connections. Process Matching controls whether Mihomo looks up the local process behind a connection. Unified Delay changes how manual latency tests account for handshake time. ETag Support lets external resource requests skip unchanged downloads.

These options describe the value sent to Mihomo. They do not guarantee that a remote server supports IPv6, that a process can be identified or that a DNS response will be reachable from the selected route.

## Runtime and resources

Log Level controls the events Mihomo sends to the log stream. It does not change the number of records already kept by the Logs page. GEO auto-update downloads GEO files at the configured interval. The GEO loading mode trades memory use against the standard loading behavior.

Fake-IP mapping cache stores domain-to-Fake-IP mappings for reuse after a restart when the active profile uses Fake-IP. GEO update scheduling takes effect at the next core start. A resource download failure keeps the last usable file and reports the reason in the result.

## Proxy integration

Proxy Settings contains the terminal proxy, system proxy, TUN and bypass rules. The terminal proxy writes variables in the current Bash, Zsh or Fish session. The system proxy updates the supported desktop session. TUN handles new local connections according to the current instance scope.

Terminal and system proxy are independent switches. Bypass rules have a shared list plus terminal-specific and system-specific lists. Existing shell sessions update at their next prompt after a saved change. Manual connections must use the newly copied command or address.

TUN authorization is scoped to the user or system instance. A user instance handles new connections from the current account. The root system instance can handle the whole host after explicit confirmation. See [permissions and TUN](../permissions/).

## Downloads and updates

The same download method is used by the installation wizard and later resource updates. `lazyclash core install` installs Mihomo without changing the current service state. `lazyclash core upgrade` checks a reviewed release and asks before restarting an active service. The Settings page shows installed and running versions separately.

Client updates are separate from Mihomo updates. Open **About** and choose **Check for updates** to inspect a lazyclash release. Updating either component does not change saved profiles or general preferences.

## User and system instances

The user instance lives in the invoking user's data and service scope. The system instance is a separate root-managed service with its own data, settings and profile store. Running `sudo lazyclash` does not select or copy the user's instance.

Use the same scope for daily operations. Check the current scope in the page header or with `lazyclash status`. If a proxy, profile or TUN state appears to be missing, first confirm that the command and TUI are using the intended instance.
