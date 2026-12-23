---
title: Use a proxy
description: Enable a terminal or desktop proxy, verify a request with curl and find out why it still connects directly.
---

On a new installation, [set up Mihomo](../start/) first.

Choose where requests should enter Mihomo. Once the core is running, the app still has to send traffic to it.

| Scope | Option | How to verify |
| --- | --- | --- |
| Current Bash, Zsh or Fish shell | [Terminal proxy](#current-shell) | Run curl after the next prompt |
| Apps that follow Linux desktop settings | [System proxy](#desktop-apps) | Start a new connection and find the domain |
| New local connections that need interception | [TUN](../permissions/#tun) | Review the authorization scope and check actual status |

For a single app, you can also enter the proxy address shown in Overview directly in that app. See [Ports and access](../settings/#ports-and-access) for listener and authentication settings.

## Current shell

In an interactive Bash, Zsh or Fish shell, run:

```sh
lazyclash on
```

If the core is stopped, the command starts Mihomo before enabling the proxy in this shell. On first use, lazyclash may install Shell Integration. If you see a `source` command, run it in **the same shell**.

Wait for the next prompt before running `curl` or `lazyclash status`. Do not chain them as `lazyclash on && curl …`, because the second command keeps the old environment.

To start Mihomo without changing this shell’s proxy settings, run `lazyclash core start`.

[Try enabling the terminal proxy](../../#demo/shell)

You can also enable it in the interface:

1. Run `lazyclash` from an interactive Bash, Zsh or Fish shell.
2. Turn on **Terminal Proxy** under **Overview → Proxy Settings**. If Mihomo is stopped, choose **Start and enable**.
3. If activation is needed, choose **Copy and quit**, then paste and run the `source` command in the same shell.

![Overview with the Proxy Settings card. Terminal Proxy is independent of System Proxy.](../../../../assets/guides/proxy-en.png)

Over SSH, the switch affects only the current remote shell. Local terminals and other SSH sessions stay unchanged. Turn on **Settings → Proxy Settings → Terminal Proxy → Enable in new terminals** to enable the proxy in new interactive Bash, Zsh or Fish sessions when they load the shell integration.

### Turn off the shell proxy

In the current shell, run:

```sh
lazyclash off
```

This clears the proxy variables set by lazyclash. Mihomo keeps running for other terminals and apps. To stop the core as well, run `lazyclash off --stop`. This interrupts every terminal and app using the instance.

Proxy variables that existed before activation are not restored automatically. Manual changes made after activation are kept.

## Verify a request

Run this command in the same shell:

```sh
curl -sS -o /dev/null -w '%{remote_ip}:%{remote_port}\n' https://example.com
```

The default result is `127.0.0.1:7897`. If you changed the mixed port, expect that port instead.

This confirms curl reached the local listener. A rule with the target `DIRECT` still sends the request straight to the site from your machine.

**Overview → Exit IP** queries IPPure through the current route and shows the public address, location and available risk information observed by that service. If IPPure is unavailable, lazyclash tries `ipwho.is` for basic details. The lookup service and your destination may match different rules.

To see the route used by a request, open lazyclash in a second terminal and press `4` for **Connections**. Search for the domain and open its details. A short request can finish between samples.

## Desktop apps

In a supported local graphical session, turn on **System Proxy** under **Overview → Proxy Settings**. It affects new connections from apps that follow the current user’s desktop proxy settings. The switch is unavailable over SSH or under sudo. For remote commands, use the [terminal proxy](../ssh/#verify-the-remote-proxy).

If the switch is unavailable, check the following in a supported local session such as GNOME or KDE Plasma.

- Mihomo is running and the local control API is reachable.
- Any previous desktop proxy is off and the mixed port allows local SOCKS5 connections without authentication.

When you stop the core from the local desktop, lazyclash waits for the stop to succeed, then tries to restore the previous desktop settings. It restores them only if this instance still manages the proxy and the settings are unchanged. An SSH session cannot restore desktop settings directly. Reopen lazyclash on the local desktop and check the proxy status. After starting the core again, turn **System Proxy** back on if needed.

The terminal and system proxies share a mixed port and have independent switches. To change it, open **Settings → Core Settings → Ports & Access → Proxy Ports**.

**Shared rules** apply to both proxies. Expand **Terminal proxy only** or **System proxy only** to add hosts, domain suffixes, IPs or CIDRs for one proxy. Separate entries with commas or new lines, check the merged preview and save.

## Common questions

### Why does curl still connect directly?

Press `q` to return to the prompt, then run `lazyclash status` in the same shell.

- **Pending activation**: run the `source` command shown below the status.
- **Core stopped**: run `lazyclash on`.
- **Bypass all**: check `no_proxy`, `NO_PROXY` and the terminal bypass list for `*`.

You can also check the destination under **Settings → Proxy Settings → Bypass Rules → Terminal proxy only**.

### What if the port is in use?

Choose the free port suggested at startup, or open **Settings → Core Settings → Ports & Access** and enter another port. Update the proxy address in apps that use a fixed address.

### Does TUN affect other users?

User TUN handles new local connections from the authorized account. Host TUN requires explicit confirmation by root in the system instance and may affect other users and services. Only one scope can be active at a time. See [TUN authorization and revocation](../permissions/#tun).

If you still cannot connect, [run diagnostics](../shortcuts/#status-and-diagnostics) to check the core and control API.
