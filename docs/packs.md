# Packs and guides

For writing a pack skill or a guide, and for making a core skill ask the packs for something. By [ADR 0003](adr/0003-core-reaches-packs-through-the-pack-list.md), core names a need and never a pack.

## Packs

A pack is a named list of skills in [`collection.json`](collection-files.md#membership). It may be narrower than a domain, so that two people on one project can take different packs.

A pack builds on vendor skills, which the maker of a framework, service or tool publishes for its own product, and never duplicates them. It ships no generic way to drive a live game: each game project writes its own play route, which says how to reach a state, give input and read state back.

## Pack skills

A pack skill that layers its domain on a core skill, as `unity-testing` does on `testing`, adds to that skill and never replaces it. The core skill owns the process; the pack skill holds what differs in its domain.

- **Asked for knowledge**, it answers within the caller's job and does not start the core skill: a reviewer asking about test idioms stays a reviewer.
- **Doing the job**, it uses the core skill's process and adds its own layer once. Whichever of the two loads first, a running one is never restarted. When the core skill is user-invoked, the pack skill returns its exact invocation instead of starting it.
- It [requires](skill-requirements.md) its pack's guide.
- It asks another pack for knowledge through an extension point, as a core skill does.

## Extension points

An extension point is one sentence that names a need and asks the pack guides the project lists: "Ask the project's listed pack guides for this stack's test idioms and fixtures." It names no pack and no pack skill. Only `setup-project` and the core guide do that, and `core-names-pack` fails any other core skill that does.

The caller keeps its own job: a lookup never starts another workflow. When no guide answers, the caller carries on with its own process and says nothing.

[Core extension points](agents/core-extension-points.md) lists the needs core asks for.

## Guides

A guide recommends workflows and never runs them. It returns the exact invocation and leaves starting a user-invoked workflow to the human.

A pack has at most one guide, `<pack>-guide`, and needs one to answer an extension point. The guide is model-invoked, and its description carries the words extension points use: "when a skill asks the pack guides this project lists". A guide with a needs table that finds itself missing from the project's pack list says so once.

The core guide, `guide`, is user-invoked. Its main workflow routes stay in `SKILL.md`, and supporting routes sit in a reference grouped by need. `onboarding-guide` is the core guide made model-invoked, and is the onboarding pack's only skill. It is [generated](collection-files.md#generated-files), so edit the core guide instead; its own description is in [`guide.js`](../scripts/onboarding/guide.js).

### Needs tables

A guide that supplies knowledge has a needs table in the body of `SKILL.md`, where a lookup sees it at once. A guide without knowledge has only routes. The table's two columns are headed `Need` and `Target`. Each row leads a specific need to concrete knowledge, never to general advice, in one of these forms:

- a relative Markdown link to a file in the guide's own folder, with an anchor if it helps;
- `skill: <callable-name>`, a skill in the same pack, or a core skill when the guide is in core. The agent finds it among the installed skills, not by path;
- `vendor-guidance: <guidance the project selected>`, which names the source or the project's pointer to it. A bare external URL is not enough. The check cannot resolve this form, since the choice lies in the project.

### Routes

A pack's workflow routes live in `ROUTES.md` beside `SKILL.md`. Link it from `SKILL.md` with the instruction to load it **only when routes are requested**, so a knowledge lookup never pays for it. A pack with no user-invoked workflows has no such file.

Each route pairs a situation with the exact invocation the human can type, arguments included: "Diagnose a failing browser test", `/web-debug <failing test>`.
