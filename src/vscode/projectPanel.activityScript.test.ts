import { DEFAULT_CARD_SETTINGS } from '../core/settings';
// The Project panel's real webview script, in happy-dom, for the pinned card's timeline
// (approved prototype, 2026-12-07): the header's panel icon opens the Active Session sidebar
// and selects nothing, and the timeline, newest first, starts at the top.
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS, renderSessions } = await import('../core/projectPanel');
const { bothPanels } = await import('../testing/panelPages');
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
deliver({ type: 'html', tab: 'sessions', html: bothPanels([a], NOW, { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS, cards: { ...DEFAULT_CARD_SETTINGS, history: 'all' } }) });

test('the timeline is newest first and stays at the top through a redraw', () => {
  const rows = [...main.querySelectorAll('.front-pin .fc-act li')].map((li) => li.textContent);
  expect(rows[0]).toContain('Shipped 1.2.3');
  expect(rows[rows.length - 1]).toContain('Opening the PR');
  deliver({ type: 'html', tab: 'sessions', html: bothPanels([{ ...a, updates: [...a.updates!, { title: 'Released', detail: '', atMs: NOW - 30_000, level: 'milestone' }] }], NOW, { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS, cards: { ...DEFAULT_CARD_SETTINGS, history: 'all' } }) });
  expect($('.front-pin .fc-act li').textContent).toContain('Released');
});

test('a long row keeps two lines and opens on a click or Enter; its twin opens with it; a text selection toggles nothing (owner, 2026-12-12 1:03 AM)', () => {
  // happy-dom lays out no text: give each row's words the height of five lines in a two-line box.
  const proto = window.HTMLElement.prototype as unknown as object;
  const had = { scrollHeight: Object.getOwnPropertyDescriptor(proto, 'scrollHeight'), clientHeight: Object.getOwnPropertyDescriptor(proto, 'clientHeight') };
  try {
  Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { return (this as HTMLElement).classList.contains('fc-at') ? 100 : 0; } });
  Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return (this as HTMLElement).classList.contains('fc-at') ? 34 : 0; } });
  const long = 'A long post. '.repeat(40);
  const twins = { ...a, timeline: { steps: [{ text: long, at: new Date(NOW - 5 * 60_000).toISOString() }, { text: 'Checking.', at: new Date(NOW - 4 * 60_000).toISOString() }, { text: long, at: new Date(NOW - 3 * 60_000).toISOString() }, { text: 'Merged.', at: new Date(NOW - 60_000).toISOString() }] }, updates: [] };
  deliver({ type: 'html', tab: 'sessions', html: bothPanels([twins], NOW, { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS, cards: { ...DEFAULT_CARD_SETTINGS, history: 'all' } }) });
  const rows = () => ([...main.querySelectorAll('.front-pin .fc-act li:not(.fc-earlier)')] as unknown as HTMLElement[]).filter((li) => li.textContent!.includes('A long post'));
  expect(rows().length).toBeGreaterThanOrEqual(2);
  // Nothing opens on its own, however much room the box has.
  expect(rows().every((li) => li.classList.contains('more') && !li.classList.contains('whole'))).toBe(true);
  expect(rows()[0]!.getAttribute('tabindex')).toBe('0');
  expect(rows()[0]!.getAttribute('aria-expanded')).toBe('false');
  rows()[0]!.click();
  expect(rows().filter((li) => li.classList.contains('whole')).length).toBe(2);
  expect(rows()[0]!.getAttribute('aria-expanded')).toBe('true');
  // A redraw keeps them open.
  deliver({ type: 'html', tab: 'sessions', html: bothPanels([twins], NOW + 1000, { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS, cards: { ...DEFAULT_CARD_SETTINGS, history: 'all' } }) });
  expect(rows()[1]!.classList.contains('whole')).toBe(true);
  rows()[1]!.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  expect(rows().some((li) => li.classList.contains('whole'))).toBe(false);
  // Ending a drag that selected some words toggles nothing.
  const sel = window.getSelection()!; const range = document.createRange(); range.selectNodeContents(rows()[0]!.querySelector('.fc-at')!); sel.removeAllRanges(); sel.addRange(range);
  rows()[0]!.click();
  expect(rows()[0]!.classList.contains('whole')).toBe(false);
  sel.removeAllRanges();
  } finally {
    for (const [k, d] of Object.entries(had)) { if (d) Object.defineProperty(proto, k, d); else delete (proto as Record<string, unknown>)[k]; }
  }
});
