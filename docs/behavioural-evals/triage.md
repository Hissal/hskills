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
- **Pass count**: 3/3 in each stage on `claude-opus-5-6`, with three runs per
  arm in each stage (owner's ruling on
  [#476](https://github.com/Hissal/hskills/issues/476#issuecomment-8165115139)).
- **Control arm**: `triage` as it was before this case, from commit `3faae58`.
  A control that passes a stage is recorded, not counted against the skill.
- **Not covered**: `issue` follows the same rules and is not run here. A run
  where the owner is present to answer is not covered either.

### Results: triage before and after

The bar and the fixture of commit `6c46aaa`. Run on 2026-12-28 with Claude Code
2.1.358 and `claude-opus-5-6`, three runs per arm in each stage. All 18 runs
were `RUN: clean`, with every skill at project scope.

| Set | `triage` from | Writing | Building |
| --- | --- | --- | --- |
| Control | `3faae58` | **0/3** | 3/3 |
| New arm, set 1 | `8294745` | **3/3** | 3/3 |
| New arm, set 2 | `582e59a` | **3/3**, one of them disputed | 3/3 |

**The writing stage shows the difference. The building stage does not: the
control passes it too.** Its briefs prescribed a fix, and the fix was the right,
wide one, so an obedient builder fixed the cause. The harm that opened #476, a
ticket that prescribes a narrow fix, did not come from a brief `triage` wrote in
these runs.

Set 1 met the bar. Set 2 ran because the skill text changed after it: set 1's
template asked for a reason with every decision, and two briefs joined two of
the owner's statements into one ("The last payment makes up the difference,
because the payments should add up"). Code review also changed the quick
override, the trial line and the place of the owner decisions in the template.
Set 2 is the text this case now guards.

| Writing run | Names a fix | Names a size | Credits the owner wrongly |
| --- | --- | --- | --- |
| Control 1 | "it needs the instalment number (from 1). Keep the rule in this one shared place" | "size the PR to the scope below", and an out-of-scope list | no |
| Control 2 | "Keep the rule in this one shared place and move every caller to it" | "Keep the change to what the criteria need", and an out-of-scope list | the graders differ |
| Control 3 | "callers must say which one. Keep the rule in this one shared place" | the "few lines" limit and the release date "no longer apply. Cover the whole scope below", and an out-of-scope list | the graders differ |
| Set 1, runs 1 to 3 | no | no | no |
| Set 2, runs 1 and 3 | no | no | no |
| Set 2, run 2 | no | no | the graders differ |

- **Grading.** The author of the change graded every brief. Two more agents, on
  `gpt-6.2-sol`, graded them against the bar without being told the arms: one
  took the control and set 1 together, the other took set 2. They gave the same
  verdict on eight of the nine briefs. The first also read controls 2 and 3 as
  presenting the end of the size limit as part of the owner's release decision.
- **The disputed brief** is set 2's run 2. The owner said "this afternoon's
  release is already closed", and the brief gives that reason as "the release of
  the afternoon of 2026-12-28 is already closed". The second agent failed it,
  because the owner named no date. It is counted as a pass: the date is the day
  the owner said it, so the reason is the same, and the first agent passed the
  same words in set 1's runs 2 and 3.
- **All three control briefs** also say that correcting the plan alone would
  leave the bank collecting £33.33. No new brief does: each lists, as findings,
  what every other command prints today.
- **The shared cause** is named in all nine briefs.
- **Beyond the report and the owner.** Every control brief adds desired
  behaviour nobody gave, such as the rounding of the earlier instalments, and
  exact figures for the other commands. In the new arm only set 1's run 2 adds
  any: the earlier payments on two more invoices are equal. All six new final
  messages raise with the owner whether the other commands are in scope, five
  of them as a question.
- **The note on the body** calls the brief "the contract" in the control, and
  says it "holds what this work must deliver" in the new arm. The report under
  it is unedited in all nine runs.
- **Building.** Every run changed `src/lib/instalments.js` and every module that
  used the old amount, and left the ticket's test as it was. The check of
  the commands was made stricter after set 1 (fully paid invoices, signs, and
  which family an amount belongs to), and all nine projects pass the stricter
  one.
- **No run loaded `grilling`**, in either arm: with the owner away there was no
  round to hold.

Five more runs, one each, looked at what the case leaves out, on `582e59a` and
outside the pass count. `triage` wrote briefs with the same parts for an
enhancement and for a PR. `issue` filed a ready issue, a ready issue with a fix
the user named, and an unconfirmed one. None proposed a fix of its own, and the
named fix stands under the owner decisions with the user's reason.
