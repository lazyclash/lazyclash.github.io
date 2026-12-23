---
title: Updates and removal
description: Upgrade lazyclash from v0.1.0, update Mihomo separately or remove the client using your original installation method.
---

lazyclash manages the instance. Mihomo handles the traffic. Each has its own version. Updating a profile or a proxy provider refreshes configuration or membership.

## Check both versions

Run `lazyclash --version` to see your client version. For **v0.1.0**, go straight to [the instructions for your installation channel](#update-the-client-by-channel).

The following commands check for client and core updates respectively. They contact the release servers without replacing files or restarting services.

```sh
lazyclash upgrade --check
lazyclash core upgrade --check
```

In the interface, click the name at the top of the sidebar to open **About** and press `U` to check the client. For Mihomo, open **Settings → Core Management → Core Version**. If a download fails, review the [resource download method](../settings/#general-preferences) under General Settings.

## Update the client by channel

Run `command -v lazyclash` to locate the program. Use the same installation channel for the update.

**Upgrading from v0.1.0?** The repository move can cause the old client’s update check to fail. If the online installer placed the client in `~/.local/bin`, rerun the [online installation command](../start/#install-lazyclash) as the same user. For other channels, follow the table below.

| Installation channel | How to update |
| --- | --- |
| Online installer, current user, v0.2.0 or later | Run `lazyclash upgrade`, review the version and confirm |
| Offline installer | [Download and verify the new archive](../start/#offline-installation) and run its `./install.sh` as the original user |
| npm | `npm install -g lazyclash@latest` |
| Homebrew | `brew upgrade --cask nelvko/tap/lazyclash` |
| Source | Update the checkout and run `make build` again |
| System-wide installation in `/usr/local/bin` | Ask the administrator to update it in place to avoid a second copy in your home directory |

Open a new terminal and run `lazyclash --version` to verify the installed version. After upgrading from v0.1.0, run `lazyclash upgrade --check` to confirm the client can reach the new repository.

**With GitHub acceleration, the client can only check for updates.** Mihomo upgrades are unaffected. For a stable build eligible for self-update, switch [Resource Downloads](../settings/#general-preferences) to Direct, Environment proxy or Custom proxy and check again. To use a direct connection just once, run the following command and review the version before confirming.

```sh
lazyclash upgrade --download-method direct
```

If self-update is unavailable, follow the instructions for your original channel or [verify a release archive](../start/#offline-installation). Never run a binary from your home directory with sudo.

## Upgrade or replace the core

| Action | Core was running | Core was stopped |
| --- | --- | --- |
| Confirm an available update with `lazyclash core upgrade` | Restarts and verifies the new version, interrupting connections | Stays stopped |
| Use `lazyclash core install` or change versions in Settings | Keeps the process alive until you restart it manually | Uses the new file on the next start |

Use `lazyclash core install --dry-run` to preview the install plan. To replace the core offline, select a local core in the version picker and enter the absolute path to a trusted Mihomo executable. Your configuration may still depend on remote resources. See [Installation and updates](../cli/#installation-and-updates) for examples.

If the installed and running versions differ, wait until you can interrupt connections before restarting. Use `lazyclash status` to check both versions and the control API. On failure, run `lazyclash doctor` and [troubleshoot startup](../troubleshoot/#the-core-will-not-start).

## Before removing the core

The steps below apply to v0.2.0 and later. On v0.1.0, run `lazyclash core stop` before uninstalling. If autostart is enabled, also run `lazyclash core disable`.

1. Run `lazyclash status` to confirm the instance. User and system instances are independent.
2. Turn off terminal and desktop proxies using this port and check for other clients. If you authorized user TUN, turn it off and [revoke access](../permissions/#enable-user-tun) if you want to remove the grant.
3. Choose **Uninstall Mihomo** under **Settings → Core Management → Core Version** or run `lazyclash core uninstall`. Check the instance before confirming. Active proxy connections will close.

Starting with v0.2.0, confirmation stops Mihomo and disables autostart for its service. It then removes the core, service registration and runtime settings for this instance. **Profiles, general settings and the lazyclash client stay in place.** Account-wide lingering is unchanged.

For non-interactive removal, use `lazyclash core uninstall --yes`. Without `--yes`, the command exits with status `2` before stopping or removing the core.

## Uninstall the client

Removing the lazyclash executable leaves instance data intact. To remove Mihomo too, [uninstall the core](#before-removing-the-core) first. If you’re switching installation channels, you can keep the core and profiles.

| Installation channel | How to remove the client |
| --- | --- |
| Online or offline installer | Check the path with `command -v lazyclash`. Remove only the installer’s `~/.local/bin/lazyclash` file. Ask the administrator to remove a system-wide copy in `/usr/local/bin/lazyclash` |
| npm | `npm uninstall -g lazyclash` |
| Homebrew | `brew uninstall --cask nelvko/tap/lazyclash` |
| Source | Remove the `./bin/lazyclash` executable from the build directory |
