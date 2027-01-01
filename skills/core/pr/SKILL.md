---
name: pr
description: "Use when writing or updating a PR body, pushing to a PR, or merging one."
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/pr"
  opencode/autoinvoke: "true"
---

Done when the body follows this template, every result in it comes from evidence already gathered, every issue it delivers carries the link its state calls for, every gap is on the **Not done** line, every finding the floor guard left is in an entry under [Floor findings](#floor-findings), the **Risk** line names the current head, and every detail from a source more private than the PR is restated as [Private details](#private-details) sets. Writing or updating a body runs nothing but the reads under [Before a push](#before-a-push) and [risk scoring](#risk).

When the PR is part of a stack (the host has linked it into a native stack, its base is another open PR's head, or its head is another open PR's base), read [the stack reference](references/STACK.md) before writing, pushing or merging: how a lower PR is changed and the stack pushed, which PRs keep their checks after a restack, and how each PR links its tickets. Skip it and the PRs above a change go stale, or a push overwrites someone else's work.

## Before a push

Do both reads before every push, the first one included, and the first read before every body update too. Send the push only once their results are back: a read chained into the push's own command answers too late.

1. **The PR's state**, from the host, when the branch has a PR. A fetch does not show a merge. A merged or closed PR takes no more commits and no body update: put the new commits on a fresh branch from the current base, open a new PR that links the old one, and report that the old PR ended without them.
2. **The repository's visibility.** When it is more public than any source of the work, read every commit the push adds, its message and its whole diff, test strings, fixtures and comments included, for [private details](#private-details). Rewrite the commit that holds one: a later commit that removes it still publishes it, and a pushed commit stays readable by its hash after a force-push.

## Body

Use this template for writing the PR body, and when updating one:

```markdown
## Why

<one to three sentences on the problem or need, linking the issue>

## Summary

<diagram, diff-sketch, or tree>

## Evidence

- **Before:** <screenshot/output/failing test run>
  **After:** <screenshot/output/passing test run>

## Decisions

<only when you settled something the ticket left open, or built an owner decision you would have made differently: one entry for each>

- <what was open, or the owner decision>: <what was built>
  **Why:** <reason>
  **Alternatives:** <the options considered, or the one you prefer and why>

## Floor findings

<only when the floor guard left findings, one entry for each; deleted tests with the same cause may share one>

- `<rule>` `<location>`: <what you did>
  **Why:** <reason>
  **Alternative weighed:** <alternative>

## Merge Danger

**Door:** <one-way or two-way>

<optional: description>

**Blast Radius:** <one-word description>

<optional: potential ramifications of merge>

**Risk:** <1-4>/4 at <short head SHA>: <factors that set it>

**Not done:** <optional: what was left out or left unfixed, and what each needs from a human>

🤖 <model> in <harness>
```

## Sections

Skip all preambles and keep prose brief. Use the user's domain language from `GLOSSARY.md`.

### Why

One to three sentences on the problem or need, in glossary language, linking the issue as [Issue links](#issue-links) sets. No technical detail.

### Summary

Pick the smallest view that makes the key point clear.

- Show logic or an algorithm as pseudocode:

```text
on(save)
  if content is unchanged
    return cached result
  write new content
  return fresh result
```

- Show runtime control flow as a call tree:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

- Show UI structure as a component tree, including state and module boundaries that matter:

```text
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

- Show file responsibility or a broad refactor as a shallow file tree:

```text
src/
├── commands/       # parses user actions
├── sessions/       # owns session state
└── transport/      # sends API requests
```

- Show component interaction, control flow, or data flow with Mermaid:

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Daemon
    User->>UI: choose command
    UI->>Daemon: send expanded prompt
    Daemon-->>UI: stream result
```

- Use `diff` when the point is what changes and the surrounding shape already exists. Match the diff shape to the topic.

For a component change:

```diff
 <SessionPage>
   useSessionEvents()
   <SessionToolbar>
+    <RunSkillButton />
   <SessionTimeline>
+    <SkillResultCard />
```

For a file-layout change:

```diff
 src/
 ├── commands/
+│   └── show-me.ts       # expands the slash command
 ├── sessions/
-└── transport.ts
+└── transport/
+    ├── client.ts
+    └── stream.ts
```

For a call-tree or call-stack change:

```diff
 submitForm
   createSession
     persistPrompt
+    expandSkillMention
     launchAgent
-  navigateToSession
+  navigateToSession
+    subscribeToEvents
```

For a state or control-flow change:

```diff
 on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write new content
+  invalidate cache
```

- Show the whole block when most of it is new, when omitted context would hide ownership or order, or when the user needs a copyable target shape:

```ts
function expandSkill(command: string): string {
  const skillName = command.slice(1);
  return `use the ${skillName} skill`;
}
```

#### Guidance

Place each visual next to the short text it supports. Keep only the calls, files, props, states, and boundaries needed to answer the user's current question or the options to resolve the current discussion point.

You may use one of these, you may use several, it is unlikely you will use all of them. Use your judgement and don't overwhelm the user.

### Evidence

Concrete evidence that the change works. Show a before and after.

Take it only from evidence already gathered: this session's own runs, CI results, or a delegate's report naming the tree it ran on. Read the change and that evidence, and run nothing: no tests, no benchmarks, no `verifying`.

Screenshots are S-tier - when one exists and the change is visual.

Execution-based evidence is A-tier. Test results, console output. Show the exact test that now fails and passes, using pseudocode.

Report the evidence and its gaps. Never claim a result nobody observed, and that includes a claim in a commit message or a doc with no run behind it. Name the tree a result ran on when it is not the branch's head. A gap goes on the **Not done** line.

Ask the project's listed pack guides for capturing visual evidence and reading test results; use the answer to find and read what already exists, and carry on silently when none answers.

### Floor findings

Present only when the [risk-floor](#risk) output has `FINDING:` lines: one entry for each, holding its rule and location, what you did, why, and the alternative you weighed. Deleted tests with the same cause may share one entry, which gives that cause once and lists every location. This section is the one place a finding is written down. Match it to the output again on every new head.

### Merge Danger

Describe whether it's a one-way or two-way door. You can walk back through two-way doors, but not one-way doors. A PR that is cheap to roll back is lower risk. Changes that involve destructive actions or hard-to-reverse decisions are one-way doors.

The blast radius is the potential impact or scope of the changes introduced by this PR. Consider all possibilities. Examples are layout shift, breakages for consumers, mobile responsiveness, etc.

### Risk

Every body carries a risk level for its current head, scored by an agent other than the author, so a reviewer or automation can gate on it. Score it after the rest of the body is drafted, and again on every new head:

1. Run [risk-floor](scripts/risk-floor.py) with `--help` first, then with `--base` set to the PR's base branch. It needs python3 (python on Windows) and git. Its `floor:` is the lowest level the diff's paths, the project's own rules and its floor guard, which the script runs, allow.
2. Dispatch a fresh subagent on a small, fast model. Give it the absolute paths of the worktree and of [the scoring brief](references/RISK.md), the base and head, the risk-floor output, `Pack guides to ask:` with each guide the project's pack list names, and the body's **Door**, **Blast Radius** and **Not done** lines, and nothing of your own reasoning. It returns the **Risk** line.
3. Write that line into the body. Where the host has labels, set `risk:<n>` (creating it if missing) and remove every other `risk:` label.

Where you cannot dispatch a subagent, score it yourself by the brief and end the line with `(self-scored)`.

### Not done

One optional line: what was left out or left unfixed, evidence gaps included, each entry naming what it needs from a human. Leave it out when there is nothing to say. `implement-spec`, `verifying` and `receiving-review` write into it when running unattended, so when you update the body, keep each entry until evidence already gathered settles it.

### Issue links

Link every issue the PR delivers by the state of its work, decided afresh from evidence already gathered on every write, so the link moves both ways as the state changes. After a push, update the body when a link no longer matches.

- **`Closes #N`** (or the tracker's closing keyword): the issue's work is on the branch, and every criterion is verified or waits only on a check a human must make: a listening or visual check, a device run, a run needing access the agent lacks, human review or approval. That check goes on **Not done**; the link still closes.
- **`Refs #N`**: something on the issue is faulty or unfinished: a criterion that failed, is not built, or has a check an agent could run that has not passed; work not on the branch; an unfixed defect in the issue's work; a decision only the owner can make.

Give each closing issue its own keyword (`Closes #12, closes #13`); GitHub can skip issues that share one. After each post or edit of a PR into the default branch, read its `closingIssuesReferences` and fix the body until that list holds exactly the issues it closes.

A spec or parent issue closes only when every issue under it closes. A PR that never merges, such as a prototype, delivers nothing and only refs its issue. Before a merge, set every link by this rule and report each `Refs` and each human check still open.

### Private details

Before the first post and on every update, read the title and the whole body for secrets (tokens, keys, passwords, connection strings), personal paths, email addresses, internal hostnames, machine names, and anything from a source more private than the PR's repository: a private repo's name, its file and script names, its PR or issue numbers, SHAs, timestamps, thread titles or quotes. Remove each secret, restate private evidence in general terms ("seen 4 times across two projects"), and ask the user when that would change what the body says. GitHub keeps a body's edit history, so a detail removed after posting stays readable. The commits get the same read [before a push](#before-a-push).

### Footer

The body ends with `🤖 <model> in <harness>`, its only attribution.

- `<model>`: the most specific name you can find for the model writing the body (for example "Claude Opus 5.5", not "Claude"): a host's runtime note naming `gpt-6.1-sol` beats a harness prompt naming only `GPT-6`. When your context names only a model family, read the configured model from the harness's settings. Never guess it. With no model name anywhere, the footer is `🤖 <harness>`.
- `<harness>`: the harness you are running in (for example "Claude Code" or "Codex"), never the host app around it, such as T3 Code, even when the model's name came from that host's note.
