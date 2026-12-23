---
title: Background services
description: Keep Mihomo running after you leave the interface, log out or disconnect SSH.
---

Pressing `q` leaves Mihomo running. Reopening lazyclash does not automatically start a stopped core. What happens when you close the terminal or disconnect SSH depends on the supervisor and instance.

Run `lazyclash status` to identify the instance and supervisor. Use the account that manages that instance throughout. For a source build, use `./bin/lazyclash`. Over SSH, [check the proxy in the new session](../ssh/#check-the-service-after-disconnecting).

## Who runs the core

| Supervisor | After the last logout | Start on boot |
| --- | --- | --- |
| systemd [user instance](../permissions/#user-instance) | The service may stop without lingering. | Enable both lingering and autostart to start before login. |
| systemd [system instance](../permissions/#system-instance) | The administrator can log out without stopping the service. | Supported without lingering. |
| Built-in `lazyclash-watch` | Runs independently, but host session cleanup can still stop it. | No autostart switch. Skip lingering. |

The first core install uses systemd on hosts booted with systemd and the built-in supervisor elsewhere. Both retry after unexpected core exits. If a systemd manager becomes unavailable, check the relevant service and login session. The client does not switch supervisors automatically.

## Keep running after logout

**These steps apply only to systemd user instances.** Run `loginctl show-user "$(id -un)" -p Linger` for the current account. `Linger=yes` allows all of its user services to keep running after logout. Disabling Mihomo autostart leaves lingering enabled.

- **Start at boot** — Turn on **Settings → Core Management → Start on Boot**. If lingering is off, choose **Authorize** and follow the system prompt. The CLI command `lazyclash core enable` requires lingering to be enabled first.
- **Keep running after logout only** — Leave autostart off, enable lingering with the command below and start the core manually.

```sh
loginctl enable-linger "$(id -un)"
```

## Stop, restart and autostart

| Action | In lazyclash | In a terminal |
| --- | --- | --- |
| Stop | **Overview → Stop** | `lazyclash core stop` |
| Start | **Overview → Start** | `lazyclash core start` |
| Restart | **Settings → Core Management → Restart** | `lazyclash core restart` |
| Start on Boot | **Settings → Core Management → Start on Boot** | `lazyclash core enable` or `lazyclash core disable` |

- Restarting interrupts current connections.
- A manual stop leaves autostart enabled if it was on. The core stays stopped until the next start.
- **Start on Boot** requires systemd. Toggling it leaves the current running state unchanged.
- For a user instance, **Autostart** means lingering is off or unknown. The core may wait until login to start.

## Check status

```sh
lazyclash status           # Core, terminal proxy, active profile and proxy address
lazyclash status --json    # The same information for scripts
lazyclash doctor           # Check the service and control API
```

The default systemd unit allows five start attempts per minute. If you reach the limit, [fix the startup issue](../troubleshoot/#the-core-will-not-start) before clearing the failed state and starting again. These examples use the default service name.

**User instance** — Run as the account that manages the instance.

```sh
systemctl --user reset-failed lazyclash-mihomo.service
lazyclash core start
```

**System instance** — Run as root using a trusted system installation path.

```sh
systemctl reset-failed lazyclash-mihomo.service
/usr/local/bin/lazyclash core start
```

**Built-in supervisor** — Skip `systemctl`. Run `lazyclash core start` after fixing the issue.

## Uninstall the core

[Check the instance and proxy settings](../updates/#before-removing-the-core) first. Choose **Uninstall Mihomo** under **Settings → Core Management → Core Version** or run `lazyclash core uninstall`.

Starting with v0.2.0, confirmation stops the core and disables autostart for its service. Profiles, general settings and account-wide lingering are preserved. Non-interactive removal requires `--yes`.
