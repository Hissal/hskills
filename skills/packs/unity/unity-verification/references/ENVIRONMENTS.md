# Environments

Observed on CLI 1.0.0-beta.15 with Editor 6000.3.20f1, unless a line says otherwise.

## What each route can run

| Check | Connected or resident Editor | Headless launch | No Unity here | CI runner |
|---|---|---|---|---|
| Text checks | Yes | Yes | Yes | Yes |
| Compile | `unity recompile` | Folded into the test or build run; alone, `unity run` with no method | No | Yes |
| EditMode tests | `test run` | `unity test` | No | Yes |
| PlayMode tests | `test run`, asynchronous | `unity test` | No | Yes, with GPU caveats |
| Player build | Possible; a batch job is usual | `unity build` | No | Yes |
| C# in the Editor | `script run`, `script eval` | `-executeMethod` | No | `-executeMethod` |
| Cost | Nothing extra | Editor start per run, under a minute on a tiny warm project | Installing an Editor plus a licence, with no documented unattended route for Personal | The repo's CI minutes |

A connected Editor verifies its in-memory state, which can differ from disk (unsaved scenes), and a modal dialog blocks it.

## Detecting the route

1. **Is an Editor serving?** `unity status --project-path <project> --json`. Pass `--project-path` on every Pipeline command when more than one Editor may be open. A failure exits 12 with `STATUS_NO_INSTANCES` or `STATUS_ALL_UNREACHABLE`, or 6 with a code saying why the Editor is not serving, such as `STATUS_PIPELINE_LOAD_PENDING`, `STATUS_SAFE_MODE` or `STATUS_BLOCKED_BY_DIALOG` (CLI 1.1.0 docs); read `errors[0].code`. `state` in an instance says whether it is ready, and `--until-ready --timeout <seconds>` waits for that.
2. **Does an Editor hold the project?** `unity status` cannot see an Editor without Pipeline: one holding the project still gives `STATUS_NO_INSTANCES`. The check that settles it is the refusal: `unity test`, `unity run` and `unity build` against a held project exit 6 within seconds with "already open in a running Editor (PID n)", and change nothing. Then drive the Editor if it has Pipeline, or hand off.
3. **Can an Editor launch here?** `unity` on PATH, the version in `ProjectSettings/ProjectVersion.txt` installed (`unity editors --installed`), the project's allowed environments permitting it, and an active licence (`unity license status`, which exits 4 when none is active). Any missing piece is an environment gap: text checks, then hand-off.

A restrictive sandbox can hide a running Editor from `unity status`, per the CLI's docs (not observed here).

## Launching an Editor that must stay open

A harness can end everything its shell call started, and an Editor opened with a plain `unity open` goes with it, leaving no crash or quit entry in its log. Launch any Editor you need after the call, or reopen for the user, outside the call's process tree. A launcher or Editor queue named in the user's or project's instructions wins over these forms; add the `unity open` options the task needs:

- **Windows**, from PowerShell rather than Git Bash: `Start-Process -FilePath unity -ArgumentList 'open','"<project>"' -PassThru`. The inner quotes keep a path with spaces whole.
- **Linux with a systemd user session**: `systemd-run --user --same-dir --collect --service-type=forking -p ExitType=cgroup -p TimeoutStartSec=infinity -E PATH unity open "<project>" --until-ready`.
- **Anywhere else**, macOS included, no form has been checked: detach with what the host offers.

Then, in a later, separate call, run `unity status --project-path <project> --until-ready`. Only that shows the Editor outlived its launch, so do it before relying on the Editor or reporting it open.

Observed in Claude Code: on Windows, an Editor opened from Git Bash died within about a minute of the call returning and the PowerShell form survived (Editor 6000.7.0b10); on Linux, the systemd form, with `--batchmode`, outlives the shell and the harness's limit on background commands. Other harnesses are unchecked.

## Traps

- **A killed Editor's markers.** `Library/EditorInstance.json` and `Temp/UnityLockfile` stay behind, and the next run proceeds on its own since the PID is dead. They need no cleaning.
- **`unity close`** closes without saving, and `--force` terminates the process. Both are only for an Editor you started. Without Pipeline it exits 6 with `PROJECTS_CLOSE_PIPELINE_MISSING`.
- **Installing Pipeline into an open Editor.** It needs a refresh to load the package, and until it loads nothing can reach that Editor to trigger one, nor close it without killing the process and its unsaved work. `unity status` reports `STATUS_PIPELINE_LOAD_PENDING` until it loads, and the CLI cannot force the refresh (CLI 1.1.0 docs). Ask the user to switch to the Editor, or to refresh by hand if Auto Refresh is off, then wait for ready.
- **Safe Mode.** A GUI Editor that opens with compile errors boots into Safe Mode: packages do not load, so Pipeline serves nothing and connected commands fail. `unity status` reports it as `STATUS_SAFE_MODE`, with the errors in `safeMode.compileErrors` (CLI 1.1.0 docs). Fix the source and have the user refresh; the same Editor leaves Safe Mode with no restart. Batch mode never enters it, and exits on compile errors instead.

## Resident headless

Allowed only when the project says so. Open it on a project no Editor holds, once the code compiles: `unity open <project> --batchmode --until-ready` (CLI 1.0.0-beta.17 or later), launched [to stay open](#launching-an-editor-that-must-stay-open). Batch mode quits on compile errors, so an Editor opened mid-edit is gone before it serves anything. Once ready it serves the same commands as a connected Editor. A wait that fails without saying the Editor exited (a timeout, a dialog) leaves it running, so stop it then too. Stop it with `unity close <project>`, the project positional as `unity close --help` shows (it takes no `--project-path`), adding `--force` when the project has no Pipeline, and confirm with `unity status`.

## No Unity here

An agent without Unity stops at text checks and hands off. Installing an Editor there does not help without a licence: Personal has no documented unattended activation, and service accounts cannot activate.
