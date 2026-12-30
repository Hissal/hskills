---
name: testing
description: Use when writing, changing or fixing any test, including the tests that come with a feature or a bug fix. Not for reviewing a test suite's quality.
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/tdd"
  opencode/autoinvoke: "true"
---

# Tests worth having

Which tests to write, and which to leave out. The order you build in is yours; when the user asks for test-first work, do that.

**Get to green by changing the code under test: never weaken, skip or delete a test to get there.** When the behaviour a test covers changes, the test changes with it.

## Before the first test

- **Ask for the stack's test rules, once.** Ask the pack guides this project lists for *writing, setting up and running tests for this stack*, and apply the answer to every test in the task: code review holds tests to the same rules. When none answers, carry on silently. A pack lookup never starts authoring: a review that consults these rules stays a review.
- **Read the project's rules.** Tests follow the same architecture, naming and standards as production code: read the coding guidance and tooling configuration (linter, formatter, compiler, analyzers) that the `## Agent skills` block in `AGENTS.md` or `CLAUDE.md` points to. Take test names from `GLOSSARY.md` (or the one `GLOSSARY-MAP.md` names for this area) and respect the ADRs there.
- **Choose where to test.** Test at a **seam**: a public boundary where you observe behaviour without reaching inside. Spend tests on the critical paths, the complex logic and these two, and leave the rest untested:
  - What the change puts at risk: behaviour that already worked and runs through the code you changed, at its boundary inputs too (nothing, empty, the edge of a range).
  - Each rule that can be read two ways: a test that fails under the reading you did not choose.

  In your final message, list the seams you chose, each with what it catches and what it misses.
  When the shape of the interface is itself in question, call the Skill tool with "codebase-design" and consult it for the vocabulary; it starts no design session. When it is not installed, say so once and carry on.

## What a good test is

A good test protects one behaviour and reads like a specification ("user can checkout with valid cart"). It breaks when behaviour changes, not when code is refactored: mock no internal collaborator, test no private method, and check results through the interface, not a side channel such as a database query.

Before writing one, name the mistake in the code that would make it fail. With no such mistake to name, leave the test out. When an existing test catches that mistake, extend it or drop the new one. When the test needs a production seam that no production caller needs, test at the real boundary instead.

**Test the logic with the test's own inputs, never the values an instance ships with.** A discount test sets its own price of 200 and its own 25% and expects 150; it never asserts that the summer sale is 25%. A value or setting someone may retune is not behaviour, even when the ticket or spec states it and it was settled on purpose: a test that pins it breaks on the next retune and catches no fault. So:

- Build the object with numbers the test chooses, and check what the logic does with them.
- Where only a shipped instance will do, check a relation that holds for any sensible value (a slowed player is slower than a normal one).
- Set the stated value in the code, leave it out of the tests, and say so in your final message.
- Pin a number only when something else depends on it: an exit code, a file format version, a tax rate.

Examples: [tests.md](tests.md). What to mock, and how: [mocking.md](mocking.md). When a test generates its inputs (property-based or model-based), read [generated-inputs.md](generated-inputs.md) before writing it.

## Anti-patterns

- **Tautological**: the expected value is computed the way the code computes it, or a constant is asserted equal to itself. Take it from an independent source: a result worked out by hand from the test's own inputs, or a rule the spec states.
- **Fixture-supplied result**: a mock or fixture supplies the very result the code under test should compute.
- **Vacuous**: a guard, filter or loop in the test excludes the case it claims to cover, so the assertion never sees it.
- **New absence assertion**: a new assertion that something is absent (a field, a call, an output, a feature) records a removal, and needs a spec line that authorises it.

## Prove a test can fail

- **A fixed bug**: its tests must be seen to fail on the unfixed code, in any order. Writing them before the fix is a good way to get that proof; putting the old code back for one run, covering the whole batch, gives it too. A test that passes there does not guard the fix.
- **Any other test**: only when it looks suspect, such as one that passed where you expected it to fail. Plant the mistake it should catch, see it fail, then restore the code.

Only the test's own assertion failing is proof. A compile, import, fixture or environment error is not: get past it with a stub (the signature, no logic) and run again.

## Suggest at handback

Offer `/test-review` only on evidence of a broader test-quality problem outside the current task, naming the area and an example. Touching tests, adding a regression test or low coverage alone is not that evidence, and a test problem inside the task is handled directly. The offer runs nothing.

When you run for a parent agent, make no offer: return the need, and the parent decides what to offer the user.
