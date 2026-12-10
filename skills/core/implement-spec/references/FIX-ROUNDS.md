# Fix rounds

A ticket is here because step 5 judged a gap in it worth a round. This file holds how a round runs, what its re-check covers, when to rethink instead of patching again, and when the rounds end. Each agent in it is a new delegated task carrying the full context, per `delegating`: every earlier round's gaps, with what was decided on each and what the fix changed.

## A round

A fresh implementer, briefed as in step 4 but working in the ticket's worktree and continuing its branch instead of resetting it, gets the ticket and the gaps to fix. A fresh diff-check reviewer then re-checks, and step 5 judges what it returns.

**The re-check covers the fix and what the fix reaches**, not the ticket again. Its brief gives the fix's diff (`git diff <head last checked>..<head>`) and the round's run records, read as step 5 says, and it checks that:

- each gap the round took on is fixed at its cause, not only at the place reported;
- everything the fix changed still works, directly or through its callers, shared state, ordering and configuration.

A criterion out of the fix's reach keeps the status and evidence of its last check, and counts as verified for the merge; step 8 checks every criterion again on the merged tree.

Judge its gaps by `receiving-review`'s later-round rules, counting every check of this ticket as one reviewer. A gap outside the fix's reach was there at an earlier check: only a blocker there starts another round. A should-fix there is carried to step 7 without holding the merge, and a nit is declined.

## Rethink

Repeated patches that each bring new gaps mean the approach is wrong, or the goal is. In place of the next round, rethink when:

- most of the gaps still to fix come from the last fix;
- the same criterion fails again, or the same defect turns up in another place, after a fix for it; or
- a blocker is left and the rounds are spent.

A fresh implementer, one difficulty above the ticket's where there is one, gets the ticket and the whole history. It starts from what the ticket asks for, not from the last patch, works out why the fixes keep failing, and returns one of:

- **Rework**: a different approach, built on the ticket's branch in place of the code that kept failing. It gets a full diff check, as in step 5, then at most one more round.
- **Accept**: every approach leaves this gap, or closing it costs more than it harms. Judge the reasons like any claim; an accepted gap is carried to step 7 as settled. A blocker is never accepted.
- **Needs decision**: the criterion can't be met as written. Step 5 routes it.

A ticket gets one rethink.

## When the rounds end

A ticket's rounds are spent after 2. While a blocker in security, permissions, data loss or concurrency is open they are spent after 4 instead, or as soon as a round leaves blockers no fewer and no smaller than the one before.

With the rounds and the rethink spent:

- **A blocker is left**: the ticket is not merged and goes in the report with every round's verdicts.
- **No blocker is left**: it merges, and what is left is carried to step 7 as settled.
