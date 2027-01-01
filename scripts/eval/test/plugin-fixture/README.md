# Plugin reach fixture

Shows whether a guide can reach a skill that a plugin installed, by its bare name and by its plugin-qualified one. Because it can, a guide may name a plugin's skill without the prefix. Run it again when a harness changes how it names or loads a plugin's skills.

**Last run:** 2026-10-30 on Linux, Claude Code 2.1.314 (Opus 5.5) and Codex 0.166.0 (Sol). In every guide request the guide loaded and then the plugin's skill, by either name. No unrelated request loaded either, and with the plugin disabled both harnesses stopped at the missing skill ([#123](https://github.com/Hissal/hskills/issues/123)).

The pack here is test data. Its manifests are templates, filled in only in the scratch copy, and its marketplace is separate from the released one, so neither takes part in a release or an install.

## Running it

[Trigger evals](../../../../docs/trigger-evals.md) explains the evaluator, and [its effort setting](../../../../docs/trigger-evals.md#effort) applies here too.

```sh
CLAUDE_BIN=/path/to/claude CODEX_BIN=/path/to/codex node scripts/eval/test/plugin-fixture/prepare.js
```

It prints a scratch root with a marketplace copy, two Git projects, a config for bare and one for qualified names, an empty home, and a private folder where `capture.js` keeps each call's output, arguments and exit status. Keep those transcripts local, and redact any excerpt you share.

1. **Use the real sign-in with a scratch config.** Check `claude auth status` and `codex login status` first. An empty home is right for registering the plugin, but hiding the sign-in from the model sessions tests nothing.
   - Claude takes the pack through `--plugin-dir`, with `--setting-sources project` and its normal sign-in.
   - Codex takes a scratch `CODEX_HOME` holding a link to the auth file, never a copy, and a regular config file with your runtime settings and the fixture's marketplace and plugin. A linked config file can lead Codex back to the real home and its plugins.
   - Keep `--no-daemon`, so that these sessions do not share the daemon, and leave your real settings and plugins untouched.
2. **Register the plugin.** `codex plugin marketplace add <root>/marketplace --json`, `codex plugin add reach-fixture@hskills-reach-fixture --json`, then check that `codex plugin list --json` shows it enabled. For Claude, `claude plugin validate <root>/marketplace/pack`.
3. **Run both configs**: `node scripts/eval/trigger.js <root>/bare.json`, then the qualified one.

## Reading the result

The evaluator sees only the target skill, so read the sessions: it passes when **the guide and the target both loaded in the same run**. Record the names the harness really used, and check that no host command has the same name. A failed sign-in, a missing model, a timeout or a read you cannot see is inconclusive, and says nothing about reach.
