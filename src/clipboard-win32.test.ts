import { describe, expect, test } from 'bun:test';
import { unicodeTextBytes } from './clipboard-win32';

// The Win32 calls need Windows, but the payload layout does not, and it is the
// part that fails quietly: a byte count short by one code unit truncates the
// last character instead of erroring, and CF_UNICODETEXT with no terminator
// leaves the OS reading past the allocation.
describe('unicodeTextBytes', () => {
  test('is UTF-16LE, two bytes per code unit, plus a terminator', () => {
    expect(unicodeTextBytes('ab')).toEqual(Buffer.from([0x61, 0x00, 0x62, 0x00, 0x00, 0x00]));
  });

  test('an empty string is still a terminator, never a zero-length allocation', () => {
    expect(unicodeTextBytes('')).toEqual(Buffer.from([0x00, 0x00]));
  });

  test('counts a surrogate pair as the two code units it occupies', () => {
    // '🎉' is one visible character but two UTF-16 units, so 3 units with the
    // terminator. Sizing off codepoints instead would allocate two bytes short.
    expect(unicodeTextBytes('🎉')).toHaveLength(6);
    expect(unicodeTextBytes('🎉🚀')).toHaveLength(10);
  });

  test('round-trips text of every width back out of the buffer', () => {
    for (const text of ['claude --resume abc-123', 'ção ãé', '中文测试', '🎉🚀', 'a\nb\tc "q" & <>|', '']) {
      const bytes = unicodeTextBytes(text);
      expect(bytes.length).toBe((text.length + 1) * 2);
      expect(bytes.toString('utf16le')).toBe(text + '\0');
    }
  });
});
