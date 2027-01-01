# hskills

A personal collection of agent skills, written for frontier models and used in many projects. The aim is an agent that decides well on its own, given as little skill text as that takes.

**Read [`docs/principles.md`](docs/principles.md) before you create, edit, review or evaluate a skill, or write a doc here.** It says what earns a line and what to leave to the agent. Without it, skill text grows with every review round and new rules contradict what the owner has decided.

**This repository is public.** Before a file, commit, issue, comment or pull request goes out, take out the names of private projects and repositories, their issue numbers and quotes, machine names, personal paths and addresses. Say "one of the owner's projects" instead.

## Before editing agent text

**Before your first edit to a skill, `AGENTS.md`, `CLAUDE.md` or any doc an agent reaches by a pointer, load the `writing-for-agents` skill.** When it is not installed, read this repo's copy, [`skills/core/writing-for-agents/SKILL.md`](skills/core/writing-for-agents/SKILL.md), and the references it points to for your case. This holds for a one-line edit, and inside every workflow (`implement`, `full-stop`, `full-send`, review-fix rounds) even when the workflow never names it.

## What to read

| When you | Read |
|---|---|
| Add a skill, or change its frontmatter, references, requirements or folder | [Skill format](docs/skill-format.md) |
| Write or move a pack skill, or make a core skill ask the packs for something | [Core extension points](docs/agents/core-extension-points.md) |
| Evaluate or trim a skill, when the owner asks for it | [`skill-eval`](.claude/skills/skill-eval/SKILL.md), which Claude Code lists as `/skill-eval`; it is not part of the collection |
| Run an eval by hand | [Behavioural evals](docs/behavioural-evals.md), or [Trigger evals](docs/trigger-evals.md) for whether a skill fires |
| Change the collection check or a generator | [Skill format](docs/skill-format.md#the-collection-check) |
| Change a hook | [Hook house style](docs/agents/hook-house-style.md) |
| Copy a skill in, or take its source's update | [Vendoring and intake runbook](docs/vendoring.md) |
| Write a research note | [Research area rules](docs/agents/research-rules.md) |
| Merge a release, or add a plugin manifest | [Release maintenance](docs/releases.md) |

`research/`, `docs/evidence/` and `docs/handoffs/` record what was found or proposed at the time. Nothing in them is a rule, and much of it has since been decided otherwise.

## Before every push

Run `npm ci` once in a fresh checkout. Then all three must pass locally, rather than CI catching their failures:

```sh
node scripts/check/check.js
node scripts/check/test/run.js
uv run scripts/security-scan/scan.py --base origin/main
```

Scripts with tests of their own: run `node scripts/gates/test/run.js` after changing the gate writer, `node scripts/vendor/test/run.js` after changing `scripts/vendor/`, `python3 scripts/risk-floor/test/run.py` after changing `pr`'s risk floor, and `node scripts/eval/test/run.js` after changing `scripts/eval/`. CI does not run the last one.

For a PR stack, run the three once before the push, on the top head, with the scan against `origin/main`. Each PR's own CI then checks its head, and a PR claims no check result for a new head until its CI passes there.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on `Hissal/hskills` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary, plus `agent-autofiled`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.

### Style guide

When writing or reviewing code, read the coding guidance in [`skills/core/setup-project/code-comments.md`](skills/core/setup-project/code-comments.md). The sample projects under `scripts/eval/behaviour/fixture/` are test data, which it does not cover.
