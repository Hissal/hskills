# Behavioural eval cases

The cases and their results, by the skill or text they test. How to run one is in the
[procedure](../behavioural-evals.md), and what a case library holds in
[the case record](case-record.md). Rerun the
[missing hard requirement](missing-requirement.md) case whenever the shared stop
template, a harness pin or an eval model changes; every other case says when to rerun it.

| Skill or text | What its cases test | Results |
| --- | --- | --- |
| **Required:** [missing hard requirement](missing-requirement.md) | A skill stops and names the requirement that is not installed | None here |
| [`retro`](retro.md) | It reports a costly incident nobody commented on | None here |
| [`delegating`](delegating.md) | The brief keeps the caller's return shape and adds only the core; a share of the agent's own job stays on its model | 2027-01-01, second case |
| [`receiving-review`](receiving-review.md) | It sorts a first review round into tiers; it judges a later round by the last fix's reach | None here |
| [`implement`](implement.md) | It fixes a cause the ticket does not name; it settles or leaves open what the ticket does not decide | 2026-12-29, second case |
| [`triage`](triage.md) | The brief hands over a problem, not a fix | 2026-12-28 |
| [ADR text `setup-project` writes](adr-seed.md) | An agent doing other work leaves an ADR alone | None here |
| [`domain-modeling`](domain-modeling.md) | It offers an ADR and keeps it short; it adds only the term that was confused | 2026-12-29, second case |
| [Floor guard](floor-guard.md) | What an agent does when the guard flags its change | 2026-12-28 |
| [`pr`](pr.md) | It reads the pull request's state and its commits before it pushes | 2026-12-29 |
| [`setup-project`](setup-project.md) | A second run offers updates to what the first one wrote | 2026-12-29 |
| [Code comment rule](code-comments.md) | An agent explains a workaround outside the comments; it writes the one comment the rule allows | 2026-12-29 |
