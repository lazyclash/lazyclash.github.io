---
title: Permissions and instances
description: Understand user and system instances, TUN scope and the permissions lazyclash needs.
---

The account that installs lazyclash determines the binary location. The account that runs it determines the instance. A regular user running `/usr/local/bin/lazyclash` still uses that user’s data. `sudo /usr/local/bin/lazyclash` opens root’s separate instance.

| Property | User instance | System instance |
| --- | --- | --- |
| Open | `lazyclash` | `sudo /usr/local/bin/lazyclash` |
| Default data directory | `~/.local/share/lazyclash` | `/var/lib/lazyclash/lazyclash-mihomo` |
| Mihomo runs as | The current user | A dedicated non-root account |
| Local HTTP and SOCKS proxies | Supported | Supported |
| TUN | Authorized traffic from the current user | Local traffic across the host after explicit confirmation |

Run `lazyclash status` in your usual terminal to check the instance, service name and supervisor. Check the instance first if the profiles or ports look unfamiliar.

## User instance

- Regular proxy use, profiles and core updates need no sudo.
- Mihomo runs with regular user privileges. Profiles and settings default to your home directory. If `XDG_DATA_HOME` is an absolute path, the data directory is `$XDG_DATA_HOME/lazyclash`.
- HTTP and SOCKS proxies share the mixed port. The default is 7897 and listens on the local host.

A local proxy port is not isolated by user. Other accounts on the same host may connect to it. To restrict access, enable **User Authentication** under **Settings → Core Settings → Ports & Access**.

## System instance

`sudo /usr/local/bin/lazyclash` opens root’s own data and service. It does not read, copy or take over a regular user’s profiles and settings. Install the core and import a profile for the system instance separately.

- Both instances can run together when they use different ports.
- Mihomo runs as a dedicated non-login, non-root account.
- The root lazyclash process handles downloads, configuration and deployment. Install it in a protected location such as `/usr/local/bin` before using sudo.

## TUN

Choose the scope for the programs you want to proxy. Desktop apps that follow desktop settings can also use the [system proxy](../proxy/#desktop-apps).

| Method | Scope | Access |
| --- | --- | --- |
| [Shell proxy](../proxy/#current-shell) | Programs in this shell that honor proxy environment variables | No sudo |
| [User TUN](#enable-user-tun) | Processes under the same Linux user ID (UID), including other SSH sessions and background jobs | One-time sudo authorization |
| [Host TUN](#enable-host-tun-as-root) | Includes other accounts and system services, excluding the dedicated Mihomo account | Root confirmation in the system instance |

If several people share a login, user TUN affects their sessions too. Run `lazyclash on` to enable the proxy in this shell alone.

Both TUN modes handle eligible new local connections in the current network namespace. Loopback, forwarded traffic and other namespaces are outside that scope. Requests reaching Mihomo can still match a direct rule.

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

Turn on **TUN Mode** under **Overview → Proxy Settings**. The confirmation explains that other accounts and system services may be affected. The dedicated Mihomo account keeps its original route. The system instance grants `CAP_NET_ADMIN` and `CAP_NET_RAW` to Mihomo only after you explicitly confirm and enable host TUN. Ordinary proxy use requires neither capability. Only one instance can own TUN, so turn it off in the original instance before switching.

### Verify and troubleshoot

- With the core running, changes apply immediately. Turning TUN off can interrupt current connections.
- With the core stopped, the setting applies on the next start.
- An existing TUN, conflicting routes or firewall conntrack zones can block activation. Check other VPN and firewall settings first.
- Mihomo handles port 53 DNS requests that enter TUN. System DNS settings stay unchanged.
- `tun.enable` in a profile does not grant permission. If TUN is inactive, open its details and run `lazyclash doctor`.
