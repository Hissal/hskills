# Command guard

A hook that checks each shell command before an agent runs it, and stops the ones whose damage is hard or impossible to undo. It follows two owner decisions: [the rule set](https://github.com/Hissal/hskills/issues/43) and [human-only approval](https://github.com/Hissal/hskills/issues/56).

It prevents accidents. It is not a security boundary: an agent with full access can change files or run things in ways no hook sees.

## What it does

- **Allow**: no rule applies. The hook prints nothing.
- **Reflection pause**: the first call is denied with a request to state purpose, targets, losses and recovery. One identical retry from the same directory in the same session goes through, if it comes soon after. Two families pause:
  - Discarding local work: `git reset --hard`, bulk `git restore` or `git checkout`, forced checkout, destructive `git clean`.
  - Stopping processes by name or for the whole user: `pkill`, `killall`, `kill $(pgrep …)`, `dotnet build-server shutdown`, `gradle --stop`. These reach other sessions' processes. A stop by explicit ID stays silent, and so does a signal-zero check written first (`kill -0 …`, `pkill --signal 0 …`).
- **Human-required**: denied every time. The agent hands the human the exact command and its effects, and the human runs it. Examples are deleting a home directory, a repository root or `.git`, a force-push to the default branch, and reading a credential store. `rules/core.json` lists every rule, with its `family` and `tier`.

A repository root inside the OS temp directory is a throwaway clone and may be deleted ([owner's decision](https://github.com/Hissal/hskills/issues/43#issuecomment-6142088984)). Its `.git` on its own, the temp directory itself, and a link in temp to a repository elsewhere stay protected.

A guard that cannot produce a verdict denies the call.

## Install

The collection's installer puts it in place for Claude Code, Codex and OpenCode, and checks it: [Command guard and recovery](../../docs/user-install.md#command-guard-and-recovery).

## When the guard breaks or blocks something you want

The agent reports the error or the blocked command. It does not disable the guard, loosen rules or route around it.

To recover, stop the agent session, then either repair the guard and rerun the installer, or remove it:

```
node scripts/install/install.js uninstall
```

Restart the session afterwards. After an uninstall, sessions have no guard protection. Removing the guard is not approval for any single command.

## Project rules

A project may add rules in `.agents/config/command-guard.json`, shaped like the `rules` array of `rules/core.json`. They can only add blocks. A malformed file stops covered calls in that project until it is fixed.

## Limits

- **Covered**: Claude Code's `Bash`, `PowerShell` and `Monitor` tools; Codex shell calls; OpenCode's `shell` tool and any other OpenCode tool whose input carries a `command`. Commands are read as text, and literal or decodable nested commands (`bash -c`, `cmd /c`, `powershell -Command`, `-EncodedCommand`, `wsl`, `eval`, `Invoke-Expression`) are inspected.
- **Not covered**: edit tools, MCP tools that run commands, scripts and interpreters that delete from inside (`python -c`, a `.ps1` or `.sh` file's contents), .NET calls such as `[IO.Directory]::Delete`, commands sent over `ssh`, and input fed to a running process.
- **Process kills the rules miss**: PIDs passed from `pgrep` through `xargs`, a loop or a file; PIDs found another way (`ps | grep`, `pidof`, `lsof`); PowerShell `Stop-Process -Name` and `Get-Process | Stop-Process`; cmd `taskkill /IM`.
- **Codex**: a hook that fails to start or times out does not stop the call, and `ask` is unsupported, so the adapter only denies or stays silent.
- **OpenCode**: the adapter uses the v2 plugin API, which the published plugin docs did not describe when read on 2026-10-13. OpenCode skips a plugin file it cannot load, and the guard is then absent without notice, so that file is kept minimal; an engine that fails to load denies every shell call. OpenCode's default configuration allows shell calls with no prompt, so there the guard is the only check.
- **The doctor** probes each adapter directly. That shows neither that the host loads the hook nor that Codex trusts it. What ran in live sessions, and where, is in [Command guard and recovery](../../docs/user-install.md#command-guard-and-recovery).

## Layout

- `engine/`: one Node engine with no dependencies. `lex.js` reads bash, PowerShell and cmd.exe, `paths.js` resolves targets and decides what is protected, and `index.js` matches rules and holds the checks they name.
- `rules/core.json`: the core rule set as data.
- `adapters/`: one thin file per harness over a shared hook body.
- `test/`: block and allow pairs per family and shell, cases on a real filesystem in a scratch directory, and adapter payloads. Commands are only classified, never run.

## Changing it

Read [Hook house style](../../docs/agents/hook-house-style.md) first, and before you change an adapter, [what each harness lets a hook decide](../../research/guard-approval-portability.md).

1. Add a block case and an allow case for the change, and see the new one fail.
2. Change `rules/core.json` for a command form, or `engine/` for how a command is read.
3. Run `node hooks/command-guard/test/run.js`.
4. Rerun the installer. Claude Code reads this folder in place, so an edit or a branch switch here reaches its next session, but Codex and OpenCode run copies. To keep the guard still while you work on it, install it from another checkout.
