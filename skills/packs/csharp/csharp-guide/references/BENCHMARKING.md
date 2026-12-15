# Benchmarking .NET code

How to measure a change to SDK-style .NET code with BenchmarkDotNet (BDN). The calling skill owns the verdict, run counts and report; this file supplies the tool, the shape of a benchmark and the traps that make its numbers lie.

BDN behaviour below was run on BDN 0.15.8, SDK 10.0.116 (Linux), with Dry and Short jobs: the switcher, `--filter`, `--list`, `--memory` columns, `Ratio`, validators, exit codes, declared plus command-line jobs and `--apples`. On SDK 10.0.405 with runtimes 8.0 and 10.0: `--runtimes`, package-version and before-and-after jobs, `[IterationSetup]` and `OperationsPerInvoke`, and the default, Medium and Long timings for one nanosecond-scale case. BDN changes between versions. When the installed BDN disagrees (a flag missing from `--help`, a column renamed), the installed version wins: say which claim it contradicted.

- [When BDN is the tool](#when-bdn-is-the-tool)
- [Choose the comparison axis first](#choose-the-comparison-axis-first)
- [Permanent suite or throwaway benchmark](#permanent-suite-or-throwaway-benchmark)
- [Cost](#cost)
- [Correctness rules](#correctness-rules)
- [Run in three steps](#run-in-three-steps)

## When BDN is the tool

BDN measures a method: time per operation, and with `[MemoryDiagnoser]` (or `--memory`) bytes allocated per operation and GC collections per 1 000 operations. Use it when the claim is about code you can call in isolation. A claim about a whole process (request throughput, latency under load, startup) needs a harness that runs the real workload; a profile or trace (`dotnet-trace`, `dotnet-counters`) attributes cost and is no benchmark result.

## Choose the comparison axis first

A lone BDN number says little beyond its order of magnitude: it moves with the machine, OS and runtime. Before writing any code, name what the number will be compared against, and pick the matching setup. BDN can compare the first six in one run, and one run beats two because both sides share the machine's state.

| Axis | Setup |
|---|---|
| Two approaches | Two `[Benchmark]` methods in one class, one marked `[Benchmark(Baseline = true)]`. Prefer this whenever both versions compile side by side. |
| Runtimes | `<TargetFrameworks>` (plural) listing every runtime, each runtime installed (the newest SDK builds the older targets), then `dotnet run -c Release --framework <newest> -- --runtimes net8.0 net9.0`. The first runtime listed is the baseline. |
| Package versions | The `PackageReference` version comes from an MSBuild property; one job per version with `.WithMsBuildArguments("/p:<Prop>=<version>")`, one job `.AsBaseline()`. The API used must exist in every version. |
| Before and after a change | Build the old code to a folder first (`dotnet build -c Release -o <dir>`); the benchmark project references that DLL under one MSBuild property and the project under another; one job per side, the old one `.AsBaseline()`. |
| Runtime settings (GC mode, tiered compilation, PGO) | One job per setting (`.WithGcServer(true)`, `.WithEnvironmentVariable(...)`), one `.AsBaseline()`. |
| Input scale | `[Params]` on a size, spaced geometrically (100, 1 000, 10 000) so the growth curve shows. |
| Machines or operating systems | Separate runs on each; compare the exported results. |
| A past measurement | Separate runs; the old result must name its machine, runtime and BDN version, or the comparison claims nothing. |

`Baseline = true` marks the baseline method and `.AsBaseline()` the baseline job; one run may set both. With neither, there is no `Ratio` column. A `Ratio` of 0.85 means about 15% faster than the baseline.

When comparing jobs, each job's pilot stage can pick a different invocation count, which skews the comparison. `--apples` fixes one count per case from the baseline job and runs every job with it; it needs at least two jobs, exactly one of them the baseline, and an explicit iteration count on every job (`.WithIterationCount(n)`). It counts only jobs from the command line or the config passed to `Run(args, config)`; jobs from a `[Config]` attribute are not seen, and it reports fewer than two.

## Permanent suite or throwaway benchmark

Decide which one this is before writing code; it decides where the benchmark lives and how many cases it earns.

- **Permanent suite**: guarding against regressions that most callers would hit. Add to the project's existing benchmark project, follow its layout, base classes and naming, and commit it. Design cases from how real callers use the API; each case must earn its run time on every future run.
- **Throwaway benchmark**: investigating a reported slowdown, validating one change, or choosing between approaches during a task. Create a standalone console project in a scratch folder outside the solution, keep it for the task, and delete it when the decision is made. It never enters the committed tree. Keep the case count to what the decision needs.

For a new project: `dotnet new console`, then `dotnet add package BenchmarkDotNet` with no version, so NuGet picks one that supports the current runtimes (a version from memory is likely stale). Make `Program.cs` pass the arguments through, `BenchmarkSwitcher.FromAssembly(typeof(Program).Assembly).Run(args);`: without `args`, every command-line flag is silently ignored.

## Cost

A case is one method, times one parameter combination, times one job. At default settings a case takes roughly 15 to 25 seconds, and `[Params]` multiply: two `[Params]` of 3 and 4 values over 5 methods is 60 cases, about 20 minutes, before a second job doubles it. Count the cases before every run and pick the preset to match:

| Preset | Per case | Use for |
|---|---|---|
| `--job Dry` | under 1 s | proving it compiles and runs; measures nothing |
| `--job Short` | 5 to 15 s | quick numbers while investigating or iterating |
| default | 15 to 25 s | final numbers for a permanent suite or a reported result |
| `--job Medium` | 33 to 52 s | when the result decides something costly |
| `--job Long` | minutes | high statistical confidence |

An uncovered scenario is usually worth more than another parameter value for one already covered; add depth only on a dimension that changes the performance.

## Correctness rules

A wrong benchmark still prints a confident table. Check every benchmark against these before running it:

- **Return the result.** A `void` method whose result goes unused can be removed by the JIT. Return the value; a method with an observable side effect (an in-place sort) may stay `void`.
- **Materialize deferred work.** Returning `IEnumerable<T>`, `IQueryable<T>` or `Lazy<T>` measures building the query, not running it. Return `.ToList()`/`.ToArray()`, or consume it with `.Consume(consumer)`.
- **Inputs in fields, `[Params]` or `[Arguments]`.** A literal or `const` input lets the JIT fold the computation away.
- **Setup in `[GlobalSetup]`.** Anything inside the benchmark method is measured. Use `[IterationSetup]` only when the method mutates state that must be reset (an in-place sort); it forces one invocation per iteration, so the operation must then run for at least 100 ms to measure reliably (BDN warns `MinIterationTime` below that).
- **No loops inside the method.** BDN chooses the invocation count. When setup cannot leave the method (a `Span<T>` is stack-only), repeat the operation unrolled and declare the count with `[Benchmark(OperationsPerInvoke = N)]`.
- **Same cost every call.** A method that grows a collection or cache on each call gets slower as it runs. Reset state with `[IterationSetup]` or restructure it.
- **Async only when the code is async.** BDN awaits `Task` and `ValueTask` results itself. Wrapping synchronous code in `async` measures the state machine. `[IterationSetup]` and `[IterationCleanup]` cannot be async.
- **Seeded randomness.** Generated data uses a fixed seed (`new Random(42)`) and enough values to cover the real distribution.
- **Class shape.** The benchmark class is `public`, not `sealed`, `static` or `abstract`, and is a class; benchmark methods are `public` instance methods. BDN generates a derived type from it.

## Run in three steps

Build once with `dotnet build -c Release`, then run with `--no-build`. A Debug build measures nothing worth reporting. Send the console output to a new log per invocation (`dry.log`, `case.log`, then `full-1.log`, `full-2.log` per batch), since BDN prints hundreds of lines per case and `>` truncates the file it names, and pass `--noOverwrite` so each run keeps its own results folder. When the project lists several target frameworks, add `--framework <tfm>` before the `--`, and in a runtime comparison keep the axis's `--runtimes` on every step:

```
dotnet run -c Release --no-build -- --filter "*Parse*" --noOverwrite > full-1.log 2>&1
```

Always pass `--filter`: with `BenchmarkSwitcher` and no filter, BDN waits on an interactive prompt. Filters are case-insensitive globs anchored to the whole name (`Namespace.Class.Method`), so lead with `*`; `--list flat` prints the names.

1. **Dry run**: `--filter "*" --job Dry`, on a suite that declares no jobs of its own: a command-line job is added to declared jobs, not swapped in for them, so those would run in full. With declared jobs, go straight to one case. The dry run fails on setup errors, bad parameters and validator errors (deferred execution among them) in seconds.
2. **One case**: one representative case at the preset you will report, to see that the table looks right and the numbers sit in the expected range.
3. **Full run**: then the rest, a method or two per invocation, each filter also naming the baseline method, so no single run outlasts a session or terminal timeout and each result is read before the next.

Read each log for errors first: the `Program.cs` above discards the summaries `Run` returns, so the command exits 0 even when a benchmark fails. Then read the `*-report-github.md` table in the run's results folder. Report the comparison (the `Ratio` column, or the means side by side with their `Error`), with `Allocated` when memory was the claim, plus the runtime, BDN version and machine the table header names.
