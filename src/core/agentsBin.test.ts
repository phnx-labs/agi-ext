import { describe, expect, test, beforeEach } from 'bun:test';
import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { resolveAgentsBin, runAgents, runCliArgs, clearAgentsBinCache, bootstrapPath } from './agentsBin';

describe('agentsBin', () => {
  beforeEach(() => {
    clearAgentsBinCache();
  });

  test('resolveAgentsBin returns an absolute path that exists', async () => {
    // Slow zshrc files can push shell-based resolution past Bun's default 5s.

    const bin = await resolveAgentsBin();
    expect(bin.startsWith('/')).toBe(true);
    const fs = await import('fs');
    expect(fs.existsSync(bin)).toBe(true);
    expect(fs.statSync(bin).isFile()).toBe(true);
  });

  test('runAgents forwards nested subcommand arguments to the installed CLI', async () => {
    const { stdout } = await runAgents('cloud run --help', { timeout: 5_000 });
    expect(stdout).toContain('Usage: agents cloud run');
    expect(stdout).toContain('--provider');
    expect(stdout).toContain('--repo');
  });

  test('runCliArgs resolves the standalone sessions CLI the same way as agents', async () => {
    const { stdout } = await runCliArgs('sessions', ['--version'], { timeout: 5_000 });
    expect(/\d+\.\d+\.\d+/.test(stdout)).toBe(true);
  });

  // A stale homebrew node must never shadow the nvm node the CLI was built for.
  test('bootstrapPath puts the newest nvm node, by version number, ahead of the binary dir and homebrew', () => {
    const home = mkdtempSync(join(tmpdir(), 'agi-ext-nvm-'));
    try {
      for (const v of ['v9.1.0', 'v22.9.0', 'v22.11.0']) mkdirSync(join(home, '.nvm', 'versions', 'node', v), { recursive: true });
      const out = execFileSync(process.execPath, ['-e',
        `console.log(require(${JSON.stringify(join(import.meta.dir, 'agentsBin.ts'))}).bootstrapPath('/opt/homebrew/bin/agents'))`,
      ], { env: { HOME: home, PATH: '/usr/bin:/bin:/inherited' }, encoding: 'utf8' });
      expect(out.trim().split(':')).toEqual([
        join(home, '.nvm', 'versions', 'node', 'v22.11.0', 'bin'), '/opt/homebrew/bin', join(home, '.agents', 'shims'),
        '/usr/local/bin', '/usr/bin', '/bin', '/inherited',
      ]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});
