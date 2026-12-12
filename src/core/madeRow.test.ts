import { test, expect } from 'bun:test';
import { madeChip, madeGroups, productOf, madeItems, prMentions, readState, sharedFace, type MadeInput, type PrFact } from './madeRow';
import { LINK_ICON, SERVICE_SPRITE, siteMark } from '../shared/sessionCards';
import { mergeRing, prFacts, parsePrs } from './projectPanel';
import type { RemotePrFact } from './remoteSessions';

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
  prs: [], facts: [], touched: [], files: [], said: '', shared: [], fact: (k) => byUrl.get(k), known: facts, opened: () => undefined, since: SINCE, ...over,
});

test('a PR from Review says its state in words: green only for Ready, red for what blocks it, plain otherwise (C6, C7)', () => {
  const word = (n: number) => { const f = facts.find((x) => x.number === n)!; return [f.word, f.tone, f.ready]; };
  expect(word(6779)).toEqual(['Ready', 'ok', true]);
  expect(word(6821)).toEqual(['Failing', 'bad', false]);
  expect(word(6800)).toEqual(['Conflicts', 'bad', false]);
  expect(word(6767)).toEqual(['Checks running', '', false]);
  expect(word(6805)).toEqual(['Merged', '', false]);
});

test('a PR GitHub holds back with nothing failing is not Ready: it waits on checks or a review, plain, with no merge ring', () => {
  const at = new Date(NOW - 60_000).toISOString();
  const held = prFacts(parsePrs(JSON.stringify({ repositories: [{ slug: 'phnx-labs/rush', pullRequests: [
    { number: 7001, title: 'a required check never ran', url: url('phnx-labs/rush', 7001), ciState: 'SUCCESS', mergeable: 'MERGEABLE', mergeableState: 'blocked', reviewDecision: 'APPROVED', headSha: 'def5678', createdAt: at },
    { number: 7002, title: 'no checks, review required', url: url('phnx-labs/rush', 7002), ciState: null, mergeable: 'MERGEABLE', mergeableState: 'blocked', reviewDecision: 'REVIEW_REQUIRED', headSha: 'def5679', createdAt: at },
    { number: 7004, title: 'changes requested', url: url('phnx-labs/rush', 7004), ciState: 'SUCCESS', mergeable: 'MERGEABLE', mergeableState: 'blocked', reviewDecision: 'CHANGES_REQUESTED', headSha: 'def5671', createdAt: at },
    { number: 7003, title: 'clean', url: url('phnx-labs/rush', 7003), ciState: 'SUCCESS', mergeable: 'MERGEABLE', mergeableState: 'clean', headSha: 'def5670', createdAt: at },
  ] }] })).repos);
  expect(held.map((f) => [f.number, f.word, f.tone, f.ready])).toEqual([
    [7001, 'Waiting on checks', '', false], [7002, 'Needs review', '', false], [7004, 'Changes requested', 'bad', false], [7003, 'Ready', 'ok', true],
  ]);
  const items = madeItems(base({ prs: held.map((f) => ({ url: f.url, ownerRepo: f.slug, number: f.number })), fact: (k) => held.find((f) => f.url.toLowerCase() === k), known: held }));
  expect(items.filter((i) => i.merge).map((i) => i.label)).toEqual(['#7003']);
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

// The row's `prFacts` as agents-cli 1.23.74 sends them: two PRs this session opened (one merged
// with 3 commits, one open and Ready with 1) and one it reviewed.
const rowFact = (o: Partial<RemotePrFact> & Pick<RemotePrFact, 'url' | 'number' | 'created'>): RemotePrFact => ({ isDraft: false, checkItems: [], ...o });
const rowFacts: RemotePrFact[] = [
  rowFact({ url: url('o/r', 580), number: 580, repo: 'o/r', title: 'The stop judge also judges the goal', state: 'open', checks: 'passing', mergeable: 'mergeable', review: 'approved', headSha: 'feedbee', commits: 1, updatedAtMs: NOW - 23 * 3600_000, created: true }),
  rowFact({ url: url('o/r', 574), number: 574, repo: 'o/r', title: 'A turn’s verdict survives a resume', state: 'merged', commits: 3, updatedAtMs: NOW - 3600_000, mergedAtMs: NOW - 2 * 3600_000, created: true }),
  rowFact({ url: url('o/r', 248), number: 248, repo: 'o/r', title: 'Goal chip needs agents-cli 1.23.72', state: 'open', checks: 'passing', mergeable: 'conflicting', commits: 6, updatedAtMs: NOW - 9 * 3600_000, created: false }),
];
const factRow = () => madeItems(base({
  prs: [{ url: url('o/r', 580), ownerRepo: 'o/r', number: 580 }], facts: rowFacts,
  touched: [{ url: url('o/r', 248), number: 248, repo: 'o/r', action: 'reviewed' }],
}));

test('the row’s prFacts give each PR its word, commits and last change; a created one leads, a Ready one merges at its head', () => {
  const items = factRow();
  // #574 is created only through prFacts (the row's `prs` has #580): both lead, the reviewed one after.
  expect(items.map((i) => [i.label, i.word, i.tone, i.commits, i.created, i.action ?? null])).toEqual([
    ['#580', 'Ready', 'ok', 1, true, null], ['#574', 'Merged', 'merged', 3, true, null], ['#248', 'Conflicts', 'bad', 6, false, 'reviewed'],
  ]);
  // Its time is when it last changed, or when it merged.
  expect(items.map((i) => i.atMs)).toEqual([NOW - 23 * 3600_000, NOW - 2 * 3600_000, NOW - 9 * 3600_000]);
  expect(items[0]!.merge).toEqual({ repo: 'o/r', number: 580, sha: 'feedbee' });
  expect(items[0]!.tip).toContain('Ready · 1 commit\nOpened by this session');
  expect(items[2]!.tip).toContain('It reviewed this PR');
  // A closed PR reads Closed and nothing more.
  const [closed] = madeItems(base({ prs: [{ url: url('o/r', 9), ownerRepo: 'o/r', number: 9 }], facts: [rowFact({ url: url('o/r', 9), number: 9, state: 'closed', commits: 2, updatedAtMs: NOW - 60_000, created: true })] }));
  const html = madeChip(madeGroups([closed!])[0]!, NOW, () => '');
  expect(html).toContain('<span class="mf"><span class="mw">Closed</span></span>');
});

test('a PR menu is one row per PR, no headings, newest first: what this session opened bold with its facts, what it touched muted, by the action', () => {
  const [pr] = madeGroups(factRow());
  const html = madeChip(pr!, NOW, (m) => mergeRing(m, 'squash'));
  expect(html).toStartWith('<span class="chip mi mg" data-app="github" title="Pull requests" data-fold="3">');
  const menu = html.slice(html.indexOf('<div class="mmenu"'));
  expect(menu).not.toContain('mhd');
  const touched = menu.indexOf('<a class="mrow r-new tch"');
  expect(touched).toBeGreaterThan(-1);
  // Newest first, whoever opened it (owner, 2026-12-12 2:02 AM).
  const ages = [...menu.matchAll(/data-url="([^"]+)"/g)].map((m) => pr!.items.find((i) => i.url === m[1])?.atMs ?? 0);
  expect(ages).toEqual([...ages].sort((a, b) => b - a));
  expect(menu).toContain('<a class="mrow r-new mine" href="#" role="menuitem" data-url="https://github.com/o/r/pull/580"');
  expect(menu).toContain('<span class="mrt"><span class="mnum">#580</span> The stop judge also judges the goal</span><span class="mf"><span class="mw pr-ok">Ready</span><span class="msep">·</span><span class="mra">23h</span></span>');
  // Its commits are on the hover, so the title keeps the room (owner, 2026-12-11 8:49 PM).
  expect(menu).not.toContain('class="mcm"');
  expect(menu).toContain('<span class="mf"><span class="mw pr-merged">Merged</span><span class="msep">·</span><span class="mra">2h</span></span>');
  // The touched row is muted and leads with what this session did to it.
  expect(menu.slice(touched)).toContain('<a class="mrow r-new tch"');
  expect(menu.slice(touched)).toContain('<span class="mf"><span class="mact">reviewed</span><span class="msep">·</span><span class="mw pr-bad">Conflicts</span><span class="msep">·</span><span class="mra">9h</span></span>');
});

test('a PR agents-cli has not fetched yet still has its row, with no word and nothing in place of one', () => {
  const items = madeItems(base({ prs: [{ url: url('o/r', 77), ownerRepo: 'o/r', number: 77 }], fact: () => undefined }));
  expect(items.map((i) => [i.label, i.word, i.commits ?? null, i.atMs ?? null, i.created])).toEqual([['#77', '', null, null, true]]);
  const html = madeChip(madeGroups(items)[0]!, NOW, () => '');
  expect(html).toContain('<span class="mrt">#77</span></a>');
  expect(html).not.toContain('class="mf"');
  expect(html).not.toMatch(/loading|…/i);
});

test('a fact with no state never outranks Review, nor offers a ring of its own', () => {
  const k = url('phnx-labs/rush', 6767);
  const stateless = rowFact({ url: k, number: 6767, checks: 'passing', mergeable: 'mergeable', headSha: 'cafe123', commits: 2, created: true });
  // Review says Checks running; the state-less fact does not turn it Ready.
  const [held] = madeItems(base({ prs: [{ url: k, ownerRepo: 'phnx-labs/rush', number: 6767 }], facts: [stateless] }));
  expect([held!.word, held!.merge]).toEqual(['Checks running', undefined]);
  // Without Review either, it has no word and no ring.
  const [bare] = madeItems(base({ prs: [{ url: k, ownerRepo: 'phnx-labs/rush', number: 6767 }], facts: [stateless], fact: () => undefined }));
  expect([bare!.word, bare!.merge, bare!.commits]).toEqual(['', undefined, 2]);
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

test('one chip per product, never per kind: newest first, the one created or changed last leading (owner, 2026-12-12 2:02 AM); +N ▾ lists every item', () => {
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
  // Pages it wrote and their Rush shares are one product; a Claude artifact is Claude's (owner,
  // 2026-12-11 8:35 PM: "grouped with respect to a product"), named by its site.
  expect(groups.map((g) => [g.app, g.items.map((i) => i.label)])).toEqual([
    ['pages', ['Goal chip zion', 'notes.md', 'Agents sf events approvals and rsvp tracker', 'Old findings']],
    ['claude.ai', ['Claude artifact']],
    ['github', ['#6779', '#6800']],
  ]);
  const [share, claude, pr] = groups.map((g) => madeChip(g, NOW, ring));
  const page = share;
  // The chip body opens its newest exactly as a chip did; the one its reply names still says so in the list.
  expect(share).toContain('<a class="mgo r-new" href="#" data-url="https://share.getrush.ai/me/goal-chip-zion" data-made-key="https://share.getrush.ai/me/goal-chip-zion"');
  expect(share).toContain('Named in its latest reply');
  expect(share).not.toContain('said-q');
  expect(share).not.toContain('“');
  // Unread is a dot on the icon, never a bullet of its own; the site's mark, never the generic link.
  expect(share).toContain('<span class="mic"><svg class="ic mark" viewBox="0 0 16 16" aria-hidden="true"><use href="#svc-rush"/></svg><i class="rd" aria-hidden="true"></i></span>');
  expect(share).toContain('<summary title="3 more pages" aria-label="Show all 4 pages">+3');
  expect(share).not.toContain('mhd');
  expect(share.match(/class="mrow /g)).toHaveLength(4);
  expect(claude).toStartWith('<span class="chip mi mg" data-app="claude.ai" title="Claude" data-fold="2">');
  expect(claude).toContain('data-url="https://claude.ai/public/artifacts/ab12-cd" data-made-key="https://claude.ai/public/artifacts/ab12-cd"');
  // The newest PR leads; the menu names each PR with its title, word and age, the older one's red dot word included.
  expect(pr).toContain('<span class="mn">#6779</span></a>');
  expect(pr).toContain('#6800');
  expect(pr).toContain('<span class="mrt"><span class="mnum">#6779</span> DESIGN.md tokens</span><span class="mf"><span class="mw pr-ok">Ready</span><span class="msep">·</span><span class="mra">30m</span></span>');
  // The lead PR, ready, carries its merge ring.
  expect(pr).toContain('data-merge-repo');
  // Local pages open on the session's machine and keep the document icon.
  expect(page).toContain('data-artifact="/a/notes.md" data-made-key="/a/notes.md"');
  expect(page).toContain('<path d="M4 2.5h5.5L12 5v8.5H4z"/>');
});

test('a single item is its chip alone, a ready lead PR with Review’s ring, and its title escaped', () => {
  const ring = (m: { repo: string; number: number; sha?: string }) => mergeRing(m, 'squash');
  const [ready] = madeGroups(madeItems(base({ prs: [{ url: url('phnx-labs/rush', 6779), ownerRepo: 'phnx-labs/rush', number: 6779 }] })));
  const html = madeChip(ready!, NOW, ring);
  // A PR folds last and whole when the row is short of room; a page folds first.
  expect(html).toStartWith('<span class="chip mi mg" data-app="github" title="Pull requests" data-fold="3">');
  // A ready lead PR's merge ring takes its dot's place.
  expect(html).toContain('<span class="mn">#6779</span></a>');
  expect(html).toContain('data-merge-repo="phnx-labs/rush" data-merge-number="6779" data-merge-sha="abc1234"');
  expect(html).not.toContain('mmore');
  const page = madeChip({ app: 'pages', items: [{ kind: 'page', key: '/a/p.html', path: '/a/p.html', label: 'A <b> headline', tip: 'x', mention: false, created: true, atMs: NOW - 120_000, read: 'changed' }] }, NOW, ring);
  expect(page).toStartWith('<span class="chip mi mg" data-app="pages" title="Pages" data-fold="1">');
  expect(page).toContain('<span class="mt">A &lt;b&gt; headline</span></a>');
  expect(page).toContain('title="x\nChanged since you opened it\nChanged 2m ago"');
});

test('pictures it produced are Images, videos Videos and PDFs Files (owner, 2026-12-12 1:58 AM): one row each, its own picture or first frame in the icon’s slot', () => {
  // A video an agent rendered with ffmpeg and named in its reply, a screenshot it took, a PDF it wrote (owner, 2026-12-11 8:59 PM).
  const files = [
    { path: '/h/Desktop/reel.mp4', name: 'reel.mp4', editedAtMs: NOW - 60_000, uri: 'vscode-resource:/h/Desktop/reel.mp4' },
    { path: '/h/shots/list.png', name: 'list.png', editedAtMs: NOW - 120_000, uri: 'vscode-resource:/h/shots/list.png' },
    { path: '/remote/report.pdf', name: 'report.pdf', editedAtMs: NOW - 180_000 },
    { path: '/h/.agents/artifacts/x/page.html', name: 'page.html', title: 'The page', editedAtMs: NOW - 240_000 },
  ];
  const groups = madeGroups(madeItems(base({ files })));
  expect(groups.map((g) => [g.app, g.items.map((i) => i.label)])).toEqual([['pages', ['The page']], ['images', ['list.png']], ['videos', ['reel.mp4']], ['files', ['report.pdf']]]);
  expect(madeChip(groups[1]!, NOW, () => '')).toStartWith('<span class="chip mi mg" data-app="images" title="Images" data-fold="1">');
  expect(madeChip(groups[2]!, NOW, () => '')).toStartWith('<span class="chip mi mg" data-app="videos" title="Videos" data-fold="1">');
  const chip = groups.slice(1).map((g) => madeChip(g, NOW, () => '')).join('');
  expect(chip).toContain('<video class="pv" src="vscode-resource:/h/Desktop/reel.mp4#t=0.1" preload="metadata" muted aria-hidden="true"></video><i class="play" aria-hidden="true"></i>');
  expect(chip).toContain('<img class="pv" src="vscode-resource:/h/shots/list.png" alt="" loading="lazy">');
  // A file this machine cannot show (a remote session's) keeps a glyph, and opens on its machine.
  expect(chip).toContain('data-artifact="/remote/report.pdf"');
  expect(chip.match(/class="mrow /g)).toHaveLength(3);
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
  // The page's own share comes first, bold; the other link after it, muted; no headings.
  expect(chip).toStartWith('<span class="chip mi mg" data-app="pages"');
  const menu = chip.slice(chip.indexOf('<div class="mmenu"'));
  expect(menu).not.toContain('mhd');
  expect(menu.indexOf('pricing-notes')).toBeGreaterThan(menu.indexOf('home-one-page'));
  expect(menu).toContain('<a class="mrow r-new mine" href="#" role="menuitem" data-url="https://share.getrush.ai/me/home-one-page"');
  expect(menu).toContain('<a class="mrow r-new tch" href="#" role="menuitem" data-url="https://share.getrush.ai/me/pricing-notes"');
  // A page outside .agents/artifacts never takes a share by its folder name.
  const loose = madeItems(base({ files: [{ path: '/repo/notes/index.html', name: 'index.html', editedAtMs: NOW }], shared: [{ url: 'https://share.getrush.ai/me/notes', atMs: NOW }] }));
  expect(loose.map((i) => [i.kind, i.share ?? null])).toEqual([['share', null], ['page', null]]);
});

test('an untitled page takes the name of the share its folder holds, and one share is one item', () => {
  // The 2026-12-10 "Simplify - Rush concepts" session: plan.md sits in rush-concepts-prototype/,
  // shared as rush-concepts-plan; the prototype in the same folder is shared as rush-concepts-prototype.
  const files = [{ path: '/h/.agents/artifacts/2026-12-09/rush-concepts-prototype/plan.md', name: 'plan.md', editedAtMs: NOW - 30 * 3_600_000 }];
  const shared = [
    { url: 'https://share.getrush.ai/me/rush-concepts-prototype', atMs: NOW - 240_000 },
    { url: 'https://share.getrush.ai/me/rush-concepts-plan', atMs: NOW - 360_000 },
  ];
  const items = madeItems(base({ files, shared, said: 'The prototype is live at https://share.getrush.ai/me/rush-concepts-prototype.' }));
  expect(items.map((i) => [i.label, i.share ?? i.url])).toEqual([
    ['Rush concepts prototype', 'https://share.getrush.ai/me/rush-concepts-prototype'],
    ['Rush concepts plan', 'https://share.getrush.ai/me/rush-concepts-plan'],
  ]);
  expect(madeChip(madeGroups(items)[0]!, NOW, () => '')).toContain('<span class="mt">Rush concepts prototype</span>');
  // With the prototype's page listed too, the share is the HTML page's, and plan.md is a page of its own.
  const both = madeItems(base({ shared, files: [...files, { path: '/h/.agents/artifacts/2026-12-09/rush-concepts-prototype/index.html', name: 'index.html', editedAtMs: NOW - 40 * 3_600_000 }] }));
  expect(both.map((i) => [i.label, i.share ?? i.url ?? null])).toEqual([
    ['Rush concepts prototype', 'https://share.getrush.ai/me/rush-concepts-prototype'],
    ['Rush concepts plan', 'https://share.getrush.ai/me/rush-concepts-plan'],
    ['plan.md', null],
  ]);
});

test('a fact list with no URL or number is dropped', () => {
  const f: PrFact[] = prFacts([{ slug: 'o/r', error: null, branch: null, release: null, open: [{ number: 0, title: '', url: '', isDraft: false, ciState: null, author: '?', avatar: null, date: '', failing: 0, headSha: null, head: null, base: null, failingChecks: [], conflicting: false }], merged: [] }]);
  expect(f).toEqual([]);
});


test('a link is its product by site: Claude, Linear, GitLab and each Google editor get their own chip; Rush shares join Pages', () => {
  const shared = ['https://claude.ai/public/artifacts/x', 'https://linear.app/acme/issue/ACME-1', 'https://gitlab.com/a/b/-/merge_requests/3',
    'https://docs.google.com/document/d/1', 'https://docs.google.com/spreadsheets/d/2', 'https://www.docs.google.com/presentation/d/3', 'https://share.getrush.ai/me/a']
    .map((url, k) => ({ url, atMs: NOW - k * 60_000 }))
  const items = madeItems(base({ shared }))
  expect(items.map(productOf)).toEqual(['claude.ai', 'linear.app', 'gitlab.com', 'docs.google.com/document', 'docs.google.com/spreadsheets', 'docs.google.com/presentation', 'pages'])
  expect(madeGroups(items).map((g) => madeChip(g, NOW, () => '').match(/title="([^"]+)"/)![1])).toEqual(['Claude', 'Linear', 'GitLab', 'Google Docs', 'Google Sheets', 'Google Slides', 'Pages'])
})
