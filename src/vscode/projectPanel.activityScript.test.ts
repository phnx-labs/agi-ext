// The Project panel's real webview script, in happy-dom, for the pinned card's Activity
// header (owner, 2026-12-07): Updates and + Messages switch the box at once and say so to
// the host; + Tools & reasoning only asks the host, which reads and redraws.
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
  timeline: { steps: [{ text: 'Opening the PR', at: new Date(NOW - 50 * 60_000).toISOString() }] },
  updates: [{ title: 'Shipped 1.2.3', detail: '', atMs: NOW - 10 * 60_000, level: 'important' }],
};

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const sent: { type: string; sessionId?: string; value?: string }[] = [];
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

test('Updates switches the pinned Activity at once and posts one choice; + Tools & reasoning only asks the host', () => {
  expect($('.front-pin .fc-act ol').dataset.show).toBe('messages');
  sent.length = 0;
  $('.front-pin .fc-seg [data-activity="updates"]').click();
  expect($('.front-pin .fc-act ol').dataset.show).toBe('updates');
  expect($('.front-pin .fc-seg [data-activity="updates"]').getAttribute('aria-pressed')).toBe('true');
  expect($('.front-pin .fc-seg [data-activity="messages"]').getAttribute('aria-pressed')).toBe('false');
  expect(sent).toEqual([{ type: 'activity', sessionId: 'a', value: 'updates' }]);
  sent.length = 0;
  $('.front-pin .fc-seg [data-activity="all"]').click();
  expect(sent).toEqual([{ type: 'activity', sessionId: 'a', value: 'all' }]);
  expect($('.front-pin .fc-act ol').dataset.show).toBe('updates');
  expect(sent.some((m) => m.type === 'select')).toBe(false);
});
