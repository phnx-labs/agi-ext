// Next that needs you (owner video, 2026-10-19 1:32 AM; the catch-up prototype's
// planNext/nextForYou): an unseen ask first, by the CLI's urgency then the longest
// wait; then a turn that finished since you last had it in front, newest first; then
// the other asking and idle tabs round-robin; never a working or waiting one. The Overview's
// Next and ‹ make the same move (owner, 2026-12-19).
import { expect, test } from 'bun:test';
import { FrontHistory, nextNeedsYou } from './frontNav';
import { DEFAULT_SESSION_PREFS, nextThatNeedsYou, renderOverview, renderSessions, type SessionLike } from './projectPanel';
import { DEFAULT_CARD_SETTINGS } from './settings';

const T = Date.parse('2026-10-19T01:00:00Z');
const min = (m: number) => T + m * 60_000;
const tab = (id: string, n: number, o: Partial<SessionLike> = {}): SessionLike => ({
  sessionId: id, host: 'zion', title: `Task ${id}`, label: '', topic: '', phase: 'idle', liveStatus: 'idle',
  lastResponse: '', activity: '', ticket: null, lastActivityMs: min(0), confirmedProject: 'agi', tabHere: true, tabIndex: n, ...o,
});
const asking = (at: number, urgency?: string) => ({ phase: 'waiting', liveStatus: 'input_required', lastActivityMs: at, attention: { key: `k${at}`, kind: 'question', state: 'open', openedAt: new Date(at).toISOString(), urgency } }) as Partial<SessionLike>;
const working = { phase: 'running', liveStatus: 'running' } as Partial<SessionLike>;
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agents', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };

test('an ask you have not had in front since it asked comes first: urgency, then the longest wait', () => {
  const h = new FrontHistory();
  const tabs = [tab('front', 1), tab('idle', 2, { lastActivityMs: min(9) }), tab('old', 3, asking(min(1))), tab('urgent', 4, asking(min(5), 'urgent')), tab('run', 5, working)];
  h.front('front', min(10));
  expect(nextNeedsYou(tabs, 'front', h)).toMatchObject({ row: { sessionId: 'urgent' }, why: 'asks you' });
  // Seen since it asked: the next ask.
  h.front('urgent', min(11)); h.front('front', min(12));
  expect(nextNeedsYou(tabs, 'front', h)?.row.sessionId).toBe('old');
  // It asks again later: unseen again.
  const again = tabs.map((t) => (t.sessionId === 'urgent' ? tab('urgent', 4, asking(min(13), 'urgent')) : t));
  expect(nextNeedsYou(again, 'front', h)?.row.sessionId).toBe('urgent');
});

test('then a turn that finished after you last had it in front, newest first; then the rest round-robin; never a working one', () => {
  const h = new FrontHistory();
  const tabs = [tab('a', 1), tab('b', 2, { lastActivityMs: min(3) }), tab('c', 3, { lastActivityMs: min(7) }), tab('w', 4, { ...working, lastActivityMs: min(20) }), tab('wait', 5, { pending: { subagents: [{ id: 'x' }] } as never })];
  h.front('a', min(0));
  expect(nextNeedsYou(tabs, 'a', h)).toMatchObject({ row: { sessionId: 'c' }, why: 'finished since you looked' });
  h.front('c', min(8));
  expect(nextNeedsYou(tabs, 'c', h)?.row.sessionId).toBe('b');
  h.front('b', min(9));
  // Everything seen: the one you saw longest ago (a, at 8), then c, then b again.
  expect(nextNeedsYou(tabs, 'b', h)).toMatchObject({ row: { sessionId: 'a' }, why: 'next in turn' });
  h.front('a', min(10));
  expect(nextNeedsYou(tabs, 'a', h)?.row.sessionId).toBe('c');
  // c finishes another turn after you left it: fresh again.
  const later = tabs.map((t) => (t.sessionId === 'b' ? tab('b', 2, { lastActivityMs: min(11) }) : t));
  expect(nextNeedsYou(later, 'a', h)?.row.sessionId).toBe('b');
  // Only working tabs besides the front one: nowhere to go.
  expect(nextNeedsYou([tab('a', 1), tab('w', 2, working)], 'a', h)).toBeUndefined();
});

test('a tab passed through for under 1.5 s (restoring tabs at startup, a quick switch) is not seen', () => {
  const h = new FrontHistory();
  const tabs = [tab('a', 1, asking(min(-5))), tab('b', 2, { lastActivityMs: min(-3) }), tab('c', 3)];
  // The editor restores three tabs, each in front for a moment.
  h.front('a', min(0)); h.front('b', min(0) + 200); h.front('c', min(0) + 400);
  expect(h.seenAt('a')).toBeUndefined();
  expect(nextNeedsYou(tabs, 'c', h)?.row.sessionId).toBe('a');
  h.front('a', min(1)); h.front('c', min(2));
  expect(nextNeedsYou(tabs, 'c', h)?.row.sessionId).toBe('b');
});

test('the Overview leads with ‹ and Next, which names the tab Next fronts and why; Next goes to a blocked agent first, even one still at work (owner, 2026-12-19)', () => {
  const h = new FrontHistory();
  h.front('a', min(0)); h.front('b', min(1));
  const blockedPost = { updates: [{ title: 'Need npm login', detail: '', atMs: min(2), level: 'blocked' as const }] };
  const rows = [tab('a', 1), tab('b', 2), tab('done', 3, { lastActivityMs: min(3) }), tab('stuck', 4, { ...working, lastActivityMs: min(2), ...blockedPost }), tab('run', 5, working)];
  const opts = { selectedId: 'b', frontId: 'b', here: HERE, prefs: DEFAULT_SESSION_PREFS, memory: h };
  expect(nextThatNeedsYou(rows, opts)).toMatchObject({ row: { sessionId: 'stuck' }, why: 'blocked' });
  // Blocked leads a question that has waited longer, as it leads the list; an urgent question still leads both.
  const asked = [...rows, tab('q', 6, asking(min(0.5)))];
  expect(nextThatNeedsYou(asked, opts)?.row.sessionId).toBe('stuck');
  expect(nextThatNeedsYou([...rows, tab('q', 6, asking(min(0.5), 'urgent'))], opts)?.row.sessionId).toBe('q');
  const html = renderOverview(rows, min(5), opts);
  const nav = html.slice(html.indexOf('<nav class="ov-nav"'), html.indexOf('</nav>'));
  expect(html.indexOf('<nav class="ov-nav"')).toBeLessThan(html.indexOf('class="card'));
  expect(nav).toContain('data-step="-1"');
  expect(nav).toContain('<button class="ov-next" data-move="1" data-step="1" title="Next: Task stuck (blocked)">');
  expect(nav).toContain('<span class="ov-why">blocked</span>');
  expect(nav).toContain('<span class="ov-n" title="Agent tabs here that are blocked or ask you">1 needs you</span>');
  // Once you have seen it, the turn that finished since you looked; nothing holds your move, so no count.
  h.front('stuck', min(6)); h.front('b', min(7));
  const calm = rows.map((r) => (r.sessionId === 'stuck' ? tab('stuck', 4, working) : r));
  const after = renderOverview(calm, min(8), { ...opts, memory: h });
  expect(after).toContain('title="Next: Task done (finished since you looked)"');
  expect(after).not.toContain('class="ov-n"');
  // Only working tabs besides the front one: Next says so and does nothing.
  expect(renderOverview([tab('b', 2), tab('run', 5, working)], min(8), opts)).toContain('<button class="ov-next" disabled title="No other agent tab here needs you">Nothing else needs you</button>');
  // With no agent tab in front, Next still leads.
  const none = renderOverview(rows, min(5), { ...opts, frontId: null, selectedId: null });
  expect(none.indexOf('class="ov-nav"')).toBeLessThan(none.indexOf('Bring an agent tab to the front'));
  // At the top of the AGI panel the card carries the same row.
  const top = renderSessions(rows, min(5), { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, overview: 'top' } });
  expect(top.indexOf('class="ov-nav"')).toBeGreaterThan(top.indexOf('<div class="front-pin top">'));
});

test('back walks through the tabs that were in front before, newest first, without bouncing between two, and skips a closed one', () => {
  const h = new FrontHistory();
  const open = new Set(['a', 'b', 'c', 'd']);
  const isOpen = (id: string) => open.has(id);
  h.front('a', min(0)); h.front('b', min(1)); h.front(undefined, min(2)); h.front('c', min(3)); h.front('d', min(4));
  expect(h.back(isOpen)).toBe('c');
  h.front('c', min(5));
  // Landing on c does not push d, so back again goes further, not to d.
  expect(h.back(isOpen)).toBe('b');
  h.front('b', min(6));
  open.delete('a');
  expect(h.back(isOpen)).toBeUndefined();
  // Moving on (a swipe forward, a click) starts the trail again from here.
  h.front('d', min(7));
  expect(h.back(isOpen)).toBe('b');
  // A tab visited twice is in the trail once, at its latest place.
  const g = new FrontHistory();
  g.front('a', min(0)); g.front('b', min(1)); g.front('a', min(2)); g.front('c', min(3));
  expect(g.back(() => true)).toBe('a');
  g.front('a', min(4));
  expect(g.back(() => true)).toBe('b');
  expect(g.back(() => true)).toBeUndefined();
});
