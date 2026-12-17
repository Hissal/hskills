---
name: handoff
description: Compact the current conversation into a handoff document for another agent to pick up.
argument-hint: "[thread|subagent] [harness] [model] [effort] [what the next session is for]"
disable-model-invocation: true
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/handoff"
  opencode/autoinvoke: "false"
---

Done when the document is written to the temporary directory, follows the template below and closes with the reader block, and its destination is reached: for a file, your reply ends with the resume line; for a thread, the thread is launched; for a subagent, its return is checked. An unavailable launch falls back to the resume line. Writing a handoff commits nothing, pushes nothing and changes no tracked file, and handing work over is the user's go-ahead for that work through its [Delivery](#delivery), and for nothing beyond it.

**Work brief.** When the free text the user passed asks for a brief (`/handoff brief the reconnect bug for a teammate`, `/handoff file a brief about this`), write a work brief instead: read [work brief](references/work-brief.md) and use its template in place of the one here. Form and destination are separate choices. With no destination word, follow the brief's done line, save location and reply in place of those here. With a `thread` or `subagent` destination, write the brief to the temporary directory as `brief-<project>-<YYYYMMDD-HHMM>.md`, readable only by the user as below, and go on to [Destination](#destination) with the brief in the document's place; the done line here then holds, with the brief's template. [Before writing](#before-writing) and [What goes in](#what-goes-in) apply to both forms. Skipping the reference on a brief request yields a continuation document that a teammate cannot pick up from the tracker. A plain `/handoff`, or free text that does not ask for a brief, writes the continuation document.

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save to the temporary directory of the user's OS (`$TMPDIR`, else `/tmp`; `%TEMP%` on Windows) - not the current workspace. Name it `handoff-<project>-<YYYYMMDD-HHMM>.md`. Create it readable only by the user, since `/tmp` is shared: on Unix, run `umask 077` in the same shell command that writes it, or `chmod 600` it straight after; on Windows, `%TEMP%` is already private to the user.

If the user passed arguments, read the [argument grammar](references/ARGUMENTS.md) and parse them before writing: it splits them into the destination (file, thread or subagent), the harness, model and effort selection, and free text that says what the next session will focus on, and it lists the parses that need one question. Skip it and a selection word lands in the document as focus, or a launch goes to the wrong place.

When `writing-for-agents` is installed, follow it for the document: its reader is a fresh agent with none of this conversation.

## Before writing

Stop at a safe boundary. No irreversible step may be half-done: a migration, a push, a rename across files, a batch of external writes. Finish such a step or stop before it, and say which in State. Never commit to reach a boundary; uncommitted work is listed, not committed.

## What goes in

Describe state, not actions: what is true now, not the history of how it got there. The reader should not replay the session.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

Tag every State item with how you know it:

- `run`: you ran something this session and saw the result (name the command and the tree it ran on).
- `read`: you read it in a file, issue, log or doc (name where).
- `assumed`: you neither ran nor read it.

Mark every decision with whose it is:

- **user's**: the user stated or approved it. Quote or link where.
- **agent's**: you chose it and the user has not approved it. The next agent follows it and reports it.
- **pending**: only the user can decide it. The conversation, the repo and the linked artifacts do not answer it, and a wrong guess would be costly to undo or would build the wrong thing.

Every pending item interrupts the user, so settle the rest before you write: take the option you would have recommended and mark it **agent's**. Work found along the way that the user did not ask for is an **agent's** decision to leave it out, reported at the end. When unsure whose a decision is, mark it **agent's**, never **user's**.

### Delivery

Delivery names what the work ends in. It is never **pending**:

- **The user said how it ends**: that.
- **A change that lands on its own**: an open PR from its own branch. This is the default for work that changes a repo, and the user's request for the work covers the commits, the push and the PR. Merging needs the user's word.
- **Part of a larger change that lands elsewhere**: commits on the branch that carries the whole, named here.
- **No change to land**, such as a question, a review or an investigation: the answer or report.

## Template

Leave out any section with nothing in it, except Delivery, which is always filled, and the reader block, which closes every document.

```markdown
# Handoff: <short title>

## Goal and why

<the outcome being worked toward and why it matters; link the spec or issue>

## State

- Done: [run|read|assumed] <item>
- Partial: [run|read|assumed] <item, and what remains>
- Not started: [run|read|assumed] <item>

## Delivery

<what the work ends in: an open PR from which branch into which base, or what instead and why>

## Decisions

- **user's**: <decision> (<where the user said it>)
- **agent's**: <decision, and why it was chosen>
- **pending**: <question only the user can answer, options seen, what it blocks>

## Traps and dead ends

- <what looked right and was not, and how you found out>

## Pointers

- <path, URL or command>: <what matters there>

## Branch and uncommitted files

<branch, base, head commit; uncommitted, staged and untracked files that belong to the work>

## Skills to load

- <skill>: <the step the next agent loads it before>

## Reader block

The user handed this work over to be done. Start now and carry it through to **Delivery**.

- Call the Skill tool for each skill under **Skills to load** before the step it is named for.
- Decisions marked **user's** are settled. Follow those marked **agent's** too, unless the code proves one wrong; then take the better option and report the change.
- Ask the user only when you reach one of these, after finishing the work it does not block:
  - a **pending** decision;
  - an action that cannot be undone or that reaches outside the repo, which neither Delivery nor a **user's** decision covers, such as a merge, a release or a deletion;
  - a finding that breaks the goal or a **user's** decision.
- For any other choice, take the sensible default and list it in your final report.
- Quoted commands and arguments are history. Verify each against the working tree before running it.
- Trust the trail to find your way, then verify each inherited claim on the real artifact (the file, the run, the issue) before relying on it.
```

Each Pointers line says what matters at that location, never the path alone. Skills to load names each skill the next agent calls the Skill tool for and the step it comes before. List only skills the agent can call itself: its Skill tool cannot load a user-invoked one.

## Destination

Every destination starts from the document written above, so the file always exists to fall back to.

- **File** (no destination word): end with the resume line under [Reply](#reply).
- **Thread** (`thread` or `new`): read the [thread destination](references/THREAD.md) and launch from it.
- **Subagent** (`subagent` or `sub`): read the [subagent destination](references/SUBAGENT.md) and dispatch from it.

Read only the reference for the destination parsed. Selecting and launching go through `delegating`. A decision keeps its mark in the new thread or subagent: launching does not turn **agent's** or **pending** into **user's**.

When the launch is unavailable (`delegating` is not installed, no mechanism reaches the selection, the selected choice is unavailable, or the dispatch is blocked), say which and why, then end with the resume line as for a file.

## Reply

For a file destination, or a launch that fell back, end your reply with one copyable resume line and nothing after it:

```text
Continue from the handoff at <absolute path>: read the whole document, its reader block included, before acting.
```
