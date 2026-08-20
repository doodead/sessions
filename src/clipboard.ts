import { which } from 'bun';

// Windows ships no equivalent of pbcopy that is safe to pipe into. `clip.exe`
// looks like the part — it reads stdin and sets the clipboard — but it decodes
// that stdin with `IsTextUnicode` heuristics layered over the console codepage:
// UTF-8 arrives mojibaked under the default CP850/CP1252, BOM-less UTF-16LE is
// only recognised when the text is ASCII-heavy enough to show NUL bytes (pure
// CJK and emoji corrupt silently), and a UTF-16LE BOM survives into the
// clipboard as a literal U+FEFF glued to the front of the command.
//
// So Windows goes to the Win32 clipboard directly (./clipboard-win32), and this
// PowerShell writer is the fallback for when that is unavailable. The text
// crosses the process boundary base64-encoded: base64 is pure ASCII, so no
// codepage between here and the cmdlet can alter it, and arriving over stdin
// keeps the payload off the command line, where quoting rules and the ~32k
// length limit would otherwise apply.
const PS_SET_CLIPBOARD =
  'Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())))';

/** A clipboard writer: the command to spawn, and how to frame the text for it. */
export type ClipboardWriter = { argv: string[]; base64: boolean };

/**
 * The first clipboard writer this machine has. Takes the lookup as an argument
 * so the preference order is testable on a platform that has none of them.
 */
export function clipboardWriter(lookup: (cmd: string) => string | null): ClipboardWriter | null {
  if (lookup('pbcopy')) return { argv: ['pbcopy'], base64: false };
  if (lookup('xclip')) return { argv: ['xclip', '-selection', 'clipboard'], base64: false };
  // `powershell` (5.1) ahead of `pwsh` (7): it is present on every Windows
  // install and starts about 100ms faster, and the two write text identically.
  for (const ps of ['powershell', 'pwsh']) {
    if (lookup(ps)) return { argv: [ps, '-NoProfile', '-NonInteractive', '-Command', PS_SET_CLIPBOARD], base64: true };
  }
  return null;
}

/**
 * Behind a dynamic import so no FFI is loaded on platforms that cannot use it,
 * and so a machine where dlopen fails falls through to the writer below rather
 * than losing the clipboard entirely.
 */
async function copyViaWin32(text: string): Promise<boolean> {
  try {
    const { setClipboardText } = await import('./clipboard-win32');
    return setClipboardText(text);
  } catch {
    return false; // no FFI available here; the spawned writer below still can
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  // No caller copies an empty string, and answering the same way everywhere
  // beats an answer that depends on which writer the machine happens to have —
  // `Set-Clipboard` alone among them refuses to bind an empty value.
  if (text === '') return false;

  if (process.platform === 'win32' && (await copyViaWin32(text))) return true;

  const writer = clipboardWriter(which);
  if (!writer) return false;

  try {
    const proc = Bun.spawn(writer.argv, { stdin: 'pipe', stdout: 'ignore', stderr: 'ignore' });
    proc.stdin.write(writer.base64 ? Buffer.from(text, 'utf8').toString('base64') : text);
    proc.stdin.flush();
    proc.stdin.end();
    // The caller prints "(copied to clipboard)" on true, so a writer that ran
    // and then failed — xclip with no display, Set-Clipboard with no clipboard
    // — must not be reported as a copy.
    return (await proc.exited) === 0;
  } catch {
    return false;
  }
}
