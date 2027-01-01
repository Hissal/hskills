---
name: csharp-guide
description: Use when designing, changing, reviewing or diagnosing SDK-style .NET code; when a skill asks the pack guides this project lists; or when choosing a C# workflow.
metadata:
  agent-skills-sync.schema: "1"
  agent-skills-sync.id: "hissal.hskills/csharp-guide"
  opencode/autoinvoke: "true"
---

# C# guide

Knowledge for SDK-style .NET: projects built with the `dotnet` SDK, multi-targeted libraries and packages included. You supply knowledge for the job in hand; you never start a workflow.

## Set up or not

A Unity project (one with `ProjectSettings/ProjectVersion.txt`) does not list this pack: its C# belongs to its Unity guidance. There, say only that this guide covers SDK-style projects, and answer nothing more. A library built with the SDK for Unity to consume is SDK-style and is covered here.

Otherwise, read the `### Packs` section of the `## Agent skills` block in the project's `AGENTS.md` or `CLAUDE.md`. When it does not list `csharp-guide`, say this once in the session, then answer anyway:

> `csharp-guide`: installed, not set up: run `<setup-project invocation>`.

Write the invocation as installed in this harness: `/setup-project` on Claude Code (`/plugin:setup-project` from a plugin), `$setup-project` on Codex.

**Fact file.** `docs/agents/csharp.md`, which `setup-project` writes through [SETUP.md](SETUP.md). Its **Targets Unity** field says whether the library is built for Unity to consume; anything but yes, a missing file or field included, means no. Read it when a row below names the field.

**Style.** Code style comes from the guide the project's `### Style guide` pointer names, not from this guide; [style-guide.md](style-guide.md) is setup's template for it.

## Answer a need

- **A caller asks.** Another skill names its need. Find the rows with that need below, load only their references (a review's need takes only the rows its change touches), and answer from them inside the caller's job: a reviewer stays a reviewer, a refactor stays a refactor. Never start or invoke another workflow, and never load a reference for a need nobody asked about.
- **No caller.** The work itself is SDK-style .NET (a public API change, a rename). Take the rows whose need matches the work and load those references.
- **No row fits.** Return nothing from this pack: no announcement and no general advice. The caller carries on with its own process.
- **Choosing a workflow.** This pack has no workflows of its own. Say so; the core workflows apply unchanged, with this guide answering their needs.

## Needs

| Need | Target |
|---|---|
| This stack's seam and compatibility rules (`codebase-design`) | [Compatibility](references/COMPATIBILITY.md) |
| Migrating stack-specific data or APIs (`migrating`) | [Compatibility](references/COMPATIBILITY.md) |
| Reviewing stack-specific code (`code-review` Standards) | [Compatibility](references/COMPATIBILITY.md) |
| Failure modes specific to the stack (`code-review` Failure) | [Compatibility](references/COMPATIBILITY.md) |
| What a diff cannot prove for this stack (`code-review` Spec) | [Compatibility](references/COMPATIBILITY.md) |
| This stack's sources of friction (`architecture-review`) | [Compatibility](references/COMPATIBILITY.md) |
| What a change can break outside the diff for this stack (`blast-radius`) | [Compatibility](references/COMPATIBILITY.md) |
| This stack's rename and move hazards and how to validate a refactor (`refactoring`) | [Renames](references/RENAMES.md) |
| Writing, setting up and running tests for this stack (`testing`) | [Testing](references/TESTING.md) |
| This stack's test idioms; collecting test coverage for this stack (`test-review`) | [Testing](references/TESTING.md) |
| `code-review` Standards, Failure and Spec, `architecture-review` and `blast-radius` lookups where the change touches tests, or code that differs by target framework (`#if`, a per-target file) | [Testing](references/TESTING.md) |
| Checking a change compiles or works for this stack (`verifying`) | [Testing](references/TESTING.md) |
| Trimming or Native AOT warnings (`IL2xxx`, or `IL3050` and up), or a change to a project that sets `IsTrimmable`, `IsAotCompatible`, `PublishTrimmed` or `PublishAot`, in any lookup this table names | [Trimming and AOT](references/TRIMMING.md) |
| Building a feedback loop, instrumenting or profiling for this stack (`diagnosing-bugs`) | [Build and debugging](references/DEBUGGING.md) |
| A `verifying` lookup, or a `code-review`, `architecture-review` or `blast-radius` lookup where the change touches a `.csproj`, `.props`, `.targets`, `.sln` or `.slnx` file: building from a shell | [Build and debugging](references/DEBUGGING.md) |
| Measuring performance for this stack (`verifying`, `hillclimb`) | [Benchmarking](references/BENCHMARKING.md) |
| Reviewing stack-specific code (`code-review` Standards), instrumenting or profiling for this stack (`diagnosing-bugs`), or measuring performance for this stack (`hillclimb`), where speed is in question: anti-patterns and what not to flag | [Performance catalog](references/PERFORMANCE.md) |
| Ship-readiness for this kind of project (`verifying`) | [Release readiness](references/RELEASE.md) |
| Ship-readiness for this kind of project, where installing or running the package as a fresh consumer is unproven (`verifying`) | [Release readiness](references/RELEASE.md#fresh-consumer) |
| The stack's check tools and their cost tiers (`constraints`) | [Check tools](references/CHECK-TOOLS.md) |
| A `codebase-design`, `code-review`, `blast-radius`, `testing`, `test-review` or `verifying` lookup where the work touches a source generator (an `IIncrementalGenerator` or `ISourceGenerator`, its project or its tests) | [Source generators](references/SOURCE-GENERATORS.md) |
| A `codebase-design`, `code-review`, `blast-radius`, `verifying` or `diagnosing-bugs` lookup, or a source-generator lookup, when the fact file's **Targets Unity** is yes. With it no or missing, this row never loads | [Unity consumer](references/UNITY-CONSUMER.md) |
| This stack's dependency ecosystem: version authority, resolved graph, NuGet Audit coverage and the adding rule (`dependency-audit`) | [Dependencies](references/DEPENDENCIES.md) |

The catalog's topic files load from its signal table, each only when its signal is in the code: [async](references/PERFORMANCE-ASYNC.md), [memory and strings](references/PERFORMANCE-MEMORY.md), [regex](references/PERFORMANCE-REGEX.md), [collections and LINQ](references/PERFORMANCE-COLLECTIONS.md), [I/O and serialization](references/PERFORMANCE-IO.md).

Before adding a NuGet package or moving one to another version, apply [the adding rule](references/DEPENDENCIES.md#adding-a-dependency): a package's build and analyzer assets can run inside the builds that restore it.
