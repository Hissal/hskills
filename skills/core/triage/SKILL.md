---
name: triage
description: Move issues and external PRs through a state machine of triage roles, categorise, verify, grill if needed, and write agent-ready briefs.
disable-model-invocation: true
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/triage"
  opencode/autoinvoke: "false"
---

# Triage

Move issues on the project issue tracker through a small state machine of triage roles. The maintainer's own issues are triaged the same way as outside reports.

The tracker is the one named in the project's configuration: the issue-tracker file the `## Agent skills` block of its `AGENTS.md` or `CLAUDE.md` links. When no tracker is configured, stop and tell the user to run `/setup-project`.

If this repo treats external pull requests as a request surface (see the issue-tracker config), triage covers them too: **a PR is an issue with attached code**, using the same roles, same states, and same machine, with a few deltas marked "for a PR" below.

Resolve a bare `#42` by the tracker config's rule, whether or not PRs are in scope. On GitHub it may name an issue, a PR or a GitHub Stack; a Stack resolves to the PRs it holds, so list them.

Post every comment during triage through the `commenting` skill, passing `during triage` as its context suffix, so each opens with the note `> 🤖 **<model> on behalf of @<user>**, during triage`. When `commenting` is not installed, open each comment with that note yourself, `> [!NOTE]` on the line above it.

## Reference docs

- [AGENT-BRIEF.md](AGENT-BRIEF.md): the parts of an agent brief, and what may stand in each
- [OUT-OF-SCOPE.md](OUT-OF-SCOPE.md): how the `.out-of-scope/` knowledge base works

## Roles

Two **category** roles:

- `bug`: something is broken
- `enhancement`: new feature or improvement

Five **state** roles:

- `needs-triage`: maintainer needs to evaluate
- `needs-info`: waiting on reporter for more information
- `ready-for-agent`: fully specified, ready for an AFK agent
- `ready-for-human`: needs human implementation
- `wontfix`: will not be actioned

For a PR, the same states read against the attached code: `ready-for-agent` means a brief is attached and an agent should take the next step on the diff; `ready-for-human` means it's ready for a human to merge.

One **marker** role:

- `agent-autofiled`: an agent filed the issue with no person confirming it. The `issue` skill adds it together with a note at the top of the body:

  ```md
  > [!NOTE]
  > 🤖 **<model> on behalf of @<user>**, <origin>
  ```

  The `, <origin>` suffix is optional. An outcome means a person has now seen the issue, so whenever you apply an outcome to an issue carrying this label, clear the mark: remove the label, and when the body opens with that note block, edit the body to delete the block and the blank line after it, leaving the rest of the body as written. A body that does not open with the block keeps its text.

Every triaged issue should carry exactly one category role and one state role. If state roles conflict, flag it and ask the maintainer before doing anything else.

These are canonical role names, and each one's label in the tracker is that same name by default. The project's triage-labels file (the one its `## Agent skills` block links) records a label only where the project's differs; use its label for a role it lists and the canonical name for every other role.

State transitions: an issue filed with every decision settled enters at `ready-for-agent` or `ready-for-human`. `needs-triage` applies only when something is left to evaluate; from there an issue moves to `needs-info`, `ready-for-agent`, `ready-for-human`, or `wontfix`. `needs-info` returns to `needs-triage` once the reporter replies. The maintainer can override at any time; flag transitions that look unusual and ask before proceeding.

## Invocation

The maintainer invokes `/triage` and describes what they want in natural language. Interpret the request and act. Examples:

- "Show me anything that needs my attention"
- "Let's look at #42" (issue or PR)
- "Move #42 to ready-for-agent"
- "What's ready for agents to pick up?"

## Asking the maintainer

Put every decision triage asks of the maintainer (step 2's category and state recommendation, and any scope or design decision) in `grilling`'s round format: numbered questions, one decision each, a recommended answer for each, worded so "yes" accepts it. Load `grilling` at the first such decision, in step 2. It is a process call: when it is not installed, say so once and ask directly.

Triage settles what only the maintainer can decide and proves the problem is real; the implementer chooses the fix. So ask, before you write a brief, about:

- anything you inferred that the implementer should be held to;
- the constraint that may stand behind a reporter's guess at the fix or its size, such as a release date;
- a fix or a size the maintainer named that, by your findings, leaves the cause in place: tell them so first.

Their answers are the brief's owner decisions. When an answer comes without its reason, ask for the reason. What they have not answered stays out of the brief.

A confirmation of an action already decided, such as applying labels, posting a brief or closing an issue, stays one plain line outside the round format.

Inside triage, `grilling` supplies only the rounds and how they work; where the two overlap, triage's rules win:

- Step 5's outcome is where understanding counts as shared; `grilling`'s own confirm-and-exit step does not apply.
- Offer only triage's [suggestions](#suggestions), not `grilling`'s.

## Show what needs attention

Query the issue tracker and present three buckets, oldest first:

1. **Unlabeled**: never triaged.
2. **`needs-triage`**: evaluation in progress.
3. **`needs-info` with reporter activity since the last triage notes**: needs re-evaluation.

When PRs are in scope, include external PRs in these buckets and tag each line `[PR]` or `[issue]`. Discovery surfaces only *external* PRs (the tracker config defines who counts as external), so a collaborator's in-flight PR is not triage work. This filter is discovery-only; an explicitly named PR is always triaged regardless of author.

Show counts and a one-line summary per item. Let the maintainer pick.

## Triage a specific issue or PR

Ask the project's listed pack guides for classifying stack involvement, reproduction/completion tools and environment, and required human participation. The answer is knowledge for this triage and starts nothing else; the concrete commands and the environment's state come from the project's own files. When no guide answers, carry on silently with these steps.

1. **Gather context.** Read the full issue or PR (body, comments, labels, author, dates; for a PR, the diff too). Parse any prior triage notes so you don't re-ask resolved questions. Explore the codebase using the project's domain glossary, respecting ADRs in the area. Run two checks against the codebase: (a) **redundancy**: search for an existing implementation of the requested behavior by domain concept (not just the request's wording), and report where you looked. If found, it's an already-implemented `wontfix` (step 5). (b) **prior rejection**: read `.out-of-scope/*.md` and surface any that resembles this request.

2. **Recommend.** Tell the maintainer your category and state recommendation with reasoning, plus a brief codebase summary relevant to the request (including whether it's already implemented and which parts of the stack it involves). Call the Skill tool for "grilling" and put the recommendation, with any scope or design decision, to the maintainer as rounds ([Asking the maintainer](#asking-the-maintainer)). Wait for their answers.

3. **Verify the claim.** Before step 4's grilling, check that the claim holds up. For a bug, reproduce it from the reporter's steps, with the tools and environment the stack needs. For a PR, confirm the diff does what it claims: check it out, run the relevant tests or commands. Report what happened: confirmed (with code path and commit), failed, or insufficient detail (a strong `needs-info` signal). When it is confirmed, follow the cause to everywhere else it shows: this is what the brief's findings hold.

4. **Grill (if needed).** If the request needs fleshing out, call the Skill tool twice, for "grilling" and "domain-modeling", and grill it into shape a round of questions at a time, sharpening domain terms and updating `GLOSSARY.md` inline as they land. These are process calls: when one is not installed, say so once and grill the maintainer directly.

5. **Apply the outcome**, clearing the [`agent-autofiled` mark](#roles) when the issue carries its label:
   - `ready-for-agent`: post an agent brief comment ([AGENT-BRIEF.md](AGENT-BRIEF.md)). When `writing-for-agents` is installed, follow it for the prose. Its findings name the tools and environment an agent needs to reproduce the problem and check the work.
   - `ready-for-human`: same structure as an agent brief, but note why it can't be delegated (judgment calls, external access, design decisions, manual testing, or participation this stack needs from a human). A choice an agent can settle by trying each option against criteria the maintainer states stays `ready-for-agent`: ask for the criteria and for their agreement to the trial, then put both in the brief as an owner decision.
   - `needs-info`: post triage notes (template below).
   - For `wontfix`, close the issue, with the comment depending on *why*:
     - **Already implemented**: the change already exists in the codebase. Point to where it lives; do **not** write to `.out-of-scope/` (that KB is for *rejected* requests, not built ones).
     - **Rejected (bug)**: give a polite explanation, then close.
     - **Rejected (enhancement)**: write to `.out-of-scope/`, link to it from a comment, then close ([OUT-OF-SCOPE.md](OUT-OF-SCOPE.md)).
   - `needs-triage`: apply the role. Optional comment if there's partial progress.

   An agent that picks up the issue may read only its body, so when you post a brief, link it from the top of the body. Once any `agent-autofiled` note is gone, prepend this note and a blank line, leaving the rest of the body as written:

   ```md
   > [!NOTE]
   > Triaged: the [agent brief](<brief comment URL>) holds what this work must deliver. The text below is the original request, kept as context.
   ```

   When the body already opens with a `Triaged:` note, replace it with this one. When an outcome moves the issue to a state with no brief, delete that note and the blank line after it.

## Quick state override

If the maintainer says "move #42 to ready-for-agent", trust them and apply the role directly, clearing the [`agent-autofiled` mark](#roles) when the issue carries its label. Confirm what you're about to do (role changes, comment, close), then act. Skip grilling. If moving to `ready-for-agent` without a grilling session, ask whether they want an agent brief. For a brief, verify the claim (step 3), ask what [Asking the maintainer](#asking-the-maintainer) lists, then post it and link it from the body as step 5 does.

## Needs-info template

```markdown
## Triage Notes

**What we've established so far:**

- point 1
- point 2

**What we still need from you (@reporter):**

- question 1
- question 2
```

Capture everything resolved during grilling under "established so far" so the work isn't lost. Questions must be specific and actionable, not "please provide more info".

## Resuming a previous session

If prior triage notes exist on the issue or PR, read them, check whether the reporter has answered any outstanding questions, and present an updated picture before continuing. Don't re-ask resolved questions.

## Suggestions

Offer a follow-up only when its condition was observed in this triage, giving the concrete reason and the invocation as this harness writes it:

- **`/to-questionnaire`**: at the blocker, when a fact or decision triage needs is held by someone outside this conversation whom a needs-info comment to the reporter would not reach (a teammate, a customer, another team). Name what is missing and who holds it.
- **`/handoff`**: when the maintainer chooses to defer or transfer concrete triage work whose evidence or remaining steps would be costly to rebuild (a reproduction, a half-grilled request). Not every unfinished item qualifies, and nothing already recorded on the tracker, such as triage notes or an agent brief, is recorded again.

A suggestion is the maintainer's to start; you never run it, and it grants no authority triage lacks. With no condition observed, end at the outcome.

When you run for a parent agent, make no offer: return the observed follow-up needs, and the parent decides what to offer the user.
