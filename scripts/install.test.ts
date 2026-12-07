import { expect, test } from 'bun:test';
import { spawnSync } from 'child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';

// RUSH-1584: run from another folder, install.sh lost activate.sh after its cd, and a clean
// worktree had no UI dependencies to build with. The real script runs in a copied tree; the
// tools it calls only record how they were called.
test('a clean checkout, installed from another folder, installs both dependency sets, builds, installs and activates', () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'agi-ext-install-')));
  try {
    const repo = join(root, 'repo');
    const log = join(root, 'log');
    const tool = (file: string, body: string) => {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `#!/bin/bash\n${body}\n`);
      chmodSync(file, 0o755);
    };
    const record = (name: string) => `echo "${name} $* @$PWD" >> '${log}'`;
    mkdirSync(join(repo, 'ui'), { recursive: true });
    tool(join(root, 'bin', 'bun'), record('bun'));
    tool(join(root, 'bin', 'codium'), `[ "$1" = --list-extensions ] || ${record('codium')}`);
    // The Cursor agent CLI shares the editor's name and knows no --list-extensions.
    tool(join(root, 'bin', 'cursor'), `[ "$1" = --list-extensions ] && exit 1; ${record('cursor')}`);
    tool(join(repo, 'scripts', 'build.sh'), `${record('build')}; mkdir -p dist; touch "dist/swarm-ext-$1.vsix"`);
    tool(join(repo, 'scripts', 'activate.sh'), record('activate'));
    copyFileSync(join(import.meta.dir, 'install.sh'), join(repo, 'scripts', 'install.sh'));

    const run = spawnSync('/bin/bash', ['repo/scripts/install.sh', '1.2.3'], { cwd: root, env: { PATH: `${join(root, 'bin')}:/usr/bin:/bin` }, encoding: 'utf8' });

    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    expect(existsSync(log) && readFileSync(log, 'utf8').trim().split('\n')).toEqual([
      `bun install @${repo}`,
      `bun install @${join(repo, 'ui')}`,
      `build 1.2.3 @${repo}`,
      `codium --install-extension dist/swarm-ext-1.2.3.vsix --force @${repo}`,
      `activate swarmify.swarm-ext @${repo}`,
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
