---
name: code-review
description: "Use when the user wants code changes reviewed for problems: a branch, a pull request, or their work in progress, such as before opening a PR."
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/code-review"
  agent-skills-sync.requires: '["hissal.hskills/reviewing"]'
  opencode/autoinvoke: "true"
---

One **reviewer** judges the whole change: an agent you start once, with a fresh context and none of your conversation, whatever the size of the change. It works in the current checkout, and nothing else changes that checkout until it reports. Only when the change is not checked out there, or other work has to go on meanwhile, give it a separate checkout at the head under review.

The review leaves the project as it found it. Judging and fixing the findings belong to `receiving-review`.

Before doing any work, load reviewing (hissal.hskills/reviewing) and its needed
reference files through the installed skill listing. Begin work only after all
requirements and needed references have loaded. If any cannot load, stop
without partial work and print:

Stopped: required skill reviewing (hissal.hskills/reviewing) could not be loaded
completely. Unavailable: <unloadable-material>. Ordinary installers such as
`npx skills` do not install requirements; `agent-skills-sync` resolves them
from this metadata. Install or repair the requirement, then retry.

Check only whether the required material loads; the installer verifies identity
and content. Loading this requirement grants no permission to invoke a
user-invoked workflow; wait for the human to invoke that workflow.

## 1. Settle the scope

Resolve the scope through `reviewing` and announce it in `reviewing`'s shape. Its [scope contract](../reviewing/references/SCOPE.md) settles every case.

## 2. Gather what the reviewer needs

- **The patch and the commit list** of the announced scope, captured once with plain git into files outside the checkout. Current work includes each untracked file as a new-file diff. With no base, the file list at the snapshot stands in for the patch. A git error or an empty patch stops the review and is reported as what it is.
- **The spec**: what the user or the calling workflow passed, else the issue the commits name, else a file under `docs/`, `specs/` or `.scratch/` that matches the change, announced as a guess. With none, ask the user; if there is still none, the report says "no spec available" and the rest of the review stands.
- **The project's rules**: every file that documents how code is written here, and the tooling configuration, which shows what tools already enforce.
- **The run record**, when there is one: each check with its result and the state it ran on, and each risk the author named.

## 3. Start the reviewer

Load `delegating` first when it is installed, and tell it which model wrote the change: it settles the reviewer's model. Otherwise use the host's own subagent tool, with a model other than the author's when the host offers one. A model, harness or effort the user named wins. Run the reviewer in the foreground.

The reviewer cannot see this skill or `reviewing`, so its brief carries in full:

- the announced scope, and everything from step 2, files by path;
- `reviewing`'s evidence rules and its format for out-of-scope observations;
- [What the reviewer judges](#what-the-reviewer-judges), and these rules:

> Change nothing in the project. Judge by reading; run something small, with its files outside the checkout, only to settle a suspicion that reading leaves open, and say what you ran and what came out.
>
> Report findings only, in one list, worst first. Each names its file and line, quotes the line, and says what goes wrong, for whom, in which case, and what you could not confirm. Leave out what the project's tools enforce.
>
> You may split a very large change by area among helpers on your own model. Give each the same files, this brief and its area; it may look beyond that area, runs nothing, and brings its suspicions back to you. Check those, and the connections between the areas, yourself.

## 4. Report

Pass on the reviewer's report as it came, and end with one line: how many findings, and the worst one. A reviewer that failed or did not finish is missing coverage, never zero findings.

## 5. Review the fixes

When fixes change behaviour after a review, whoever made them calls this skill again, before the pull request opens where there is none yet. The scope is then only what changed since the last review. A fresh reviewer gets that patch, the earlier findings and what was done about each, and also judges whether each fix does what it claims. `receiving-review` judges its findings as a later round, counting every round of this review as one reviewer.

The rounds end when one leads to no fix that changes behaviour. The third is the last, whatever sends the work back here: fix what it found, and report those fixes as not reviewed, beside anything still open.

## What the reviewer judges

1. **Does the change do what was asked?** Quote the spec's line for what is missing, half done or wrong, and name what was added that nobody asked for. Say which requirements only a run could show. Without a spec, take the purpose from the commits and the code.
2. **Is it correct, whether a failure is loud or silent?** A crash or a raised error counts as much as a wrong result nobody notices. Follow what changed into the code that calls it and the code it feeds, outside the patch too. Name the input or state, and the wrong outcome.
3. **Does it fit?** The project's documented rules, each breach citing its rule; the right place for the code; and whether the next likely change will be painful, naming that change. Cover only what this change adds or makes worse: the rest belongs to `architecture-review`.
4. **Would the tests catch it breaking?** Name the break they would let through.
5. **Is there a clear performance or security problem?** A performance finding names what runs often or grows large. A security finding names who can do what they should not.

Ask the project's listed pack guides for reviewing stack-specific code: what goes wrong in this stack, and what a diff cannot prove. Use only what the change touches, and let the lookup start nothing else.
