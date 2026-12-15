# C# source generators

Rules for writing, reviewing and testing a Roslyn source generator so that it stays incremental and loads in every compiler that runs it.

**Versions.** Run on SDK 10.0.116 (Linux) and Unity 6000.3.27f1 and 6000.7.0f1 Editors on Mono (2026-12-15): each API version below is the first Microsoft.CodeAnalysis version with the member, compiled against it and the version before; the RS rules, CS9057, the pack layout and the caching test; in Unity, generators built against Microsoft.CodeAnalysis.CSharp 3.8.0 to 5.13.0, the `RoslynAnalyzer` label and generator scope. Run on Windows with SDK 11.0.100 and Visual Studio 18.12 (Roslyn 5.12): a `netstandard2.0` and a `net8.0` generator under the .NET-hosted and the .NET Framework-hosted compiler. Not run: the 4.13 obsolete marking (read from the decompiled assembly), and the 6000.0 manual sentence and the 6000.6 compiler version in the Unity section (read from the manual and the Editor's DLL; no 6000.0 Editor installed, no 6000.6 run made).

- [Project](#project)
- [Pipeline models](#pipeline-models)
- [Emitting source](#emitting-source)
- [Tests](#tests)
- [Unity's Roslyn version](#unitys-roslyn-version)

## Project

- **Target `netstandard2.0` only.** The compiler runs on .NET or, where the build selects it (`RoslynCompilerType=Framework`, deprecated in SDK 11), on .NET Framework, and a generator built for `netstandard2.0` loads in both. A `net8.0` generator loads only in the .NET-hosted compiler: the .NET Framework one skips it with CS8032 and the code it would generate is missing. Roslyn's rule RS1041 warns on any other target. Keep the generator in its own project, even when the library it ships with is multi-targeted.
- **Reference the oldest `Microsoft.CodeAnalysis` you support.** A compiler older than the version the generator references refuses to load it (CS9057), whatever the target framework. That version, not the newest, bounds which APIs below you can use.
- **Set `<EnforceExtendedAnalyzerRules>true</EnforceExtendedAnalyzerRules>`** in the generator project (RS1036 asks for it). It turns on RS1035, which fails on APIs banned in compiler extensions. These rules and RS1041 come from `Microsoft.CodeAnalysis.Analyzers` (3.3.4 and later; RS1041 from 3.11), which `Microsoft.CodeAnalysis.CSharp` 4.3.1 alone brings only at 3.3.3: reference it directly.
- **Implement `IIncrementalGenerator`** (4.0 and later). `ISourceGenerator`'s `Initialize` and `Execute` are marked obsolete from 4.13.
- **Pack the generator as an analyzer:** its DLL goes in the package's `analyzers/dotnet/cs` folder, never in `lib`. A library the generator itself calls while generating ships beside it in that folder; the compiler's own `Microsoft.CodeAnalysis` assemblies never ship. A library the generated code calls is a normal package dependency, which the consumer then references. A generator-only package sets `IncludeBuildOutput` to false.

## Pipeline models

The driver compares each step's output with the previous run's; an equal value stops the pipeline there and reuses the cached output. Every value that flows between steps must therefore be value-equatable.

- **Models are `record`s or `record struct`s** of strings, primitives and other equatable models. On `netstandard2.0` a record needs an `IsExternalInit` polyfill (otherwise `CS0518`).
- **No symbols in the pipeline.** An `ISymbol` belongs to one compilation: it never compares equal to the next compilation's symbol for the same declaration, and it keeps its compilation in memory. In the first transform, extract the names and facts the generator needs into strings.
- **No `SyntaxNode` or `Location` past the first steps.** Any edit to their file breaks their equality; drop them from the model as early as possible.
- **Collections compare by reference.** Arrays, `List<T>` and `ImmutableArray<T>` (by its backing array) are equal only to the same instance, so a collection rebuilt each run with equal contents compares unequal. Wrap it in a type with value equality, or give the step a comparer with `WithComparer`.
- **Find targets with `ForAttributeWithMetadataName`** (4.3 and later), with a predicate that checks syntax shape only; semantic work goes in the transform.
- **Select before you combine.** Take only what you need from `CompilationProvider` (`.Select(static (c, _) => c.AssemblyName)`) and combine that. The compilation changes on nearly every keystroke, so combining all of it reruns everything downstream.
- **No state on the generator.** The compiler may use a new instance each pass: no instance fields or mutable statics.

## Emitting source

- Output is deterministic: sort with ordinal comparers, never emit in dictionary or hash-set order, and keep hint names stable.
- Write type names in generated code fully qualified with `global::`. Generated code compiles inside the consumer's namespaces, where a consumer type with the same name as one of your namespaces hides it.
- Pass the `CancellationToken` through parsing and emitting.

## Tests

- **Output.** Run the generator through a `CSharpGeneratorDriver` (or the `Microsoft.CodeAnalysis.CSharp.SourceGenerators.Testing` package, which the Roslyn cookbook recommends) on a small source, compare the generated files with approved expected text, and assert that the compilation with the generated code has no errors.
- **Caching.** Two runs that give the same output do not prove the cache was used; a step with a non-equatable model reruns and still emits the same text. Instead:
  1. Name each step with `WithTrackingName`.
  2. Create the driver with `GeneratorDriverOptions` and `trackIncrementalGeneratorSteps: true` (4.1 and later).
  3. Run the generator, keep the driver `RunGenerators` returns, make an edit that makes the model-producing step run again but yield an equal model (for example, a change inside a method body of a target type), and run that driver again.
  4. From the second run's `GetRunResult().Results[0].TrackedSteps`, assert that each named step is present with outputs, that the model-producing step's outputs have reason `Unchanged`, and that the next step's have `Cached`. `Modified` means the new value differed from the old: find out why before blaming the comparer.
  5. Walk each tracked output model's fields and assert none holds an `ISymbol`, a `SyntaxNode` or a `Compilation`.
- **Review cheat.** A caching test that compares only generated text, or tracks no named step, proves nothing about incrementality: report it as missing coverage.

## Unity's Roslyn version

Only when the fact file's **Targets Unity** is yes. Unity runs a generator inside the compiler its Editor ships, so that compiler's version bounds the `Microsoft.CodeAnalysis` the generator may reference (CS9057, under [Project](#project)). A generator built against a newer one is skipped with warning CS9057, and the build succeeds without its output.

| Unity | Editor's compiler | Loaded and generated | Skipped with CS9057 |
|---|---|---|---|
| 6000.3.27f1 | 4.3.1 | 3.8.0 `ISourceGenerator`; 4.0.1 and 4.3.1 `IIncrementalGenerator`; 4.3.1 `ForAttributeWithMetadataName` | 4.4.0 and later |
| 6000.7.0f1 | 5.6.0 | everything up to 5.6.0 | 5.13.0 |

- **For every Unity 6 Editor, reference `Microsoft.CodeAnalysis.CSharp` 4.3.x and implement `IIncrementalGenerator`.** The manual pages for 6000.0, 6000.3 and 6000.7 say "Your source generator must use Microsoft.CodeAnalysis.Csharp 4.3 to work with Unity" (6000.0 read, not run); the runs show 4.3 is a ceiling set by the oldest compiler, not an exact version.
- For another Unity version, read the product version of `Microsoft.CodeAnalysis.dll` in the Editor's compiler folder (`Editor/Data/DotNetSdkRoslyn` in 6000.3, `Editor/Data/DotNetSdk/sdk/<version>/Roslyn/bincore` in 6000.6 and 6000.7; 6000.6.5f1 and 6000.6.11f1 ship 4.10.0, read, not run) or that version's manual page "Create and use a source generator".
- In the Unity project, the generator DLL is an asset labelled exactly `RoslynAnalyzer`, with every platform unchecked in its import settings; a DLL labelled `roslynanalyzer` never reached the compiler. NuGetForUnity sets that label on a package's `analyzers/dotnet/cs` DLL itself.
- Outside any assembly definition's folder, the generator applies to every assembly in the project, assembly-definition assemblies included. Inside one, it applies to that assembly and to every assembly that references it, directly or through another.
- Unity compiles the generated code with its own compiler, so the emitted code uses only the C# Unity supports: see [the Unity-consumer reference](UNITY-CONSUMER.md#c-and-roslyn-versions).
