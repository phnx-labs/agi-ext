import { test, expect } from 'bun:test';
import { madeChip, madeGroups, madeItems, prMentions, readState, sharedFace, type MadeInput, type PrFact } from './madeRow';
import { LINK_ICON, SERVICE_SPRITE, siteMark } from '../shared/sessionCards';
import { mergeRing, prFacts, parsePrs } from './projectPanel';

const NOW = Date.parse('2026-11-27T12:00:00Z');
const SINCE = NOW - 7 * 86_400_000;
const url = (repo: string, n: number) => `https://github.com/${repo}/pull/${n}`;

// Review's own read of two repositories (`agents projects prs list --json`).
const facts = prFacts(parsePrs(JSON.stringify({ repositories: [
  { slug: 'phnx-labs/rush', pullRequests: [
    { number: 6779, title: 'DESIGN.md tokens', url: url('phnx-labs/rush', 6779), ciState: 'SUCCESS', headSha: 'abc1234', createdAt: new Date(NOW - 30 * 60_000).toISOString() },
    { number: 6821, title: 'require the canary token', url: url('phnx-labs/rush', 6821), ciState: 'FAILURE', failingChecks: ['test'], createdAt: new Date(NOW - 3600_000).toISOString() },
    { number: 6767, title: 'resume once', url: url('phnx-labs/rush', 6767), ciState: 'PENDING', createdAt: new Date(NOW - 3600_000).toISOString() },
    { number: 6800, title: 'rebase me', url: url('phnx-labs/rush', 6800), ciState: 'SUCCESS', mergeable: false, createdAt: new Date(NOW - 3600_000).toISOString() },
  ], recentlyMerged: [{ number: 6805, title: 'merged one', url: url('phnx-labs/rush', 6805), mergedAt: new Date(NOW - 60_000).toISOString() }] },
] })).repos);
const byUrl = new Map(facts.map((f) => [f.url.toLowerCase(), f]));

const base = (over: Partial<MadeInput> = {}): MadeInput => ({
  prs: [], touched: [], files: [], said: '', shared: [], fact: (k) => byUrl.get(k), known: facts, opened: () => undefined, since: SINCE, ...over,
});

test('a PR from Review says its state in words: green only for Ready, red for what blocks it, plain otherwise (C6, C7)', () => {
  const word = (n: number) => { const f = facts.find((x) => x.number === n)!; return [f.word, f.tone, f.ready]; };
  expect(word(6779)).toEqual(['Ready', 'ok', true]);
  expect(word(6821)).toEqual(['Failing', 'bad', false]);
  expect(word(6800)).toEqual(['Conflicts', 'bad', false]);
  expect(word(6767)).toEqual(['Checks running', '', false]);
  expect(word(6805)).toEqual(['Merged', '', false]);
});

test('every PR it opened, acted on or names gets a chip; what its latest reply names comes first, marked (C4)', () => {
  const items = madeItems(base({
    prs: [{ url: url('phnx-labs/rush', 6779), ownerRepo: 'phnx-labs/rush', number: 6779 }],
    touched: [{ url: url('phnx-labs/rush', 6805), number: 6805, repo: 'phnx-labs/rush', action: 'merged' }],
    said: 'The release gate waits in #6821, and phnx-labs/rush#6767 is still running.',
  }));
  expect(items.map((i) => [i.label, i.word, i.mention])).toEqual([
    ['#6821', 'Failing', true], ['#6767', 'Checks running', true], ['#6779', 'Ready', false], ['#6805', 'Merged', false],
  ]);
  // Only the ready one merges from its ring, at the head commit the list read (C8).
  expect(items.filter((i) => i.merge).map((i) => i.merge)).toEqual([{ repo: 'phnx-labs/rush', number: 6779, sha: 'abc1234' }]);
});

test('a bare #N matches only when exactly one known PR has that number', () => {
  const known = [{ url: url('a/x', 5), slug: 'a/x', number: 5 }, { url: url('a/y', 5), slug: 'a/y', number: 5 }, { url: url('a/x', 9), slug: 'a/x', number: 9 }];
  expect(prMentions('see #5 and #9 and #12', known)).toEqual([url('a/x', 9)]);
  expect(prMentions('https://github.com/A/X/pull/5 again', known)).toEqual([url('a/x', 5)]);
});

test('the row’s own PR speaks when Review has not read it, and a ready one with its head commit merges', () => {
  const main = { url: url('o/r', 7), number: 7, state: 'open' as const, isDraft: false, checks: 'passing' as const, mergeable: 'mergeable' as const, headSha: 'deadbee' };
  const [i] = madeItems(base({ main }));
  expect([i!.word, i!.tone, i!.merge]).toEqual(['Ready', 'ok', { repo: 'o/r', number: 7, sha: 'deadbee' }]);
  const [merged] = madeItems(base({ main: { ...main, state: 'merged' } }));
  expect(merged!.tone).toBe('');
  expect(merged!.merge).toBeUndefined();
});

test('a page is its headline, newest first; never opened, changed since opened, or seen (C3, C5)', () => {
  const files = [
    { path: '/a/old.html', name: 'old.html', title: 'Old findings', editedAtMs: SINCE - 1000 },
    { path: '/a/new.html', name: 'new.html', title: 'The Grok X bot misses your feed', editedAtMs: NOW - 6 * 3600_000 },
    { path: '/a/notes.md', name: 'notes.md', editedAtMs: NOW - 5 * 60_000 },
  ];
  const opened: Record<string, number> = { '/a/notes.md': NOW - 3600_000 };
  const items = madeItems(base({ files, opened: (k) => opened[k] }));
  expect(items.map((i) => [i.label, i.read])).toEqual([['notes.md', 'changed'], ['The Grok X bot misses your feed', 'new'], ['Old findings', 'seen']]);
  expect(readState(undefined, undefined, SINCE)).toBe('seen');
  expect(readState(NOW, NOW + 1, SINCE)).toBe('seen');
});

test('one chip per app: its lead is what the reply names, then the newest; +N ▾ lists every item', () => {
  const ring = (m: { repo: string; number: number; sha?: string }) => mergeRing(m, 'squash');
  const files = [
    { path: '/a/old.html', name: 'old.html', title: 'Old findings', editedAtMs: NOW - 3 * 3600_000 },
    { path: '/a/notes.md', name: 'notes.md', editedAtMs: NOW - 5 * 60_000 },
  ];
  const shared = [
    { url: 'https://share.getrush.ai/me/goal-chip-zion', atMs: NOW - 60_000 },
    { url: 'https://share.getrush.ai/me/agents-sf-events-approvals-and-rsvp-tracker', atMs: NOW - 3 * 3600_000 },
    { url: 'https://claude.ai/public/artifacts/ab12-cd', atMs: NOW - 4 * 3600_000 },
  ];
  const groups = madeGroups(madeItems(base({
    files, shared,
    prs: [{ url: url('phnx-labs/rush', 6779), ownerRepo: 'phnx-labs/rush', number: 6779 }, { url: url('phnx-labs/rush', 6800), ownerRepo: 'phnx-labs/rush', number: 6800 }],
    said: 'Rebase #6800 first. Tracker: https://share.getrush.ai/me/agents-sf-events-approvals-and-rsvp-tracker',
  })));
  expect(groups.map((g) => [g.app, g.items.map((i) => i.label)])).toEqual([
    ['shared', ['Agents sf events approvals and rsvp tracker', 'Goal chip zion', 'Claude artifact']],
    ['pr', ['#6800', '#6779']],
    ['page', ['notes.md', 'Old findings']],
  ]);
  const [share, pr, page] = groups.map((g) => madeChip(g, NOW, ring));
  // The chip body opens its lead exactly as a chip did; its tooltip still says the reply names it.
  expect(share).toContain('<a class="mgo r-new" href="#" data-url="https://share.getrush.ai/me/agents-sf-events-approvals-and-rsvp-tracker" data-made-key="https://share.getrush.ai/me/agents-sf-events-approvals-and-rsvp-tracker"');
  expect(share).toContain('Named in its latest reply');
  expect(share).not.toContain('said-q');
  expect(share).not.toContain('“');
  // Unread is a dot on the icon, never a bullet of its own; the site's mark, never the generic link.
  expect(share).toContain('<span class="mic"><svg class="ic mark" viewBox="0 0 16 16" aria-hidden="true"><use href="#svc-rush"/></svg><i class="rd" aria-hidden="true"></i></span>');
  expect(share).toContain('<summary title="2 more shared pages" aria-label="Show all 3 shared pages">+2');
  expect(share).toContain('<div class="mhd">Shared pages · 3</div>');
  expect(share.match(/class="mrow /g)).toHaveLength(3);
  expect(share).toContain('data-url="https://claude.ai/public/artifacts/ab12-cd" data-made-key="https://claude.ai/public/artifacts/ab12-cd"');
  // The lead PR has its word in its color; the menu names each PR with its title, word and age.
  expect(pr).toContain('<span class="mn">#6800</span><span class="mw pr-bad">Conflicts</span>');
  expect(pr).toContain('<span class="mrt">#6779 DESIGN.md tokens</span><span class="mw pr-ok">Ready</span><span class="mra">30m</span>');
  // Only the lead PR's ring rides the chip; #6779 is ready but not the lead.
  expect(pr).not.toContain('data-merge-repo');
  // Local pages open on the session's machine and keep the document icon.
  expect(page).toContain('data-artifact="/a/notes.md" data-made-key="/a/notes.md"');
  expect(page).toContain('<path d="M4 2.5h5.5L12 5v8.5H4z"/>');
});

test('a single item is its chip alone, a ready lead PR with Review’s ring, and its title escaped', () => {
  const ring = (m: { repo: string; number: number; sha?: string }) => mergeRing(m, 'squash');
  const [ready] = madeGroups(madeItems(base({ prs: [{ url: url('phnx-labs/rush', 6779), ownerRepo: 'phnx-labs/rush', number: 6779 }] })));
  const html = madeChip(ready!, NOW, ring);
  // A PR folds last and whole when the row is short of room; a page folds first.
  expect(html).toStartWith('<span class="chip mi mg pr" data-fold="3">');
  expect(html).toContain('<span class="mn">#6779</span><span class="mw pr-ok">Ready</span></a>');
  expect(html).toContain('data-merge-repo="phnx-labs/rush" data-merge-number="6779" data-merge-sha="abc1234"');
  expect(html).not.toContain('mmore');
  const page = madeChip({ app: 'page', items: [{ kind: 'page', key: '/a/p.html', path: '/a/p.html', label: 'A <b> headline', tip: 'x', mention: false, atMs: NOW - 120_000, read: 'changed' }] }, NOW, ring);
  expect(page).toStartWith('<span class="chip mi mg page" data-fold="1">');
  expect(page).toContain('<span class="mt">A &lt;b&gt; headline</span></a>');
  expect(page).toContain('title="x\nChanged since you opened it\nChanged 2m ago"');
});

test('a shared page carries its site’s mark: Rush, Claude, or a link for any other host', () => {
  expect(siteMark('https://share.getrush.ai/me/x', 'ic')).toContain('<use href="#svc-rush"/>');
  expect(siteMark('https://claude.ai/public/artifacts/x', 'ic')).toContain('<use href="#svc-claude"/>');
  // Both marks are drawn once per page, from the favicon getrush.ai serves and assets/claude.png.
  expect(SERVICE_SPRITE.match(/<symbol id="svc-(rush|claude)" viewBox="0 0 16 16"><image width="16" height="16" href="data:image\/png;base64,/g)).toHaveLength(2);
  expect(siteMark('https://example.com/x', 'ic')).toBe(LINK_ICON);
});

test('a shared page by its slug in words, a Claude artifact as one', () => {
  expect(sharedFace('https://share.getrush.ai/muqsit/home-one-page')).toEqual({ slug: 'home-one-page', label: 'Home one page' });
  expect(sharedFace('https://claude.ai/public/artifacts/ab12-cd')).toEqual({ slug: null, label: 'Claude artifact' });
});

test('shared pages lead the row, newest share first; a link with a page’s folder name is that page’s share', () => {
  const files = [{ path: '/h/.agents/artifacts/2026-12-04/home-one-page/index.html', name: 'index.html', title: 'Home, one page', editedAtMs: NOW - 3_600_000 }];
  const shared = [
    { url: 'https://share.getrush.ai/me/home-one-page', atMs: NOW - 60_000 },
    { url: 'https://share.getrush.ai/me/pricing-notes', atMs: NOW - 600_000 },
  ];
  const items = madeItems(base({
    files, shared,
    prs: [{ url: url('phnx-labs/rush', 6779), ownerRepo: 'phnx-labs/rush', number: 6779 }],
    said: 'Done: https://share.getrush.ai/me/home-one-page',
  }));
  expect(items.map((i) => [i.kind, i.label, i.share ?? i.url ?? null, i.mention])).toEqual([
    ['page', 'Home, one page', 'https://share.getrush.ai/me/home-one-page', true],
    ['share', 'Pricing notes', 'https://share.getrush.ai/me/pricing-notes', false],
    ['pr', '#6779', url('phnx-labs/rush', 6779), false],
  ]);
  // A share carries the time its reply linked it, so one you have not opened is marked new.
  expect(items[1]!.atMs).toBe(NOW - 600_000);
  expect(items[1]!.read).toBe('new');
  // The page's own share leads the shared chip and opens at its link.
  const chip = madeChip(madeGroups(items)[0]!, NOW, () => '');
  expect(chip).toContain('<a class="mgo r-new" href="#" data-url="https://share.getrush.ai/me/home-one-page"');
  expect(chip).toContain('data-url="https://share.getrush.ai/me/pricing-notes"');
  expect(chip).toContain('<span class="mrt">Pricing notes</span>');
  // A page outside .agents/artifacts never takes a share by its folder name.
  const loose = madeItems(base({ files: [{ path: '/repo/notes/index.html', name: 'index.html', editedAtMs: NOW }], shared: [{ url: 'https://share.getrush.ai/me/notes', atMs: NOW }] }));
  expect(loose.map((i) => [i.kind, i.share ?? null])).toEqual([['share', null], ['page', null]]);
});

test('a fact list with no URL or number is dropped', () => {
  const f: PrFact[] = prFacts([{ slug: 'o/r', error: null, branch: null, release: null, open: [{ number: 0, title: '', url: '', isDraft: false, ciState: null, author: '?', avatar: null, date: '', failing: 0, headSha: null, head: null, base: null, failingChecks: [], conflicting: false }], merged: [] }]);
  expect(f).toEqual([]);
});

