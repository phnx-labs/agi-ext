import { expect, test } from 'bun:test';
import { execFileSync } from 'child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';

// A yes here makes activation write Swarm instructions into every open workspace's CLAUDE.md.
// Each case is its own process: the checks read PATH and HOME.
function swarmEnabled(files: Record<string, string>): boolean {
  const home = mkdtempSync(join(tmpdir(), 'agi-ext-swarm-'));
  try {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(home, file)), { recursive: true });
      writeFileSync(join(home, file), text);
      chmodSync(join(home, file), 0o755);
    }
    const script = `
      const { mock } = require('bun:test');
      const { vscodeDouble } = require(${JSON.stringify(join(import.meta.dir, '..', 'testing', 'vscodeDouble.ts'))});
      mock.module('vscode', () => vscodeDouble());
      const { isSwarmEnabled } = await import(${JSON.stringify(join(import.meta.dir, 'swarm.vscode.ts'))});
      console.log('enabled=' + await isSwarmEnabled());`;
    const out = execFileSync(process.execPath, ['-e', script], { env: { HOME: home, PATH: `${join(home, 'bin')}:/usr/bin:/bin`, AGENTS_CLI_DISABLED: '1' }, encoding: 'utf8' });
    return out.includes('enabled=true');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

test('Swarm is enabled only when an agent found here has both its MCP server and its command', () => {
  const claude = { 'bin/claude': '#!/bin/sh\necho "Swarm: connected"\n' };
  expect(swarmEnabled({})).toBe(false);
  expect(swarmEnabled(claude)).toBe(false);
  expect(swarmEnabled({ ...claude, '.claude/commands/swarm.md': 'x' })).toBe(true);
});
