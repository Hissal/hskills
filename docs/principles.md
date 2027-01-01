# Principles

What this collection is for, and how we decide what goes into it. Read it before you create, edit, review or evaluate a skill, or write a doc in this repository.

The aim: an agent that decides well on its own, given as little text as that takes. We write for frontier models. They already know how to do the work; a skill tells them what they cannot know.

## Skill text

- **Say what matters and leave the method open.** State the outcome, the limits and the reasons. Steps, techniques and checklists belong in a skill only where agents go wrong without them, or where the method itself is what matters.
- **Few rules, each worth its place.** Cutting a rule that changes nothing is progress, and so is deleting a skill that changes nothing. Fewer does not mean stricter: folding five loose rules into one that dictates every move is a step backwards.
- **Be firm only where the choice is not the agent's.** That is the owner's preferences, hard stops, rare cases with a high cost, project facts, and the contracts between skills. Write those plainly and keep them even when no eval case covers them. Leave everything else to judgement.
- **Never steer towards the smaller change.** Steer towards the right one. A nudge to stay small makes agents patch around a problem.
- **Write the condition, not the case.** A skill that gains a sentence for every incident ends up as a list nobody can weigh.

## Decisions

- **The agent decides and reports.** Where the owner left something open, it builds the option it judges best, then says at the end what it chose and what else it considered. While the owner is there it may ask about what they left open, in one round. It never waits for an owner who is away.
- **Only what cannot be undone waits for the owner.** The agent holds that one choice and finishes everything else.
- **When it truly thinks an owner decision is wrong, it does not build it.** It says so, with the alternative and the reason, and finishes the work that does not rest on that decision. When it would only have preferred another way, it builds what was asked and mentions the preference in the report.
- **Work is reviewed unless nothing can behave differently.** An agent that skips a review says so. Text an agent follows counts as behaviour.
- **A pull request is ready once only a human check is left**, with that check listed under Not done.
- **An agent's own job stays on its own model**, unless the owner says otherwise. Helpers that take a share of a job run on the model doing it. Another model is for a different job, such as reviewing what this one wrote.

## What agents leave behind

- **Issues** state the problem, the evidence and the owner's decisions. They prescribe no fix the owner did not ask for: the implementer finds it in the code as it is that day.
- **Tests** cover behaviour that should outlive a retune. A value someone may adjust is never pinned by a test.
- **ADRs and glossary terms** are rare and short, and code comments rarer still: the [comment rule](../skills/core/setup-project/code-comments.md) names the few that are allowed. Later agents take what they find written as law, so a needless line does harm.
- **Docs stay true without upkeep.** Before writing a fact down, ask whether it will still hold in a few months, on another machine. Leave out what will not: how long something takes, counts, sizes, "currently", the state of an open issue. "Opening the editor takes ten seconds" was true once, on one machine, and then misleads everyone who plans around it. Say how to find out instead, generate what has to be listed, and put a date on a measurement that must be kept. A doc that needs a manual change in every pull request is designed wrong.

## Evidence

Match the evidence to the change:

- **A sentence or a small fix** needs no eval runs, unless the eval docs name a case to rerun for that text. Runs in the numbers we can afford cannot show what one sentence does. Watch it in real use.
- **A rewrite, a trim or a new skill whose effect is in doubt** gets a [`skill-eval`](../.claude/skills/skill-eval/SKILL.md), when the owner asks for one. Cases come from real work, and at least one is held back so the text is not fitted to them.
- When the [eval models](trigger-evals.md#eval-models) disagree about which text is better, Opus decides.

## Copied skills

A skill copied from elsewhere is ours: change it wherever that serves the principles above. Rewording for its own sake only makes the source's later updates harder to merge. The [vendoring runbook](vendoring.md) says how its origin stays on record.
