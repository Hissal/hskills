# I/O and serialization patterns

Topic file of the [performance catalog](PERFORMANCE.md); its severity and hot-path rules apply. Each pattern is Moderate at most unless the catalog says otherwise.

- **Downloading a large response with the default `GetAsync`**: `GetAsync(uri, HttpCompletionOption.ResponseHeadersRead)`, then stream the content with `ReadAsStreamAsync` and `CopyToAsync`, under a cancellation token of its own (`ReadAsStreamAsync` takes one from .NET 5; on .NET Core 3.x pass it to `CopyToAsync`): `HttpClient.Timeout` then stops at the headers. .NET Core 3.0+. The body is no longer buffered whole in memory; large downloads run about 2x faster.
- **A `FileStream` used with async reads or writes but opened without `useAsync: true`**: open it with `FileOptions.Asynchronous` or `useAsync: true`. .NET Core+. OS-level asynchronous I/O where the platform supports it, instead of blocking a pool thread.
- **`stream.ReadAsync(buffer, 0, buffer.Length)` and the matching `WriteAsync`**: the `Memory<byte>` overloads, `stream.ReadAsync(buffer.AsMemory())`. .NET 5+. Removes a per-call allocation on many stream types.
- **`value.ToString()` on a number only to write it out**: `value.TryFormat(span, out int written)` into a `stackalloc` or pooled buffer. .NET Core 2.1+. No string per number.
- **A `static` field holding an implementation or a feature flag that never changes after start**: make it `static readonly`. .NET Core 3.0+. Tiered compilation then treats the value as a constant: the virtual call can be devirtualized and inlined, and the branch on a flag removed.
- **An explicit `static` constructor that only assigns fields**: field initializers. .NET Core 3.0+. Without a static constructor the type can be marked `beforefieldinit`, which drops the initialization checks on static access.

Searching: `new HttpClient(` (socket exhaustion, the catalog's Critical pattern; check for `IHttpClientFactory` first) and `new JsonSerializerOptions` on lines without `static` or `readonly` (options built per call). Whether a `JsonSerializer` call passes a source-generated context is not visible to a text search: read the call.
