// The AGI sidebar's list in happy-dom with the panel's real script (owner, 2026-12-19: "hovering on
// the cards on the left panel ... I'll be able to see the updates on the right side"): the card under
// the pointer shows in the Overview at once, and no tab comes forward. With the Overview on the right,
// leaving the sidebar keeps it so the pointer can cross there; with it atop the list, leaving or resting
// off the cards gives it back to the open tab (owner, 2026-12-30). Passing over a card does not peek it. Settings › Hover a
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
// Each card sits at its own height; x shifts a pixel per move, as a real pointer does.
const Y: Record<string, number> = { a: 100, b: 140, c: 180 };
let jitter = 0;
const overAt = (el: Element, x: number, y: number) => el.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true, clientX: x, clientY: y }) as unknown as Event);
const over = (id: string) => overAt(top(id), 50 + (jitter++ % 7) * 3, Y[id]!);
// happy-dom has no layout: every box is on screen unless a test says otherwise.
// The prototype is shared with other test files in the run, so the original comes back afterwards.
const proto = window.HTMLElement.prototype as unknown as { getBoundingClientRect(): object };
const realRect = proto.getBoundingClientRect;
proto.getBoundingClientRect = function () { return { top: 0, bottom: 600, left: 0, right: 300, width: 300, height: 600, x: 0, y: 0 }; };
afterAll(() => { proto.getBoundingClientRect = realRect; });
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
  // The host draws the preview; then Back to the open tab: it draws the front tab again and the Overview lets go of the height it held.
  deliver({ type: 'html', tab: 'sessions', html: peeked });
  return settle(5).then(() => {
    expect(document.documentElement.dataset.fch).toBe('1');
    deliver({ type: 'html', tab: 'sessions', html: plain });
    return settle(5);
  }).then(() => expect(document.documentElement.dataset.fch).toBeUndefined());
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
  over('b');
  expect(grown()).toEqual(['b']);
  out('b', null);
  await settle(60);
  expect(grown()).toEqual([]);
});

test('a grown card stays grown through a redraw', () => {
  over('b');
  draw();
  return settle(5).then(() => expect(grown()).toEqual(['b']));
});

test('Hover a card › Nothing neither previews nor grows; Overview never grows', async () => {
  draw({ hover: 'off' });
  leave(); out('b', null); await settle(60);
  sent.length = 0;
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

test('moving slowly from a grown card onto the next grows that one (the still-pointer guard measures from where the card grew)', () => {
  deliver({ type: 'overviewShown', on: false });
  draw();
  leave();
  overAt(top('b'), 60, 140);
  expect(grown()).toEqual(['b']);
  // One pixel at a time down onto c: c's mouseover comes 20 px from where b grew.
  overAt(top('c'), 60, 160);
  expect(grown()).toEqual(['c']);
  // A card that slides under a pointer that has not moved (b shrank) does not grow.
  overAt(top('a'), 60, 160);
  expect(grown()).toEqual(['c']);
  out('c', null);
  return settle(60).then(() => expect(grown()).toEqual([]));
});

test('a starred card is listed twice; growing one copy and moving on leaves neither grown', async () => {
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, { ...opts, favorites: new Set(['b']), cards: DEFAULT_CARD_SETTINGS }) });
  leave();
  const copies = () => [...main.querySelectorAll('.card[data-session="b"]')] as unknown as HTMLElement[];
  expect(copies().length).toBe(2);
  overAt(copies()[1]!.querySelector('.top') as unknown as Element, 70, 300);
  expect(copies().map((c) => c.classList.contains('gopen'))).toEqual([false, true]);
  overAt(top('c'), 70, 340);
  expect(copies().map((c) => c.classList.contains('gopen'))).toEqual([false, false]);
  out('c', null);
  await settle(60);
});

test('with the Overview at the top scrolled out of sight, Auto grows the card instead', () => {
  draw({ overview: 'top' });
  leave();
  const pin = main.querySelector('.front-pin.top') as unknown as { getBoundingClientRect(): object };
  pin.getBoundingClientRect = () => ({ top: -500, bottom: -300, left: 0, right: 300, width: 300, height: 200, x: 0, y: -500 });
  sent.length = 0;
  over('c');
  expect(grown()).toEqual(['c']);
  expect(peeks()).toEqual([]);
  delete (pin as { getBoundingClientRect?: unknown }).getBoundingClientRect;
  out('c', null);
  return settle(60);
});

test('at the top, a card crossed on the way up to the Overview does not take the preview', async () => {
  deliver({ type: 'overviewShown', on: true });
  draw({ overview: 'top' });
  leave();
  sent.length = 0;
  overAt(top('c'), 80, 180);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }]);
  // Heading up: b is crossed in under a beat, then the pointer leaves the list for the Overview.
  overAt(top('b'), 80, 140);
  expect(peeks().length).toBe(1);
  out('b', null);
  await settle(200);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }]);
  // Resting on b on the way up shows it after the beat.
  overAt(top('b'), 82, 138);
  await settle(200);
  expect(peeks().at(-1)).toEqual({ type: 'peek', sessionId: 'b', host: 'this-mac' });
  deliver({ type: 'unpeeked' });
  draw();
});

test('a redraw already on its way when the preview was asked for keeps the height held', async () => {
  draw({ overview: 'top' });
  leave();
  delete document.documentElement.dataset.fch;
  over('c');
  expect(document.documentElement.dataset.fch).toBe('1');
  draw({ overview: 'top' });
  await settle(5);
  expect(document.documentElement.dataset.fch).toBe('1');
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, overview: 'top' }, peek: { sessionId: 'c', host: 'this-mac' } }) });
  await settle(5);
  draw({ overview: 'top' });
  await settle(5);
  expect(document.documentElement.dataset.fch).toBeUndefined();
  draw();
});

test('the list filter matches what a card shows, not its hidden grown lines', () => {
  draw();
  const box = document.querySelector('.hfind [data-find]') as unknown as HTMLInputElement;
  const shown = () => ([...main.querySelectorAll('.card[data-session]')] as unknown as HTMLElement[]).filter((c) => c.style.display !== 'none').map((c) => c.dataset.session);
  box.value = 'b post 2';
  box.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  expect(shown()).not.toContain('b');
  box.value = 'b post 1';
  box.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  expect(shown()).toContain('b');
  box.value = '';
  box.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
});

test('hovering the card already previewed, then Back, still lets go of the held height', async () => {
  draw({ overview: 'top' });
  leave();
  delete document.documentElement.dataset.fch;
  const topOpts = { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, overview: 'top' as const } };
  overAt(top('c'), 80, 180);
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, { ...topOpts, peek: { sessionId: 'c', host: 'this-mac' } }) });
  await settle(5);
  // Up into the Overview and back down onto c: the host draws nothing for the same peek.
  const listed = () => ([...main.querySelectorAll('.card[data-session="c"] .top')] as unknown as Element[]).find((e) => !e.closest('.front-pin'))!;
  listed().dispatchEvent(new window.MouseEvent('mouseout', { bubbles: true, relatedTarget: main.querySelector('.front-pin.top') as never }) as unknown as Event);
  sent.length = 0;
  overAt(listed(), 84, 182);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }]);
  await settle(5);
  expect(document.documentElement.dataset.fch).toBe('1');
  // Back to the open tab: the host draws the front tab again.
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, topOpts) });
  await settle(5);
  expect(document.documentElement.dataset.fch).toBeUndefined();
  draw();
});

test('with the top Overview scrolled away, a card above grows at once (no beat on the way up)', () => {
  deliver({ type: 'overviewShown', on: false });
  draw({ overview: 'top' });
  leave();
  overAt(top('c'), 80, 180);
  const pin = main.querySelector('.front-pin.top') as unknown as { getBoundingClientRect?: unknown };
  pin.getBoundingClientRect = () => ({ top: -500, bottom: -300, left: 0, right: 300, width: 300, height: 200, x: 0, y: -500 });
  overAt(top('b'), 80, 140);
  expect(grown()).toEqual(['b']);
  delete pin.getBoundingClientRect;
  out('b', null);
  return settle(60).then(() => { deliver({ type: 'overviewShown', on: true }); draw(); });
});

test('once the preview ends, the next card above previews at once', () => {
  draw({ overview: 'top' });
  leave();
  overAt(top('c'), 80, 180);
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  overAt(top('b'), 80, 140);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  deliver({ type: 'unpeeked' });
  draw();
});

test('after the pointer leaves the sidebar, the first card above previews at once', () => {
  draw({ overview: 'top' });
  leave();
  overAt(top('c'), 80, 180);
  leave();
  sent.length = 0;
  overAt(top('b'), 80, 140);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  deliver({ type: 'unpeeked' });
  draw();
});

test('with the Overview at the top, leaving the panel gives it back to the open tab', () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('c');
  leave();
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }, { type: 'peek' }]);
  deliver({ type: 'unpeeked' });
});

test('with the Overview at the top, resting off the cards for 400 ms ends the preview; reaching the Overview sooner keeps it', async () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  const bar = main.querySelector('.lbar') as unknown as Element;
  const pinned = main.querySelector('.front-pin.top') as unknown as Element;
  sent.length = 0;
  over('c');
  overAt(bar, 60, 90);
  await settle(200);
  overAt(pinned, 60, 40);
  await settle(450);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }]);
  overAt(bar, 60, 90);
  await settle(450);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }, { type: 'peek' }]);
  deliver({ type: 'unpeeked' });
});

test('with the Overview at the top, resting on the card itself keeps its preview, and it peeks again after one ends', async () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  const bar = main.querySelector('.lbar') as unknown as Element;
  sent.length = 0;
  over('c');
  await settle(450);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }]);
  overAt(bar, 60, 90);
  await settle(450);
  over('c');
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }, { type: 'peek' }, { type: 'peek', sessionId: 'c', host: 'this-mac' }]);
  deliver({ type: 'unpeeked' });
});

test('with the Overview at the top, resting on the header above the panel ends the preview too', async () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  const head = document.createElement('div');
  document.body.insertBefore(head as unknown as Node, document.body.firstChild);
  sent.length = 0;
  over('c');
  overAt(main.querySelector('.front-pin.top') as unknown as Element, 60, 40);
  overAt(head as unknown as Element, 60, 10);
  await settle(450);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }, { type: 'peek' }]);
  (head as unknown as { remove(): void }).remove();
  deliver({ type: 'unpeeked' });
});

test('when the host ends the peek, a rest already counting down sends nothing more', async () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('c');
  overAt(main.querySelector('.lbar') as unknown as Element, 60, 90);
  deliver({ type: 'unpeeked' });
  await settle(450);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }]);
});

test('with the Overview at the top, dictating into the preview keeps it when the pointer leaves', () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('b');
  const pinned = main.querySelector('.front-pin.top') as unknown as HTMLElement;
  const mic = document.createElement('div');
  mic.className = 'listening';
  pinned.appendChild(mic as unknown as Node);
  leave();
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  (mic as unknown as { remove(): void }).remove();
  deliver({ type: 'unpeeked' });
  draw();
});

test('with the Overview at the top, a reply being written keeps the preview until focus leaves it', async () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('b');
  const pinned = main.querySelector('.front-pin.top') as unknown as HTMLElement;
  const box = document.createElement('textarea') as unknown as HTMLTextAreaElement;
  pinned.appendChild(box as unknown as Node);
  box.value = 'try the second option';
  box.focus();
  leave();
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  box.blur();
  await settle(5);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }, { type: 'peek' }]);
  (box as unknown as { remove(): void }).remove();
  deliver({ type: 'unpeeked' });
  draw();
});

test('with the Overview at the top, a reply box you clicked into holds the preview even before you type', () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('b');
  const box = document.createElement('textarea') as unknown as HTMLTextAreaElement;
  (main.querySelector('.front-pin.top') as unknown as HTMLElement).appendChild(box as unknown as Node);
  box.focus();
  leave();
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  box.blur();
  (box as unknown as { remove(): void }).remove();
  deliver({ type: 'unpeeked' });
  draw();
});

test('with the Overview at the top, a sent reply with the pointer outside ends the preview; a failed one keeps it', async () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('b');
  const box = document.createElement('textarea') as unknown as HTMLTextAreaElement;
  (main.querySelector('.front-pin.top') as unknown as HTMLElement).appendChild(box as unknown as Node);
  box.focus();
  box.value = 'ship it';
  leave();
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  // The host refuses it: the preview stays, so the error shows on b's card.
  deliver({ type: 'replyResult', sessionId: 'b', ok: false, error: 'This session has no terminal here' });
  await settle(5);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  // Typing again, then the host confirms the send: the preview ends.
  box.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  box.value = '';
  deliver({ type: 'replyResult', sessionId: 'b', ok: true });
  await settle(5);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }, { type: 'peek' }]);
  box.blur();
  (box as unknown as { remove(): void }).remove();
  deliver({ type: 'unpeeked' });
  draw();
});

test('with the Overview at the top, dictation holds the preview and its end with the pointer outside ends it', async () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('b');
  // The host draws the preview, so the Overview's own reply box is b's.
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, overview: 'top' }, peek: { sessionId: 'b', host: 'this-mac' } }) });
  await settle(5);
  deliver({ type: 'dictation', state: 'listening' });
  leave();
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  deliver({ type: 'dictation', state: 'transcribing' });
  over('b');
  leave();
  await settle(5);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  deliver({ type: 'dictation', state: 'idle' });
  await settle(5);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }, { type: 'peek' }]);
  deliver({ type: 'unpeeked' });
  draw();
});

test('with the Overview at the top, a preview ended before the host drew it lets go of the held height', () => {
  draw({ overview: 'top' });
  leave();
  deliver({ type: 'unpeeked' });
  delete document.documentElement.dataset.fch;
  over('c');
  expect(document.documentElement.dataset.fch).toBe('1');
  leave();
  expect(document.documentElement.dataset.fch).toBeUndefined();
  deliver({ type: 'unpeeked' });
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
