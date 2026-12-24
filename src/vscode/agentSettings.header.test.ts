// The header saved before the Lead tab shows the Lead once (owner, 2026-12-19: "I don't need these
// linear or pull requests icons ... after the terminal icon ... the lead icon"), and never again.

import { expect, mock, test } from 'bun:test';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble({
  workspace: { getConfiguration: () => ({ get: (_k: string, d?: unknown) => d }) },
}));

const { getSettings } = await import('./agentSettings.vscode');
const { getDefaultSettings } = await import('../core/settings');

const memento = () => { const m = new Map<string, unknown>(); return { get: (k: string, d?: unknown) => (m.has(k) ? m.get(k) : d), update: (k: string, v: unknown) => { m.set(k, v); return Promise.resolve(); } }; };
const contextWith = (saved?: object) => {
  const globalState = memento();
  if (saved) globalState.update('agentSettings', saved);
  return { globalState } as never;
};
const old = { lead: false, prs: true, tickets: true, search: false, sort: false, pick: false };

test('a header saved before the Lead tab gets the Lead and loses Pull requests and Issues, once', () => {
  const context = contextWith({ ...getDefaultSettings(), header: old });
  expect(getSettings(context).header).toEqual({ ...old, lead: true, prs: false, tickets: false });
  // The person turns Pull requests back on: it stays on.
  const s = getSettings(context);
  (context as { globalState: ReturnType<typeof memento> }).globalState.update('agentSettings', { ...s, header: { ...s.header, prs: true } });
  expect(getSettings(context).header?.prs).toBe(true);
});

test('on a fresh install the first header change is kept', () => {
  const context = contextWith();
  getSettings(context);
  (context as { globalState: ReturnType<typeof memento> }).globalState.update('agentSettings', { ...getDefaultSettings(), header: { prs: true } });
  expect(getSettings(context).header?.prs).toBe(true);
});
