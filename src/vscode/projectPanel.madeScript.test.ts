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

test('a redraw keeps the list open after its row was fitted (owner, live on 0.9.507: it still closed while the agent worked)', async () => {
  // In the editor the strip has a width, so fitStrip marks it data-fit; the markup never carries
  // that mark, and counting it rebuilt the row, and closed its list, on every redraw.
  const proto = window.HTMLElement.prototype as unknown as object;
  const width = Object.getOwnPropertyDescriptor(proto, 'clientWidth');
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get(this: HTMLElement) { return this.classList?.contains('cstrip') ? 300 : 0; } });
  try {
    tick++;
    deliver({ type: 'html', tab: 'sessions', html: draw() });
    expect($('.card[data-session="a"] .cstrip').dataset.fit).toBe('300');
    if (!list('a').open) await openList('a');
    const before = list('a');
    tick++;
    deliver({ type: 'html', tab: 'sessions', html: draw() });
    expect(list('a')).toBe(before);
    expect(list('a').open).toBe(true);
  } finally {
    if (width) Object.defineProperty(proto, 'clientWidth', width); else delete (proto as Record<string, unknown>).clientWidth;
  }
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

// happy-dom lays nothing out, so a strip's widths come from one fixed model: an icon and padding
// per drawn chip plus 6.5 px per drawn character, 4 px between chips; a moved chip draws nothing.
const drawnText = (c: HTMLElement) => {
  const parts = [...c.querySelectorAll(':scope > .mgo, :scope > .mmore > summary')].map((t) => t.textContent ?? '');
  return parts.length ? parts.join('') : (c.textContent ?? '').trim();
};
const shown = (strip: HTMLElement) => ([...strip.children] as unknown as HTMLElement[]).filter((c) => !c.classList.contains('mx'));
// Every strip is that wide: a patch replaces a fitted strip, and the new one must measure too.
let stripWidth = 0;
const proto = window.HTMLElement.prototype;
for (const [name, strip] of [['clientWidth', () => stripWidth], ['scrollWidth', (s: HTMLElement) => shown(s).reduce((w, c, i) => w + 24 + drawnText(c).length * 6.5 + (i ? 4 : 0), 0)]] as const) {
  const mine = Object.getOwnPropertyDescriptor(proto, name);
  const own = mine ?? Object.getOwnPropertyDescriptor(window.Element.prototype, name)!;
  Object.defineProperty(proto, name, { configurable: true, get(this: HTMLElement) { return this.classList?.contains('cstrip') ? strip(this) : own.get!.call(this); } });
  // happy-dom shares its element classes between windows, so the next test file gets them back.
  afterAll(() => { if (mine) Object.defineProperty(proto, name, mine); else delete (proto as unknown as Record<string, unknown>)[name]; });
}
const sizeStrip = (strip: HTMLElement, width: number) => {
  stripWidth = width;
  delete strip.dataset.fit;
};
const mover = (strip: HTMLElement) => strip.querySelector(':scope > .mover') as unknown as HTMLElement;
const moverList = (strip: HTMLElement) => mover(strip).querySelector('.mmore') as unknown as HTMLDetailsElement;
const menuOf = (strip: HTMLElement) => ([...mover(strip).querySelectorAll('.mmenu > :not(hr)')] as unknown as HTMLElement[])
  .map((n) => n.querySelector('.mrt')!.textContent ?? '');
// Every chip left in the row shows words, never a bare icon.
const noBareIcon = (strip: HTMLElement) => expect(shown(strip).filter((c) => !drawnText(c).trim())).toEqual([]);

// A card whose shared pages lead and whose PRs, ticket and page do not fit: they move whole into
// one trailing +4 ▾ (2 PRs, the ticket, the page), whose list names each under its app.
const prUrl = (n: number) => `https://github.com/phnx-labs/agents-cli/pull/${n}`;
const fullMade = (s: Row) => ({
  prs: [], ticket: 'PHNX-4705', folders: [],
  items: madeItems({ facts: [],
    prs: [{ url: prUrl(7219), ownerRepo: 'phnx-labs/agents-cli', number: 7219 }, { url: prUrl(243), ownerRepo: 'phnx-labs/agents-cli', number: 243 }],
    touched: [], said: '',
    files: [{ path: '/w/.agents/artifacts/2026-12-07/release-notes/index.html', name: 'index.html', title: 'Release notes', editedAtMs: NOW - 5 * 60_000 }],
    shared: [share(s.sessionId, 'one', 1), share(s.sessionId, 'two', 2), share(s.sessionId, 'three', 3)],
    fact: (k: string) => (k === prUrl(7219) ? { url: prUrl(7219), slug: 'phnx-labs/agents-cli', number: 7219, title: 'Sixtyfour: finish its setup', word: 'Conflicts', tone: 'bad' as const, ready: false, atMs: NOW - 3_600_000 } : undefined),
    known: [], opened: () => undefined, since: NOW - 86_400_000,
  }),
});
const full = () => renderSessions([row('f', 0, { ticket: 'PHNX-4705', lastResponse: `Update ${tick}.` })], NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: fullMade });
const fullStrip = () => $('.card[data-session="f"] .cstrip');
const redraw = () => { tick++; deliver({ type: 'html', tab: 'sessions', html: full() }); };

test('chips that do not fit move whole into one +N ▾ whose list is one row each, no headings', () => {
  deliver({ type: 'html', tab: 'sessions', html: full() });
  sizeStrip(fullStrip(), 180);
  redraw();
  const strip = fullStrip();
  expect(strip.scrollWidth).toBeLessThanOrEqual(strip.clientWidth);
  expect(shown(strip).map((c) => c.dataset.app ?? c.className)).toEqual(['pages', 'chip mi mover']);
  // Release notes is a page, so it rides the Pages chip with the shares (owner, 2026-12-11: one chip per product).
  expect(drawnText(mover(strip))).toBe('+3 more');
  expect(menuOf(strip)).toEqual(['#7219 Sixtyfour: finish its setup', '#243', 'PHNX-4705']);
  // Each product's rows stay together, a hairline between products and no heading (owner, 2026-12-11 8:35 PM).
  expect(([...mover(strip).querySelectorAll('.mmenu > *')] as unknown as HTMLElement[]).map((n) => n.tagName === 'HR' ? '—' : 'row')).toEqual(['row', 'row', '—', 'row']);
  // What this session made stays bold in the list too.
  expect(([...mover(strip).querySelectorAll('.mrow.mine')] as unknown as HTMLElement[]).map((r) => r.querySelector('.mrt')!.textContent)).toEqual(['#7219 Sixtyfour: finish its setup', '#243']);
  // A PR's word keeps its color in the list.
  expect((mover(strip).querySelector('.mrow .mw.pr-bad') as unknown as HTMLElement).textContent).toBe('Conflicts');
  noBareIcon(strip);
});

test('with room for everything there is no +N ▾ and every chip stays in the row', () => {
  sizeStrip(fullStrip(), 2000);
  redraw();
  expect(shown(fullStrip()).map((c) => c.dataset.app ?? c.className)).toEqual(['pages', 'github', 'chip']);
  noBareIcon(fullStrip());
  sizeStrip(fullStrip(), 180);
  redraw();
});

test('+N ▾ opens by its summary click, a redraw keeps it open under its chip, Esc closes it', async () => {
  sent.length = 0;
  (mover(fullStrip()).querySelector('summary') as unknown as HTMLElement).click();
  await settle();
  expect(moverList(fullStrip()).open).toBe(true);
  expect(sent).toEqual([]);
  redraw();
  expect($$('.mmore[open]')).toHaveLength(1);
  expect(moverList(fullStrip()).open).toBe(true);
  expect((mover(fullStrip()).querySelector('.mmenu') as unknown as HTMLElement).style.top).not.toBe('');
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }) as unknown as Event);
  expect($$('.mmore[open]')).toHaveLength(0);
});

test('a row in the +N ▾ list is reported seen, then opens, and the list closes', async () => {
  const strip = fullStrip();
  (mover(strip).querySelector('summary') as unknown as HTMLElement).click();
  await settle();
  sent.length = 0;
  (mover(strip).querySelectorAll('.mrow')[0] as unknown as HTMLElement).click();
  expect(sent).toEqual([{ type: 'seen', key: prUrl(7219) } as never, { type: 'open', url: prUrl(7219), external: false, sessionId: 'f' }]);
  expect($$('.mmore[open]')).toHaveLength(0);
  (mover(strip).querySelector('summary') as unknown as HTMLElement).click();
  await settle();
  sent.length = 0;
  (([...mover(strip).querySelectorAll('.mrow')] as unknown as HTMLElement[]).find((r) => r.textContent!.includes('PHNX-4705'))!).click();
  expect(sent).toEqual([{ type: 'ticketTab', id: 'PHNX-4705' } as never]);
});

// A card with no Made read yet draws its PRs, ticket and folder as plain chips; they move into
// the same +N ▾, the first PR keeping its whole number in the row.
test('a card with no Made read yet moves its PRs, ticket and folder into +N ▾ instead of clipping them', () => {
  const plainMade = () => ({
    prs: [{ label: 'agents-cli #7219', url: 'https://github.com/phnx-labs/agents-cli/pull/7219' }, { label: 'agi-ext #250', url: 'https://github.com/phnx-labs/agi-ext/pull/250' }],
    ticket: 'PHNX-4705',
    folders: [{ name: 'made-row', display: '.agents/artifacts/made-row', files: [{ name: 'index.html', path: '/w/.agents/artifacts/made-row/index.html' }], images: [] }],
  });
  const narrow = () => renderSessions([row('n', 0, { lastResponse: `Update ${tick}.` })], NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: plainMade });
  deliver({ type: 'html', tab: 'sessions', html: narrow() });
  const strip = $('.card[data-session="n"] .cstrip');
  expect(([...strip.children] as unknown as HTMLElement[]).map((c) => c.dataset.fold)).toEqual(['3', '3', '1', '1']);
  sizeStrip(strip, 215);
  tick++;
  deliver({ type: 'html', tab: 'sessions', html: narrow() });
  expect(strip.scrollWidth).toBeLessThanOrEqual(strip.clientWidth);
  expect(shown(strip).map(drawnText)).toEqual(['agents-cli #7219', '+3 more']);
  expect(menuOf(strip)).toEqual(['agi-ext #250', 'PHNX-4705', '.agents/artifacts/made-row']);
  noBareIcon(strip);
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
  sizeStrip($('.cstrip'), 2000);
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
