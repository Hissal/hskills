# C# build and debugging notes

Building a feedback loop for a .NET bug, instrumenting it, and looking inside a dependency.

**Versions.** Run on SDK 10.0.116 and 10.0.405 (Linux): `dotnet run app.cs`, `-p:`, `-bl`, `-v:detailed`, the `project.assets.json` layout, a local `ilspycmd` 11.3 (`-t`, `-il`, a `ref/` assembly), the VSTest and MTP 2.5.3 dump flags, and local `dotnet-counters`, `dotnet-trace` and `dotnet-dump` 10.0.750501 against a running app. Run on Windows 11 with SDK 11.0.100 and Git Bash 5.3 (MSYS 3.6): the `/p:` mangling, and one `netstandard2.0` DLL under .NET Framework 4.8 and .NET 8 and 11. Not run: `dotnet tool install -g`, read from the .NET documentation, since no tool was installed globally here.

## The loop

- **A failing test** is the tightest loop when the bug reaches a public seam: write it and run it alone with the filter for this project's runner, on the target framework where the bug shows. The [testing reference](TESTING.md) has the runner, filter and per-target rules.
- **A throwaway console app** when no test project fits: `dotnet new console` in a scratch folder with a project reference to the code under suspicion. On SDK 10 and later, a single `app.cs` run with `dotnet run app.cs` needs no project file. Delete it when the bug is fixed.
- **Run the runtime where the bug lives.** A bug reported from a `net48` consumer may not reproduce on `net8.0`. `netstandard2.0` is an API set, not a runtime: a `netstandard2.0` build runs on its consumer's runtime, so reproduce on that. Pass `-f <tfm>` to `dotnet build`, `dotnet test` and `dotnet run`, and build every target before calling a fix done.

## Build from a shell

- **Use `-p:`, never `/p:`.** In Git Bash and other MSYS shells on Windows, a switch with one letter before its colon (`/p:`, `/t:`, `/v:`) reaches `dotnet` without its slash, and one with no colon (`/bl`, `/restore`, `/m`) as a path, so the build fails with MSB1009. The dash form works in every shell, so write every MSBuild switch with a dash: `-p:`, `-t:`, `-v:`, `-bl`.
- **Read why MSBuild did something** with a binary log: `dotnet build -bl` writes `msbuild.binlog`. Raise `-v:detailed` when only the console output is available.

## Instrument

- Log through what the code already uses: `ILogger` at a raised level, or `Console.Error` / `Debug.WriteLine` in a scratch repro.
- For a hang, a crash or memory growth, the diagnostic tools `dotnet-counters`, `dotnet-trace` and `dotnet-dump` attach to a running process. A test run collects dumps itself: `--blame-hang` and `--blame-crash` on VSTest, `--hangdump` and `--crashdump` on MTP when the test project references `Microsoft.Testing.Extensions.HangDump` or `Microsoft.Testing.Extensions.CrashDump`; without the package, MTP rejects the option. A `dotnet run app.cs` app turns `EventSource` off, so `dotnet-counters` reads nothing from it until the file sets `#:property EventSourceSupport=true`. The tools install from NuGet like any .NET tool (a local manifest, `--tool-path` or `-g`), so ask before installing one, as below.

## Look inside a dependency

When the question is what a dependency actually does, decompile it with `ilspycmd` rather than guess from its documentation:

1. **Check for the tool**: `dotnet tool list -g` for a global `ilspycmd`, and `dotnet tool list` for one in the repository's tool manifest, which runs as `dotnet tool run ilspycmd`. When neither has it, ask the user before installing it (`dotnet tool install -g ilspycmd`); installing a tool is the user's call.
2. **Find the assembly**: a package sits under the global packages folder (`dotnet nuget locals global-packages --list`) at `<id, lowercase>/<version>/`. The restore's `project.assets.json` ([where it is](DEPENDENCIES.md#resolved-graph)) names, under `targets`, the `runtime` assembly NuGet selected for each target framework and runtime identifier; decompile that file. The `ref/` folder holds reference assemblies with no method bodies, so decompiling one shows nothing.
3. **Decompile the type in question**: `ilspycmd -t Namespace.TypeName path/to/Assembly.dll` (`dotnet tool run ilspycmd ...` for the manifest tool), or `-il` for the IL. A trimmed, AOT or ReadyToRun build may have code missing or harder to read; use the package's own copy.
