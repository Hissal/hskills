# Research notes

Evidence that current docs, skills and hooks rest on. A note says what was read or measured on the date and versions at its top; the live text it supports says what to do. [How to write and remove a note](../docs/agents/research-rules.md).

Everything else that was researched, along with the install evidence, is in the tag [`archive/research-2027-01`](https://github.com/Hissal/hskills/tree/archive/research-2027-01/research). It shows what was known then, and many of its proposals were later decided otherwise.

## Harnesses

| Note | What it answers | What rests on it |
| --- | --- | --- |
| [loading-mechanics](loading-mechanics.md) | What Claude Code and Codex put in context at the start, and how each finds, scopes and hides skills and plugins | The [harness gates](../docs/skill-format.md#harness-gates) and the [trigger evaluator](../docs/trigger-evals.md) |
| [lazy-loading](lazy-loading.md) | Whether `paths:` skills and rules load late, when reading a linked skill needs permission, and what a silent hook costs | The `plugin-paths` and `guide-routes-paths` rules in the [skill format](../docs/skill-format.md), and [read permissions](../docs/user-install.md#read-permissions) |
| [context-audit-layers](context-audit-layers.md) | Where each harness documents every layer it loads | The tables in `context-audit`'s [LAYERS.md](../skills/core/context-audit/LAYERS.md), row by row |
| [guard-approval-portability](guard-approval-portability.md) | What a hook can deny, ask or allow in Claude Code, Codex and OpenCode | The [command guard](../hooks/command-guard/README.md)'s adapters, which deny and never ask |
| [child-waits-314](child-waits-314.md) | What the parent receives when a delegated agent ends its turn to wait | The waiting rule in [`delegating`](../skills/core/delegating/SKILL.md) |
| [skill-mentions-389](skill-mentions-389.md) | When `$name` in delivered text loads a skill | The mention rules in [`delegating`](../skills/core/delegating/SKILL.md) and [`writing-for-agents`](../skills/core/writing-for-agents/SKILL-MECHANICS.md) |
| [package-shipped-knowledge](package-shipped-knowledge.md) | How libraries ship skills and docs inside their packages, and which of those follow the installed version | What `setup-project` looks for in dependencies and how it delivers it: [recommendations](../skills/core/setup-project/references/recommendations.md) and [vendor sources](../skills/core/setup-project/references/vendor-sources.md) |

## Unity

| Note | What it answers | What rests on it |
| --- | --- | --- |
| [unity-assemblies](unity-assemblies.md) | Which assembly code lands in, what reaches a build, and the order of lifecycle callbacks | `unity-guide`'s [ASSEMBLIES.md](../skills/packs/unity/unity-guide/references/ASSEMBLIES.md) and [LIFECYCLE.md](../skills/packs/unity/unity-guide/references/LIFECYCLE.md) |
| [unity-serialization](unity-serialization.md) | What Unity saves, and which renames and moves keep the data | `unity-guide`'s [SERIALIZATION.md](../skills/packs/unity/unity-guide/references/SERIALIZATION.md), and the only recorded check of its `SerializationScope` script |
| [unity-merging](unity-merging.md) | What UnityYAMLMerge does with each file type, and how to check a merged asset | The merge sections of [SERIALIZATION.md](../skills/packs/unity/unity-guide/references/SERIALIZATION.md) |
| [unity-testing](unity-testing.md) | What runs in EditMode and PlayMode tests, how filters match and what exit codes mean | [`unity-testing`](../skills/packs/unity/unity-testing/SKILL.md) |
| [unity-verification](unity-verification.md) | What the Unity CLI and a connected Editor report, and where a pass is misleading | [`unity-verification`](../skills/packs/unity/unity-verification/SKILL.md), above all [READING-RESULTS.md](../skills/packs/unity/unity-verification/references/READING-RESULTS.md) |
| [unity-debugging](unity-debugging.md) | Exact error messages, where logs go, and what each build option adds | [`unity-debugging`](../skills/packs/unity/unity-debugging/SKILL.md): [SYMPTOMS.md](../skills/packs/unity/unity-debugging/references/SYMPTOMS.md) and [LOGS-AND-PLAYERS.md](../skills/packs/unity/unity-debugging/references/LOGS-AND-PLAYERS.md) |
| [unity-prototyping](unity-prototyping.md) | How to keep a prototype out of builds and production code, and remove it cleanly | [`unity-prototyping`](../skills/packs/unity/unity-prototyping/SKILL.md) |
