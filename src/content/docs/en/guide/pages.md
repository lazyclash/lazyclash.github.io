---
title: Pages and data
description: Learn what each lazyclash page shows, changes and keeps in memory.
---

The TUI is organized around seven pages. Press `1`–`7`, or open the sidebar and choose a page. A page reads the current instance through its local control socket. Opening a page does not change the core configuration.

Open any of the sample pages in your browser and try the controls with the keyboard or mouse. These links use demo data only.

[1 Overview](../../#demo/1) [2 Proxies](../../#demo/2) [3 Profiles](../../#demo/3) [4 Connections](../../#demo/4) [5 Rules](../../#demo/5) [6 Logs](../../#demo/6) [7 Settings](../../#demo/7)

## Overview

Overview is the starting point for the current instance. It shows the Mihomo state, installed and running versions, selected profile, routing mode, proxy groups, traffic, active connections and the status of the terminal proxy, system proxy and TUN.

Use the Overview cards to start or stop Mihomo, switch routing modes, choose a proxy group, open settings and test site latency. To restart the core, choose **Settings → Core Management → Restart** or run `lazyclash core restart`. When the core is stopped, Overview still shows saved choices and indicates which actions require a running core.

## Proxies

Proxies lists the groups and members returned by Mihomo. A vertical marker identifies the member selected by the core. Selecting a member is available for `Selector` groups. `URLTest`, `Fallback` and `LoadBalance` groups keep their selection logic in Mihomo.

Use `/` to search groups, types, protocols or members. Press `t` to test the focused member and `T` to test every testable member in a group. The page also exposes proxy providers when the active configuration has them. Provider updates leave the saved profile source intact. See [Groups and nodes](../nodes/).

## Profiles

Profiles stores remote subscriptions and local Mihomo YAML files. Each profile keeps its source, validation state, traffic and expiry information when available. Select a profile to make it the active configuration, or open its settings to update, rename, remove or customize it.

[Profile overrides](../overrides/) let you add nodes, proxy groups and rules or merge a YAML fragment while keeping the source intact. Use [Settings](../settings/) for managed options such as the mixed port, LAN access and TUN. A profile that has not passed validation remains saved, but it cannot become the active configuration.

## Connections

Connections has **Active** and **Closed** views. Active connections come from Mihomo. lazyclash compares successive samples and keeps up to 500 recently observed closed records in memory for the current session.

Press `/` to search target, protocol, process, rule, proxy chain or connection ID. Use `s` to change the sort field and `S` to reverse it. Open a row for details. Closing one connection or all active connections requests a disconnect from Mihomo. The **Close all** action includes connections outside the current filter.

Press `p` to pause the displayed snapshot. Background sampling continues, and `p` returns to the latest data. Clearing closed history removes the local records and does not affect active connections.

## Rules

Rules shows the order returned by Mihomo. The page is read-only, so browsing and searching do not change routing. A `MATCH` rule means that the remaining traffic matched after earlier rules were checked.

Search by condition, type, target, displayed number or API index. Press `Enter` to expand a long rule. When a target is an available proxy group, open it to inspect that group and return to the original rule with its search and scroll position preserved.

The **Rule providers** panel shows provider metadata and lets you update sources that Mihomo marks as updateable. It shares the update queue with proxy providers.

## Logs

Logs follows the Mihomo event stream for the current session. It keeps up to 200 redacted records in memory. The cache is not written to disk and cannot restore events from before the current session.

Press `f` to pause the view, `/` to search, `l` to choose a log level and `v` to toggle wrapping. `End` returns to the newest record. `Ctrl+L` clears the local cache without stopping collection. If the stream drops, lazyclash reconnects with backoff. It does not change Mihomo's configured log level while you read the page.

## Settings

Settings is divided into General, Proxy Settings, Core Settings and Core Management. General stores the language, start page, theme, icon style, editor and download preferences. Proxy Settings controls terminal and system proxy integration, TUN and bypass rules. Core Settings controls ports, access, DNS, runtime behavior and resources. Core Management handles versions, service ownership, autostart and removal.

Settings belong to the selected instance. A user instance and a system instance have separate profiles, ports, service state and preferences. The [settings reference](../settings/) explains each group and the safety checks for changing a live listener or service.
