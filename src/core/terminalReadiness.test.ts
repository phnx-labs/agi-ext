import { describe, test, expect } from 'bun:test';
import {
  createEntry,
  markEvent,
  resetFrom,
  waitFor,
  dispose,
  hasFired,
  READINESS_ORDER,
  detectAgentKeyFromArgs,
  extractSessionIdFromArgs,
} from './terminalReadiness';

describe('terminalReadiness', () => {
  test('a mark cascades to every lower event and never overwrites an earlier timestamp', () => {
    const e = createEntry();
    for (const ev of READINESS_ORDER) expect(hasFired(e, ev)).toBe(false);
    markEvent(e, 'tabReady', 100);
    markEvent(e, 'promptReady', 300);
    markEvent(e, 'promptReady', 5000);
    expect(e.state).toMatchObject({ tabReadyAt: 100, shellReadyAt: 300, promptReadyAt: 300, agentReadyAt: null });
    markEvent(e, 'agentReady', 2000);
    expect(e.state.agentReadyAt).toBe(2000);
  });

  test('waitFor resolves at once for a fired event, else every waiter on the fire', async () => {
    const e = createEntry();
    const waiters = [waitFor(e, 'agentReady'), waitFor(e, 'agentReady')];
    markEvent(e, 'promptReady');
    await expect(waitFor(e, 'shellReady')).resolves.toBeUndefined();
    setTimeout(() => markEvent(e, 'agentReady'), 5);
    await Promise.all(waiters);
  });

  test('waitFor rejects on timeout, unless the event fires first', async () => {
    await expect(waitFor(createEntry(), 'promptReady', { timeoutMs: 20 })).rejects.toThrow(/timed out/);
    const e = createEntry();
    setTimeout(() => markEvent(e, 'promptReady'), 5);
    await expect(waitFor(e, 'promptReady', { timeoutMs: 100 })).resolves.toBeUndefined();
  });

  test('resetFrom clears the given event and all higher ones, and a later waitFor re-arms', async () => {
    const e = createEntry();
    markEvent(e, 'agentReady', 100);
    resetFrom(e, 'promptReady');
    expect(e.state).toMatchObject({ tabReadyAt: 100, shellReadyAt: 100, promptReadyAt: null, agentReadyAt: null });
    let resolved = false;
    const p = waitFor(e, 'agentReady').then(() => { resolved = true; });
    await new Promise((r) => setTimeout(r, 5));
    expect(resolved).toBe(false);
    markEvent(e, 'agentReady');
    await p;
    expect(resolved).toBe(true);
  });

  test('dispose rejects pending and later waiters, and later marks are no-ops', async () => {
    const e = createEntry();
    const pending = waitFor(e, 'agentReady');
    dispose(e, 'terminal closed');
    await expect(pending).rejects.toThrow(/terminal closed/);
    await expect(waitFor(e, 'tabReady')).rejects.toThrow();
    markEvent(e, 'promptReady');
    expect(e.state.promptReadyAt).toBe(null);
  });
});

describe('shell adoption — argv parsing', () => {
  test('detectAgentKeyFromArgs reads the binary, a node-wrapped script, or the agents run wrapper', () => {
    const cases: Array<[string, string | null]> = [
      ['claude --foo', 'claude'],
      ['/usr/local/bin/codex', 'codex'],
      ['cursor-agent chat', 'cursor'],
      ['node /Users/me/.agents/versions/claude/2.1.140/home/.claude/local/claude.js', 'claude'],
      ['/opt/homebrew/bin/agents run codex', 'codex'],
      ['agents run kimi --strategy balanced', 'kimi'],
      ['/usr/local/bin/node /usr/local/lib/node_modules/@phnx-labs/agents-cli/dist/index.js run cursor --resume abc', 'cursor'],
      ["'/opt/node/bin/node' '/opt/lib/node_modules/@phnx-labs/agents-cli/dist/index.js' run cursor", 'cursor'],
      ['droid', 'droid'],
      // Antigravity's installed binary is `agy` (CLI_AGENT_META).
      ['agy --resume abc', 'antigravity'],
      ['gemini --model pro', null],
      ['agents run gemini --model pro', null],
      ['git status', null],
      ['', null],
    ];
    for (const [argv, key] of cases) expect(detectAgentKeyFromArgs(argv)).toBe(key);
  });

  test('extractSessionIdFromArgs reads a UUID after --session-id, --session or --resume', () => {
    const uuid = '7b1cf038-8761-4e46-af43-5336e7e5a776';
    // A resumed claude carries its live id under `--resume` (agents-cli buildExecCommand);
    // recovering it binds a reloaded Remote-SSH pane to the session actually running in it.
    for (const argv of [`claude --session-id ${uuid}`, `claude --session-id=${uuid}`, `gemini --session ${uuid}`,
      `claude --resume=${uuid}`, `node /path/agents run claude --resume ${uuid} --model opus`]) {
      expect(extractSessionIdFromArgs(argv)).toBe(uuid);
    }
    // `--continue` (resume most-recent, no id) and non-UUID values carry nothing to extract.
    for (const argv of ['claude --foo bar', '', 'claude --continue', 'claude --session-id not-a-uuid', 'claude --resume not-a-uuid']) {
      expect(extractSessionIdFromArgs(argv)).toBeUndefined();
    }
  });
});
