# C# check tools

The checks SDK-style .NET has for a quality bar, where each typically runs, and the edits that quietly lower one. The project's check-commands file holds the actual commands and their cost tiers; this file names the tools.

**Versions.** Run on SDK 10.0.116 (Linux): `TreatWarningsAsErrors` against `-warnaserror` and `WarningsAsErrors`, `EnforceCodeStyleInBuild`, `AnalysisLevel`, both coverlet 10.1.1 forms with `Threshold`, and NuGet Audit's `NU1902` and `NU1903`. Read, not run: `NU1901` and `NU1904`.

- [Tools](#tools)
- [Typical placement](#typical-placement)
- [Edits that lower a check](#edits-that-lower-a-check)

## Tools

- **Warnings as errors.** `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` in the project or `Directory.Build.props` promotes the compiler's and analyzers' warnings; `-warnaserror` on a `dotnet build` command line promotes every MSBuild task's warnings too. `<WarningsAsErrors>` promotes listed IDs only. It rides the build, so it costs nothing beyond it. Without it, the warning count is the value to hold.
- **Analyzers.** The built-in Roslyn analyzers ship with the SDK; `<AnalysisLevel>` (such as `latest-recommended` or `latest-all`) chooses which rules are on and at what severity, and `<EnforceCodeStyleInBuild>` runs on build the `IDE` style rules configured as warning or error, except a few that run only in the IDE. `.editorconfig` sets per-rule severity. Packages add more, such as `Microsoft.CodeAnalysis.PublicApiAnalyzers` for the public-API baseline (see the [compatibility reference](COMPATIBILITY.md#the-public-api-baseline)). Analyzers also ride the build, and fail it only at error severity or under warnings as errors.
- **Coverage.** coverlet (`coverlet.collector` with `dotnet test --collect:"XPlat Code Coverage"`, or `coverlet.msbuild` with a `Threshold` property), or Microsoft.Testing.Platform's coverage extension on an MTP test project. It measures only the tests that ran, so a threshold compares only between runs of the same test selection.
- **Vulnerable packages.** NuGet Audit runs during restore and reports known advisories as `NU1901`–`NU1904` warnings by severity; `NuGetAudit`, `NuGetAuditLevel`, `NuGetAuditMode` and `NuGetAuditSuppress` shape what it reports. `dotnet list package --vulnerable --include-transitive` is a separate report and need not match those warnings. Advisories are published at any time, so an unchanged graph can turn vulnerable.

## Typical placement

A hint, not a ruling: the project's check-commands file binds, and its rows win wherever they differ.

| Tool | Typical tier | Why |
|---|---|---|
| Warnings as errors | edit loop | it comes with every build |
| Analyzers | edit loop | it comes with every build |
| Vulnerable packages | task end, when the task changed a dependency | it rides restore and needs the audit sources' data |
| Coverage | CI | its threshold compares only between runs of the same test selection |

## Edits that lower a check

For the floor guard: each of these, added or widened in a diff, lowers a check without fixing what it reported.

- `#pragma warning disable`
- `[SuppressMessage]`
- `<NoWarn>`, in a project, `Directory.Build.props` or a package reference
- `TreatWarningsAsErrors` turned off, or `WarningsNotAsErrors` added
- an `.editorconfig` severity downgrade (`dotnet_diagnostic.<id>.severity` to `suggestion`, `silent` or `none`, or a lowered `dotnet_analyzer_diagnostic` category)
- `[ExcludeFromCodeCoverage]`
- a lowered coverage threshold
- `NuGetAuditSuppress`
