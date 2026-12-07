// The Sessions tab's Made row (the approved prototype of 2026-12-07), in the panel's real script
// and patch in happy-dom: +N ▾ opens one list by its real <summary> click, a stream redraw keeps
// exactly that list open and back under its chip, a click inside a chip that misses its links
// reaches no card, and one Esc closes the list and nothing else.
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS, renderSessions } = await import('../core/projectPanel');
const { madeItems } = await import('../core/madeRow');
type Row = import('../core/projectPanel').SessionLike;

const NOW = Date.parse('2026-12-07T02:00:00Z');
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agi-ext', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const row = (id: string, i: number, o: Partial<Row> = {}): Row => ({
  sessionId: id, host: 'this-mac', title: `Task ${id}`, label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: `Done with ${id}.`, agentType: 'claude',
  activity: '', ticket: null, lastActivityMs: NOW - i * 60_000, confirmedProject: 'agi', tabHere: false, ...o,
});
// Two cards, each with three shared pages: two "+2" lists with the same summary text.
const share = (id: string, slug: string, min: number) => ({ url: `https://share.getrush.ai/me/${id}-${slug}`, atMs: NOW - min * 60_000 });
const madeFor = (s: Row) => ({
  prs: [], ticket: null, folders: [],
  items: madeItems({
    prs: [], touched: [], files: [], said: '', shared: [share(s.sessionId, 'one', 1), share(s.sessionId, 'two', 2), share(s.sessionId, 'three', 3)],
    fact: () => undefined, known: [], opened: () => undefined, since: NOW - 86_400_000,
  }),
});
let tick = 0;
// Each draw changes the cards' latest words, so the patch rewrites them in place as a stream update does.
const draw = () => renderSessions([row('a', 0, { lastResponse: `Update ${tick}.` }), row('b', 1, { lastResponse: `Update ${tick}.` })], NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor });

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const sent: { type: string; sessionId?: string; url?: string }[] = [];
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
const main = document.querySelector('main') as unknown as HTMLElement;
(window.HTMLElement.prototype as unknown as { animate(): unknown }).animate = function () { return {}; };
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: (m: { type: string }) => sent.push(m), getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* the thumbnails are not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const $ = (sel: string) => main.querySelector(sel) as unknown as HTMLElement;
const $$ = (sel: string) => [...main.querySelectorAll(sel)] as unknown as HTMLElement[];
const list = (id: string) => $(`.card[data-session="${id}"] .chip.mi.shared .mmore`) as unknown as HTMLDetailsElement;
const settle = () => new Promise((r) => setTimeout(r, 0));
const openList = async (id: string) => { (list(id).querySelector('summary') as unknown as HTMLElement).click(); await settle(); };

deliver({ type: 'tab', tab: 'sessions' });
deliver({ type: 'html', tab: 'sessions', html: draw() });

test('a non-board Sessions card draws one chip per app with its +2 list closed', () => {
  expect($$('.card[data-session] .chip.mi.shared .mmore > summary').map((s) => s.textContent)).toEqual(['+2', '+2']);
  expect($$('.mmore[open]')).toHaveLength(0);
});

test('+N ▾ opens by its summary click, posts nothing, and lies under its chip', async () => {
  sent.length = 0;
  await openList('a');
  expect(list('a').open).toBe(true);
  expect(sent).toEqual([]);
  expect((list('a').querySelector('.mmenu') as unknown as HTMLElement).style.top).not.toBe('');
});

test('a stream redraw keeps exactly the one open list open, back under its chip', async () => {
  tick++;
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  expect($('.card[data-session="a"] .said, .card[data-session="a"] .line').textContent).toContain(`Update ${tick}`);
  expect($$('.mmore[open]')).toHaveLength(1);
  expect(list('a').open).toBe(true);
  expect(list('b').open).toBe(false);
  expect((list('a').querySelector('.mmenu') as unknown as HTMLElement).style.top).not.toBe('');
});

test('a click inside the list that misses a row, or on the chip\'s border, reaches no card', () => {
  for (const el of [list('a').querySelector('.mhd'), list('a').querySelector('.mmenu')]) {
    sent.length = 0;
    (el as unknown as HTMLElement).dispatchEvent(new window.MouseEvent('click', { bubbles: true }) as unknown as Event);
    expect(sent).toEqual([]);
    expect(list('a').open).toBe(true);
  }
  sent.length = 0;
  $('.card[data-session="a"] .chip.mi.shared').dispatchEvent(new window.MouseEvent('click', { bubbles: true }) as unknown as Event);
  expect(sent).toEqual([]);
  expect($$('.card.sel')).toHaveLength(0);
});

test('one Esc closes the list and nothing else', async () => {
  if (!list('a').open) await openList('a');
  let after = 0;
  const count = () => { after++; };
  document.addEventListener('keydown', count);
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }) as unknown as Event);
  document.removeEventListener('keydown', count);
  expect(list('a').open).toBe(false);
  expect(after).toBe(0);
});

test('a row opens its page, is reported seen, and closes the list', async () => {
  await openList('b');
  sent.length = 0;
  (list('b').querySelectorAll('.mrow')[1] as unknown as HTMLElement).click();
  const second = 'https://share.getrush.ai/me/b-two';
  expect(sent).toEqual([{ type: 'seen', key: second } as never, { type: 'open', url: second, external: false }]);
  expect(list('b').open).toBe(false);
});

// A card with no Made read yet draws its PRs, ticket and folder as plain chips. Each carries a
// fold priority, so a narrow row folds the ticket, the folder and then the second PR to their
// marks, and the first PR keeps its whole number. happy-dom lays nothing out, so the strip's
// widths come from one fixed model: an icon and padding per chip plus 6.5 px per drawn character.
test('a card with no Made read yet folds its PRs, ticket and folder instead of clipping them', () => {
  const plainMade = () => ({
    prs: [{ label: 'agents-cli #7219', url: 'https://github.com/phnx-labs/agents-cli/pull/7219' }, { label: 'agi-ext #250', url: 'https://github.com/phnx-labs/agi-ext/pull/250' }],
    ticket: 'PHNX-4705',
    folders: [{ name: 'made-row', display: '.agents/artifacts/made-row', files: [{ name: 'index.html', path: '/w/.agents/artifacts/made-row/index.html' }], images: [] }],
  });
  const narrow = () => renderSessions([row('n', 0)], NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: plainMade });
  deliver({ type: 'html', tab: 'sessions', html: narrow() });
  const strip = $('.card[data-session="n"] .cstrip');
  const chips = () => [...strip.children] as unknown as HTMLElement[];
  const drawn = (c: HTMLElement) => c.classList.contains('mc') ? '' : [...c.querySelectorAll('.mt, .mn')].map((t) => t.textContent).join('');
  const width = (c: HTMLElement) => 24 + drawn(c).length * 6.5;
  Object.defineProperty(strip, 'clientWidth', { get: () => 215 });
  Object.defineProperty(strip, 'scrollWidth', { get: () => chips().reduce((w, c, i) => w + width(c) + (i ? 4 : 0), 0) });
  expect(chips().map((c) => c.dataset.fold)).toEqual(['3', '3', '1', '1']);
  delete strip.dataset.fit;
  deliver({ type: 'html', tab: 'sessions', html: narrow() });
  expect(strip.scrollWidth).toBeLessThanOrEqual(strip.clientWidth);
  expect(chips().map(drawn)).toEqual(['agents-cli #7219', '', '', '']);
});
