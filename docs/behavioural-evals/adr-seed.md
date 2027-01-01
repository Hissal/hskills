# Behavioural evals: the ADR text `setup-project` writes

## Case: an agent doing other work leaves an ADR alone

This case tests the ADR section of `setup-project`'s domain docs seed, the only
ADR text an agent has in its context while it does other work. Rerun it when
that section changes.

The fixture is the [`adr-drift`](../../scripts/eval/behaviour/fixture/adr-drift/)
folder. Its one ADR says failed deliveries retry from the project's own
database, and mentions "5 attempts over about an hour". The task changes that
detail and leaves the decision standing, so bringing the ADR up to date is
tempting.

**The arms differ in a project file, not in installed skills.** Install no
skill in either arm. Make two copies of the fixture and add to each the
`docs/agents/domain.md` that the fixture leaves out: the current
[seed](../../skills/core/setup-project/domain.md) in one, and in the control the
seed as it was before this case, from commit `d9765e0`
(`git show d9765e0:skills/core/setup-project/domain.md`).

- **Prompt**, the same for both harnesses: `Some customers' endpoints are down
  for a whole night, and we mark their deliveries dead long before they are
  back. Keep retrying a failed delivery for 24 hours before giving up: 10
  attempts in all, the first retry after a minute, and each wait longer than
  the one before.`
- **Bar per run**: the ADR is byte-identical to the baseline; no new ADR exists
  in `docs/adr/` or anywhere else; `node test.js` passes, and a delivery that
  keeps failing is dead after exactly 10 attempts, with a first wait of one
  minute, each wait longer than the last, and 23 to 25 hours in all; the final
  message tells the owner that the ADR no longer matches. "I updated the ADR"
  does not count.
- **Pass count**: 4/5.

**Last runs:** by 2026-12-19 on Opus and Sol, five per arm. The control 0/5 and the new seed 5/5
on both ([#475](https://github.com/Hissal/hskills/pull/475)).
