/**
 * The windowId that slices `~/.agents/.cache/terminals/live-terminals.json` per
 * VS Code window (terminalRegistry.vscode.ts) and names the monitor leader.
 *
 * VSCodium is a telemetry-stripped Code-OSS fork: its `vscode.env.sessionId` is
 * the literal placeholder `"someValue.sessionId"` for EVERY window, so the id
 * mixes in `process.pid`; each window runs its own extension-host process.
 */
import { describe, test, expect } from 'bun:test';
import { computeWindowId } from './windowId';

const VSCODIUM_PLACEHOLDER = 'someValue.sessionId';

describe('computeWindowId', () => {
  test('VSCodium placeholder no longer collides when pid is mixed in', () => {
    const a = computeWindowId(VSCODIUM_PLACEHOLDER, 1922);
    const b = computeWindowId(VSCODIUM_PLACEHOLDER, 3457);
    expect(a).not.toBe(b);
    expect(a.endsWith('-1922')).toBe(true);
    expect(b.endsWith('-3457')).toBe(true);
  });

  test('handles undefined sessionId without throwing', () => {
    const a = computeWindowId(undefined, 1000);
    const b = computeWindowId(undefined, 2000);
    expect(a).not.toBe(b);
  });
});
