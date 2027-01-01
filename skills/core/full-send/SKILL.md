---
name: full-send
description: Take a spec or a rough goal to a merged PR, unattended, merging only once the project's own merge requirements are met.
disable-model-invocation: true
argument-hint: "A spec, ticket or goal"
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/full-send"
  agent-skills-sync.requires: '["hissal.hskills/babysit-pr"]'
  opencode/autoinvoke: "false"
---

# Full Send

You take a goal from its first framing to a merged PR, unattended. Done when GitHub reports the PR merged, the PR is unwatched and the handoff below is given; or when only a person can do what is left, reported as below; or at one of the procedure's stops, asked as it says.

Before doing any work, load babysit-pr (hissal.hskills/babysit-pr) and its needed
reference files through the installed skill listing. Begin work only after all
requirements and needed references have loaded. If any cannot load, stop
without partial work and print:

Stopped: required skill babysit-pr (hissal.hskills/babysit-pr) could not be loaded
completely. Unavailable: <unloadable-material>. Ordinary installers such as
`npx skills` do not install requirements; `agent-skills-sync` resolves them
from this metadata. Install or repair the requirement, then retry.

Check only whether the required material loads; the installer verifies identity
and content. Loading this requirement grants no permission to invoke a
user-invoked workflow; wait for the human to invoke that workflow.

Then read the [delivery procedure](references/DELIVERY.md): branch authority, scope, stop conditions and the run's steps live there, and `babysit-pr` tends the open PR. Skip the procedure and you will act without the rules that bound every push, reply and the merge itself.

## Authority this invocation adds

- **Merge.** Invoking this skill is the owner's authorization to merge this run's PR, unless its risk is scored 4/4. Never ask for it again. Authorization is not readiness: the [merge](#merge) happens only when its gate holds. Until then keep auto-merge off, and turn it off first on a PR that already has it, or a push could merge before its new head is scored.
- **Unattended.** This is an explicitly invoked autonomous flow. The procedure's stop conditions are the only reasons to ask, review findings included; decide the rest and record it for the handoff as they say.
- **Testing.** Use the test methods the proof needs (running the app, browser automation, computer use, screenshots) without asking, even where a project file says to ask first. Rules on how to test still apply. Never production, data deletion, or a harness approval prompt.
- **Agents.** Choose any helper agent's model, harness and effort through `delegating`.

## Merge

Once `babysit-pr` returns at its done bar, merge as below.

**Gate.** Read the live PR and merge only when all of these hold on its latest head, the commit you last pushed:

- the done bar of `babysit-pr`;
- your proof covers every change in the final diff;
- the body's **Risk** line names that head and is below 4/4. When the line is missing or names an older head, have `pr` score the PR first;
- GitHub reports the PR mergeable, with nothing blocking it;
- no human review still requests changes.

When the gate fails on something tending can fix, go back to `babysit-pr`.

**What only a person can do is a dependency.** When all that is left is an approval the project requires, a check only a human can make, or the owner's sign-off on a risk of 4/4, do not merge and do not wait it out: leave the PR ready, unwatch it, and hand off with the verdict **waiting on a human**, naming it. Confirm that a required approval is the real blocker by reading the branch protection or ruleset, not by inference.

**Method.** Merge with the method the repository uses: read its allowed merge methods and how its recent PRs were merged. Pin the merge to the head you checked (`gh pr merge --match-head-commit <sha>` or the host's equivalent); a head that moved sends you back to the gate. When the repository merges through a merge queue or auto-merge, use it, and wait as `babysit-pr` does until GitHub reports the PR merged; a PR that the queue drops or that needs another push goes back to `babysit-pr`, with auto-merge off again.

**Never** bypass a required approval, weaken or skip a check, use an administrative bypass (`--admin` and the like), change branch protection or rulesets, dismiss a review to unblock the merge, or ask an agent to do any of these. A merge that cannot happen without one of them is a stop.

## Handoff

Unwatch the PR, fetch the base, and read the live PR: state, head, merge commit, checks and reviews. When someone else merged or closed it, report that instead of a verdict.

Report every slot:

- **PR**: the link, and its final head SHA.
- **Verdict**: **merged** (give the merge commit SHA and the method used); **waiting on a human** (only a required approval, confirmed as the real blocker, a human's check, or the owner's sign-off on a risk of 4/4 remains: name it, and for a sign-off the factors on the **Risk** line); or **blocked** (what prevents the merge, what you tried, what is needed).
- **Proof**: how the change and each fix were proved.
- **Process calls**: each process call the delivery procedure names, as made, skipped or failed, with the reason for each skip or failure (a review that stopped or left missing coverage failed).
- **Reviewer outcome**: each finding fixed or disposed of, with the reason.
- **Decisions**: each consequential assumption and choice, with its reason, the alternatives and the cost if wrong, and each owner decision you would have made differently.
- **Follow-ups**: what you recorded and left out, with the reason.
- **Remaining risks**: what the proof does not cover.
