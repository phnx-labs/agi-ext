// What a session made, as one row of chips on every listed card, one chip per app (shared
// pages, PRs, pages and docs; the approved prototype of 2026-12-07, after the 2026-11-26
// one's C3–C8): a page by its headline, every PR with its verdict in words, what its latest
// reply names leading, when the agent last changed each one, whether you have opened it, and
// a ready PR's merge ring. Pure: the host passes what it read (Review's PR lists) and what this
// viewer opened.

import { escapeHtml, serviceMark, siteMark } from '../shared/sessionCards';
import { ageWords } from '../shared/sessionState';
import { prVerdict, type RemotePrStatus } from './prStatus';
import type { PullRequestRef } from './panel.helpers';
import type { RemotePrFact } from './remoteSessions';

/** A PR as Review's last read of its repository has it (`agents projects prs list`). */
export interface PrFact {
  url: string;
  slug: string;
  number: number;
  title: string;
  word: string;
  /** Green only for Ready; red for what blocks it; no color otherwise (C7). */
  tone: 'ok' | 'bad' | '';
  /** Ready to merge from its ring, at the head commit the list read. */
  ready: boolean;
  headSha?: string | null;
  /** When it opened, or merged: the last change the list tells. */
  atMs?: number;
}

/** Has the viewer seen the latest of it: never opened since it changed, changed since opened, or seen. */
export type ReadState = 'new' | 'changed' | 'seen';

export interface MadeItem {
  /** A PR, a page or doc it wrote, or a shared page its replies link (share.getrush.ai, a Claude artifact). */
  kind: 'pr' | 'page' | 'share';
  /** The PR's URL (lowercased) or the file's path: what "opened" is remembered by. */
  key: string;
  label: string;
  /** A PR's title, when Review's list or the row has one: its line in the chip's menu. */
  name?: string;
  tip: string;
  url?: string;
  path?: string;
  word?: string;
  tone?: 'ok' | 'bad' | 'merged' | '';
  /** A PR's commit count, from the row's `prFacts`. */
  commits?: number;
  /** This session opened the PR or wrote the page; false for a PR it only acted on or named,
   *  and a shared link that is not its own page's share. Created items lead every list. */
  created: boolean;
  /** What it did to a PR it did not open ("merged", "reviewed", "commented", "edited"). */
  action?: string;
  merge?: { repo: string; number: number; sha?: string };
  /** A page's shared link, when its replies link the page's own share (same slug as its folder). */
  share?: string;
  /** Named in its latest reply: it leads its app's chip, and its tooltip says so. */
  mention: boolean;
  atMs?: number;
  read: ReadState;
}

const PR_URL = /https?:\/\/(?:www\.)?github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/gi;

/** The folder a page sits in under `.agents/artifacts/`, lowercased: a shared link with that slug is its share. */
function artifactFolder(p: string): string {
  return /\/\.agents\/artifacts\/(?:[^/]+\/)*([^/]+)\/[^/]+$/.exec(p)?.[1]?.toLowerCase() ?? '';
}

/** A file the cards show as an image preview, never as a page. */
export const IMAGE_FILE = /\.(png|jpe?g|gif|webp|svg)$/i;

/** Which page in each folder under `.agents/artifacts/` a share named for that folder belongs to:
 *  its HTML page (what a share publishes), else its newest; an image is a preview, never one. */
export function shareOwners(files: readonly { path: string; editedAtMs?: number }[]): Map<string, string> {
  const newest = files.filter((f) => !IMAGE_FILE.test(f.path)).sort((a, b) => (b.editedAtMs ?? 0) - (a.editedAtMs ?? 0));
  const owners = new Map<string, string>();
  for (const f of [...newest.filter((f) => /\.html?$/i.test(f.path)), ...newest]) {
    const dir = artifactFolder(f.path);
    if (dir && !owners.has(dir)) owners.set(dir, f.path);
  }
  return owners;
}

/** A shared page's face: a share.getrush.ai page by its slug in words, a Claude artifact as one. */
export function sharedFace(url: string): { slug: string | null; label: string } {
  const slug = /^https:\/\/share\.getrush\.ai\/[^/]+\/([^/?#]+)/i.exec(url)?.[1] ?? null;
  const words = slug ? slug.replace(/[-_]+/g, ' ').trim() : '';
  return { slug, label: words ? words[0]!.toUpperCase() + words.slice(1) : 'Claude artifact' };
}
const PR_REF = /(?:^|[\s(])(?:([\w.-]+\/[\w.-]+))?#(\d{1,7})\b/g;

/** The PRs a reply names: full links, `owner/repo#N`, and a bare `#N` only when exactly one
 *  PR this session made, touched or the project lists has that number. */
export function prMentions(text: string, known: readonly { url: string; slug: string; number: number }[]): string[] {
  const out: string[] = [];
  const add = (url: string) => { const k = url.toLowerCase(); if (!out.includes(k)) out.push(k); };
  for (const m of text.matchAll(PR_URL)) add(`https://github.com/${m[1]}/pull/${Number(m[2])}`);
  for (const m of text.matchAll(PR_REF)) {
    const n = Number(m[2]);
    if (m[1]) { add(`https://github.com/${m[1]}/pull/${n}`); continue; }
    const hits = [...new Set(known.filter((k) => k.number === n).map((k) => k.url.toLowerCase()))];
    if (hits.length === 1) add(hits[0]!);
  }
  return out;
}

/** The word and color of a PR as the row's `prFacts` carry it: Review's words, Merged in its violet. */
function rowVerdict(pr: Pick<RemotePrStatus, 'state' | 'isDraft' | 'checks' | 'mergeable' | 'review'>): { word: string; tone: NonNullable<MadeItem['tone']> } {
  const v = prVerdict(pr);
  return { word: v.word, tone: v.word === 'Ready' ? 'ok' : v.word === 'Merged' ? 'merged' : v.tone === 'bad' ? 'bad' : '' };
}

export function readState(atMs: number | undefined, opened: number | undefined, since: number): ReadState {
  if (!atMs) return 'seen';
  if (opened === undefined) return atMs > since ? 'new' : 'seen';
  return atMs > opened ? 'changed' : 'seen';
}

export interface MadeInput {
  /** PRs it opened (the card's fields, its main PR included) and PRs it acted on. */
  prs: PullRequestRef[];
  /** The row's `prFacts`: each PR's status, commits and last change as agents-cli read it. */
  facts: readonly RemotePrFact[];
  touched: { url: string; number: number; repo?: string; action: string }[];
  /** Pages and docs; images are the card's previews, never chips. */
  files: { path: string; name: string; title?: string; editedAtMs?: number }[];
  /** Its latest words: the reply, the newest step and the recap. */
  said: string;
  /** Every shared page its replies linked, newest first (agents-cli `sharedLinks`). */
  shared: readonly { url: string; atMs: number }[];
  fact: (urlLower: string) => PrFact | undefined;
  /** Every PR the project lists, so a bare #N in the reply can be matched. */
  known: readonly { url: string; slug: string; number: number }[];
  opened: (key: string) => number | undefined;
  /** Before this, everything counts as seen: the first run marks nothing new. */
  since: number;
}

export function madeItems(m: MadeInput): MadeItem[] {
  const prs = new Map<string, { url: string; number: number; repo: string; created: boolean; action?: string }>();
  const repoOf = (url: string) => url.match(/github\.com\/([\w.-]+\/[\w.-]+)\//)?.[1] ?? '';
  const addPr = (url: string, number: number, repo: string, created: boolean, action?: string) => {
    const k = url.toLowerCase();
    if (!prs.has(k)) prs.set(k, { url, number, repo, created, action });
  };
  const rowFacts = new Map(m.facts.map((f) => [f.url.toLowerCase(), f]));
  for (const p of m.prs) addPr(p.url, p.number, p.ownerRepo, true);
  for (const f of m.facts) if (f.created) addPr(f.url, f.number, f.repo ?? repoOf(f.url), true);
  for (const t of m.touched) addPr(t.url, t.number, t.repo ?? repoOf(t.url), false, t.action);
  const mentioned = prMentions(m.said, [...m.known, ...[...prs.values()].map((p) => ({ url: p.url, slug: p.repo, number: p.number }))]);
  for (const k of mentioned) if (!prs.has(k)) { const f = m.fact(k); const mm = k.match(/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/); if (mm) addPr(f?.url ?? k, Number(mm[2]), f?.slug ?? mm[1]!, false); }
  const prItems = [...prs.entries()].map(([k, p]): MadeItem => {
    const f = m.fact(k);
    const rf = rowFacts.get(k);
    // An open PR's word is Review's when its list holds it, so a chip's Ready is exactly when its
    // ring merges; a merged or closed PR, or one the list lacks, reads the row's `prFacts`.
    // A fact with no state says nothing about where the PR stands (as `prAction` reads it).
    const fromFacts = rf?.state && (rf.state !== 'open' || !f) ? rowVerdict(rf) : undefined;
    const v = fromFacts ?? (f ? { word: f.word, tone: f.word === 'Merged' ? 'merged' as const : f.tone } : p.action === 'merged' ? { word: 'Merged', tone: 'merged' as const } : { word: '', tone: '' as const });
    const sha = fromFacts ? rf!.headSha : f?.headSha ?? rf?.headSha;
    const ready = fromFacts ? v.word === 'Ready' && !!rf!.headSha : !!f?.ready;
    const repo = f?.slug ?? rf?.repo ?? p.repo;
    const title = f?.title || rf?.title || '';
    const atMs = (rf?.state === 'merged' ? rf.mergedAtMs : rf?.updatedAtMs) ?? rf?.updatedAtMs ?? f?.atMs;
    const commits = rf?.commits;
    const action = p.created ? undefined : p.action || undefined;
    return {
      kind: 'pr', key: k, url: p.url, label: `#${p.number}`, ...(title ? { name: title } : {}), word: v.word, tone: v.tone,
      ...(commits ? { commits } : {}), created: p.created, ...(action ? { action } : {}),
      tip: [`${repo}#${p.number}${title ? `: ${title}` : ''}`, [v.word, commits ? commitWords(commits) : ''].filter(Boolean).join(' · '), p.created ? 'Opened by this session' : action ? `It ${action} this PR` : '', ready ? 'Opens on GitHub; the ring merges it' : 'Opens on GitHub'].filter(Boolean).join('\n'),
      ...(ready && repo ? { merge: { repo, number: p.number, ...(sha ? { sha } : {}) } } : {}),
      mention: mentioned.includes(k), atMs, read: readState(atMs, m.opened(k), m.since),
    };
  });
  // A shared link whose slug names a page's own folder (~/.agents/artifacts/<date>/<slug>/) is that page's share.
  const said = m.said.toLowerCase();
  const shares = m.shared.map((s) => ({ ...s, ...sharedFace(s.url), mention: said.includes(s.url.toLowerCase()) }));
  const files = [...m.files].sort((a, b) => (b.editedAtMs ?? 0) - (a.editedAtMs ?? 0));
  const sharer = shareOwners(files);
  const pages = files.map((f): MadeItem => {
    const dir = artifactFolder(f.path);
    const share = sharer.get(dir) === f.path ? shares.find((s) => s.slug && s.slug.toLowerCase() === dir) : undefined;
    const atMs = Math.max(f.editedAtMs ?? 0, share?.atMs ?? 0) || undefined;
    return {
      // A page with no title of its own is named as its share is: the share is what opens, and a
      // file name names the wrong page when its folder holds another one shared under the folder's name.
      kind: 'page', key: f.path, path: f.path, label: f.title || share?.label || f.name, created: true,
      tip: `${f.title ? `${f.title}\n` : ''}${f.path}${share ? `\nShared: ${share.url}` : ''}`, mention: !!share?.mention, atMs, read: readState(atMs, m.opened(f.path), m.since),
      ...(share ? { share: share.url } : {}),
    };
  });
  const own = new Set(pages.flatMap((p) => (p.share ? [p.share.toLowerCase()] : [])));
  const linked = shares.filter((s) => !own.has(s.url.toLowerCase())).map((s): MadeItem => {
    const key = s.url.toLowerCase();
    return { kind: 'share', key, url: s.url, label: s.label, created: false, tip: `${s.label}\n${s.url}`, mention: s.mention, atMs: s.atMs, read: readState(s.atMs, m.opened(key), m.since) };
  });
  // Shared pages first, the newest share leading (owner, 2026-12-04: "the most recent ones
  // shown in the beginning"); then PRs its latest reply names, the other PRs, and its pages.
  const shared = [...linked, ...pages.filter((p) => p.share)].sort((a, b) => (b.atMs ?? 0) - (a.atMs ?? 0));
  return [...shared, ...prItems.filter((i) => i.mention), ...prItems.filter((i) => !i.mention), ...pages.filter((p) => !p.share)];
}

const GITHUB = serviceMark('github', 'ic mark');
const DOC = '<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h5.5L12 5v8.5H4z"/><path d="M9.5 2.5V5H12"/></svg>';
/** The ▾ after a +N; the page script draws the row's overflow chip with it too. */
export const MADE_CARET = '<svg class="car" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 4l2.5 2.5L7.5 4"/></svg>';
const READ_WORD: Record<ReadState, string> = { new: 'Never opened', changed: 'Changed since you opened it', seen: '' };

/** "1 commit", "4 commits". */
const commitWords = (n: number) => `${n} commit${n === 1 ? '' : 's'}`;

/** The app a Made item lives in; each is one chip on the row, in this order (the approved prototype of 2026-12-07). */
export type MadeApp = 'shared' | 'pr' | 'page';
/** Each app's heading in a list; a ticket chip moved into the row's overflow is headed Tickets. */
const MADE_APP_WORDS: Record<MadeApp | 'ticket', string> = { shared: 'Shared pages', pr: 'Pull requests', page: 'Pages and docs', ticket: 'Tickets' };

/** One app's items, its lead first: what its latest reply names, then `madeItems`' own order. */
export interface MadeGroup { app: MadeApp; items: MadeItem[] }

export function madeGroups(items: readonly MadeItem[]): MadeGroup[] {
  const appOf = (i: MadeItem): MadeApp => (i.kind === 'pr' ? 'pr' : i.kind === 'share' || i.share ? 'shared' : 'page');
  return (['shared', 'pr', 'page'] as const).map((app) => {
    const all = items.filter((i) => appOf(i) === app);
    return { app, items: [...all.filter((i) => i.mention), ...all.filter((i) => !i.mention)] };
  }).filter((g) => g.items.length);
}

const iconOf = (i: MadeItem) => (i.kind === 'pr' ? GITHUB : i.kind === 'share' || i.share ? siteMark((i.url ?? i.share)!, 'ic mark') : DOC);
/** What opens it: a link (a PR, a shared page, a page's own share) or a page on its session's machine. */
const openAttrs = (i: MadeItem) => `${i.kind === 'page' && !i.share ? `data-artifact="${escapeHtml(i.path!)}"` : `data-url="${escapeHtml((i.url ?? i.share)!)}"`} data-made-key="${escapeHtml(i.key)}"`;
const tipOf = (i: MadeItem, now: number) => {
  const when = i.atMs ? ageWords(i.atMs, now) : '';
  return [i.tip, READ_WORD[i.read], i.read === 'changed' && when ? `Changed ${when} ago` : '', i.mention ? 'Named in its latest reply' : ''].filter(Boolean).join('\n');
};

/** One app's chip: its lead item, which a click opens, a ready lead PR's merge ring (`ring`), and
 *  `+N ▾` listing every item, each opening as the chip does. Unread is bold with a dot on the icon.
 *  A chip of one item carries the same list, hidden: the row's overflow chip copies it when the
 *  chip moves there. */
export function madeChip(g: MadeGroup, now: number, ring: (merge: NonNullable<MadeItem['merge']>) => string): string {
  const [lead, ...rest] = g.items as [MadeItem, ...MadeItem[]];
  const icon = (i: MadeItem) => `<span class="mic">${iconOf(i)}${i.read !== 'seen' ? '<i class="rd" aria-hidden="true"></i>' : ''}</span>`;
  const label = (i: MadeItem) => (i.kind === 'pr' ? `<span class="mn${i.word === 'Closed' ? ' closed' : ''}">${escapeHtml(i.label)}</span>` : `<span class="mt">${escapeHtml(i.label)}</span>`);
  // A PR chip says its state with the cards' dots, no word: solid green merged, a green heartbeat
  // while checks run, solid red when it needs a fix, gray otherwise, a closed one's number struck; a
  // ready one keeps its merge ring. The word is on the hover and in the ▾ list (owner, 2026-12-09).
  const look = (w: string) => (w === 'Merged' ? 'merged' : w === 'Checks running' ? 'run' : ['Failing', 'Conflicts', 'Changes requested'].includes(w) ? 'fix' : w === 'Closed' ? 'closed' : 'open');
  const word = (i: MadeItem) => (i.word ? `<span class="mw${i.tone ? ` pr-${i.tone}` : ''}">${escapeHtml(i.word)}</span>` : '');
  const dot = (i: MadeItem) => (i.word && !i.merge ? `<i class="pd pd-${look(i.word)}" title="${escapeHtml(i.word)}" role="img" aria-label="${escapeHtml(i.word)}"></i>` : '');
  const body = `<a class="mgo r-${lead.read}" href="#" ${openAttrs(lead)} title="${escapeHtml(tipOf(lead, now))}">${icon(lead)}${label(lead)}${dot(lead)}</a>`;
  // After the title, one line of facts: what it did to a PR it only touched, the PR's word,
  // its commits and how long since it changed (`Ready · 4 commits · 23h`); a closed PR is its word.
  const facts = (i: MadeItem) => {
    const age = i.atMs ? `<span class="mra">${escapeHtml(ageWords(i.atMs, now))}</span>` : '';
    const parts = [
      i.action ? `<span class="mact">${escapeHtml(i.action)}</span>` : '', word(i),
      ...(i.word === 'Closed' ? [] : [i.commits ? `<span class="mcm">${commitWords(i.commits)}</span>` : '', age]),
    ].filter(Boolean);
    return parts.length ? `<span class="mf">${parts.join('<span class="msep">·</span>')}</span>` : '';
  };
  const row = (i: MadeItem) => {
    const title = i.name ? `<span class="mnum">${escapeHtml(i.label)}</span> ${escapeHtml(i.name)}` : escapeHtml(i.label);
    return `<a class="mrow r-${i.read} ${i.created ? 'mine' : 'tch'}" href="#" role="menuitem" ${openAttrs(i)} title="${escapeHtml(tipOf(i, now))}">${icon(i)}<span class="mrt">${title}</span>${facts(i)}</a>`;
  };
  // One row per item and nothing else (owner, 2026-12-07: no headings); what this session made
  // comes first, in bold, then what it only touched or linked, muted.
  const rows = [...g.items.filter((i) => i.created), ...g.items.filter((i) => !i.created)].map(row).join('');
  const menu = (hidden: boolean) => `<div class="mmenu" role="menu"${hidden ? ' hidden' : ''}>${rows}</div>`;
  const more = rest.length
    ? `<details class="mmore"><summary title="${escapeHtml(`${rest.length} more ${MADE_APP_WORDS[g.app].toLowerCase()}`)}" aria-label="${escapeHtml(`Show all ${g.items.length} ${MADE_APP_WORDS[g.app].toLowerCase()}`)}">+${rest.length}${MADE_CARET}</summary>${menu(false)}</details>`
    : menu(true);
  // When the row is short of room, whole chips move into its one trailing +N ▾: the ticket and
  // pages first, shared pages next, a PR chip last (fitStrip in the page script).
  const fold = ` data-fold="${g.app === 'page' ? 1 : g.app === 'shared' ? 2 : 3}"`;
  return `<span class="chip mi mg ${g.app}"${fold}>${body}${lead.merge ? ring(lead.merge) : ''}${more}</span>`;
}
