# Unity consumers

Checks for an SDK-style library that Unity projects consume. Use this file only when the fact file's **Targets Unity** is yes. Unity facts below come from the Unity 2022.3 and 6000.3 manuals, read 2026-12-14, not run. For another Unity version, read the same manual page for that version; do not extrapolate.

- [How Unity takes the library](#how-unity-takes-the-library)
- [Target framework](#target-framework)
- [C# and Roslyn versions](#c-and-roslyn-versions)
- [IL2CPP and code stripping](#il2cpp-and-code-stripping)
- [Conditional compilation](#conditional-compilation)
- [Proving it in Unity](#proving-it-in-unity)

## How Unity takes the library

Unity either loads a prebuilt DLL (a managed plug-in) or compiles the library's source itself (a package with assembly definitions). Find out which the library ships, or both: the C# limits and the conditional-compilation rules below differ between the two.

## Target framework

Unity's API compatibility levels are **.NET Standard 2.1** (the default) and **.NET Framework** (4.8 plus the .NET Standard 2.1 APIs). From the 6000.3 manual:

| Plug-in built for | .NET Standard 2.1 level | .NET Framework level |
|---|---|---|
| .NET Standard (any version) | Supported | Supported |
| .NET Framework (any version) | Limited support | Supported |
| .NET Core, including `net5.0` and later | Not supported | Not supported |

- The build a Unity consumer gets is the library's `netstandard2.0` or `netstandard2.1` build. An API that exists only under a newer target (`#if NET8_0_OR_GREATER`) does not exist in Unity; judge the surface Unity users see from the `netstandard` build ([netstandard consumers](COMPATIBILITY.md#netstandard-consumers)).
- Every runtime dependency reaches Unity too. Check the form each ships in (a DLL's target framework, or source) against the table and the consumer's configured API compatibility level.

## C# and Roslyn versions

Unity compiles C# with Roslyn at **C# 9.0**, with these features unsupported (using one is a compile error): suppressing the `localsinit` flag, covariant return types, module initializers, extensible calling conventions for unmanaged function pointers, and init-only setters. Records need `System.Runtime.CompilerServices.IsExternalInit`, which Unity's class libraries lack; the manual's workaround is to declare that type in the project. Unity's serialization does not support records, so a serialized type is never a record.

- These limits bind every piece of source Unity compiles: a source package, and the code a source generator emits into the consumer's project. Check that code's `LangVersion`-dependent features against the list above, not against the SDK project's `LangVersion`.
- A prebuilt DLL is compiled by the SDK, not by Unity. Prove it in Unity (below) rather than assume a feature the SDK accepted also runs there.
- The Roslyn version a generator must be built against: [Unity's Roslyn version](SOURCE-GENERATORS.md#unitys-roslyn-version).

## IL2CPP and code stripping

IL2CPP compiles ahead of time:

- `System.Reflection.Emit` and the `dynamic` keyword do not work.
- A generic instantiation IL2CPP cannot see at build time (`MakeGenericType` or `MakeGenericMethod` over a runtime type, some generic virtual calls, deeply nested generic value types) runs on slower shared code. A never-called method that names each needed instantiation makes IL2CPP generate it, provided the method survives stripping (mark it `[Preserve]`) and the **IL2CPP Code Generation** Player setting does not choose shared code only (**Optimize for code size and build time** in 6000.3).
- A managed method passed to native code as a callback must be static and carry `[MonoPInvokeCallback]`.

Unity's managed code stripping removes code that its static analysis cannot reach at build time, from package and plug-in assemblies too. **Disabled** is available only on Mono; IL2CPP's default is **Minimal**, and **Medium** and **High** search every assembly. So code reached only through reflection (a type looked up by name, a serializer, a dependency-injection scan) can vanish from a consumer's IL2CPP build.

- Mark that code with `[Preserve]`. The manual allows the attribute to be defined in any assembly and namespace, so a library with no Unity reference can declare its own `PreserveAttribute`. The dependency attributes (`[RequireImplementors]`, `[RequireDerived]`, `[RequiredMember]` and others) preserve code only when a preserved root uses it.
- A `link.xml` must sit under the consumer's `Assets` folder, and a package cannot include one. A library that relies on one documents the `link.xml` its consumers add.

## Conditional compilation

Which `#if` branches compile depends on who compiles the code:

- **A prebuilt DLL:** the SDK fixed its branches when it built the DLL. The SDK defines target-framework symbols (`NETSTANDARD2_1`, `NETSTANDARD2_0_OR_GREATER`, `NET8_0_OR_GREATER` and the like) and no `UNITY_*` symbol, so a `#if UNITY_...` branch in a DLL built by `dotnet build` is compiled out unless the project defines that symbol itself.
- **Source Unity compiles:** Unity defines its own set: `UNITY_EDITOR`, `ENABLE_IL2CPP` or `ENABLE_MONO`, version symbols such as `UNITY_6000_0_OR_NEWER`, and for the API level `NETSTANDARD`, `NETSTANDARD2_1`, `NET_STANDARD`, `NET_STANDARD_2_1` or `NET_4_6`. The 6000.3 symbol reference lists none of the SDK's `_OR_GREATER` symbols, nor `NETSTANDARD2_0` or `NETFRAMEWORK`. Unity does not define those by default, so a branch guarded by one is dead and its negation (`#if !NETSTANDARD2_0_OR_GREATER`) is live unless the project defines the symbol itself (`csc.rsp`, Player Settings, a build profile): a polyfill guard can flip. Check the symbols of the build in question.

For each `#if` in code that reaches Unity, work out the branch under Unity's symbols, not the SDK's. A green `dotnet test` covers only the branches the SDK targets compiled.

## Proving it in Unity

`dotnet build` and `dotnet test` prove nothing about Unity. To verify a change Unity consumers see, import the `netstandard` DLL or the source package into a Unity project at the oldest Unity version the library supports, and at each version whose `UNITY_` version-symbol branch the change touches, build a Player with IL2CPP at the stripping level its consumers use, and run the paths reached by reflection or runtime generics. With no Unity project or Editor available, report the Unity consumer as unverified; never call it compatible from an SDK build.
