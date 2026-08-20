/**
 * argv that hands a written file to the OS default handler.
 *
 * Windows has no `start` program to spawn — it is a cmd.exe builtin, so naming
 * it directly fails with ENOENT. Going through `cmd /c` brings back a quirk of
 * its own: `start` reads a leading quoted argument as the new window's title,
 * and the path gets quoted as soon as it contains a space, so it needs an empty
 * title argument ahead of it to be treated as the thing to open.
 */
export function openerArgv(platform: typeof process.platform, path: string): string[] {
  if (platform === 'darwin') return ['open', path];
  if (platform === 'win32') return ['cmd', '/c', 'start', '', path];
  return ['xdg-open', path];
}

/**
 * Best-effort: the report has already been written and its path printed, so a
 * box with no opener installed should leave the user with the file, not a crash.
 */
export function openInBrowser(path: string): void {
  try {
    Bun.spawnSync(openerArgv(process.platform, path));
  } catch {
    // no handler available; the printed path is the fallback
  }
}
