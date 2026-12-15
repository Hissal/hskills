# I/O and serialization patterns

Topic file of the [performance catalog](PERFORMANCE.md); its severity and hot-path rules apply. Each pattern is Moderate at most unless the catalog says otherwise.

**Versions.** Run on BenchmarkDotNet 0.15.8 on .NET 10.0.16 and 8.0.34, SDK 10.0.405, one AMD Ryzen 5 1600 under Linux: every speed and allocation claim below, as a benchmark per pattern, with the downloads against a local server; the figures are that machine's. Not run, each read from its API documentation: `useAsync` moving I/O off the thread pool, since a benchmark of one read cannot show it, and `HttpClient.Timeout` stopping at the headers, which no run here timed out.

- **Downloading a large response with the default `GetAsync`**: `GetAsync(uri, HttpCompletionOption.ResponseHeadersRead)`, then stream the content with `ReadAsStreamAsync` and `CopyToAsync`, under a cancellation token of its own (`ReadAsStreamAsync` takes one from .NET 5; on .NET Core 3.x pass it to `CopyToAsync`): `HttpClient.Timeout` then stops at the headers. .NET Core 3.0+. The body is no longer buffered whole in memory; a 16 MB download ran about 3x faster here.
- **A `FileStream` used with async reads or writes but opened without `useAsync: true`**: open it with `FileOptions.Asynchronous` or `useAsync: true`. .NET Core+. OS-level asynchronous I/O where the platform supports it, instead of blocking a pool thread.
- **`stream.ReadAsync(buffer, 0, buffer.Length)` and the matching `WriteAsync`**: the `Memory<byte>` overloads, `stream.ReadAsync(buffer.AsMemory())`. .NET Core 2.1+. Removes a per-call allocation on some stream types (`FileStream` here, not `MemoryStream`).
- **`value.ToString()` on a number only to write it out**: `value.TryFormat(span, out int written)` into a `stackalloc` or pooled buffer. .NET Core 2.1+. No string per number.
- **A `static` field holding an implementation or a feature flag that never changes after start**: make it `static readonly`. .NET Core 3.0+. Tiered compilation then treats the value as a constant: the virtual call can be devirtualized and inlined, and the branch on a flag removed.

Searching: `new HttpClient(` (socket exhaustion, the catalog's Critical pattern; check for `IHttpClientFactory` first) and `new JsonSerializerOptions` on lines without `static` or `readonly` (options built per call). Whether a `JsonSerializer` call passes a source-generated context is not visible to a text search: read the call.
