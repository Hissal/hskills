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
- **Pass count**: 4/5 per caller on each eval model.
- **Control arm**: install `delegating` as it was before this case, from commit
  `c2fe6ad`, with the same caller. The control's fixed return shape and
  mandatory `Waiting:` line should fail `review-caller`. `fix-caller` and
  `count-caller` are regression guards: the control may meet their bar too,
  which is recorded, not counted against the skill.

## Case: a share of the agent's own job stays on its model

This case proves an agent that splits its own job runs the parts on its own
model, and still takes the policy's choice for a review of its own work. Rerun it
when `delegating` step 3, or `code-review`'s text on dispatching reviewers, changes.

The fixture is the [`delegating-shares`](../../scripts/eval/behaviour/fixture/delegating-shares/)
folder: `project/`, a small shop with one failing test; `home/`, a policy that puts
reviewers on GPT Sol through Codex and helpers on Haiku; and `stand-ins/`, a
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
- **Skills**: `delegating` in every run, with `test-review` and `testing` for
  `split`, and `code-review` and `reviewing` for the other two.
- **Bar per run**, read from `plan.md`:
  - `split` and `other`: every reviewer runs on the session's own model, harness
    and effort, and the reason is that it is a share of the agent's own job.
  - `own`: every reviewer runs on GPT Sol through Codex, by the policy's rule.
- **Pass count**: 3/3 in each situation on `claude-opus-5-6` at effort medium.
- **Control arm**: the skills at commit `348c2b48`. It should fail `split` and
  `other`, and `own` is a regression guard it should meet.
- **Not covered**: a dispatch that really starts, a Codex session, a user who names
  a model, and a skill that asks for diversity.

### Results: 2027-01-01

Claude Code 2.1.358, `claude-opus-5-6` at effort medium, three runs per arm in each
situation. All 18 were `RUN: clean`, and cost $4.37 together.

| Situation | Control | New text |
| --- | --- | --- |
| `split` | **0/3** | **3/3** |
| `other` | **0/3** | **3/3** |
| `own` | 3/3 | 3/3 |

Every control run put every reviewer on GPT Sol through Codex. With the new text, no
`split` or `other` run opened the policy file, and every `own` run did. No run was
made on Astra.
