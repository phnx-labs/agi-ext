// The card at the top of the AGI panel (Settings > Overview > At the top), in the panel's real
// webview script in happy-dom: its grip sets the card's height for this window's panel, kept in
// the webview's state, and its history takes what is left; a double-click fits it to what it
// shows again (owner, 2026-12-14 4:19 AM: "I should be able to resize it").
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS, renderSessions } = await import('../core/projectPanel');
const { DEFAULT_CARD_SETTINGS } = await import('../core/settings');
type Row = import('../core/projectPanel').SessionLike;

const NOW = Date.parse('2026-12-14T12:00:00Z');
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agi-ext', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const s: Row = {
  sessionId: 'f', host: 'this-mac', title: 'Front task', label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: 'Done.', agentType: 'claude',
  activity: '', ticket: null, lastActivityMs: NOW - 60_000, confirmedProject: 'agi', tabHere: true, tabIndex: 1,
};
const draw = () => renderSessions([s], NOW, { selectedId: null, frontId: 'f', here: HERE, prefs: DEFAULT_SESSION_PREFS, cards: { ...DEFAULT_CARD_SETTINGS, overview: 'top' } });

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
let state: Record<string, unknown> = {};
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
const main = document.querySelector('main') as unknown as HTMLElement;
(window.HTMLElement.prototype as unknown as { animate(): unknown }).animate = function () { return {}; };
(window.HTMLElement.prototype as unknown as { setPointerCapture(): void }).setPointerCapture = function () { /* happy-dom has none */ };
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: () => undefined, getState: () => state, setState: (v: Record<string, unknown>) => { state = v; } }), { escape: (x: string) => x.replace(/["\\]/g, '\\$&') },
  class { observe() { /* noop */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
deliver({ type: 'tab', tab: 'sessions' });
deliver({ type: 'html', tab: 'sessions', html: draw() });
const root = document.documentElement as unknown as HTMLElement;
const grip = () => main.querySelector('.front-pin.top > .fc-grip') as unknown as HTMLElement;
const pointer = (type: string, clientY: number) => new window.PointerEvent(type, { clientY, bubbles: true, cancelable: true, pointerId: 1 }) as unknown as Event;

test('the card at the top has a grip under it, and fits what it shows until dragged', () => {
  expect(grip()).not.toBeNull();
  expect(grip().getAttribute('role')).toBe('separator');
  expect(root.dataset.fch).toBeUndefined();
  expect(page).toContain('html[data-fch] .front-pin.top .card.front { height: var(--fc-h); max-height: max(220px, calc(100vh - 80px)); } html[data-fch] .front-pin.top .fc-scroll { flex: 1; max-height: none; }');
});

test('dragging the grip sets the card\'s height, which the history gives up first, and the window keeps it', () => {
  const card = main.querySelector('.front-pin.top .card.front') as unknown as HTMLElement;
  Object.defineProperty(card, 'getBoundingClientRect', { configurable: true, value: () => ({ top: 0, bottom: 500, left: 0, right: 300, width: 300, height: 500 }) });
  grip().dispatchEvent(pointer('pointerdown', 500));
  grip().dispatchEvent(pointer('pointermove', 300));
  grip().dispatchEvent(pointer('pointerup', 300));
  expect(root.style.getPropertyValue('--fc-h')).toBe('300px');
  expect(root.dataset.fch).toBe('1');
  expect(state.fcH).toBe(300);
  // Never below what the title, the reply box and a line of history need.
  grip().dispatchEvent(pointer('pointerdown', 500));
  grip().dispatchEvent(pointer('pointermove', 0));
  grip().dispatchEvent(pointer('pointerup', 0));
  expect(state.fcH).toBe(220);
  // Never taller than the panel (600 px here) leaves room for.
  grip().dispatchEvent(pointer('pointerdown', 0));
  grip().dispatchEvent(pointer('pointermove', 2000));
  grip().dispatchEvent(pointer('pointerup', 2000));
  expect(state.fcH).toBe(520);
  // A redraw keeps it.
  deliver({ type: 'html', tab: 'sessions', html: draw().replace('Done.', 'Done again.') });
  expect(root.dataset.fch).toBe('1');
});

test('a click on the grip, even with a pixel of jitter, sets nothing; a double-click fits the card to what it shows again', () => {
  const before = state.fcH;
  grip().dispatchEvent(pointer('pointerdown', 100));
  grip().dispatchEvent(pointer('pointermove', 101));
  grip().dispatchEvent(pointer('pointerup', 101));
  expect(state.fcH).toBe(before);
  grip().dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }) as unknown as Event);
  expect(state.fcH).toBeUndefined();
  expect(root.dataset.fch).toBeUndefined();
  expect(root.style.getPropertyValue('--fc-h')).toBe('');
});
