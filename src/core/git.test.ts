import { describe, expect, test } from 'bun:test';
import {
  buildCommitPrompt,
  formatChangeStatus,
  parseIgnorePatterns,
  shouldIgnoreFile
} from './git';
import manifest from '../../package.json';

describe('ignore patterns', () => {
  test('parseIgnorePatterns splits on commas, trimming and dropping empties', () => {
    expect(parseIgnorePatterns('')).toEqual([]);
    expect(parseIgnorePatterns('  node_modules  ,,dist,')).toEqual(['node_modules', 'dist']);
  });

  test('shouldIgnoreFile matches *.ext by suffix and a name by whole path segments', () => {
    const { default: shipped } = manifest.contributes.configuration.properties['agents.ignoreFiles'];
    const patterns = parseIgnorePatterns(shipped);
    for (const file of ['node_modules/pkg/index.js', 'ui/dist/out.js', 'bun.lock', 'package-lock.json', 'Cargo.lock']) expect(shouldIgnoreFile(file, patterns)).toBe(true);
    for (const file of ['src/main.ts', '.github/workflows/ci.yml', '.gitignore', 'scripts/build.sh', 'src/outline.ts']) expect(shouldIgnoreFile(file, patterns)).toBe(false);
    expect(shouldIgnoreFile('src/gen/a.ts', ['src/gen/'])).toBe(true);
  });
});

test('formatChangeStatus names the staging side and the change kind, by the git API index and working-tree codes', () => {
  expect([0, 1, 2, 3].map((s) => formatChangeStatus(s, true))).toEqual(['Staged Modified', 'Staged New', 'Staged Deleted', 'Staged Changed']);
  expect([5, 6, 7].map((s) => formatChangeStatus(s, false))).toEqual(['Unstaged Modified', 'Unstaged Deleted', 'Unstaged New']);
});

describe('buildCommitPrompt', () => {
  test('states the format, then status, diff and style examples in that order', () => {
    const prompt = buildCommitPrompt('Staged Modified: src/auth.ts', '+export function login() {}', ['feat: add authentication']);
    expect(prompt).toMatch(/^Write ONE conventional-commit message/);
    expect(prompt).toContain('- feat: add authentication');
    expect(prompt.indexOf('Format:')).toBeLessThan(prompt.indexOf('Git status:'));
    expect(prompt.indexOf('Git status:')).toBeLessThan(prompt.indexOf('Diff preview:'));
    expect(prompt.indexOf('Diff preview:')).toBeLessThan(prompt.indexOf('Style examples'));
  });

  test('leaves out the diff and examples sections when there are none', () => {
    const prompt = buildCommitPrompt('Modified: file.ts', '', []);
    expect(prompt).not.toContain('Diff preview:');
    expect(prompt).not.toContain('Style examples');
  });
});
