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

  test('slots saved with a model are replaced once by the defaults; agent-only slots are kept', () => {
    const old = { slots: { '1': { agent: 'claude', modelAlias: 'opus', label: 'Claude Opus', model: 'claude-opus-4-7' }, '4': { agent: 'opencode' } } } as unknown as QuickLaunchConfig;
    expect(migrateModelQuickLaunch(old)).toBe(true);
    expect(old).toEqual(defaultQuickLaunch());
    const mine: QuickLaunchConfig = { slots: { '1': { agent: 'codex', runOn: 'balanced' } } };
    expect(migrateModelQuickLaunch(mine)).toBe(false);
    expect(mine.slots?.['1']).toEqual({ agent: 'codex', runOn: 'balanced' });
  });
});
