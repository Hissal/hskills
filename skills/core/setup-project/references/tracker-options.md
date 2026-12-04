# Tracker options

Parts of `docs/agents/issue-tracker.md` that only some projects have. Write a part only when its condition holds, above the `When a skill says "publish to the issue tracker"` heading.

## Fork

When the GitHub repo is a fork, add this paragraph, with the real names in the placeholders:

```markdown
This repo is a fork of `<parent>`, and `gh` can default to the parent. File issues only into `<owner>/<repo>`: before the first `gh issue create` of a session, check the target with `gh repo view --json nameWithOwner`, and confirm it with the user if it names another repo.
```

## External pull requests

When the user asks for external pull requests in the triage queue, add their tracker's section.

GitHub:

```markdown
## Pull requests as a triage surface

**PRs as a request surface: yes.** External PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number>`, then `gh pr view <number> --comments` (off a TTY, `--comments` prints only the comments, not the body), and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.
```

GitLab:

```markdown
## Merge requests as a triage surface

**MRs as a request surface: yes.** External MRs run through the same labels and states as issues, using the `glab mr` equivalents:

- **Read an MR**: `glab mr view <number> --comments` and `glab mr diff <number>` for the diff.
- **List external MRs for triage**: `glab mr list -O json`, then keep only MRs whose author is not a project member/owner (a contributor's MR, not a maintainer's in-flight work).
- **Comment / label / close**: `glab mr note`, `glab mr update --label`/`--unlabel`, `glab mr close`.
```
