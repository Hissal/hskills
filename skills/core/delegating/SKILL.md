---
name: delegating
description: Use before dispatching any subagent or delegated agent, or when choosing the model, harness or effort one runs on.
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/delegating"
  opencode/autoinvoke: "true"
---

# Delegating

One contract for every agent you start: who may start it, what it runs on, what its brief carries, what it returns, and how you check it. The calling workflow says what it needs; this skill resolves how. The exception: a calling skill may say that a plain read-only helper on the host's native subagent tool, with no model, harness or effort asked for, starts without this skill.

Done when every agent you started has a resolved choice in the dispatch summary of your final report, a standalone brief, and a return you checked against the real tree, or a blocked dispatch you reported.

Invoked with the argument `setup` (`/delegating setup`), you write the owner's personal delegation policy with them instead: read [policy setup](references/SETUP.md) and follow it in place of the steps below.

## 1. Take the caller's contract

A calling workflow may give hints for each agent: its **role**, the task's **difficulty** (simple, normal, difficult), the **agent count**, how the agents relate (independent, in sequence, or a diversity group), and whether diversity is **preferred** or **required**. All are optional. Decide each one it leaves out yourself, from the task, and say so in the dispatch summary. Unstated diversity does not matter: select without it.

Explicit instructions in the current message or invocation override everything below. An explicit model, harness or effort means exactly that choice: it is never silently replaced.

Name each agent's kind before starting it:

- A **role agent** plays a part the caller relies on for judgment (implementer, reviewer, researcher). It may start helpers and run the workflows its own role calls for, never an agent for a peer role.
- A **helper** runs one narrow errand and returns facts. It starts no agent.

A run is unattended when the owner is away: they say so, a question gets no answer, or the run is meant to go on without them (headless, delegated, `full-stop`) and they have not been answering in it.

The same rules bind you when you are yourself a dispatched agent. A helper, or a role agent that would need an agent for a peer role, returns that need to its parent instead.

## 2. Before firing

Whenever agents would run at the same time, decide what can safely run together. Ask the project's listed pack guides for *stack-specific shared resources and isolation constraints*: what two workers cannot share (an editor, a device, a database, a port) and how to isolate them. When no guide answers, carry on silently with your own judgment. There is no fixed concurrency cap: respect the host's limits, any limit the user stated, and any infrastructure limit the project configuration records; run in parallel only what gains from it and cannot collide.

## 3. Select model, harness and effort

Resolve selection before transport, so the native tool's model list never quietly narrows the choice.

**A share of your own job is not a new role.** When you split the job you were given, each agent that does a part of it runs on your own model and harness, at your own effort, and the policy is not read for it: you were chosen for that job. The policy picks agents for a different job: a reviewer for work you or your agents wrote, an implementer when you only coordinate, a helper's errand. So agents that divide a review of someone else's work are shares, though each is a reviewer. Explicit instructions, and a calling skill that asks for diversity, still win.

For every other agent, the personal delegation policy decides what explicit instructions leave open. Read it at `~/.config/hskills/delegation.json`:

- **No file**: select automatically. That is normal, so suggest nothing.
- **A file**: check it against the [policy schema](references/policy.schema.json), then select each agent's choice by matching, order or pool, effort and fallback as the [policy guide](references/POLICY.md) says. Its selector examples ([ordered](references/policy-examples/ordered.json), [pool](references/policy-examples/pool.json), [workflow override](references/policy-examples/workflow-override.json)) are illustrations, never assignments. A rule whose choices are exhausted asks before going outside its list unless the policy sets `autoFallback`; unattended, the blocked dispatch is preserved and reported.
- **Invalid** (unreadable, not JSON, or breaking the schema): never treat it as absent. At dispatch, report the file and every problem, and suggest `/delegating setup` to repair it. Then ask the owner before selecting automatically; unattended, preserve the brief in a file and report the blocked dispatch.

Project facts and the host's real limits bind every policy choice: no rule widens authority, isolation or a concurrency limit.

- **Automatic** (no explicit instruction, and no policy rule matching): choose from suitable available models. Suitable means strong enough for the role's difficulty: a small fast model can run a simple helper, difficult work and final reviews need a frontier model.
- **Reviewer model.** Work that agents wrote is reviewed by a model that wrote none of it. One that did is suitable only when no other choice you may make without asking is available, or when a group that requires diversity needs it; report it then.
- **Family names** ("Opus", "GPT Sol") resolve against the live catalog to the newest suitable stable version, from advertised IDs and reliable version information. A preview or experimental variant only when named. Surface an ambiguity you cannot resolve.
- **Diversity groups** are selected together, never one agent at a time. Prefer different model families, then different lines within one family. The same model through two harnesses is not diversity. A model too weak for the role stays out, whatever its family. Preferred diversity unavailable: reuse a model and report it. Required diversity unavailable: the dispatch is blocked.
- **Effort**: low for simple quick work, medium for normal work, high for difficult work, unless the policy's `effortDefaults` replace them. xhigh only with an exceptional reason, stated in the summary. max only on the user's explicit instruction or a policy entry naming it; never raise effort to max on your own. A policy rule's effort counts as explicit. Map the intent to the harness's own control, reading the levels each model takes from a live listing, and reporting a limitation when none shows them: equal option names do not mean equal effort or cost. An automatic default may take the nearest level or the model's fixed behaviour, reported as such, and never lands upward on max. An explicit effort with no supported equivalent makes that choice unavailable.
- **Unavailable** (not installed, not signed in, quota or auth failure, no transport reaches it): move to the next suitable choice and record why. An explicitly requested choice that is unavailable gets no substitute without asking. Unattended, preserve the brief in a file and report the blocked dispatch.

## 4. Choose the transport

Use the host's own delegation first, following its guidance and its live tool schemas and capability listings. Start an agent that takes a brief with a fresh context, never a fork of your conversation.

When no host delegation reaches an allowed choice, run that harness's headless CLI:

- Read its current `--help` before the first run in a session.
- Write the brief to a file outside the checkout and pass it whole: the agent sees nothing else.
- Close stdin unless the brief goes through it, and give every run a time limit.
- Capture the final output to a file and keep the exit code. A non-zero exit, an empty output, or a return that step 7 calls failed is a failed dispatch.
- Run it where the brief says, no wider than the brief's Authority.

A quota or rate-limit failure makes that choice unavailable until the reset it reports: report it and move on, never retry in a loop. Cancel every task already dispatched to it in this group, the failed ones included: a host such as T3 resumes a failed task when the limit resets, and it then runs against a stale tree. When the fallback loses diversity the policy prefers or requires, say so in the dispatch summary.

Permission and sandbox modes are never assumed equal across harnesses because their labels match; a child runs at or below the authority the brief grants. Each fresh review round is a new delegated task carrying the complete context (brief, prior findings, responses, open objections), never a continuation of the last reviewer's conversation.

## 5. Write the brief

The brief is the agent's whole world: it sees nothing else. So it must stand alone: the outcome, the limits, the reasons, and the facts the agent cannot find itself, with exact paths. Leave the method to the agent, and dictate a step or a command only where no other will do. Pass large artifacts (diffs, specs, logs) as file paths, not pasted text. When the agent runs in another checkout (a worktree, a delegated child, a CLI in another folder), every path the brief names must exist there, and uncommitted material (new files and uncommitted edits) goes as a file outside the checkout.

Every brief carries this core:

```md
Written against: <full commit SHA, plus "uncommitted changes" when the tree is dirty>
Role: <role agent: may start helpers and run the workflows this role calls for, never an agent for a peer role | helper: start no agent>
Objective: <the outcome, in one or two sentences>
Authority: <what this agent may do, from the invoking workflow, and where it must stay out: scope, files to leave alone, isolation from step 2. Say plainly whether it may edit and whether it may start jobs (a test run, a build, an eval batch). Running on another harness grants nothing more>
Stop when: <a condition anyone can check, naming the check, with its command when there is one>
Unattended: at a decision this brief leaves open, take the option you judge best and list it as a ruling. Where the brief is wrong about a cause or a fix, do what the cause needs and say how it differs. An owner decision you would only have made differently stands: say what you prefer. Hold a choice that cannot be undone once it takes effect, and an owner decision you truly think is wrong: do everything that does not depend on it, then return blocked with the option you recommend and the reason. Return blocked at once when the objective no longer makes sense, and needs more scope for an action outside Authority.
Return: <from step 7: the calling skill's shape plus the core lines it lacks, or else the default shape>
```

Add the defaults that fit, before `Unattended`:

- **When Authority lets the agent start jobs**, a reviewer that runs checks included, the line for how you start it. A Claude agent through T3's `delegate_task`:

  ```md
  Waiting: Start a job that may outlast a few minutes in the background, with the shell tool's `timeout` at its maximum: the default can kill the job. Then call `t3_background_wait` with its task ID and end your turn. That call is what resumes you when the job ends and lets your parent sleep until you return; without it, ending your turn is your return. Return only once every job you started has ended, pass or fail, however long it queues.
  ```

  Any other agent, whose turn end is its return or wakes you:

  ```md
  Waiting: Never end your turn to wait, not even on a Monitor, a background notification or `t3_background_wait`. Before your Return, wait inside your turn for every job you started to end, pass or fail, however long it queues. Start a job that may outlast one shell call in the background, then wait with calls that return when it exits. Set the shell tool's `timeout` to its maximum on the job and on each wait: every extra call rereads your whole context, and the default can kill the job.
  ```
- **When Authority lets the agent edit**:

  ```md
  Never weaken, skip, delete or narrow a test to make it pass.
  When the objective cannot be met correctly without changing something this brief does not name, make that change, whatever its size. Return needs more scope instead only when Authority rules it out, or when it reaches another project's code, stored data or an interface that code outside this repository calls and Authority does not cover that.
  ```

- **When you have something to put in them**: `Skills to call: <skill names the agent calls, e.g. testing, verifying>` and `Extension points: <the parent's pack-guide sentences, verbatim; never the answers>`.
- **When the agent needs a user-invoked skill**, and the human's request or the workflow they started names that skill for this agent: its skill tool cannot call one, so load it with the brief. On a host that expands mentions (T3 Code, for every child but a Codex one), end the brief with a line holding `$<name>`, whitespace on each side, followed only by that skill's arguments: the host loads the skill and passes the text after the mention as its arguments. Use one such mention per brief; only the last is loaded in full. For a Codex child, and on any other host, give the skill's resolved `SKILL.md` path to read instead. Expansion grants nothing: never mention a user-invoked skill nobody asked for.

Write every other skill name in a brief or a task title inside backticks, and when the agent may quote skill names, end the Return line with `Write skill names in backticks.` A host that expands mentions loads a bare `$<name>` wherever it delivers the text, your own completion notices included.

Leave out a field with nothing to say.

A calling skill may add fields or replace any default; the core stays. A caller's field that means the same as a core field under another name (a `Boundary` saying what the agent may do, a `Return shape`) is that core field. Add a core line only where the caller leaves the field out entirely.

An action the invoking workflow already authorised (an autonomous flow's push or merge) goes under Authority and is not asked about again.

## 6. Dispatch

Keep this summary for each agent you dispatch, and put it in your final report. It is one plain line per agent:

```md
<role>: <model> on <harness>, <level> effort, via <transport> (<why this choice>)
```

For example: `implementer: Claude Opus 5.5 on Claude Code, high effort, via a T3 thread (policy rules[0])`.

- **Model and effort** are the ones that actually ran, read from the run's own record. Name the model as people say it, not its ID.
- **Transport** is the host tool in plain words ("a T3 thread", "a Claude Code subagent") or the CLI command. Leave out tool parameters and mode names such as `existing_worktree`.
- **Why this choice** is the shortest true source: `you asked`, `a share of my own job`, `policy <rule, e.g. rules[1]>`, or `automatic: <no policy | no matching rule>`.

Add a one-sentence `Note:` under an agent's line only when something differs from what the reader would expect: the model or effort that ran differs from the one requested or from the policy's default, it could not be confirmed, a choice fell back or went outside the policy's list, diversity was asked for and reused or lost, or the caller left out a hint you decided. When nothing differs, the line stands alone.

## 7. Check the return

Every return carries the core: exactly one state (`done`, `blocked` or `needs more scope`), the evidence behind it, and each ruling taken, only when any were. Fill the brief's `Return` one of two ways:

- **The calling skill's text defines a return shape**: use it, and add the core lines it lacks. A line it already carries under its own name stays as it is, and the added lines go before any last line the shape requires:

  ```md
  Status: done | blocked | needs more scope
  Evidence: <what shows the state: commands and results, files, quoted lines>
  Blocked on / scope needed: <only when not done>
  Rulings: <each open decision you settled, with its reason and the alternatives; each departure from the brief's cause or fix; each owner decision you followed but would have made differently; only when any were>
  ```

- **It defines none**: use this default as written, with nothing added:

  ```md
  Status: done | blocked | needs more scope
  Changed: <paths, or none>
  Seen to fail: <commands and results>
  Seen to pass: <commands and results>
  Rulings: <each open decision you settled, with its reason and the alternatives; each departure from the brief's cause or fix; each owner decision you followed but would have made differently; only when any were>
  Blocked on / scope needed: <only when not done>
  ```

A return is **failed** when it is missing a state or evidence, or is outside the shape its brief asked for. A turn end such as an interim "still waiting" note is not a return. When the notice says the agent's background work is still running, as Claude Code's does for a background `Agent`, the agent resumes by itself: end your turn at once with no reply and no tool call. Otherwise nothing resumes it, on T3 included, and it is a failed dispatch: continue the agent with a message telling it to wait as its `Waiting:` line says, or dispatch again.

A return is evidence, never the result. Check the real diff and run the checks yourself through `verifying` before calling the work done. A missing return, a failed one, and a `blocked` or `needs more scope` one are not done, whatever else the return carries.

Carry every ruling into your final report, and onto the ticket when the work comes from one. Needs more scope goes to whoever owns the scope; you widen nothing on the agent's behalf.
