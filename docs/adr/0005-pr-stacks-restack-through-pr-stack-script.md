# PR stacks restack and push through the pr-stack script

The `pr` skill's `pr-stack.py` carries and pushes the owner's PR stacks, over GitHub's `gh stack`, kept only for linking. In tests `gh stack` v0.3.0 overwrote others' pushes, pushed a stack with a ref left behind and rebased a branch inside another session's worktree. Hand-run git from the skill's prose had 27 edge-case bugs.

Void if: `gh stack` leases from a recorded fetch, checks ancestry before pushing and leaves other worktrees' branches alone.
