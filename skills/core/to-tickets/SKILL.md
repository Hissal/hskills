---
name: to-tickets
description: Break a plan, spec, or the current conversation into a set of tracer-bullet tickets, each declaring its blocking edges, published to the configured tracker (edges as text in one file per ticket locally, or native blocking links on a real tracker).
disable-model-invocation: true
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/to-tickets"
  opencode/autoinvoke: "false"
---

# To Tickets

Break a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it.

The issue tracker and triage label vocabulary come from the project's configuration: the files linked from the `## Agent skills` block in `AGENTS.md` or `CLAUDE.md`. When it names no tracker, tell the user to run `/setup-project`, and publish nothing until a tracker is named. Without a label mapping, use the role names as label strings.

Ask the project's listed pack guides for *slicing work: surfaces that cannot be worked in parallel, work that needs a human or a running tool, renames that need expand-contract*. Use the answer for slices, edges and Proof notes; the lookup starts nothing else, and when no guide answers, carry on silently with these steps.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes a reference (a spec path, an issue number or URL) as an argument, fetch it and read its full body and comments.

Search the tracker's open issues for work this breakdown would cover. Each match is an **existing issue**: a ticket it already covers is not created again, and edges point at the existing issue instead.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code. Ticket titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching.

### 3. Draft vertical slices

Break the work into **tracer bullet** tickets.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is sized to fit in a single fresh context window
- Any prefactoring should be done first

</vertical-slice-rules>

Give each ticket its **blocking edges**: the other tickets that must complete before it can start. A ticket with no blockers can start immediately.

**Exclusive surfaces block too.** A surface is exclusive when only one worker can hold it at a time: a file that cannot be merged (binary, generated, or one whole-file asset), a shared migration sequence, one device, environment or running service. Tickets that share one get an edge between them even when neither needs the other's result: the ticket that unblocks more goes first. Name the surface on the edge ("shared surface: <surface>"), so nobody mistakes it for a result dependency.

Write each **acceptance criterion** as pass/fail: an observable behaviour, an output, a command result or a file anyone can check the same way. Wording that needs judgement ("clean", "intuitive", "fast enough") becomes what the user would see if it held; ask them when you cannot tell. A value someone may retune is not a criterion: write what must hold at any setting, unless the user set the value as a limit.

**Shared `task end` checks get one final ticket.** A criterion for a `task end` check (cost tiers are in the project's check commands) whose result other tickets' merges can change goes in one final ticket, blocked by every ticket it covers, instead of in each ticket.

**PR groups split a breakdown with more than one semantic part.** When the work has several meaningful parts, such as one per command of a new CLI, propose **PR groups**: each group is one semantic part, delivered as one PR of a stack, numbered from 1 at the bottom of the stack. `/implement-spec` delivers grouped tickets as that stack. A breakdown with one semantic part gets no groups and no ticket carries the field. The rules:

- Each ticket belongs to exactly one group, or is `none` (below).
- A ticket's blockers sit in its own group or an earlier one. `none` tickets are ignored for this ordering: follow a chain of blockers through them, and order only the grouped tickets at its ends. When no grouping keeps this order, regroup, or offer the work as one PR.
- Work that several groups need (a shared file, type or config) is its own ticket, in the group it belongs to by meaning, and the tickets that build on it are blocked by it.
- An existing issue the breakdown reuses gets a group like any ticket, shown in the quiz with the change it needs: its PR group field added, which happens only as the user approves. An existing issue that lands outside this stack, before it, is named as a prerequisite instead, with no group.
- A ticket that produces no commits (an eval, research, a decision, a manual check) gets `none` with a short reason, such as `none (eval, no commits)`. It may block, or be blocked by, a ticket in any group.

Add a **Proof** note to a ticket that automated tests cannot prove (a visual result, a manual or device run, a measurement, a step only a human can perform): how to prove it is done. When nothing can prove it, write "none" with the reason. A ticket that tests prove carries no Proof note.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify ticket; green is promised only there.

### 4. Quiz the user

Present the proposed breakdown as a numbered list. For each ticket, show:

- **Title**: short descriptive name
- **Blocked by**: which other tickets (if any) must complete first, with the surface named on each exclusive-surface edge
- **Desired behavior**: what it makes work, end to end
- **Acceptance criteria**: as they will be published, marking those you inferred
- **Proof**: the note, when the ticket has one
- **PR group**: `<position>. <name>` or `none (<reason>)`, when you proposed groups

List the existing issues that cover part of the work, and what each replaces.

Ask the user:

- Are the blocking edges correct: does each ticket only depend on tickets that genuinely gate it, or share an exclusive surface with them?
- Is the granularity right, or should any tickets be merged or split?
- Do the criteria say what you want, and nothing you don't?
- When you proposed groups: are the PR groups and their order right, or should the work be delivered as one PR? On "one PR", no ticket carries the PR group field.

Iterate until the user approves the breakdown.

### 5. Publish the tickets to the configured tracker

Publish the approved tickets. **How** depends on the tracker the project's configuration names; the tickets are the same either way, only the shape of the blocking edges changes:

- **Local files** → write one file per ticket under `.scratch/<feature-slug>/issues/<NN>-<slug>.md` (unless the configuration names another folder), numbered from `01` in dependency order (blockers first). One ticket per file, never a single combined file. Each opens with `# <NN>: <title>` and a `Status:` line holding its role below, and always has "Blocked by", listing numbers and titles.
- **A real issue tracker (GitHub, Linear, …)** → publish one issue per ticket in dependency order (blockers first) so each ticket's blocking edges can reference real identifiers. Use the platform's native blocking relationship where it has one; otherwise set each ticket's "Blocked by" to the blocking issues. If the source was an existing issue, make each ticket its sub-issue (tracker doc's operation).

Before creating each ticket, search the tracker for it once more; one found since the quiz is shown to the user instead of duplicated. An existing issue changes only as the user approved in the quiz.

Label each ticket `ready-for-agent` when nothing is left that only the owner, here the user, can decide and an agent can take it, whether or not it is blocked; `ready-for-human` when a human must do the work; `needs-triage` while a decision is open.

Leave the parent issue open. Where the user's answers in the quiz depart from its text, amend that text and comment with the reason; change nothing else in it.

<ticket-template>

The desired behavior, the acceptance criteria and the owner decisions bind this work. The findings are evidence: check them against the code as it is when you start.

## Parent

The source issue. Leave out when there is none.

## Desired behavior

What someone using the system sees end to end once this ticket is done.

## Findings (`<branch>` at `<short SHA>`)

- What you saw in the code that bears on this ticket. Leave out when there is nothing.

## Owner decisions

- What the user decided that bears on this ticket, and any reason they gave. Leave out when there is nothing.

## Acceptance criteria

- [ ] Criterion

## Proof

How to prove it is done, or "none" with the reason. Leave out when tests prove it.

## PR group

`<position>. <name>`, position 1 being the bottom of the stack, or `none (<reason>)`. Leave out only when the breakdown has no PR groups.

## Blocked by

- Each blocking ticket, with the surface named on each exclusive-surface edge, or "None (can start immediately)". Leave out when blockers were set as native edges, and name the surface under Findings.

</ticket-template>

The parts that bind hold only what the user said or agreed to, in the conversation, the source or the quiz, and no fix they did not ask for: the implementer finds it in the code as it is that day. Paths and names go under Findings, dated by the commit. A snippet from a prototype that settled a decision more precisely than prose can (a state machine, a schema, a type shape) goes under Owner decisions, trimmed to that decision. When `writing-for-agents` is installed, follow it for the prose.

### 6. Offer the next step

Once the tickets and their edges are published, offer one next step with the reason for choosing it, as this harness writes the invocation:

- `/implement <ticket>` when the user wants a selected ready ticket built: one whose blockers are done, or several taken one at a time.
- `/implement-spec <parent or spec>` when the whole graph should be worked through and integrated.
- When the tickets carry PR groups, offer `/implement-spec`: only it delivers the approved stack. Offer `/implement <ticket>` for grouped work only with that warning, since it builds one ticket with no stack.

The user starts it; you never run it. When you run for a parent agent, make no offer: return the observed follow-up needs, and the parent decides what to offer the user.
