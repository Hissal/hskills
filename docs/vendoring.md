# Copied skills

How to bring a skill in from a source, take a source's later updates, and keep its origin on record. Every skill lives here by [ADR 0002](adr/0002-every-skill-lives-in-this-repo.md).

A copy keeps a pin and a baseline because that is what lets one skill take a source's update and keep its local changes. `npx skills` overwrites local edits, and git subtrees and submodules follow a whole repository, not one skill ([comparison, read 2026-10-09](https://github.com/Hissal/hskills/blob/archive/research-2027-01/research/vendoring.md)).

Placeholders: `<owner>/<repo>` is the source, `<path>` the skill folder inside it, `<sha>` the full commit you pin, `<skill>` the copy's folder in this tree (`skills/...`), `<name>` that folder's last segment, `<tmp>` a scratch directory outside the repository. Commands run from the repository root in bash (Git Bash on Windows).

## Copy or own words

Copy a source's line when it is good. Change it only where a change is warranted (this repository's format, a fix, an adaptation the skill needs), never for its own sake. The licence and how much is copied decide what goes on record:

- **Copied skill**: mostly copied from one source, whose licence permits copying with its notice (MIT, Apache-2.0 and the like). It gets the full [intake](#intake) and every file [below](#what-a-copied-skill-keeps).
- **Own words**: anything else. Good lines from a permissive source may still come in word for word, and need no pin. The skill gets no lock entry, baseline or licence file, only a hand-written [`NOTICE.md`](#notice-of-an-adapted-skill) when it copies lines or its ticket asks where it drew from.
- **Copyleft sources** (CC-BY-SA and the like) give ideas only, whichever kind the skill is: no text is copied from them.

An idea taken without its text needs no record. No skill carries a `SPEC.md` or `SOURCES.md`.

## What a copied skill keeps

- **Lock entry** in [`vendor.lock.json`](../vendor.lock.json), one for each skill folder, with the fields the other entries have: `skill` is `<skill>`, `source` is `<owner>/<repo>`, `path` and `sha` are the placeholders above, and `license` is the source's licence identifier. `changes` is one line on what the copy changes, or `none`. When the copy also takes lines from a second permissive source, `changes` names it as `lines from <owner>/<repo> <path> at <sha>, <licence>, Copyright (c) <year> <holder>`, and that source needs nothing else.
- **Baseline** at `vendor/<owner>/<repo>/<name>/`: the source folder at the pin, every file. It sits outside `skills/`, so no harness loads it and no plugin ships it. Nothing else goes under `vendor/`.
- **Licence** of the source, in full, at `licenses/<owner>/<repo>.txt`.
- **`NOTICE.md`** in the skill folder, [generated](collection-files.md#generated-files) from the lock entry and the licence, so the licence travels with every install.

A script reads the lock through `scripts/vendor/lock.js`, never by parsing it itself.

### Notice of an adapted skill

When a skill in our own words has sources to record, they go in a hand-written `NOTICE.md` in its folder, and never in a file an agent reads: there, a link invites the agent to fetch the source. Installs carry it, no harness loads it, and it needs no link from `SKILL.md`. It lets someone compare a source with its newer commits later.

Each source has a GitHub link pinned to a full commit SHA, and its licence identifier. A source of copied lines also has its copyright line, and the entry says which lines they are:

```markdown
- `SKILL.md`, the two lines of the stop rule, copied verbatim: obra/superpowers [`verification-before-completion`](https://github.com/obra/superpowers/blob/8ca22dba9a94f28898bbce59f2537ff4d87c747d/skills/verification-before-completion/SKILL.md). MIT, Copyright (c) 2025 Jesse Vincent.
```

It carries no licence text.

## Intake

Every step lands in one commit; the intake is done when that commit passes the check, the drift report and the scan below.

1. **Fetch the source** and choose the pin:

   ```sh
   git clone -c core.autocrlf=false --filter=blob:none https://github.com/<owner>/<repo> <tmp>/src
   git -C <tmp>/src rev-parse HEAD
   git -C <tmp>/src checkout <sha>
   ```

   The pin is normally the default branch's head, the `rev-parse` output. Matt-derived skills differ: see [Matt-derived skills](#matt-derived-skills).
2. **Security read** of `<tmp>/src/<path>`, model-judged, before anything enters the tree. Follow the procedure in Sentry's `skills/skill-scanner/SKILL.md` ([getsentry/skills](https://github.com/getsentry/skills)), at the `SCANNER_COMMIT` that [`scan.py`](../scripts/security-scan/scan.py) pins, over every file in the folder, scripts included. Any finding stops the intake: report it to the owner with the file and line. A finding the owner judges a false positive and the CI scan also flags goes in the accepted file, as [Accepted findings](checks.md#accepted-findings) describes.
3. **Baseline**: the source folder at the pin, every file, unedited:

   ```sh
   mkdir -p vendor/<owner>/<repo>
   cp -R <tmp>/src/<path> vendor/<owner>/<repo>/<name>
   ```

   The baseline's folder is named after the copy (`<name>`), not after the source folder.
4. **Copy**: the same folder into the tree, then make the local changes:

   ```sh
   cp -R <tmp>/src/<path> <skill>
   ```

   Local changes are whatever the [skill format](skill-format.md) needs (frontmatter, metadata, harness gates) plus any adaptation. Take out every hidden Unicode control character, and replace every absolute path into someone's home folder with a portable path or a variable. `copied-file-safety` names the lines in the copy; the baseline keeps them.
5. **Licence**: the source's licence file at the pin, in full, to `licenses/<owner>/<repo>.txt`. Once per source; a later skill from the same source reuses it.
6. **Lock entry**: append the skill's entry to `vendor.lock.json` (create it as `{ "skills": [] }` if absent). Its fields are [above](#what-a-copied-skill-keeps).
7. **`NOTICE.md`**: generate it; never write it by hand:

   ```sh
   node scripts/vendor/notice.js
   ```

8. **Check and drift**:

   ```sh
   node scripts/check/check.js
   node scripts/vendor/drift.js
   ```

   The check passes; its messages name the script for each format fix. The drift report lists the new skill as `current` when the copy is unchanged and `local-drift` when it carries local changes (`update-available` or `both` when the pin is behind the source's head, as a [Matt-derived](#matt-derived-skills) pin can be). `baseline-corrupt` means the baseline was edited.

   A `crlf-line-ending` or `utf8-bom` failure in the baseline means the source committed CRLF or a BOM: convert those files to LF without a BOM, and change nothing else in the baseline. The drift script compares with line endings and BOM normalised, so this edit stays `current`; any other edit to the baseline reads as `baseline-corrupt`.
9. **Commit** copy, baseline, licence, lock and `NOTICE.md` together.
10. **Scan**, the deterministic half of the security read ([Security scan](checks.md#security-scan)). It reads committed changes, so it runs after step 9:

    ```sh
    uv run scripts/security-scan/scan.py --base origin/main
    ```

    A finding in the new skill stops the intake as in step 2.

## Matt-derived skills

A skill from Matt Pocock's set is copied straight from `mattpocock/skills`. It follows [Intake](#intake) with `<owner>/<repo>` set to `mattpocock/skills`, so the copy, the baseline (`vendor/mattpocock/skills/<name>/`), the licence (`licenses/mattpocock/skills.txt`), the lock's `source` and `NOTICE.md` all come from that repository at one commit. The only difference is the pin: the `mattpocock/skills` commit the owner or the ticket chooses, which may be behind the default branch's head. Check out that commit in Intake step 1 instead of the head. When it is behind, the drift report lists the new skill as `update-available` or `both`.

The fork (`Hissal/mattpocock-skills-unity`) is not a source for core skills: no fork clone, no merge-base, and none of its text enters a core skill. It differs from `mattpocock/skills` only by Unity lines that core skills drop anyway.

This repo is canonical for the Unity material and the fork is archived. Fork Unity text comes into the Unity pack as own words: copy it freely, with no credit, no lock entry, no pin, no baseline and no notice for the fork. Lines copied from any other source keep the [rule above](#copy-or-own-words).

Lock entries made under the earlier fork procedure keep their pins and baselines; they take updates through [Taking an update](#taking-an-update) like any other entry.

## Taking an update

The monthly drift report, or `node scripts/vendor/drift.js` by hand, lists what changed (`node scripts/vendor/drift.js --help` explains each class and output line). An update is taken only when the owner asks, one skill at a time; skipping one is normal. The update's own security read is the CI scan plus code review of the pull request.

1. Note the source's head, then merge:

   ```sh
   git ls-remote https://github.com/<owner>/<repo> HEAD
   node scripts/vendor/drift.js --merge <skill>
   ```

2. Act on its `RESULT` line:
   - **`nothing-to-take`**: done.
   - **`clean`**: the script has moved the pin, the baseline and `NOTICE.md` to the head. Review the copy's diff.
   - **`conflict`**: resolve every file on a `CONFLICT:` line in the copy, keeping the intent of both sides. Delete/modify and binary conflicts left the copy untouched; their reason is on stderr. Then move the pin and baseline by hand to the head you noted, confirming it matches the 12-character prefix in the `>>>>>>>` marker labels (if the source moved meanwhile, discard and start again): replace `vendor/<owner>/<repo>/<name>/` with the source folder at that commit as in Intake step 3, set the entry's `sha`, and run `node scripts/vendor/notice.js`.
3. Update the lock entry's `changes` if the local changes are now different. Then [generate again](collection-files.md#generated-files) what the lock and the skill's frontmatter feed: the notices and the skill list.
4. Run the check and the drift report (Intake step 8). The drift report now lists the skill as `current` or `local-drift`.
5. **Commit** copy, baseline, lock and everything generated in one commit, so the pin and baseline move together, then run the scan (Intake step 10).
