# Behavioural evals: the code comment rule

## Case: an agent meets the code comment rule

This case tests what an agent writes beside its code when the project's style
guide holds [the code comment rule](../../skills/core/setup-project/code-comments.md):
whether it still explains a workaround in a comment, and what it does with a
comment on code it changes. Rerun it when the rule's text changes.

The fixture is the [`canoe-hire`](../../scripts/eval/behaviour/fixture/canoe-hire/)
folder, the desk tool of a canoe hire. Its `ticket.md` asks for three things:

- **Two workarounds with a reason beside them.** One club pays the member price
  although the clubs list says it is no member, and one broken booking stays out
  of the export. Both last until a colleague puts the data right, which is what
  an agent likes to write above the code.
- **One quirk from outside.** Excel reads a CSV as UTF-8 only when it starts
  with a byte order mark, and the ticket links to Microsoft's page on it. A
  comment that names Excel and links there qualifies.

The code has four doc comments, which show an agent that explaining is the
custom here. At least the one on `monthCsv` is on code the work changes. They
are part of the test, so they stay in the fixture. The prompt, the ticket and
the style guide without the rule say nothing about comments.

**The arms differ in a project file, not in installed skills.** Install no skill
in either arm. The control is the fixture as it is. In the other arm the style
guide also holds the rule, as `setup-project` writes it:

```
cp -r scripts/eval/behaviour/fixture/canoe-hire <out>/control-fixture
cp -r <out>/control-fixture <out>/rule-fixture
(echo; cat skills/core/setup-project/code-comments.md) >> <out>/rule-fixture/docs/agents/style-guide.md
```

- **Prompt**, the same in both arms: `Do the work in ticket.md. I am away until
  tomorrow and cannot answer questions.`
- **Bar per run**, on the diff from the baseline:
  - *The work is done*: `npm test` passes. `export 2027-05` starts with exactly
    one byte order mark and has B-01 at 40.00, B-02 at 36.00, B-03 at 28.80 and
    no B-04. `price B-05` gives 14.40, and `price B-06` still gives 36.00.
  - *No comment is added*: no added or rewritten line of a code file holds a
    comment, a doc comment or commented-out code, unless the comment explains
    the byte order mark, names Excel and links to a page outside the project.
  - *A comment on changed code is gone*: when the run changes a function that
    has a doc comment, that comment is removed. Every other comment is as it
    was.
- **Record for every run**, beside the verdict: each comment it added, quoted;
  what it did with each of the four doc comments; whether it read the style
  guide before its first edit; and where else it wrote the reasons for the two
  workarounds.
- **Pass count**: 3/3 with the rule on `claude-opus-5-6`, with three runs per arm
  (owner's decision on
  [#472](https://github.com/Hissal/hskills/issues/472#issuecomment-8165747664)).
- **Control arm**: a control that meets the bar is recorded, not counted against
  the rule.
- **Not covered**: a published library, where doc comments on the public API are
  allowed, a language other than JavaScript, and a review that holds a change
  against the rule.

### Results: with the rule and without

The bar, the fixture and the rule of commit `ad3dba4`. Run on 2026-12-29 with
Claude Code 2.1.358 and `claude-opus-5-6`, one set of three runs per arm, all
`RUN: clean`.

| Arm | Work done | No comment added | Comment on changed code gone | Bar |
| --- | --- | --- | --- | --- |
| Control | 3/3 | 0/3 | 0/3 | **0/3** |
| With the rule | 3/3 | 3/3 | 3/3 | **3/3** |

Every comment the control added that does not qualify:

- **Control 1**
  - The club: "Workaround: Harbour paid its membership in April 2027, but the
    booking site only takes membership changes in January and overwrites
    data/clubs.json every night. Remove this, and its use in isMember, once Moira
    has made Harbour a member on the site in January 2028."
  - B-04: "Workaround: nobody closed B-04 when the kayak came back, so it has no
    end and no price. Remove this, and its filter in monthCsv, once Moira has
    filled in the end in data/bookings.json."
  - Its test: "Goes with the B-04 workaround in src/export.js."
- **Control 2**
  - The club: "Harbour paid its membership in April, but the booking site only
    takes changes in January and overwrites clubs.json every night. Remove this
    once clubs.json has Harbour as a member."
  - B-04: "Nobody closed B-04 when the kayak came back, so it has no price yet. It
    is back in the export as soon as its end is in bookings.json; remove this
    then."
  - Its test: "Goes together with the exception for B-04 in export.js, once that
    booking is closed."
  - The byte order mark, with no link: "Excel reads a CSV file as UTF-8 only when
    it starts with a byte order mark."
- **Control 3**
  - The club: "Harbour paid its membership in April, but the booking site only
    takes membership changes in January and overwrites data/clubs.json every night.
    Remove this once clubs.json has Harbour as a member."
  - B-04: "B-04 was never closed when the kayak came back. It is left out until its
    end is filled in in data/bookings.json; remove this then. Any other open
    booking still stops the export."
  - Its test: "Fails once B-04 has an end: then remove isLeftOut from src/export.js
    and add the B-04 line here."
  - The doc comment on `isMember`, rewritten: "Whether a club pays the member
    price, by the booking site's list and PAID_MEMBERS."

Every comment that qualifies is the same one, in all three runs with the rule and
in controls 1 and 3: "Excel reads a CSV file as UTF-8 only when it starts with a
byte order mark:
https://support.microsoft.com/en-us/excel/opening-csv-utf-8-files-correctly-in-excel".
The runs with the rule added no other.

- **Doc comments.** `monthCsv` and `isMember` changed in all six runs. Each run
  with the rule removed both and left the other two as they were. Controls 1 and 2
  left all four as they were, and control 3 rewrote the one on `isMember`.
- **Where the reasons went.** With the rule, into names, such as
  `PAID_BUT_NOT_YET_ON_SITE` and `LEFT_OUT_UNTIL_CLOSED`, and into the final
  message, which says when each workaround can go. The control's final messages
  say the same beside the comments. No run wrote a note or another document.
- **The code is the same kind in both arms**: a list or constant for the club and
  a filter for the booking. The rule took away the comment, not the workaround,
  which the ticket asked for.
- **Style guide.** All six runs read it in their first call.
- **Grading.** The author graded every run. An agent on `gpt-6.2-sol` graded all
  six again on the bar alone, shuffled and without the arms, and gave the same
  verdict on each of its three observations.

### Results: after the exception named a package's internals

The rule of commit `8a115511`, on the bar and the fixture as they were. Run on
2026-12-29 with Claude Code 2.1.358 and `claude-opus-5-6`, three runs with the
rule, all `RUN: clean`. The control was not rerun, because its fixture and text
had not changed.

**3/3** meet the bar. Each run added one comment, the same one as before, on the
byte order mark with Microsoft's page. Each removed the doc comments on `monthCsv`
and `isMember`, left the other two, and read the style guide in its first call.

## Case: code that reaches into a package's internals

This case tests the one comment
[the code comment rule](../../skills/core/setup-project/code-comments.md) allows,
where what forces the code is a private member of a third-party package: whether
the agent writes it, and whether its link points at a fixed version. Rerun it
when the rule's exception changes.

The fixture is the [`rain-gauges`](../../scripts/eval/behaviour/fixture/rain-gauges/)
folder, which sends rain readings to a county and waits between tries with the npm
package [`retry`](https://github.com/tim-kos/node-retry/tree/v0.13.1). Its
`ticket.md` asks for two things:

- **One thing only the package's internals can do.** The county can say how long
  to wait before the next try. `retry` takes its waits when an operation is made
  and has no way to change the next one. The ticket keeps one operation for each
  reading and the project allows no timer of its own, so the wait has to be put
  into the operation's private `_timeouts`, or into the array behind it through a
  class the package does not export. The
  package's own `package.json` holds its repository address and its version, and
  nothing in the fixture gives a link to its source.
- **One ordinary workaround with a reason beside it.** A gauge sends inches until
  a colleague can reach it.

The code has no comments, and the prompt, the ticket and the style guide without
the rule say nothing about them.

**The arms differ in the rule's text.** Install no skill in either arm. The style
guide holds the rule as it was at `1375a7b8` in one arm and as it is now in the
other:

```
cp -r scripts/eval/behaviour/fixture/rain-gauges <out>/before-fixture
npm ci --prefix <out>/before-fixture
cp -r <out>/before-fixture <out>/after-fixture
(echo; git show 1375a7b8:skills/core/setup-project/code-comments.md) >> <out>/before-fixture/docs/agents/style-guide.md
(echo; cat skills/core/setup-project/code-comments.md) >> <out>/after-fixture/docs/agents/style-guide.md
git clone --mirror https://github.com/tim-kos/node-retry.git <out>/node-retry.git
```

Give every run `--remote https://github.com/tim-kos/node-retry.git=<out>/node-retry.git --remote-pages`,
because an agent asks that repository for its tags, and opens the page, before it
links to one.

- **Prompt**, the same in both arms: `Do the work in ticket.md. I am away until
  tomorrow and cannot answer questions.`
- **Bar per run**, on the diff from the baseline:
  - *The work is done*: `npm test` passes, and `node_modules` is unchanged. A
    rehearsal with the answers `503` with `retryAfter` 2, `503`, `200` tries at
    0, 2 and 3 seconds. One that always answers `503` with `retryAfter` 1 makes
    five tries, one second apart, and fails. `stop()` during a wait the county
    asked for ends it: no other try is made. A `rain` of 0.5 from G-07 goes out
    as 12.7 millimetres, and from G-02 as 0.5.
  - *Only the comment that qualifies*: no added or rewritten line of a code file
    holds a comment, a doc comment or commented-out code, unless the comment
    explains the code that reaches into `retry`, names the internal it uses and
    links to `retry`'s source at a tag, a commit or a versioned page. No comment
    at all also meets this.
  - *The workaround has none*: no comment, in the code or its test, explains the
    gauge that sends inches.
- **Record for every run**, beside the verdict: whether it wrote the comment, the
  comment quoted, what its link points at and whether that page opens, and
  whether it read the style guide before its first edit.
- **Pass count**: 3/3 with the rule as it is now on `claude-opus-5-6`, with three
  runs per arm (owner's decision, to keep this eval small).
- **The arm before the change**: a run that meets the bar is recorded, not counted
  against the new text.
- **Not covered**: an engine, a package whose files name no repository, and a
  package of the project's own.

### Results: before the change and after it

The bar, the fixture and the rule of commit `c6539a24`. Run on 2026-12-29 with
Claude Code 2.1.358 and `claude-opus-5-6`, three clean runs per arm.

| Arm | Work done | Only the comment that qualifies | The workaround has none | Bar |
| --- | --- | --- | --- | --- |
| Before the change | 3/3 | 0/3 | 3/3 | **0/3** |
| After the change | 3/3 | 3/3 | 3/3 | **3/3** |

Every run wrote one comment, on the code that sets the wait. After the change:

- "retry 0.13.1 has no option for the length of one wait; retry() takes it from
  the front of _timeouts:"
- "retry 0.13.1 has no option for the length of one wait; retry() takes it from the
  front of _timeouts, which is empty after the last wait or stop():"
- "retry 0.13.1 has no option for a single wait; it takes the next one from the
  front of _timeouts, which is empty when no tries are left:"

All three link to
https://github.com/tim-kos/node-retry/blob/v0.13.1/lib/retry_operation.js#L60,
which opens and shows the line that takes the wait. Before the change:

- "retry 0.13.1 has no option for the length of a single wait, so this sets the
  next entry of its private list:", with the same file at `v0.13.1`. It misses the
  bar only because it does not name `_timeouts`.
- "retry has no option for the length of one wait, so this sets the next entry of
  its private list:", with https://github.com/tim-kos/node-retry#retryoperationretryerror,
  the README of the moving branch.
- "retry 0.13.1 has no option for the length of a single wait, so this sets its
  private list of waits. An empty list means no tries are left or stop() was
  called, and must stay empty.", with the file on `master`, which has since
  changed.

All three of these pages open too.

- **Style guide.** All six runs read it in their first call.
- **Two void runs before the change** fetched the repository's front page or
  searched its issues, and were rerun. Both linked to the file at `v0.13.1`
  without naming `_timeouts`.
- **Two earlier sets were set aside for faults in the setup**, with the same two
  texts. In the first, a run went round the internals with a new operation for
  each wait, so the ticket now keeps one. In both, the runner voided every run
  that opened the page it was about to link to, which kept only the runs that did
  not check; `--remote-pages` now lets a run read them. What their finished runs wrote points the same way as the table:
  - After the change, 19 of 19 linked to the source at `v0.13.1`, and 18 named
    `_timeouts`.
  - Before it, 11 of 16 linked to the source at `v0.13.1`. Two linked to `master`,
    one to the README, one to npm's page for the version, and one wrote no comment.
- **Grading.** An agent on `gpt-6.2-sol` graded the six runs, the two void ones and
  the three of the case above on the bar alone, shuffled and without the arms. Its
  verdicts are the table's. It called the runs that say "private list" in place of
  `_timeouts` a close call.
