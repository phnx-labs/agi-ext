// The AGI sidebar's list in happy-dom with the panel's real script (owner, 2026-12-19: "hovering on
// the cards on the left panel ... I'll be able to see the updates on the right side"): the card under
// the pointer shows in the Overview at once, and no tab comes forward. Leaving the sidebar keeps it,
// so the pointer can cross to the Overview; passing over a card does not peek it. Settings › Hover a
// card (owner, 2026-12-24): Auto previews wherever the Overview can be seen, the right sidebar or the
// top of the panel, else grows the card in place; Hover speed Slower waits 0.3 s.
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS, renderSessions, renderOverview } = await import('../core/projectPanel');
const { DEFAULT_CARD_SETTINGS } = await import('../core/settings');
const { bothPanels } = await import('../testing/panelPages');
type Row = import('../core/projectPanel').SessionLike;

const NOW = Date.parse('2026-12-19T22:00:00Z');
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agi-ext', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const row = (id: string, i: number, extra: Partial<Row> = {}): Row => ({
  sessionId: id, host: 'this-mac', title: `Task ${id}`, label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: `Done with ${id}.`, agentType: 'claude',
  activity: '', ticket: null, lastActivityMs: NOW - i * 60_000, confirmedProject: 'agi', tabHere: true, tabIndex: i + 1, ...extra,
});
const posts = (id: string) => [1, 2, 3, 4].map((n) => ({ title: `${id} post ${n}`, detail: '', atMs: NOW - n * 120_000, level: n === 1 ? 'important' as const : 'milestone' as const }));
const rows: Row[] = [row('a', 0), row('b', 1, { updates: posts('b') }), row('c', 2, { updates: [...posts('c'), { title: 'Which key?', detail: '', atMs: NOW - 30_000, level: 'blocked' as const }] })];
const opts = { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS };

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const sent: { type: string; sessionId?: string; host?: string }[] = [];
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
const main = document.querySelector('main') as unknown as HTMLElement;
(window.HTMLElement.prototype as unknown as { animate(): unknown }).animate = function () { return {}; };
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: (m: { type: string }) => sent.push(m), getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* the thumbnails are not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));
const peeks = () => sent.filter((m) => m.type === 'peek');
const top = (id: string) => main.querySelector(`.card[data-session="${id}"] .top`) as unknown as Element;
const over = (id: string) => top(id).dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }) as unknown as Event);
const out = (id: string, to: Element | null) => top(id).dispatchEvent(new window.MouseEvent('mouseout', { bubbles: true, relatedTarget: to as never }) as unknown as Event);
const leave = () => document.documentElement.dispatchEvent(new window.MouseEvent('mouseleave') as unknown as Event);

const draw = (cards: Partial<typeof DEFAULT_CARD_SETTINGS> = {}, o: object = {}) => deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, ...cards }, ...o }) });
const grown = () => [...main.querySelectorAll('.card.gopen')].map((c) => (c as unknown as HTMLElement).dataset.session);

deliver({ type: 'tab', tab: 'sessions' });
deliver({ type: 'overviewShown', on: true });
draw();

test('with the Overview open on the right, the card under the pointer shows there at once', () => {
  sent.length = 0;
  over('b');
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  expect(grown()).toEqual([]);
  leave();
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
});

test('passing over a card on the way out does not peek it', async () => {
  leave();
  draw({ hoverSpeed: 'slower' });
  over('c');
  out('c', null);
  sent.length = 0;
  await settle(350);
  expect(peeks()).toEqual([]);
});

test('Hover speed Slower waits 0.3 s before the Overview shows the card', async () => {
  leave();
  draw({ hoverSpeed: 'slower' });
  sent.length = 0;
  over('b');
  await settle(150);
  expect(peeks()).toEqual([]);
  await settle(220);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  draw();
});

test('after the pointer leaves, the same card peeks again (a tab may have come forward meanwhile)', () => {
  leave();
  sent.length = 0;
  over('b');
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
});

test('with the Overview at the top of the sidebar, the card shows there the same way, held at its height', () => {
  draw({ overview: 'top' });
  expect(main.querySelector('.front-pin.top')).not.toBeNull();
  leave();
  sent.length = 0;
  over('c');
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }]);
  expect(grown()).toEqual([]);
  expect(document.documentElement.dataset.fch).toBe('1');
  // The host draws the list with the peek: the top Overview previews c as the right sidebar does, the list is unchanged.
  const peeked = renderSessions(rows, NOW, { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, overview: 'top' }, peek: { sessionId: 'c', host: 'this-mac' } });
  const plain = renderSessions(rows, NOW, { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, overview: 'top' } });
  const pin = (h: string) => h.slice(h.indexOf('<div class="front-pin top">'), h.indexOf('<div class="fc-grip"'));
  const right = renderOverview(rows, NOW, { ...opts, peek: { sessionId: 'c', host: 'this-mac' } });
  expect(pin(peeked)).toContain('Previewing');
  expect(pin(peeked).replace('<div class="front-pin top">', '')).toBe(right.replace('<div class="front-pin">', '').replace(/<\/div>$/, ''));
  expect(peeked.slice(peeked.indexOf('<div class="fc-grip"'))).toBe(plain.slice(plain.indexOf('<div class="fc-grip"')));
  // Back to the open tab: the host draws the front tab again and the Overview lets go of the height it held.
  deliver({ type: 'html', tab: 'sessions', html: plain });
  return settle(5).then(() => expect(document.documentElement.dataset.fch).toBeUndefined());
});

test('with no Overview in sight, Auto grows the card in place with its newest lines and no question', async () => {
  deliver({ type: 'overviewShown', on: false });
  draw();
  leave();
  sent.length = 0;
  over('c');
  expect(grown()).toEqual(['c']);
  expect(peeks()).toEqual([]);
  const gx = main.querySelector('.card.gopen > .gx') as unknown as HTMLElement;
  expect([...gx.querySelectorAll('li')].map((l) => `${l.querySelector('.w')?.textContent}${l.querySelector('.fc-at')?.textContent}`)).toEqual(['★c post 1', '·c post 2', '·c post 3']);
  expect(gx.querySelector('li.ask, .ask, button')).toBeNull();
  // The next card grows and this one shrinks; leaving the list shrinks it back.
  await settle(5);
  document.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 10, clientY: 300 }) as unknown as Event);
  over('b');
  expect(grown()).toEqual(['b']);
  out('b', null);
  await settle(60);
  expect(grown()).toEqual([]);
});

test('a grown card stays grown through a redraw', () => {
  document.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 20, clientY: 320 }) as unknown as Event);
  over('b');
  draw();
  return settle(5).then(() => expect(grown()).toEqual(['b']));
});

test('Hover a card › Nothing neither previews nor grows; Overview never grows', async () => {
  draw({ hover: 'off' });
  leave(); out('b', null); await settle(60);
  sent.length = 0;
  document.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 30, clientY: 340 }) as unknown as Event);
  over('c');
  expect(peeks()).toEqual([]);
  expect(grown()).toEqual([]);
  expect(main.querySelector('.gx')).toBeNull();
  draw({ hover: 'overview' });
  leave();
  over('b');
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  expect(grown()).toEqual([]);
  deliver({ type: 'overviewShown', on: true });
  draw();
});

test('a peeked card says so in the Overview, and Back to the open tab ends the peek', () => {
  const html = renderOverview(rows, NOW, { ...opts, peek: { sessionId: 'c', host: 'this-mac' } });
  expect(html).toContain('Previewing');
  expect(html).toContain('data-unpeek');
  expect(html).not.toContain('ov-next');
  expect(html).toContain('data-session="c"');
  expect(bothPanels(rows, NOW, opts)).not.toContain('Previewing');
  deliver({ type: 'html', tab: 'sessions', html: html + renderSessions(rows, NOW, opts) });
  sent.length = 0;
  (main.querySelector('button[data-unpeek]') as unknown as HTMLElement).click();
  expect(peeks()).toEqual([{ type: 'peek' }]);
});

test('when the host ends the peek (a tab came forward), the card under the pointer peeks again', () => {
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, opts) });
  leave();
  over('b');
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('b');
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
});

test('resting on the open tab’s own card is not a preview: the Overview keeps ‹ and Next', () => {
  const html = renderOverview(rows, NOW, { ...opts, peek: { sessionId: 'a', host: 'this-mac' } });
  expect(html).not.toContain('Previewing');
  expect(html).toContain('ov-next');
});
