---
name: implement
description: "Implement a piece of work based on a spec or set of tickets, then open a pull request for it."
disable-model-invocation: true
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/implement"
  opencode/autoinvoke: "false"
---

Implement the work described by the user in the spec or tickets. Build every behaviour it asks for, correctly and in full, and no behaviour it does not ask for.

Done when every requested behaviour is built, every acceptance criterion carries a status from `verifying`, every review finding has a disposition from `receiving-review`, and the work is pushed to a pull request (or the branch is reported when no PR applies); or at a stop that step 2 sets, with its question asked and, when the owner is away, the rest of the work delivered.

Project facts come from project configuration: the files linked from the `## Agent skills` block in `AGENTS.md` or `CLAUDE.md`. Ask the project's listed pack guides for how often to run tests and checks; when none answers, use the cadence in step 4.

The skills called below are process calls, not requirements: when one is not installed, say so once and do its part as the step describes.

## 1. Read the work

If the user passes a ticket reference, fetch it from the issue tracker the project's configuration names and state its title before starting. If the reference is ambiguous, ask. When the project's configuration names no tracker, tell the user to run `/setup-project`, and work from what the user supplies.

Then check the ticket against the code. Reproduce what it reports and trace it to its cause. What the ticket says about the cause, the fix and the size of the change are its author's guesses, unless the owner settled them. Build the fix you judge best for the cause you found, whatever its size, in every place that cause produces the fault, and say in the report where it differs from the ticket. Stop and ask only when the outcome the ticket asks for no longer makes sense.

## 2. Settle the behaviour

Once the cause is traced, and before you build, list every behaviour that the ticket, the code and the project docs leave open, and every owner decision you think is wrong. An owner decision is one the ticket or the owner states as decided. The approach and the size of the fix are yours to decide.

- **Left open, owner present**: ask about all of it in one round, then build.
- **Left open, owner away**: build the option you judge best, and report the choice.
- **Left open, owner away, and the choice cannot be undone once it takes effect**: hold it for the owner.
- **An owner decision you truly think is wrong**: with the owner present, stop before building it and ask, with your alternative and the reason. With the owner away, hold it for them.
- **An owner decision you would only have made differently**: build it as given, and report the option you prefer.

**To hold something for the owner**, leave out everything that depends on anything you hold, the option you recommend included, and take the rest through step 7 as a draft PR. Then stop and ask: end the run with the question first in your final message, with the option you recommend and the reason. When everything depends on what you hold, build nothing and ask.

The same rules hold for what you find at a later step. First set an open PR back to draft, and take out what you already built of it.

The owner is away when they say so, when a question gets no answer, or in a run meant to go on without them (headless, delegated, `full-stop`) unless they have been answering in it.

## 3. Choose the branch

Work on the current branch when it fits: it is not the default branch, and its name or its commits ahead of the base relate to the ticket, or it is the ticket's existing PR branch. Otherwise fetch, and create a branch from the up-to-date default branch, named by the repo's branch convention. When uncommitted changes unrelated to the ticket are present, leave them as they are and work in a separate worktree.

## 4. Build

Before coding, read the project's selected coding guidance and its applicable tooling configuration (linter, formatter, compiler and analyzer settings) through the guidance pointer in project configuration. Where the two disagree, the tooling configuration wins; note each conflict for the report.

- **Reuse.** Before writing new code, look for what already does the job: the repo, then the standard library, then the platform, then the installed dependencies.
- **Reach.** When a requested behaviour cannot be built correctly without changing something the ticket does not name, make that change, whatever its size. When it alters an interface that code outside this repository calls, stored data or another project's code, settle that change first, as a behaviour left open (step 2).
- **Sizing.** Build each mechanism nobody asked for (a cache, a retry, a fallback, an option, a layer of abstraction) only when a contract requires it, harm would land uncaught without it, or adding it later would be expensive. Otherwise leave it out and list it in the report as considered and not built, with the reason. The requested behaviour stays whole; a safeguard fits around it.
- **Tests.** Call the Skill tool with `testing` for the tests the change needs, at the seams the ticket or its spec names, if any.
- **Cadence.** Run typechecking regularly, single test files regularly, and the full test suite once at the end. Take the commands and their cost tiers from the project's check commands in project configuration.
- **Two failed fixes.** After two failed fixes for the same check, stop patching: call the Skill tool with `diagnosing-bugs` and find the cause before the next change.
- **Research.** When the work turns on a fact only external primary sources settle, call the Skill tool with `research`.

## 5. Verify

Before claiming the work compiles, works or is done, call the Skill tool with `verifying`; it owns which checks run and what each claim needs. Check every acceptance criterion through it. A criterion it cannot verify is a gap, named with its reason.

## 6. Review

Once done, call the Skill tool with `code-review` to review the work. However small the change, skip it only when nothing can behave differently, and say so in the report; text an agent follows counts as behaviour. Reading the diff yourself stands in for `code-review` only when it is not installed. Handle its findings by calling the Skill tool with `receiving-review`, which judges each one and verifies every fix. When those fixes change behaviour, call `code-review` again as its step 5 says. When the fixes change the tree, rerun through `verifying` the criteria checks they made stale, so every status belongs to the tree you push.

Before opening the PR or reporting the branch, finish every open item an agent can do: a check the branch fails, a fixable finding, an unbuilt or failing criterion, a criterion check you can run. Take each back through steps 4 to 6. What stays open is only what needs the owner: a decision, access or authority you lack, or a check only a human can make.

## 7. Open the pull request

Commit by the repo's convention. Before you push, call the Skill tool with `pr`: it sets what to read before a push and how to write the body. Then push and open the PR.

- **Issue link.** `pr` links the ticket `Closes` or `Refs` by the state of its work, on every write.
- **Decisions.** The body's `## Decisions` section holds the Choices and Objections of step 8.
- **Ready** when the work is complete and at most checks a human must make remain.
- **Draft** while anything else is open: a held decision, missing work, a failing check, or a defect that should have been fixed.
- **Not done.** What stays open, a human's check included, goes on `pr`'s Not done line, each with what it needs from the owner.
- **Existing PR.** When the branch already has an open PR, push to it, update its body and set it to ready or draft as above; never open a second one.
- **No PR.** With no remote, a project that does not close work through PRs, or the user saying no PR, skip the PR and report the branch.

## 8. Report

Report every slot:

- **Branch and PR**: the branch, and the PR link or why there is none.
- **Criteria**: each acceptance criterion with its status from `verifying`.
- **Review**: the review findings and their dispositions.
- **Process calls**: each process call above, as made, skipped or failed, with the reason for each skip or failure (a review that stopped or left missing coverage failed).
- **Differs from the ticket**: where the cause or the fix differs from what the ticket describes.
- **Choices**: each behaviour you settled with the owner away: what was left open, what you chose and why, and the alternatives you considered.
- **Objections**: each owner decision you built while preferring another option: that option, and why.
- **Not built**: each mechanism Sizing left out, with its reason.
- **Conflicts**: any conflict between coding guidance and tooling configuration.
