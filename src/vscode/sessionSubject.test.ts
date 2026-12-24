// The selected session (src/vscode/sessionSubject.vscode.ts). Two triggers, LAST WINS:
//   the front tab changes              -> followFrontTerminal (the Project panel calls it)
//   a Project panel session is clicked -> setSubjectFromProject
// The subject is presentation state only, so the assertions are about which session it
// resolves to, never about anything persisted.

import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { vscodeDouble } from '../testing/vscodeDouble';

const win: {
  activeTerminal: unknown;
  terminals: unknown[];
  onDidChangeActiveTerminal: (cb: () => void) => { dispose(): void };
  tabGroups: unknown;
  onDidCloseTerminal: (cb: () => void) => { dispose(): void };
  onDidOpenTerminal: (cb: () => void) => { dispose(): void };
  registerWebviewViewProvider: (id: string, provider: unknown, opts?: unknown) => { dispose(): void };
  registerWebviewPanelSerializer: () => { dispose(): void };
  createOutputChannel: (name: string) => unknown;
} = {
  activeTerminal: undefined,
  terminals: [],
  onDidChangeActiveTerminal: () => ({ dispose() { /* noop */ } }),
  tabGroups: { all: [], activeTabGroup: undefined, onDidChangeTabs: () => ({ dispose() { /* noop */ } }), onDidChangeTabGroups: () => ({ dispose() { /* noop */ } }) },
  onDidCloseTerminal: () => ({ dispose() { /* noop */ } }),
  onDidOpenTerminal: () => ({ dispose() { /* noop */ } }),
  registerWebviewViewProvider: () => ({ dispose() { /* noop */ } }),
  registerWebviewPanelSerializer: () => ({ dispose() { /* noop */ } }),
  createOutputChannel: () => ({ appendLine() { /* noop */ }, dispose() { /* noop */ } }),
};

/** Commands the panel ran, and the notifications it showed. */
const commandCalls: unknown[][] = [];
const notices: string[] = [];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(win as any).showInformationMessage = (m: string) => { notices.push(m); return Promise.resolve(undefined); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(win as any).showWarningMessage = (m: string) => { notices.push(m); return Promise.resolve(undefined); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(win as any).showErrorMessage = (m: string) => { notices.push(m); return Promise.resolve(undefined); };


mock.module('vscode', () => vscodeDouble({
  window: win,
  workspace: { workspaceFolders: undefined, getConfiguration: () => ({ get: (_key: string, fallback?: unknown) => fallback }), createFileSystemWatcher: () => ({
    onDidChange() { /* noop */ }, onDidCreate() { /* noop */ }, onDidDelete() { /* noop */ }, dispose() { /* noop */ },
  }) },
  commands: {
    registerCommand: () => ({ dispose() { /* noop */ } }),
    executeCommand: (...args: unknown[]) => {
      commandCalls.push(args);
      return Promise.resolve(args[0] === 'agents.resumeSession'
        ? { status: 'opened', terminalId: null, reason: '→ VSCodium window "svatlas", new tab "CC - Merge guard"' }
        : undefined);
    },
  },
  Uri: { joinPath: () => ({ toString: () => '' }), file: (p: string) => ({ fsPath: p }), parse: (p: string) => ({ toString: () => p }) },
  RelativePattern: class { constructor(public base: unknown, public pattern: string) {} },
  EventEmitter: class { fire() { /* noop */ } event = () => ({ dispose() { /* noop */ } }); },
}));

const terminals = await import('./terminals.vscode');
const panel = await import('./sessionSubject.vscode');
const { sessionPresentationStore } = await import('../core/sessionPresentationStore');
const { planSessionStreamRebinds } = await import('../core/sessionIdHydrate');
const { formatAgentStatusBarText } = await import('../core/statusIdentity');

const CLAUDE_CONFIG = { title: 'Claude', prefix: 'CC', icon: 'claude.png', commandId: 'agents.newClaude' };

let pidSeq = 500;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function agentTab(id: string, sessionId: string, host?: string): any {
  const terminal = { name: id, processId: Promise.resolve(++pidSeq), exitStatus: undefined, creationOptions: {}, show() { /* noop */ } };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  terminals.register(terminal as any, id, CLAUDE_CONFIG as any, pidSeq);
  const entry = terminals.getById(id);
  if (entry) {
    entry.sessionId = sessionId;
    entry.agentType = 'claude';
    if (host) entry.host = host;
  }
  return terminal;
}

describe('sidebar subject — last of { focused terminal, clicked Project panel session }', () => {
  beforeEach(() => {
    panel.clearSubject();
    sessionPresentationStore.clear();
    win.activeTerminal = undefined;
  });

  test('a shell in front clears the subject, so the sidebar names the shell instead of the last session', () => {
    const a = agentTab('CC-subject-shell-a', 'session-shell-a');
    const sh = { name: 'SH', processId: Promise.resolve(++pidSeq), exitStatus: undefined, creationOptions: {}, show() { /* noop */ } };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    terminals.register(sh as any, 'SH-subject', { title: 'Shell', prefix: 'sh', icon: 'agents.png', commandId: 'agents.newShell' } as any, ++pidSeq);
    win.activeTerminal = a;
    panel.followFrontTerminal();
    expect(panel.currentSubject()?.sessionId).toBe('session-shell-a');
    win.activeTerminal = sh;
    panel.followFrontTerminal();
    expect(panel.currentSubject()).toBeUndefined();
    // Back to the agent: it is the subject again.
    win.activeTerminal = a;
    panel.followFrontTerminal();
    expect(panel.currentSubject()?.sessionId).toBe('session-shell-a');
  });

  test('two A tabs keep the focused terminal subject on its exact tab when that tab rebinds to B', () => {
    const sessionA = '11111111-1111-4111-8111-111111111111';
    const sessionB = '22222222-2222-4222-8222-222222222222';
    const tabId = 'CC-subject-reused';
    const terminal = agentTab(tabId, sessionA, 'worker');
    agentTab('CC-subject-other-a', sessionA, 'worker');
    win.activeTerminal = terminal;
    panel.followFrontTerminal();
    expect(panel.currentSubject()?.sessionId).toBe(sessionA);

    const observerTerminals = [{ device: 'desktop', terminalId: tabId }];
    sessionPresentationStore.apply({
      v: 1,
      type: 'reset',
      streamId: 'rebind', sequence: 1, capturedAt: 100, scope: 'worker', attention: [],
      agents: [{ rowKey: 'a', sourceDevice: 'worker', machine: 'worker', sessionId: sessionA, startedAtMs: 100, observerTerminals }],
    });
    const entry = terminals.getById(tabId)!;
    const tabs = () => terminals.getAllTerminals()
      .filter((candidate) => candidate.id === tabId || candidate.id === 'CC-subject-other-a')
      .map((candidate) => ({ id: candidate.id, host: candidate.host, sessionId: candidate.sessionId }));

    // B appears before A has left the live projection. The stream join is
    // ambiguous, so the registry and both consumers remain on A.
    sessionPresentationStore.apply({
      v: 1, type: 'agent.upsert', streamId: 'rebind', sequence: 2, capturedAt: 200, scope: 'worker', rowKey: 'b',
      agent: { rowKey: 'b', sourceDevice: 'worker', machine: 'worker', sessionId: sessionB, startedAtMs: 200, observerTerminals },
    });
    expect(planSessionStreamRebinds(tabs(), 'desktop', { localHostname: 'desktop' })).toEqual([]);
    expect(panel.currentSubject()?.sessionId).toBe(sessionA);

    // Removing live A makes B the sole owner. Applying that plan to T1 must
    // update the sidebar via T1's identity even though T2 still carries A.
    sessionPresentationStore.apply({
      v: 1, type: 'agent.remove', streamId: 'rebind', sequence: 3, capturedAt: 300, scope: 'worker', rowKey: 'a',
    });
    const plan = planSessionStreamRebinds(
      tabs(),
      'desktop',
      { localHostname: 'desktop' },
    );
    expect(plan).toEqual([{ id: tabId, canonicalId: sessionB }]);
    terminals.setSessionId(terminal, plan[0]!.canonicalId);

    // No second focus event: the same registry entry now drives both consumers.
    expect(panel.currentSubject()).toEqual({
      sessionId: sessionB, source: 'terminal', hasTerminal: true,
    });
    expect(formatAgentStatusBarText('Claude', undefined, undefined, null, entry.sessionId))
      .toContain(sessionB.slice(0, 8));

    // The historical A row cannot reclaim the terminal.
    sessionPresentationStore.apply({
      v: 1,
      type: 'agent.upsert',
      streamId: 'rebind', sequence: 4, capturedAt: 400, scope: 'worker', rowKey: 'a',
      agent: {
        rowKey: 'a', sourceDevice: 'worker', machine: 'worker', sessionId: sessionA,
        previous: true, startedAtMs: 100, observerTerminals,
      },
    });
    expect(planSessionStreamRebinds(
      tabs(),
      'desktop',
      { localHostname: 'desktop' },
    )).toEqual([]);
    expect(panel.currentSubject()?.sessionId).toBe(sessionB);
    const status = formatAgentStatusBarText('Claude', undefined, undefined, null, entry.sessionId);
    expect(status).toContain(sessionB.slice(0, 8));
    expect(status).not.toContain(sessionA.slice(0, 8));

    // Project panel selection is session-sourced, not terminal-sourced, so selecting A
    // deliberately remains on A and resolves to the other A tab.
    panel.setSubjectFromProject(sessionA);
    expect(panel.currentSubject()).toEqual({
      sessionId: sessionA, source: 'project', hasTerminal: true,
    });
  });

  test('a Codex tab with no session id yet takes the subject, and a manual id shows through it', () => {
    const claude = agentTab('CC-subject-before-codex', 'session-claude');
    const codex = agentTab('CX-subject-codex', '');
    terminals.getById('CX-subject-codex')!.sessionId = undefined;
    win.activeTerminal = claude;
    panel.followFrontTerminal();
    expect(panel.currentSubject()?.sessionId).toBe('session-claude');

    // Codex mints its id after launch, so the focused tab has none yet. The
    // sidebar must follow focus to it instead of keeping the Claude session.
    win.activeTerminal = codex;
    panel.followFrontTerminal();
    expect(panel.currentSubject()).toEqual({
      sessionId: '', source: 'terminal', hasTerminal: true,
    });

    // agents.setSessionId stamps the id on that tab; the next refresh renders it.
    terminals.setSessionId(codex, 'session-codex', true);
    expect(panel.currentSubject()).toEqual({
      sessionId: 'session-codex', source: 'terminal', hasTerminal: true,
    });
  });

  test('a Project panel click wins over the focused terminal', () => {
    const a = agentTab('CC-subject-b', 'session-b');
    win.activeTerminal = a;
    panel.followFrontTerminal();
    expect(panel.currentSubject()?.sessionId).toBe('session-b');

    // The user clicks a DIFFERENT session in the Project panel — one with no tab here.
    panel.setSubjectFromProject('session-remote', 'yosemite-m2');

    expect(panel.currentSubject()).toEqual({
      sessionId: 'session-remote', host: 'yosemite-m2', source: 'project', hasTerminal: false,
    });
    // The terminal is still the focused one; the subject just isn't it any more.
    expect(win.activeTerminal).toBe(a);
  });

  test('focusing a terminal again wins back over the Project panel selection', () => {
    const a = agentTab('CC-subject-c', 'session-c');
    panel.setSubjectFromProject('session-remote', 'yosemite-m2');
    expect(panel.currentSubject()?.source).toBe('project');

    win.activeTerminal = a;
    panel.followFrontTerminal();

    expect(panel.currentSubject()).toEqual({
      sessionId: 'session-c', source: 'terminal', hasTerminal: true,
    });
  });

  test('a terminal subject whose tab is gone falls back to whatever is focused', () => {
    const a = agentTab('CC-subject-e', 'session-e');
    const b = agentTab('CC-subject-f', 'session-f');
    win.activeTerminal = a;
    panel.followFrontTerminal();
    expect(panel.currentSubject()?.sessionId).toBe('session-e');

    // The subject's tab closes and focus moves to the other tab. The panel must
    // NOT pin a dead tab.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    terminals.unregister(a as any);
    win.activeTerminal = b;

    expect(panel.currentSubject()).toEqual({
      sessionId: 'session-f', source: 'terminal', hasTerminal: true,
    });
  });
});
