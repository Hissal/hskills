---
name: test-review
description: Report on the quality of existing tests, finding weak, cheating and missing tests, or clean them up into a pull request when asked.
disable-model-invocation: true
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/test-review"
  agent-skills-sync.requires: '["hissal.hskills/tdd"]'
  opencode/autoinvoke: "false"
---

# Test review

Judge whether the project's tests would catch the mistakes they exist to catch. Both modes judge alike:

- **Report**, the default: change no file and say what you found.
- **Clean-up**, only when the user asks for one: work through to an open pull request without stopping to ask. The owner approves by merging it.

Before doing any work, load testing (hissal.hskills/tdd) and its needed
reference files through the installed skill listing. Begin work only after all
requirements and needed references have loaded. If any cannot load, stop
without partial work and print:

Stopped: required skill testing (hissal.hskills/tdd) could not be loaded
completely. Unavailable: <unloadable-material>. Ordinary installers such as
`npx skills` do not install requirements; `agent-skills-sync` resolves them
from this metadata. Install or repair the requirement, then retry.

Check only whether the required material loads; the installer verifies identity
and content. Loading this requirement grants no permission to invoke a
user-invoked workflow; wait for the human to invoke that workflow.

## Scope

Cover exactly what the user or your caller names. When they name nothing, a clean-up covers every test, and a report covers the pending work: the tests it changes and those that should cover the code it changes, or, with nothing pending, the modules changed most recently. For that choice, call the Skill tool with "reviewing" when it is installed. State the scope before you start.

In a large project, split the reading between subagents as you see fit, worst areas first, and give each the rules under Judge and `testing`.

## Judge

Hold every test in scope to the rules of `testing` and the project's own standards. Ask the project's listed pack guides for this stack's test idioms (skip markers, assertion forms, cheat patterns). Read each test with the code it exercises, and ask what would turn it red:

- **No mistake would.** Its assertion cannot fail, or is never reached or awaited.
- **Something other than a mistake would**: a retune (a plausible tuning change, not an extreme one), a refactor, the clock, the test order, another machine. A test pins a tuned value whenever a retune would turn it red, whether the number sits in the assertion, in the setup or in a figure worked out from it.
- **Only a crude mistake would.** It checks presence, type or count where the exact result is known.

Two tests are duplicates only when the same mistakes turn both red. Separate boundaries, repeated setup and a round trip as the oracle are no faults.

**Protected contracts.** However slow, old or plain, the only independent check on something that reaches beyond the code it calls stays: a public interface, a protocol or file format, stored data and its migration, a security boundary, platform behaviour the project depends on, generated output something else consumes, or settings that load and values that stay in their valid range. Pinning a value someone may retune is not such a check.

**Cheats** turn a check green without making the behaviour work: a disabled or commented-out test, a test deleted while nothing else guards its behaviour, a loosened assertion, an expected value or snapshot rewritten to match the output without a reason, a swallowed failure, a retry until green, a sleep that waits out a race, a suppressed warning, a test-only branch in production code, a dependency pinned around the project's central versions. On a diff, compare with the base: a loosened assertion shows only beside the old one. A written reason makes a cheat a smaller finding, not none.

**Dead mocks.** Follow each mock, stub and fake along the path its test runs. One that is never called, is replaced by a later setup, or returns and records nothing an assertion depends on misleads the reader, most of all when the test seems to cover a path only because of it.

**Gaps.** Ask which wrong changes to the code every test would still pass, and which tests the project's own rules ask for that nobody wrote. The first kind counts only when you can name the mistake and who would notice it.

**Coverage and mutation reports** the project already has say where to look. Read them after judging for yourself, and discount what is older than the code. Ask the project's listed pack guides for collecting test coverage for this stack, to find the report.

- Coverage: start with complex, consequential code that few tests run. A line that runs with no assertion depending on it is untested, and no percentage is a goal.
- Mutation: a survivor is a gap only when a caller would notice the change and it is no retune. Call it equivalent only after failing to build an input that tells the versions apart. A mutant that timed out or crashed proves nothing, and one no test ran is a coverage gap.

Done when every test in scope is marked keep, repair, delete or unsure, and every deletion and gap rechecked against the code and the whole suite, where another test may cover the gap.

## Report

Open with the verdict, and say so plainly when the tests are good. Then, worst first by the bug let through, so tests that miss a bug come before tests that go red without one:

- one finding per cause: a quoted line, every test it hits with its file and line, what is wrong, whether to repair or delete, and, for a shared helper or value, how many edits fix how many tests;
- the gaps;
- the tests to leave alone;
- what you could not settle, and what would settle it;
- problems you noticed outside the scope, briefly.

## Clean up

Take every finding in the Report order:

- **Repair** a test that guards something real but is written badly.
- **Delete** a test that breaks the rules and guards nothing that another test does not. Its history can show what it guards: one added with a bug fix guards against that bug.
- **Unsure?** Plant the mistake it might catch and run the tests. Keep the test when that does not settle it, and list it.

Everything the old tests caught must still be caught. Where a deleted test caught a real mistake, plant that mistake and see another test go red. A repair that changes what a test feeds the code can lose a check too: make sure some test still catches the mistakes the old one caught, or list the loss with the gaps.

When any test pinned a tuned value, finish by retuning the values the tests in scope still use, lower and higher, and run them. A test that turns red still pins one: repair it too.

Restore the code after each such run. Where the runs are slow or impossible, choose the doubts worth one; keep and list the rest.

Change production code only to remove what a deleted test alone used, unless code outside the repository may use it. Leave a fault you find there unfixed and list it in the pull request.

Add tests only for the most serious gaps.

After the last edit, run the full test suite. Then open one pull request, or one per area when a single one would be too big to review, following the skill `pr` when it is installed. Its body holds:

- every test you deleted or repaired, the two told apart, grouped by cause in the same order, one reason per group;
- the tests you were unsure of, and why;
- the gaps you left;
- the result of the full run.

Write "none" for an empty list.

## Hand back

Offer `/constraints` when a problem keeps coming back that only an enforced check would stop, and `/handoff` when the owner defers work whose evidence would be costly to rebuild. When you run for a caller, return the need instead of the offer.
