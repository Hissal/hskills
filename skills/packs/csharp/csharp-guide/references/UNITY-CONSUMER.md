# Unity consumers

Checks for an SDK-style library that Unity projects consume. Use this file only when the fact file's **Targets Unity** is yes. For a Unity version not listed below, a pre-6 one included, read that version's manual pages; do not extrapolate.

**Versions.** Run on Unity 6000.3.27f1 and 6000.7.0f1 Editors on Mono with SDK 10.0.116 and NuGetForUnity 4.5.0 (2026-12-15): installing NuGet packages with NuGetForUnity, prebuilt `netstandard` DLLs and their consumers, Unity's C# limits, a `net8.0` and a `net48` DLL, the defined symbols at both API levels, and on 6000.3 a Mono Linux Player at Medium and High stripping. Not run: the lines marked read, from the 6000.0 or 6000.3 manual: the target-framework table, serialization of records, the IL2CPP restrictions and stripping defaults (no IL2CPP module or C++ toolchain on this machine), `ENABLE_IL2CPP`, and the R3 and ZLinq git add-ons (read from their READMEs).

- [How Unity takes the library](#how-unity-takes-the-library)
- [Target framework](#target-framework)
- [C# and Roslyn versions](#c-and-roslyn-versions)
- [IL2CPP and code stripping](#il2cpp-and-code-stripping)
- [Conditional compilation](#conditional-compilation)
- [Proving it in Unity](#proving-it-in-unity)

## How Unity takes the library

Find out which of these routes the library ships through: the C# limits and the conditional-compilation rules below differ between a DLL the SDK compiled and source Unity compiles.

- **NuGet package, installed with NuGetForUnity.** The Unity project lists it in `packages.config`, and NuGetForUnity copies the package's `lib/netstandard2.1` DLL under `Assets/Packages` at the .NET Standard 2.1 level. Installed from the Editor, it brings the package's dependencies; its command-line restore (`dotnet nugetforunity restore`) installs only what `packages.config` lists.
- **UPM package from a git URL**, carrying a DLL or source with assembly definitions.
- **Both, split:** a pure C# core on NuGet targeting `netstandard2.0` and `netstandard2.1`, and the Unity-specific code in a separate add-on installed as a UPM git package, as Cysharp's R3 and ZLinq ship. Check the core as a prebuilt DLL and the add-on as source Unity compiles.

## Target framework

Unity's API compatibility levels are **.NET Standard 2.1** (the default) and **.NET Framework** (4.8 plus the .NET Standard 2.1 APIs). From the 6000.3 manual (read):

| Plug-in built for | .NET Standard 2.1 level | .NET Framework level |
|---|---|---|
| .NET Standard (any version) | Supported | Supported |
| .NET Framework (any version) | Limited support | Supported |
| .NET Core, including `net5.0` and later | Not supported | Not supported |

- The build a Unity consumer gets is the library's `netstandard2.0` or `netstandard2.1` build. An API that exists only under a newer target (`#if NET8_0_OR_GREATER`) does not exist in Unity; judge the surface Unity users see from the `netstandard` build ([netstandard consumers](COMPATIBILITY.md#netstandard-consumers)).
- Unity imports a DLL built for an unsupported target without a warning. A `net8.0` DLL compiled against at both levels, then its call threw `TypeLoadException` (`'System.Runtime, Version=8.0.0.0'`) at run time; a `net48` DLL ran at both levels.
- Every runtime dependency reaches Unity too. Check the form each ships in (a DLL's target framework, or source) against the table and the consumer's configured API compatibility level.

## C# and Roslyn versions

Unity compiles C# source at **C# 9.0** (`-langversion:9.0` in 6000.3 and 6000.7, whose compilers are Roslyn 4.3.1 and 5.6.0; the 6000.0 manual also says C# 9.0, read). In both:

- **Compile errors:** C# 10 and later syntax (CS8773, for example file-scoped namespaces and record structs), covariant return types (CS8830), and function pointers declared `unmanaged` with no calling convention or with an extensible one such as `[Cdecl, SuppressGCTransition]` (CS8889).
- **Compile and run once the project declares the type the compiler asks for:** records and init-only setters (`System.Runtime.CompilerServices.IsExternalInit`; without it, CS0518), module initializers (`ModuleInitializerAttribute`) and `[SkipLocalsInit]` (`SkipLocalsInitAttribute`). The manual lists these as unsupported; that held only while the type was missing.
- Unity's serialization does not support records (manual, read), so a serialized type is never a record.
- These limits bind every piece of source Unity compiles: a source package, and the code a source generator emits into the consumer's project. Check that code's `LangVersion`-dependent features against the list above, not against the SDK project's `LangVersion`.
- A DLL the SDK compiled is bound by the SDK's C# for its `netstandard` target, not by Unity's: with `LangVersion` latest and PolySharp's polyfill attributes, records, `readonly record struct`, `required` and `init` members, primary constructors, file-scoped namespaces, raw string literals, collection expressions, list patterns and (on `netstandard2.1` only; `netstandard2.0` fails with CS8701) default interface methods all ran when called from Unity scripts, in the Editor and in a Mono Player. Static abstract interface members fail in the SDK on both targets (CS8919).
- A Unity script can use such a DLL's types: `with` on its records, setting its `init` members, and constructing a type with `required` members; Unity's compiler enforces those (CS9035 when one is left unset).
- The Roslyn version a generator must be built against: [Unity's Roslyn version](SOURCE-GENERATORS.md#unitys-roslyn-version).

## IL2CPP and code stripping

IL2CPP compiles ahead of time (6000.3 manual, read):

- `System.Reflection.Emit` and the `dynamic` keyword do not work.
- A generic instantiation IL2CPP cannot see at build time (`MakeGenericType` or `MakeGenericMethod` over a runtime type, some generic virtual calls, deeply nested generic value types) runs on slower shared code. A never-called method that names each needed instantiation makes IL2CPP generate it, provided the method survives stripping (mark it `[Preserve]`) and the **IL2CPP Code Generation** Player setting does not choose shared code only (**Optimize for code size and build time** in 6000.3).
- A managed method passed to native code as a callback must be static and carry `[MonoPInvokeCallback]`.

Unity's managed code stripping removes code that its static analysis cannot reach at build time, from plug-in assemblies too. **Disabled** is available only on Mono; IL2CPP's default is **Minimal** (read). At **Medium** and **High**, a type of a plug-in DLL reached only through `Type.GetType` was gone from a Mono Player, so code reached only through reflection (a type looked up by name, a serializer, a dependency-injection scan) can vanish from a consumer's build.

- Mark that code with `[Preserve]`. A library with no Unity reference can declare its own `PreserveAttribute` in its own namespace: that kept the type at Medium and High. The dependency attributes (`[RequireImplementors]`, `[RequireDerived]`, `[RequiredMember]` and others) preserve code only when a preserved root uses it.
- A `link.xml` under the consumer's `Assets` folder kept its type; one inside a package was ignored. A library that relies on one documents the `link.xml` its consumers add.

## Conditional compilation

Which `#if` branches compile depends on who compiles the code:

- **A prebuilt DLL:** the SDK fixed its branches when it built the DLL. The SDK defines target-framework symbols (`NETSTANDARD2_1`, `NETSTANDARD2_0_OR_GREATER`, `NET8_0_OR_GREATER` and the like) and no `UNITY_*` symbol, so a `#if UNITY_...` branch in a DLL built by `dotnet build` is compiled out unless the project defines that symbol itself.
- **Source Unity compiles:** Unity defines its own set: `UNITY_EDITOR` (Editor only), `ENABLE_MONO` (or `ENABLE_IL2CPP`, read), version symbols such as `UNITY_6000_0_OR_NEWER`, and for the API level: at .NET Standard 2.1, `NETSTANDARD`, `NETSTANDARD2_1`, `NET_STANDARD`, `NET_STANDARD_2_0` and `NET_STANDARD_2_1`; at .NET Framework, `NET_4_6` and `NET_UNITY_4_8`. The predefined Editor assembly (`Assembly-CSharp-Editor`) gets the .NET Framework pair at either level. None of `NETSTANDARD2_0`, `NETFRAMEWORK`, `NET8_0_OR_GREATER` or any `_OR_GREATER` symbol was defined, so a branch guarded by one is dead and its negation (`#if !NETSTANDARD2_0_OR_GREATER`) is live unless the project defines the symbol itself (`csc.rsp`, Player Settings, a build profile): a polyfill guard can flip. Check the symbols of the build in question.

For each `#if` in code that reaches Unity, work out the branch under Unity's symbols, not the SDK's. A green `dotnet test` covers only the branches the SDK targets compiled.

## Proving it in Unity

`dotnet build` and `dotnet test` prove nothing about Unity. To verify a change Unity consumers see, import the `netstandard` DLL or the source package into a Unity project at the oldest Unity version the library supports, and at each version whose `UNITY_` version-symbol branch the change touches, build a Player with IL2CPP (Mono where no IL2CPP module is installed, and say so) at the stripping level its consumers use, and run the paths reached by reflection or runtime generics. With no Unity project or Editor available, report the Unity consumer as unverified; never call it compatible from an SDK build.
