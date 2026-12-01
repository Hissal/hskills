# Running C# in the Editor

Two routes: a connected or resident Editor runs a script live, and a headless launch runs a static method at startup. Take the connected route when one exists. Observed on CLI 1.0.0-beta.15 with Editor 6000.3.20f1 and `com.unity.pipeline` 0.9.1-exp.1, unless a line cites the Pipeline 1.0 docs (read, not run).

## Connected: `script run` and `script eval`

`script run` (formerly `run_script`) compiles one C# file in memory, with no domain reload, and calls a static entry point; its return value comes back in `result.result`. `script eval` runs a snippet the same way. Both run arbitrary code in that Editor. Take parameters from `unity command --project-path <project> --detail full --query script`.

- **A failed script exits 6** (Pipeline 1.0 docs). A compile error, in a dry run too, or a throw fails `script run` and `script eval`, with the errors on stderr; `script run` also keeps compile errors in `diagnostics` (`id`, `message`, `line`, `column`). Before Pipeline 1.0 both exited 0 with envelope `success: true`, and the verdict was `result.success`.
- **`line` in a `script run` diagnostic was 0-based** on Pipeline 0.9.1: a first-line error read `line: 0`. `script eval`'s stderr lines are 1-based (Pipeline 1.0 docs).
- **`--dry-run`** compiles that one file against the loaded assemblies and runs nothing. It establishes that file, not the project's compile.
- **A throwaway script goes outside `Assets/`**, in a scratch folder beside it: `script run` still finds it, and Unity never imports it. Delete it when done.
- **`EditorApplication.Exit`** closes the Editor, so it is only for a resident Editor you started.

## Headless: `-executeMethod`

`unity run <project> -- -executeMethod Class.Method` runs a static method from a compiled **Editor** assembly once the project has imported.

- The method must be in the project's compiled code, so it is a real project file: add it for the check and remove it after, with its `.meta`.
- Report failure through the exit code: throw, or call `EditorApplication.Exit(nonZero)`. Call `EditorApplication.Exit(0)` on success so the run ends deterministically. [Reading results](READING-RESULTS.md) has what the CLI then reports.
- Write structured output to a file the method names, or to the log with a tag you can grep.
- A compile error anywhere in the project stops the run before the method (exit 6, `Scripts have compiler errors`).
