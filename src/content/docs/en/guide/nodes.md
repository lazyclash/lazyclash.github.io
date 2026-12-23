---
title: Groups and nodes
description: Find a manual selector, compare latency and verify which node a new connection uses.
---

Press `2` to open **Proxies**. A wide terminal can show several groups at once. In a narrow terminal, select a group in the directory and press `Enter` to see its members. A bar on the left marks the selected member. The arrow shows keyboard focus.

[Test and switch nodes in a sample group](../../#demo/nodes)

## Check the routing mode

Change modes in **Overview** or **Proxies**. The mode determines how a request finds its group. **Viewing a group leaves routing unchanged.**

| Mode | How new requests are routed |
| --- | --- |
| Rule | The first matching rule determines the target |
| Global | The selection in `GLOBAL` determines the exit |
| Direct | Requests go straight to their destination. Groups and nodes disappear but keep their selections |

To change the route for a specific site, check which rule the request matched in **Connections**. Changing an unrelated group may have no effect.

## Find a manual selector

In the group directory, press `/` and enter a node name, group name, protocol or type such as `Selector`. Press `Enter` to focus the first result. Confirm a member separately to select it. Searching inside a group limits matches to its members.

| Type | Who picks the exit |
| --- | --- |
| `Selector` | You choose a node or delegate the choice to another group |
| `URLTest` | Mihomo chooses based on automatic test results |
| `Fallback` | Mihomo tries available members in configuration order |
| `LoadBalance` | Mihomo distributes traffic. Different requests can use different nodes |

Take `PROXY → AUTO → Singapore 02`. Here `PROXY` is a manual selector and `AUTO` is automatic. In `PROXY`, clicking the body of the `AUTO` card selects that group. To inspect its members without selecting it, click the arrow in the lower right or press `o`. Press `Esc` to retrace your steps.

## Test and switch

1. Press `Shift+T` on a manual group header or click the lightning bolt. The test covers all eligible direct members, **including members hidden by a search**. Press again to cancel and keep completed results.
2. Press `s` to cycle through the original order, name and latency. Stop at `ms` or the gauge icon. Press `t` on a node to retest it individually.
3. Click a node, or use the arrow keys and press `Enter`. Wait for the selection bar to move to the new node. Press `f` to find the current member. Clear any search filter if it is missing.

Manual tests use the URL and timeout under **Settings → General Settings → Advanced Settings → Proxy Latency Test**. The reading measures response time to that target. It tells you little about download speed and does not change an automatic group’s selection.

## Verify the actual exit

Make a new request, press `4`, then `/` to search for the domain. Press `Enter` to focus a result and again to inspect it. Check the rule and the last hop in the chain. A long-lived connection may still use the previous node.

If a new connection uses another group, press `5` for **Rules**, locate the target and press `→` to open its group. Press `Backspace` to return. [Trace a connection in detail](../troubleshoot/#trace-a-connection)
