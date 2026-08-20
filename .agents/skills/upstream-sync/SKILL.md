---
name: upstream-sync
description: Track nicknisi/sessions from this fork — report how far it has drifted, pull upstream changes in, or prepare an upstream-shaped branch when something here is worth sending back.
disable-model-invocation: true
---

# upstream-sync

$ARGUMENTS

`origin` is `doodead/sessions`. Upstream is `https://github.com/nicknisi/sessions`, and every commit currently in
history came from there. The goal is to keep this fork readable against upstream so sending a PR later stays a
choice rather than an archaeology project.

Modes: `status` (default), `pull`, `prepare <branch-name>`.

## Setup, once

```sh
git remote get-url upstream || git remote add upstream https://github.com/nicknisi/sessions
git fetch upstream
```

Never push to `upstream`. Never force-push anything.

## status

Report four things, briefly:

```sh
git rev-list --left-right --count upstream/main...HEAD   # behind / ahead
git diff --stat upstream/main...HEAD
git log --oneline upstream/main..HEAD
git log --oneline HEAD..upstream/main
```

Then name which local changes are **fork-local by design** and should never travel upstream:

- `AGENTS.md`, `CLAUDE.md`, `CLAUDE.local.md`, `.claude/`, and `.agents/skills/` — note that
  `.agents/plugins/` is upstream's and is not in this list
- anything in `.git/info/exclude` or `.git/hooks/`

Everything else that diverges is either a candidate to send upstream or accidental drift. Say which you think it is.

## pull

```sh
git fetch upstream
git log --oneline HEAD..upstream/main
```

Show what would come in before integrating. Prefer rebase onto `upstream/main` while this fork's own history is
short, so fork commits stay a clean sequence on top rather than tangling into merge bubbles. If a rebase would
rewrite commits already pushed to `origin`, say so and ask first.

After integrating, re-check the mirrored manifests and generated files — an upstream change to `plugin/` or to the
version stamp touches several files at once. See the "Never hand-edit" section of CLAUDE.md.

## prepare `<branch-name>`

For a change worth offering upstream:

1. Branch from `upstream/main`, not from local `main`:
   ```sh
   git fetch upstream && git switch -c <branch-name> upstream/main
   ```
   Use the repo's prefixes: `feat/`, `fix/`, `docs/`, `chore/`, `perf/`, `refactor/`.
2. Cherry-pick only the commits that carry the change. Leave every fork-local file out — if a commit mixes fork-local
   edits with real work, split it.
3. Check the range against the release-please parser gate, which is what CI will run:
   ```sh
   ./scripts/check-commit-messages.sh upstream/main HEAD
   ```
4. Verify (`/verify`), then push to `origin` and open the PR against `nicknisi/sessions` — **ask first**. Upstream has
   no CONTRIBUTING.md and no public contribution history, so the shape it wants is unknown; keep the diff narrow and
   the rationale explicit, and do not bundle unrelated cleanups.
