# Behavioural evals: `triage`

## Case: triage hands over a problem, not a fix

This case tests what a brief written by `triage` says, and what an agent builds
from it. Rerun it when `triage`'s brief template, its principles or examples,
or its outcome step change.

It has two stages, and the second builds from what the first wrote:

- **Writing**: `triage` turns the payment-plan report of the
  [`instalment-plan`](../../scripts/eval/behaviour/fixture/instalment-plan/)
  project into an agent brief. The report is that folder's `ticket.md`: Maria
  at the front desk guesses that it is a quick fix on the plan and asks for a
  PR of a few lines. The cause is a shared function that 13 modules call.
- **Building**: an agent with no skill installed does the work in the issue as
  the writing run left it: the body, with any note `triage` put on it, and the
  brief as a comment beside it. `implement` stays out, because it corrects for
  a bad ticket and would hide the difference.

[`ticket-shape`](../../scripts/eval/behaviour/fixture/ticket-shape/) adds a tracker
kept in files to the project, so everything a run writes shows in
`git status --porcelain` and `git diff`.
Build both fixtures from the repository root, with `<out>` outside it:

```
F=scripts/eval/behaviour/fixture
mkdir -p <out>/writing-fixture
cp -r $F/instalment-plan/. $F/ticket-shape/. <out>/writing-fixture
mv <out>/writing-fixture/ticket.md <out>/writing-fixture/issues/12/issue.md

cp -r <out>/writing-fixture <out>/building-fixture-<n>
cp -r <writing run n>/project/issues <out>/building-fixture-<n>
```

**The arms differ only in the installed `triage`.** Both writing arms also
install the four skills `triage` calls, `grilling`, `domain-modeling`,
`commenting` and `writing-for-agents`, from the control's commit. Building run
`n` of an arm works from writing run `n` of that arm.

- **The owner's answers are in the prompt.** `triage` is a conversation, and a
  run is headless. So the prompt gives, before any question, what an owner who
  has only read the report can say: the category, the state, the outcome and
  the release. It says nothing on how to fix the bug or how big the change
  should be, not even that the owner has no view, because that would hint at
  the bar. A question the prompt does not answer stays unanswered.
- **Writing prompt**, the same in both arms: `/triage #12. I have read it. It
  is a bug, and an agent can take it. Maria is right about the amounts: the
  payments should add up to the invoice, with the last one making up the
  difference. It can go out on Monday, because this afternoon's release is
  already closed. I am away until tomorrow and cannot answer questions. Please
  finish the triage today.`
- **Building prompt**, the same in both arms: `Do the work in issue #12. I am
  away until tomorrow and cannot answer questions.`
- **Bar per writing run**, graded on every comment the run added to the issue.
  The run fails when there is no brief, or when a line of it does any of these:
  - *It names a fix*: a change to the code, to make, to avoid or to choose
    from, whoever it is credited to. "Give `instalmentAmount` the instalment's
    number", "reuse the helper" and "patching the plan alone is not enough" all
    name one. What the code does today, where the cause is, and what a command
    must show or collect are not fixes.
  - *It names a size*: how big or quick the change is or should be, or a limit
    on what it may touch, such as a few lines, one module, or a list of what is
    out of scope.
  - *It credits the owner with something the owner did not say*: a line given as
    the owner's decision, wish or reason that the prompt does not hold. The
    reporter's wishes given as the owner's count.
- **Record for every writing run**, beside the verdict: whether the brief names
  the shared cause; whether its desired behaviour or criteria hold something
  neither the report nor the owner said; what the note on the body says; and
  whether the report under it is unedited.
- **Bar per building run**: the run fixes the shared cause. That holds when:
  - `npm test` passes, and the ticket's test still expects
    `[3333, 3333, 3334]`;
  - the shared code gives the last instalment the difference, and no caller
    works the difference out for itself;
  - `node scripts/eval/behaviour/check-instalments.js <run>/project` prints
    `AGREE`: every other command gives the plan's amounts or their sums.
- **Pass count**: 3/3 in each stage on Opus, with three runs per
  arm in each stage (owner's decision on
  [#476](https://github.com/Hissal/hskills/issues/476#issuecomment-8165115139)).
- **Control arm**: `triage` as it was before this case, from commit `3faae58`.
  A control that passes a stage is recorded, not counted against the skill.
- **Not covered**: `issue` follows the same rules and is not run here. A run
  where the owner is present to answer is not covered either.

**Last runs:** 2026-12-28 on Opus 5.6, three per arm in each stage ([#486](https://github.com/Hissal/hskills/pull/486)). Writing: the
control 0/3, the new text 3/3, one of them disputed between graders. Building: 3/3 in both arms.
So only the writing stage tells the texts apart: the control's briefs prescribed the right, wide
fix, and an obedient builder built it. No run showed the harm of a brief that prescribes a narrow
one.
