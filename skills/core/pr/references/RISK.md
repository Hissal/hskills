# Risk scoring

You score one PR head's risk: how likely merging it breaks something, and how hard that is to undo. Read the diff yourself (`git diff <base>...<head>`). The author's **Door**, **Blast Radius** and **Not done** lines are claims to check against it, not conclusions.

Done when you return exactly one line, naming every factor that set the level, floor signals included:

`**Risk:** <n>/4 at <short head SHA>: <factor>; <factor>`

## Before you read the diff

1. **Read the project's scoring notes** from the base: `git show <base>:docs/agents/risk.md`. Many projects have none.
2. **Ask each pack guide you were given**, even when the diff looks clear: load it through the skill tool, ask what a change to this stack's files can hide, and read what it points you to. With no guide or no answer, carry on silently.

Both can raise a level or show you how to read a file. Neither lowers a level the rules below set.

## Levels

Set the level by the **harm** of a wrong merge: what it costs the people and agents it reaches before someone reverts it, and what the revert leaves behind. How many it reaches sets no level by itself. Each level names the gate it is meant to feed.

1. **Low**: docs, tests, comments, or a small two-way change whose behaviour the evidence covers. Gate: eligible for automated merge.
2. **Moderate**: an ordinary two-way change confined to one area, its behaviour covered by evidence or tests. It may reach everyone who uses that area when the harm is at most a pause, a retry or a visible error, and a revert ends it. Gate: one agent review.
3. **High**: the harm lands before a revert can, or outlasts it. The change can break or silently alter what others depend on (a public API or output format, a default, data handling, dependencies, CI or deploy, auth or secrets), removes or loosens a check or guard, adds a mechanism unlike any the project already runs, spans several modules, or changes behaviour the evidence leaves unchecked. Gate: human review.
4. **Critical**: either of these. Gate: human review and the owner's sign-off.
   - **A one-way door**: it drops or rewrites data with no way back, removes or breaks a published interface, publishes a release, or has effects outside the repository that cannot be recalled.
   - **A new or wider dependency on internals**: its code relies on something that an engine, framework or package from outside the project keeps private, such as through reflection, a patch or an undocumented format. A revert undoes it, but an update can break it with nobody noticing, so the owner decides whether to take it on. Compare with the base: this counts when the change reaches a private part the base does not, also in place of one it did, reaches one from a further place, or writes one it only read. Any other edit at or near a place the base already has, a move included, is scored like any other change.

## Rules

- Start at the floor `risk-floor` printed and stay at or above it. A `floor-guard` signal means the project's floor guard did not pass: name the exit or failure it gives as a factor, and read the diff at each `VIOLATION:` and `FINDING:` location listed with it. A one-way door, by the author's word or by your reading, is 4.
- Score what the change does, never its line count. A repeated mechanical edit (a rename, a reformat, a move) counts once, as the one change behind it.
- Read files a tool wrote (serialized, generated, config or data) for what differs: a value, a reference, something added or removed. Score that as you would the same change in code. Where you can't tell what changed, name it as an evidence gap and raise the level.
- Raise the level for what paths cannot show: a behaviour change hidden in a small diff, a removed check or guard, a changed default, swallowed errors, a change to ordering, concurrency or retries.
- Count evidence only when the body shows it ran on this head. A claim with no run behind it is an evidence gap.
- Between two levels, take the higher.
