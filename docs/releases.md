# Names and releases

How to name things here, what a merge does, how to ship a release, and what to do when one goes wrong.

The collection has one version, packs included ([owner's decision](https://github.com/Hissal/hskills/issues/78#issuecomment-6510537918)). [release-please](https://github.com/googleapis/release-please) works it out from the merged pull requests.

## Names

- **Commit, pull request and issue titles**: Conventional Commits, `type(scope): description`, with a lowercase imperative and no period at the end. A change to one skill takes that skill as its scope.
- **Branches**: `type/kebab-description`.

A pull request lands as one squash commit with its title and an empty body. So its title is its line in the release notes, unless the body holds a release notes block.

## Release notes

Someone who uses the skills reads the notes to learn what changed in each one. A pull request that changes what several skills do therefore carries this block in its body, one line per skill, each saying what someone using that skill will notice:

```text
BEGIN_COMMIT_OVERRIDE
fix(triage): ask the owner about what a reporter requested (#123)

fix(handoff): let the next session change an agent's own choices (#123)
END_COMMIT_OVERRIDE
```

- **End every line with the pull request's number**, `(#<number>)`. It makes the link in the notes, and only a title gets it by itself. So complete the block once the pull request is open and has its number.
- **One line stands for all of them** when it is one change that touches many skills slightly, such as a rename or a sweep of small inconsistencies.
- **No block** for a pull request about one skill: its title is the line.
- **The block replaces the title**, so it covers everything in the pull request that belongs in the notes, a breaking change with its `!` included. Leave `docs`, `chore` and `test` lines out.
- **Write the opening marker only to open the block.** release-please reads from its first appearance in the body, so a sentence that names it turns the rest of that sentence into the notes, and the pull request drops out of them.

Put the block in a code fence under a `## Patch notes` heading, before the body's last line. Its format is [release-please's](https://github.com/googleapis/release-please#how-can-i-fix-release-notes).

**To correct a line after the merge and before the release**, edit the merged pull request's body: add the block or change it. The notes are rebuilt at the next merge, or now with:

```sh
gh run rerun "$(gh run list --workflow release-please.yml --limit 1 --json databaseId --jq '.[0].databaseId')"
```

After the release, edit the GitHub release and `CHANGELOG.md` by hand.

## What a merge does

Each push to `main` runs the **Release please** workflow. It opens or rewrites one release pull request, `chore(main): release <version>`, which holds the changelog and the new version in every file that carries it.

| Merged since the last release | Before 1.0, the version's |
| --- | --- |
| A breaking change, `!` or a `BREAKING CHANGE:` footer | minor part goes up |
| `feat` or `fix` | patch part goes up |
| Only other types | no release pull request |

## Ship a release

The owner decides when.

1. **Read the notes** in the release pull request and [correct any line](#release-notes) that would puzzle someone who uses the skills.
2. **Approve its CI.** A workflow's own token opened the pull request, so its checks wait as `action_required` until someone approves them, and it cannot merge without them. Each merge to `main` rewrites the pull request and its checks wait again, so approve once nothing else is about to merge:

   ```sh
   gh run list --branch release-please--branches--main --status action_required --limit 1 --json databaseId,headSha
   gh api -X POST repos/Hissal/hskills/actions/runs/<run id>/approve
   ```

   The run holds the collection check, its tests, the release dry run and the security scan, on Linux and Windows.
3. **Merge it** once every check on its head passes, the security scan included: the branch rule does not require the scan.
4. **See it land.** The workflow runs once more and makes the `v<version>` tag and the GitHub release. Done when `gh release view` shows the new version.

To choose the version yourself, such as 1.0.0, put a footer under a line in a release notes block: an empty line, then `Release-As: 1.0.0`.

## When it goes wrong

- **No release pull request.** Only types that release nothing have merged, or the last release pull request still has the label `autorelease: pending`, so release-please thinks that release is unfinished. Look at the workflow's log, and take the label off only when its tag and release exist.
- **A check fails on the release pull request.** Fix it on `main` with an ordinary pull request. release-please rewrites its own branch, so a commit there is lost.
- **`release-version` fails.** A plugin manifest did not get the new version, because `release-please-config.json` has no `extra-files` entry for it. See below.
- **No tag after the merge.** Rerun the workflow with the command under [Release notes](#release-notes).
- **A bad release is out.** Fix it and ship the next version. Projects pin a tag and the commit it names, so a tag never moves.

## Files that carry the version

`extra-files` in `release-please-config.json` lists them, and the `release-config` check fails when a plugin manifest is missing there. `node scripts/plugins/generate.js` keeps the entries for the skill plugins ([Generated plugin lists](skill-format.md#generated-plugin-lists)). Add any other plugin manifest by hand, as `type: json` with `jsonpath: "$.version"`.

`skills/core/constraints/scripts/version.json` has an entry of its own: the floor guard stamps that version into the copy it installs in a project, and `--compare` reads it there.

`node scripts/release/dry-run.js` builds release candidates from made-up commits without the network and checks every entry. CI runs it on each pull request.
