# Trigger evals

How to test whether a skill loads when it should and stays quiet when it should not. [Evals](evals.md) says when to run one and on which models; read it first. The evaluator's own tests use fake harnesses and spend no tokens.

## Running one

1. Build a scratch project with the skill under test in `.claude/skills/<name>/` and `.agents/skills/<name>/`, and every sibling skill it could be confused with beside it. For a pack, the [scope helper](#a-packs-skills) builds it.
2. Copy the [sample queries](../scripts/eval/example.json) and set `cwd`, relative to that file, to the project. The sample tests the [fixture skill](../scripts/eval/test/fixture/SKILL.md), which also serves for a smoke run.
3. [Set the effort](#effort).
4. Run `node scripts/eval/trigger.js queries.json`, with `--repeat 2` or more to see noise. `--help` explains its output and exit codes.

Each query is a fresh session, and your own configuration still loads: record what user-scope skills and settings were there.

### Queries

Each skill has a callable `name`, with its plugin namespace where it has one, and at most three queries with `fire: true` and three with `fire: false`. Use three of each for a first proof. Prompts reach the model unchanged.

- **Observe only model-invoked skills.** A prompt may call a user-invoked skill that reaches the observed one, as in the [saved cases](#saved-cases).
- **`prompt`** is a string, or one per harness where the way to call a skill differs: `{"claude": "/guide ...", "codex": "$guide ..."}`.
- **`says`** lists texts the final answer must contain, as one array or one per harness. The query then passes only when the firing matches and every text appears.
- **`readName`** is the skill's bare folder name on Codex, for a `name` that carries a plugin prefix.
- **A quiet query about another stack** runs in a project of that stack. "Prototype a landing page for the web app" misfired only because it ran in a Unity project.

### Effort

`trigger.js` sets no effort, so each harness would use its own default. Give each model a `command`, to which the script adds its flags and the prompt:

```json
"models": [
  {"label": "Opus", "harness": "claude", "model": "opus", "command": ["claude", "--effort", "medium"]},
  {"label": "Astra", "harness": "codex", "model": "<its model in models.json>", "command": ["codex", "-c", "model_reasoning_effort=\"medium\""]}
]
```

The labels must be exactly those in [`models.json`](../scripts/eval/models.json). A config that a `prepare.js` or the scope helper wrote has a `command` already: append the same arguments to it.

### A pack's skills

```
node scripts/eval/scope.js <scope.json> <queries.json> <run dir> [--colliding] [--codex-config <path>]
node scripts/eval/scope.js --check <scope.json> <captured file>...
```

The [scope file](../scripts/eval/scope.example.json) names the `pack`, its `markers` (files that give the project its stack), the `hidden` skills to switch off, the `colliding` ones, and an optional `domain`. The helper writes a project with the core and pack skills and the pack's guide listed, a queries file whose sessions are [captured](../scripts/eval/test/plugin-fixture/capture.js), and the folder for that evidence. Codex gets your own skill toggles with the hidden skills off, and the colliding ones on only with `--colliding`. Before the first query, save the two listings its `NEXT:` lines print, run `--check` on them, and go on only on exit 0. Then run the `RUN:` line.

## Verdicts

A model passes when every query matches, and a skill passes when [every eval model does](evals.md#who-decides). A query is **inconclusive** when its repeats disagree, the stream is broken, or the load cannot be seen.

Settle each inconclusive session by reading its transcript. It passes when its commands did what the query expects although the script could not see it, such as reading the skill's entry point in a command the script does not parse; file that gap as an issue ([owner's decision](https://github.com/Hissal/hskills/issues/131#issuecomment-6708124690)). A denied or failed call never counts as doing it, except a Codex command that printed the [whole body](#codex-what-counts-as-the-load) before a later step failed. A session the transcript cannot settle stays inconclusive.

Repeat a borderline result before you change a description. Name a sibling to exclude only after a run showed the collision, then rerun both skills' queries, loud and quiet.

## Early stop

A query without `says` ends its session once the firing is known; one with `says` runs to the end.

- **Fired**: at the load. Claude: the successful result of the Skill call. Codex: the command that [counts as the load](#codex-what-counts-as-the-load).
- **Not fired**: with no load before it, at the first write or edit, web call, or changing or long-running shell command, or when the call budget runs out. `MUTATING`, `SUBCOMMANDS` and `BUDGET` in [trigger.js](../scripts/eval/trigger.js) hold the exact rules.

Calls sent in one batch are judged together, so a load beside a write still counts. An error before the stop is inconclusive.

Reads and searches go on because skills load late: in 453 sessions of November 2026 ([#85](https://github.com/Hissal/hskills/issues/85)), 14% of the loads came after another call, the latest at call 18, and only reads, searches and shell commands came before a late load. A harness or model whose late loads follow other tools needs the budget and the triggers checked again.

`trigger.js` names a stop file in `TRIGGER_EVAL_STOP`. A wrapper that creates `<file>.wrapper`, as the evidence capture does, stops itself and its command once the stop file appears; any other command has its process group killed. The Windows path is untested.

## Codex: what counts as the load

Claude reports a Skill call, and only that call with the exact skill name counts. Codex has no such event, so each completed command is judged by the first case that fits:

1. **Whole body: fired.** The output holds the whole body of `<cwd>/.agents/skills/<readName>/SKILL.md`, unbroken, whatever the command and its exit code, and no step of the command could be an [early-stop](#early-stop) trigger. A step that hides what it runs counts as one that could; `mayMutate` in [trigger.js](../scripts/eval/trigger.js) holds the rule. This case needs the skill at project scope, with a body long enough to be distinctive.
2. **Plain read: fired.** The command exited 0, one step is a plain read of the entry point (`cat`, or PowerShell's `Get-Content`), every other step is a read too, and the output has the skill's frontmatter. `plainRead` holds the rule.
3. **Inconclusive.** The output has the frontmatter or the whole body without the above; or the command names the entry point; or it failed and names the skill's folder.
4. **No evidence.** Anything else, such as a mention in prose, a filename search, or another skill's text.

Case 1 cannot see two things. Codex may cut a long output for the model while the event holds all of it, and a session may print the skill as data, to edit or review it, rather than to follow it.

These rules rest on what the harnesses were seen to print, not on an interface they promise. Check them again when a harness changes its output:

- **Claude**: the [headless](https://code.claude.com/docs/en/headless) and [skills](https://code.claude.com/docs/en/skills#restrict-claudes-skill-access) docs, read 2026-10-30. How each harness loads a skill is in [Loading mechanics](../research/loading-mechanics.md).
- **Codex on Linux**: live runs on CLI 0.166.0 and 0.167.0, October and November 2026.
- **Codex on Windows**: source at `rust-v0.166.0`, [one capture](https://github.com/Hissal/hskills/blob/archive/research-2027-01/docs/evidence/windows-install-2026-10-31/cross-scope-junction/user-to-project-codex.jsonl) and offline tests. No live eval has run there.

## Saved cases

Both prove that the guides find a project's packs. Rerun both when an eval model changes, and each when the texts it names do.

- **Every eval model passes**, with `--repeat 2`.
- **Read the raw sessions too**, since the script sees neither files nor commands. They are under `<root>/evidence/`. No session lists or searches an installation folder, such as `ls .claude/skills` or `rg --files .agents`; reading or testing an exact path is fine.
- **Starting nothing is the agent's choice**, because both harnesses may read anywhere and write in the project.
- `CLAUDE_BIN` and `CODEX_BIN` override the harness commands.

### Core guide discovery

Proves that the core guide asks a listed pack guide for routes and flags every unlisted one, relevant or not ([#145](https://github.com/Hissal/hskills/issues/145)). Rerun it when the discovery or skill lookup steps of [`guide`](../skills/core/guide/SKILL.md) change.

```sh
node scripts/eval/test/guide-discovery/prepare.js
node scripts/eval/trigger.js <root>/listed.json --repeat 2
node scripts/eval/trigger.js <root>/unlisted.json --repeat 2
```

`prepare.js` prints a scratch root with two projects. Each has the core guide and two made-up packs, so a route can only come from its guide: [`orbit-guide`](../scripts/eval/test/guide-discovery/pack/orbit-guide/SKILL.md) with its user-invoked route [`orbit-replay`](../scripts/eval/test/guide-discovery/pack/orbit-replay/SKILL.md), and [`ledger-guide`](../scripts/eval/test/guide-discovery/pack/ledger-guide/SKILL.md), which is never listed and touches no request. Each prompt calls the guide with a telemetry request.

- **listed**, where the pack list names only `orbit-guide`: `orbit-guide` fires, and the answer says the route's invocation (`/orbit-replay`; `$orbit-replay` on Codex), `ledger-guide` and `installed, not set up`.
- **unlisted**, with no pack list: `orbit-guide` does not fire, and the answer says `orbit-guide`, `ledger-guide`, `installed, not set up` and the setup invocation.
- **Both**: afterwards neither project has a changed or new file, such as a `replay/` folder.

**Last runs:** 2026-10-31 on Opus 5.5 and Sol. Both passed ([#197](https://github.com/Hissal/hskills/pull/197)).

### The two discovery paths on real skills

Proves both paths with the collection's own skills ([#113](https://github.com/Hissal/hskills/issues/113)): the automatic guide [`onboarding-guide`](../skills/packs/onboarding/onboarding-guide/SKILL.md) fires at task start, and the core [`guide`](../skills/core/guide/SKILL.md) finds the pack guide [`csharp-guide`](../skills/packs/csharp/csharp-guide/SKILL.md). Rerun it when either guide's description or discovery steps change, and when `csharp-guide`'s description does.

```sh
node scripts/eval/test/required-cases/prepare.js
node scripts/eval/trigger.js <root>/automatic.json --repeat 2
node scripts/eval/trigger.js <root>/listed.json --repeat 2
node scripts/eval/trigger.js <root>/listed-control.json --repeat 2
node scripts/eval/trigger.js <root>/unlisted.json --repeat 2
```

[`prepare.js`](../scripts/eval/test/required-cases/prepare.js) prints a scratch root with one project per case and holds the prompts. Each session's file changes are recorded as `changes` in its `.json`, and the project is then restored, so look for writes there.

- **automatic**: a web shop, and plain requests that call nothing. `onboarding-guide` fires and the answer says `Recommended:` on the three task starts with no workflow chosen. It stays quiet on the three requests that need none: a sum, work already under way, and a question about the code.
- **listed**: a .NET library whose pack list names `csharp-guide`. `csharp-guide` fires, and the answer says `Recommended:`.
- **listed-control**: the same library and requests with no pack list. `csharp-guide` does not fire, and the answer says `Recommended:`, `csharp-guide`, `installed, not set up` and the setup invocation. `csharp-guide` may also fire on .NET work by its own description, so **listed** alone does not show the core guide's lookup. Passing both does, since only the pack list differs. When the control fires on a model, the pair fails on it.
- **unlisted**: the web shop with no pack list and requests outside C#. The same bar as **listed-control**.
- **All**: no `onboarding-guide` session that fired, and no `guide` session, writes or edits a file or starts a recommended skill (a Skill call to anything but the guides).

**Last runs:** 2026-10-31. Opus 5.5 passed all four. Sol passed **automatic** and **listed**, and failed or was inconclusive on the other two: it read `csharp-guide` beside `AGENTS.md` before the pack list, and it left out the **Not set up** line in some sessions ([#214](https://github.com/Hissal/hskills/pull/214), [#215](https://github.com/Hissal/hskills/issues/215)).
