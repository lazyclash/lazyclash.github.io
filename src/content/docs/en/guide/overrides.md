---
title: Profile overrides and rules
description: Route a domain directly, adjust DNS for one profile and check which changes still apply after an update.
---

## When to use overrides

The next successful update of a remote profile replaces any edits you made directly to its source. Save custom rules, nodes and DNS settings as overrides to keep them separate. lazyclash reapplies them to the new source after each update.

Press `3` for **Profiles**, focus the profile card, press `m` and choose **Override**. In a narrow terminal, press `Enter` to open a section and `Esc` to return to the list.

## Choose the scope

| Goal | Where to edit |
| --- | --- |
| [Route a domain directly](#route-a-domain-directly) or disable individual rules | Rules → Edit rules |
| Paste node share links | Proxy nodes → Edit nodes |
| Create a proxy group and choose its members | Proxy groups → Edit proxy groups |
| [Adjust DNS for one profile](#use-a-yaml-override) | YAML override → Edit |
| Share settings across profiles | Global override |
| Change the mixed port, LAN access or TUN | [Settings](../settings/) |

If a rule needs a new proxy group, save the nodes first, then the group that uses them, then the rule. Each editor saves its own changes.

## Override order

lazyclash starts with the profile source and applies changes in this order.

1. **Global YAML override** applies to all profiles and the built-in default configuration in this instance. You can also open **Global override** from the Profiles header.
2. **Profile YAML override** can replace values set by the global override.
3. **Node, proxy group and rule edits** add or disable entries in the merged lists.
4. **Instance settings and security policies** determine the final values of managed fields such as the mixed port, listening addresses and TUN.

For example, if the global override sets `dns.ipv6` to `true` and this profile sets it to `false`, the profile uses `false`. If you also turn on **Resolve IPv6 addresses** in the [instance DNS override](../settings/#connections-and-dns), the final value is `true`.

## Route a domain directly

In **Rule** mode, Mihomo checks rules from top to bottom. To route `example.com` and its subdomains directly while keeping other rules intact, add a rule at the beginning of the list.

1. Open **Override → Rules → Edit rules**.
2. On the **Form** tab, set **Rule type** to `DOMAIN-SUFFIX`, **Rule content** to `example.com` and **Policy** to `DIRECT`. Check the resulting [rule syntax](https://wiki.metacubex.one/en/config/rules/).

   ```text
   DOMAIN-SUFFIX,example.com,DIRECT
   ```

3. Choose **Prepend rules**. In the result list, check that the new rule comes before `MATCH` and any other rule that could match the request.
4. Choose **Save** to commit the draft. To route through a proxy group instead, replace `DIRECT` with the exact group name.

:::caution[Adding just one rule]
A one-item `rules` list in a YAML override replaces the entire list. Use **Edit rules** to preserve the other entries.
:::

## Use a YAML override

Suppose the profile already uses the core’s DNS resolver. You want to turn off IPv6 address resolution while keeping the existing upstream servers. Open **YAML override → Edit** and merge this example into the existing document. If it already has a `dns` section, set `ipv6` inside that section.

```yaml
dns:
  ipv6: false
```

After saving, make sure the override is enabled. Check `dns.ipv6` and `dns.nameserver` under **Configuration preview → Final config**. This change affects DNS resolution and leaves the top-level `ipv6` setting for network connections unchanged.

- **Mappings** merge recursively by key. The example updates only `dns.ipv6` and keeps fields such as `dns.nameserver`.
- **Lists** are replaced in full. Setting `dns.nameserver` replaces all upstream servers. An empty list (`[]`) clears them.
- **Scalar values** replace the previous value, such as changing `true` to `false`.

## Review the diff and check the result

Open **Configuration preview** and choose a view.

- **Diff → This subscription** compares the results before and after applying this profile’s YAML override and individual edits. The source, global override and instance settings stay fixed.
- **Diff → All changes** compares the source with the final configuration, including changes from the global override, defaults and instance settings.
- **Diagnostics** shows which override fields are controlled by instance settings or TUN. Start here if a value looks wrong.

After saving rules, nodes or groups, **Saved and applied** confirms that the running configuration changed. **Saved** only confirms the write. An inactive profile takes effect when selected. A stopped core reads the configuration on its next start. Edits that leave the final configuration unchanged, such as comments, need no reload.

To see the deployed configuration, open **Runtime config** from the Profiles header. Follow these steps to verify the direct rule.

1. Select the profile and make sure the core is running. Send a new request to `example.com` through the proxy.
2. Press `4` for **Connections**, then `/` to search for the domain.
3. Check both the matched rule and the `DIRECT` destination in [connection details](../troubleshoot/#trace-a-connection). Several rules can route traffic directly, so `DIRECT` alone doesn’t tell you which rule matched.

Previews and runtime configurations can contain secrets. Keep them private.

## After a profile update

lazyclash reapplies saved overrides and individual edits. If the result looks wrong, check **Configuration preview → Diagnostics**. If validation fails during an update, lazyclash keeps the last accepted profile.

- **A disabled rule reappeared.** lazyclash uses the full rule text to identify disabled entries. If the provider changed the rule or its target, review the new entry and disable it if needed.
- **A node or group you disabled disappeared upstream.** If its name is missing, lazyclash skips that edit and keeps the record.
- **An update reports a missing proxy group.** A custom rule that refers to an old group name can fail validation. Point it to a valid group or remove the custom rule, save and retry the update.

## Undo or fix a change

- To undo **a rule you added**, delete it from the result list in **Edit rules** and save.
- Deleting **a rule from the original list** disables it. Choose **Restore** and save to enable it again. Identical original rules are disabled or restored together.
- To pause **a YAML override**, choose **Disable**. You can enable it again later. Deleting the override or saving an empty document removes it.

If saving fails, keep the draft and read the error. Check for duplicate names, missing group members and invalid rule targets. Saving a global override also checks other profiles and the built-in default configuration. Look for the affected configuration in the error message.
