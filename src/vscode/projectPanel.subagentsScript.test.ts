// The overview's subagent lines in the Project panel's real webview script, in happy-dom
// (approved prototype, 2026-12-12): hover opens nothing, a click opens what the subagent said and
// a second folds it, and an open subagent and an opened row inside it survive the redraws a
// running agent sends every few seconds.
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { DEFAULT_CARD_SETTINGS } from '../core/settings';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS } = await import('../core/projectPanel');
const { bothPanels } = await import('../testing/panelPages');
type Row = import('../core/projectPanel').SessionLike;

const NOW = Date.parse('2026-12-12T05:03:00Z');
const MIN = 60_000;
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agi-ext', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const LONG = 'The scrape is writing to grid.jsonl about 6 rows a minute; I will watch it until it stops. '.repeat(6);
const grid = { id: 'g', agentType: 'general-purpose', description: 'Monitoring grid3 scrape completion', status: 'running' as const, startedAtMs: NOW - 32 * MIN, prompt: 'Watch grid3.jsonl until the scrape finishes, then report row counts and errors.', messages: [{ atMs: NOW - 31 * MIN, kind: 'said' as const, text: LONG }, { atMs: NOW - 2 * MIN, kind: 'said' as const, text: '214 rows, up 12 since 5:01.' }] };
const review = { id: 'r', agentType: 'code-reviewer', description: 'Review PR 308', status: 'done' as const, startedAtMs: NOW - 13 * MIN, endedAtMs: NOW - 6 * MIN, prompt: 'Review PR #308.', messages: [{ atMs: NOW - 6 * MIN, kind: 'report' as const, text: 'Verdict: NON-BLOCKING. Posted on the PR.' }] };
const row = (subagents: Row['subagents'], at = NOW): Row => ({
  sessionId: 'a', host: 'this-mac', title: 'Check now..', label: '', topic: '', phase: 'running', liveStatus: 'working', lastResponse: 'Waiting for 2 background agents', agentType: 'claude',
  activity: '', ticket: null, lastActivityMs: at, confirmedProject: 'agi', tabHere: true, tabIndex: 1,
  userTurns: [{ atMs: NOW - 33 * MIN, text: 'Check now..' }], subagents,
});

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
const main = document.querySelector('main') as unknown as HTMLElement;
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: () => undefined, getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (r: Row, at = NOW) => window.dispatchEvent(new window.MessageEvent('message', { data: { type: 'html', tab: 'sessions', html: bothPanels([r], at, { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS, cards: DEFAULT_CARD_SETTINGS }) } }));
window.dispatchEvent(new window.MessageEvent('message', { data: { type: 'tab', tab: 'sessions' } }));
deliver(row([grid, review]));
const sub = (id: string) => main.querySelector(`.front-pin .fc-sa[data-sa="${id}"]`) as unknown as HTMLElement;
const line = (id: string) => sub(id).querySelector('.fc-sal') as unknown as HTMLElement;

test('the lines sit under the step it is on now, after the history, in the order they started', () => {
  const scroll = main.querySelector('.front-pin .fc-scroll')!;
  expect([...scroll.children].map((c) => c.className)).toEqual(['fc-act', 'fc-doingnow', 'fc-subs']);
  expect([...main.querySelectorAll('.front-pin .fc-sa')].map((x) => (x as unknown as HTMLElement).dataset.sa)).toEqual(['g', 'r']);
});

test('hovering opens nothing; a click opens what it said and a second click folds it', () => {
  line('g').dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }));
  line('g').dispatchEvent(new window.MouseEvent('mouseenter'));
  expect(sub('g').hasAttribute('data-sa-open')).toBe(false);
  line('g').click();
  expect(sub('g').hasAttribute('data-sa-open')).toBe(true);
  expect(line('g').getAttribute('aria-expanded')).toBe('true');
  line('g').click();
  expect(sub('g').hasAttribute('data-sa-open')).toBe(false);
  // Finishing a text selection on the line toggles nothing.
  const sel = window.getSelection()!; const range = document.createRange(); range.selectNodeContents(line('g').querySelector('.d')!); sel.removeAllRanges(); sel.addRange(range);
  line('g').click();
  expect(sub('g').hasAttribute('data-sa-open')).toBe(false);
  sel.removeAllRanges();
});

test('an open subagent and an opened row inside it stay open through redraws, as new words arrive', () => {
  const proto = window.HTMLElement.prototype as unknown as object;
  const had = { scrollHeight: Object.getOwnPropertyDescriptor(proto, 'scrollHeight'), clientHeight: Object.getOwnPropertyDescriptor(proto, 'clientHeight') };
  try {
    // happy-dom lays out no text: the long row's words are five lines in a two-line box.
    Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { const el = this as HTMLElement; return el.classList.contains('fc-at') && el.textContent!.length > 200 ? 100 : 0; } });
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return (this as HTMLElement).classList.contains('fc-at') ? 34 : 0; } });
    line('g').click();
    const longRow = () => [...sub('g').querySelectorAll('.fc-sah li')].find((li) => li.textContent!.includes('6 rows a minute')) as unknown as HTMLElement;
    longRow().click();
    expect(longRow().classList.contains('whole')).toBe(true);
    // Three redraws a few seconds apart, the second with a new sentence on top and the review's line changed.
    deliver(row([grid, review], NOW + 3000), NOW + 3000);
    deliver(row([{ ...grid, messages: [...grid.messages, { atMs: NOW + 5000, kind: 'said', text: '226 rows; still writing.' }] }, { ...review, description: 'Review PR 308 again' }], NOW + 6000), NOW + 6000);
    deliver(row([{ ...grid, messages: [...grid.messages, { atMs: NOW + 5000, kind: 'said', text: '226 rows; still writing.' }] }, review], NOW + 9000), NOW + 9000);
    expect(sub('g').hasAttribute('data-sa-open')).toBe(true);
    expect(sub('r').hasAttribute('data-sa-open')).toBe(false);
    expect(sub('g').querySelector('.fc-sah li')!.textContent).toContain('226 rows');
    expect(longRow().classList.contains('whole')).toBe(true);
    // The line itself is the same node after every redraw, so the keyboard's focus stays on it.
    const kept = line('g');
    kept.focus();
    deliver(row([grid, review], NOW + 12_000), NOW + 12_000);
    expect(line('g')).toBe(kept);
    expect(document.activeElement).toBe(kept);
  } finally {
    for (const [k, d] of Object.entries(had)) { if (d) Object.defineProperty(proto, k, d); else delete (proto as Record<string, unknown>)[k]; }
  }
});
