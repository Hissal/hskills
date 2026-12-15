# Async and concurrency patterns

Topic file of the [performance catalog](PERFORMANCE.md); its severity and hot-path rules apply. Each pattern is Moderate at most unless the catalog says otherwise.

- **`Task.Run` wrapping synchronous work in a library's public `...Async` method**: expose the synchronous method and let the caller decide where to run it. .NET Core+. Removes a thread-pool hop per call and stops callers believing the work is I/O.
- **A synchronous public method that blocks on its async twin** (`GetData() => GetDataAsync().Result`): expose only the async method. .NET Core+. This hides sync-over-async from callers: deadlocks and thread-pool starvation, the catalog's Critical pattern.
- **`async Task<T>` on a hot method that usually finishes without awaiting** (a buffered read): return `ValueTask<T>`, wrapping the synchronous result directly. .NET Core 2.1+. Removes the `Task<T>` allocation on the synchronous path, unless the result is one the runtime already caches a task for (a `bool`, a small `int`). Only for this shape: see the catalog's what-not-to-flag table.
- **Producer and consumer through `BlockingCollection<T>` or a hand-rolled locked queue**: `System.Threading.Channels` (`Channel.CreateBounded`/`CreateUnbounded`, `ReadAllAsync`). .NET Core 3.0+. Async end to end, with far fewer GC collections.
- **Mutable fields written by different threads sitting side by side** (two counters in one object or array): give each its own cache line (padding to 64 or 128 bytes, or per-thread state merged at the end). False sharing makes cores invalidate each other's cache; multi-threaded throughput can rise by 10x. Flag only with evidence that different threads write them.

Searching: `async void` outside event handlers (`grep -E 'async void'`, then drop event handlers) feeds the catalog's Critical pattern. `.Result` and `.Wait()` match any member of that name, so confirm each receiver is a task before counting it.
