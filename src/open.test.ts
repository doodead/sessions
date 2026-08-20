import { describe, expect, test } from 'bun:test';
import { openerArgv } from './open';

describe('openerArgv', () => {
  test('macOS hands the path to open', () => {
    expect(openerArgv('darwin', '/tmp/report.html')).toEqual(['open', '/tmp/report.html']);
  });

  test('linux hands the path to xdg-open', () => {
    expect(openerArgv('linux', '/tmp/report.html')).toEqual(['xdg-open', '/tmp/report.html']);
  });

  // `start` is a cmd.exe builtin, so spawning it by name is an ENOENT, and the
  // empty title argument is what stops `start` reading the quoted path as the
  // window title and opening a blank console instead of the report.
  test('windows goes through cmd and keeps the empty title argument', () => {
    const path = 'C:\\Users\\a b\\report.html';
    expect(openerArgv('win32', path)).toEqual(['cmd', '/c', 'start', '', path]);
  });
});
