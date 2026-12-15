# C# pack setup

`setup-project` follows this file as the C# pack's section, and reads it to recommend the pack before anything is installed. It writes `docs/agents/csharp.md` and the pack line through `setup-project`'s draft. The pack installs no language server: the guide works with the tools the session already has.

**Versions.** No versioned claims.

## Detection signals

- A `.csproj` that references a project SDK (an `Sdk` attribute on `<Project>`, an `<Sdk>` element, or an `<Import>` with an `Sdk` attribute), or a solution (`.sln`, `.slnx`) holding one.
- In a repo with none, the owner saying they intend an SDK-style .NET library or app.

A Unity project (one with `ProjectSettings/ProjectVersion.txt`) is no match: its C# belongs to its Unity guidance. That holds when setup is run for this pack by name too: with no SDK-style project in the repo, say so and write no pack line. A library built with the SDK for Unity to consume is a match.

**Domain, for the pack line:** SDK-style .NET code.

## Style

`setup-project`'s Style guide section offers one guide per project. This pack's offers:

- **Light default:** [style-guide.md](style-guide.md), copied word for word, minus its **Versions** line, to `docs/agents/style-guide.md`.
- **Owner's kit:** not written yet. Show it as unavailable in one line.

**Tooling configuration**, for the pointer and the conflict check: `.editorconfig` and any `.globalconfig`, and the `Nullable`, `LangVersion`, `AnalysisLevel` and `TreatWarningsAsErrors` properties in project files or `Directory.Build.props`. `.editorconfig` wins over the written guide, and each disagreement is flagged as that section says.

## Unity target

When the fact file records **Targets Unity** as yes or no, keep its value. Otherwise, an empty or other value included, ask one question:

> Does this library target Unity? (recommended: **<yes or no>**)

Recommend **yes** on a sign the library is built for Unity: a `package.json` with a top-level `unity` field, `UNITY_` symbols in `#if` directives, or a reference to Unity's assemblies. Otherwise recommend **no**. Say that **yes** turns on the guide's Unity-consumer checks.

## Draft

Write the answer on every run that asks it, from this seed:

```markdown
# C# facts

> A missing field means the owning skill's default.

- **Targets Unity**: <yes or no>
```
