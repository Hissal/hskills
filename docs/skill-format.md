# Skill format

What this repository asks of every skill under `skills/`. What a good skill says is in [Principles](principles.md), and how to write its description, references, modes and scripts is in [`writing-for-agents`](../skills/core/writing-for-agents/SKILL-MECHANICS.md). The [collection check](checks.md) enforces most of the rules here, and its messages say how to fix what it finds.

| When the skill | Also read |
|---|---|
| Is new, moved or renamed, or its frontmatter changes | [Collection files](collection-files.md): where to list it, and what to generate again |
| Cannot work without another skill | [Skill requirements](skill-requirements.md) |
| Belongs to a pack, is a guide, or needs knowledge only a pack has | [Packs and guides](packs.md) |
| Is copied from a source, or takes lines from one | [Copied skills](vendoring.md) |

## Skill folder

- A core skill is `skills/core/<skill>/` and a pack skill `skills/packs/<pack>/<skill>/`, with `SKILL.md` at its root. The folder name is the skill's callable name.
- The folder is what gets installed, by link or as part of a plugin, so everything the skill bundles lives inside it.
- Every text file is LF without a BOM: either one breaks frontmatter and shebangs on some Linux tools.

## Frontmatter

```yaml
name: example
description: "Use when: ..."
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/example"
```

- **`name`** matches the folder.
- **`when_to_use`** (optional) is further trigger text, and costs as much as the description.
- **`disable-model-invocation: true`** makes the skill user-invoked. Leave it out of a model-invoked skill.
- **`paths`** is never used. A plugin install ignores it, and a folder install hides the skill, a guide included, until the agent reads a matching file.
- **`metadata`** is one flat mapping whose values are strings, so quote a number or a boolean.
- **`agent-skills-sync.id`** never changes, whatever the skill is later called and wherever it moves, because installers and other skills find it by this ID. When `id-stability` warns about an ID you meant to retire, leave the warning.

### Harness gates

Codex ignores `disable-model-invocation`, and OpenCode lets its own key override it. So each skill also carries a gate for each of them, `agents/openai.yaml` and `opencode/autoinvoke` in `metadata`, [generated](collection-files.md#generated-files) from `disable-model-invocation`. Change only that key, then run the generator. Where the formats come from: [loading mechanics](../research/loading-mechanics.md) for Codex, the [OpenCode skill docs](https://github.com/anomalyco/opencode/blob/582c974ee362683f5dd5c7f9741cae207581c6b5/packages/web/src/content/docs/skills.mdx#L34-L96).

### Idle cost

Every session pays for the description of every model-invoked skill it has installed. The check prints an estimate for core and for each pack, and `idle-cost` warns above the limit in [`tripwires.js`](../scripts/check/tripwires.js). When it warns, cut something, or raise the limit on purpose.

## References

- Link every reference straight from `SKILL.md`, so none is reachable only through another one.
- Keep the body of `SKILL.md` within 500 lines. A reference over 100 lines opens with a contents list, before its first section: in-page links, or a list under a `Contents` heading.
- Name a bundled file with a relative Markdown link from the file that mentions it, such as `[detect](scripts/detect.js)`. The check reads a code span as a bundled file only when it starts with `./` or with a folder the skill has; any other may name a file of the user's project.
- A JSON schema is `<stem>.schema.json`, with its examples as JSON files in `<stem>-examples/` beside it. The check validates the examples with [`json-schema.js`](../scripts/check/json-schema.js); a keyword it lacks is added there, with a fixture, before a schema uses it.

## Portability

A skill works wherever it is installed: at user scope, in a project or from a plugin. It assumes no sibling folder and no checkout of this repository. What it needs from another skill it gets by loading that skill under its installed identity, never by reading a path, and it keeps no copy of that skill's rules. So every skill that writes to a stacked pull request goes through `pr`'s stack reference.

Its text also reads right for anyone who installs it. The Standards reviewer judges each of these in `skills/**`, even when a spec asks for the opposite:

- **No build history.** Leave out how the text came to be: old rule numbers, a predecessor's names, what a ticket changed. It changes nothing the agent does.
- **No copied lookups.** Leave out what an agent can find at run time, such as a harness's log paths or a tool's current flags. Say what to look up instead.
- **No names the installing agent cannot resolve.** It does not know what "the collection" is. Name a skill by its callable name or its `agent-skills-sync.id`, and this repository as `Hissal/hskills`, also in front of a path in it. This repository's own terms (core, pack, guide) are fine where they fit, with a short definition where the skill would leave one unclear. Never swap a fitting term for a generic one: "module" for "pack" makes the text wrong.

## Project facts and preferences

- A fact with a default is never missing: when the project states none, the owning skill's default holds.
- When a skill needs a fact that has no default, and the files linked from the `## Agent skills` block in `AGENTS.md` or `CLAUDE.md` do not give it, the skill tells the user to run `/setup-project`.
- A skill has no preference switches unless the owner decides on one, as for the [delegation policy](../skills/core/delegating/references/POLICY.md).
