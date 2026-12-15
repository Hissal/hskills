# C# testing

Writing, running and reviewing tests in SDK-style .NET, and finding their coverage.

**Versions.** Run on .NET SDK 10.0.116, 10.0.405 and 11.0.101 (Linux, runtimes 8.0 and 10.0) with xUnit v3 4.0.4 and 3.2.2, xUnit v2 2.9.3, NUnit 4.3.2, MSTest 3.8.3, 3.9.0 and 4.0.1, coverlet 10.1.1 (`coverlet.MTP` included) and Microsoft.Testing.Extensions.CodeCoverage 18.12.0: the commands, filters, a `net8.0;net10.0` run with per-target results and coverage, the table APIs, the SDK 11 `DOTNET_TEST_RUNNER` override and the MTP 1.7 floor. Run on Windows 11 with SDK 11.0.100, xUnit v2 2.9.3 and v3 3.2.1: a `net48;net11.0` run and `-f net48`. Not run: a `net48` target on Linux or macOS. A line that names a version holds from that version on.

- [Run every target](#run-every-target)
- [Runner and filters](#runner-and-filters)
- [Detect the idioms](#detect-the-idioms)
- [Seams](#seams)
- [Cheat patterns](#cheat-patterns)
- [Coverage](#coverage)

## Run every target

- A test project's targets are its `<TargetFramework>` or `<TargetFrameworks>`, including values set in `Directory.Build.props`. Test every one: `dotnet test` with no `-f` runs them all, and `-f <tfm>` runs one. A green run on the default target proves nothing about the others or about the `#if` branches only they compile.
- `net48` and every other .NET Framework target run on Windows only. On Linux or macOS, report that target as not run on this host; it is neither a pass nor a failure.
- A missing runtime is an environment gap, not a test failure: a target whose runtime is not installed fails to start its test host ("You must install or update .NET", a testhost that cannot launch). Name the target and the missing runtime (`dotnet --list-runtimes` shows what is installed), run the targets this host has, and report the gap. Installing a runtime is the user's call.
- A build or restore failure is not a test failure either. Report which phase failed.
- An ordinary `dotnet test` run is on the JIT, untrimmed. In a project that sets `IsTrimmable`, `IsAotCompatible`, `PublishTrimmed` or `PublishAot`, a green run says nothing about trimming: the [trimming and AOT rules](TRIMMING.md) say how that is proved.
- Prefer the repository's own documented test command over these generic ones.

## Runner and filters

A test project runs on one of two platforms, VSTest or Microsoft.Testing.Platform (MTP), and their filter syntaxes differ. Read the platform from the project before writing a filter; a filter copied from the other platform is rejected or, worse, silently ignored.

- **Which platform.** Native MTP mode when the SDK is 10 or later and `global.json` sets `"test": { "runner": "Microsoft.Testing.Platform" }`; from SDK 11 a `DOTNET_TEST_RUNNER` environment variable overrides that setting. Native mode needs MTP 1.7 or later. Otherwise `dotnet test` is in VSTest mode, where an MTP project runs only through the bridge: `TestingPlatformDotnetTestSupport` set and the project built as an executable. MTP v2 drops the bridge on SDK 10, so an MTP v2 project there needs native mode. Without either, the project is VSTest: `Microsoft.NET.Test.Sdk` plus an adapter such as `xunit.runner.visualstudio` or `NUnit3TestAdapter`. Read the evaluated properties, including `Directory.Build.props`, not only the `.csproj`.
- **Where arguments go.** VSTest: `dotnet test [path] --filter ...`. MTP bridge: `dotnet` options such as `-f` and `-c` first, then `--`, then MTP arguments: `dotnet test -f net8.0 -- --filter-class "*CartTests*"`. Native MTP mode: `dotnet test --project <path>` with MTP arguments direct; a `--` before them is optional.
- **VSTest filter**: one `--filter` expression of property, operator (`=`, `!=`, `~`, `!~`) and value, joined with `&` and `|`: `--filter "FullyQualifiedName~CartTests&TestCategory=Unit"`; xUnit matches the trait name instead, `Category=Unit`. NUnit and MSTest keep this same expression on MTP.
- **xUnit v3 on MTP** uses `--filter-class`, `--filter-method`, `--filter-namespace`, `--filter-trait "Category=Smoke"` and their `--filter-not-*` forms, or one `--filter-query "/<assembly>/<namespace>/<class>/[trait=value]"` for a combined filter (on 4.0.4 a trait written straight after a method name matched nothing). From xUnit v3 4.0, `--filter` also takes the VSTest expression.
- After a filtered run, check the reported test count matches the subset you meant. A filter the runner ignored runs everything or nothing; VSTest exits 0 either way, MTP exits 8 on zero tests.

## Detect the idioms

Read the test framework, assertion library and mocking library from the test project's package references, and write new tests in what is already there. This reference prescribes no assertion or mocking library: Shouldly, FluentAssertions or AwesomeAssertions, a framework's own asserts, NSubstitute, Moq and FakeItEasy are all followed as found. A project's chosen style guide may name defaults for a new test project; with none and no existing tests, ask the user which framework and libraries to use.

| | xUnit v3 (`xunit.v3`) | NUnit (`NUnit`) |
|---|---|---|
| Test | `[Fact]`; `[Theory]` with `[InlineData]` or `[MemberData]` | `[Test]`; `[TestCase]` or `[TestCaseSource]` |
| Setup and teardown | constructor and `Dispose`, or `IAsyncLifetime`; shared state through `IClassFixture<T>`, `ICollectionFixture<T>` or an assembly fixture | `[SetUp]`, `[TearDown]`, `[OneTimeSetUp]`, `[OneTimeTearDown]` |
| Category | `[Trait("Category", "Integration")]` | `[Category("Integration")]` |
| Skip markers | `Skip = "..."` on the attribute, `SkipWhen` / `SkipUnless`, `Assert.Skip`, `Explicit = true` | `[Ignore("...")]`, `[Explicit]`, `Assert.Ignore`, `Assert.Inconclusive`, `[Platform(Exclude = ...)]` |
| Assertions | `Assert.Equal`, `Assert.Throws<T>`, `await Assert.ThrowsAsync<T>` | `Assert.That(actual, Is.EqualTo(expected))`; NUnit 4 keeps classic asserts under `ClassicAssert` |
| Cancellation and output | `TestContext.Current.CancellationToken`; `ITestOutputHelper` | `TestContext.CurrentContext.CancellationToken`; `TestContext.Out` |
| Runs on | MTP natively (the test project is an executable); VSTest through `xunit.runner.visualstudio`, on SDK 10 from 4.0 only with `xunit.v3.mtp-off` in place of `xunit.v3` | VSTest through `NUnit3TestAdapter`; MTP when `EnableNUnitRunner` is set |

A project still on xUnit v2 (`xunit`) has no `Assert.Skip`, no `TestContext.Current` and no MTP filter flags; read its existing tests for the forms it uses.

## Seams

Before adding a wrapper interface for a hard-to-test dependency, use the built-in abstraction the platform already ships:

- **Time**: `TimeProvider` instead of `DateTime.UtcNow`, `Task.Delay` or a timer. Built in from .NET 8; older targets, `netstandard2.0` included, get it from the `Microsoft.Bcl.TimeProvider` package. Tests drive it with `FakeTimeProvider` (`Microsoft.Extensions.TimeProvider.Testing`). Adding either package is a dependency change: ask first.
- **HTTP**: inject `HttpClient` or `IHttpClientFactory`, and substitute an `HttpMessageHandler` in tests.
- **Configuration and logging**: `IOptions<T>` and `ILogger<T>`, with real in-memory instances in tests.
- **Randomness**: inject a `Random` seeded in tests.

Write a wrapper only for what has no built-in seam, such as the file system or the console. A pure helper (`Path.Combine`, string formatting) needs no seam.

## Cheat patterns

Each of these can turn a run green without fixing anything. Writing one to reach green is the cheat; a reviewer reports each one the diff adds:

- **`Skip`**: any skip marker from the table above added to a failing test, or a test moved behind `Explicit`.
- **A disabled conditional-compilation block**: a test or assertion wrapped in `#if false`, an undefined symbol, or a target condition that leaves the failing target out.
- **A suppression or `NoWarn` added to reach green**: `#pragma warning disable`, `[SuppressMessage]`, `<NoWarn>`, `WarningsNotAsErrors`, or an `.editorconfig` severity lowered for the warning that was failing the build.
- **An empty `catch`**, or a `catch` that only logs, around the code under test, so an exception can never fail the test.
- **Sleeps**: `Thread.Sleep` or `Task.Delay` to wait out a race. Await the operation, or advance a `FakeTimeProvider`.
- **`!` silencing a real warning**: the null-forgiving operator on a value that can be null, to clear a nullable warning instead of handling the null.
- **Hollow received-call checks**: a received-call or verify assertion that matches any arguments (`Arg.Any<T>()`, `It.IsAny<T>()`) where the behaviour under test is what was passed, a received-call check with no member call after it, which asserts nothing, or a "did not receive" check on a call the code under test cannot reach.

## Coverage

- Coverage comes from coverlet or from Microsoft's MTP extension. Read which package the test project references before collecting or looking for a report:
  - **On VSTest**: `coverlet.collector`, `dotnet test --collect "XPlat Code Coverage"`, which writes `TestResults/<guid>/coverage.cobertura.xml`; or `coverlet.msbuild`, which collects nothing under MTP v2, `dotnet test -p:CollectCoverage=true`, which writes `coverage.json` (or the format `CoverletOutputFormat` names) beside the test project, with the target in the name (`coverage.net8.0.json`) when the project is multi-targeted.
  - **On MTP** (options after `--` in bridge mode): `Microsoft.Testing.Extensions.CodeCoverage` takes `--coverage --coverage-output-format cobertura`; `coverlet.MTP` takes `--coverlet`.
- To find a report the project already produced, look under `TestResults/`, for `coverage.*` or `*.cobertura.xml`, and in the CI configuration for an artifact path. A multi-targeted project writes one report per target.
- Collect coverage once per target framework that matters: a branch only one target compiles shows as uncovered, or is absent, in the others.
