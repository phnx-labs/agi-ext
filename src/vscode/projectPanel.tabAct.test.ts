// ⋯ > Send to background and Fork with a recap through the REAL registered panel (owner,
// 2026-12-11 11:42 PM): each runs the agent tab's own command on the card's tab, which comes to
// the front first, and never on another agent's tab when the card's tab does not.

import { expect, mock, test } from 'bun:test';
import { vscodeDouble } from '../testing/vscodeDouble';

let provider: { resolveWebviewView(view: unknown): void } | undefined;
const noop = { dispose() { /* noop */ } };
let active: unknown;
let onActive: ((t: unknown) => void) | undefined;
const ran: { command: string; active: unknown }[] = [];
mock.module('vscode', () => vscodeDouble({
  window: {
    registerWebviewViewProvider: (id: string, p: typeof provider) => { if (id === 'agentsProject.panel') provider = p; return noop; },
    registerWebviewPanelSerializer: () => noop,
    get activeTerminal() { return active; },
    onDidChangeActiveTerminal: (cb: (t: unknown) => void) => { onActive = cb; return noop; },
    showErrorMessage: () => Promise.resolve(undefined),
    tabGroups: { all: [], onDidChangeTabs: () => noop, onDidChangeTabGroups: () => noop },
  },
  workspace: { workspaceFolders: undefined },
  commands: { registerCommand: () => noop, executeCommand: (command: string) => { ran.push({ command, active }); return Promise.resolve(undefined); } },
  env: { appName: 'VSCodium' },
  Uri: { joinPath: () => ({ toString: () => '' }), file: (p: string) => ({ fsPath: p, toString: () => p }) },
}));

const { registerProjectPanel } = await import('./projectPanel.vscode');
const terminals = await import('./terminals.vscode');
const { getDefaultSettings } = await import('../core/settings');

const memento = () => { const m = new Map<string, unknown>(); return { get: (k: string, d?: unknown) => (m.has(k) ? m.get(k) : d), update: (k: string, v: unknown) => { m.set(k, v); return Promise.resolve(); } }; };
const globalState = memento();
globalState.update('agentSettings', getDefaultSettings());
registerProjectPanel({ subscriptions: [], globalState, workspaceState: memento(), extensionUri: { fsPath: '/ext' }, extensionPath: '/ext' } as never);

let send: (msg: unknown) => void = () => undefined;
provider!.resolveWebviewView({
  visible: false,
  webview: {
    options: {}, html: '', cspSource: 'vscode-webview:', asWebviewUri: (u: unknown) => u,
    onDidReceiveMessage: (cb: (m: unknown) => void) => { send = cb; return noop; },
    postMessage: () => Promise.resolve(true),
  },
  onDidChangeVisibility: () => noop,
  onDidDispose: () => noop,
});

// `comes`: whether showing the tab makes it the active terminal, as VS Code reports through its event.
let comes = true;
const tab = (name: string, pid: number) => {
  const t = { name, processId: Promise.resolve(pid), exitStatus: undefined, creationOptions: {}, sendText() { /* noop */ }, show() { if (comes) setTimeout(() => { active = t; onActive?.(t); }, 10); } };
  return t;
};
const card = tab('CC - card', process.pid);
const other = tab('CC - other', process.pid);
terminals.register(card as never, 'CC-card', { title: 'Claude', prefix: 'CC', icon: 'claude.png', commandId: 'agents.newClaude' } as never, process.pid);
terminals.getById('CC-card')!.sessionId = 'card-1';
terminals.register(other as never, 'CC-other', { title: 'Claude', prefix: 'CC', icon: 'claude.png', commandId: 'agents.newClaude' } as never, process.pid);
terminals.getById('CC-other')!.sessionId = 'other-1';

const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("each runs its command once the card's tab is the active terminal", async () => {
  for (const [act, command] of [['detach', 'agents.detach'], ['fork', 'agents.forkCurrentSession']]) {
    active = other; ran.length = 0;
    send({ type: 'tabAct', sessionId: 'card-1', act });
    await settle(200);
    expect(ran).toEqual([{ command, active: card }]);
  }
});

test('a card whose tab is already in front runs at once', async () => {
  active = card; ran.length = 0;
  send({ type: 'tabAct', sessionId: 'card-1', act: 'detach' });
  await settle(50);
  expect(ran).toEqual([{ command: 'agents.detach', active: card }]);
});

test("a tab that never comes to the front runs nothing, so another agent's tab is never sent or forked", async () => {
  comes = false; active = other; ran.length = 0;
  send({ type: 'tabAct', sessionId: 'card-1', act: 'detach' });
  await settle(1300);
  expect(ran.filter((r) => r.command === 'agents.detach')).toEqual([]);
  comes = true;
});
