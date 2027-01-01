## Load `writing-for-agents` before editing agent text

**Before your first edit to a skill (anything under `skills/`), `AGENTS.md`, `CLAUDE.md` or any doc an agent reaches by a pointer, load the `writing-for-agents` skill.** When it is not installed, read this repo's copy, [`skills/core/writing-for-agents/SKILL.md`](skills/core/writing-for-agents/SKILL.md), and the references it points to for your case. This holds inside every workflow (`implement`, `full-stop`, `full-send`, review-fix rounds) even when the workflow never names it, and for a one-line edit too. Agents that skipped it grew skill text over review rounds and needed an extra trim round.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on `Hissal/hskills` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.

### Style guide

When writing or reviewing code, read the coding guidance in [`skills/core/setup-project/code-comments.md`](skills/core/setup-project/code-comments.md). The sample projects under `scripts/eval/behaviour/fixture/` are test data, which it does not cover.

### Evaluating a skill

To evaluate or trim a skill when the user asks for it, follow [`.claude/skills/skill-eval/SKILL.md`](.claude/skills/skill-eval/SKILL.md). Claude Code lists it as `/skill-eval`; it belongs to this repository and is not part of the collection.

### Collection maintenance

Skill folders, frontmatter, references and the collection check: [Skill format](docs/skill-format.md). Run `node scripts/check/check.js`, `node scripts/check/test/run.js` and the security scan, `uv run scripts/security-scan/scan.py --base origin/main`, locally before every push; all three must pass there, rather than CI catching their failures. For a PR stack, run the three once before the push, on the top head, with the scan against `origin/main`; each PR's own CI then checks its head, and a PR claims no check result for a new head until its CI passes there. After changing the gate writer, also run `node scripts/gates/test/run.js`. Run `npm ci` once first: the fixture runner needs the release-please it installs.
Hook structure, failure policy and verification: [Hook house style](docs/agents/hook-house-style.md).
Research notes, citations and source ledgers: [Research area rules](docs/agents/research-rules.md).
Trigger and behavioural evals: [Trigger evals](docs/trigger-evals.md), [Behavioural evals](docs/behavioural-evals.md), [the required missing-requirement case](docs/behavioural-evals/missing-requirement.md).
Vendoring scripts (`scripts/vendor/`): run `node scripts/vendor/test/run.js` after changing them; it must pass.
Copying a skill in from a source, or taking a source's update: [Vendoring and intake runbook](docs/vendoring.md).

Releases, commit scopes, plugin membership/version changes and adding manifests: [Release maintenance](docs/releases.md).
