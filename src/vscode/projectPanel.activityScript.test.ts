// The Project panel's real webview script, in happy-dom, for the pinned card's timeline
// (approved prototype, 2026-12-07): the header's panel icon opens the Active Session sidebar
// and selects nothing, and the timeline, newest first, starts at the top.
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS, renderSessions } = await import('../core/projectPanel');
type Row = import('../core/projectPanel').SessionLike;

const NOW = Date.parse('2026-12-07T12:00:00Z');
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agi-ext', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const a: Row = {
  sessionId: 'a', host: 'this-mac', title: 'Task a', label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: 'Merged.', agentType: 'claude',
  activity: '', ticket: null, lastActivityMs: NOW, confirmedProject: 'agi', tabHere: true, tabIndex: 1,
  timeline: { steps: [{ text: 'Opening the PR', at: new Date(NOW - 50 * 60_000).toISOString() }, { text: 'Merged.', at: new Date(NOW - 60_000).toISOString() }] },
  updates: [{ title: 'Shipped 1.2.3', detail: '', atMs: NOW - 10 * 60_000, level: 'important' }],
};

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const sent: { type: string }[] = [];
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
const main = document.querySelector('main') as unknown as HTMLElement;
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: (m: { type: string }) => sent.push(m), getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const $ = (sel: string) => main.querySelector(sel) as unknown as HTMLElement;

deliver({ type: 'tab', tab: 'sessions' });
deliver({ type: 'html', tab: 'sessions', html: renderSessions([a], NOW, { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS }) });

test("the pinned card's panel icon opens the Active Session sidebar and selects nothing", () => {
  sent.length = 0;
  $('.front-pin [data-open-sidebar]').click();
  expect(sent).toEqual([{ type: 'openSidebar' }]);
});

test('the timeline is newest first and stays at the top through a redraw', () => {
  const rows = [...main.querySelectorAll('.front-pin .fc-act li')].map((li) => li.textContent);
  expect(rows[0]).toContain('Shipped 1.2.3');
  expect(rows[rows.length - 1]).toContain('Opening the PR');
  deliver({ type: 'html', tab: 'sessions', html: renderSessions([{ ...a, updates: [...a.updates!, { title: 'Released', detail: '', atMs: NOW - 30_000, level: 'milestone' }] }], NOW, { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS }) });
  expect($('.front-pin .fc-act li').textContent).toContain('Released');
  expect($('.front-pin .fc-act ol').scrollTop).toBe(0);
});
