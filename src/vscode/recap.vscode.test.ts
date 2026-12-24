import { describe, test, expect } from 'bun:test';
import {
  buildRecapArgv,
  buildRecapPrompt,
  recapSidecarPath,
  transcriptPathOf,
} from './recap.vscode';

test('the recap lands beside the transcript, whatever its extension', () => {
  expect(recapSidecarPath('/foo/bar/abc-123.jsonl')).toBe('/foo/bar/abc-123.recap.md');
  expect(recapSidecarPath('/foo/bar/sessdir')).toBe('/foo/bar/sessdir.recap.md');
});

test('the recap is one headless, read-only run on the session\'s own version, in its workspace', () => {
  const prompt = buildRecapPrompt('/abs/path.jsonl');
  expect(prompt).toContain('/abs/path.jsonl');
  expect(buildRecapArgv('claude', '2.1.140', '/work', prompt)).toEqual(
    ['run', 'claude@2.1.140', '--mode', 'plan', '--headless', '--quiet', '--cwd', '/work', prompt]);
  expect(buildRecapArgv('codex', undefined, '/work', prompt)[1]).toBe('codex');
});

describe('transcriptPathOf', () => {
  const id = '6d4836c1-119c-4e1e-a893-e01ae6250516';
  const file = `/home/me/.claude/projects/-home-me-repo/${id}.jsonl`;

  test('reads the file the session index records for that id', () => {
    const out = JSON.stringify([{ id, shortId: '6d4836c1', agent: 'claude', filePath: file, messageCount: 42 }]);
    expect(transcriptPathOf(out, id)).toBe(file);
  });

  test('an unknown id (the CLI prints []) or another session has no transcript', () => {
    expect(transcriptPathOf('[]', id)).toBeUndefined();
    expect(transcriptPathOf(JSON.stringify([{ id: 'other', filePath: '/x.jsonl' }]), id)).toBeUndefined();
  });
});
