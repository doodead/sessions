# Development image for scripts/container.sh.
#
# It adds exactly one thing to the official Bun image: git. src/repo.ts spawns
# `git`, and several suites create throwaway repositories, so `bun test` fails
# without it. Nothing else is added, and no project script is reimplemented
# here — the container runs the same package.json scripts everyone else runs.
#
# BUN_VERSION is supplied by scripts/container.sh, which reads it from
# .github/workflows/ci.yml so the local runtime cannot drift from CI's.
ARG BUN_VERSION=1.3.13
FROM docker.io/oven/bun:${BUN_VERSION}

RUN apt-get update \
  && apt-get install -y --no-install-recommends git \
  && rm -rf /var/lib/apt/lists/*

# The bind-mounted worktree belongs to the host user, whose uid need not exist
# in the image; without this, git rejects it as "dubious ownership".
RUN git config --system --add safe.directory '*'

WORKDIR /app
