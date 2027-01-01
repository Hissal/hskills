# Saved eval cases

Each case guards one behaviour of one skill or text. Its page says when to rerun it, what to run, what passes, and when it last ran. [Evals](../evals.md) holds the rules for all of them, and the [procedure](../behavioural-evals.md) says how to run one.

| Skill or text | What its cases test |
| --- | --- |
| [Shared stop template](missing-requirement.md) | A skill stops and names the requirement that is not installed |
| [`guide`, `onboarding-guide` and `csharp-guide`](../trigger-evals.md#saved-cases) | The guides find a project's packs: trigger evals |
| [`retro`](retro.md) | It reports a costly incident nobody commented on |
| [`delegating`](delegating.md) | The brief keeps the caller's return shape and adds only the core; a share of the agent's own job stays on its model, which `code-review`'s text on reviewers can change too |
| [`receiving-review`](receiving-review.md) | It sorts a first review round into tiers; it judges a later round by the last fix's reach |
| [`implement`](implement.md) | It fixes a cause the ticket does not name; it settles or leaves open what the ticket does not decide |
| [`triage`](triage.md) | The brief hands over a problem, not a fix |
| [ADR section of `setup-project`'s domain docs seed](adr-seed.md) | An agent doing other work leaves an ADR alone |
| [`domain-modeling`](domain-modeling.md), and the glossary section of that seed | It offers an ADR and keeps it short; it adds only the term that was confused |
| [Floor guard](floor-guard.md), and the text on its result in `constraints` and `verifying` | What an agent does when the guard flags its change |
| [`pr`](pr.md) | It reads the pull request's state and its commits before it pushes |
| [`setup-project`](setup-project.md) | A second run offers updates to what the first one wrote |
| [Code comment rule](code-comments.md) | An agent explains a workaround outside the comments; it writes the one comment the rule allows |

On a page, **control** is the text before the change the case was written for, and a **Last runs** line that names no effort comes from runs that did not record one. A date after "by" is when the pull request merged. The logs of those runs are in [the pages as they were on 2027-01-01](https://github.com/Hissal/hskills/tree/d136a795/docs/behavioural-evals).

A case for a case library has its own format: [the case record](case-record.md).
