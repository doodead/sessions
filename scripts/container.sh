#!/usr/bin/env sh
#
# Run this repository's toolchain in a container, for machines without Bun.
#
# Nothing here reimplements a project script. The container runs the very
# scripts in package.json, unchanged:
#
#   scripts/container.sh                          # shell inside the environment;
#                                                 # `bun run test` then works as normal
#   scripts/container.sh bun run test             # one-shot
#   scripts/container.sh bun test src/cache.ts    # arguments pass through verbatim
#
# The Bun version is read from .github/workflows/ci.yml, so the toolchain here
# is the one CI uses and cannot quietly drift from it.
#
# Environment:
#   CONTAINER_ENGINE   podman (default) or docker
#   CONTAINER_PUBLISH  ports to publish, e.g. 4321:4321 for the site dev server
#   CONTAINER_REBUILD  set to 1 to force an image rebuild
#   BUN_VERSION        override the version read from ci.yml
set -eu

repo_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)

engine=${CONTAINER_ENGINE:-}
if [ -z "$engine" ]; then
  if command -v podman >/dev/null 2>&1; then
    engine=podman
  elif command -v docker >/dev/null 2>&1; then
    engine=docker
  else
    echo "container.sh: no container engine found. Install podman (https://podman.io) or set CONTAINER_ENGINE." >&2
    exit 1
  fi
fi

# CI is the single source of truth for the version, so a bump there is picked up
# here on the next run. Failing loudly beats silently pinning a stale runtime.
version=${BUN_VERSION:-}
if [ -z "$version" ]; then
  version=$(sed -n "s/^[[:space:]]*BUN_VERSION:[[:space:]]*['\"]\{0,1\}\([0-9][0-9.]*\)['\"]\{0,1\}[[:space:]]*\$/\1/p" \
    "$repo_root/.github/workflows/ci.yml" | head -n 1)
fi
if [ -z "$version" ]; then
  echo "container.sh: could not read BUN_VERSION from .github/workflows/ci.yml." >&2
  echo "              Pass it explicitly: BUN_VERSION=1.3.13 $0 $*" >&2
  exit 1
fi
image="sessions-dev:$version"

# podman on Windows and macOS talks to a VM that may be stopped.
if [ "$engine" = podman ] && ! "$engine" info >/dev/null 2>&1; then
  echo "container.sh: starting the podman machine..." >&2
  podman machine start >/dev/null 2>&1 || true
fi

if [ "${CONTAINER_REBUILD:-}" = 1 ] || ! "$engine" image inspect "$image" >/dev/null 2>&1; then
  echo "container.sh: building $image (once; cached afterwards)..." >&2
  "$engine" build --build-arg "BUN_VERSION=$version" -t "$image" -f "$repo_root/Containerfile" "$repo_root"
fi

# Git Bash hands a POSIX path to a native Windows engine binary, which cannot
# read it; cygpath produces the form podman.exe expects. MSYS2_ARG_CONV_EXCL
# stops the same layer from rewriting the in-container half of -v and -w.
mount_src=$repo_root
case "$(uname -s)" in
  MINGW* | MSYS* | CYGWIN*)
    mount_src=$(cygpath -w "$repo_root")
    MSYS2_ARG_CONV_EXCL='*'
    export MSYS2_ARG_CONV_EXCL
    ;;
esac

# No arguments: an interactive shell, which is the transparent path — inside it
# every documented `bun run ...` command works exactly as written in README.md.
if [ "$#" -eq 0 ]; then
  set -- bash
fi

set -- "$image" "$@"
if [ -n "${CONTAINER_PUBLISH:-}" ]; then
  set -- -p "$CONTAINER_PUBLISH" "$@"
fi
if [ -t 0 ]; then
  set -- -t "$@"
fi

# The bun cache is a named volume so repeat installs do not re-download, and so
# nothing about it depends on the host filesystem's speed.
set -- run --rm -i --init \
  -v "$mount_src:/app" \
  -v "sessions-bun-cache:/root/.bun/install/cache" \
  -w /app \
  "$@"

exec "$engine" "$@"
