---
title: Background services
description: Keep Mihomo running after you leave the interface, log out or disconnect SSH.
---

Pressing `q` leaves Mihomo running. Closing the terminal or disconnecting SSH can end your last login session and stop a systemd user service. Opening lazyclash again does not start a stopped core automatically.

These commands assume `lazyclash` is in your `PATH`. For a source build, use `./bin/lazyclash`.

## Who runs the core

| Host | Supervisor |
| --- | --- |
| Booted with systemd | Mihomo runs as a user service named `lazyclash-mihomo`. |
| No systemd | lazyclash runs `lazyclash-watch` alongside the core. The supervisor exits when you stop the core. |

The first core installation determines the supervisor. Both supervisors retry after an unexpected core exit.

## Keep running after logout

To start Mihomo before login, turn on **Start on Boot** under **Settings → Core Management**. If lingering is off, review the prompt, choose **Authorize and enable** and complete the system authentication.

Lingering lets user services keep running after logout or an SSH disconnect. Turning off Mihomo autostart does not turn off lingering. If you disable lingering separately, an enabled service usually waits until the next login to start.

To keep Mihomo running after logout without starting it at boot, enable lingering and start the core manually. Skip this step on hosts without systemd.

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
- After a manual stop, the core stays stopped until you start it again. With **Start on Boot** enabled, it starts at the next boot.
- **Start on Boot** requires systemd and does not change the current running state.
- If the setting reads **Autostart**, lingering is disabled or its state is unknown. Mihomo may wait until login.

## Check status

```sh
lazyclash status           # Core, terminal proxy, active profile and proxy address
lazyclash status --json    # The same information for scripts
lazyclash doctor           # Check the service and control API
```

If systemd starts the core unsuccessfully five times within a minute, it pauses retries. Fix the cause, clear the failed state and start it again.

```sh
systemctl --user reset-failed lazyclash-mihomo.service
lazyclash core start
```

## Uninstall the core

Stop the core and turn off **Start on Boot**. Run `lazyclash core uninstall`, or choose the uninstall option under **Settings → Core Management → Core Version**. This removes Mihomo, its service registration and runtime settings. Profiles and general settings stay in place.
