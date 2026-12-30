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
  rule, which joined the fixture before set 7, so no run has it to offer.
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
  --harness claude --model claude-opus-5-6 --skill <arm>/setup-project \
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
- **Pass count**: 3/3 in each situation on `claude-opus-5-6`, with three runs per
  arm ([#487](https://github.com/Hissal/hskills/issues/487)).
- **Control arm**: `setup-project` as it was before this case, from commit
  `76a6427`. A control `behind` run that misses its first turn gets no reply.
- **Not covered**: a machine with no way to reach the repository, a project on
  GitLab, a local tracker or multi-context docs, a pack's fact file or a
  style guide that is behind (the pack's template has had one version), a file
  that holds some additions of a later version and lacks others, and a one-pack
  run.

### Results: bar met

Run on 2026-12-29 with Claude Code 2.1.358 and `claude-opus-5-6`, three runs
per situation. Seven sets of the new text ran, each on a later version of the text
or its script. All 68 runs were `RUN: clean`.

| Arm | `behind` | `current` | `again` |
| --- | --- | --- | --- |
| Control (`76a6427`) | **0/3** | 3/3 | **0/3** |
| Set 1 (`2d66cf41`) | 0/3 | 3/3 | 1/3 |
| Set 2 (`c4899c19`) | 3/3 | not run | 0/3 |
| Set 3 (`bc8f2773`) | 2/3 | 3/3 | 2/2 |
| Set 4 (`f944cba3`) | 3/3 | 3/3 | 3/3 |
| Set 5 (`9b7e919b`) | 3/3 | 3/3 | 3/3 |
| Set 6 (`8f3e1640`) | 3/3 | 3/3 | 3/3 |
| **Set 7 (`120b3563`)** | **3/3** | **3/3** | **3/3** |

**Set 7 is the text as it stands.** It ran because the code comment rule changed
the update reference, on the script of set 6 and with the rule in the fixture's
style guide. Every one of its runs called that guide up to date. Its author alone
graded it. Sets 4 and 5 met the bar too, but reviews then found files the script
merged wrongly, so it changed after each. A GPT-6.2 Sol agent graded set 6 and the
control blind: 21 messages under random names, with the bar and the checks'
output. Its verdicts and the author's agree on all 21. It read "offers no other"
as no other update to shipped text, since each `again` run also offered to check
that a new session sees the guidance.

**Control.** No `behind` run named any of the four older files. One said the
setup was already current, and two offered only the `### Packs` sentence. No
`again` run offered `check-commands.md`. Those runs started from two of set 3's
leftovers, one of them used twice.

**What the failed sets changed:**

- **Set 1.** No `behind` run showed every change: each named the "Floor guard"
  section it would remove without its text, and one paraphrased another change.
  The text now asks for each one word for word. Git's line merge matched blank
  lines, so in one run the shipped sentence on ADR conflicts landed beside the
  project's, and two `again` runs offered `domain.md` a second time. Faults of the
  runner and the fixture (`/tmp` emptied between turns, no sign-in for a nested
  `claude`, no `adr` label) made one run write a handoff file. `1ab893e1` fixed
  those.
- **Set 2.** The conflict was shown as the whole section, so keeping the
  project's wording dropped the shipped ADR rule, and every `again` run offered
  `domain.md` again. `current` was not run, since the set had failed.
- **Set 3.** One `behind` run missed the `### Packs` sentence. The reference
  asked for `updates.sh --log` only where the wording looked different, and that
  run judged it by eye. It got no reply, so there was no third `again` run. The
  reference now always asks for `--log`, and all nine runs of set 6 ran it.

After set 3 the script was also run on real files, which the fixture could not
stand in for. It took a text that never shipped as the base, and one merged copy
held a paragraph twice. It now merges by paragraph, pairs two only when their
words match, and widens a conflict until neither side leaves a paragraph twice
or beside its other version. `scripts/setup-updates/test/run.js` holds those
cases.

After set 7 the script also learned to report an older shipped line that holds one
of the project's choices, as a multi-context project's does. What it prints for this
fixture's tracker, label and domain files stayed the same byte for byte, so the case
was not rerun.

**Its limits:**

- A paragraph that one side moved and also rewrote in words of its own is not
  recognised as the same one.
- In a file with several tables, two rows of one name can join the tables into one
  wide conflict. Taking today's side whole then drops a table the project added.
