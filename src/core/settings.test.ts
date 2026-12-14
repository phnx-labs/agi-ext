import { describe, test, expect } from 'bun:test';
import {
  getDefaultSettings,
  hasLoginEnabled,
  defaultQuickLaunch,
  DEFAULT_QUICK_LAUNCH_AGENTS,
  migrateModelQuickLaunch,
  QuickLaunchConfig,
} from './settings';
import { PICKABLE_AGENTS } from './panelSettings';

describe('hasLoginEnabled', () => {
  test('is true once a built-in or custom agent has login on', () => {
    const settings = getDefaultSettings();
    expect(hasLoginEnabled(settings)).toBe(false);
    settings.custom.push({ name: 'Custom', command: 'custom-cli', login: false, instances: 1 });
    expect(hasLoginEnabled(settings)).toBe(false);
    settings.custom[0]!.login = true;
    expect(hasLoginEnabled(settings)).toBe(true);
    const codex = getDefaultSettings();
    codex.builtIn.codex.login = true;
    expect(hasLoginEnabled(codex)).toBe(true);
  });
});

describe('quick launch', () => {
  test('⌘⇧1..8 default to each agent in picker order, with no model (owner, 2026-12-14)', () => {
    expect(DEFAULT_QUICK_LAUNCH_AGENTS).toEqual(PICKABLE_AGENTS.map((a) => a.key) as unknown as typeof DEFAULT_QUICK_LAUNCH_AGENTS);
    expect(defaultQuickLaunch().slots?.['1']).toEqual({ agent: 'claude' });
    expect(defaultQuickLaunch().slots?.['2']).toEqual({ agent: 'codex' });
  });

  test('slots saved with a model drop it once, keeping agent and machine; old defaults and unknown agents take the new default', () => {
    // The owner's zion slots on 2026-12-14, plus a custom slot with a machine and a ninth slot.
    const old = { slots: {
      '1': { agent: 'claude', modelAlias: 'opus', label: 'Claude Opus', model: 'claude-opus-4-7' },
      '2': { agent: 'claude', modelAlias: 'haiku', label: 'Claude Haiku', model: 'claude-haiku-4-5-20251001' },
      '3': { agent: 'gemini', mode: 'edit' },
      '4': { agent: 'opencode' },
      '5': { agent: 'codex', runOn: 'balanced', balancePool: ['m1'], model: 'x' },
      '9': { agent: 'kimi', extraFlags: '--fast' },
      '0': null,
    } } as unknown as QuickLaunchConfig;
    expect(migrateModelQuickLaunch(old)).toBe(true);
    expect(old.slots).toEqual({
      '1': { agent: 'claude' }, '2': { agent: 'codex' }, '3': { agent: 'opencode' }, '4': { agent: 'opencode' },
      '5': { agent: 'codex', runOn: 'balanced', balancePool: ['m1'] }, '9': { agent: 'kimi' },
    });
    expect(migrateModelQuickLaunch(old)).toBe(false);
  });
});
