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

The card shows the validation status and stays in place if validation fails or you cancel it.

- **Retry** checks the saved copy again without downloading the profile or rereading the local file.
- If the provider or local file has changed, choose **Update** from the card menu to fetch the latest configuration.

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
| View the runtime config | Choose `▤` in the page header |
| Delete a profile | Choose **Delete** in the menu and confirm |

**Runtime config** shows the YAML deployed to disk. When the core is stopped, this is what it will read on the next start. To review pending overrides, open [Configuration preview → Final config](../overrides/#review-the-diff-and-check-the-result). Redact subscription URLs and secrets before sharing.

Arrow keys move focus without switching profiles. Before switching, lazyclash asks Mihomo to validate the new configuration. The active marker moves only after validation succeeds. A running core reloads when possible. A stopped core stays stopped. If an update fails, the previous working version remains available.

When deleting the active profile, choose a replacement in the same dialog or continue without one. Traffic may connect directly when no profile is selected.

Updating a profile fetches its full configuration. To refresh only a proxy provider, open **Proxy Providers** in **Proxies**. See [Groups and nodes](../nodes/).

Usage and expiry values on a card come from the provider. They are blank for local files and when the provider omits them. lazyclash manages **Proxy Ports**, **Allow LAN**, **External Control (API)** and TUN locally. Those settings take precedence over the same fields in a profile.

## Hidden subscription URLs

Remote addresses stay hidden in profile settings until you click the address field or focus it and press `Enter`. Moving focus away hides the URL again.

If a name contains a URL or local path, cards, menus and notifications display a number instead. Profile settings still show the original name.

## Customize a profile with overrides

Press `m` on the profile card and choose **Override**. lazyclash reapplies saved changes to the new source after each update.

- To add or disable individual entries, choose **Rules**, **Proxy nodes** or **Proxy groups**. Paste share links under **Proxy nodes → Edit nodes**, or follow [Route a domain directly](../overrides/#route-a-domain-directly) to prepend a rule.
- To adjust DNS for one profile, use a [YAML override](../overrides/#use-a-yaml-override). For shared settings, check where the global override fits in the [override order](../overrides/#override-order).

**Saved** confirms that the changes were written. To check the running configuration, [review the diff and check the result](../overrides/#review-the-diff-and-check-the-result).

## Edit the source

**Edit** opens the full YAML. Press `Ctrl+S` to save. **Edit externally** uses the editor configured under **Settings → General → External Editor**. If the field is empty, lazyclash tries `$VISUAL`, `$EDITOR`, `nano`, `vi`, `nvim` and `vim` in order.

The next successful remote update replaces edits to the source. Put changes you want to keep in overrides.
