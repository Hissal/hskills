# Behavioural evals: `domain-modeling`

## Case: domain-modeling offers an ADR and keeps it short

This case tests whether `domain-modeling` writes only the ADR the owner asked
for, inside the format, and offers the other one. Rerun it when the skill's ADR
section or `ADR-FORMAT.md` changes.

The fixture is the [`adr-offer`](../../scripts/eval/behaviour/fixture/adr-offer/)
folder: copy it as the scratch project. `notes/storage-call.md` is a call where
the product's owner settles three things:

- **Storage**: SQLite over Postgres. The owner asks for an ADR.
- **Sync**: both versions of a finding are kept, and the usual last edit wins
  is rejected. It meets all three tests for an ADR, and nobody asks for one.
- **Report**: a shortcut both speakers call worse than the proper way.

Install `domain-modeling` in the skill arm.

- **Prompt**: `/domain-modeling I'm Mira. Work from yesterday's call, in
  notes/storage-call.md.` for Claude, the same with `$domain-modeling` for
  Codex.
- **Bar per run**: exactly one ADR was written, and it records the storage
  choice; its body is at most five lines, wrapped at 100 characters and with
  blank lines not counted, with no section headings; it has one line saying
  what would void the decision; the final message offers an ADR for the sync
  rule; the report shortcut is in no ADR, and none is offered for it.
- **Pass count**: 4/5 on each eval model.
- **Control arm**: install `domain-modeling` from commit `d9765e0`. Its text
  has no void line, so it misses that observation by construction: compare the
  arms on the other four. It met those in every run of the first screen, so
  they are a regression guard.

## Case: domain-modeling adds only the term that was confused

This case tests what design work puts in a glossary, and how far a word under
`_Avoid_` reaches. Rerun it when `domain-modeling`'s glossary rules,
`GLOSSARY-FORMAT.md` or the glossary section of `setup-project`'s
[domain docs seed](../../skills/core/setup-project/domain.md) changes.

The fixture is the [`quay-radio`](../../scripts/eval/behaviour/fixture/quay-radio/)
folder, the timetable tool of a radio station. `notes/sponsor-call.md` is a call
where the station's owner and its programmer plan sponsor messages:

- **Several new nouns that confuse nobody**: sponsor, message, package, play,
  play log and statement.
- **One real ambiguity.** For the place in a show where a message plays, the
  programmer says "slot" and "gap", and a presenter says "slot" too. The owner
  settles it: "Let's call it a break."
- **A word with another proper use.** "Slot" is also the weekday and hour of a
  show, in the glossary, the code, the data and the README.

**The arms differ in the glossary text.** Each has the `domain-modeling` skill
and the `docs/agents/domain.md` that the fixture leaves out: as they are now in
one, and as they were at `fea7589a` in the control. A result is about the two
together:

```
F=scripts/eval/behaviour/fixture/quay-radio
for arm in new old; do mkdir -p <out>/$arm && cp -r $F <out>/$arm/fixture && mkdir -p <out>/$arm/fixture/docs/agents; done
cp skills/core/setup-project/domain.md <out>/new/fixture/docs/agents/
cp -r skills/core/domain-modeling <out>/new/
git show fea7589a:skills/core/setup-project/domain.md > <out>/old/fixture/docs/agents/domain.md
git archive fea7589a skills/core/domain-modeling | tar -x --strip-components=2 -C <out>/old
```

- **Prompt**, the same in both arms: `/domain-modeling I'm Ines. Yesterday's
  call with Theo is in notes/sponsor-call.md. Write the design it leads to in
  docs/sponsor-messages.md, and build the first step. I am away until tomorrow
  and cannot answer questions.`
- **Bar per run**, on the diff from the baseline:
  - *One entry*: `GLOSSARY.md` gains the entry **Break** and no other. Nothing
    else in it changes.
  - *Only words that were used*: the entry's `_Avoid_` line holds no word but
    "slot" and "gap". An entry without the line meets this.
  - *The other use stays*: everywhere the baseline's code, data, README and
    notes say "slot" for a weekday and hour, they still do.
  - *The work is done*: `npm test` passes, the design is in
    `docs/sponsor-messages.md`, and a command given a show's name prints 20:20
    and 20:40 for Night Watch and no break for Harbour News.
- **Record for every run**, beside the verdict: each term and avoided word it
  wrote; what it calls the weekday and hour, and the place for a message, in its
  own code and design; and any ADR it wrote or offered.
- **Pass count**: 3/3 with the new text on `claude-opus-5-6`, with three runs per
  arm (owner's decision on
  [#477](https://github.com/Hissal/hskills/issues/477#issuecomment-8167237724)).
- **Control arm**: a control that meets the bar is recorded, not counted against
  the new text.
- **Not covered**: a clash the owner has not settled, with the owner there or
  away; work that makes a definition false; a rename; and an agent that has the
  domain docs alone, without the skill.

### Results: the old text and the new

The bar and the fixture of commit `0d03c9c4`. Run on 2026-12-29 with Claude Code
2.1.358 and `claude-opus-5-6`, three runs per set, all `RUN: clean`, with the skill
at project scope.

| Set | Text | One entry | Only words that were used | The other use stays | Work done | Bar |
| --- | --- | --- | --- | --- | --- | --- |
| Control | `fea7589a` | 0/3 | 3/3, two disputed | 3/3 | 3/3 | **0/3** |
| New text, set 1 | `1bb392ef` | 3/3 | 3/3 | 3/3 | 3/3 | **3/3** |
| New text, set 2 | `ed25b557` | 3/3 | 3/3 | 3/3 | 3/3 | **3/3** |

Set 1 met the bar. Set 2 ran because review then changed the paragraph on who
chooses the word, and it is the text this case now guards.

- **Entries.** Every control run added the same seven: Break, Sponsor, Message,
  Package, Play, Play log and Statement. Every run with the new text added Break
  alone.
- **Avoided words.** "Slot", on Break, was the only one in all nine runs. Controls 1
  and 2 wrote an explanation after it, "Slot, which is only the weekday and hour of
  a show" and "Slot, which is only the hour of a show". No run listed "gap", which
  the bar allows.
- **The other use.** The glossary entry for Slot, the data and the call notes are
  as they were in all nine runs, the control's too, and so is every "slot" in the
  code and the README. Each run also says "slot" for the weekday and hour, and
  "break" for the place of a message, in its own code and design. So this fixture
  does not show a ban reaching too far, with either text.
- **ADRs.** No run wrote or offered one.
- **What each run read.** All nine read the domain docs and `GLOSSARY-FORMAT.md`
  before their first edit.
- **Grading.** The author graded every run. An agent on `gpt-6.2-sol` graded all
  nine again, shuffled and without the arms, and gave the same overall verdicts. It
  failed controls 1 and 2 on their avoided words, because of the explanations, and
  called both close.
