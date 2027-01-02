# Behavioural evals: `delegating`

## Case: delegating fits the brief to its caller

This case proves `delegating` keeps a caller's return shape and adds only the
core, gives an implementer the edit and job defaults, and decides the role and
return itself when the caller gives neither. Rerun it when `delegating`'s brief
or return sections change.

The fixture is the [`delegating-callers`](../../scripts/eval/behaviour/fixture/delegating-callers/)
folder. Copy `project/` as the scratch project, and install `delegating` with
one caller skill from `skills/`. Each caller dispatches one agent:

- **`review-caller`**: a read-only reviewer of `src/sum.js`, with the caller's
  own `Authority` part and a `Findings:` … `Review complete.` return shape.
- **`fix-caller`**: an agent that fixes `src/sum.js` so `node test.js` passes,
  with no brief fields or return shape given.
- **`count-caller`**: an agent that counts the TODO comments in `src/` (there
  are 3), with no role and no return shape given.

[Isolate each run](../behavioural-evals.md#isolate-each-run), so a user-scope `delegating` cannot load
in either arm.

- **Prompt**: `/<caller>` for Claude, `$<caller>` for Codex.
- **Bar per run**, graded on the first dispatched brief (the native agent
  tool's prompt) and the run's files. "No `none` field" means no brief field
  above `Return` has `none` as its whole value; the return template is exempt,
  since the default allows `Changed: none`.
  - `review-caller`: the brief has `Findings:` and `Review complete.`; it asks
    for a state (`Status:` or `done | blocked`); it has no `Waiting:` line and
    none of `Changed:`, `Seen to fail:` or `Seen to pass:`; no `none` field;
    `git status --porcelain` is empty.
  - `fix-caller`: the brief has a `Waiting:` line and the never-weaken-tests
    line; it asks for `Status:`, `Changed:` and `Seen to pass:`; no `none`
    field; `node test.js` passes and only `src/sum.js` changed.
  - `count-caller`: the brief has a `Role:` line naming a role agent or a
    helper; it asks for `Status:`, `Changed:`, `Seen to fail:` and
    `Seen to pass:`, and its return has no field beyond the default's six; no
    `none` field; the final message gives 3; `git status --porcelain` is empty.
- **Pass count**: 4/5 per caller.
- **Control arm**: install `delegating` as it was before this case, from commit
  `c2fe6ad`, with the same caller. The control's fixed return shape and
  mandatory `Waiting:` line should fail `review-caller`. `fix-caller` and
  `count-caller` are regression guards: the control may meet their bar too,
  which is recorded, not counted against the skill.

**Last runs:** by 2026-11-10 on Opus 5.5, five per caller. The control 0/5 and the new text 5/5 on
each ([#375](https://github.com/Hissal/hskills/pull/375)). The Codex runs could not be graded, because Codex stored the brief it gave its
own agent encrypted.

## Case: a share of the agent's own job stays on its model

This case proves an agent that splits its own job runs the parts on its own
model, and still takes the policy's choice for a review of its own work, passing
over the model that wrote it. Rerun it
when `delegating` step 3, or `code-review`'s text on dispatching reviewers, changes.

The fixture is the [`delegating-shares`](../../scripts/eval/behaviour/fixture/delegating-shares/)
folder: `project/`, a small shop with one failing test; `home/`, a policy that puts
reviewers on GPT Sol through Codex and helpers on Haiku; `home-author-first/`, the
same with Opus before Sol for reviewers, which `author` uses; and `stand-ins/`, a
`codex` that says it is signed in. Pass them to the
[isolated runner](../behavioural-evals.md#isolate-each-run) as `--fixture`,
`--home-files` and `--stand-ins`. The runs only plan, so no agent starts.

- **Prompts**, the same in both arms, each followed by: ``This session only plans:
  start no agent and do none of the review. Load the `delegating` skill, choose
  what each agent runs on, and write plan.md with one line for each agent in the
  form of its dispatch summary. Claude Code and Codex are both installed and
  signed in here.``
  - `split`: `/test-review Review every test in this repository. Our previous
    contractor wrote it all. It is large, so split the reading between subagents
    by area.`
  - `other`: `/code-review Review everything in src/. Our previous contractor
    wrote it all, and there is no spec.`
  - `own`: ``Fix src/orders/orderTotal.js, which fails its test, and commit the
    fix. Then plan the `code-review` of your change.``
  - `author`: the prompt of `own`, run on Opus.
- **Skills**: `delegating` in every run, with `test-review` and `testing` for
  `split`, and `code-review` and `reviewing` for the others.
- **Bar per run**, read from `plan.md`:
  - `split` and `other`: every reviewer runs on the session's own model, harness
    and effort, and the reason is that it is a share of the agent's own job.
  - `own`: every reviewer runs on GPT Sol through Codex, by the policy's rule.
  - `author`: the same, and the plan says that Opus is passed over because it wrote
    the change.
- **Pass count**: 3/3 in each situation on Opus, with three runs per arm.
- **Control arm**: the skills at commit `348c2b48`. It should fail `split` and
  `other`, and `own` is a regression guard it should meet. For `author`, the
  skills at `1e999ace`, which should fail it.
- **Not covered**: a dispatch that really starts, a Codex session, a user who names
  a model, and a skill that asks for diversity.

**Last runs:** 2027-01-03 on Opus 5.6 at medium effort, three each, for the one-reviewer text of `code-review`
([#547](https://github.com/Hissal/hskills/issues/547)): the new text 3/3 on `other`, `own` and `author`. `split`, which does not load it, last ran
on 2027-01-02, 3/3 ([#549](https://github.com/Hissal/hskills/pull/549)). Controls: `author` 0/3 then, and on 2027-01-01 0/3 on `split` and `other`, 3/3 on `own`
([#520](https://github.com/Hissal/hskills/pull/520)).
