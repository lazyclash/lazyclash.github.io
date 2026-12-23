---
title: Using SSH
description: Open the interface remotely, verify requests on the server and check what survives a disconnect.
---

Suppose you log in from a laptop and want commands on a Linux server to use a proxy. Install lazyclash and Mihomo **on the server**. SSH displays the remote terminal while your laptop keeps its own network settings.

## Open the remote interface

The first time, log in normally. Replace `my-server` with your SSH host name or alias.

```sh
ssh my-server
```

Follow [Get started](../start/) on the server. On later visits, you can open the remote interface directly from your laptop to manage the core, profiles or nodes.

```sh
ssh -t my-server lazyclash
```

`-t` allocates a terminal for the interface. A non-interactive remote shell may skip your `PATH` settings. If the command is missing, use the [install path](../start/#install-location-and-path) on the server. For example, if you installed to `~/.local/bin`, run:

```sh
ssh -t my-server '~/.local/bin/lazyclash'
```

Pressing `q` ends this SSH command. **Log in to an interactive shell first if you plan to run more programs on the server.**

## Verify the remote proxy

At the remote Bash, Zsh or Fish prompt, run the following command.

```sh
lazyclash on
```

If prompted, run the suggested `source` command in that remote shell. Wait for the prompt to return, then run the next command separately.

```sh
curl -sS -o /dev/null -w '%{remote_ip}:%{remote_port}\n' https://example.com
```

The default result is `127.0.0.1:7897`. That loopback address refers to the server. Other SSH sessions and apps on your laptop do not inherit this switch. Keep the commands on separate lines. [Check unexpected results](../proxy/#common-questions)

An SSH session cannot set your local desktop proxy. Ordinary remote terminal use requires no LAN listener, external controller port or host TUN.

## Check the service after disconnecting

After quitting with `q`, run `lazyclash status` on the server. You can also check from your laptop when you reconnect.

```sh
ssh my-server 'lazyclash status'
```

- **The core is running, but the new shell connects directly.** Proxy switches are per session. Run `lazyclash on` again or [enable it by default for new terminals](../proxy/#current-shell).
- **The core stopped after the last session closed on a systemd host.** Check [Keep running after logout](../background/#keep-running-after-logout).
- **The configuration looks different.** Check the login account. Using `sudo` opens the separate [system instance](../permissions/#system-instance).

## Adapt to the remote terminal

In a narrow window, use `1`–`7` to change pages, `Tab` to move focus and `Ctrl+T` to toggle shortcut hints. For missing icons, use basic icons or [configure Nerd Fonts](../start/#nerd-fonts) in the terminal on your laptop.

When you import a local profile, `~/config.yaml` is a file on the server. Check that the remote account can read it and keep it private from other users.
