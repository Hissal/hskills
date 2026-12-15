# C# release readiness

What must hold before a .NET library or package is called ready to ship, and how to check it as a fresh consumer would meet it. The baseline and break rules are the [compatibility reference](COMPATIBILITY.md)'s; this file applies them to a release.

**Versions.** Run on SDK 10.0.116 and 10.0.405 (Linux): `dotnet pack` with `-p:PackageVersion`, the nupkg and `.snupkg` layout, SourceLink and `Deterministic`/`ContinuousIntegrationBuild`, package validation with and without `EnableStrictModeForBaselineValidation`, a PublicApiAnalyzers 5.6.0 baseline, a fresh consumer from a local feed, per-target public key tokens and a local `dotnet-validate` 0.0.1-preview.582. Run on Windows 11 with SDK 11.0.100: a `net48` consumer of a `netstandard2.0;net8.0` package. Not run, each read from its own documentation: NuGet Package Explorer (a Windows app) and trusted publishing (needs a nuget.org account).

- [Ship-readiness](#ship-readiness)
- [Publishing](#publishing)
- [Fresh consumer](#fresh-consumer)

## Ship-readiness

A package is ready only when every check below has run on the release configuration. Report each one as passed, failed, or not run with its reason; a check that could not run here leaves the release **unvalidated** on that point, never passed. On a first release, the comparisons with the last one (3 and 5) do not apply.

1. **Build every target.** Build the solution in `Release` and confirm the output names each framework in `TargetFramework`/`TargetFrameworks`. A target this machine cannot build (a missing SDK or workload) is reported as an environment gap and the release as unvalidated for it.
2. **Pack and inspect the nupkg.** `dotnet pack -c Release -o <dir>`, then list the package (it is a zip archive) and read its `.nuspec`:
   - compile and runtime assets for every target: usually the assembly in `lib/<tfm>/`, with its XML docs when the project generates them, or split across `ref/<tfm>/` and `runtimes/`;
   - a dependency group per target, listing what consumers need to build or run against the package: a package used only to build this one, marked `PrivateAssets="all"`, stays out;
   - the version you mean to ship, the license expression or file, the README, the icon where the project sets one, and repository metadata naming the commit;
   - no stray content: test assemblies, local paths, secrets, build output from another configuration.
3. **Diff the public-API baseline and judge semver from the diff.** Diff the baseline files between the last release's tag and this commit. Without baseline files, run package validation against the last shipped version with `EnableStrictModeForBaselineValidation`: its default mode checks compatibility only and passes an addition.
   - any shipped entry removed or changed, a dependency dropped from a target, a behaviour change that breaks existing callers (such as a method that now throws on input it accepted), or any break the compatibility reference lists: **major**;
   - new entries: **minor**;
   - none of these: **patch**.
   The baseline does not show a behaviour change, nor a nullable annotation unless its files start with `#nullable enable`; judge those from the compatibility reference, and say which rule decided the version. When the proposed version is lower than the diff demands, the release is not ready.
4. **SourceLink and symbols.** The package or its `.snupkg` carries portable PDBs (or the assembly embeds them), and the PDBs map sources to the repository commit. The build is deterministic on CI (`Deterministic` and `ContinuousIntegrationBuild` both true there). A package validator such as the `dotnet-validate` tool or NuGet Package Explorer reports both; ask before installing either.
5. **Strong name.** Each target's public key token matches the last release's: a new key, or strong naming added or dropped, is the compatibility reference's strong-name break.
6. **Trimming and AOT warnings.** For a library that declares `IsTrimmable` or `IsAotCompatible`, the release build shows no IL2xxx or IL3xxx warning on any target that runs the analyzers. That build analyses only the library's own code; the full check is the publish the [trimming and AOT reference](TRIMMING.md#validate-every-target) describes. Fix a warning by removing the reflection, or else by annotating; never suppress one to ship.

## Publishing

Prefer nuget.org **trusted publishing**: the CI workflow's own identity is exchanged for a short-lived key at publish time, so no long-lived API key is stored in the repository's secrets. When the project still pushes with a stored key, report it as a release risk and name the safer path. Setting up the trust policy on nuget.org is the owner's own work in the browser, which `wizard` can script for them; this reference does not publish.

## Fresh consumer

Check the package as someone who has only its README would meet it: from the packed nupkg, not the project reference.

1. **Pack to a local feed** with a version no cache or feed has seen, such as `-p:PackageVersion=<next>-local.<n>` (a `PackageVersion` the project sets wins over `-p:Version`). NuGet caches packages by id and version, so reusing a version installs the old bits.
2. **Work outside the repository**, in a new temporary folder, so the repo's `Directory.Build.props`, `Directory.Packages.props` and `nuget.config` do not shape the consumer. Add a `nuget.config` there whose package sources start with `<clear />`, then name the local feed, nuget.org and any feed the README tells consumers to add, so no inherited feed takes part.
3. **One fresh project per target framework the package ships.** Create a console or test project on a framework that selects each target's assets (run a `net48` consumer on Windows only; retargeted to `net48`, the console template builds only with `Nullable`, `ImplicitUsings` and its top-level statements removed), then `dotnet add package <id> --version <version>`. Read the consumer's `obj/project.assets.json` to confirm each consumer restored that `-local` version, which only the local feed has, and which asset it took.
4. **Run the quickstart** from the README as written, built and run in each consumer. A step that needs an edit to work is a finding, quoted with the edit.
5. **Report per consumer**: framework, asset restored, build warnings, and the quickstart's result. A consumer this machine cannot build or run is an environment gap.

When `docs/agents/csharp.md` records **Targets Unity** as yes, also load the [Unity-consumer reference](UNITY-CONSUMER.md) and add a Unity consumer as it describes.
