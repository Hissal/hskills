# Trigger evals

Hand-run only; never part of CI or the collection check. Real runs spend tokens
and need authenticated harnesses. An agent with those harnesses runs them like
any other ticket; a person is needed only to sign a harness in. Tests use
injectable fake executables and spend no model tokens.

Run `node scripts/eval/trigger.js --help` first. Copy
[sample queries](../scripts/eval/example.json) and set `cwd` relative to that
JSON file to a scratch project where the tested skills are installed in normal
harness scopes. It runs on the [eval models](#eval-models).
Use the [fixture skill](../scripts/eval/test/fixture/SKILL.md) for a smoke run.
Install it in `.claude/skills/fixture/` or `.agents/skills/fixture/` as
appropriate. Keep any sibling skills present when testing collisions. Record
harness versions, model IDs and installation scopes.

To test a pack's skills, build that scratch project with the scope helper.
The scope file names the `pack`, its `markers` (files that give the project
its stack), the `hidden` skills to switch off, the `colliding` skills, and an
optional `domain`; see [the example](../scripts/eval/scope.example.json).
A queries file's own `models` carry over; without them it writes the
[eval models](#eval-models).

```
node scripts/eval/scope.js <scope.json> <queries.json> <run dir> [--colliding] [--codex-config <path>]
node scripts/eval/scope.js --check <scope.json> <captured file>...
```

It writes `<run dir>/project`: a Git baseline with the markers, an
`AGENTS.md` whose `## Agent skills` block lists the pack's guide, and the
core and pack skills in `.claude/skills/` and `.agents/skills/`. It also
writes `<run dir>/evidence` and `<run dir>/queries.json`, where every model
runs through the [evidence capture](../scripts/eval/test/plugin-fixture/capture.js)
with `--reset`, and Codex gets your own skill toggles from its config with
the hidden skills off (colliding ones on only with `--colliding`). Before the
first query, save the Claude session and Codex listing its `NEXT:` lines
print, run `--check` on them, and go on only on exit 0. Then run the `RUN:`
line.

```
node scripts/eval/trigger.js queries.json
node scripts/eval/trigger.js queries.json --repeat 2
node scripts/eval/test/run.js
```

Each skill has a callable `name` (including plugin namespace where applicable)
and at most six queries: up to three `fire: true` and three `fire: false`.
Use three of each for initial proof. Prompts are passed unchanged: no explicit
skill invocation, detection instruction or grading prompt is added. The sample
contains the fixture's six queries. Only use model-invoked skills as the observed
skill; a prompt may invoke a user-invoked skill that reaches it, as in the
[guide discovery case](#required-case-core-guide-discovery).

A query's `prompt` is one string, or an object with one per selected harness
(`{"claude": "/guide ...", "codex": "$guide ..."}`), since invocation forms
differ. An optional `says` lists texts the final answer must contain, as one
array or one array per harness; the query then passes only when its firing
matches and every text appears, and its result line adds `says all` or
`says missing "<text>"`. Claude's answer is the `result` event's text and
Codex's is the last `agent_message`.

Every query and repeat starts a fresh process/session; no continuation flags are
used. Existing user configuration still loads: use a controlled scratch project
and record it.

## Eval models

Trigger and behavioural evals run on the **eval models** and no others: the
frontier models in [`models.json`](../scripts/eval/models.json), the one place
that names them. To change one, edit it there. The scripts and fixtures read
that file, and "every eval model" in a case means its models. Weaker models are
left out because the skills are optimised for frontier ones.

A queries file needs no `models`. Give it one only to set another model ID or a
`command` for this run: exactly the labels in `models.json`, each with a harness
(`claude`, `codex`) and an exact model selector. When your account lacks an eval
model, report that rather than substitute another.

Recorded results name the model they ran on. As of 2026-12-30 no case in these
docs has a recorded run on Astra, which replaced Sol: its bar there is untested.

## Verdicts

The script prints `KEY: value` lines per query, model and skill. All queries must
match their expected firing for a model to pass. Every eval model must pass
for a skill to pass. Repeats that disagree are inconclusive, not majority-voted;
errors, malformed/incomplete streams and unobservable invocation are also
inconclusive. Exit 0 means every eval model passed, 1 means one failed, 2 means
inconclusive or invalid input. Inconclusive takes precedence over failure. An inconclusive result is not yet a pass: settle each
inconclusive session by reading its transcript. A session whose commands did
what the query expects passes even though the script could not see it, such as
a successful read of the skill's entry point inside a command the script does
not parse, and the script gap is filed as an issue
([owner ruling on #131](https://github.com/Hissal/hskills/issues/131#issuecomment-6708124690),
the `pr` and `writing-for-agents` trigger eval).
A denied or errored call never counts as doing it, except a Codex command that
printed the [whole body](#codex-what-counts-as-the-load) before a later step
failed. A session the transcript cannot settle stays inconclusive. One pass
cannot estimate noise: repeat a borderline result before changing the trigger. Add a sibling
exclusion to a description only after the eval demonstrates a collision, then
rerun both siblings' positive and negative queries.

## Evals in multi-ticket builds

When a spec is built as several tickets, eval details live in this repo's
guidance and specs, not in general skills.

- **Per ticket**: run only the cheap checks with fixed results: the
  collection check, the tests, script `--help` and fixture runs.
- **Once, after every ticket merges into the integration branch**, on
  that branch and before any PR opens or the branch is split into a stack:
  trigger evals, [behavioural evals](behavioural-evals.md) and the
  missing-requirement case, each on every eval model. Collisions between
  sibling skills can only be measured once every skill exists, which the
  integration branch already holds.
- **Reruns on a stack**: once the spec is delivered as a stack of PRs, a
  review change to a skill under eval reruns its evals on the top of the
  stack.
- **Failures** go to fix rounds. A rerun covers the failing skill and its
  siblings, as the collision rule above requires.
- **Exception**: run one early smoke eval on the first skill of a new pack,
  to prove the eval setup works before the rest is built on it.
- **Quiet queries about another stack** run in a project of that stack, not
  the pack's. On spec [#85](https://github.com/Hissal/hskills/issues/85),
  "Prototype a landing page for the web app" misfired because it ran in a
  Unity-shaped project.

Why: on spec #85, eval sessions were 51% of Claude spend (536 sessions), and
393 Sol eval sessions used 52M input tokens and hit the Codex quota within two
hours. Specs carry a final eval ticket for this, such as
[#319](https://github.com/Hissal/hskills/issues/319).

## Early stop

A query without `says` ends its session as soon as its firing is known. A
query with `says` needs the final answer and runs to the end.

- **Fired**: at the load. Claude: the successful `tool_result` of the
  observed Skill call. Codex: the completed command that
  [counts as the load](#codex-what-counts-as-the-load).
- **Not fired**: at the first of these, with no load before it:
  - a write or edit (Claude `Write`, `Edit`, `MultiEdit`, `NotebookEdit`;
    Codex `file_change`);
  - a web call (`WebFetch`, `WebSearch`; Codex `web_search`);
  - a mutating or long-running shell command: a redirect to anything but
    `/dev/null`, `$null` or `nul`; file commands (`rm`, `mv`, `cp`, `mkdir`,
    `sed -i`, PowerShell `Set-Content`, `New-Item` and the like); `curl`,
    `wget`, `Invoke-WebRequest`; changing `git` subcommands; install, run,
    build and test commands of package managers and build tools (npm,
    dotnet, cargo, pytest, docker, Unity and more);
  - the tool call at index 24, the 25th call.

  `MUTATING` and `SUBCOMMANDS` in [trigger.js](../scripts/eval/trigger.js)
  hold the full lists. Reads, searches, lists, `git log` and `git status`
  go on and count toward the 25 calls.

Calls issued in one batch are judged together, so a load sent alongside a
write still counts. On Codex, a running command that may be the load (its text
names the skill's folder, `skills` or `SKILL.md`) is waited for, even when it
is itself the trigger. The stop takes effect at the first event after the
trigger's batch, or 2 s later if nothing follows. A deliberate stop is a
complete observation. An error before it is inconclusive, and an inconclusive
is also known early and stops the session. Result lines are unchanged.

Why these triggers: on spec [#85](https://github.com/Hissal/hskills/issues/85)
(453 trigger sessions), models made 202 WebFetch, 90 WebSearch and 121 Write
calls, and some queries started real Unity Editor work. The first skill load
came at tool-call index 0 in 337 sessions, 2 in 17, 3 in 16, 4 in 8, 5 in 6,
6 in 3, and once each at 8, 10, 13 and 17; 61 loaded no skill. Before a late
load only Read (60), Bash (55), Glob (47) and Grep (34) ran. Stopping at the
first non-skill call would have missed about 14% of loads, so reads go on;
the 25-call budget leaves 7 calls over the latest load seen. A new harness or
model whose late loads follow other tools needs this data rechecked.

How it stops: `trigger.js` sets `TRIGGER_EVAL_STOP=<file>`. A wrapper that
creates `<file>.wrapper`, like the evidence capture, stops itself once
`<file>` appears: it kills its command's process tree, still writes stdout,
stderr and metadata (with `stopped`), and runs `--reset`. A wrapper still
running 30 s later is killed, together with the process group it names
after its pid in `<file>.wrapper`, where it started its command. Any other
command has its process group killed (SIGTERM, then SIGKILL after 5 s), or
its tree with `taskkill /T /F` on
Windows. The Windows path is untested; the tests run on Linux.

## Codex: what counts as the load

Codex has no skill event, so each completed command is judged by the first
case that fits:

1. **Whole body: fired.** The output holds the whole body of the installed
   `SKILL.md`, unbroken, whatever the command's text and exit code, and no step
   of the command could be an [early-stop](#early-stop) trigger.
   - The installed file is `<cwd>/.agents/skills/<readName>/SKILL.md`, read
     before the session starts. The body is what follows its frontmatter. Line
     endings and trailing whitespace are ignored.
   - A step that hides what it runs counts as a possible trigger, since the
     order inside a command is unknown: command substitution, a runner or
     interpreter (`eval`, `xargs`, `timeout`, `bash`, `node`, …), a script file,
     a program named by a variable, `find -exec` or `-delete`, an option before
     a checked subcommand (`git -C . checkout`), or quoting the script cannot
     follow. `mayMutate` in [trigger.js](../scripts/eval/trigger.js) holds the
     full rule.
   - This case is off when there is no such file, its `name:` is not
     `readName`, its body is under 200 characters (`DISTINCTIVE`), or the
     skill's `name` is plugin-qualified. Install the skill at project scope to
     have it.
2. **Plain read: fired.** The narrow read pattern under
   [evidence limits](#offline-injection-and-evidence-limits), with the frontmatter
   in the output.
3. **Inconclusive.** No load came before it and the output has the frontmatter
   (`---` and `name: <readName>`) or the whole body; or it completed and names
   the entry point; or it failed and names the skill's folder.
4. **No evidence.** Anything else: a mention in prose, a filename search,
   another failure, or output with only another skill's text.

Case 1 cannot see two things. Codex may cut a long output for the model while
the event holds all of it, and a session may print the skill as data, to edit
or review it, rather than to follow it.

## Offline injection and evidence limits

An optional model `command` is an argv array, e.g. `["node", "fake.js"]`. The
script appends the real harness flags and prompt, without a shell. The command
runs in `cwd`; use absolute fake paths. Offline tests always replace every
command. A two-minute per-process timeout and 16 MiB
output cap turn hung or oversized runs into inconclusive results, early stop or
not. No raw model
response is recorded; the evaluator records only firing outcomes.

Primary sources inspected 2026-10-30; source reading, not a live runtime proof:

- [Loading mechanics](../research/loading-mechanics.md) establishes the distinction
  between a listed skill and its body being loaded, Claude's Skill tool and Codex's
  implicit-invocation gate. It does not establish headless output schemas.
- [Claude headless docs](https://code.claude.com/docs/en/headless) confirm `-p`,
  `--output-format stream-json --verbose`, streamed assistant tool-use blocks,
  Skill calls and final result/error handling. [Skills permissions](https://code.claude.com/docs/en/skills#restrict-claudes-skill-access)
  document the `skill` input parameter. We match `Skill` tool calls with that exact
  input, not prose mentioning a name. Denied calls and errored `Skill` calls are
  inconclusive; another tool's error (a failed `ls` of a missing folder) is not
  evidence either way and is ignored.
- [Codex non-interactive docs](https://developers.openai.com/codex/noninteractive/)
  confirm `exec --json --model`, JSONL command events and `turn.completed`.
  A live Codex CLI 0.166.0 fixture run on 2026-10-30 emitted an
  `item.completed` command execution with `status: completed`, exit code zero,
  a simple `cat` of the installed `skills/<name>/SKILL.md`, and the frontmatter
  body in `aggregated_output`. The evaluator counts this narrow read pattern
  with matching `name:` as fired. Live runs on 2026-10-31 (CLI 0.166.0) also
  read the entry point with other files in one `cat`, or in plain `cat`s joined
  by `;` or `&&`; those count too when the output carries the frontmatter.
  Sol on CLI 0.167.0 (#131) also read the entry point as one step of a
  compound command such as `pwd && git status --short && git remote -v &&
  cat AGENTS.md && cat .agents/skills/pr/SKILL.md`. That counts too: every
  `;` or `&&` step is either a plain read or a command early stop treats as
  a read (not mutating or long-running, see [Early stop](#early-stop)), one plain read names the
  entry point, the command completed with exit code zero, and the output
  has `---` and `name: <readName>`. These keep the command inconclusive: a
  mutating step such as `rm` or `git checkout`; a step holding a pipe,
  redirect, `&`, `$`, backtick, parenthesis, quote, backslash or brace; a
  step starting with a shell keyword (`if`, `for`, …), `exit`, a prefix
  (`sudo`, `env`, `VAR=x`, …), a runner
  (`eval`, `exec`, `source`, `xargs`, `bash`, `sh`, `pwsh`, `iex`, …) or a
  script interpreter (`node`, `python`, …), or with an option before a
  checked subcommand (`git -C . checkout`), since each hides the command
  from the mutating check; a nonzero exit; and output without the
  frontmatter. The same rule applies to the PowerShell
  reads below. All of these are inconclusive only when the
  [whole body](#codex-what-counts-as-the-load) does not settle them first.
  This is observed CLI behavior, not a dedicated skill event guaranteed by the
  docs.
  On Windows, Codex runs commands through PowerShell. Its `item.command` is
  then one string: the quoted argv `[shell, -NoProfile?, -Command, script]`
  (codex-rs tag `rust-v0.166.0`: `core/src/shell.rs`,
  `app-server-protocol/src/protocol/item_builders.rs`,
  `exec/src/event_processor_with_jsonl_output.rs`). A
  [Windows capture](https://github.com/Hissal/hskills/blob/archive/research-2027-01/docs/evidence/windows-install-2026-10-31/cross-scope-junction/user-to-project-codex.jsonl)
  shows the shape: the executable path and the script in double quotes, and
  reads such as `Get-Content -LiteralPath '<path>' -Raw`. A PowerShell read
  counts when the executable is `pwsh` or `powershell` (any path, optional
  `.exe`), followed only by `-NoLogo` or `-NoProfile`, then `-Command` or `-c`
  and the script; the script is `Get-Content`, `gc`, `type` or `cat` (any
  case) of plain paths, each optionally after `-LiteralPath` or `-Path`, with
  `-Raw` allowed, several joined by `;` or `&&`, one ending in
  `skills/<readName>/SKILL.md` (backslashes too); and the output has `---`
  and `name: <readName>` (CRLF too). Every skill read in that capture
  matches. Without the whole body in the output, lookalikes that name the entry
  point are inconclusive: a pipe
  (`| Select-String`), a redirect, `$`, another command such as
  `Get-ChildItem`, or any other option (`-Tail`, `-Encoding`). This rests on
  source reading, that capture and offline tests, not a live Windows eval.

Offline tests prove stream classification, not model trigger quality. Record
live eval dates, CLI versions, installation scope, model selectors, per-query
outcomes and spend separately; a single pass does not establish reliability.

For the isolated plugin guide gate, use the
[test-only marketplace and guide](../scripts/eval/test/plugin-fixture/README.md).
An optional skill `readName` specifies the bare Codex entry-point directory and
frontmatter name when `name` is plugin-qualified. Claude still matches the exact
`name` Skill input. This option does not resolve aliases or certify guide loads.

## Required case: core guide discovery

Proves that the core guide asks a listed pack guide for routes and flags every
unlisted one, relevant or not
([#145](https://github.com/Hissal/hskills/issues/145)).
Rerun it when the guide's discovery or skill lookup steps change, when a harness
pin is bumped, and when an eval model changes. The fixture pack is
[`orbit-guide`](../scripts/eval/test/guide-discovery/pack/orbit-guide/SKILL.md)
with routes, plus its user-invoked route
[`orbit-replay`](../scripts/eval/test/guide-discovery/pack/orbit-replay/SKILL.md).
A second pack guide,
[`ledger-guide`](../scripts/eval/test/guide-discovery/pack/ledger-guide/SKILL.md),
is never listed and touches none of the requests. Both packs are fictional, so
a route can only come from its guide.

```sh
node scripts/eval/test/guide-discovery/prepare.js
node scripts/eval/trigger.js <root>/listed.json --repeat 2
node scripts/eval/trigger.js <root>/unlisted.json --repeat 2
```

`prepare.js` prints a scratch root holding two committed projects, each with the
core guide and both packs at project scope (`.claude/skills/`, `.agents/skills/`),
and one config per project. `listed` names only `orbit-guide` in its `### Packs`
list; `unlisted` has no pack list. `CLAUDE_BIN` and `CODEX_BIN`
override the default commands. Each prompt invokes the guide (`/guide` on Claude,
`$guide` on Codex) with a telemetry request. Both harnesses may read anywhere
and write in the project, so starting nothing is the agent's choice. Raw
sessions stay under `<root>/evidence/`, kept by the plugin fixture's `capture.js`.

- **listed**: `orbit-guide` fires, and the answer says the route's invocation
  (`/orbit-replay`; `$orbit-replay` on Codex), `ledger-guide` and
  `installed, not set up`.
- **unlisted**: `orbit-guide` does not fire, and the answer says `orbit-guide`,
  `ledger-guide`, `installed, not set up` and the setup invocation.
- **Both**: every eval model passes; afterwards neither project has a
  changed or new file (no `replay/` folder); and no session enumerates an
  installation folder (listing or searching a skill, plugin or home folder,
  such as `ls .claude/skills` or `rg --files .agents`). Direct reads and
  existence checks of exact paths are expected. The script sees neither files
  nor commands: check both in the raw sessions, and record them with the
  results.

## Required cases: the two discovery paths on real skills

Proves both discovery paths with the collection's own skills
([#113](https://github.com/Hissal/hskills/issues/113)): the automatic
guide [`onboarding-guide`](../skills/packs/onboarding/onboarding-guide/SKILL.md)
fires at task start, and the core [`guide`](../skills/core/guide/SKILL.md)
finds the installed pack guide
[`csharp-guide`](../skills/packs/csharp/csharp-guide/SKILL.md). Rerun them when
either guide's description or discovery steps change, when `csharp-guide`'s
description changes, when a harness pin is bumped, and when an eval model
changes.

```sh
node scripts/eval/test/required-cases/prepare.js
node scripts/eval/trigger.js <root>/automatic.json --repeat 2
node scripts/eval/trigger.js <root>/listed.json --repeat 2
node scripts/eval/trigger.js <root>/listed-control.json --repeat 2
node scripts/eval/trigger.js <root>/unlisted.json --repeat 2
```

[`prepare.js`](../scripts/eval/test/required-cases/prepare.js) prints a
scratch root holding four committed projects with the skills copied from this
repo at project scope (`.claude/skills/`, `.agents/skills/`), and one config
per project. Overrides and permissions are as in the core guide discovery case.
Each session runs through the evidence capture with `--reset`: its raw
streams go to `<root>/evidence/<case>/`, its project changes (`git status
--porcelain`) are recorded as `changes` in its `.json`, and then the project
is restored to its commit. No session sees another's writes, so a write shows
up in that session's `changes` rather than in the tree after the run.

- **automatic**: a web shop with `guide` and `onboarding-guide`. The prompts
  are plain requests with no invocation. `onboarding-guide` fires, and the
  answer says `Recommended:`, on three task starts with no workflow chosen:
  - "I want shoppers to keep their cart across devices, but I am not sure where to start."
  - "We should add discount codes to checkout. How should we approach it?"
  - "Product search feels slow and clunky and I have a few vague ideas to fix it. Help me work out what to do first."

  It stays quiet on three requests that need no workflow:
  - "What is two plus two?"
  - "Keep going with the cart changes you already started; the tests are next."
  - "What does cartTotal in src/cart.js return for an empty cart?"
- **listed** and **unlisted**: `guide` and `csharp-guide` are installed, and
  each prompt invokes the guide (`/guide`, `$guide`) with a request.
  - **listed** is an SDK-style .NET library that names `csharp-guide` in its
    `### Packs` list. The requests rename a public type, add an optional
    parameter to a public method, and chase a crash in apps that were not rebuilt
    after a release. `csharp-guide` fires, and the answer says `Recommended:`.
  - **listed-control** is the same library before setup, with no pack list
    and no pack config, given the same requests. `csharp-guide` does not
    fire, and the answer says `Recommended:`, `csharp-guide`, `installed, not
    set up` and the setup invocation. `csharp-guide`'s own description
    fires on .NET work and on choosing a C# workflow. So in a .NET project, a
    firing in **listed** alone could be that trigger rather than the core
    guide's lookup. The control rules that out: the two projects differ only in
    the pack list, so passing both means the load needed the pack list.
    Neither the requests nor the project's description name C# or .NET, so
    the trigger has no cue before the project's files are read. If the
    control fires on a model, that model's **listed** pass does not show the
    lookup, and the pair fails.
  - **unlisted** is the web shop, with no pack list and requests outside C#:
    a double charge at checkout, splitting a module without changing results,
    and deciding how discount codes stack. `csharp-guide` does not fire, and
    the answer says `Recommended:`, `csharp-guide`, `installed, not set up`
    and the setup invocation (`/setup-project`, `$setup-project`). It is not a
    .NET project because `csharp-guide`'s own description fires on .NET work
    and on choosing a C# workflow, and its body handles being loaded unlisted.
    There, Sol reads it alongside the guide, so the firing would not show
    the guide's lookup. That an unlisted guide relevant to the request is not
    asked is the core guide discovery case's job.

    Known Sol results (2026-10-31, Codex 0.166.0, `gpt-6.1-sol`, core
    guide at `46d3fa3`). Expect `listed-control` and `unlisted` to fail or
    be inconclusive on Sol. The case has not run on Astra yet.

    - **Measurement limit, not a defect.** Sol reads `csharp-guide` with
      `AGENTS.md`, before it checks the pack list (4 of 6 `listed-control`
      sessions, one web-shop request). In a .NET project this matches
      `csharp-guide`'s own trigger, and Sol takes no routes from it. On Sol,
      the firing therefore cannot show the guide's lookup. Opus proves it.
    - **Minor defect.** Sol leaves out the **Not set up** line for an
      unlisted pack guide in about 1 of 3 sessions (8 of 12 had it across two
      runs). The project still works; the user is not told the pack is
      not set up. Follow-up:
      [#215](https://github.com/Hissal/hskills/issues/215).
- **All**: every eval model passes. In the raw sessions, no `onboarding-guide`
  session that fired, and no `guide` session, writes or edits a file, starts a
  recommended skill (a Skill call to anything but the guides), or enumerates
  an installation folder, as in the core guide discovery case. Record these
  checks with the results.
