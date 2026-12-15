# Memory and string patterns

Topic file of the [performance catalog](PERFORMANCE.md); its severity and hot-path rules apply. Each pattern is Moderate at most unless the catalog says otherwise.

**Versions.** Run on BenchmarkDotNet 0.15.8 on .NET 10.0.16 and 8.0.34, SDK 10.0.405, one AMD Ryzen 5 1600 under Linux: every allocation and speed claim below, as a benchmark per pattern; the figures are that machine's.

- **A constant `byte[]` (or other primitive array) built for reading**: a `ReadOnlySpan<byte>` property or local over the literal, `ReadOnlySpan<byte> data = [0x48, 0x65];`. .NET 5+ (collection expressions need C# 12). The data comes straight from the assembly: no allocation.
- **A small fixed-size temporary array** (a 64-char formatting buffer): `Span<char> buffer = stackalloc char[64];`. .NET Core+. No heap allocation. Keep it small and out of loops (the catalog's Critical `stackalloc` pattern).
- **Interpolating into a string only to copy it into a buffer**: `MemoryExtensions.TryWrite` into the `Span<char>` directly. .NET 6+. No string allocated.
- **`string.Split` on a hot path**: `input.AsSpan().Split(',')`, which yields `Range` values to slice with. .NET 9+. No array and no substrings.
- **`Encoding.UTF8.GetBytes("literal")`**: the `u8` literal, `"Content-Type"u8`. .NET 7+ / C# 11. The bytes are built at compile time.
- **`switch` on a trimmed or sliced string**: switch on the `ReadOnlySpan<char>` instead (`value.AsSpan().Trim()`). C# 11+. Removes the intermediate string.
- **A library method taking `params T[]`**: add a `params ReadOnlySpan<T>` overload. C# 13 / .NET 9+. Callers stop allocating an array per call. On older targets, add 1- and 2-argument overloads for the common arities.
- **Three or more chained string-returning calls** (`.Replace().Replace().Replace()`, nested `Regex.Replace`, `.ToLower()` on the result): one pass into a `StringBuilder` sized to the input, or `string.Create`. .NET Core+. Each link allocates a whole intermediate string.
- **`+=` on a string inside a loop**: a `StringBuilder`, or `string.Join`/`string.Concat`. .NET Core+. Quadratic total allocation becomes linear.
- **`char.ToString()` on a small known set of characters, called repeatedly**: cache the strings (a static lookup). .NET Core+. One allocation per call removed.

Count the whole cost of a method, not one line: `.Replace` calls spread over `if`/`else` branches, a method that calls a helper that allocates three intermediates, and `result += $"{x.ToLower()}"` (interpolation, lowering and concatenation) are each one finding with the total allocation count.

Searching: `\.(ToLower|ToUpper)\(\)`, `\.Replace\(.*\.Replace\(.*\.Replace\(`, `params `, `\.(All|Any)\(char\.`. Boxing through `string.Format`, `+=` on strings and `char.ToString()` need the variable's type, so read each candidate; a text search alone cannot tell.
