---
title: Permissions and instances
description: Understand user and system instances, TUN scope and the permissions lazyclash needs.
---

The account that installs lazyclash determines the binary location. The account that runs it determines the instance. A regular user running `/usr/local/bin/lazyclash` still uses that user’s data. `sudo /usr/local/bin/lazyclash` opens root’s separate instance.

| | User instance | System instance |
| --- | --- | --- |
| Open | `lazyclash` | `sudo /usr/local/bin/lazyclash` |
| Data directory | `~/.local/share/` | `/var/lib/-mihomo` |
| Mihomo runs as | The current user | A dedicated non-root account |
| Local HTTP and SOCKS proxies | Supported | Supported |
| TUN | Authorized traffic from the current user | Local traffic across the host after explicit confirmation |

## User instance

- Regular proxy use, profiles and core updates need no sudo.
- Mihomo runs with regular user privileges. Profiles and settings stay under your home directory.
- HTTP and SOCKS proxies share the mixed port. The default is 7897 and listens on the local host.

A local proxy port is not isolated by user. Other accounts on the same host may connect to it. To restrict access, enable **User Authentication** under **Settings → Core Settings → Ports & Access**.

## System instance

`sudo /usr/local/bin/lazyclash` opens root’s own data and service. It does not read, copy or take over a regular user’s profiles and settings. Install the core and import a profile for the system instance separately.

- Both instances can run together when they use different ports.
- Mihomo runs as a dedicated non-login, non-root account.
- The root lazyclash process handles downloads, configuration and deployment. Install it in a protected location such as `/usr/local/bin` before using sudo.

## TUN

For a terminal or desktop app, use the [terminal or system proxy](../proxy/). Enable the virtual network interface only when you need to route new local connections from the current account.

### Enable user TUN

1. Run `lazyclash` and turn on **TUN Mode** under **Overview → Proxy Settings**.
2. Review the scope and choose **Install, authorize and enable**. If the helper already exists, choose **Authorize and enable**.
3. Complete the system sudo prompt and confirm the status in Overview.

The first authorization needs one sudo prompt. Later toggles, restarts and core updates reuse it. lazyclash does not read or save the sudo password. Confirm only when you trust the running build.

While TUN is active, the helper manages the interface, routes and filtering rules. It exits when TUN is turned off. The host needs dual-stack networking, `/dev/net/tun`, iproute2, nftables and pidfd support. Release builds fetch the matching checksum from GitHub and stop on a failed verification. Development builds have no official checksum, so use a trusted build.

Turning TUN off keeps the authorization. To remove it, open **Settings → Proxy Settings → TUN Mode** and choose **Revoke access**. Revoke access before uninstalling. A new installation needs authorization again.

### Enable host TUN as root

Run the protected installation:

```sh
sudo /usr/local/bin/lazyclash
```

Turn on **TUN Mode** under **Overview → Proxy Settings**. The confirmation explains that other accounts and system services may be affected. The dedicated Mihomo account keeps its original route. Only one instance can own TUN, so turn it off in the original instance before switching.

### Verify and troubleshoot

- With the core running, changes apply immediately. Turning TUN off can interrupt current connections.
- With the core stopped, the setting applies on the next start.
- An existing TUN, conflicting routes or firewall conntrack zones can block activation. Check other VPN and firewall settings first.
- Mihomo handles port 53 DNS requests that enter TUN. System DNS settings stay unchanged.
- `tun.enable` in a profile does not grant permission. If TUN is inactive, open its details and run `lazyclash doctor`.
