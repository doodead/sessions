---
name: verify
description: Run this repo's real CI gate (lint, format, typecheck, test, eval, build, site build) and report honestly which steps actually ran. Use before claiming a change works, and after any edit to src/, plugin/, or site/.
---

# verify

CI gates on seven things: `lint`, `format:check`, `typecheck`, `build`, `test`, the `site/` build, and
`scripts/check-commit-messages.sh`. This skill runs what can be run here and is explicit about what cannot.

## 1. Pick how to run it

If `command -v bun` succeeds, run the commands below directly. Otherwise prefix each with `scripts/container.sh`
(or `git container`, the same script through a git alias, which is what works from PowerShell). It runs the same
scripts in a container and needs only podman or docker. On this machine that is the normal path, and it works —
there is no excuse for an unverified change here.

Run it once as `scripts/container.sh sh -c '<the whole sequence>'` rather than one container per command; startup
dominates otherwise.

## 2. Run the gate

Run in this order and report each step's real outcome. Stop only for a failure you intend to fix; otherwise run the
whole set so one pass surfaces every problem.

```sh
bun install --frozen-lockfile
bun run typecheck
bun run lint
bun run format:check
bun test
bun run build
```

Then the site, which has its own dependency tree the root install does not reach:

```sh
bun run site:build
```

Notes that change how you read a result:

- `bun run eval` is a subset of `bun test` (`src/eval/`). Run it alone only while tuning ranking constants.
- `bun run build` regenerates `src/plugin-files.ts` and re-fetches the pricing snapshot, so it can leave the tree
  dirty. That is expected — check `git status` afterward and do not fold a refreshed snapshot into an unrelated
  commit.
- A site build failure that names a missing MCP tool or skill is the drift alarm working. Fix `site/src/data/`.

## 3. The seventh gate

The commit-message check needs only bash and git, so run it on the host either way:

```sh
./scripts/check-commit-messages.sh origin/main HEAD
```

If no runtime is available at all — no Bun and no container engine — say so and name each gate you could not run.
Do not describe a change as tested, working, or passing on the strength of reading the code.

## 4. Report

State per gate: ran and passed, ran and failed (with the output), or did not run (with why). A short table is enough.
Never round "did not run" up to "passed".
