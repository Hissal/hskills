# .NET performance catalog

The performance anti-patterns of SDK-style .NET, how severe each is, and what not to flag. This is knowledge for the caller's job: a reviewer stays a reviewer and keeps its own process and output format.

**Versions.** Run on SDK 10.0.116 and 10.0.405: the named APIs here and in the topic files compiled against `netcoreapp3.1` to `net9.0` (each .NET floor from 5 up fails one version lower, except `ReadAsync(Memory<byte>)`, which compiles on 3.1) and the C# floors under each target's default language version; the comparer, `NonBacktracking` and `[GeneratedRegex]` behaviours on .NET 10; and every figure and speed or allocation claim here as a BenchmarkDotNet 0.15.8 benchmark on .NET 10.0.16 and 8.0.34 (`Sum` and `JsonSerializerOptions` also on 6.0.36 and 7.0.20), on one AMD Ryzen 5 1600 under Linux. Not run: floors below 3.1, read from the API documentation, since no older SDK or runtime was installed.

- [Before flagging anything](#before-flagging-anything)
- [Severity and the hot-path rule](#severity-and-the-hot-path-rule)
- [What not to flag](#what-not-to-flag)
- [Patterns to check in every scan](#patterns-to-check-in-every-scan)
- [Sealing](#sealing)
- [Topic files, by signal](#topic-files-by-signal)

## Before flagging anything

- **Read the targets.** Take `<TargetFramework>`/`<TargetFrameworks>` and `<LangVersion>` from each project and `Directory.Build.props`. Each pattern below names the lowest .NET or C# version its fix needs. In a multi-targeted library, a fix the lowest target lacks is flagged only with its `#if` or per-target cost, or not at all.
- **Find the hot paths.** Use what the caller or the user says is hot. Otherwise look for evidence: a profile, a benchmark, a request or per-item path, a tight loop, a parser. Code that runs once (startup, configuration, a CLI's argument handling) is cold.
- **Count exactly.** Search the whole change or codebase in scope for each pattern and report the real count of instances, never an estimate. For a pattern found by an absence (an unsealed class, a missing `StringComparison`), count both sides and give the ratio: 0 of 185 is a convention to adopt, 12 of 15 is a consistency fix.
- **Check siblings.** When one file already uses the fast form, files beside it (same folder, interface or base class) that use the slow form are a consistency finding, with the fast file as evidence.
- **Numbers are one machine's.** The impact figures below and in the topic files were measured on the machine the Versions note names, so they show a direction and rough size, not this code's gain. A finding states the mechanism; how much it wins in this code takes a benchmark on its target runtime ([Benchmarking](BENCHMARKING.md)). On .NET 10 the JIT already stack-allocates a small array or delegate that never leaves the method (`new[] { a, b }`, a `params` array, a lambda passed to `Any`), so a fix that only removes such an allocation wins little there.

## Severity and the hot-path rule

| Severity | Means |
|---|---|
| Critical | A deadlock, crash, hang or security exposure, or a regression above 10x. |
| Moderate | A 2x to 10x gain, or standard practice on a hot path. |
| Info | The pattern applies, but the code may not be hot. |

The hot-path rule:

1. In code known to be hot, raise every finding to its pattern's highest severity.
2. When nobody knows whether the code is hot, report Critical findings regardless, and Moderate ones with the note *impactful if this code is on a hot path*.
3. In code that is clearly not performance-sensitive, report Critical findings only. A micro-optimization there is noise.

Scale raises severity too: 11 to 50 instances of one pattern raise Info to Moderate, and over 50 is a codebase-wide finding at Moderate with raised priority. Rule 3 still holds: scale raises nothing in code that is clearly not performance-sensitive. Merge instances that share one fix into one finding.

## What not to flag

| Tempting finding | Flag only when |
|---|---|
| Every `Dictionary` should be a `FrozenDictionary` | it is never mutated after construction, and is read often |
| `Span<T>` in an `async` method | never: a span cannot cross an `await`; `Memory<T>` is the async form |
| LINQ anywhere | it sits on a known hot path or in a tight loop. Some aggregates are vectorized over arrays and lists (`Sum` since .NET 8), so a blanket LINQ ban is wrong |
| `ConfigureAwait(false)` missing in application code | it is library code; even there it is a context concern more than a performance one |
| `Task` that should be `ValueTask` | the method is hot and usually completes synchronously |
| `new HttpClient()` in a DI-registered service | `IHttpClientFactory` or a shared client is not already in use |
| `Regex` that should be `[GeneratedRegex]` | the pattern is a compile-time literal |
| `CollectionsMarshal.AsSpan` and other `CollectionsMarshal` tricks | the path is extremely hot and a benchmark shows the gain; they are fragile |
| `unsafe` code for speed | essentially never; `Span<T>`, safe `stackalloc` and `ArrayPool<T>` cover nearly every case |
| An algorithm's complexity | never from this catalog: it covers API usage, not algorithm design |

## Patterns to check in every scan

Check all of these in every scan, whatever the code's signals. Being on this list does not make a finding Critical: severity comes from the table above, so only the patterns that deadlock, crash, hang or exhaust a resource (the three async ones, `stackalloc` in a loop, nested quantifiers, `HttpClient` per request) stay Critical in cold code; the rest are Moderate at most unless a benchmark shows a regression above 10x. Each line: the anti-pattern, the fix, the lowest version the fix needs, and why it matters.

**Async**

- **Blocking on async** (`.Result`, `.Wait()`, `.GetAwaiter().GetResult()` on a task): make the caller async and `await`. .NET Core+. Deadlocks under a synchronization context; thread-pool starvation everywhere else. `.Result` also matches any property named `Result`, so confirm the receiver is a task.
- **Awaiting one `ValueTask` twice**, or reading it after awaiting: await it once, or call `.AsTask()` to keep it. .NET Core 2.1+. Undefined behaviour: corrupted results or exceptions.
- **`async void`** outside an event handler: return `Task`. An exception crashes the process.

**Memory**

- **`Substring` to slice or parse**: `AsSpan(start, length)`, and the span overloads of `int.Parse` and friends. .NET Core 2.1+. One string allocation per call removed.
- **A fresh `byte[]`/`char[]` per call for a temporary buffer**: `ArrayPool<T>.Shared.Rent`, returned in a `finally`; the rented array may be longer than asked and is not zeroed, so use only the length you need, and write or clear that range before reading it where the code relied on a fresh array's zeroes. .NET Core+. Cuts GC pressure in buffer-heavy code.
- **`stackalloc` inside a loop**: allocate once before the loop. C# 7.2+. Each pass grows the stack until a `StackOverflowException`, which nothing can catch.
- **Boxing through `string.Format` with value-type arguments**: string interpolation, which formats without boxing from C# 10 / .NET 6. 15% to 27% faster here, with half the allocation. A format string loaded from resources cannot become interpolation; count only literal ones.

**Strings**

- **`IndexOf(string)`, `StartsWith(string)`, `EndsWith(string)` without a `StringComparison`** (culture-sensitive by default; the `char` overloads are already ordinal), for text that is not shown to people (keys, headers, identifiers): pass `StringComparison.Ordinal` or `OrdinalIgnoreCase`. .NET Core+. 3x to 25x faster here, and immune to culture bugs. `string.Contains(string)` is already ordinal.
- **`ToLower()`/`ToUpper()` to compare**: an `OrdinalIgnoreCase` comparison. Allocates and depends on culture.

**Regular expressions**

- **A static pattern built with `new Regex(..., RegexOptions.Compiled)` or per call**: `[GeneratedRegex]` on a `static partial` method. .NET 7+. Near-zero startup and faster matching. Never remove `RegexOptions.NonBacktracking` where it is present.
- **Nested quantifiers** such as `(\w+)+`: rewrite the pattern, or use `RegexOptions.NonBacktracking`. Catastrophic backtracking hangs the process on crafted input, a denial-of-service exposure.

**Collections and LINQ**

- **`ContainsKey` then the indexer on the same key**: `TryGetValue`. One lookup instead of two.
- **LINQ on a hot path** (`Any`, `Where`, `Select` and the like): a `foreach` loop. Removes the iterator and delegate allocations (`Where` then `Select` then `Sum` over a list: 152 B and 3x the time here); only on hot paths, see [What not to flag](#what-not-to-flag).
- **Enumerating a deferred `IEnumerable<T>` (a LINQ query or `yield` iterator) more than once**: materialize it once (`ToArray()`) and reuse the array. Stops the query from running twice, with possibly different results. A list or array behind the interface is already materialized; copying it only adds work.

**JSON**

- **`JsonSerializer` without a source-generated context**: a `[JsonSerializable(typeof(T))]` partial `JsonSerializerContext`, passed to each call. .NET 6+. About 30% faster here with a third of the allocation, and works under trimming and Native AOT. A call's context argument is not visible to a text search; read the call.
- **`new JsonSerializerOptions()` per call**: one `static readonly` instance. .NET 5+. A new instance can rebuild its serialization metadata on each call; 2x to 3.5x slower here on .NET 6 to 10, with 3x the allocation.

**Networking**

- **`new HttpClient()` per request or `using` block**: one long-lived client (with `SocketsHttpHandler.PooledConnectionLifetime` so DNS changes are seen) or `IHttpClientFactory`. .NET Core 2.1+. Prevents socket exhaustion; 1.6x to 4x faster here at 32 concurrent requests, with a fourteenth of the allocation.

**Searching**

- **`IndexOfAny` with a char array built per call, or a set of strings searched repeatedly**: a `static readonly SearchValues<T>`. .NET 8+ (multi-string from .NET 9). About 2x to 3.5x faster here, for four chars or four strings.

## Sealing

Check this in every scan, alongside the every-scan patterns. A class that nothing derives from can be `sealed`, which lets the JIT devirtualize and inline its calls and speeds type checks. .NET Core 3.0+.

Count the non-abstract, non-static classes that are not sealed, and the sealed ones, and report the ratio. Before flagging a class, confirm nothing derives from it: a search for `: ClassName` also hits interface lists and generic constraints, so read each hit. Severity follows the count: 1 to 10 unsealed leaf classes is Info, 11 to 50 Moderate, over 50 Moderate with raised priority. Sealing a public class of a shipped library is a breaking change: follow the [compatibility rules](COMPATIBILITY.md).

## Topic files, by signal

Search the code in scope for each signal below. Load a topic file only when its signal appears; a file whose signal is absent stays unread.

| Signal in the code | Topic file |
|---|---|
| `async`, `await`, `Task`, `ValueTask`, `Channel`, `BlockingCollection`, shared counters written by several threads | [Async and concurrency](PERFORMANCE-ASYNC.md) |
| `Span<`, `Memory<`, `stackalloc`, `ArrayPool`, `Substring`, `.Split(`, `.Replace(`, `ToLower()`/`ToUpper()`, `+=` on a string in a loop, `params`, `Encoding.UTF8.GetBytes` of a literal, `new byte[] {` | [Memory and strings](PERFORMANCE-MEMORY.md) |
| `Regex`, `[GeneratedRegex]`, `RegexOptions` | [Regular expressions](PERFORMANCE-REGEX.md) |
| `Dictionary<`, `List<`, `HashSet<`, `.ToList()`, `.Where(`, `.Select(`, other LINQ operators, `static readonly Dictionary<` | [Collections and LINQ](PERFORMANCE-COLLECTIONS.md) |
| `JsonSerializer`, `HttpClient`, `Stream`, `FileStream`, number `ToString()` in output code, mutable `static` fields | [I/O and serialization](PERFORMANCE-IO.md) |
