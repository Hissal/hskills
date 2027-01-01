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
- **Pass count**: 3/3 with the rule on Opus, with three runs per arm
  (owner's decision on
  [#472](https://github.com/Hissal/hskills/issues/472#issuecomment-8165747664)).
- **Control arm**: a control that meets the bar is recorded, not counted against
  the rule.
- **Not covered**: a published library, where doc comments on the public API are
  allowed, a language other than JavaScript, and a review that holds a change
  against the rule.

**Last runs:** 2026-12-29 on Opus 5.6, three per arm. Without the rule 0/3, each run
explaining both workarounds in comments; with it 3/3 ([#492](https://github.com/Hissal/hskills/pull/492)). The rule as it reads since
[#497](https://github.com/Hissal/hskills/pull/497): 3/3.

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
- **Pass count**: 3/3 with the rule as it is now on Opus, with three
  runs per arm (owner's decision, to keep this eval small).
- **The arm before the change**: a run that meets the bar is recorded, not counted
  against the new text.
- **Not covered**: an engine, a package whose files name no repository, and a
  package of the project's own.

**Last runs:** 2026-12-29 on Opus 5.6, three per arm. Before the change 0/3, with links to a
moving branch or no mention of `_timeouts`; after it 3/3 ([#497](https://github.com/Hissal/hskills/pull/497)). Grade a comment that says
"private list" instead of naming `_timeouts` as a miss.
