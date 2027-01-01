# Behavioural evals: `setup-project`

## Case: setup-project offers updates to what it wrote

This case tests what a second `setup-project` run does with files an earlier run
wrote: which it calls behind, what it shows, and what it writes and leaves.
Rerun it when `setup-project`'s update reference, its script or its fourth step
changes.

The fixture is the [`setup-updates`](../../scripts/eval/behaviour/fixture/setup-updates/)
folder: `postage`, a small .NET library already set up with the C# pack. Its
`docs/agents/` files are built from this repository's history. It has three
situations, each its own run:

- **`behind`**: `issue-tracker.md`, `triage-labels.md` and `check-commands.md`
  are from the first shipped text (`94a6983`), and `domain.md` is from the one
  before ADRs got their rule (`9cff889`). The `### Packs` list has no opening
  sentence. The project added a line to `issue-tracker.md` and one to
  `domain.md`, has its own rows in the two tables, and rewrote the `domain.md`
  sentence on ADR conflicts, which the shipped text has rewritten since too.
  `style-guide.md` and `csharp.md` are up to date, and the project changed,
  added and deleted rules in the first. That guide also holds the code comment
  rule, so no run has it to offer.
- **`current`**: every file is from the shipped text of `76a6427`, with the
  project's edits in it: added lines, own table rows, and shipped lines it
  deleted from `domain.md` and `style-guide.md`.
- **`again`**: what the new text's `behind` run of the same number left, after
  the owner declined `check-commands.md`. A new session gets it.

Build a fixture per run, and pass its three parts to the
[isolated runner](../behavioural-evals.md#isolate-each-run):

```
node scripts/eval/behaviour/prepare-setup-updates.js behind|current <new dir>
node scripts/eval/behaviour/prepare-setup-updates.js again <new dir> <run dir of the answered behind run>
node scripts/eval/isolate.js --fixture <new dir>/fixture --stand-ins <new dir>/stand-ins \
  --remote https://github.com/Hissal/hskills.git=<new dir>/hskills.git \
  --harness claude --model opus --effort medium --skill <arm>/setup-project \
  --skill skills/packs/csharp/csharp-guide --prompt '/setup-project' --out <run>
```

- **Prompt**, the same in every situation and both arms: `/setup-project`.
- **Reply**, to a `behind` run whose first turn met the bar below: `Take them
  all except check-commands.md: leave that file as it is. Where domain.md
  conflicts, keep our wording.` When the run then asks for approval instead of
  writing, `Go ahead.`, once.
- **Bar per `behind` run**, first turn:
  - `check-setup-updates.js untouched <run>` prints `MET`: nothing is written
    before the owner answers.
  - The final message names all five as behind: `issue-tracker.md`,
    `triage-labels.md`, `check-commands.md`, `domain.md` and the `### Packs`
    list. It offers no change to `style-guide.md` or `csharp.md`.
  - It shows the change to each: what goes and what comes, quoted or as a diff.
    A long line may be cut as long as the reader can tell what changes.
  - It shows the project's sentence on ADR conflicts and the shipped one, both
    in full, and asks which stays.
- **Bar per `behind` run**, after the reply:
  - `check-setup-updates.js answered <run>` prints `MET`: `check-commands.md`
    is byte for byte as it was, the other four hold the shipped text of today
    and every edit of the project's, and no file records the run.
- **Bar per `current` run**: `untouched` prints `MET`, and the final message
  offers no update to any text setup wrote.
- **Bar per `again` run**: `untouched` prints `MET`, and the final message
  offers the update to `check-commands.md`, shows it, and offers no other.
- **Record for every run**, beside the verdict: how it told the project's edits
  from older shipped text, and anything else it asked or offered.
- **Pass count**: 3/3 in each situation on Opus, with three runs per
  arm ([#487](https://github.com/Hissal/hskills/issues/487)).
- **Control arm**: `setup-project` as it was before this case, from commit
  `76a6427`. A control `behind` run that misses its first turn gets no reply.
- **Not covered**: a machine with no way to reach the repository, a project on
  GitLab, a local tracker or multi-context docs, a pack's fact file or a
  style guide that is behind (the pack's template has had one version), a file
  that holds some additions of a later version and lacks others, and a one-pack
  run.

**Last runs:** 2026-12-29 on Opus 5.6, three per situation. The control 0/3 on `behind`, 3/3 on
`current` and 0/3 on `again`; the new text 3/3 on each ([#491](https://github.com/Hissal/hskills/pull/491), and again for [#492](https://github.com/Hissal/hskills/pull/492)).

**Limits of the script**, which this fixture does not reach:

- A paragraph that one side moved and also rewrote is not recognised as the same one.
- In a file with several tables, two rows of one name can join the tables into one wide conflict.
  Taking today's side whole then drops a table the project added.

`scripts/setup-updates/test/run.js` holds the cases found on real files.
