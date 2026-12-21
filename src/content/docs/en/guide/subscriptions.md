---
title: Manage profiles
description: Add, switch and update Mihomo profiles. Use overrides to keep changes to rules, nodes and proxy groups.
---

Press `3` for **Profiles**. Each card represents a complete Mihomo configuration from a subscription URL or a local YAML file. A vertical bar marks the active profile.

## Add a profile

1. Press `a` to focus the input.
2. Paste a subscription URL or enter a local YAML path. Absolute paths, relative paths and paths beginning with `~/` all work.
3. Press `Enter`.

Choose **New** when you need to set a name, description or download User-Agent during import.

The first profile that passes validation becomes active. Later imports are saved without changing the current selection.

lazyclash accepts complete Mihomo YAML and YAML wrapped in one layer of Base64. A web page, empty response or list of individual node links cannot be imported as a profile. You can paste individual links into the [node overrides](#customize-a-profile-with-overrides) for an existing profile.

After saving, the card shows the validation status. If Mihomo rejects the configuration, the card stays in place. Fix the source and choose **Retry**.

## Select, update or delete a profile

[Try switching profiles](../../#demo/profile)

![Profiles with Everyday.yaml active on the left and the unvalidated travel profile on the right](../../../../assets/guides/subscriptions-en.png)

| Task | Action |
| --- | --- |
| Switch profiles | Click a card, or focus it and press `m` → **Use** |
| Update a profile | Choose `↻` on its card or **Update** in its menu |
| Update every profile | Choose `↻` in the page header |
| Change the name, description or URL | Focus the card and press `Enter` for profile settings |
| Reorder cards | Drag the card title |
| Inspect the effective configuration | Choose `▤` in the page header |
| Delete a profile | Choose **Delete** in the menu and confirm |

Arrow keys move focus without switching profiles. Before switching, lazyclash asks Mihomo to validate the new configuration. The active marker moves only after validation succeeds. A running core reloads when possible. A stopped core stays stopped. If an update fails, the previous working version remains available.

When deleting the active profile, choose a replacement in the same dialog or continue without one. Traffic may connect directly when no profile is selected.

Usage and expiry values on a card come from the provider. They are blank for local files and when the provider omits them. lazyclash manages **Proxy Ports**, **Allow LAN**, **External Control (API)** and TUN locally. Those settings take precedence over the same fields in a profile.

## Hidden subscription URLs

Remote addresses stay hidden in profile settings until you click the address field or focus it and press `Enter`. Moving focus away hides the URL again.

If a name contains a URL or local path, cards, menus and notifications display a number instead. Profile settings still show the original name.

## Customize a profile with overrides

An update replaces the downloaded source. Save lasting changes as overrides so they apply again after each update. Press `m` on a card and open its overrides.

| Option | Purpose |
| --- | --- |
| Rules, nodes and proxy groups | Add or disable entries with a form, or paste node links directly |
| YAML override | Merge a YAML fragment into this profile |
| Global override | Apply a YAML fragment to every profile |
| Preview | Inspect the final configuration and its differences from the source |

YAML overrides merge mappings recursively and replace entire lists or scalar values. To add one rule, use the Rules form so the existing `rules` list stays intact.

When new entries reference each other, save nodes first, then proxy groups, then rules.

A confirmation that changes were saved and applied means the running configuration changed. If the message only confirms a save, the change takes effect when you start the core or select the profile again.

## Edit the source

**Edit** opens the full YAML. Press `Ctrl+S` to save. **Edit externally** uses the editor configured under **Settings → General → External Editor**. If the field is empty, lazyclash tries `$VISUAL`, `$EDITOR`, `nano`, `vi`, `nvim` and `vim` in order.

The next successful remote update replaces edits to the source. Put changes you want to keep in overrides.
