import { expect, test } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';

const pkg = JSON.parse(fs.readFileSync(path.join(import.meta.dir, '..', '..', 'package.json'), 'utf8'));

// Owner, 2026-12-10: the Lead's mic started while dictating, since a dictation app's Option key
// met a space as ⌥Space. Talking to the Lead ships with no key; its 🎤 and Settings > Shortcuts remain.
test('no default key starts the Lead microphone', () => {
  expect(pkg.contributes.keybindings.filter((k: { command: string }) => k.command === 'agents.lead.talk')).toEqual([]);
  expect(pkg.contributes.keybindings.filter((k: { key: string; mac?: string }) => k.key === 'alt+space' || k.mac === 'alt+space')).toEqual([]);
});

