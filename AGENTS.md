# hskills

A personal collection of agent skills, written for frontier models and used in many projects. The aim is an agent that decides well on its own, given as little skill text as that takes.

**Read [`docs/principles.md`](docs/principles.md) before you create, edit, review or evaluate a skill, and before you add or change a doc here.** It says what earns a line and what to leave to the agent. Without it, skill text grows with every review round and new rules contradict what the owner has decided.

**This repository is public.** Before a file, commit, issue, comment or pull request goes out, take out the names of private projects and repositories, their issue numbers and quotes, machine names, personal paths and addresses. Say "one of the owner's projects" instead.

## Before editing agent text

**Before your first edit to a skill (anything under `skills/`), `AGENTS.md`, `CLAUDE.md` or any doc an agent reaches by a pointer, load the `writing-for-agents` skill.** When it is not installed, read this repo's copy, [`skills/core/writing-for-agents/SKILL.md`](skills/core/writing-for-agents/SKILL.md), and the references it points to for your case. This holds for a one-line edit, and inside every workflow (`implement`, `full-stop`, `full-send`, review-fix rounds) even when the workflow never names it.

## What to read

| When you | Read |
|---|---|
| Look for a skill, or see what each one does and requires | [The skill list](docs/skills.md), generated from the skills |
| Add, move or rename a skill, or change its frontmatter, references or scripts | [Skill format](docs/skill-format.md) |
| Make a skill require another one, or change what it requires | [Skill requirements](docs/skill-requirements.md) |
| Add, move, rename or remove a skill, or change its frontmatter or what a pack holds | [Collection files](docs/collection-files.md), which says what to generate again |
| Write or move a pack skill or a guide, or make a core skill ask the packs for something | [Packs and guides](docs/packs.md), then [Core extension points](docs/agents/core-extension-points.md) for what core asks |
| Run an eval of any kind | [Evals](docs/evals.md), which says which kind answers your question and when one runs |
| Evaluate or trim a skill, when the owner asks for it | [`skill-eval`](.claude/skills/skill-eval/SKILL.md), which Claude Code lists as `/skill-eval`; it is not part of the collection |
| Change a skill or text that has a saved eval case, or an eval model | [The index of cases](docs/behavioural-evals/README.md): a case whose page names your change is rerun |
| Change the collection check, a generator or the security scan, or accept a scan finding | [Checks](docs/checks.md) |
| Change a hook | [Hook house style](docs/agents/hook-house-style.md) |
| Copy a skill or lines from a source, or take a source's update | [Copied skills](docs/vendoring.md) |
| Write a research note | [Research area rules](docs/agents/research-rules.md) |
| Name a commit, branch, issue or pull request, merge a release, or add a plugin manifest | [Names and releases](docs/releases.md) |

Research notes, evidence and handoffs record what was found or proposed at the time. Nothing in them is a rule, and much of it has since been decided otherwise.

## Before every push

Run `npm ci` once in a fresh checkout. Then all three must pass locally, rather than CI catching their failures:

```sh
node scripts/check/check.js
node scripts/check/test/run.js
uv run scripts/security-scan/scan.py --base origin/main
```

When you change a script that has tests of its own, they must pass too: `node scripts/gates/test/run.js` for the gate writer, `node scripts/vendor/test/run.js` for `scripts/vendor/`, `node scripts/security-scan/test/run.js` for the scan, `python3 scripts/risk-floor/test/run.py` for `pr`'s risk floor, and `node scripts/eval/test/run.js` for `scripts/eval/`, which CI does not run.

For a PR stack, run the three once before the push, on the top head, with the scan against `origin/main`. CI then checks each PR that is not a draft, and a PR claims no check result for a new head until its CI passes there.

## Opening a pull request

The release notes show what changed in each skill. A pull request that changes what several skills do carries a [release notes block](docs/releases.md#release-notes) in its body, one line per skill, each saying what someone using that skill will notice. One line stands for all when one change touches many skills slightly, and a pull request about one skill needs no block: its title, scoped to that skill, is the line.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on `Hissal/hskills` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary, plus `agent-autofiled`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.

### Style guide

When writing or reviewing code, read the coding guidance in [`skills/core/setup-project/code-comments.md`](skills/core/setup-project/code-comments.md). The sample projects under `scripts/eval/behaviour/fixture/` are test data, which it does not cover.
