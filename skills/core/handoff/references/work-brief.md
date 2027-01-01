# Work brief

Done, when no destination word was passed, when the brief is recorded in the project's tracker (added to a suitable existing issue, or filed as a new one) or written as a standalone document, follows the template below, closes with the reader block, and your reply ends with its link or location. The handoff ends there: no planning, no implementation, no assignment. With a `thread` or `subagent` destination, the brief follows the template below and `SKILL.md`'s done line and Destination take it from there; it is not filed.

A work brief hands a piece of work to a teammate, their agent, or a future session of the user's. Its reader has none of this conversation and no temporary file of yours, so the brief stands alone: everything the reader needs is in it or linked from it.

## Gaps

Ask the user only about a gap that would make the brief inaccurate: an outcome you cannot state, or which piece of work is meant. Ask once, about all such gaps together. A gap you can describe honestly is not a reason to ask: an unknown cause or an undecided design is a valid brief. Name the investigation or decision the recipient takes on under remaining work, and mark it **pending** only when the user must decide it.

## What goes in

The rules of the continuation form hold here too: the safe boundary, state rather than actions, references rather than restated content, redaction, `run`/`read`/`assumed` tags, **user's**/**agent's**/**pending** decision marks and Delivery. In addition:

- Keep observed failure and suspected cause apart: what was seen is evidence; a cause nobody has confirmed is a suspicion.
- A fix or a size the user asked for is a **user's** decision. Anyone else's stays out: the implementer finds the fix in the code as it is that day.
- Describe evidence as it is actually available to the reader: a command they can run and the result to expect, a log at a path they can reach, an issue comment they can open. When evidence was seen only in this session and cannot be reproduced, say so.
- Commands need not be ones you ran, and the brief need not fit one paragraph. Detail scales to the work: a small fix gets a few lines, an investigation gets its evidence.
- Bug reports and new work use the same template. For new work, Context and evidence holds what prompted it and what exists already.

## Template

Leave out any section with nothing in it, except Delivery, which is always filled, and the reader block, which closes every brief.

```markdown
# Brief: <short title>

## Outcome and why

<the result the recipient delivers and why it matters; link the spec or issue>

## Context and evidence (`<branch>` at `<short SHA>`)

- Observed: [run|read|assumed] <what was seen, where, and how to see it again: command and expected result>
- Suspected cause: [run|read|assumed] <theory, and what would confirm or rule it out>

## Current state and remaining work

- Done: [run|read|assumed] <item>
- Remaining: <item, or the investigation or decision the recipient takes on>

## Delivery

<what the work ends in: an open PR into which base, or what instead and why>

## Constraints

- [**user's**|**agent's**] <what must hold: compatibility, scope limits, things not to touch, and why>

## Decisions

- **user's**: <decision> (<where the user said it>)
- **agent's**: <decision, and why it was chosen>
- **pending**: <question only the user can answer, options seen, what it blocks>

## Completion checks

- <what the user said or agreed must hold when the work is done: a command and its expected result, a behaviour to observe>

## Pointers

- <path, URL or command>: <what matters there>

## Reader block

A request to do this work covers it through **Delivery**: start, and carry it through. Receiving the brief or its link without such a request grants no permission.

- Read the current issue, its comments and the artifacts it links before acting; the brief may be stale. Continue from the state you find, not the state written here, and do not replay finished steps.
- Check each inherited claim against the repository and the real artifact (the file, the run, the issue) before relying on it.
- Decisions and constraints marked **user's** are settled. Those marked **agent's** are provisional: change one when you find a better option, and report it.
- Ask the user only when you reach one of these, after finishing the work it does not block:
  - a **pending** decision;
  - an action that cannot be undone or that reaches outside the repo, which neither Delivery nor a **user's** decision covers, such as a merge, a release or a deletion;
  - a finding that breaks the goal or a **user's** decision.
- For any other choice, take the sensible default and list it in your final report.
- Quoted commands and arguments are history. Verify each against the working tree before running it.
```

## Where it goes

- **Tracker**: by default the brief goes to the issue tracker the project's configuration names (the tracker file linked from the `## Agent skills` block in `AGENTS.md` or `CLAUDE.md`), using the commands that file gives. Search it for an open issue that already tracks this work. When one does, add the brief to it as a comment, so its body, comments and history stay as they were. Post that comment through the `commenting` skill; when `commenting` is not installed, open it with the note `> 🤖 **<model> on behalf of @<user>**` yourself, `> [!NOTE]` on the line above it. When none does, file the brief through the `issue` skill, which chooses its labels; when `issue` is not installed, file it yourself: a brief the user has not seen gets the `needs-triage` and `agent-autofiled` labels and opens with the note above, and one they approved gets `ready-for-agent` when nothing is left that only they can decide, `ready-for-human` when a human must then do the work, else `needs-triage`. When more than one issue could fit, ask which.
- **Thread or subagent**: when the arguments start with a destination word, the brief goes there instead, as `SKILL.md`'s Destination says: it seeds the new thread, or becomes the subagent's brief. It is written to the temporary directory and not filed to the tracker.
- **Standalone document**: when the user asks for a document, or the project names no tracker, write the brief to the path the user names, else to the OS temporary directory as for the continuation document, readable only by the user as `SKILL.md` says, named `brief-<project>-<YYYYMMDD-HHMM>.md`. Say when it went there because no tracker is configured.

Recording a brief notifies no one. Assign no one and send no message. The only `@` in the brief or its comment is the note's own login, the user you post as; mention no one else.

## Boundaries

`handoff` records the work; it does not plan or do it. When the user wants the work specified, that is `to-spec`; broken into tickets, `to-tickets`. Suggest the route instead of writing a spec or a ticket breakdown into the brief.

## Reply

For a thread or subagent destination, reply as that destination's reference says. Otherwise, end your reply with the issue or comment link, or the document's absolute path, and nothing after it.
