import { dlopen, FFIType, ptr, type Pointer } from 'bun:ffi';

/**
 * Set-Clipboard, minus PowerShell.
 *
 * The cmdlet is not a black box: PowerShell is MIT-licensed, and its Windows
 * clipboard support is a short piece of P/Invoke in `Clipboard.cs` — open the
 * clipboard, empty it, copy the text into a moveable global allocation, and hand
 * that handle to the OS as CF_UNICODETEXT. This file is that sequence called
 * directly, so a copy costs no subprocess rather than ~170ms of PowerShell start.
 *
 * The rule that is easy to get wrong: on success the clipboard takes ownership
 * of the allocation, so freeing it afterwards hands the OS a dangling handle.
 * Only a failed SetClipboardData leaves the handle ours to free.
 *
 * The libraries load on first use rather than at import, so this module stays
 * importable — and its text framing stays testable — on machines with no user32.
 */

const CF_UNICODETEXT = 13;
const GHND = 0x0042; // GMEM_MOVEABLE | GMEM_ZEROINIT

/**
 * The CF_UNICODETEXT payload: UTF-16LE, NUL-terminated. Exported because the
 * terminator and the surrogate-pair arithmetic are the only parts of this file
 * that can be checked without Windows, and getting the length wrong truncates
 * the last character rather than failing outright.
 */
export function unicodeTextBytes(text: string): Buffer {
  return Buffer.from(text + '\0', 'utf16le');
}

function load() {
  // Win32 BOOL is a 32-bit int, not a C bool, so it comes back as i32 and is
  // compared against zero — "nonzero means success" is all the API promises.
  const user32 = dlopen('user32.dll', {
    OpenClipboard: { args: [FFIType.ptr], returns: FFIType.i32 },
    EmptyClipboard: { args: [], returns: FFIType.i32 },
    SetClipboardData: { args: [FFIType.u32, FFIType.ptr], returns: FFIType.ptr },
    CloseClipboard: { args: [], returns: FFIType.i32 },
  });
  // SIZE_T is 64-bit here; bun's type definitions expose that as u64.
  const kernel32 = dlopen('kernel32.dll', {
    GlobalAlloc: { args: [FFIType.u32, FFIType.u64], returns: FFIType.ptr },
    GlobalLock: { args: [FFIType.ptr], returns: FFIType.ptr },
    GlobalUnlock: { args: [FFIType.ptr], returns: FFIType.i32 },
    GlobalFree: { args: [FFIType.ptr], returns: FFIType.ptr },
    RtlMoveMemory: { args: [FFIType.ptr, FFIType.ptr, FFIType.u64], returns: FFIType.void },
  });
  return { user32: user32.symbols, kernel32: kernel32.symbols };
}

let loaded: ReturnType<typeof load> | null = null;

/**
 * Put text on the Windows clipboard as CF_UNICODETEXT. Returns whether it landed.
 *
 * Unlike the `Set-Clipboard` cmdlet this accepts an empty string, which clears
 * the clipboard — the cmdlet's refusal is parameter binding, not a Win32 limit.
 */
export function setClipboardText(text: string): boolean {
  loaded ??= load();
  const { user32, kernel32 } = loaded;

  const source = unicodeTextBytes(text);
  const bytes = BigInt(source.length);

  // The clipboard is one system-wide lock that any process may be holding.
  // PowerShell retries five times for the same reason.
  let opened = false;
  for (let i = 0; i < 5 && !opened; i++) opened = user32.OpenClipboard(null) !== 0;
  if (!opened) return false;

  // A failed call reports null here, so falsiness covers both null and a null
  // pointer; while this holds a handle, we still own the memory behind it.
  let owned: Pointer | null = null;
  try {
    user32.EmptyClipboard();

    owned = kernel32.GlobalAlloc(GHND, bytes);
    if (!owned) return false;

    const target = kernel32.GlobalLock(owned);
    if (!target) return false;

    kernel32.RtlMoveMemory(target, ptr(source), bytes);
    kernel32.GlobalUnlock(owned);

    if (!user32.SetClipboardData(CF_UNICODETEXT, owned)) return false;
    owned = null; // handed over; freeing it now would dangle
    return true;
  } finally {
    if (owned) kernel32.GlobalFree(owned);
    user32.CloseClipboard();
  }
}
