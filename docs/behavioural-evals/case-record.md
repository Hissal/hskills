# The case record

A case in a case library is one folder, `<library>/<case>/`, that the tools in
[`scripts/eval/`](../../scripts/eval/) read: each takes the library's path as `--cases`, and `--help`
says the rest. A library may be private and live in any repository. Nothing in this
repository names its cases or needs one.

A case that replays a repository is a recipe: commits, patches and the prompt, with
no copy of the project's code. Only an adapted or cut-down case holds a project.

| File | Holds |
| --- | --- |
| `case.json` | Where the project and the real fix come from, and what a run needs (below) |
| `prompt.md` | What the agent is told, the same in every arm. A run gets it and the stand-ins as they were when the case was built: build again after a change |
| `bar.md` | The observations one run is graded by |
| `grade.json` | How `grade-tests.js` runs the case's tests (below) |
| `wrong/`, `refactor/`, `retune/` | Patches on the real fix, one change each: a planted wrong version, a refactor that keeps behaviour, a changed tuning value |
| `stub.patch` | A patch on the real fix that keeps a new feature's signatures and takes out its logic. It stands in for the old code where new tests would not compile |
| `bad-tests/` | Patches that add a deliberately bad test suite to the old tests |
| `clean-ups/` | Only for a case that asks for a clean-up of a finished suite: patches on the project that clean it up, one careful and one careless. The patches above are then on the project too |
| `hollow/` | Only for such a case: patches that take the behaviour out, so a test that stays green checks nothing |
| `project/`, `reference/`, `reference.patch` | Only for an adapted or cut-down case: the project, and the real fix as whole files or as a patch |
| `stand-ins/`, `upstream/` | Commands put first on `PATH`, and the files of the repository that `remote` serves |

## `case.json`

| Field | Meaning |
| --- | --- |
| `use` | `open`, or `held back`: whoever edits the text under test does not read this folder |
| `kind`, `origin`, `language` | For people: the sort of change, whether it is replayed or adapted, and the language |
| `source.repository`, `private`, `pullRequest`, `issue` | For people: where the case comes from |
| `source.parent` | The commit a run starts from |
| `source.only` | Keep only these paths of that commit |
| `source.fix`, `source.fixFiles` | The commit of the real fix, and the files taken from it, tests included |
| `source.patch` | The real fix as a patch in this folder, in place of `fix` and `fixFiles` |
| `source.base`, `source.head`, `source.title` | In place of `parent` and the fix, for a case that gives the agent a finished change, such as one to review: the commits before and after it, and the message its one commit gets. The fixture has the base on `main` and the change on the branch `change`, with no later commit |
| `source.leaveOut` | Only with `base`: paths kept out of both commits |
| `source.leaks` | Patterns, any case, for words of the later fix. The build fails and leaves nothing when one is in what the case gives a run: its files and their names, commits with the lines they delete and their messages, the prompt, shipped skills, stand-ins and upstream. The skills of an arm and a `home` are named only when a run starts, so check those yourself |
| `source.project` | A folder here to start from, in place of `parent`. The fix is then `source.patch` or `reference/` |
| `install` | Skill folders the project ships. They leave the fixture and are installed in every arm |
| `home` | The name of a folder a run needs in its home, such as a package cache. Its path is given as `--home <name>=<dir>` |
| `standIns` | The stand-ins folder |
| `remote` | A git URL that `upstream/` answers |
| `network` | A host the run may reach besides its model's, a list of them, or `open` for the whole web. Without it a run reaches its model alone |
| `pushes` | `true` gives the project an `origin` it can push to, for a task that ends in a pull request. A `gh` in the stand-ins folder answers `pr create`, and saves each pull request in `~/.local/state/gh/pull-requests/<number>.json` with its text as `body`, where `blind.js --files` finds it |

## `grade.json`

| Field | Meaning |
| --- | --- |
| `runner` | `nunit`, `pytest`, `scripts` (Python `unittest` under `tests/`, and `node:test`), or `./<file>.mjs` here for a project with a runner of its own |
| `testFiles` | A pattern for the paths that are tests. Everything else is the code |
| `project`, `cwd` | The test project's folder for `nunit`; the folder `pytest` starts in |
| `notCounted` | Tests of the real fix that a run may fail, each with its reason |
| `hollow` | A pattern for the tests that `hollow/` must turn red |
| `skip`, `keep` | Folder names to leave out of the grade, and ones to keep that it leaves out by default, such as `bin` |

A runner of the case's own exports a function that takes `{tree, config, work, exec}` and
returns `{tests}`, a map from test name to `{status, message}` with status `pass`, `fail` (its own
assertion), `error` (anything else) or `skip`; or `{broken, output}` with the files that do not
compile. Its `testLine` pattern, when set, matches the line that opens a test and captures the name.
