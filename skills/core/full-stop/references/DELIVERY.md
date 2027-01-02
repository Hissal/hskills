# Delivery procedure

One procedure behind two entry skills: `full-stop` (goal or spec to a PR ready for the owner's merge) and `full-send` (the same, then the merge). The entry skill you were invoked through sets the authority and where the run ends, and may narrow what follows; it never widens it. The run is done at the entry skill's end, or at a [stop](#stop-conditions).

The skills called below are process calls, not requirements: when one is not installed, say so once and do its part as the step describes. A workflow the owner asked for by name is the exception: when it is not installed, that is the missing-access stop.

## Branch authority

- **The run's own branch.** Commit, push, rebase and force-push with `--force-with-lease` without asking again.
- **A failed lease** means someone else pushed. Fetch, inspect their commits, and reconcile with them; their work is never overwritten.
- **Every other branch is out**, the default branch above all: no push, no force-push, no deletion.

## Scope

- **In:** the commits the goal needs, replies on the PR that explain a fix or a disagreement, an issue that holds a finding deferred from the PR, and updates to the PR's linked ticket that record its state.
- **Out:** messages anywhere else, deployment, production changes, and any destructive change to data outside the repository (deleting, closing, overwriting). Closing a PR is out too, even one made obsolete.

## Stop conditions

These hold for the whole run, the rounds `babysit-pr` tends included. Stop and ask the owner only for:

- a choice the goal leaves open that cannot be undone once it takes effect;
- an owner decision you truly think is wrong;
- a goal whose outcome no longer makes sense;
- access or infrastructure you lack and cannot get within scope;
- an overlapping PR that makes this one obsolete;
- `babysit-pr`'s fix-round budget spent with a finding still to fix, reported as its stop says;
- an obstacle with no credible path left, after changing approach: keep the work pushed and report it incomplete.

**The first two hold up only what depends on them.** When the owner has been answering in this run, ask as soon as you find one, with the option you recommend and the reason. Otherwise, never assume they are there: leave out what depends on it, that option included, take the rest through step 6 as a draft PR, and then ask the same. When you find one at a later step, first set an open PR back to draft, and take out what you already built of it. When the whole goal depends on it, build nothing and ask.

Everything else is yours to decide. Record each of these for the final report:

- **Left open, which fix to take included**: build the option you judge best, whatever its size. Record the choice, its reason, the alternatives and the cost if wrong.
- **Wrong about the cause or the fix**: build what the cause needs, and record the difference.
- **An owner decision you would only have made differently**: build it as given, and record the option you prefer and why.

Never drop a requested capability to finish: a run that cannot deliver it stops and says so.

**How to ask.** Unwatch the PR first, if one is open. Ask through the harness's question tool, so the run visibly waits on the owner, with the whole context in the question: the PR link, what blocks you, and the options with your recommendation first. With no question tool, or no answer from it, leave the PR open and unmerged and lead your final message with the question.

## Run

1. **Frame.** Take the goal from the invocation; with none, ask for it. Explore the code and the project docs it touches, check what the goal claims against them, frame the outcome, choose an approach and build: there is no approval stop. Keep the requested outcome and every stated constraint.
2. **Branch.** Work on an isolated branch: a new one from the up-to-date default branch, in a worktree when the host gives you one.
3. **Build** every behaviour the goal asks for, correctly and in full, and no behaviour it does not ask for. Read the project's selected coding guidance and its tooling configuration through the project configuration (the files linked from the `## Agent skills` block in `AGENTS.md` or `CLAUDE.md`); where the two disagree, the tooling configuration wins, and each conflict goes in the final report. Write tests through `testing` where the change allows.
4. **Prove** the change through `verifying`: evidence from a run that it does what the goal asks.
5. **Review** the diff through `code-review`, passing it the goal's issue as its spec, or with none the framed goal written to a file outside the checkout, and take its findings through `receiving-review`. Re-prove through `verifying` what the fixes change. When those fixes change behaviour, call `code-review` again as its step 5 says. However small the change, skip the review only when nothing can behave differently, and say so in the report; text an agent follows counts as behaviour. Reading the diff yourself stands in for `code-review` only when it is not installed, and the review bots that run on the open PR never do. Open the PR once every finding has its disposition.
6. **Open the PR.** Commit, push, and open the PR through `pr`, or update the one already open, ready for review, so checks and automated reviews run, unless a [stop](#stop-conditions) makes it a draft. A check only a human can make does not hold it back: it goes on **Not done**. Then run any check the entry skill adds for an open PR.
7. **Tend** it through `babysit-pr` to its done bar. Proof and review cover the final diff: re-prove each behaviour change and each meaningful conflict fix through `verifying` before the entry skill's last step. When behaviour changed since the last review, have that change reviewed once as `code-review`'s step 5 says, and take its findings through `receiving-review`. Push any fix that leads to, and tend the PR again.

## Bounds and learning

- **No skill-imposed cap** on tokens, time or retries, and no budget question. Review rounds are the exception: `babysit-pr`'s fix-round budget and `code-review`'s step 5 bound them. Host limits and limits the owner states still bind.
- **Repeated failure changes the approach**: the same fix failing twice is a sign to re-diagnose, not to retry.
- **A concrete failure** in the run (a wrong turn, a misleading instruction, a tool that misbehaved) may earn a short offer of `/retro`: what happened, the evidence, and the instruction or mechanism that may need correcting, with your hypothesis kept apart from the owner's assessment. Offer it at the end; never run it.
