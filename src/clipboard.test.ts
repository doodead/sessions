import { describe, expect, test } from 'bun:test';
import { clipboardWriter, copyToClipboard } from './clipboard';

/** A `which` that finds exactly the named commands, so order is testable anywhere. */
function has(...names: string[]): (cmd: string) => string | null {
  return (cmd) => (names.includes(cmd) ? `/usr/bin/${cmd}` : null);
}

describe('clipboardWriter', () => {
  test('prefers pbcopy when it exists', () => {
    expect(clipboardWriter(has('pbcopy', 'xclip', 'powershell'))).toEqual({ argv: ['pbcopy'], base64: false });
  });

  test('falls back to xclip, targeting the clipboard selection rather than PRIMARY', () => {
    expect(clipboardWriter(has('xclip', 'powershell'))).toEqual({
      argv: ['xclip', '-selection', 'clipboard'],
      base64: false,
    });
  });

  test('reaches PowerShell only when no unix writer is installed', () => {
    const writer = clipboardWriter(has('powershell'));
    expect(writer?.argv[0]).toBe('powershell');
    expect(writer?.base64).toBe(true);
  });

  test('takes pwsh when Windows PowerShell is absent', () => {
    expect(clipboardWriter(has('pwsh'))?.argv[0]).toBe('pwsh');
  });

  test('is null on a machine with no clipboard writer at all', () => {
    expect(clipboardWriter(has())).toBeNull();
  });

  // A user profile that prints a banner, prompts, or errors would otherwise end
  // up in the middle of the clipboard payload or fail the spawn outright.
  test('runs PowerShell without the user profile and without prompting', () => {
    const argv = clipboardWriter(has('powershell'))?.argv ?? [];
    expect(argv).toContain('-NoProfile');
    expect(argv).toContain('-NonInteractive');
  });

  // The encoder here and the decoder in the cmdlet are two halves of one
  // contract; pin them together so neither can be changed alone.
  test('the PowerShell command decodes exactly what base64 framing produces', () => {
    const command = clipboardWriter(has('powershell'))?.argv.at(-1) ?? '';
    expect(command).toContain('FromBase64String');
    expect(command).toContain('UTF8.GetString');
    expect(command).toContain('Set-Clipboard');
  });
});

describe('copyToClipboard', () => {
  // Windows PowerShell 5.1 cannot bind an empty -Value, so this reports false
  // on every platform rather than true on some and false on others.
  test('reports no copy for empty text', async () => {
    expect(await copyToClipboard('')).toBe(false);
  });
});
