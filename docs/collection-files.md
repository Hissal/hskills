# Collection files

`collection.json` says which skills core and each pack hold. Most other lists of skills are generated.

## Membership

Every skill is listed in [`collection.json`](../collection.json) by its folder path, in `core` or in exactly one pack.

- A path is exactly `skills/core/<skill>` or `skills/packs/<pack>/<skill>`, with forward slashes and no slash at the end. Pack and skill folders are lowercase kebab-case, of letters and digits.
- A pack is never named `core`: that pack's plugin would take the name of the core plugin.
- `expensive` marks the [expensive workflows](../GLOSSARY.md), as each skill's own spec decides. It adds no membership. Such a skill is user-invoked, except `code-review` and `research`.
- What a skill requires stays in [its metadata](skill-requirements.md), never here.

## Generated files

Never edit these by hand. When several apply, run them from the top, then commit everything they wrote with the change.

| After you change | Run | It writes |
|---|---|---|
| `disable-model-invocation`, or add a skill | `node scripts/gates/write-gates.js` | The [harness gates](skill-format.md#harness-gates) of every skill |
| The core guide | `node scripts/onboarding/generate.js` | `onboarding-guide` |
| `vendor.lock.json` or a licence file | `node scripts/vendor/notice.js` | `NOTICE.md` in each [copied skill](vendoring.md) |
| `collection.json` or `version.txt` | `node scripts/plugins/generate.js` | The plugin manifests, the marketplace file and the release configuration |
| A skill's folder or frontmatter, or `vendor.lock.json` | `node scripts/catalog/generate.js` | [`docs/skills.md`](skills.md) for people, and `catalog.json` for [installers](project-install.md#release-inputs-and-lock-facts) and `setup-project` |

The check fails while any of them is stale, and names the command.

## Plugins

Core and each pack that has skills become a plugin, for Claude Code and for Codex, out of the same files a folder install uses. So each skill sits inside its plugin's folder, `skills/core` or `skills/packs/<pack>`.
