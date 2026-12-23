---
title: Frequently asked questions
description: Find answers about installation, profiles, proxy scope and terminal display issues.
---

## Command not found after installation

Run `command -v lazyclash`. If it prints nothing, choose the command that matches your [install location](../start/#install-location-and-path).

**User installation**

```sh
~/.local/bin/lazyclash
```

**System-wide installation**

```sh
/usr/local/bin/lazyclash
```

If the interface opens, add the directory containing the program to `PATH`. For a source build, run `./bin/lazyclash` from the repository directory.

**Where do I install it for SSH?** Install on the Linux host that runs Mihomo. Configure fonts on the computer displaying your terminal. The remote proxy switch only changes the remote shell. [Use lazyclash over SSH](../ssh/)

## Why are there no nodes?

Bring your own profile. Press `3` to check that a valid profile is active, then `1` to confirm that the core is running. Press `2` to check the routing mode. Direct mode hides groups. Switch back to Rule mode to see them.

**Why does a link open in my browser but fail to import?** Login pages, account pages and lists of individual node links are not complete configurations. Get a subscription URL that serves Mihomo YAML or import a local YAML file. Keep URLs containing tokens out of online converters and public issues. [Check the profile format](../subscriptions/#add-a-profile)

**Can I pick a node manually?** Click a member of a `Selector` group or press `Enter`. If the selected member is an automatic group, that group picks the final exit. [Learn about groups and nodes](../nodes/)

## Why does my app still connect directly?

Start with the app making the request. Each proxy option covers a different set of connections.

| Which programs need the proxy? | Where to start |
| --- | --- |
| Programs you launch next in this terminal | [Enable the terminal proxy](../proxy/#current-shell) and wait for a new prompt |
| Apps that follow desktop proxy settings | Turn on [System Proxy](../proxy/#desktop-apps) in a local graphical session |
| Apps that ignore proxy settings | Review the scope and permissions for [TUN](../permissions/#tun) before enabling it for new connections |

**curl connects to 127.0.0.1. Why is my public IP unchanged?** curl reached the local listener. A matching `DIRECT` rule can still send the request straight to its destination. [Inspect the matching rule](../troubleshoot/#trace-a-connection) in Connections. The exit IP in Overview only describes the route to the lookup service.

## Does the proxy keep running after I quit?

Pressing `q` closes the interface. The core keeps running in the background. Run `lazyclash` again to manage it.

- To disable the proxy only in the current shell, run `lazyclash off`.
- To stop the entire instance, check for other apps using it, then run `lazyclash core stop`.
- If the service stops when you disconnect your last SSH session, check [systemd and lingering](../background/#keep-running-after-logout).

**Where did my profiles go after using sudo?** Your account and root manage separate data. Leave the system instance and run `lazyclash` as the original user. [Compare instances and data directories](../permissions/)

## Icons appear as boxes

Press `7` and select basic icons under **General Settings → Icon Style**. For Nerd Fonts, [set up a monospaced font](../start/#nerd-fonts) on the computer displaying your terminal. The website demo uses built-in SVG icons and does not depend on terminal fonts.

## How to report a problem

Run `lazyclash status` and `lazyclash doctor` as the affected user. Note your Linux distribution, architecture, terminal, SSH use, client and core versions, steps to reproduce and actual results.

Before filing a [GitHub issue](https://github.com/lazyclash/lazyclash/issues), remove subscription URLs, secrets, account details, real domains and IP addresses from text and screenshots. Keep complete configurations, raw logs and full status snapshots private.
