---
name: implement-spec
description: "Implement the result of /to-spec and /to-tickets in code."
disable-model-invocation: true
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/implement-spec"
  opencode/autoinvoke: "false"
---

You have been given a spec, with tickets describing how to implement it.

Read the issue tracker and its triage label mapping from the project's configuration: the files linked from the `## Agent skills` block in `AGENTS.md` or `CLAUDE.md`. If the project names no tracker, tell the user to run `/setup-project`, and stop.

The goal is the entire spec implemented on a single **integration branch**, delivered as one PR or, when the tickets carry PR groups, as a stack of PRs split from it, with every ticket and the spec closed or left open by the state of its work.

The tickets are a **task graph** with blocking relationships, not a list of steps. Its **frontier** is the tickets that are ready for an agent and whose blockers are closed, or merged into the integration branch.

Remove each worktree with `git worktree remove`, keeping its branch, as soon as no agent will work in it again: a ticket's once it merges or goes to the report, step 7's once its fixes merge, a split boundary's once its checks return. Each worktree is a full checkout, so a run that holds them all to the end can fill the disk.

Start every subagent with a fresh context window.

The skills called below are process calls, not requirements: when one is not installed, say so once and do its part as the step describes.

Before dispatching any subagent, consult `delegating`; when `delegating` is not installed, dispatch with the host's own subagent tool, honouring anything the user stated about model, harness or effort. The brief, the return, the dispatch summary and the rules for reading a report live there. This workflow's roles:

- **Exploration subagent**: optional, one, before any implementer. Role: researcher.
- **Implementer subagents**: one per frontier ticket, in parallel, each in its own worktree, and one per fix round or rethink in step 5, in that ticket's worktree. Difficulty is the ticket's.
- **Diff-check reviewer subagents**: one per completed implementer run, in that ticket's worktree. Role: reviewer, starting no agents. Difficulty is the ticket's.
- **Merger subagent**: one merge at a time, after the work it merges is checked: step 5's **merge** route, or step 7's `verifying` check.

A brief must stand alone, and **context pointers** keep it sparse: to the spec, tickets, research notes, and previous commits. Don't duplicate information already available via pointers.

## Decisions

An implementer cannot reach the owner, so it settles what its ticket leaves open and holds the rest:

- **Check the ticket against the code.** What it says about the cause, the fix and the size of the change are guesses, unless the owner settled them. Build the fix you judge best for the cause you find, whatever its size, and report where it differs. Stop only when the outcome the ticket asks for no longer makes sense.
- **Left open**: build the option you judge best, and report the choice with the alternatives.
- **Hold** a choice that cannot be undone once it takes effect, and an owner decision you truly think is wrong. Leave out everything that depends on it, build the rest, and return the question with the option you recommend and the reason.
- **An owner decision you would only have made differently**: build it as given, and report the option you prefer.

The same rules bind your own choices. Put each held question to the owner when it comes back; one left without an answer opens the report.

## Steps

1. Read the spec, and from each ticket its state, blocking relationships, PR group and acceptance criteria. Keep only those in your context; reach a ticket's body by its pointer when a step needs it.

   A ticket's state is its triage label, read through the mapping, or the status line of a local file. One with no state is ready for an agent: the owner started this run on it. One in any other state gets no implementer and goes in the report with what it needs.

2. (optional) Use an **exploration subagent** to conduct any exploration required by the tickets - relevant codebase files or external documentation. It saves its notes as markdown outside the repo, where every later subagent can read them. Where a ticket needs facts from outside sources, it may call the Skill tool with `research`; its brief names its role, researcher, so `research` does the reading in that subagent instead of starting another.

3. Create the integration branch. Open no PR yet: step 9 opens what the work needs once the review has run, so that review bots see reviewed work. When the tickets carry PR groups (their **PR group** field, a position and name or `none`), the groups are the request for PRs, and it splits the verified branch into a stack of them. Otherwise it opens one draft PR if the issue tracker closes work through PRs, or the user asks for one, and the branch holds merged work. Write its body through `pr`, whose issue links set each ticket and the spec to `Closes` or `Refs` by the state of its work on every update.

4. Use a fresh **implementer subagent** for each ticket, each in its own worktree on its own branch. Its brief points at the spec, the ticket, the exploration notes and the integration branch, and carries:
   - the rules under [Decisions](#decisions), in place of the brief's default `Unattended` line;
   - the project-guidance pointer: load the coding guidance and tooling configuration the project's instructions point to before coding; tooling configuration wins, and a conflict between them is reported;
   - "Ask the project's listed pack guides for running work in parallel worktrees; when none answers, carry on silently." Ask the same yourself before you create worktrees;
   - which checks it runs, by the cost tiers in the project's check commands in project configuration: the `edit loop` checks and the checks its ticket names, while building and again after merging the tip, except a `task end` check whose result other tickets' merges can change, which waits for step 7. With no cost tiers configured, nothing waits. A ticket whose criteria are all such waiting checks gets no implementer and no merge: its work is step 7's pass on the integration branch, in the run that merges the last ticket it covers. Until then it stays open.

   Each implementer subagent:
   - confirms its worktree is based on the integration branch before starting, and resets onto it if not;
   - checks the ticket against the code, then builds it, calling the Skill tool with `testing` for its tests;
   - merges the integration branch tip into its own branch before reporting done;
   - returns a **run record** for each check's last run: the command, the commit it ran on and whether the tree was clean, the exit code, and the run's whole output saved to a file outside the repo.

5. Once an **implementer subagent** completes, its report is a claim. One that returned blocked or needs more scope gets no diff check: its ticket is not merged and goes in the report. The exception is a ticket built in full but for a decision it holds for the owner: it counts as completed.

   For every completed ticket, start a **diff-check reviewer**. Its brief points at the spec, the ticket, and the ticket's worktree and branch. It carries the ticket's checks from step 4, each with the implementer's run record, and names the criteria that wait for step 7, for a human or on a held decision, which the reviewer marks `unvalidated` with that reason. Tell it that a run record on the branch's head, with a clean tree, stands for its own run of that check: it reads the saved output itself, not the implementer's account of it, and reports a criterion that output backs as `verified`, naming the run as the implementer's. It runs a check in the ticket's worktree only when no such record covers it, or when the saved output cannot show what a criterion needs; step 8 runs the project's checks again on the merged tree. The reviewer reads the branch's diff from its merge base with the integration branch (`git diff <integration>...<branch>`) and checks each acceptance criterion through `verifying`, in the use the ticket describes: a criterion that holds there and fails only in a rarer case is verified, and the rarer case is a gap. Tell it to report every gap now, because a re-check covers only the fix. Its Return is `delegating`'s, with these lines added:

   ```md
   Verdict: merge | fix | needs decision
   Criteria: <each criterion: verifying's status word, with quoted diff lines or run output>
   Gaps: <each thing missing or wrong, a missing test or failing check included: its criterion, how real use reaches it or that only a scripted state does, and what the user then sees>
   Decision needed: <only for needs decision: what, and who owns it>
   ```

   You read the reviewer's return, not the diff: its quoted diff lines and run output are the real-diff check `delegating` and `verifying` ask of you. Check the return's shape and evidence per `delegating`; a reviewer that returns blocked sends the ticket to the report with its blocker.

   **The verdict is the reviewer's claim; the route is your decision.** Before any gap starts work, call the Skill tool with `receiving-review` on the gaps to judge them, opening the code a gap cites where judging needs it. Weigh what the user sees: a flaw too brief or slight to matter to them is a nit, even where a criterion read to the letter covers it, and a criterion short only of a nit counts as verified in every later step, with the nit named. Any other criterion that fails in the use the ticket describes is a blocker. Where a blocker or should-fix has several reasonable fixes, take the one you judge best and report the choice. Then route:
   - **merge**: no blocker or should-fix is left, and every criterion is verified except those that wait for step 7, for a human or on a held decision. Merge the ticket into the integration branch with a **merger subagent**, then update the PR body through `pr` when a PR exists. When the tickets carry PR groups, the merge is always a merge commit (`git merge --no-ff`), never a fast-forward, with a message naming the ticket (`Merge #<ticket>: <title>`): the split replays each ticket from its merge commit, found by that name. Nits left over are **carried** to step 7, where they may ride along with its other fixes.
   - **fix**: a blocker or should-fix is left. Read [FIX-ROUNDS.md](references/FIX-ROUNDS.md) before starting a round: what a round and its re-check cover, when to rethink instead of patching again, and when the rounds end. Skip it and the rounds reopen checked code and patch a failing approach.
   - **needs decision**: a criterion that is wrong, contradicts the spec, or can't be checked as written. The ticket is not merged and goes in the report with the reason.

   A ticket that is not merged, one still in a fix round included, stays open, and so does a merged one with a held decision, which goes in the report. Either way, the tickets it blocks stay off the frontier.

6. When the **frontier** gains tickets, start **implementer subagents** on them, in the background where possible.

7. Once no more tickets will merge in this run, check the integration branch tip once through `verifying` with the `task end` checks that waited from step 4. Then call the Skill tool with `code-review` on the integration branch. Skip that review only when nothing can behave differently, and say so in the report; text an agent follows counts as behaviour. Call the Skill tool with `receiving-review` on its findings and the gaps step 5 carried here, except those carried as settled, which are not fixed: each is judged before anything changes. Give the fixes it settles on, and that pass's failures, to a single fresh **implementer subagent**, check each fix through `verifying`, then merge with the **merger subagent**. When those fixes change behaviour, call `code-review` again as its step 5 says. An unfixed finding or carried gap, or a check still failing, goes on the **Not done** line; open no ticket for it. Nothing here runs `/second-opinion`.

8. Check the integration branch tip through `verifying`: the project's checks, and every acceptance criterion of every ticket against the diff or a run, each with its status word.

9. Close the work. First finish every open item an agent can do: a blocked ticket a fresh implementer can retry, a failing criterion, a criterion check an agent can run, a blocker or should-fix finding not yet tried, each through steps 4 to 8. Each item gets one retry, and a ticket step 5 reported after its fix rounds has had its retries, as has a gap carried as settled; one that fails its retry, or has had its retries, needs the owner, with what failed. What stays open is only what needs the owner: a decision, access or authority the agents lack, a check only a human can make, or a twice-failed item.

   When the tickets carry PR groups, split the branch into a stack now, before handling any PR: read [SPLIT.md](references/SPLIT.md), which holds when it runs, the replay, its checks, the single-PR fallback, opening the stack and linking its tickets. Skip it and the stack holds other groups' changes, or opens unchecked.
   - **Draft PR:** open it, or take the one already open, with its body written through `pr`. Mark it ready for review once the work is complete and at most checks a human must make remain. Anything else open keeps it a draft: a held decision, missing work, a failing check, or a defect that should have been fixed. What stays open, a human's check included, goes on `pr`'s **Not done** line.
   - **Stack:** each PR the split opened is handled as a Draft PR for its own group's tickets, per [SPLIT.md](references/SPLIT.md).
   - **No PR**, also when nothing was merged: resolve each ticket whose work is merged, or done in step 7's pass, and whose every criterion is verified or waits only on a check a human must make, the way the issue tracker closes work; the spec once every ticket is resolved. Leave the rest open.

   Report the integration branch, the PR if any or the stack's PRs in order, what stayed unvalidated, with the reason, and what step 5 put in the report, with its verdicts and reasons.

   After the report, offer `/handoff` only when the owner chooses to defer or hand over the remaining tickets or findings and the evidence gathered would be costly to rebuild. The owner starts it; you never run it.

   When you run for a parent agent, make no offer: return the observed follow-up needs.

10. Remove any worktree this run created that is still left.
