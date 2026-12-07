import { describe, test, expect } from 'bun:test';
import { parseFrontmatter, reattachFrontmatter } from './frontmatter';

describe('parseFrontmatter', () => {
  test('parses YAML frontmatter from real SKILL.md shape', () => {
    const input = `---
name: secrets
description: "Manage named bundles of environment variables backed by macOS Keychain."
argument-hint: "[list|view|create]"
allowed-tools: Bash(secrets*)
user-invocable: true
---

# Secrets Skill

Body here.
`;
    const result = parseFrontmatter(input);
    expect(result.data.name).toBe('secrets');
    expect(result.data['user-invocable']).toBe(true);
    expect(result.body.trim().startsWith('# Secrets Skill')).toBe(true);
    expect(result.body).not.toContain('---');
    expect(result.body).not.toContain('description:');
  });

  test('returns no frontmatter when string has no leading ---', () => {
    const result = parseFrontmatter('# Just a heading\n\nBody.');
    expect(result.header).toBe('');
    expect(result.body).toBe('# Just a heading\n\nBody.');
    expect(result.data).toEqual({});
  });

  test('malformed YAML and text between two horizontal rules stay in the body', () => {
    for (const raw of ['---\na: [1\n---\nbody', '---\n\nA rule, then text\n\n---\n\nmore', '---\n\n# A heading\n\n---\n\nmore', '---\n\n---\n\nmore']) {
      expect(parseFrontmatter(raw)).toEqual({ data: {}, header: '', body: raw });
    }
  });

  // The Reader is a webview: the parser it had needed Node's Buffer, so it threw on every
  // document there and the YAML was shown, then saved, as body text.
  test('needs nothing a webview does not have', () => {
    const { Buffer } = globalThis;
    try {
      Reflect.deleteProperty(globalThis, 'Buffer');
      expect(parseFrontmatter('---\ntitle: x\n---\n\nbody\n')).toEqual({ data: { title: 'x' }, header: '---\ntitle: x\n---\n\n', body: 'body\n' });
    } finally {
      globalThis.Buffer = Buffer;
    }
  });
});

describe('reattachFrontmatter', () => {
  test('an edit to the body leaves the frontmatter exactly as written: comments, dates, quotes, line endings', () => {
    for (const header of ['---\n# owner: me\ndate: 2026-01-02\nname: "x"\n---\n\n', '---\r\nname: x\r\n---\r\n']) {
      const doc = parseFrontmatter(header + 'old\n');
      expect(reattachFrontmatter(doc.header, 'new\n')).toBe(header + 'new\n');
    }
  });

  test('a document that is only frontmatter takes its first body on its own line', () => {
    expect(reattachFrontmatter(parseFrontmatter('---\nname: x\n---').header, 'first')).toBe('---\nname: x\n---\nfirst\n');
  });

  test('returns body unchanged when no frontmatter present', () => {
    expect(reattachFrontmatter('', '# Just body')).toBe('# Just body');
  });
});
