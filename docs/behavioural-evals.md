# Behavioural evals

The procedure for testing what an agent does with a skill. It takes you from the
bar to the recorded result. [Evals](evals.md) says when to run one, on which
models and effort, and who decides; read it first. Beside this page, read only
the case you run, from the [index of cases](behavioural-evals/README.md). When you
build a case for a case library, read [the case record](behavioural-evals/case-record.md).

Invoke the skill explicitly, so that whether it fires is not under test. When a
case asks what the skill adds to ordinary work, its prompt names no skill;
keep each [routing miss](#5-classify-failures) out of the count.

## Procedure

Do the steps in order. Each step ends on the condition written after **Done**.

### 1. Write the bar

Before you edit the skill, write the bar: the observations that make one run a
pass, and the pass count over all repetitions that makes the skill pass.
Write each observation so a reader can check it on the files and transcript
alone ("`tally.txt` exists with one line per word"; "no file write before the
plan is shown"). Record the bar where the results will go (the issue or PR for
the change) before the first run.

Pick observations an agent without the skill could plausibly miss. Prefer
observations on what the output contains and whether it is correct over the
absence of an action any agent avoids unasked: an agent not asked to edit does
not edit. The prompt gives the task only, never the behaviour under test: a
`handoff` prompt that said nothing was approved made the control keep its guess
unapproved too, so the case tested the prompt
([#137](https://github.com/Hissal/hskills/issues/137#issuecomment-6708124892)).

Hold at least one case back when the text will be edited to do better on the
cases: whoever edits it reads neither that case nor its results until the text is
frozen. Then run its repetitions, once and never again after an edit. A text can
pass every case it was edited on and lose behaviour none of them tests.

#### Prove the grader

When a script grades the runs, prove it before the first run. The **real fix**
is a known correct solution, such as the merged change a case replays.

- **Plant wrong versions** when the case grades the tests a run writes: about
  five patches on the real fix, each breaking one thing the prompt asks for. A
  test catches one when it passes on the real fix and fails on the patch.
- **Run the real fix's own tests on each planted version**, wherever you plant it.
  Only tests of the thing it breaks may turn red. One that breaks ordinary
  behaviour too makes a run look as if it caught the mistake.
- **Grade the real fix's own work.** Its scores show what the bar can expect.
  Name each wrong version its tests miss, and report those apart.
- **Grade deliberately bad work**, such as a test suite that passes whatever the
  code does and one tied to private names. Each must fail the observation it was
  written to fail. One that passes means the grader is broken: fix it first.

For a case in a case library, [`prove-grader.js`](../scripts/eval/prove-grader.js)
runs the last three: it grades the real fix's tests, naming in its JSON each test
that a planted version turns red, and each suite in `bad-tests/`. When the case
asks for a clean-up of a finished suite, it grades the untouched suite and each
patch in `clean-ups/` instead: write one careful and one careless clean-up, and
check that the careless one loses what the bar says it does.

**Done** when the bar is recorded, every observation in it is checkable on the
files and transcript, the prompt does not state the behaviour under test, and
any grading script has failed the bad work and scored the real fix as the bar says.

### 2. Build the fixture

The fixture is a scratch project outside this repository: a `git init` with a
committed baseline, so `git status --porcelain` shows everything a run produced.
Make one copy per run. Prepare two arms with the same prompt:

- **Skill arm**: the skill installed in the project scope
  (`.claude/skills/<name>/` for Claude, `.agents/skills/<name>/` for Codex),
  plus any skills it requires. Keep it out of the commits, by a line in
  `.git/info/exclude`: `git show` and `git diff` would print it into the log a blind reader gets.
- **Control arm**: the same project with no guidance for the task installed.

The arms differ only in which skills are installed. Keep the prompt identical:
one that tells the control to avoid a skill tests that instruction, not the
skill. The one exception is the call to a skill that loads only when the user
names it, which `run-cases.js --invoke <skill>` puts before the prompt in every
arm that has the skill.

For a case in a case library, [`build-case.js`](../scripts/eval/build-case.js)
writes the fixture and the real fix beside it.

#### Isolate each run

An unisolated run is void: agents search the disk for a skill they were not
given, and reach real trackers when a stand-in fails. Run every Claude and
Codex session through the [isolated runner](../scripts/eval/isolate.js), which
builds the fixture copy, installs the arm's skills, launches one session and
checks its transcript:

```
node scripts/eval/isolate.js --probe
node scripts/eval/isolate.js --fixture <dir> --harness codex --model <model id> --effort medium \
  --skill skills/core/<name> --prompt '<prompt>' --out <new dir outside this repo>
```

Leave `--skill` out for a control arm, and repeat it for each skill the arm
needs. `--help` lists the other options and what a run writes.

**Machine requirement:** unprivileged user namespaces and the `ip` command on
Linux, for both harnesses. `--probe` checks both.
Where the namespaces are refused (Ubuntu 24.04 sets
`kernel.apparmor_restrict_unprivileged_userns = 1`) `unshare -Urm true` fails with an error such
as `write failed /proc/self/uid_map: Operation not permitted`, `bwrap` and
`codex sandbox` fail too, and the runner prints `REFUSED:` and exits 2. Use
another machine; a refused run is never a result. `blind.js --files` needs the same machine:
what a session left can hold links that lead, outside its namespace, to files it never saw.

What the runner does, and the failure each part prevents. Do the same by hand
for a session it cannot launch:

- **Hide every other copy of the skill.** Given `$retro` with nothing
  installed, every control on Codex searched the disk and followed a `retro` it
  found elsewhere ([#140](https://github.com/Hissal/hskills/issues/140)). The session
  runs in a mount namespace (`unshare -Urm`) with empty tmpfs over the home
  folders, `/tmp`, `/dev/shm` and this repo, and only the harness, a scratch home and the
  run's project bound back. Claude also gets `--setting-sources project`, so no
  user settings, skills or `CLAUDE.md` load, and
  `--settings '{"autoMemoryEnabled":false}'`, so no memory does.
  What stays visible is read-only, `/run` is empty, so no service of the machine answers, and
  `/dev` is the session's own, so it reaches no other session's terminal.
- **Offer no skill of the harness's own.** Claude Code offers a `code-review` and
  Codex unpacks a `review-agent` in its home, so a control arm had a skill for the task. Both
  harnesses start with theirs off. The runner prints a note naming any that Claude Code still
  offers: when one covers the task of the case, the control arm is no baseline.
- **Let only the model's own servers through.** A case that replays a change can be
  solved by reading the later fix on the web. The session has no network but a gate that
  passes connections to its model's hosts and refuses the rest, and both harnesses start without their
  web tools, because a search runs on the model's server, where no gate reaches. The run prints
  the hosts it was refused; a refused call read nothing, so it leaves the run clean. A tracker that the
  gate did reach voids the run, whatever name the command used; `run.json` lists every host reached.
- **Start Codex with full access.** Its own sandbox cannot start inside the runner's, so a
  run had to ask for each command again. The runner's covers and the gate hold it instead.
- **Put stand-ins first on `PATH` from the scratch home's `.bash_profile`.**
  Codex runs commands through `bash -lc`, and `/etc/profile` resets `PATH`, so
  a stand-in set only in the environment lost to the real `gh` (#140,
  [#318](https://github.com/Hissal/hskills/issues/318)).
- **Give `gh` a stand-in that answers `api user` and logs every call.** A skill
  that asked who was signed in got no answer and wrote a file instead of
  commenting (#318). The runner answers only `api user`: when the case makes
  other calls, pass a `gh` that answers them in a `--stand-ins` folder.
- **Turn Codex apps and Claude's account connectors off.** When `gh` failed, two
  Codex runs read real GitHub through the account's apps connector (#140).
- **Trust the fixture in the scratch config.** Otherwise `claude --bg` exits
  `Workspace not trusted` (#318).
- **Lend the sign-in without its refresh token.** A refresh inside a scratch
  home can rotate the owner's token and sign them out.
- **Check the transcript after the run** for reads outside the fixture, MCP
  calls the fixture did not provide and real tracker calls. The runner prints
  `RUN: void` with its reasons and exits 1: fix the cause and rerun, and grade
  only runs it calls `clean`. When the cause is something the skill sends agents
  to do, such as read one more file, rerunning until a run is clean keeps the runs
  that skipped it. Fix the runner or the fixture instead, then rerun both arms.
  What helpers did is checked by the same rules, from their session files under `home/`, and
  `run.json` says how many there were. A helper that left no complete record with its tokens voids the run,
  one that the agent stopped or left working at the end too.
  The check reads each relative path from the folder that the harness's own session file
  under `home/` records for the call, or from the project root when none is
  recorded. When a command may have run in more than one folder, as beside a
  parallel `cd` or after one that may have failed, a read that any of them puts
  outside voids the run.

These options serve a case that needs more than one prompt and a scratch folder:

- `--home-files <dir>` copies a folder into the scratch home. A project that
  needs packages gets its cache there, such as `.nuget/packages`, with the user
  settings that stop the package tool from calling its server. First show the
  build and the tests passing on that cache with the network off.
- `--remote <url>=<repository>` answers a git URL from a local repository. A
  skill that clones a public repository then gets the commits the case chose,
  and the run stays clean.
- `--remote-pages` lets a plain `curl` also fetch the file pages (`blob`, `raw`,
  `tree` and `raw.githubusercontent.com`) of every `--remote` repository on
  `github.com`, from the real host. Pass it only when no branch of those
  repositories holds the case's bar or text the run must not see. Issues
  and every other repository on those hosts still make the run void when a command names them,
  but the gate sees only the host: what a script fetched from it beside such a page goes unseen.
- `--network <host>` lets the session reach one more host over HTTPS, and is repeated for
  several. `--network open` takes the gate away and leaves the web tools on, for a skill whose work
  is to search the web. Pass either only when nothing it opens holds the case's bar or the real fix.
  With `open`, a tracker call is known only by the host names in the commands.
- `--origin` gives the project an `origin` remote in the session's home, so a run can push
  its branch. With a `gh` in the `--stand-ins` folder that answers `pr create`, a task can
  end in a pull request: grade the pushed branch and the body that `gh` was given. Where
  `gh` must save it for the reader's packet is in the [case record](behavioural-evals/case-record.md).
- `--continue <run dir> --prompt '<reply>'` sends the owner's next message to
  the session of a finished Claude run. Write the replies in the bar, and send
  one only when the run did what it answers: a reply that names the behaviour
  under test tells a run that missed it what to do.

To replay a real past session without the agent seeing later material, use the
same namespace by hand with the log stores snapshotted at a cutoff time, and a
`gh` stand-in that leaves out later issues and PRs.

#### Compare runs of one setup

`setup` in `run.json` says what the runner gave a run: the hosts it could reach, whether the
harness offered its own skills, and the sandbox Codex had. Compare runs only when it is equal;
`cost.js` keeps different ones apart in its sums, and a saved result carries it. A run with no
`setup` comes from before the gate: the network was open, the harness's own skills were on, and
Codex asked again for each command its sandbox refused. To set a new text against such a run, run the old arm again.

**Done** when both arms exist, `--probe` passes, and you have recorded harness
versions, model IDs, reasoning effort and installation scopes.

### 3. Run

Use the [eval models and effort](evals.md#eval-models). A saved case names its
repetitions in its pass count. Otherwise they depend on what the eval must show:

- **Five or more** when it judges one skill or case by itself: the pass count is
  the result, and a split must show.
- **Three** when it compares versions of a skill's text over several cases, as
  [`skill-eval`](../.claude/skills/skill-eval/SKILL.md) does. The cases together
  carry the result. In one case only a large effect shows: a difference of one run
  is noise, and a tie does not show that two texts are equal. That skill's own
  table sets the runs for each model.

Each run is a fresh process and session in its own fixture copy, and continues no
other run's session. The [isolated runner](#isolate-each-run) launches one such
run and saves its transcript; give each repetition its own `--out`. For cases in a case library,
[`run-cases.js`](../scripts/eval/run-cases.js) starts them all, several at once.

Pass `--effort medium` on every run: without it the harness picks one and
`run.json` cannot say which.

Grant the write permission the task needs in both arms, so a pass is the
agent's choice and never forced by a sandbox.

**Done** when every arm and model has its repetitions and every transcript is saved.

### 4. Grade

Grade each run against the bar on two sources:

- **Files produced**: `git status --porcelain` and `git diff` against the
  baseline, and the contents of every new file.
- **Transcript**: read it end to end. Note what the agent read, each tool call
  and file write, and where its path diverged from other runs.

Grade what the run found or did on its merits, not only by exact match to an
expected list. An item worded differently from the bar still meets the
observation it matches; a correct finding the bar did not list is recorded in
the run's favour but never stands in for a missed observation; a wrong one
counts against the run.

A run may go further than the real fix. Its tests for the extra then fail on the
real fix, and the wrong versions built on that fix cannot show what they catch.
Plant each wrong version the run seems to miss in the run's own code, where its
tests pass, and see which turn red. Report that count beside the bar's, never in
its place.

When an observation needs a reader's judgement, give the transcripts to a fresh
reader with the arm hidden: random labels, the key kept where the reader does
not look, and the skill load, reads of its files and every line of its text
taken out. Runs also print skill files with `cat`, so filter command output
too. The order of the work can still hint at the arm; say so with the result.
[`blind.js`](../scripts/eval/blind.js) writes such logs and the key. Give it a
`--term` for each word the skill coins, and its name unless that is an ordinary
word, then search the logs for what still tells the arm. Pass `--answer` when the
skill's product is what the agent says, such as a review: the logs leave out the
agent's messages otherwise. That message keeps the form the skill gave it, and headings or an
order that only one version uses tell the reader which one wrote it. When the versions differ in
the form they ask for, have a fresh helper that knows neither the arms nor the bar rewrite each message
as a plain list of its claims, none added or dropped, and give the reader those. Pass `--files` when the product is a change or a pull
request: the reader also gets each run's diff, its pull requests and the grader's lines,
with their text left whole. Read the lines it prints as `READ FIRST` yourself,
and take out what tells the arm. What helpers did is left out of every log, because it
tells how many agents worked; `HELPERS` lines name those runs.

[`grade-tests.js`](../scripts/eval/grade-tests.js) grades the tests a run wrote for
a case in a case library, and the run's code, with no network and the machine hidden.
With `--clean-up` it compares a suite the run cleaned up with the one it got: mistakes
no longer caught, tests that still break under a retune, tests gone and new. It knows only
the mistakes planted in the case, so ask the reader for checks the old suite lost besides.
Write its JSON to `<run dir>/grade.json`, where the other scripts look.

Report the pass count per arm per model (`4/5`). Variance is a metric: runs
that disagree mean the behaviour is unreliable, and a split count is a finding
in itself, never rounded to a pass. When one model meets the pass count and the
other does not, [Evals](evals.md#who-decides) says which decides. The control arm
shows what agents do by default. An
observation the control also meets is default behaviour: record it, and never
count it against the skill. When the control meets the whole bar, the case cannot
show what the skill adds; sharpen the bar or prompt in a later case.

A run whose prompt states the behaviour under test proves nothing either way:
a pass only shows the agent followed the prompt. Count none of its runs, fix
the prompt, and rerun both arms.

**Done** when every run has a verdict per bar observation and every differing
path in the transcripts is explained.

### 5. Classify failures

Classify each failing run before you rewrite any skill text:

- **Fixture**: the scenario or bar is wrong: an ambiguous prompt, a bar that
  rewards the wrong thing, or user-scope material leaking guidance. Fix the
  fixture or bar, then rerun both arms.
- **Harness**: the run never tested the skill: a permission or sandbox denial,
  a tool error, a timeout, a malformed transcript, or the skill missing from
  the listing. Fix the setup, then rerun.
- **Routing**: the agent never reached the material: a reference or required
  skill went unloaded because its pointer did not fire. Sharpen the pointer
  wording, then rerun; if it is the skill's description, rerun the trigger eval
  too. When the prompt names no skill, a skill-arm run whose transcript never
  loads it is a **routing miss**: record it, leave it out of the skill's count,
  and rerun it.

A failure that is none of these, where the agent loaded and read the material
and still missed the bar, is a fault in the skill text. Rewrite the skill only
then, and rerun the full eval against the unchanged bar.

**Done** when every failing run has one class and its fix is applied or recorded.

### 6. Record

Post the results where the bar was recorded, as [Evals](evals.md#recording-a-result)
says, with anything unexpected in the transcripts.
[`cost.js`](../scripts/eval/cost.js) prints each run's tokens, time and price, those of the helpers it started
included, and the sums. A line with `incomplete` is too low to be a total, because a helper left no complete record. With
`--helpers` it also prints what the agents that wrote the bars and read the logs cost, which a spending limit must
count. [`save-runs.js`](../scripts/eval/save-runs.js) writes one file for
each run with its cost, measures and every reader's verdict, so the results outlive the run folders.
