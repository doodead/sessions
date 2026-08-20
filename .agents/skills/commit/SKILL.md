---
name: commit
description: Compose and create a commit message that satisfies this repo's three overlapping constraints at once — conventional commits for release-please, 50/72 wrapping with AI attribution, and the line-initial nested-paren gate.
disable-model-invocation: true
---

# commit

$ARGUMENTS

Three constraints apply simultaneously. A message that satisfies two of them still breaks something.

## Subject

- Conventional commit: `type(scope): summary`, or `type: summary`. Types in use here: `feat`, `fix`, `docs`, `chore`,
  `perf`, `refactor`, `test`, `build`, `ci`. release-please derives the version bump and changelog from this, and the
  PR title is separately lint-gated, so the type is load-bearing, not decoration.
- At most 50 characters, imperative mood, no trailing period. It is the headline for the whole change.
- Then one empty line.

## Body

- Wrap at 72 characters. A single unbreakable token (usually a URL) may exceed it; nothing else may.
- Describe every modification with its context and justification — what changed and why, not a restatement of the
  diff. Imperative mood preferred, not required. Readable prose over a bullet dump.
- **No body line may begin with a token containing nested parentheses.** This is the one that silently deletes a
  release: release-please's parser throws on it, drops the commit, and exits 0, so nothing turns red and the work
  never reaches a changelog. It has cost this repo two releases.

  ```
  summarizeMessages(extractMessages(lines)) builds the columns.   <- dropped
  It is built from summarizeMessages(extractMessages(lines)).     <- fine
  ```

  Reflow so a word precedes the token, or unnest it. Backticks do not shield it. A single, non-nested paren group at
  line start is fine. Watch for this after wrapping — the pattern usually appears because a paragraph happened to
  wrap there, not because anyone chose to start a line that way.

## Attribution

After a blank line, the final prose line states that the message was written by an AI agent and names which model.
Follow it with the `Co-Authored-By:` trailer, which is machine-readable metadata rather than prose:

```
Written by Claude Opus 5.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

## Before committing

1. Re-read the composed body and scan line starts for the nested-paren pattern. The local `commit-msg` hook will
   reject it, but catching it here avoids a rewrite.
2. Confirm the staged set is the change being described and nothing else. Squash merges concatenate every message in
   the branch, so an unrelated commit's bad line sinks the same release.
3. Pass the message via a file or a heredoc, never as a chain of `-m` flags — `-m` cannot produce the wrapped body.

## If signing fails

Commits are signed through the 1Password SSH agent, which can fail locally with `communication with agent failed` or
`failed to fill whole buffer` even when the key is listed. Retry a bounded number of times. If it still fails, leave
the staged tree intact and hand it back — never bypass signing with `--no-gpg-sign` or `--no-verify`.
