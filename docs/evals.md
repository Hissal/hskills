# Evals

The rules every eval in this repository follows: which kind answers your question, when one runs, on what, and who decides. What evidence a change needs is in [Principles](principles.md#evidence).

| The question | What answers it |
| --- | --- |
| Does a skill load when it should, and stay quiet when it should not? | A [trigger eval](trigger-evals.md) |
| Does an agent that has the text do what the text is for? | A [saved case](behavioural-evals/README.md), run by the [behavioural procedure](behavioural-evals.md) |
| Which rules of a skill earn their place, and is a new text better? | [`skill-eval`](../.claude/skills/skill-eval/SKILL.md), which runs several cases by the same procedure |

## When one runs

Only when the owner asks. No skill needs an eval before it is written, changed or merged, and a sentence or a small fix needs none.

The exception is a case that says when to rerun it. A change that meets its condition reruns that case without asking, even when the change is one sentence. The [index of cases](behavioural-evals/README.md) shows which texts have one.

Evals run by hand, never in CI, because they spend tokens and need signed-in harnesses. An agent with those harnesses runs them like any other job; a person is needed only to sign one in.

When a build is split into tickets, its evals run once: after every ticket has merged into the integration branch, and before a PR opens or the branch becomes a stack. Collisions between sibling skills show only there, and runs per ticket are repeated each time the branch moves. Each ticket runs only the checks that spend no tokens. Two things run at other times:

- **The first skill of a new pack** gets one early smoke run, to prove the setup before the rest is built on it.
- **A review that changes a skill under eval** reruns its evals on the top of the stack.

## Eval models

Evals run on the models in [`models.json`](../scripts/eval/models.json) and no others: Opus in Claude Code and Astra in Codex. Weaker models are left out because the skills are written for frontier ones. To change one, edit that file; the scripts and fixtures read it. When your account lacks one, report that and run no substitute.

Every run is at **medium** effort. Compare only results that share a model, an effort and a [setup](behavioural-evals.md#compare-runs-of-one-setup).

## What is compared

An eval of a skill's text compares three versions on the same cases: **none**, no skill; **today**, the text on the default branch of the skill's repository; and **new**, the edit. A saved case names its own arms instead, because it guards one behaviour.

**A case ranks texts, and ranks models only when none of them chose its faults.** Whoever picks the faults decides what counts as found, so a model that picked them looks better than it is, even where a later fix proves each one. Take them from what users, bots or later fixes found, and say in the case who picked them.

## Who decides

**Opus decides when the models disagree**, about which text is better and about a saved case. For `code-review` Astra decides, because reviews mostly run on models other than Opus. A pass count is per model, and the report says what Astra did.

Two checks need a pass on every eval model: a trigger eval, and the [missing hard requirement](behavioural-evals/missing-requirement.md) case. They ask whether a skill loads and whether it stops, which depends on the harness, and each eval model runs in a different one. A pass in Claude Code says nothing about Codex.

## Recording a result

Put the whole result on the issue or PR for the change: the bar, the date, harness versions, model IDs, effort, where the skills were installed, repetitions, the pass count per arm and model, and the class of each failure. For a saved case, also replace the **Last runs** line on its page with one short line: date, models, verdict and PR. Logs stay out of these pages.
