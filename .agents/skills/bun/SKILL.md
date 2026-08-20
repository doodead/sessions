---
name: bun
description: Run any bun command in this repo through the container runner. Bun is not installed on this machine, so `bun install`, `bun test`, `bun run <script>`, `bunx`, and anything else starting with `bun` must go through scripts/container.sh. Use whenever a task calls for running bun here.
---

# bun

There is no `bun` on this host — not on the Windows PATH, not in WSL. A bare `bun ...` call fails with
`command not found`, which is a missing runtime, not a broken repo. Everything goes through the container runner.

## Invoking it

From a POSIX shell (the Bash tool, Git Bash, WSL):

```sh
scripts/container.sh bun run test
```

From PowerShell or cmd, via the git alias registered in this clone:

```sh
git container bun run test
```

Both run the identical script; arguments pass through verbatim, and both work from any subdirectory. Prefer the
first from the Bash tool.

**Batch related commands into one container.** Startup is about a second, so a chain of separate invocations wastes
most of its time starting up:

```sh
scripts/container.sh sh -c 'bun run typecheck && bun run lint && bun test'
```

## What to run

| Goal                | Command                               |
| ------------------- | ------------------------------------- |
| Install deps        | `bun install --frozen-lockfile`       |
| Full suite          | `bun test`                            |
| One file            | `bun test src/cache.test.ts`          |
| One test            | `bun test -t 'part of the name'`      |
| Search ranking only | `bun run eval`                        |
| Types / lint / fmt  | `bun run typecheck`, `lint`, `format` |
| Compile             | `bun run build`                       |
| The site            | `bun run site:build`                  |

The full gate in CI order, and how to report it, is `/verify` — use that rather than reassembling the sequence here.

## Things that will otherwise look like bugs

- **First run builds the image** (~10s of apt output). It is cached afterwards. Not a hang.
- **`podman` must be on PATH.** If it is missing, it lives at `C:\Users\Doodad\AppData\Local\Programs\podman`; the
  installer added it, but a shell started before that has a stale environment. Prepend it rather than concluding
  podman is absent.
- **`bun run build` dirties the tree** — it regenerates `src/plugin-files.ts` and re-fetches the pricing snapshot.
  Expected. Check `git status` and revert both unless refreshing them is the actual task.
- **`node_modules` holds Linux binaries.** Nothing on the host should execute them, and the host's format hook
  deliberately no-ops because of it.
- **No TTY** in tool calls, so anything interactive (an fzf selector, a prompt) will not behave. Pass flags instead.
- **Dev servers need two extra things**: a published port and a bind address, e.g.
  `CONTAINER_PUBLISH=4321:4321 scripts/container.sh sh -c 'cd site && bun run dev --host 0.0.0.0'`.

## Reporting

The container is a real runtime, so results here are real. Quote actual output — pass counts, failure text — and
never describe a command as passing without having run it.
