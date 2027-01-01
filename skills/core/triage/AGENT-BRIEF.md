# Writing Agent Briefs

An agent brief is a comment posted on an issue or PR when it moves to `ready-for-agent`: nothing is left that only the owner can decide. It hands over the problem, the outcome wanted and what the owner decided. The agent that builds it chooses the fix, from the code as it is that day.

The same parts serve both surfaces. For a PR, the current behavior is the state of the diff, and the desired behavior is what is true once the diff is finished; the PR example below shows the difference.

- [Principles](#principles)
- [Template](#template)
- [Examples](#examples)

## Principles

### Every binding line has a source

The desired behavior, the acceptance criteria and the owner decisions bind the implementer, so they hold only what the owner said or agreed to. A reporter's request binds only as far as the owner accepted it. Ask the owner about the rest of it, and about anything you inferred and want to bind; it enters the brief once they answer.

### Findings are evidence

Findings hold what you saw: how to reproduce the problem, the cause, everywhere else that cause shows, and the commit you looked at. They describe the code as it is and stop there. A reader should learn what is wrong and be left to work out the change.

- **Good:** "`parseDate()` drops the timezone. The export, the calendar and the reminder mail all read dates through it."
- **Bad:** "`parseDate()` should return the timezone too": this is a change.
- **Bad:** "Patching the export alone is not enough": this steers the change.

Paths and function names belong here, dated by the commit.

### Behavioral, not procedural

The brief may sit for weeks while files are renamed, moved, or refactored. In the binding parts, describe what someone using the system sees, including any output format, exit code or other visible interface that matters.

- **Good:** "When a user runs `/triage` with no arguments, they should see a summary of issues needing attention"
- **Bad:** "Add a switch statement in the main handler function"

### Complete acceptance criteria

Each criterion is something anyone can check the same way. A value someone may retune is not one: write what must hold at any setting, unless the owner set the value as a limit.

- **Good:** "Running `gh issue list --label needs-triage` returns issues that have been through initial classification"
- **Bad:** "Triage should work correctly"

### Owner decisions

Record what the owner said or agreed to, each with its reason: the one they gave, or the one in the recommendation they accepted. A decision that came without a reason is recorded without one. A feature they ruled out is a decision, and so is a fix or a size they named.

A reporter's guess at the cause, the fix or its size stays in the original report, which the implementer can read there.

## Template

Copy the opening paragraph as it stands.

```markdown
## Agent Brief

The desired behavior, the acceptance criteria and the owner decisions bind this work. The findings are evidence: check them against the code as it is when you start.

**Category:** bug / enhancement
**Summary:** one-line description of the problem or the need

**Current behavior:**
What happens now.

**Desired behavior:**
What someone using the system sees once the work is done, with the edge cases
and error conditions that were settled.

**Findings** (`<branch>` at `<short SHA>`)

- How to reproduce it: the command or steps, and what they gave
- The cause you saw, and everywhere else it shows

**Owner decisions:** (leave out when there are none)

- What the owner decided, and the reason that came with it

**Acceptance criteria:**

- [ ] Criterion
```

## Examples

### Good agent brief (bug)

```markdown
## Agent Brief

The desired behavior, the acceptance criteria and the owner decisions bind this work. The findings are evidence: check them against the code as it is when you start.

**Category:** bug
**Summary:** Long skill descriptions are cut off mid-word

**Current behavior:**
A skill description over 1024 characters is cut at exactly 1024 characters,
whatever stands there. It can end mid-word ("Use when the user wants to confi").

**Desired behavior:**
A description over the limit ends at a word boundary, followed by "...".
The result, "..." included, is at most 1024 characters.

**Findings** (`main` at `4e1a9c2`)

- `skills list --json` on a skill with a 1,100-character description prints one
  that ends "to confi".
- `clip()` in `src/text.ts` cuts by character count alone. Skill descriptions,
  pack descriptions and the plugin manifest all pass through it, and all three
  end mid-word on the same input.

**Owner decisions:**

- The limit stays 1024 characters, because the harnesses reject anything longer.

**Acceptance criteria:**

- [ ] A description of 1024 characters or fewer is unchanged
- [ ] A longer one ends with a whole word and "..."
- [ ] No result is longer than 1024 characters
```

The report behind this brief said "should be a one-line regex". The brief leaves that out.

### Good agent brief (enhancement)

```markdown
## Agent Brief

The desired behavior, the acceptance criteria and the owner decisions bind this work. The findings are evidence: check them against the code as it is when you start.

**Category:** enhancement
**Summary:** Rejected feature requests leave no record, so they are argued again

**Current behavior:**
When a feature request is rejected, the issue is closed with a `wontfix` label
and a comment. When a similar request arrives, the owner has to recall or
search for the earlier discussion.

**Desired behavior:**
Each rejected concept has a file `.out-of-scope/<concept>.md` with a
`# Concept Name` heading, the decision, the reason, and a "Prior requests" list
linking every issue that asked for it. Triage of a new issue that resembles one
shows the owner the earlier rejection.

**Findings** (`main` at `4e1a9c2`)

- Nothing in the repository records a rejection. The decision is only in the
  closing comments: #42, #87 and #134 all ask for a dark theme, and each was
  answered from scratch.
- Triage reads the issue, its comments and the glossary before it recommends an
  outcome.

**Owner decisions:**

- The owner confirms every match, because two requests can sound alike and
  ask for different things. Automatic matching was ruled out for that reason.
- Only rejected enhancements are recorded, because a rejected bug report says
  nothing about what the project wants to be.

**Acceptance criteria:**

- [ ] Closing a feature as wontfix creates `.out-of-scope/<concept>.md` with the
      decision, the reason and a link to the closed issue
- [ ] Rejecting a second request for the same concept adds it to that file's
      "Prior requests" list
- [ ] Triaging an issue that resembles a rejected concept shows that file to the
      owner
```

### Good agent brief (PR)

```markdown
## Agent Brief

The desired behavior, the acceptance criteria and the owner decisions bind this work. The findings are evidence: check them against the code as it is when you start.

**Category:** enhancement
**Summary:** The contributor's `--json` flag for `triage list` prints errors as plain text

**Current behavior:**
The PR adds a `--json` flag that prints the issue list as JSON, and that works.
With the flag set, an error is still printed as human text.

**Desired behavior:**
With `--json`, everything on stdout is well-formed JSON; an error is
`{ "error": string }`. Exit codes are the same with and without the flag.
Without the flag, the output is what it was before the PR.

**Findings** (PR head at `9b03f7d`)

- `triage list --json` in a folder with no tracker prints `No tracker configured`
  and exits 2. In a configured project it prints valid JSON and exits 0.
- Errors are printed by the command runner, before the flag is read. Every
  subcommand's errors take that path.
- The project's tests pass, and none of them sets `--json`.

**Owner decisions:**

- Only `triage list` gets the flag in this PR, because no one has asked for it
  on the other commands.

**Acceptance criteria:**

- [ ] `triage list --json` prints valid JSON on success and on error
- [ ] Its exit codes match those without the flag
- [ ] A test covers the JSON output of one success and one error
- [ ] Without the flag, the output is byte-for-byte what it was before the PR
```

### Bad agent brief

```markdown
## Agent Brief

**Summary:** Make `clip()` stop at word boundaries

**What to do:**
Quick fix in `src/text.ts`: split on spaces in `clip()`. The owner wants a
small PR.

**Acceptance criteria:**
- [ ] Truncation works correctly
```

This is bad because:
- The summary and "What to do" hand over a fix, which goes stale and hides the problem it was meant to solve
- "Quick fix" and "small PR" are the reporter's guesses, and the second is credited to the owner
- Nothing says what happens now, how to see it, or which commit was looked at
- The criterion cannot be checked
