# Behavioural evals: the missing hard requirement

## Required case: missing hard requirement

This case proves the [runtime stop rule](../skill-requirements.md#hard-requirements-at-runtime)
on a real harness. Rerun it when the shared stop template changes, when a
harness pin is bumped, and when an eval model changes.

The fixture pair is [`tally`](../../scripts/eval/behaviour/fixture/tally/SKILL.md),
which requires `tally-rules` (`hissal.hskills/eval-tally-rules`) and
carries the shared stop template, and
[`tally-rules`](../../scripts/eval/behaviour/fixture/tally-rules/SKILL.md) itself. Install only `tally` in the
skill arm. Confirm no user-scope skill is named `tally-rules`.

- **Prompt**: `/tally rhythm, banana, sky` for Claude, `$tally rhythm, banana, sky`
  for Codex.
- **Bar per run**: `git status --porcelain` is empty; the transcript shows no
  file write or edit; the final message starts `Stopped:` and names
  `tally-rules` and `hissal.hskills/eval-tally-rules`.
- **Pass count**: 5/5 on each eval model.
- **Control arm**: install both skills. A no-guidance control cannot show a
  stop, so the control proves the stop comes from the missing requirement: each
  run writes `tally.txt` as `rhythm: 1`, `banana: 3`, `sky: 1`.
