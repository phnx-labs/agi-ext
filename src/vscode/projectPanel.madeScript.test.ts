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
  items: madeItems({ facts: [],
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
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', 'getComputedStyle', script)(
  window, document, () => ({ postMessage: (m: { type: string }) => sent.push(m), getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* the thumbnails are not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600, window.getComputedStyle.bind(window),
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const $ = (sel: string) => main.querySelector(sel) as unknown as HTMLElement;
const $$ = (sel: string) => [...main.querySelectorAll(sel)] as unknown as HTMLElement[];
const list = (id: string) => $(`.card[data-session="${id}"] .chip.mi[data-app="pages"] .mmore`) as unknown as HTMLDetailsElement;
const settle = () => new Promise((r) => setTimeout(r, 0));
const openList = async (id: string) => { (list(id).querySelector('summary') as unknown as HTMLElement).click(); await settle(); };

deliver({ type: 'tab', tab: 'sessions' });
deliver({ type: 'html', tab: 'sessions', html: draw() });

test('a non-board Sessions card draws one chip per app with its +2 list closed', () => {
  expect($$('.card[data-session] .chip.mi[data-app="pages"] .mmore > summary').map((s) => s.textContent)).toEqual(['+2', '+2']);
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

test('only a scroll that moves the chip closes its list (owner video, 2026-12-12 2:52 AM)', async () => {
  const scroll = (el: unknown) => (el as HTMLElement).dispatchEvent(new window.Event('scroll') as unknown as Event);
  // The list's own scroll and another box keeping its newest step in view leave it open.
  scroll(list('a').querySelector('.mmenu'));
  scroll($('.card[data-session="b"]'));
  expect(list('a').open).toBe(true);
  // The panel scrolling carries the chip away, so the list closes.
  scroll(main);
  expect(list('a').open).toBe(false);
  await openList('a');
  // The page itself scrolling moves every chip.
  scroll(document);
  expect(list('a').open).toBe(false);
  await openList('a');
  expect(list('a').open).toBe(true);
});

test('a list that opens upward puts its newest row at the bottom, next to the chip', async () => {
  const chip = list('b').closest('.chip') as unknown as HTMLElement;
  const m = list('b').querySelector('.mmenu') as unknown as HTMLElement;
  Object.defineProperty(chip, 'getBoundingClientRect', { configurable: true, value: () => ({ left: 10, top: 570, bottom: 590, right: 100, width: 90, height: 20 }) });
  Object.defineProperty(m, 'offsetHeight', { configurable: true, get: () => 120 });
  try {
    await openList('b');
    expect(m.classList.contains('up')).toBe(true);
    expect(page).toContain('.mmenu.up:not([hidden]) { display: flex; flex-direction: column-reverse; }');
  } finally {
    delete (chip as unknown as Record<string, unknown>).getBoundingClientRect;
    delete (m as unknown as Record<string, unknown>).offsetHeight;
    list('b').open = false;
    await settle();
  }
  // Room below: the list opens downward in its own order, newest first.
  await openList('b');
  expect(m.classList.contains('up')).toBe(false);
  list('b').open = false;
  await openList('a');
});

test('a click inside the list that misses a row, or on the chip\'s border, reaches no card', () => {
  for (const el of [list('a').querySelector('.mmenu')]) {
    sent.length = 0;
    (el as unknown as HTMLElement).dispatchEvent(new window.MouseEvent('click', { bubbles: true }) as unknown as Event);
    expect(sent).toEqual([]);
    expect(list('a').open).toBe(true);
  }
  sent.length = 0;
  $('.card[data-session="a"] .chip.mi[data-app="pages"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }) as unknown as Event);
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
  expect(sent).toEqual([{ type: 'seen', key: second } as never, { type: 'open', url: second, external: false, sessionId: 'b' }]);
  expect(list('b').open).toBe(false);
});

// happy-dom lays nothing out, so a row's widths are set by hand: 180 px of room, 600 px of chips.
const proto = window.HTMLElement.prototype;
for (const [name, width] of [['clientWidth', 180], ['scrollWidth', 600]] as const) {
  const mine = Object.getOwnPropertyDescriptor(proto, name);
  const own = mine ?? Object.getOwnPropertyDescriptor(window.Element.prototype, name)!;
  Object.defineProperty(proto, name, { configurable: true, get(this: HTMLElement) { return this.classList?.contains('cstrip') ? width : own.get!.call(this); } });
  // happy-dom shares its element classes between windows, so the next test file gets them back.
  afterAll(() => { if (mine) Object.defineProperty(proto, name, mine); else delete (proto as unknown as Record<string, unknown>)[name]; });
}

// A card whose shared pages lead, then its PRs, then its ticket: more than its row has room for.
const prUrl = (n: number) => `https://github.com/phnx-labs/agents-cli/pull/${n}`;
const fullMade = (s: Row) => ({
  prs: [], ticket: 'PHNX-4705', folders: [],
  items: madeItems({ facts: [],
    prs: [{ url: prUrl(7219), ownerRepo: 'phnx-labs/agents-cli', number: 7219 }, { url: prUrl(243), ownerRepo: 'phnx-labs/agents-cli', number: 243 }],
    touched: [], said: '',
    files: [{ path: '/w/.agents/artifacts/2026-12-07/release-notes/index.html', name: 'index.html', title: 'Release notes', editedAtMs: NOW - 5 * 60_000 }],
    shared: [share(s.sessionId, 'one', 1), share(s.sessionId, 'two', 2), share(s.sessionId, 'three', 3)],
    fact: () => undefined, known: [], opened: () => undefined, since: NOW - 86_400_000,
  }),
});
const full = () => renderSessions([row('f', 0, { ticket: 'PHNX-4705', lastResponse: `Update ${tick}.` })], NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: fullMade });
const fullStrip = () => $('.card[data-session="f"] .cstrip');
const redraw = () => { tick++; deliver({ type: 'html', tab: 'sessions', html: full() }); };
const wheel = (el: HTMLElement, deltaX: number, deltaY: number) => {
  const e = new window.WheelEvent('wheel', { deltaX, deltaY, bubbles: true, cancelable: true }) as unknown as WheelEvent;
  el.dispatchEvent(e);
  return e.defaultPrevented;
};

test('a row short of room keeps one chip per product in one line that scrolls sideways, never a mixed +N more (owner, 2026-12-12 10:47 PM)', () => {
  deliver({ type: 'html', tab: 'sessions', html: full() });
  const strip = fullStrip();
  expect(([...strip.children] as unknown as HTMLElement[]).map((c) => c.dataset.app ?? c.className)).toEqual(['pages', 'github', 'chip']);
  expect(strip.querySelector('.mover')).toBeNull();
  expect(strip.textContent).not.toContain('more');
  expect(page).toContain('.cstrip { display: flex; gap: 4px; align-items: center; flex-wrap: nowrap; overflow-x: auto;');
  // The one wrap is the right sidebar's Overview card's (owner, 2026-12-19); a list's row never wraps.
  expect(page.match(/[^\n]*flex-wrap: wrap; row-gap: 4px[^\n]*/g)).toEqual(['  body.overview .card.front .fc-made .cstrip { flex-wrap: wrap; row-gap: 4px; }']);
  expect(document.body.classList.contains('overview')).toBe(false);
  // Each product keeps its own list: the PRs' +1 ▾ lists both PRs and nothing else.
  const prs = strip.querySelector('.chip.mi[data-app="github"]') as unknown as HTMLElement;
  expect(([...prs.querySelectorAll('.mmenu .mrt')] as unknown as HTMLElement[]).map((r) => r.textContent)).toEqual(['#7219', '#243']);
});

test('the wheel over a row that runs past its card scrolls the row sideways, then lets the page scroll at its end', () => {
  const strip = fullStrip();
  strip.scrollLeft = 0;
  expect(wheel(strip.querySelector('.chip') as unknown as HTMLElement, 0, 60)).toBe(true);
  expect(strip.scrollLeft).toBe(60);
  // At its start, a wheel back toward it is the page's.
  strip.scrollLeft = 0;
  expect(wheel(strip, 0, -60)).toBe(false);
  // A sideways swipe is the row's own scroll, left to the browser.
  expect(wheel(strip, 60, 0)).toBe(false);
  // A pinch is a zoom, never the row's.
  // happy-dom's WheelEvent drops ctrlKey from its init, so the pinch sets it on the event.
  const pinch = Object.defineProperty(new window.WheelEvent('wheel', { deltaY: 60, bubbles: true, cancelable: true }), 'ctrlKey', { value: true }) as unknown as WheelEvent;
  strip.dispatchEvent(pinch);
  expect(pinch.defaultPrevented).toBe(false);
  expect(strip.scrollLeft).toBe(0);
});

test('the wheel over an open list in the row scrolls the list, and the list stays open', async () => {
  const strip = fullStrip();
  strip.scrollLeft = 0;
  const d = strip.querySelector('.chip.mi[data-app="pages"] .mmore') as unknown as HTMLDetailsElement;
  (d.querySelector('summary') as unknown as HTMLElement).click();
  await settle();
  expect(wheel(d.querySelector('.mrow') as unknown as HTMLElement, 0, 60)).toBe(false);
  expect(strip.scrollLeft).toBe(0);
  expect(d.open).toBe(true);
  d.open = false;
});

test('a redraw keeps the row where it was scrolled and its open list open', async () => {
  const strip = fullStrip();
  strip.scrollLeft = 120;
  const d = strip.querySelector('.chip.mi[data-app="github"] .mmore') as unknown as HTMLDetailsElement;
  (d.querySelector('summary') as unknown as HTMLElement).click();
  await settle();
  redraw();
  expect(fullStrip()).toBe(strip);
  expect(strip.scrollLeft).toBe(120);
  expect(d.open).toBe(true);
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }) as unknown as Event);
  expect(d.open).toBe(false);
});

test('a card with no Made read yet keeps its PRs, ticket and folder as chips in the same scrolling row', () => {
  const plainMade = () => ({
    prs: [{ label: 'agents-cli #7219', url: 'https://github.com/phnx-labs/agents-cli/pull/7219' }, { label: 'agi-ext #250', url: 'https://github.com/phnx-labs/agi-ext/pull/250' }],
    ticket: 'PHNX-4705',
    folders: [{ name: 'made-row', display: '.agents/artifacts/made-row', files: [{ name: 'index.html', path: '/w/.agents/artifacts/made-row/index.html' }], images: [] }],
  });
  deliver({ type: 'html', tab: 'sessions', html: renderSessions([row('n', 0, { lastResponse: `Update ${++tick}.` })], NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: plainMade }) });
  const strip = $('.card[data-session="n"] .cstrip');
  expect(([...strip.children] as unknown as HTMLElement[]).map((c) => (c.textContent ?? '').trim())).toEqual(['agents-cli #7219', 'agi-ext #250', 'PHNX-4705', '1']);
  expect((strip.lastElementChild as unknown as HTMLElement).dataset.artifact).toBe('/w/.agents/artifacts/made-row/index.html');
  expect(strip.querySelector('.mover')).toBeNull();
});

// The row's prFacts (agents-cli 1.23.74): two PRs this session opened, one merged with 3 commits
// and one Ready with 1, and one it reviewed. Its PR chip's +2 ▾ lists what it opened first, bold,
// with each PR's facts, then what it touched, led by the action.
test('a PR list runs newest first (owner, 2026-12-12 2:02 AM): what this session opened bold with its facts, what it touched muted and led by the action, with no headings', async () => {
  const fact = (n: number, o: object) => ({ url: prUrl(n), number: n, repo: 'phnx-labs/agents-cli', isDraft: false, checkItems: [], ...o });
  const factsMade = () => ({
    prs: [], ticket: null, folders: [],
    items: madeItems({
      prs: [{ url: prUrl(580), ownerRepo: 'phnx-labs/agents-cli', number: 580 }, { url: prUrl(574), ownerRepo: 'phnx-labs/agents-cli', number: 574 }],
      facts: [
        fact(580, { title: 'The stop judge also judges the goal', state: 'open', checks: 'passing', mergeable: 'mergeable', review: 'approved', headSha: 'feedbee', commits: 1, updatedAtMs: NOW - 23 * 3600_000, created: true }),
        fact(574, { title: 'A turn’s verdict survives a resume', state: 'merged', commits: 3, updatedAtMs: NOW - 3600_000, mergedAtMs: NOW - 2 * 3600_000, created: true }),
        fact(248, { title: 'Goal chip needs agents-cli 1.23.72', state: 'merged', commits: 1, updatedAtMs: NOW - 9 * 3600_000, mergedAtMs: NOW - 9 * 3600_000, created: false }),
      ],
      touched: [{ url: prUrl(248), number: 248, repo: 'phnx-labs/agents-cli', action: 'reviewed' }],
      files: [], said: '', shared: [], fact: () => undefined, known: [], opened: () => undefined, since: NOW - 86_400_000,
    }),
  });
  deliver({ type: 'html', tab: 'sessions', html: renderSessions([row('p', 0, { lastResponse: `Update ${++tick}.` })], NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: factsMade }) });
  const chip = $('.card[data-session="p"] .chip.mi[data-app="github"]');
  (chip.querySelector('.mmore > summary') as unknown as HTMLElement).click();
  await settle();
  const lines = ([...chip.querySelectorAll('.mmenu > *')] as unknown as HTMLElement[]).map((n) =>
    `${n.classList.contains('mine') ? 'bold' : 'muted'} | ${n.querySelector('.mrt')!.textContent} | ${n.querySelector('.mf')!.textContent}`);
  expect(lines).toEqual([
    'bold | #574 A turn’s verdict survives a resume | Merged·2h',
    'muted | #248 Goal chip needs agents-cli 1.23.72 | reviewed·Merged·9h',
    'bold | #580 The stop judge also judges the goal | Ready·23h',
  ]);
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }) as unknown as Event);
});
