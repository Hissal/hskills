# Regular expression patterns

Topic file of the [performance catalog](PERFORMANCE.md); its severity and hot-path rules apply. Each pattern is Moderate at most unless the catalog says otherwise.

**Versions.** Run on BenchmarkDotNet 0.15.8 on .NET 10.0.16 and 8.0.34, SDK 10.0.405, one AMD Ryzen 5 1600 under Linux: construction and matching cost of `[GeneratedRegex]`, `RegexOptions.Compiled` and the interpreter, `IsMatch`, `Count`, `EnumerateMatches` and the span overloads, as benchmarks; `NonBacktracking`'s accepted and rejected constructs and `[GeneratedRegex]`'s output with it, on .NET 10.

- **Choosing the engine**: a literal pattern gets `[GeneratedRegex]`; a trusted pattern matched against untrusted input gets `RegexOptions.NonBacktracking` only where that engine accepts the pattern, since constructing the `Regex` throws on a construct or option it does not support (with it, `[GeneratedRegex]` emits no matching code, only a cached ordinary `Regex`); a pattern built at run time and used once needs neither. .NET 7+. `RegexOptions.Compiled` on a pattern built at run time pays compilation for little use. Flag the removal of `NonBacktracking`: it guards against exponential backtracking on hostile input. No option makes a pattern from an untrusted source safe.
- **`Regex.Match(...).Success` for a yes/no answer**: `IsMatch`. .NET 7+ for the fastest path. No `Match` object, and no capture work.
- **A `Match`/`NextMatch` loop that counts or walks matches and reads no groups**: `regex.Count(text)` or `EnumerateMatches`, which yields `ValueMatch` structs. .NET 7+. No allocation per match.
- **`Substring` to feed a regex**: the `ReadOnlySpan<char>` overloads (`IsMatch`, `EnumerateMatches`, `Count`) on `text.AsSpan(start, length)`. .NET 7+. No intermediate strings, though on .NET 10 the span path ran 1.4x slower here.

Searching: count `RegexOptions.Compiled` against `GeneratedRegex` (the ratio shows the convention), and `new Regex(` for construction per call. A `new Regex(` stored in a `static readonly` field is cached; the assignment can span lines, so read each hit. When a class compiles a regex in its constructor, multiply by the instances created at startup: 122 registered rules each compiling one regex is 122 compilations at startup.
