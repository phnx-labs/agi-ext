// Home (⌘⇧K, the approved prototypes of 2026-11-26, 2026-12-02 and 2026-12-04): the panel's real
// script and patch in happy-dom, drawn in board mode. One click on a card goes to its session, its
// peek icon opens the peek beside the board, the pointer on a card shows it in the panel's pinned
// card; each card carries its last three steps and its age at the bottom; what needs you, a turn
// that stopped short included, sits in the Needs you lane and answers there with one message;
// Grid or Columns; the keys; a PR or page opened from a Made row is reported seen; a ready PR's
// ring starts Review's merge flow without going to the session.
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS, renderSessions, prFacts, parsePrs } = await import('../core/projectPanel');
const { bothPanels } = await import('../testing/panelPages');
const { madeItems } = await import('../core/madeRow');
type Row = import('../core/projectPanel').SessionLike;

const NOW = Date.parse('2026-11-27T02:00:00Z');
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agi-ext', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const url = (n: number) => `https://github.com/me/x/pull/${n}`;
const facts = prFacts(parsePrs(JSON.stringify({ repositories: [{ slug: 'me/x', pullRequests: [
  { number: 7, title: 'ready one', url: url(7), ciState: 'SUCCESS', headSha: 'abc1234', createdAt: new Date(NOW - 60_000).toISOString() },
] }] })).repos);
const row = (id: string, i: number, o: Partial<Row> = {}): Row => ({
  sessionId: id, host: 'this-mac', title: `Task ${id}`, label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: `Done with ${id}.`, agentType: 'claude',
  activity: '', ticket: null, lastActivityMs: NOW - i * 60_000, confirmedProject: 'agi', tabHere: false, ...o,
});
const rows: Row[] = [
  row('a', 0, { phase: 'idle', liveStatus: 'waiting', attention: { key: 'k-a', kind: 'question', state: 'open', openedAt: new Date(NOW - 120_000).toISOString(), question: { text: 'Ship it?', options: [{ label: 'Yes' }] } } }),
  row('b', 1, { timeline: { steps: [
    { text: 'Read the plan', at: new Date(NOW - 240_000).toISOString() },
    { text: 'Ran 4 commands', at: new Date(NOW - 180_000).toISOString() },
    { text: 'Ship it?', at: new Date(NOW - 150_000).toISOString(), source: 'user' },
    { text: 'Recap: you asked to ship it, and it is merged.', at: new Date(NOW - 120_000).toISOString() },
  ] } }),
  row('c', 2),
  // Idle, its last turn left work undone, its tab here: Needs you, and a reply types into that tab.
  row('d', 3, { tabHere: true, turnVerdict: { kind: 'not_done', quote: "I still haven't run Neon.", choices: ['Run it now', 'Skip it'], atMs: NOW - 180_000 },
    tokenCount: 30_000_000, durationMs: 5_760 * 60_000, activityHistogram: { buckets: [{ tools: 120 }, { tools: 66 }] }, subagents: [{}, {}], files: { total: 4 },
    timeline: { steps: [{ text: 'Recap: tried the credentials', at: new Date(NOW - 200_000).toISOString() }] } }),
  // Idle, its last turn ended on a question, elsewhere: Needs you, with no reply line (nothing here can type it).
  row('e', 4, { turnVerdict: { kind: 'asks', quote: 'Copy them into LinkedIn yourself?', choices: ['Yes'], atMs: NOW - 240_000 } }),
  // A verdict you already answered (you wrote after it) is no longer a stop.
  row('f', 5, { turnVerdict: { kind: 'asks', quote: 'Old question?', choices: [], atMs: NOW - 600_000 }, userTurns: [{ atMs: NOW - 300_000 }] }),
];
const madeFor = (s: Row) => ({
  prs: [], ticket: null, folders: [],
  items: madeItems({ facts: [],
    prs: s.sessionId === 'b' ? [{ url: url(7), ownerRepo: 'me/x', number: 7 }] : [], touched: [],
    files: s.sessionId === 'c' ? [{ path: '/home/me/.agents/artifacts/p/index.html', name: 'index.html', title: 'A page', editedAtMs: NOW - 60_000 }] : [],
    said: s.sessionId === 'a' ? 'Waiting on you before #7 can go in. Notes: https://share.getrush.ai/me/release-notes.' : s.sessionId === 'c' ? 'Drafted it at https://claude.ai/public/artifacts/ab12-cd' : '',
    shared: s.sessionId === 'a' ? [{ url: 'https://share.getrush.ai/me/release-notes', atMs: NOW - 120_000 }] : s.sessionId === 'c' ? [{ url: 'https://claude.ai/public/artifacts/ab12-cd', atMs: NOW - 90_000 }] : [], fact: (k) => facts.find((f) => f.url.toLowerCase() === k), known: facts, opened: () => undefined, since: NOW - 86_400_000,
  }),
});
// The built-in browser's open tabs: a dev server nothing made, session b's PR, session c's page.
const openPages = [
  { url: 'http://localhost:5173/', title: 'Dev build' },
  { url: url(7), title: 'ready one #7', icon: 'data:image/png;base64,AAAA' },
  { url: 'file:///home/me/.agents/artifacts/p/index.html#top', title: '' },
  { url: 'https://share.getrush.ai/me/release-notes', title: 'Release notes' },
];
// Pages you pinned, and the browser's history: an open page and a pinned one never repeat under Recent.
const pinnedPages = [{ url: 'https://linear.app/me/my-issues', name: 'My issues', title: 'Linear' }];
const recentPages = [
  { url: 'http://localhost:5173/', title: 'Dev build', time: NOW - 60_000 },
  { url: 'https://linear.app/me/my-issues', title: 'Linear', time: NOW - 120_000 },
  { url: 'https://open-vsx.org/extension/swarmify/swarm-ext', title: 'swarm-ext', time: NOW - 3 * 86_400_000 },
];
// Review's last read with a failing PR beside the ready one, and the Issues read.
const reviewFacts = [...facts, ...prFacts(parsePrs(JSON.stringify({ repositories: [{ slug: 'me/x', pullRequests: [
  { number: 8, title: 'red one', url: url(8), ciState: 'FAILURE', createdAt: new Date(NOW - 30_000).toISOString() },
] }] })).repos)];
const issues = [{ state: 'In Progress', tickets: [{ identifier: 'ACM-12', title: 'Doing it', url: null, description: '', priority: 2, milestone: null, assignee: null, assigneeAvatar: null, delegate: null }] }];
const draw = () => bothPanels(rows, NOW, { selectedId: null, frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, mergeWith: 'squash', openPages, pinnedPages, recentPages, review: reviewFacts, issues });

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:', '', 'board');
document.body.innerHTML = page.slice(page.indexOf('<body class="board">') + 20, page.indexOf('<script'));
document.body.className = 'board';
const sent: { type: string; sessionId?: string; host?: string; key?: string; path?: string; url?: string }[] = [];
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
const main = document.querySelector('main') as unknown as HTMLElement;
(window.HTMLElement.prototype as unknown as { animate(): unknown }).animate = function () { return {}; };
let state: Record<string, unknown> = {};
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'getComputedStyle', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: (m: { type: string }) => sent.push(m), getState: () => state, setState: (s: Record<string, unknown>) => { state = s; } }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* the thumbnails are not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, (el: Element) => window.getComputedStyle(el as never), 1200, 800,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const $ = (sel: string) => document.querySelector(sel) as unknown as HTMLElement;
const $$ = (sel: string) => [...main.querySelectorAll(sel)] as unknown as HTMLElement[];
const shown = () => $$('.grp .items .card').filter((c) => c.style.display !== 'none').map((c) => c.dataset.session);

deliver({ type: 'tab', tab: 'sessions' });
deliver({ type: 'html', tab: 'sessions', html: draw() });

const key = (k: string) => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true }) as unknown as Event);
const lane = () => $$('.lane .lw > .card').map((c) => c.dataset.session);

test('Home pins nothing, has one name and no view switch, and always shows its filter', () => {
  expect($$('.front-pin')).toHaveLength(0);
  expect(($('.frow') as unknown as { hidden: boolean }).hidden).toBe(false);
  expect($('.htitle').textContent).toBe('Home');
  expect(document.querySelector('[data-view]')).toBeNull();
  expect(($('[data-find]') as unknown as HTMLInputElement).placeholder).toBe('Filter everything');
  expect(document.querySelector('.bseg')).toBeNull();
});

test('Needs you holds the open ask, then the turns that stopped short, and they leave their groups', () => {
  expect(lane()).toEqual(['a', 'e', 'd']);
  expect(shown().sort()).toEqual(['b', 'c', 'f']);
  expect($('.lane .lh .n').textContent).toBe('3');
  const d = $('.lane .card[data-session="d"]');
  // Every state is a dot with its words on hover: a stop short pulses amber as an ask does.
  expect(d.querySelector('.top .pill')!.className).toBe('pill st-asks solo');
  expect(d.querySelector('.top .pill')!.getAttribute('aria-label')).toBe('Unfinished · its last turn left work undone');
  expect(d.querySelector('.top .pill')!.textContent).toBe('');
  expect(d.querySelector('.ask .q')!.textContent).toBe("Not done: I still haven't run Neon.");
  expect($('.lane .card[data-session="e"] .top .pill').getAttribute('aria-label')).toBe('Asks · its last turn ended on a question');
  // The answered one stays where it was, an ordinary idle card.
  expect($('.grp .card[data-session="f"] .top .pill').getAttribute('aria-label')).toBe('Idle');
});

test('a reply from Needs you sends exactly one message of its kind', () => {
  sent.length = 0;
  ($('.lane .card[data-session="a"] .opt')).click();
  expect(sent.filter((m) => m.type === 'answer')).toEqual([{ type: 'answer', key: 'k-a', choice: undefined, text: 'Yes' } as never]);
  expect(sent.filter((m) => m.type === 'focus' || m.type === 'reply')).toEqual([]);
  deliver({ type: 'answered', key: 'k-a', error: null });
  expect($('.lane .card[data-session="a"] .asend').textContent).toBe('Sent“Yes”');
  expect($('.lane .card[data-session="a"] .top .pill').className).toBe('pill st-working solo');
  expect($('.lane .card[data-session="a"] .top .pill').getAttribute('aria-label')).toBe('Working');
  sent.length = 0;
  const input = $('.lane .card[data-session="d"] [data-reply-input]') as unknown as HTMLInputElement;
  input.value = 'go ahead';
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  expect(sent).toEqual([{ type: 'reply', sessionId: 'd', text: 'go ahead' }]);
  deliver({ type: 'replyResult', sessionId: 'd', ok: true });
  expect($('.lane .card[data-session="d"] .asend').textContent).toBe('Sent“go ahead”');
  // A stop with no tab here has no reply line: nothing here could type it.
  expect($('.lane .card[data-session="e"] [data-reply-input]')).toBeNull();
});

test('the peek icon opens the peek in one click and goes nowhere; a click on the card still goes once', () => {
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  sent.length = 0;
  ($('.lane .card[data-session="d"] [data-act="peek"]')).click();
  expect(sent.filter((m) => m.type !== 'peek')).toEqual([]);
  expect($('.bpeek').classList.contains('on')).toBe(true);
  expect($('.bpeek h2').textContent).toBe('Task d');
  expect([...document.querySelectorAll('.bpeek .facts span')].map((x) => x.textContent)).toEqual(['last active, ' + new Date(NOW - 180_000).toLocaleDateString([], { month: 'short', day: 'numeric' }), 'tokens used', 'running', 'tool calls', 'subagents', 'files changed']);
  expect([...document.querySelectorAll('.bpeek .facts b')].slice(1).map((x) => x.textContent)).toEqual(['30M', '4d 0h', '186', '2', '4']);
  expect([...document.querySelectorAll('.bpeek .pa button')].map((b) => b.textContent)).toEqual(['Open↵']);
  // A card the row says little about shows only what it has.
  ($('.grp .card[data-session="c"] [data-act="peek"]')).click();
  expect([...document.querySelectorAll('.bpeek .facts span')].map((x) => x.textContent)).toEqual([expect.stringContaining('last active')]);
  key('Escape');
  expect($('.bpeek').classList.contains('on')).toBe(false);
  sent.length = 0;
  ($('.grp .card[data-session="c"] .bsteps, .grp .card[data-session="c"] .said') ?? $('.grp .card[data-session="c"] .top .ttl')).click();
  expect(sent).toEqual([{ type: 'focus', sessionId: 'c', host: 'this-mac' }]);
  // The question is part of the card: one click goes to the session, it does not expand in place.
  sent.length = 0;
  ($('.card[data-session="e"] .ask .q')).click();
  expect(sent).toEqual([{ type: 'focus', sessionId: 'e', host: 'this-mac' }]);
  expect($('.card[data-session="e"]').classList.contains('ask-open')).toBe(false);
  // An open ask's block carries data-undo; only the Undo button answers to it.
  sent.length = 0;
  ($('.card[data-session="a"] .ask[data-ask] .q')).click();
  expect(sent).toEqual([{ type: 'focus', sessionId: 'a', host: 'this-mac' }]);
});

test('the age sits at the bottom: after the chips, else on the newest step, else on a row of its own', () => {
  expect($$('.card .top .age')).toHaveLength(0);
  expect($('.card[data-session="b"] .cbot > .cstrip + .age')).not.toBeNull();
  expect($('.lane .card[data-session="d"] .bsteps li:last-child > .age.wait')).not.toBeNull();
  expect($('.grp .card[data-session="f"] .cbot > .age:only-child')).not.toBeNull();
  // No "+N" fold: every chip stays in the strip that scrolls sideways.
  expect($$('.cstrip *').some((el) => /^\+\d+$/.test(el.textContent!.trim()))).toBe(false);
  // The machine is not on Home's cards; it travels with the peek's facts, and no card has a ⋯.
  expect($$('.card .cbot .hst')).toHaveLength(0);
  expect(JSON.parse($('.grp .card[data-session="c"]').dataset.peek!).machine).toBeTruthy();
  expect($$('.grp .card .cmore')).toHaveLength(0);
});

test('Grid | Columns packs the topics into columns and back, and the page remembers it and the fold', () => {
  ($('[data-layout="cols"]') as unknown as HTMLElement).click();
  expect(document.body.classList.contains('cols')).toBe(true);
  expect($$(':scope > .pcol').length).toBeGreaterThan(0);
  expect(state.boardLayout).toBe('cols');
  // A redraw patches the page's own order, then packs again.
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  expect($$(':scope > .pcol .grp').length).toBe($$('.grp').length - $$('.grp').filter((g) => !g.querySelector('.items > .card')).length);
  ($('.lane .lfold')).click();
  expect(document.body.classList.contains('lane-folded')).toBe(true);
  expect(state.laneFolded).toBe(true);
  ($('.lane .lfold')).click();
  ($('[data-layout="grid"]') as unknown as HTMLElement).click();
  expect(document.body.classList.contains('cols')).toBe(false);
  expect($$(':scope > .pcol')).toHaveLength(0);
  expect(state.boardLayout).toBe('grid');
});

test('keys: j and k move between cards, n to what needs you, Space peeks, Enter goes', () => {
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  (document.activeElement as unknown as HTMLElement | null)?.blur?.();
  key('j');
  expect((document.activeElement as unknown as HTMLElement).dataset.session).toBe('a');
  key('j'); key('j');
  expect((document.activeElement as unknown as HTMLElement).dataset.session).toBe('d');
  key('k');
  expect((document.activeElement as unknown as HTMLElement).dataset.session).toBe('e');
  key('n');
  expect((document.activeElement as unknown as HTMLElement).dataset.session).toBe('d');
  key(' ');
  expect($('.bpeek').classList.contains('on')).toBe(true);
  expect($('.bpeek h2').textContent).toBe('Task d');
  key(' ');
  expect($('.bpeek').classList.contains('on')).toBe(false);
  sent.length = 0;
  key('Enter');
  expect(sent).toEqual([{ type: 'focus', sessionId: 'd', host: 'this-mac' }]);
  key('?');
  expect(($('.bkeysheet') as unknown as { hidden: boolean }).hidden).toBe(false);
  key('Escape');
  expect(($('.bkeysheet') as unknown as { hidden: boolean }).hidden).toBe(true);
});

test('the filter splits on whitespace, not the letter s (it was /s+/ in the page)', () => {
  expect(script).not.toContain('split(/s+/)');
  expect(script).toContain('split(/\\s+/)');
  const box = $('[data-find]') as unknown as HTMLInputElement;
  box.value = 'neon   task';
  box.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  expect($$('.lane .lw').filter((w) => w.style.display !== 'none').map((w) => w.querySelector('.card')!.getAttribute('data-session'))).toEqual(['d']);
  expect($('.lane .lh .n').textContent).toBe('1');
  box.value = '';
  box.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
});

test('the pointer on a card shows it in the panel, and leaving the page gives the front tab back', async () => {
  sent.length = 0;
  $$('.card[data-session="b"] .top')[0]!.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }) as unknown as Event);
  await new Promise((r) => setTimeout(r, 200));
  expect(sent).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  document.documentElement.dispatchEvent(new window.MouseEvent('mouseleave') as unknown as Event);
  await new Promise((r) => setTimeout(r, 20));
  expect(sent).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }, { type: 'peek' }]);
});

test('after the tab hides, the same card peeks again', async () => {
  const over = () => $$('.card[data-session="c"] .top')[0]!.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }) as unknown as Event);
  over();
  await new Promise((r) => setTimeout(r, 200));
  window.dispatchEvent(new window.Event('blur'));
  sent.length = 0;
  over();
  await new Promise((r) => setTimeout(r, 200));
  expect(sent).toEqual([{ type: 'peek', sessionId: 'c', host: 'this-mac' }]);
});

test('a card shows its last three steps, a recap without its label', () => {
  const steps = $$('.card[data-session="b"] .bsteps li').map((li) => li.querySelector('.fc-at')!.textContent);
  expect(steps).toEqual(['Ran 4 commands', 'You Ship it?', 'you asked to ship it, and it is merged.']);
});

test('a page on a card opens as that session’s and is reported seen', () => {
  sent.length = 0;
  $('.card[data-session="c"] [data-artifact]').click();
  expect(sent).toEqual([
    { type: 'seen', key: '/home/me/.agents/artifacts/p/index.html' },
    { type: 'artifact', sessionId: 'c', host: 'this-mac', path: '/home/me/.agents/artifacts/p/index.html' },
  ]);
});

test('the panel pins the session under the pointer in place of the front tab’s', () => {
  const panel = bothPanels(rows, NOW, { selectedId: null, frontId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, peek: { sessionId: 'c', host: 'this-mac' } });
  expect(panel).toMatch(/<div class="front-pin"><nav class="ov-nav ov-peek"[^>]*>.*?Previewing.*?<\/nav><div class="card [^"]*front[^"]*"[^>]*data-session="c"/);
  expect(bothPanels(rows, NOW, { selectedId: null, frontId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, peek: { sessionId: 'c', host: 'this-mac' } })).not.toContain('front-pin');
  // A peek at a session no longer listed (it left the project, or the project changed) gives the pin back to the front tab.
  const tabs = rows.map((r) => (r.sessionId === 'a' ? { ...r, tabHere: true } : r));
  expect(bothPanels(tabs, NOW, { selectedId: null, frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, peek: { sessionId: 'gone', host: 'this-mac' } }))
    .toMatch(/<div class="front-pin"><nav class="ov-nav"[^>]*>.*?<\/nav><div class="card [^"]*front[^"]*"[^>]*data-session="a"/);
});

test('a ready PR’s ring arms Review’s merge (Undo first) and goes nowhere', () => {
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  sent.length = 0;
  const ring = $$('.card[data-session="b"] .chip.mi .pring')[0]!;
  ring.click();
  expect(ring.classList.contains('armed')).toBe(true);
  expect(sent).toEqual([]);
  ring.click();
  expect(ring.classList.contains('armed')).toBe(false);
  sent.length = 0;
  $$('.card[data-session="b"] .chip.mi[data-app="github"] .mgo')[0]!.click();
  expect(sent).toEqual([{ type: 'seen', key: url(7) }, { type: 'open', url: url(7), external: false, sessionId: 'b' }]);
});

test('one PR’s ring on two cards and in Review counts down, stops and lands as one (review on #229)', () => {
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  const rings = () => $$('.pring[data-merge-number="7"]');
  expect(rings()).toHaveLength(3);
  rings()[1]!.click();
  expect(rings().every((r) => r.classList.contains('armed'))).toBe(true);
  rings()[0]!.click();
  expect(rings().some((r) => r.classList.contains('armed'))).toBe(false);
  deliver({ type: 'merged', repo: 'me/x', number: 7, error: '', merged: true });
  expect(rings().every((r) => r.classList.contains('v-merged'))).toBe(true);
});

test('a redraw in Columns keeps the reply being typed in Needs you and where the columns were scrolled', () => {
  ($('[data-layout="cols"]')).click();
  expect($$('main > .pcol').length).toBeGreaterThan(0);
  const input = $('.lane .card[data-session="d"] [data-reply-input]') as unknown as HTMLInputElement;
  input.focus(); input.value = 'half typed';
  main.scrollLeft = 120;
  const x = main.scrollLeft;
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  const after = $('.lane .card[data-session="d"] [data-reply-input]') as unknown as HTMLInputElement;
  expect(document.activeElement as unknown).toBe(after);
  expect(after.value).toBe('half typed');
  expect(main.scrollLeft).toBe(x);
  expect($$('main > .pcol').length).toBeGreaterThan(0);
  after.blur();
});

test('a redraw in Grid keeps where Needs you and the rail were each scrolled', () => {
  ($('[data-layout="grid"]')).click();
  const lane = $('.lane .li'), rail = $('main > .rail');
  lane.scrollTop = 140; rail.scrollTop = 90;
  const [ly, ry] = [lane.scrollTop, rail.scrollTop];
  expect([ly, ry]).toEqual([140, 90]);
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  expect([$('.lane .li').scrollTop, $('main > .rail').scrollTop]).toEqual([ly, ry]);
});

test('− folds a right-column box to its header line, which a redraw keeps; a folded Review still says what fails', () => {
  ($('[data-layout="grid"]')).click();
  const box = (k: string) => $(`.rail .rbox[data-box="${k}"]`);
  $('[data-rfold="review"]').click();
  expect(box('review').classList.contains('folded')).toBe(true);
  expect($('[data-rfold="review"]').getAttribute('aria-expanded')).toBe('false');
  expect(box('review').querySelector('.rsum')!.textContent).toContain('1 Failing');
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  expect(box('review').classList.contains('folded')).toBe(true);
  expect(box('pages').classList.contains('folded')).toBe(false);
  // A folded box opens from anywhere on its line.
  (box('review').querySelector('.rh b') as unknown as HTMLElement).click();
  expect(box('review').classList.contains('folded')).toBe(false);
});

test('in Grid, − folds Needs you to its line, the label says Show through a redraw, and the line opens it', () => {
  ($('[data-layout="grid"]')).click();
  $('.lane .lfold').click();
  expect(document.body.classList.contains('lane-folded')).toBe(true);
  expect($('.lane .lfold').title).toBe('Show Needs you');
  deliver({ type: 'html', tab: 'sessions', html: draw() });
  expect($('.lane .lfold').title).toBe('Show Needs you');
  $('.lane .lh b').click();
  expect(document.body.classList.contains('lane-folded')).toBe(false);
  expect($('.lane .lfold').title).toBe('Fold Needs you');
});

test('the filter looks through a folded box', () => {
  $('[data-rfold="pages"]').click();
  expect($('.rail .rbox[data-box="pages"]').classList.contains('folded')).toBe(true);
  const find = $('.hfind input') as unknown as HTMLInputElement;
  find.value = 'dev build'; find.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  expect($('.rail').classList.contains('finding')).toBe(true);
  expect($('.rail .rbox[data-box="pages"]').classList.contains('folded')).toBe(true);
  find.value = ''; find.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  expect($('.rail').classList.contains('finding')).toBe(false);
  expect($('.rail .rbox[data-box="pages"]').classList.contains('folded')).toBe(true);
  // happy-dom has no layout: that a folded body shows while finding is verified in Chrome only.
  $('[data-rfold="pages"]').click();
});

test('⊘ hides a box from Home with one setting, Undo puts it back, and Settings decides what Home draws', () => {
  sent.length = 0;
  $('[data-rhide="issues"]').click();
  expect(sent.filter((m) => m.type === 'setting')).toEqual([{ type: 'setting', key: 'home.issues', value: false } as never]);
  ($('.hnote [data-undo]')).click();
  expect(sent.filter((m) => m.type === 'setting').at(-1)).toEqual({ type: 'setting', key: 'home.issues', value: true } as never);
  const without = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, openPages, review: reviewFacts, issues, homePanels: { pages: false, issues: false } });
  expect([...without.matchAll(/data-box="(\w+)"/g)].map((m) => m[1])).toEqual(['arts', 'review']);
  const none = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, openPages, review: reviewFacts, issues, homePanels: { pages: false, arts: false, review: false, issues: false } });
  expect(none).not.toContain('class="rail"');
});

test('Enter or Space on a button is that button’s, never a session’s', () => {
  key('j');
  sent.length = 0;
  const grid = $('[data-layout="grid"]');
  grid.focus();
  grid.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  grid.dispatchEvent(new window.KeyboardEvent('keydown', { key: ' ', bubbles: true }) as unknown as Event);
  expect(sent.filter((m) => m.type === 'focus')).toEqual([]);
  expect($('.bpeek').classList.contains('on')).toBe(false);
});

test('a reply that was not sent comes back to its line', () => {
  const input = $('.lane .card[data-session="d"] [data-reply-input]') as unknown as HTMLInputElement;
  input.value = 'try again';
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  expect(input.value).toBe('');
  deliver({ type: 'replyResult', sessionId: 'd', ok: false, error: 'No tab here' });
  expect(($('.lane .card[data-session="d"] [data-reply-input]') as unknown as HTMLInputElement).value).toBe('try again');
  expect($('.lane .card[data-session="d"] .asend').textContent).toBe('Not sent: No tab here');
});

test('the rail lists the open pages, each under the session that made it, and the newest artifacts', () => {
  const pages = [...document.querySelectorAll('.rail .prow[data-page]')].map((r) => [r.querySelector('b')!.textContent, r.querySelector('small')!.textContent]);
  expect(pages).toEqual([['Dev build', 'localhost:5173'], ['ready one #7', 'github.com · Task b'], ['index.html', 'index.html · Task c'], ['Release notes', 'share.getrush.ai · Task a']]);
  expect(document.querySelector('.rail .prow .pic img')!.getAttribute('src')).toBe('data:image/png;base64,AAAA');
  // Artifacts are what the agents shared and wrote, never a PR (Review holds those): a page it
  // wrote, and each getrush page or Claude artifact its reply links as a tile that opens the link.
  const tiles = [...document.querySelectorAll('.rail .at')];
  expect(tiles.map((t) => [t.getAttribute('data-url') ?? t.getAttribute('data-artifact'), t.querySelector('.pt')?.textContent, t.querySelector('.ps')?.textContent])).toEqual(expect.arrayContaining([
    ['/home/me/.agents/artifacts/p/index.html', 'A page', undefined],
    ['https://share.getrush.ai/me/release-notes', 'Release notes', 'share.getrush.ai'],
    ['https://claude.ai/public/artifacts/ab12-cd', 'Claude artifact', 'claude.ai'],
  ]));
  expect(tiles).toHaveLength(3);
  expect(document.querySelector('.rail .at[data-url*="/pull/"]')).toBeNull();
  // Every artifact fits, so there is no All, and there is no separate Artifacts view.
  expect(document.querySelector('.rail [data-rall]')).toBeNull();
  expect(document.querySelector('.arts')).toBeNull();
  expect(document.querySelectorAll('.rail .card')).toHaveLength(0);
});

test('Pages folds in the Pages tab: your pinned pages, then Recent without what is open or pinned', () => {
  const sub = (name: string) => { const h = [...document.querySelectorAll('.rail .rsub')].find((x) => x.textContent === name)!; return [...h.nextElementSibling!.querySelectorAll('.prow')].map((r) => (r as unknown as HTMLElement).dataset.openPage); };
  expect(sub('Pinned')).toEqual(['https://linear.app/me/my-issues']);
  expect(sub('Recent')).toEqual(['https://open-vsx.org/extension/swarmify/swarm-ext']);
  expect($('.rail [data-open-page="https://linear.app/me/my-issues"] b').textContent).toBe('My issues');
  sent.length = 0;
  $('.rail [data-open-page="https://linear.app/me/my-issues"]').click();
  $('.rail [data-pin="https://open-vsx.org/extension/swarmify/swarm-ext"]').click();
  $('.rail [data-unpin="https://linear.app/me/my-issues"]').click();
  expect(sent).toEqual([
    { type: 'openPage', url: 'https://linear.app/me/my-issues', external: false },
    { type: 'pinPage', url: 'https://open-vsx.org/extension/swarmify/swarm-ext', title: 'swarm-ext' },
    { type: 'unpinPage', url: 'https://linear.app/me/my-issues' },
  ]);
});

test('Review lists the open PRs ready first with their words, a ready one with its merge ring; Issues the tickets the read holds', () => {
  const words = $$('.rail [data-box="review"] .xrow').map((r) => `${r.querySelector('b')!.textContent} ${r.querySelector('.wd')!.textContent}`);
  expect(words).toEqual(['ready one Ready', 'red one Failing']);
  expect($$('.rail [data-box="review"] .xrow')[0].querySelector('[data-merge-repo="me/x"][data-merge-number="7"]')).not.toBeNull();
  expect($$('.rail [data-box="review"] .xrow')[1].querySelector('[data-merge-repo]')).toBeNull();
  expect($$('.rail [data-box="issues"] .xrow').map((r) => `${r.querySelector('small')!.textContent} ${r.querySelector('.wd')!.textContent}`)).toEqual(['ACM-12 In Progress']);
  sent.length = 0;
  $('.rail [data-box="review"] [data-url]').click();
  $('.rail [data-box="issues"] [data-open-ticket]').click();
  expect(sent.map((m) => (m.type === 'open' ? `open ${m.url}` : `${m.type} ${(m as { id?: string }).id}`))).toEqual([`open ${url(7)}`, 'ticketTab ACM-12']);
  // Not read yet, neither box draws; read and empty, each says so.
  const unread = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, openPages });
  expect(unread).not.toContain('data-box="review"');
  expect(unread).not.toContain('data-box="issues"');
  const empty = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, openPages, review: [], issues: [] });
  expect(empty).toContain('No open pull requests.');
  expect(empty).toContain('No open tickets.');
});

test("past six artifacts, All shows the rest in place; past five PRs, Review's All opens the panel's tab", () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ path: `/home/me/.agents/artifacts/p${i}/index.html`, name: 'index.html', title: `Page ${i}`, editedAtMs: NOW - i * 1000 }));
  const lots = (s: Row) => ({ prs: [], ticket: null, folders: [], items: madeItems({ facts: [], prs: [], touched: [], files: s.sessionId === 'c' ? many : [], said: '', shared: [], fact: () => undefined, known: [], opened: () => undefined, since: NOW - 86_400_000 }) });
  const html = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: lots, board: true, openPages });
  const at = (html.match(/<a class="at( more)?"/g) ?? []);
  expect(at).toHaveLength(8);
  expect(at.filter((x) => x.includes('more'))).toHaveLength(2);
  expect(html).toContain('<button class="rall" data-rall aria-expanded="false">All</button>');
  const six = Array.from({ length: 6 }, (_, i) => ({ ...facts[0], url: url(20 + i), number: 20 + i }));
  expect(bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, openPages, review: six })).toContain('data-panel-tab="prs"');
  // All holds across redraws: the page patches the rail as drawn, then sets All again.
  const lotsHtml = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: lots, board: true, openPages, review: six, issues });
  deliver({ type: 'html', tab: 'sessions', html: lotsHtml });
  $('.rail [data-rall]').click();
  deliver({ type: 'html', tab: 'sessions', html: lotsHtml });
  deliver({ type: 'html', tab: 'sessions', html: lotsHtml });
  expect($('.rail').classList.contains('arts-all')).toBe(true);
  expect($('.rail [data-rall]').textContent).toBe('Fewer');
  expect($('.rail [data-rall]').getAttribute('aria-expanded')).toBe('true');
  $('.rail [data-rall]').click();
  expect($('.rail').classList.contains('arts-all')).toBe(false);
  sent.length = 0;
  $('.rail [data-panel-tab="prs"]').click();
  expect(sent).toEqual([{ type: 'panelTab', tab: 'prs' } as never]);
  deliver({ type: 'html', tab: 'sessions', html: draw() });
});

test('Enter on a focused pinned page opens it, never the card last focused', () => {
  key('j');
  sent.length = 0;
  const link = $('.rail [data-open-page="https://linear.app/me/my-issues"] .pmain');
  link.focus();
  link.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  expect(sent.filter((m) => m.type === 'focus' || m.type === 'select')).toEqual([]);
  link.click();
  expect(sent.filter((m) => m.type === 'openPage')).toEqual([{ type: 'openPage', url: 'https://linear.app/me/my-issues', external: false } as never]);
  link.blur();
});

test('Recent says why it is empty when the history could not be read', () => {
  const html = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, openPages, recentPages: [], recentNote: 'Recent shows the built-in browser\'s history in a local window; this window runs on ssh-remote.' });
  expect(html).toContain('<div class="rsub">Recent</div><div class="rempty">Recent shows the built-in browser&#39;s history in a local window; this window runs on ssh-remote.</div>');
});

test('a click on an open page brings that tab forward, and nothing else', () => {
  sent.length = 0;
  $('.rail .prow[data-page="http://localhost:5173/"]').click();
  expect(sent).toEqual([{ type: 'page', url: 'http://localhost:5173/' }]);
});

test('where the editor cannot list its browser tabs, the rail says how to turn it on', () => {
  const html = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, openPages: null });
  expect(html).toContain('Your open tabs show here once Agents: Let Agents Use the Built-in Browser is on.');
  const none = bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, board: true, openPages: [] });
  expect(none).toContain('No pages open in the built-in browser.');
  // The panel's own list has no rail.
  expect(bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor, openPages })).not.toContain('class="rail"');
});

test('Enter on a typed address in the filter opens it as a page; a word does not', () => {
  const find = $('[data-find]') as unknown as HTMLInputElement;
  sent.length = 0;
  for (const typed of ['github.com/me/x', 'ship it', 'package.json', 'v1.2', 'localhost:5173', 'https://a.com/b.html', 'file:///x/report.html']) {
    find.value = typed;
    find.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  }
  expect(sent.filter((m) => m.type === 'openPage').map((m) => m.url)).toEqual(['github.com/me/x', 'localhost:5173', 'https://a.com/b.html', 'file:///x/report.html']);
  find.value = '';
  find.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
});

test('the filter narrows the rail too', () => {
  const find = $('[data-find]') as unknown as HTMLInputElement;
  find.value = 'localhost';
  find.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  const rows = [...document.querySelectorAll('.rail .prow')] as unknown as HTMLElement[];
  expect(rows.filter((r) => r.style.display !== 'none').map((r) => r.dataset.page || r.dataset.openPage)).toEqual(['http://localhost:5173/']);
  expect(([...document.querySelectorAll('.rail .xrow')] as unknown as HTMLElement[]).filter((r) => r.style.display !== 'none')).toHaveLength(0);
  expect(([...document.querySelectorAll('.rail .at')] as unknown as HTMLElement[]).filter((t) => t.style.display !== 'none')).toHaveLength(0);
  find.value = '';
  find.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  expect(rows.every((r) => r.style.display !== 'none')).toBe(true);
});

test('a Made row is one chip per app on one line; +N ▾ lists the rest, a row opens as the chip does, Esc or a click elsewhere closes it', async () => {
  const grouped = (s: Row) => ({ prs: [], ticket: null, folders: [], items: madeItems({ facts: [],
    prs: s.sessionId === 'c' ? [{ url: url(7), ownerRepo: 'me/x', number: 7 }, { url: url(8), ownerRepo: 'me/x', number: 8 }] : [], touched: [],
    files: s.sessionId === 'c' ? [{ path: '/home/me/notes.md', name: 'notes.md', editedAtMs: NOW - 60_000 }] : [],
    said: s.sessionId === 'c' ? 'Fix #8 first.' : '',
    shared: s.sessionId === 'c' ? [
      { url: 'https://share.getrush.ai/me/goal-chip-zion', atMs: NOW - 60_000 },
      { url: 'https://share.getrush.ai/me/agents-sf-events-approvals-and-rsvp-tracker', atMs: NOW - 120_000 },
      { url: 'https://claude.ai/public/artifacts/ab12-cd', atMs: NOW - 180_000 },
    ] : [],
    fact: (k) => reviewFacts.find((f) => f.url.toLowerCase() === k), known: reviewFacts, opened: () => undefined, since: NOW - 86_400_000,
  }) });
  deliver({ type: 'html', tab: 'sessions', html: bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: grouped, board: true, mergeWith: 'squash', review: reviewFacts, issues }) });
  const card = $('.grp .card[data-session="c"]');
  const chips = [...card.querySelectorAll('.cstrip > .chip.mi')] as unknown as HTMLElement[];
  expect(chips.map((c) => [c.dataset.app, c.querySelector('.mgo')!.textContent])).toEqual([['pages', 'Goal chip zion'], ['claude.ai', 'Claude artifact'], ['github', '#8']]);
  expect(card.querySelector('.said-q')).toBeNull();
  expect(card.querySelector('.cstrip')!.textContent).not.toContain('“');
  const shared = chips[0]!, more = shared.querySelector('.mmore') as unknown as HTMLDetailsElement;
  // +N ▾ opens the list and nothing else: no session focus, no page, no "seen".
  sent.length = 0;
  const summary = more.querySelector('summary') as unknown as HTMLElement;
  summary.click();
  await new Promise((r) => setTimeout(r, 0));
  expect(more.open).toBe(true);
  expect(sent).toEqual([]);
  expect(more.querySelector('summary')!.textContent).toBe('+2');
  expect([...more.querySelectorAll('.mrow .mrt')].map((r) => r.textContent)).toEqual(['Goal chip zion', 'notes.md', 'Agents sf events approvals and rsvp tracker']);
  expect((more.querySelector('.mmenu') as unknown as HTMLElement).style.top).not.toBe('');
  // A row opens its page, is reported seen, and closes the list.
  (more.querySelectorAll('.mrow')[2] as unknown as HTMLElement).click();
  const tracker = 'https://share.getrush.ai/me/agents-sf-events-approvals-and-rsvp-tracker';
  expect(sent).toEqual([{ type: 'seen', key: tracker }, { type: 'open', url: tracker, external: false, sessionId: 'c' }]);
  expect(more.open).toBe(false);
  summary.click();
  expect(more.open).toBe(true);
  key('Escape');
  expect(more.open).toBe(false);
  summary.click();
  expect(more.open).toBe(true);
  sent.length = 0;
  (document.querySelector('.htitle') as unknown as HTMLElement).click();
  expect(more.open).toBe(false);
  // The PR chip's body opens its lead, the PR its reply names.
  (chips[2]!.querySelector('.mgo') as unknown as HTMLElement).click();
  expect(sent).toEqual([{ type: 'seen', key: url(8) }, { type: 'open', url: url(8), external: false, sessionId: 'c' }]);
  expect([...chips[2]!.querySelectorAll('.mmore .mrow .mrt')].map((r) => r.textContent)).toEqual(['#8 red one', '#7 ready one']);
});

test('a shared page of any kind opens at its link from the Artifacts rail, named as its share', () => {
  const P = '/home/me/.agents/artifacts/2026-12-09/rush-concepts-prototype/plan.md';
  const made = (s: Row) => ({ prs: [], ticket: null, folders: [], items: madeItems({ facts: [], prs: [], touched: [],
    files: s.sessionId === 'c' ? [{ path: P, name: 'plan.md', editedAtMs: NOW - 3_600_000 }] : [], said: '',
    shared: s.sessionId === 'c' ? [{ url: 'https://share.getrush.ai/me/rush-concepts-prototype', atMs: NOW - 60_000 }] : [],
    fact: () => undefined, known: [], opened: () => undefined, since: NOW - 86_400_000 }) });
  deliver({ type: 'html', tab: 'sessions', html: bothPanels(rows, NOW, { selectedId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS, madeFor: made, board: true, mergeWith: 'squash', review: [], issues: [] }) });
  const tile = [...document.querySelectorAll('.rail .at')].find((t) => t.textContent!.includes('Rush concepts prototype')) as unknown as HTMLElement;
  expect(tile.getAttribute('data-url')).toBe('https://share.getrush.ai/me/rush-concepts-prototype');
  expect(document.querySelector(`.rail .at[data-artifact="${P}"]`)).toBeNull();
  sent.length = 0;
  tile.click();
  expect(sent.filter((m) => m.type === 'open').map((m) => m.url)).toEqual(['https://share.getrush.ai/me/rush-concepts-prototype']);
});
