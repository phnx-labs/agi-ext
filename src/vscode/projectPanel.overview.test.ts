// The right sidebar's overview through the REAL registered panel: it draws the front tab's card
// in a folder no project maps to, and a Settings > Cards change from the AGI page redraws it at
// once (the overview is its own page, so nothing else would until the next stream fact).

import { afterAll, expect, mock, test } from 'bun:test';
import { vscodeDouble } from '../testing/vscodeDouble';

type Provider = { resolveWebviewView(view: unknown): void };
const providers = new Map<string, Provider>();
const noop = { dispose() { /* noop */ } };
const win: { activeTerminal: unknown; terminals: unknown[] } = { activeTerminal: undefined, terminals: [] };
mock.module('vscode', () => vscodeDouble({
  window: Object.assign(win, {
    registerWebviewViewProvider: (id: string, p: Provider) => { providers.set(id, p); return noop; },
    registerWebviewPanelSerializer: () => noop,
    onDidChangeActiveTerminal: () => noop,
    showErrorMessage: () => Promise.resolve(undefined),
    tabGroups: { all: [], onDidChangeTabs: () => noop, onDidChangeTabGroups: () => noop },
  }),
  workspace: { workspaceFolders: undefined, getConfiguration: () => ({ get: (_k: string, d?: unknown) => d, inspect: () => undefined, update: () => Promise.resolve() }) },
  commands: { registerCommand: () => noop, executeCommand: () => Promise.resolve(undefined) },
  env: { appName: 'VSCodium' },
  Uri: { joinPath: () => ({ toString: () => '' }), file: (p: string) => ({ fsPath: p, toString: () => p }) },
}));

const { registerProjectPanel } = await import('./projectPanel.vscode');
const terminals = await import('./terminals.vscode');
const { sessionPresentationStore } = await import('../core/sessionPresentationStore');
const { getDefaultSettings } = await import('../core/settings');
const { sessionStreamDemand } = await import('../monitor/sessionDemand');

const memento = () => { const m = new Map<string, unknown>(); return { get: (k: string, d?: unknown) => (m.has(k) ? m.get(k) : d), update: (k: string, v: unknown) => { m.set(k, v); return Promise.resolve(); } }; };
const globalState = memento();
globalState.update('agentSettings', getDefaultSettings());
registerProjectPanel({ subscriptions: [], globalState, workspaceState: memento(), extensionUri: { fsPath: '/ext' }, extensionPath: '/ext' } as never);

const page = (visible: boolean) => {
  let send: (msg: unknown) => void = () => undefined;
  let disposed: () => void = () => undefined;
  const posted: { type: string; html?: string }[] = [];
  return {
    posted, send: (m: unknown) => send(m), dispose: () => disposed(),
    view: {
      visible, show() { /* noop */ },
      webview: {
        options: {}, html: '', cspSource: 'vscode-webview:', asWebviewUri: (u: unknown) => u,
        onDidReceiveMessage: (cb: (m: unknown) => void) => { send = cb; return noop; },
        postMessage: (m: { type: string; html?: string }) => { posted.push(m); return Promise.resolve(true); },
      },
      onDidChangeVisibility: () => noop,
      onDidDispose: (cb: () => void) => { disposed = cb; return noop; },
    },
  };
};

const now = Date.now();
sessionPresentationStore.apply({
  v: 1, type: 'reset', streamId: 'overview', sequence: 1, capturedAt: now, scope: 'zion',
  agents: [{
    rowKey: 'c', sourceDevice: 'zion', machine: 'zion', sessionId: 'claude-1', kind: 'claude', startedAtMs: now - 3_600_000, status: 'idle', title: 'Collaboration flow',
    activityHistogram: { startMs: now - 3_600_000, endMs: now, buckets: [{ tools: 3, failed: 0, blocked: 0 }, { tools: 1, failed: 1, blocked: 0 }], userAtMs: [now - 1_800_000] },
  }],
  attention: [],
} as never);
const tab = { name: 'CC - one', processId: Promise.resolve(921), exitStatus: undefined, creationOptions: {}, show() { /* noop */ }, sendText() { /* noop */ } };
terminals.register(tab as never, 'CC-one', { title: 'Claude', prefix: 'CC', icon: 'claude.png', commandId: 'agents.newClaude' } as never, 921);
terminals.getById('CC-one')!.sessionId = 'claude-1';
win.terminals = [tab];
win.activeTerminal = tab;

const panel = page(false);
providers.get('agentsProject.panel')!.resolveWebviewView(panel.view);
const overview = page(true);
providers.get('agentsPanel.terminal')!.resolveWebviewView(overview.view);
// The views go away as VS Code disposes them, so no stream demand outlives this file.
afterAll(() => { overview.dispose(); panel.dispose(); });
const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));
const lastHtml = () => [...overview.posted].reverse().find((m) => m.type === 'html')?.html ?? '';

test('with no project for this folder, the overview is the front tab\'s card', async () => {
  overview.send({ type: 'ready' });
  await settle(100);
  expect(lastHtml()).toContain('<div class="front-pin">');
  expect(lastHtml()).toContain('data-session="claude-1"');
  expect(lastHtml()).not.toContain('No project found');
});

test('turning on Settings > Activity bar on the overview redraws the overview at once, and off takes it away', async () => {
  expect(lastHtml()).toContain('<div class="fc-bar"></div>');
  panel.send({ type: 'setting', key: 'cards.activityBar', value: true });
  await settle(150);
  expect(lastHtml()).toContain('<div class="fc-bar"><div class="seek"');
  panel.send({ type: 'setting', key: 'cards.activityBar', value: false });
  await settle(150);
  expect(lastHtml()).toContain('<div class="fc-bar"></div>');
});

test('once the views are disposed, this window demands no stream', () => {
  overview.dispose(); panel.dispose();
  expect(sessionStreamDemand.demand).toBe(false);
});
