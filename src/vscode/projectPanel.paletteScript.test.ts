// ⌘K drawn by the Project panel's own page, in happy-dom with the real script: the host's
// rows open the overlay, typing filters them in place (an exact id leads), ↑↓ and Enter
// pick one, a thumbnail opens a quick look, and Esc closes it all.
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { renderPalette } = await import('../core/projectPanel');
type Row = import('../core/projectPanel').SessionLike;

const NOW = Date.parse('2026-10-19T02:00:00Z');
const row = (id: string, o: Partial<Row> = {}): Row => ({
  sessionId: id, host: 'zion', title: `Task ${id}`, label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: '', agentType: 'claude',
  activity: '', ticket: null, lastActivityMs: NOW - 60_000, confirmedProject: 'agi', cwd: '/home/me/src/agi-ext', ...o,
});
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agi-ext', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const FOLDERS = ['/Users/me/src/agi-ext'];
const HTML = renderPalette([
  { row: row('aaaaaaaa-1', { title: 'Body alignment', tabHere: true, tabIndex: 2 }), made: null, images: [{ uri: 'vscode-resource:/a.png', path: '/h/.agents/.history/attachments/a.png', label: 'a.png' }] },
  { row: row('bbbbbbbb-2', { title: 'MCP server plan', phase: 'running', liveStatus: 'running', branch: 'feat/zebra-stripes' }), made: null, images: [] },
  { row: row('cccccccc-3', { title: 'Old ended', phase: 'done', liveStatus: 'closed', recap: { text: 'Shipped it.', at: '' }, lastResponse: 'The Apps tab says none, so trying Intuit\'s older app dashboard.' }), made: { prs: [{ label: 'agi-ext #12', url: 'https://github.com/o/agi-ext/pull/12' }], ticket: null, folders: [] }, images: [] },
  { row: row('99999999-9', { title: 'Rush pricing page', cwd: '/home/me/src/rush', lastResponse: 'Opened agents #282 for the pricing copy.' }), made: { prs: [{ label: 'agents #282', url: 'https://github.com/o/agents/pull/282' }], ticket: null, folders: [] }, images: [] },
], NOW, new Set(), HERE, FOLDERS);

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const sent: { type: string; sessionId?: string; here?: boolean }[] = [];
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: (m: { type: string }) => sent.push(m), getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* the thumbnails are not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const $ = (sel: string) => document.querySelector(sel) as unknown as HTMLElement;
const input = () => $('#kq') as HTMLInputElement;
const key = (k: string) => input().dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true }) as unknown as Event);
const shown = () => [...document.querySelectorAll('.krow:not([hidden])')].sort((a, b) => Number((a as HTMLElement).style.order) - Number((b as HTMLElement).style.order)).map((r) => (r as HTMLElement).dataset.title);
const picked = () => ($('.krow[aria-selected="true"]') as HTMLElement | null)?.dataset.title;
const type = (q: string) => { input().value = q; input().dispatchEvent(new window.Event('input') as unknown as Event); };

deliver({ type: 'tab', tab: 'sessions' });

test('the host\'s rows open the overlay with the first selected and the box focused', () => {
  expect($('.kscrim').hidden).toBe(true);
  deliver({ type: 'palette', html: HTML, waiting: false });
  expect($('.kscrim').hidden).toBe(false);
  // What runs comes before an idle turn; an ended session is last.
  expect(shown()).toEqual(['MCP server plan', 'Body alignment', 'Old ended']);
  expect(picked()).toBe('MCP server plan');
  expect(document.activeElement).toBe(input() as unknown as Element);
});

test('typing filters in place; an exact id leads; nothing matching says so', () => {
  type('mcp');
  expect(shown()).toEqual(['MCP server plan']);
  expect(picked()).toBe('MCP server plan');
  type('cccccccc');
  expect(shown()).toEqual(['Old ended']);
  type('zzz');
  expect(shown()).toEqual([]);
  expect($('.kempty').textContent).toBe('Nothing matches “zzz”');
  type('');
  expect(shown()).toHaveLength(3);
});

test('a stream update keeps what you typed and selected', () => {
  type('a');
  key('ArrowDown');
  const before = picked();
  deliver({ type: 'palette', html: HTML, waiting: false });
  expect(input().value).toBe('a');
  expect(picked()).toBe(before);
});

test('↑↓ then Enter goes to that session and closes; Esc closes without going', () => {
  type('');
  key('ArrowDown'); key('ArrowDown'); key('ArrowUp');
  expect(picked()).toBe('Body alignment');
  sent.length = 0;
  key('Enter');
  expect(sent).toEqual([{ type: 'paletteClosed' }, { type: 'paletteGo', sessionId: 'aaaaaaaa-1', host: 'zion', here: true }]);
  expect($('.kscrim').hidden).toBe(true);
  deliver({ type: 'palette', html: HTML, waiting: false });
  sent.length = 0;
  key('Escape');
  expect(sent).toEqual([{ type: 'paletteClosed' }]);
  expect($('.kscrim').hidden).toBe(true);
});

test('a session with a tab here says so; a thumbnail opens a quick look that space closes', () => {
  deliver({ type: 'palette', html: HTML, waiting: false });
  const th = $('.krow[data-title="Body alignment"] .kth');
  th.click();
  expect($('.kql').hidden).toBe(false);
  expect(($('.kql img') as HTMLImageElement).getAttribute('src')).toBe('vscode-resource:/a.png');
  expect($('.kscrim').hidden).toBe(false);
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: ' ', bubbles: true }) as unknown as Event);
  expect($('.kql').hidden).toBe(true);
  sent.length = 0;
  $('.krow[data-title="Body alignment"] .kt').click();
  expect(sent.at(-1)).toEqual({ type: 'paletteGo', sessionId: 'aaaaaaaa-1', host: 'zion', here: true });
});

test('before the stream has spoken it says so instead of an empty list', () => {
  deliver({ type: 'palette', html: '', waiting: true });
  expect($('.klist').textContent).toBe('Waiting for the session stream…');
  key('Escape');
});

test('⌘K or Ctrl+K inside the panel asks the host to open it, and goes no further', () => {
  sent.length = 0;
  const e = new window.KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true });
  let reached = false;
  window.addEventListener('keydown', () => { reached = true; });
  document.body.dispatchEvent(e as unknown as Event);
  expect(sent).toEqual([{ type: 'search' }]);
  expect(e.defaultPrevented).toBe(true);
  expect(reached).toBe(false);
});

// Owner screenshot, 2026-10-19 11:32 PM: a word the agent said finds its session, and the
// row shows those words with the match marked in place of its recap line until they change.
test('a word only said in the session finds it and shows where; clearing gives the row its line back', () => {
  deliver({ type: 'palette', html: HTML, waiting: false });
  type('intuit');
  expect(shown()).toEqual(['Old ended']);
  const note = $('.krow[data-title="Old ended"] .knote');
  expect(note.textContent).toBe('\u2026none, so trying Intuit\'s older app dashboard.');
  expect(note.querySelector('mark.khit')!.textContent).toBe('Intuit');
  type('mcp');
  type('');
  expect($('.krow[data-title="Old ended"] .knote').textContent).toBe('Shipped it.');
  expect(!!$('.krow[data-title="Old ended"] mark')).toBe(false);
  // A match only in what the row does not draw (its branch) becomes its second line, marked.
  type('zebra');
  expect(shown()).toEqual(['MCP server plan']);
  expect($('.krow[data-title="MCP server plan"] .knote mark.khit')!.textContent).toBe('zebra');
  type('');
  expect(!!$('.krow[data-title="MCP server plan"] mark')).toBe(false);
  // A row with chips keeps its recap hidden until the recap is where it matched.
  expect($('.krow[data-title="Old ended"] .knote').classList.contains('kalt')).toBe(true);
  type('shipped');
  expect($('.krow[data-title="Old ended"] .knote').classList.contains('why')).toBe(true);
  expect($('.krow[data-title="Old ended"] .knote mark.khit')!.textContent).toBe('Shipped');
  type('');
  expect($('.krow[data-title="Old ended"] .knote').classList.contains('why')).toBe(false);
  // A word that is one of Object's own keys filters like any other instead of stopping the filter.
  type('constructor');
  expect(shown()).toEqual([]);
  key('Escape');
});

// Owner screenshot, 2026-11-11 11:18 PM: "where rush sign" finds the session that made the
// page; the words are marked on its chip, as a browser's find marks them, and no line says why
// (owner, 2026-12-09: no "Matched its PR" line).
test('a page title finds the session that made it; the words are marked on its chip and nothing explains it', () => {
  const made = renderPalette([{ row: row('eeeeeeee-5', { title: 'Alerts - Better sign ups', recap: { text: 'Shipped the alerts.', at: '' } }), images: [], made: { prs: [{ label: 'agents #6152', url: 'https://github.com/o/agents/pull/6152' }], ticket: null, folders: [
    { name: 'signups', display: '~/signups', files: [{ name: 'index.html', path: '/h/.agents/artifacts/2026-11-07/signups/index.html', title: 'Where Rush signups come from, and what PostHog misses' }], images: [] },
  ] } }, { row: row('ffffffff-6', { title: 'Rush sign in page' }), made: null, images: [] }], NOW, new Set(), HERE, FOLDERS);
  deliver({ type: 'palette', html: made, waiting: false });
  type('where rush sign');
  expect(shown()).toEqual(['Alerts - Better sign ups']);
  const r = '.krow[data-title="Alerts - Better sign ups"]';
  const marks = [...document.querySelectorAll(r + ' mark.khit')].map((m) => [(m as HTMLElement).closest('.chip')?.getAttribute('data-artifact') ?? 'title', m.textContent]);
  expect(marks).toEqual([['title', 'sign'], ['/h/.agents/artifacts/2026-11-07/signups/index.html', 'Where'], ['/h/.agents/artifacts/2026-11-07/signups/index.html', 'Rush'], ['/h/.agents/artifacts/2026-11-07/signups/index.html', 'sign']]);
  expect($(r + ' .knote').classList.contains('why')).toBe(false);
  expect($(r + ' .knote').textContent).toBe('Shipped the alerts.');
  // New words clear the old marks.
  type('alerts');
  expect([...document.querySelectorAll(r + ' mark.khit')].map((m) => m.textContent)).toEqual(['Alerts', 'alerts']);
  expect(!!$(r + ' .chip mark')).toBe(false);
  // A strip that holds more than fits fades on that side before anyone scrolls it.
  const strip = $(r + ' .ksub');
  Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: 600 });
  Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 300 });
  type('alert');
  expect(strip.classList.contains('fr')).toBe(true);
  expect(strip.classList.contains('fl')).toBe(false);
  key('Escape');
});

test('an ask nothing here can bring forward opens in place on Enter, and a stream update keeps what you typed in its answer box', () => {
  const asks = renderPalette([{ row: row('dddddddd-4', {
    title: 'Sync latest changes', host: 'yosemite-s0', pidAlive: true, phase: 'waiting', liveStatus: 'waiting',
    attention: { key: 'k-sync', kind: 'question', state: 'open', openedAt: new Date(NOW - 60_000).toISOString(), question: { text: 'Merge it?' }, choices: [{ id: 'y', label: 'Yes' }] },
  }), made: null, images: [] }], NOW, new Set(), HERE, FOLDERS);
  deliver({ type: 'palette', html: asks, waiting: false });
  type('sync');
  sent.length = 0;
  key('Enter');
  expect(sent.filter((m) => m.type === 'paletteGo')).toEqual([]);
  expect($('.krow.open .kask')).not.toBeNull();
  const box = $('.krow.open [data-ask-input]') as HTMLInputElement;
  box.value = 'Yes, after the tests';
  box.focus();
  deliver({ type: 'palette', html: asks, waiting: false });
  expect(($('.krow.open [data-ask-input]') as HTMLInputElement).value).toBe('Yes, after the tests');
  expect(document.activeElement).toBe($('.krow.open [data-ask-input]'));
});

// Owner, 2026-12-09: "this search is showing me sessions from the other workspace window".
test('only this window\'s sessions list; another window\'s matches wait behind one line, and a live match leads an ended one', () => {
  deliver({ type: 'palette', html: HTML, waiting: false });
  type('');
  expect(shown()).not.toContain('Rush pricing page');
  expect(!!$('.kother')).toBe(false);
  type('claude');
  expect(shown()).toEqual(['MCP server plan', 'Body alignment', 'Old ended']);
  expect($('.kother').textContent).toBe('1 match in other windowsShow \u2193');
  $('.kother').click();
  expect(shown()).toEqual(['MCP server plan', 'Body alignment', 'Old ended', 'Rush pricing page']);
  expect($('.kother').getAttribute('aria-expanded')).toBe('true');
  $('.kother').click();
  key('Escape');
});

// Owner, 2026-12-12: with nothing here, a match in another window is not hidden behind a click.
test('with no match in this window another window\'s matches list at once, and a PR number in any form is marked where it shows', () => {
  deliver({ type: 'palette', html: HTML, waiting: false });
  for (const q of ['282', '#282', 'pr 282']) {
    type(q);
    expect(shown()).toEqual(['Rush pricing page']);
    expect($('.kother').tagName).toBe('DIV');
    expect($('.kother').textContent).toBe('1 match in other windows');
  }
  expect($('.krow[data-title="Rush pricing page"] .chip mark.khit').textContent).toBe('#282');
  expect(!!$('.krow[data-title="Rush pricing page"] .knote.why')).toBe(false);
  key('Escape');
});

// Owner, 2026-12-14: "I definitely want things to be highlighted if, like, the PR is a match."
// A PR's title is not on its chip, so a match there becomes the row's second line, marked.
test('a PR\'s title finds the session and shows on its second line, marked; the chip strip keeps its PR', () => {
  const html = renderPalette([
    { row: row('dddddddd-4', { title: 'Skills tab', prFacts: [{ url: 'https://github.com/o/agents/pull/7504', title: 'Editable skills in the Skills tab' }] }), made: { prs: [{ label: 'agents #7504', url: 'https://github.com/o/agents/pull/7504' }], ticket: null, folders: [] }, images: [] },
    { row: row('eeeeeeee-5', { title: 'Editable things', phase: 'done', liveStatus: 'closed' }), made: null, images: [] },
  ], NOW, new Set(), HERE, FOLDERS);
  deliver({ type: 'palette', html, waiting: false });
  type('editable skills');
  expect(shown()).toEqual(['Skills tab']);
  const why = $('.krow[data-title="Skills tab"] .knote.why');
  expect(why.textContent).toBe('agents #7504 Editable skills in the Skills tab');
  expect([...why.querySelectorAll('mark.khit')].map((m) => m.textContent)).toEqual(['Editable', 'skills', 'Skills']);
  // A title match outranks it.
  type('editable');
  expect(shown()).toEqual(['Editable things', 'Skills tab']);
  key('Escape');
});

// Review of #312: with nothing here, only a direct match opens another window's rows on its own;
// a typo-only one stays behind Show, so a near miss never reads as an answer.
test('with no match here, another window\'s typo-only match stays behind Show', () => {
  deliver({ type: 'palette', html: HTML, waiting: false });
  type('pricng');
  expect(shown()).toEqual([]);
  expect($('.kother').tagName).toBe('BUTTON');
  expect($('.kother').textContent).toBe('1 match in other windowsShow ↓');
  key('Escape');
});

// Owner, 2026-12-14 6:24 AM: ⌘K pressed again closes it, and so does clicking a terminal or a tab.
test('⌘K pressed while it is open closes it, as Esc does', () => {
  deliver({ type: 'palette', html: HTML, waiting: false });
  sent.length = 0;
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }) as unknown as Event);
  expect($('.kscrim').hidden).toBe(true);
  expect(sent.map((m) => m.type)).toEqual(['paletteClosed']);
});

test('focus leaving the page asks the host, which closes it only when focus stayed in the window', () => {
  deliver({ type: 'palette', html: HTML, waiting: false });
  sent.length = 0;
  window.dispatchEvent(new window.Event('blur') as unknown as Event);
  expect(sent.map((m) => m.type)).toEqual(['paletteBlur']);
  // Focus came back to the page before the host answered: it stays open.
  const hasFocus = document.hasFocus;
  document.hasFocus = () => true;
  deliver({ type: 'paletteClose' });
  expect($('.kscrim').hidden).toBe(false);
  document.hasFocus = () => false;
  deliver({ type: 'paletteClose' });
  expect($('.kscrim').hidden).toBe(true);
  document.hasFocus = hasFocus;
  // Closed already, a blur asks nothing.
  sent.length = 0;
  window.dispatchEvent(new window.Event('blur') as unknown as Event);
  expect(sent).toEqual([]);
});
