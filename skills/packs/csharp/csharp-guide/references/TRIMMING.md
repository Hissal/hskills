# C# trimming and AOT

How to clear trimming (`IL2xxx`) and Native AOT (`IL3050` and up) warnings in SDK-style .NET so that a clean build still means a working trimmed app.

**Versions.** Run on SDK 10.0.116 and 10.0.405 (Linux): the analyzer warnings, annotation flow, `#pragma` and `UnconditionalSuppressMessage` behaviour, a trimmed `linux-x64` publish of a `TrimmerRootAssembly` app, the analysis floors on `net5.0` to `net8.0`, the attribute polyfills on `netstandard2.0` and `net6.0`, and a `PublishAot` publish of an app referencing an `IsAotCompatible` library (clang 23 from conda-forge), run as a native binary.

## The warnings tell the truth

The trimmer keeps only code it can see is reachable, and Native AOT also removes the JIT. An IL warning marks a place where that analysis cannot prove the code still works: reflection over members the trimmer may remove, or code generated at run time. The code may break after trimming, and silencing the warning hides that until a consumer's published app runs.

- **No pragma.** `#pragma warning disable` on an IL warning hides it from the build only; the trimmer still removes what the code needs.
- **No `UnconditionalSuppressMessage`** on an IL warning, and no `[SuppressMessage]`, `<NoWarn>` or `.editorconfig` downgrade either. `UnconditionalSuppressMessage` silences the warning in the trimmer too, for the member it covers, so that code then rests on a claim no analysis checks. When a warning seems to need one, report it to the user instead.

## Annotate so the warning flows up

Fix a warning by stating what the code needs, so the requirement moves to its callers:

- **`[DynamicallyAccessedMembers(...)]`** on the `Type` or `string` that reflection reads, naming the narrowest member kinds the reflection uses (`PublicParameterlessConstructor` for `Activator.CreateInstance`, `PublicMethods` for `GetMethods`, and so on). The trimmer then keeps those members, and every caller must pass a type annotated with at least the same kinds.
- **Keep the flow unbroken.** Storing a `Type` in an `object`, an `object[]` or an untyped collection loses its annotation. Pass it as its own annotated parameter, field or return value instead.
- **`[RequiresUnreferencedCode("why")]`** or **`[RequiresDynamicCode("why")]`** on a method whose need cannot be described by annotations (loading a type by name, `Reflection.Emit`). Its callers now warn, and each either carries the same attribute or stops calling it. The requirement surfaces at the public API, where a consumer can see it.
- **Or remove the reflection**: a generic API that uses `T` directly (`new T()`; a `typeof(T)` handed to reflection still needs `T` annotated), a source generator, `[UnsafeAccessor]`, or source-generated `System.Text.Json` (a `JsonSerializerContext`) for serializer warnings.

## Fix the innermost warning first

Start at the reflection call itself, the deepest warning in the call chain, and work outward. Annotating it moves the warning to its callers; fix those next. A fix made at an outer caller first leaves the inner warning in place and the annotation unsupported. Rebuild after each small batch, because each fix can surface new warnings one level up. A warning inside a dependency you cannot change is reported, not fixed.

## Validate every target

- A library turns the analyzers on with `<IsTrimmable>true</IsTrimmable>` or `<IsAotCompatible>true</IsAotCompatible>`; an app with `PublishTrimmed` or `PublishAot`. Trim analysis needs a `net6.0` or later target, AOT analysis `net7.0` or later; below its floor a property warns `NETSDK1212` or `NETSDK1210` in a single-target project, is silent in a multi-targeted one, and `IsAotCompatible` on `net6.0` also turns trim analysis off. In a multi-targeted library, condition each property on its floor or later, for example `Condition="$([MSBuild]::IsTargetFrameworkCompatible('$(TargetFramework)', 'net7.0'))"` for `IsAotCompatible`, and older targets that lack the attributes need polyfills of them.
- Build every target framework (`dotnet build` with no `-f` builds all of them). The targets with analysis on must show zero IL warnings; every other target must still build clean.
- A library's own build analyzes only the library. Its proof is a publish: a small app that references it and roots it with `<TrimmerRootAssembly Include="MyLibrary" />`, published for a runtime identifier with `PublishTrimmed` or `PublishAot` set in the app's project file (as `-p:` it also reaches a `netstandard2.0` library, which fails with `NETSDK1124`), with zero warnings. The app compiles against one of the library's targets, so when the library's code differs by target (`#if`), publish one such app per trim-capable target. An app's proof is its own trimmed or AOT publish. Run the published output, since an ordinary `dotnet test` run is on the JIT, untrimmed.
