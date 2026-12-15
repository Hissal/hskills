# Regular expression patterns

Topic file of the [performance catalog](PERFORMANCE.md); its severity and hot-path rules apply. Each pattern is Moderate at most unless the catalog says otherwise.

- **Choosing the engine**: a literal pattern gets `[GeneratedRegex]`; a trusted pattern matched against untrusted input gets `RegexOptions.NonBacktracking` only where that engine accepts the pattern, since constructing the `Regex` throws on a construct or option it does not support (with it, `[GeneratedRegex]` emits no matching code, only a cached ordinary `Regex`); a pattern built at run time and used once needs neither. .NET 7+. `RegexOptions.Compiled` on a pattern built at run time pays compilation for little use. Flag the removal of `NonBacktracking`: it guards against exponential backtracking on hostile input. No option makes a pattern from an untrusted source safe.
- **`Regex.Match(...).Success` for a yes/no answer**: `IsMatch`. .NET 7+ for the fastest path. No `Match` object, and no capture work.
- **A `Match`/`NextMatch` loop to count or walk matches**: `regex.Count(text)` or `EnumerateMatches`, which yields `ValueMatch` structs. .NET 7+. No allocation per match.
- **`Substring` to feed a regex**: the `ReadOnlySpan<char>` overloads (`IsMatch`, `EnumerateMatches`, `Count`) on `text.AsSpan(start, length)`. .NET 7+. No intermediate strings.

Searching: count `RegexOptions.Compiled` against `GeneratedRegex` (the ratio shows the convention), and `new Regex(` for construction per call. A `new Regex(` stored in a `static readonly` field is cached; the assignment can span lines, so read each hit. When a class compiles a regex in its constructor, multiply by the instances created at startup: 122 registered rules each compiling one regex is 122 compilations at startup.
