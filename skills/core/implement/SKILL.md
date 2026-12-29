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

Done when every requested behaviour is built, every acceptance criterion carries a status from `verifying`, every review finding has a disposition from `receiving-review`, and the work is pushed to a pull request (or the branch is reported when no PR applies).

Project facts come from project configuration: the files linked from the `## Agent skills` block in `AGENTS.md` or `CLAUDE.md`. Ask the project's listed pack guides for how often to run tests and checks; take the answer as this work's cadence, and carry on silently with the cadence in step 3 when none answers.

The calls below to `tdd`, `diagnosing-bugs`, `research`, `verifying`, `code-review`, `receiving-review` and `pr` are process calls, not requirements: when one is not installed, say so once and carry on doing its part as the step describes.

## 1. Read the work

If the user passes a ticket reference, fetch it from the issue tracker the project's configuration names and state its title before starting. If the reference is ambiguous, ask. When the project's configuration names no tracker, tell the user to run `/setup-project`, and work from what the user supplies.

Then check the ticket against the code. Reproduce what it reports and trace it to its cause. What the ticket says about the cause, the fix and the size of the change are its author's guesses: when the cause is where the ticket says and its fix removes it, build that fix. When the cause lies elsewhere, or produces the same fault in places the ticket does not report, build the fix the cause needs and name the difference in the report.

## 2. Choose the branch

Work on the current branch when it fits: it is not the default branch, and its name or its commits ahead of the base relate to the ticket, or it is the ticket's existing PR branch. Otherwise fetch, and create a branch from the up-to-date default branch, named by the repo's branch convention.

- When the fit is unclear, ask once.
- When uncommitted changes unrelated to the ticket are present, stop and ask before switching branches.

## 3. Build

Before coding, read the project's selected coding guidance and its applicable tooling configuration (linter, formatter, compiler and analyzer settings) through the guidance pointer in project configuration. Where the two disagree, the tooling configuration wins; note each conflict for the report.

- **Reuse.** Before writing new code, look for what already does the job: the repo, then the standard library, then the platform, then the installed dependencies.
- **Reach.** When a requested behaviour cannot be built correctly without changing something the ticket does not name, make that change, whatever its size. Ask the user first only when it alters an interface that code outside this repository calls, stored data or another project's code.
- **Sizing.** Build each mechanism nobody asked for (a cache, a retry, a fallback, an option, a layer of abstraction) only when a contract requires it, harm would land uncaught without it, or adding it later would be expensive. Otherwise leave it out and list it in the report as considered and not built, with the reason. The requested behaviour stays whole; a safeguard fits around it.
- **Tests.** Call the Skill tool with `tdd` where possible, at pre-agreed seams.
- **Cadence.** Run typechecking regularly, single test files regularly, and the full test suite once at the end. Take the commands and their cost tiers from the project's check commands in project configuration.
- **Two failed fixes.** After two failed fixes for the same check, stop patching: call the Skill tool with `diagnosing-bugs` and find the cause before the next change.
- **Research.** When the work turns on a fact only external primary sources settle, call the Skill tool with `research`.

## 4. Verify

Before claiming the work compiles, works or is done, call the Skill tool with `verifying`; it owns which checks run and what each claim needs. Check every acceptance criterion through it. A criterion it cannot verify is a gap, named with its reason.

## 5. Review

Once done, call the Skill tool with `code-review` to review the work. Review every change, a small one included: reading the diff yourself stands in for `code-review` only when it is not installed. Handle its findings by calling the Skill tool with `receiving-review`, which judges each one and verifies every fix. When the fixes change the tree, rerun through `verifying` the criteria checks they made stale, so every status belongs to the tree you push.

Before opening the PR or reporting the branch, finish every open item an agent can do: a check the branch fails, a fixable finding, an unbuilt or failing criterion, a criterion check you can run. Take each back through steps 3 to 5. What stays open is only what needs the user: a decision, access or authority you lack, or a check only a human can make.

## 6. Open the pull request

Commit by the repo's convention. Before you push, call the Skill tool with `pr`: it sets what to read before a push and how to write the body. Then push and open the PR.

- **Issue link.** `pr` links the ticket `Closes` or `Refs` by the state of its work, on every write.
- **Ready** only when `verifying` verified every acceptance criterion.
- **Draft** otherwise, and what stays open goes on `pr`'s Not done line, each with what it needs from the user.
- **Existing PR.** When the branch already has an open PR, push to it and update its body; never open a second one.
- **No PR.** With no remote, a project that does not close work through PRs, or the user saying no PR, skip the PR and report the branch.

## 7. Report

Report every slot:

- **Branch and PR**: the branch and the PR link, or the branch and why no PR was opened.
- **Criteria**: each acceptance criterion with its status from `verifying`.
- **Review**: the review findings and their dispositions.
- **Process calls**: each process call above, as made, skipped or failed, with the reason for each skip or failure (a review that stopped or left missing coverage failed), so a skipped review shows before anyone merges.
- **Differs from the ticket**: where the cause or the fix differs from what the ticket describes.
- **Not built**: each mechanism Sizing left out, with its reason.
- **Conflicts**: any conflict between coding guidance and tooling configuration.
