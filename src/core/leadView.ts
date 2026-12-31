// The Project panel's ✳ Lead tab, in three parts (owner, 2026-12-29: help many agents at
// once without clutter). Your move: every open ask in the project, ranked by its ticket's
// Linear priority, then the CLI's urgency, then the wait; the Lead's background draft on each
// is the selected answer, and one Send N drafts answers them all, while the asks it left
// undrafted (the owner's own calls) sit above with their choices. Moved without you: what
// changed since the owner last looked. Then the talk box: the Lead's latest reply over the
// input, older turns folded. A held action (stop, answer, send, start, dispatch, a PR) is a
// row with its own ✓. Every string from the Lead or an agent goes in escaped.

import { SEND_LABEL, type LeadTrigger, ageText, leadMarks, linkify, stripLeadMarks, uniqueRefs, type LeadAutoAction, type LeadConfirmRow, type LeadHistoryTurn, type LeadMode, type LeadRef, type LeadSegment, type LeadTurn } from './lead';
import { ballOf, sessionStateOf, urgencyOf, urgencyRank, type SessionStateKey } from '../shared/sessionState';
import { escapeHtml } from '../shared/sessionCards';
import { agentLine, askChoices, plain, priorityBars, streamTitle, type SessionLike } from './projectPanel';
import { cardUpdateOf } from './sessionUpdates';

/** One turn as the tab draws it; text is pre-split into text and links. */
export interface TabTurn {
  key: string;
  ask: string;
  /** Nobody typed it: the Lead drafted replies (`asks`), or the host ran (`auto`), confirmed or skipped a held action. */
  trigger?: LeadTrigger;
  voiceSecs?: number;
  at?: number;
  segments: LeadSegment[];
  confirms: LeadConfirmRow[];
  refs: LeadRef[];
  error?: string;
  live: boolean;
  phase?: string;
}

const fromHistory = (h: LeadHistoryTurn, i: number): TabTurn => ({
  key: h.turn || `h${i}`, ask: h.ask, ...(h.trigger ? { trigger: h.trigger } : {}), ...(h.voiceSecs !== undefined ? { voiceSecs: h.voiceSecs } : {}), ...(h.at !== undefined ? { at: h.at } : {}),
  segments: linkify(h.text, h.refs), confirms: [], refs: uniqueRefs(h.refs), live: false,
});

const fromLive = (t: LeadTurn, i: number): TabTurn => ({
  key: t.turn || `l${i}-${t.startedAt}`, ask: t.ask, ...(t.voiceSecs !== undefined ? { voiceSecs: t.voiceSecs } : {}), at: t.endedAt ?? t.startedAt,
  segments: linkify(t.text, t.refs),
  confirms: t.confirms.map((c) => ({ ...c })),
  refs: uniqueRefs(t.refs), ...(t.error ? { error: t.error } : {}), live: !t.finished, ...(t.phase ? { phase: t.phase } : {}),
});

/** History first, then this window's turns of `project` that history does not already hold. A turn a
 *  Confirm started (no words of yours) folds into the row it confirmed, which turns done or
 *  failed; it draws only when it failed or holds another action that needs its own ✓. */
export function mergeTurns(history: LeadHistoryTurn[], live: LeadTurn[], project?: string): TabTurn[] {
  // History has no held actions; a turn this window saw keeps the ones it held.
  const held = new Map(live.flatMap((t, i) => (t.turn && t.confirms.length ? [[t.turn, fromLive(t, i).confirms] as const] : [])));
  const out = history.map((h, i) => {
    const t = fromHistory(h, i);
    const confirms = h.turn ? held.get(h.turn) : undefined;
    return confirms ? { ...t, confirms } : t;
  });
  const seen = new Set(history.map((h) => h.turn).filter(Boolean));
  live.forEach((t, i) => {
    if (!t.ask && !t.error && !t.confirms.length) return;
    // Another project's turn would offer its words to this project's Lead (Ask again).
    if (project !== undefined && t.project !== undefined && t.project !== project) return;
    if (!t.turn || !seen.has(t.turn)) out.push(fromLive(t, i));
  });
  return out;
}

export interface LeadTabModel {
  project: string;
  turns: TabTurn[];
  busy: boolean;
  mic: 'idle' | 'listening' | 'transcribing';
  /** The Lead's model and whether its process is warm, from `agents lead status --json`. */
  model?: string;
  state?: string;
  host?: string;
  loading: boolean;
  error?: string;
  now: number;
  /** What the panel knows of each live session, by id: its state, when it last moved and
   *  the question it has open. A session row and a reply card read their dot, age and
   *  question from here; a session the panel does not hold draws without them. */
  sessions?: Record<string, LeadSessionFacts>;
  /** Your move and Moved without you, from the project's stream rows (`leadMove`). */
  move?: LeadMove;
  /** Ask first or Auto, from `agents lead status`; absent from a CLI without it, which hides the switch and Start reviewer. */
  mode?: LeadMode;
  /** What the Lead does or did on its own in Auto, newest first. */
  auto?: LeadAutoAction[];
}

export interface LeadSessionFacts { state: SessionStateKey; lastActivityMs?: number; question?: string }

// ── Your move and Moved without you ──

/** One open ask as a Your move row. `n` is its number on screen, so the owner can name it. */
interface MoveAsk {
  n: number;
  /** The attention key `agents feed answer` takes; absent on a stall or failure the feed cannot answer. */
  key?: string;
  sessionId: string;
  host: string;
  title: string;
  question: string;
  ticket?: string;
  priority: number;
  waitedMs: number;
  /** The Lead's background draft (agents-cli `draft`): a choice id or words, and what to show. */
  draft?: { label: string; text?: string; choiceId?: string };
  choices: { id?: string; label: string }[];
  /** The agent asked for a review (attention `review`): Start reviewer is its answer. */
  review?: true;
  /** The owner undid Auto's action on it (an answer or a reviewer): it is theirs, and never told as new. */
  undone?: true;
  /** A Lead draft the owner must send by hand, never in Send N drafts: agents-cli held it for the
   *  owner (`draft.hold`), or Auto's answer was undone or failed. `atMs`: when it became the owner's. */
  held?: { why: 'owner' | 'undone' | 'failed' | 'handed'; label: string; text?: string; choiceId?: string; error?: string; atMs?: number };
}

/** Alerts agents-cli raised itself (`source: system`) with the same words, as one line. */
interface MoveAlert { text: string; sessions: { sessionId: string; host: string; title: string }[] }

interface MovedRow { sessionId: string; host: string; title: string; state: SessionStateKey; line: string; atMs: number }

export interface LeadMove {
  /** Asks the Lead left undrafted: the owner's own call, each answered by one of its choices. */
  yours: MoveAsk[];
  /** Asks with a draft, sent together by Send N drafts. */
  drafted: MoveAsk[];
  alerts: MoveAlert[];
  moved: MovedRow[];
  /** Settings > Undo: answers wait 5 s with an Undo before they go. */
  undo: boolean;
}

const MOVED_SHOWN = 12;
/** With no visit recorded for a project, Moved without you looks back this far. */
const LEAD_FIRST_LOOK_MS = 12 * 3600_000;

/** When the owner last left each project's Lead tab (globalState `agents.lead.seenAt`, by project). */
export type LeadSeen = Record<string, number>;

const seenOf = (v: unknown): LeadSeen => (v && typeof v === 'object' && !Array.isArray(v) ? v as LeadSeen : {});

/** Where Moved without you starts for a project: its last visit, else twelve hours ago. */
export function leadSeenSince(seen: unknown, project: string, now: number): number {
  const at = seenOf(seen)[project];
  return typeof at === 'number' && Number.isFinite(at) ? at : now - LEAD_FIRST_LOOK_MS;
}

/** The record after leaving a project's Lead tab at `now`; other projects keep theirs. */
export function leadSeenLeft(seen: unknown, project: string, now: number): LeadSeen {
  return { ...seenOf(seen), [project]: now };
}
const priorityRank = (p: number) => (p >= 1 && p <= 4 ? p : 5);
// Spend and stall alerts differ only in their numbers; the same words are one line.
const alertWords = (t: string) => t.replace(/[\d.,$%]+/g, '#').trim();

/** The project's rows as the Lead tab draws them: each session's open ask once, ranked by
 *  its ticket's Linear priority, then agents-cli's urgency, then the longest wait; alerts
 *  folded by their words; and what moved since `since` that does not need you. */
export function leadMove(rows: SessionLike[], o: { now: number; since: number; priorityOf: (ticket: string) => number | undefined; undo?: boolean; auto?: readonly LeadAutoAction[] }): LeadMove {
  const seen = new Set<string>();
  // The newest Auto action per ask (agents-cli lists them newest first).
  const lastAuto = new Map<string, LeadAutoAction>();
  for (const x of o.auto ?? []) if (x.key && !lastAuto.has(x.key)) lastAuto.set(x.key, x);
  const asks: (Omit<MoveAsk, 'n'> & { urgency: number })[] = [];
  const alerts = new Map<string, MoveAlert>();
  const moved: MovedRow[] = [];
  for (const r of rows) {
    if (seen.has(r.sessionId)) continue;
    seen.add(r.sessionId);
    const state = sessionStateOf(r);
    const title = streamTitle(r);
    const a = r.attention?.state === 'open' ? r.attention : undefined;
    // An ask the Lead is answering or reviewing itself (Auto) is under Lead is handling, not here.
    const done = a?.key ? lastAuto.get(a.key) : undefined;
    if (done && (done.state === 'pending' || done.state === 'done')) continue;
    // A finished agent asking for a review waits on the owner here, though Sessions files it under Ready for review.
    const review = state === 'review' && a?.kind === 'review';
    if (ballOf(state) === 'move' || review) {
      const question = plain((a?.question ?? r.question)?.text ?? '') || (review ? 'Asks for a review' : state === 'stuck' ? 'Blocked' : 'Asks');
      // An alert the owner cannot answer here folds by its words; one with a key or choices stays a row.
      if (a?.source === 'system' && !a.key && !askChoices(r).length) {
        const k = alertWords(question);
        const g = alerts.get(k) ?? { text: question, sessions: [] };
        g.sessions.push({ sessionId: r.sessionId, host: r.host, title });
        alerts.set(k, g);
        continue;
      }
      const opened = a?.openedAt ? Date.parse(a.openedAt) : NaN;
      const d = a?.draft;
      const words = !review && a?.key && d?.label && (d.text || d.choiceId) ? { label: d.label, ...(d.text ? { text: d.text } : {}), ...(d.choiceId ? { choiceId: d.choiceId } : {}) } : undefined;
      // An Auto answer the owner undid, one that failed, or a draft agents-cli held for the owner is sent by hand only.
      // Any cancel or failure keeps it out of the batch: agents-cli handing it back says why (Auto turned off, the host stopped).
      const why: NonNullable<MoveAsk['held']>['why'] | undefined = done?.handedBack ? 'handed' : done?.state === 'failed' ? 'failed' : done?.state === 'cancelled' ? 'undone' : d?.hold;
      const held = words && why ? {
        why, ...words, ...((why === 'failed' || why === 'handed') && done?.error ? { error: done.error } : {}),
        ...(why !== 'owner' && done ? { atMs: done.at } : d?.at && Number.isFinite(Date.parse(d.at)) ? { atMs: Date.parse(d.at) } : {}),
      } : undefined;
      asks.push({
        ...(a?.key ? { key: a.key } : {}), sessionId: r.sessionId, host: r.host, title, question,
        ...(r.ticket ? { ticket: r.ticket } : {}), priority: r.ticket ? o.priorityOf(r.ticket) ?? 0 : 0,
        waitedMs: Number.isFinite(opened) ? Math.max(0, o.now - opened) : Math.max(0, o.now - r.lastActivityMs),
        ...(words && !held ? { draft: words } : {}), ...(held ? { held } : {}),
        ...(done?.state === 'cancelled' && !done.handedBack ? { undone: true as const } : {}),
        choices: a?.key && !review ? askChoices(r).map((c) => ({ ...(c.id ? { id: c.id } : {}), label: c.label })) : [],
        ...(review ? { review: true as const } : {}),
        urgency: urgencyRank(urgencyOf(a)),
      });
      continue;
    }
    if (r.lastActivityMs <= o.since) continue;
    const update = cardUpdateOf(r);
    moved.push({ sessionId: r.sessionId, host: r.host, title, state, line: update && update.atMs > o.since ? update.title : agentLine(r), atMs: r.lastActivityMs });
  }
  asks.sort((x, y) => priorityRank(x.priority) - priorityRank(y.priority) || x.urgency - y.urgency || y.waitedMs - x.waitedMs);
  const yours = asks.filter((x) => !x.draft);
  const drafted = asks.filter((x) => x.draft);
  let n = 0;
  const number = (x: (typeof asks)[number]): MoveAsk => { const { urgency: _u, ...rest } = x; return { n: ++n, ...rest }; };
  return { yours: yours.map(number), drafted: drafted.map(number), alerts: [...alerts.values()], moved: moved.sort((x, y) => y.atMs - x.atMs), undo: !!o.undo };
}

/** A short FNV-1a hash of an ask's key and its draft, as the draft line's id. */
function draftId(key: string, draft: NonNullable<MoveAsk['draft']>): string {
  let h = 0x811c9dc5;
  // Every UTF-16 unit, so two emoji that share a high surrogate still differ.
  const s = `${key}\u0000${draft.label}\u0000${draft.text ?? ''}\u0000${draft.choiceId ?? ''}`;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return `lmd-${h.toString(36)}`;
}

const sessionLink = (s: { sessionId: string; host: string; title: string }, cls = 't') =>
  `<button class="${cls}" data-open-session="${escapeHtml(s.sessionId)}" data-host="${escapeHtml(s.host)}" title="Go to this agent">${escapeHtml(s.title)}</button>`;

/** One ask: its number, the ticket's priority bars, the agent, the wait; the question in two
 *  lines (a click opens it all); then the Lead's draft as the selected answer (✎ edits it, ×
 *  takes it out of Send N drafts), or, undrafted, the ask's own choices, each one click. */
function askRow(a: MoveAsk, canReview: boolean): string {
  const head = `<div class="h"><span class="n">${a.n}</span>${priorityBars(a.priority)}${sessionLink(a)}` +
    `${a.ticket ? `<span class="tk">${escapeHtml(a.ticket)}</span>` : ''}<span class="m" title="Waiting on you">${escapeHtml(ageText(a.waitedMs))}</span></div>`;
  const q = `<div class="q" data-lm-expand title="${escapeHtml(stripLeadMarks(a.question))}">${marksHtml(a.question)}</div>`;
  const key = a.key ? escapeHtml(a.key) : '';
  let body = '';
  if (a.draft && a.key) {
    const sends = a.draft.choiceId ? `data-choice="${escapeHtml(a.draft.choiceId)}"` : `data-text="${escapeHtml(a.draft.text!)}"`;
    // Kept across redraws (an open ✎ box keeps its caret) under an id that changes with the draft,
    // so a draft the Lead rewrites is drawn fresh, and a queued answer can tell it changed.
    body = `<div class="dr" data-keep id="${draftId(a.key, a.draft)}" ${sends} data-label="${escapeHtml(a.draft.label)}" data-edit-from="${escapeHtml(a.draft.text ?? a.draft.label)}"><span class="rs" aria-hidden="true">★</span><span class="dt">${escapeHtml(a.draft.label)}</span>` +
      `<button class="ic" data-lm-edit title="Change the answer" aria-label="Change answer ${a.n}">✎</button><button class="ic" data-lm-skip title="Leave it out of Send" aria-label="Leave out answer ${a.n}">×</button></div>`;
  } else if (a.review) {
    // `agents lead review --key`; a CLI without it (no mode in its status) leaves the row to open its session.
    body = a.key && canReview ? '<div class="acts"><button class="lm-rev" data-lead-review title="Start a reviewer agent on what it asks to have reviewed">Start reviewer</button></div>' : '';
  } else if (a.key) {
    // A held draft is one more answer to click, never part of Send N drafts; then every choice, then a box for any other answer.
    const h = a.held;
    const why = h ? `<div class="why">${h.why === 'owner' ? 'Held for you: the Lead does not send this kind on its own' : h.why === 'undone' ? 'You undid the Lead’s answer' : h.why === 'handed' ? `Handed back to you${h.error ? `: ${escapeHtml(h.error)}` : ''}` : `The Lead’s answer failed${h.error ? `: ${escapeHtml(h.error)}` : ''}`}</div>` : '';
    const lead = h ? `<button class="lm-opt lead" ${h.choiceId ? `data-choice="${escapeHtml(h.choiceId)}"` : `data-text="${escapeHtml(h.text!)}"`} title="Send the Lead’s answer">★ ${escapeHtml(h.label)}</button>` : '';
    const choices = a.choices.map((c) => `<button class="lm-opt" ${c.id ? `data-choice="${escapeHtml(c.id)}"` : `data-text="${escapeHtml(c.label)}"`}>${escapeHtml(c.label)}</button>`).join('');
    const acts = lead || choices ? `${why}<div class="acts">${lead}${choices}</div>` : why;
    body = `${acts}<div class="rp" data-keep><input data-lm-reply aria-label="Your answer to ${a.n}" placeholder="${a.choices.length || a.held ? 'Other answer' : 'Your answer'} (Enter sends)"></div>`;
  }
  return `<div class="lm-row${a.draft ? ' drafted' : ''}${a.review ? ' review' : ''}${a.held ? ' held' : ''}" data-key="${key || `s:${escapeHtml(a.sessionId)}`}"${key ? ` data-ask="${key}"` : ''} data-n="${a.n}">${head}${q}${body}<div class="st" aria-live="polite"></div></div>`;
}

function alertLine(g: MoveAlert): string {
  const shown = g.sessions.slice(0, 3).map((s) => sessionLink(s, 'lt-link')).join(', ');
  const more = g.sessions.length > 3 ? ` and ${g.sessions.length - 3} more` : '';
  return `<div class="lm-alert"><b>${escapeHtml(g.text)}</b> · ${shown}${more}</div>`;
}

function movedHtml(m: LeadMove, now: number): string {
  if (!m.moved.length) return '';
  const rows = m.moved.slice(0, MOVED_SHOWN).map((r) =>
    `<button class="lt-row s-${r.state}" data-open-session="${escapeHtml(r.sessionId)}" data-host="${escapeHtml(r.host)}"><span class="d"></span><span class="t">${escapeHtml(r.title)}</span><span class="m">${escapeHtml(ageText(now - r.atMs))}</span>${r.line ? `<span class="l">${escapeHtml(r.line)}</span>` : ''}</button>`).join('');
  const more = m.moved.length > MOVED_SHOWN ? `<div class="lm-more">and ${m.moved.length - MOVED_SHOWN} more on Sessions</div>` : '';
  // The count rides on an attribute: the page keeps a fold open by its summary's words.
  return `<details class="lm-moved"><summary data-n="${m.moved.length}">Moved without you</summary>${rows}${more}</details>`;
}

/** Your move: the batch button, the owner's own calls first, then the drafted asks, then alerts. */
function moveHtml(m: LeadMove, now: number, canReview: boolean): string {
  const count = m.yours.length + m.drafted.length;
  const send = m.drafted.length
    ? `<button class="go" data-lm-send-all>Send ${m.drafted.length} draft${m.drafted.length === 1 ? '' : 's'}</button>` : '';
  const head = `<div class="lm-h"><span class="lm-cap">Your move</span>${count ? `<span class="c">${count}</span>` : ''}${send ? `<span class="lm-ed" aria-live="polite"></span>${send}` : ''}</div>`;
  const yours = m.yours.length ? `<div class="lm-g yours">${m.yours.map((a) => askRow(a, canReview)).join('')}</div>` : '';
  const drafted = m.drafted.length ? `<div class="lm-g drafts">${m.drafted.map((a) => askRow(a, canReview)).join('')}</div>` : '';
  const empty = !count && !m.alerts.length ? '<div class="lm-none">Nothing needs you.</div>' : '';
  return `<div class="lm" role="region" aria-label="Your move" data-undo="${m.undo ? 5 : 0}">${head}${yours}${drafted}${m.alerts.map(alertLine).join('')}${empty}</div>${movedHtml(m, now)}`;
}


// ── Auto: what the Lead is handling and has handled on its own ──

const AUTO_MARK: Record<LeadAutoAction['action'], string> = { answer: '↩', send: '✉', review: '⑂' };
const HANDLED_SHOWN = 10;

/** "Sends in 4 s", then "Sending…": a pending action's countdown. Self-contained, so the panel's
 *  script carries this same function and ticks it each second without a redraw. */
export function autoLeft(action: string, ms: number): string {
  const s = Math.ceil(ms / 1000);
  if (action === 'review') return s > 0 ? 'Starts in ' + s + ' s' : 'Starting…';
  return s > 0 ? 'Sends in ' + s + ' s' : 'Sending…';
}

/** The session an Auto action acts on, as a ref the tab may open (the host adds these to what it opens). */
export function autoRef(a: Pick<LeadAutoAction, 'sessionId' | 'label'>): LeadRef | undefined {
  const title = a.sessionId ? /“(.+)”/.exec(a.label)?.[1] : undefined;
  return a.sessionId ? { kind: 'session', id: a.sessionId, ...(title ? { title } : {}) } : undefined;
}

function autoSession(a: LeadAutoAction, m: LeadTabModel): string {
  const ref = autoRef(a);
  const facts = a.sessionId ? m.sessions?.[a.sessionId] : undefined;
  const dot = `<span class="d s-${facts?.state ?? 'unknown'}"></span>`;
  return ref
    ? `${dot}<button class="t lt-link" data-lead-ref="${escapeHtml(JSON.stringify(ref))}">${escapeHtml(stripLeadMarks(a.label))}</button>`
    : `${dot}<b class="t">${escapeHtml(stripLeadMarks(a.label))}</b>`;
}

/** One action waiting out its Undo: what it will do, the countdown and the bar (both ticked by the page), and Undo. */
function pendingRow(a: LeadAutoAction, m: LeadTabModel): string {
  const left = Math.max(0, a.runAtMs - m.now);
  const span = Math.max(1, a.runAtMs - Math.min(a.at, a.runAtMs));
  const tok = escapeHtml(a.token);
  return `<div class="la-row" data-auto="${tok}"><div class="h"><span class="k" aria-hidden="true">${AUTO_MARK[a.action]}</span>${autoSession(a, m)}` +
    `<span class="m la-left" data-run-at="${a.runAtMs}" data-action="${a.action}" aria-live="off">${escapeHtml(autoLeft(a.action, left))}</span></div>` +
    // Exactly the words that will go, marks included: the preview never hides what is sent.
    (a.detail ? `<div class="dr"><span class="rs" aria-hidden="true">★</span><span class="dt">${escapeHtml(a.detail)}</span></div>` : '') +
    `<div class="acts"><button class="alt" data-lead-undo="${tok}" title="Stop the Lead doing this; the ask stays in Your move">Undo</button></div>` +
    `<div class="la-bar" aria-hidden="true"><i data-run-at="${a.runAtMs}" data-span="${span}" style="width:${Math.round((left / span) * 1000) / 10}%"></i></div></div>`;
}

function handledRow(a: LeadAutoAction, m: LeadTabModel): string {
  const k = a.state === 'done' ? '✓' : a.state === 'failed' ? '✕' : '↶';
  // Handed back is agents-cli's doing (Auto turned off, the host stopped), never the owner's Undo.
  const what = a.handedBack ? `Handed back to you${a.error ? `: ${escapeHtml(a.error)}` : ''}`
    : a.state === 'failed' ? `Failed${a.error ? `: ${escapeHtml(a.error)}` : ''}`
      : a.state === 'cancelled' ? 'You undid it' : a.detail ? escapeHtml(a.detail) : '';
  return `<div class="la-done s-${a.state}"><span class="h"><span class="k">${k}</span>${autoSession(a, m)}<span class="m">${escapeHtml(clock(a.at))}</span></span>${what ? `<span class="w">${what}</span>` : ''}</div>`;
}

/** Lead is handling (above Your move) and Lead handled (below it), each drawn only when it holds something. */
function autoHtml(m: LeadTabModel): { handling: string; handled: string } {
  const auto = m.auto ?? [];
  const pending = auto.filter((a) => a.state === 'pending').sort((x, y) => x.runAtMs - y.runAtMs);
  const settled = auto.filter((a) => a.state !== 'pending').sort((x, y) => y.at - x.at);
  const cap = (name: string, n: number) => `<div class="lm-h"><span class="lm-cap">${name}</span><span class="c">${n}</span></div>`;
  return {
    handling: pending.length ? `<div class="la" role="region" aria-label="Lead is handling">${cap('Lead is handling', pending.length)}${pending.map((a) => pendingRow(a, m)).join('')}</div>` : '',
    handled: settled.length ? `<div class="la handled" role="region" aria-label="Lead handled">${cap('Lead handled', settled.length)}${settled.slice(0, HANDLED_SHOWN).map((a) => handledRow(a, m)).join('')}</div>` : '',
  };
}

// ── Auto: the owner's own asks, told once ──

/** Asks only the owner can answer, in Auto, each with when it became theirs: a draft agents-cli held
 *  for the owner, an Auto answer that failed, or an ask a Lead turn of its own (`trigger: asks`) read
 *  after it opened and left undrafted. An ask the Lead has yet to read, or one the owner undid, waits. */
export function ownerAsks(move: LeadMove, turns: readonly TabTurn[], now: number): { ask: MoveAsk; atMs: number }[] {
  const looks = turns.filter((t) => t.trigger === 'asks' && t.at !== undefined && !t.live).map((t) => t.at!).sort((x, y) => x - y);
  return move.yours.flatMap((ask) => {
    // Undone by its Auto record, or by the draft's own hold once that record has left the newest 20.
    if (!ask.key || ask.undone || ask.held?.why === 'undone') return [];
    const opened = now - ask.waitedMs;
    if (ask.held) return [{ ask, atMs: Math.max(opened, ask.held.atMs ?? 0) }];
    const looked = looks.find((t) => t >= opened);
    return looked === undefined ? [] : [{ ask, atMs: looked }];
  });
}

/** One notification per owner ask that became the owner's after this window first read Auto on, so
 *  asks already waiting (a remote device's included, however late its rows arrive) stay quiet. An
 *  unknown mode (a failed read) changes nothing. `claim` is the cross-window check: it answers true
 *  for exactly one window per key. */
export class OwnerAskNotices {
  private autoSince: number | undefined;
  private readonly seen = new Set<string>();
  next(mode: LeadMode | undefined, asks: readonly { ask: MoveAsk; atMs: number }[], now: number, claim: (key: string) => boolean): MoveAsk[] {
    if (mode === undefined) return [];
    if (mode === 'ask') { this.autoSince = undefined; return []; }
    this.autoSince ??= now;
    const tell: MoveAsk[] = [];
    for (const { ask, atMs } of asks) {
      if (!ask.key || this.seen.has(ask.key) || atMs < this.autoSince) continue;
      this.seen.add(ask.key);
      if (claim(ask.key)) tell.push(ask);
    }
    return tell;
  }
}

/** "<title> needs you: <question>", plain and short, for the notification. */
export function ownerAskText(a: Pick<MoveAsk, 'title' | 'question'>): string {
  const q = stripLeadMarks(a.question).replace(/\s+/g, ' ').trim();
  return `${stripLeadMarks(a.title)} needs you: ${q.length > 80 ? q.slice(0, 79).trimEnd() + '…' : q}`;
}

const ACTION_MARK: Record<string, string> = { stop: '■', answer: '↩', send: '✉', start: '＋', dispatch: '＋', pr: '⑂' };

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

type RefSegment = Extract<LeadSegment, { kind: 'ref' }>;

const refLink = (s: RefSegment) => `<button class="lt-link" data-lead-ref="${escapeHtml(JSON.stringify(s.ref))}">${escapeHtml(s.text)}</button>`;

/** Escaped text with the Lead's highlights drawn: `==x==` yellow, `!!x!!` red (`leadMarks`). A position
 *  `drawAt` answers for (a link standing in one character) is drawn as it says, so a mark can hold a link. */
function marksHtml(text: string, drawAt?: (i: number) => string | undefined): string {
  const tags = new Map<number, string>();
  for (const k of leadMarks(text)) { tags.set(k.open, `<mark class="hl ${k.kind}">`); tags.set(k.close, '</mark>'); }
  let out = '';
  let run = '';
  for (let i = 0; i < text.length; i++) {
    const tag = tags.get(i);
    const drawn = tag ? undefined : drawAt?.(i);
    if (tag === undefined && drawn === undefined) { run += text[i]; continue; }
    out += escapeHtml(run) + (tag ?? drawn);
    run = '';
    if (tag) i++;
  }
  return out + escapeHtml(run);
}

// One private-use character per link while marks are paired, so a mark may open or close on a link.
const LINK_SLOT = '\uE000';

/** One line of the Lead's reply: its text with highlights, and each ref as a link. */
function lineHtml(line: LeadSegment[]): string {
  let flat = '';
  const links = new Map<number, RefSegment>();
  for (const s of line) {
    if (s.kind === 'ref') { links.set(flat.length, s); flat += LINK_SLOT; } else flat += s.text;
  }
  return marksHtml(flat, (i) => { const r = links.get(i); return r ? refLink(r) : undefined; });
}

type Line = LeadSegment[];

function splitLines(segments: LeadSegment[]): Line[] {
  const lines: Line[] = [[]];
  for (const s of segments) {
    if (s.kind === 'ref') { lines[lines.length - 1].push(s); continue; }
    s.text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ kind: 'text', text: part });
    });
  }
  return lines;
}

const ROW_MARK = /^\s*[-•]\s+["“]?$/;
// What may sit between the refs that open a list item: "A and B", "A, B", "A & B".
const ROW_JOIN = /^["”]?\s*(?:,|and|&|\+|\/)?\s*(?:and\s*)?["“]?$/i;
const ROW_SPLIT = /^["”]?\s*[:–—-]\s*/;

/** `- <title>: <what it is doing>`, the line the Lead writes per session when it reports on
 *  several (agents-cli LEAD_RULES), as a row: the panel's dot and age for that session, the
 *  title, then the rest of the line, which opens the session. A list item that opens with
 *  several refs ("A and B: …") is a row too, each ref its own link. */
function sessionRow(line: Line, m: LeadTabModel): string | null {
  const [mark, ...rest] = line;
  if (!mark || mark.kind !== 'text' || !ROW_MARK.test(mark.text) || rest[0]?.kind !== 'ref') return null;
  const head: Line = [];
  let tail: Line = [];
  for (let i = 0; i < rest.length; i++) {
    const x = rest[i];
    if (x.kind === 'ref') { head.push(x); continue; }
    const split = ROW_SPLIT.exec(x.text);
    if (split) { tail = [{ kind: 'text', text: x.text.slice(split[0].length) }, ...rest.slice(i + 1)]; break; }
    if (i === rest.length - 1 && /^["”]?\s*$/.test(x.text)) break;
    if (rest[i + 1]?.kind === 'ref' && ROW_JOIN.test(x.text)) { head.push(x); continue; }
    return null;
  }
  const refs = head.filter((x): x is RefSegment => x.kind === 'ref');
  const first = refs.find((r) => r.ref.kind === 'session');
  const facts = first?.ref.kind === 'session' ? m.sessions?.[first.ref.id] : undefined;
  const age = facts?.lastActivityMs ? `<span class="m">${escapeHtml(ageText(m.now - facts.lastActivityMs))}</span>` : '';
  const last = tail[tail.length - 1];
  if (last?.kind === 'text') tail[tail.length - 1] = { kind: 'text', text: last.text.trimEnd() };
  tail = tail.filter((x) => x.kind === 'ref' || x.text);
  const state = `s-${facts?.state ?? 'unknown'}`;
  if (refs.length === 1 && first) {
    // The whole row is the session's button, so the rest of the line is text (a button holds no button).
    const said = tail.map((x) => x.text).join('');
    return `<button class="lt-row ${state}" data-lead-ref="${escapeHtml(JSON.stringify(first.ref))}">` +
      `<span class="d"></span><span class="t">${marksHtml(first.text)}</span>${age}${said ? `<span class="l">${marksHtml(said)}</span>` : ''}</button>`;
  }
  return `<div class="lt-row many ${state}"><span class="d"></span><span class="t">${lineHtml(head)}</span>${age}${tail.length ? `<span class="l">${lineHtml(tail)}</span>` : ''}</div>`;
}

/** The reply as the tab draws it: sentences as text with inline links, and each session line as a row. */
function sayHtml(segments: LeadSegment[], m: LeadTabModel): string {
  const out: string[] = [];
  let para: Line[] = [];
  const flush = () => {
    while (para.length && !para[para.length - 1].length) para.pop();
    if (para.length) out.push(`<p class="lt-say">${para.map(lineHtml).join('\n')}</p>`);
    para = [];
  };
  for (const line of splitLines(segments)) {
    const row = sessionRow(line, m);
    if (row) { flush(); out.push(row); } else if (line.length || para.length) para.push(line);
  }
  flush();
  return out.join('');
}

function refRow(r: LeadRef): string {
  const text = r.kind === 'ticket' ? r.id : r.kind === 'pr' ? `${r.repo}#${r.number}` : (r.title || r.id.slice(0, 8));
  return `<button class="lt-ref k-${r.kind}" data-lead-ref="${escapeHtml(JSON.stringify(r))}"><span class="d"></span><span class="t">${escapeHtml(text)}</span></button>`;
}

const REPLIES = new Set(['answer', 'send']);

/** A reply the Lead held for an agent (an answer to its ask, or a message to its tab) as a
 *  card: the session it goes to, what that session asked, and the whole reply, with Send. */
export function cardRef(c: TabTurn['confirms'][number]): LeadRef | undefined {
  if (!c.sessionId || !REPLIES.has(c.action) || !c.detail) return undefined;
  return { kind: 'session', id: c.sessionId, title: /“(.+)”/.exec(c.label)?.[1] ?? c.label };
}

type Confirm = TabTurn['confirms'][number] & { autoAt?: number };

/** A held action Auto runs on its own (`runAtMs`) as Auto's record says it stands: counting down
 *  (`autoAt`, with Undo), sent, failed or undone. One Auto turned off mid-countdown is held again. */
function asAuto(c: TabTurn['confirms'][number], m: LeadTabModel): Confirm {
  const a = m.auto?.find((x) => x.token === c.token);
  if (!a) {
    if (c.runAtMs === undefined || c.state !== 'open') return c;
    return c.runAtMs > m.now ? { ...c, autoAt: c.runAtMs } : { ...c, state: 'running' };
  }
  if (a.state === 'pending') return { ...c, state: 'open', autoAt: a.runAtMs };
  // Handed back to the owner (Auto turned off, the host stopped): the token is held, so Confirm sends it.
  if (a.handedBack) return { ...c, state: 'open', ...(a.error ? { message: a.error } : {}) };
  if (a.state === 'done') return { ...c, state: 'done' };
  if (a.state === 'failed') return { ...c, state: 'failed', ...(a.error ? { message: a.error } : {}) };
  return { ...c, state: 'skipped', message: 'You undid it, nothing sent' };
}

const autoCount = (c: Confirm, now: number) => `<span class="m la-left" data-run-at="${c.autoAt}" data-action="${c.action === 'review' ? 'review' : 'answer'}" aria-live="off">${escapeHtml(autoLeft(c.action === 'review' ? 'review' : 'answer', (c.autoAt ?? now) - now))}</span>` +
  `<button class="alt" data-lead-undo="${escapeHtml(c.token)}" title="Stop the Lead doing this">Undo</button>`;

function replyCard(c: Confirm, m: LeadTabModel, busy: boolean): string {
  const ref = cardRef(c);
  const title = ref?.kind === 'session' ? ref.title ?? c.label : c.label;
  const facts = c.sessionId ? m.sessions?.[c.sessionId] : undefined;
  const head = ref
    ? `<button class="lt-link" data-lead-ref="${escapeHtml(JSON.stringify(ref))}">${escapeHtml(title)}</button>`
    : `<b>${escapeHtml(title)}</b>`;
  const age = facts?.lastActivityMs ? `<span class="m">${escapeHtml(ageText(m.now - facts.lastActivityMs))}</span>` : '';
  const asked = facts?.question && c.action === 'answer' ? `<div class="ask"><span class="cap">It asked</span>${escapeHtml(facts.question)}</div>` : '';
  const cap = c.action === 'answer' ? 'Lead’s answer' : 'Lead’s message';
  const tok = escapeHtml(c.token);
  const reply = `<div class="reply">${escapeHtml(c.detail ?? '')}</div>`;
  const body = c.autoAt !== undefined ? `${reply}<div class="row">${autoCount(c, m.now)}</div>`
    : c.state === 'open'
    ? `<div class="ed" data-keep data-busy="${busy}"><div class="sw${c.refusedEdit !== undefined ? ' editing' : ''}"><div class="v">${reply}<div class="row">` +
      `<button class="go" data-lead-confirm="${tok}">Send</button>${c.editable ? `<button class="alt" data-lead-edit="${tok}">Edit</button>` : ''}<button class="alt" data-lead-skip="${tok}">Skip</button></div></div>` +
      (c.editable ? `<div class="e"><textarea class="lt-edit-input" rows="3" aria-label="Your reply">${escapeHtml(c.refusedEdit ?? (c.action === 'send' && c.detail?.startsWith(SEND_LABEL) ? c.detail.slice(SEND_LABEL.length) : c.detail ?? ''))}</textarea>` +
        (c.refusedEdit !== undefined && c.message ? `<div class="err">Not sent: ${escapeHtml(c.message)}</div>` : '') +
        `<div class="row"><button class="go" data-lead-send-edit="${tok}">Send</button><button class="alt" data-lead-edit-cancel="${tok}">Cancel</button><span class="hint">Enter sends · Esc cancels</span></div></div>` : '') +
      `</div></div>`
    : `${reply}<div class="row"><span class="st">${c.state === 'done' ? '✓ Sent' : c.state === 'skipped' ? escapeHtml(c.message ?? 'Skipped, nothing sent') : c.state === 'failed' ? `✕ Not sent${c.message ? `: ${escapeHtml(c.message)}` : ''}` : '… Sending'}</span></div>`;
  return `<div class="lt-card s-${escapeHtml(c.state)}" data-token="${tok}"><div class="h"><span class="d s-${facts?.state ?? 'unknown'}"></span>${head}${age}</div>${asked}` +
    `<div class="cap">${cap}</div>${body}</div>`;
}

function actionsHtml(t: TabTurn, m: LeadTabModel, busy: boolean): string {
  if (!t.confirms.length) return '';
  const all = t.confirms.map((c) => asAuto(c, m));
  const cards = all.filter((c) => REPLIES.has(c.action) && c.detail).map((c) => replyCard(c, m, busy)).join('');
  const others = all.filter((c) => !(REPLIES.has(c.action) && c.detail));
  // What Auto is about to run is Undo's, never part of Confirm all.
  return cards + otherActionsHtml(others, all.filter((c) => c.state === 'open' && c.autoAt === undefined), busy, m.now);
}

function otherActionsHtml(confirms: Confirm[], allOpen: Confirm[], busy: boolean, now: number): string {
  const t = { confirms };
  if (!t.confirms.length) return allOpen.length > 1 ? `<div class="lt-acts"><div class="row"><button class="go" data-lead-confirm-all="${escapeHtml(allOpen.map((c) => c.token).join(' '))}"${busy ? ' disabled' : ''}>Send all ${allOpen.length}</button></div></div>` : '';
  const open = allOpen;
  const one = t.confirms.length === 1 && allOpen.length <= 1;
  const rows = t.confirms.map((c) => {
    const done = c.state === 'done';
    const failed = c.state === 'failed';
    const mark = done ? '✓' : failed ? '✕' : c.state === 'running' ? '…' : (ACTION_MARK[c.action] ?? '•');
    const label = done ? `Done: ${c.label}` : failed ? `Failed: ${c.label}` : c.label;
    const sub = failed && c.message ? c.message : c.detail ?? '';
    const button = c.autoAt !== undefined ? `<div class="row">${autoCount(c, now)}</div>`
      : c.state === 'open' && !one ? `<button class="one" data-lead-confirm="${escapeHtml(c.token)}" title="Do this one"${busy ? ' disabled' : ''}>✓</button>` : '';
    return `<div class="lt-act s-${escapeHtml(c.state)}"><span class="k">${mark}</span><div class="w"><b>${escapeHtml(label)}</b>${sub ? `<span>${escapeHtml(sub)}</span>` : ''}</div>${button}</div>`;
  }).join('');
  const all = open.length > 1
    ? `<button class="go" data-lead-confirm-all="${escapeHtml(open.map((c) => c.token).join(' '))}"${busy ? ' disabled' : ''}>✓ Confirm all ${open.length}</button>`
    : one && t.confirms[0].state === 'open' && t.confirms[0].autoAt === undefined ? `<button class="go" data-lead-confirm="${escapeHtml(t.confirms[0].token)}"${busy ? ' disabled' : ''}>✓ Confirm</button>` : '';
  return `<div class="lt-acts">${rows}${all ? `<div class="row">${all}</div>` : ''}</div>`;
}

/** The caption of a turn nobody typed, and its hover. */
const TRIGGER_WHY: Record<LeadTrigger, [string, string]> = {
  asks: ['for new asks', 'Nobody asked: agents stopped to ask, so the Lead drafted replies for their cards'],
  auto: ['sent on its own', 'Auto ran this held action after its 5 s Undo window'],
  confirm: ['you confirmed', 'The Lead ran the action you confirmed'],
  skip: ['you skipped', 'You skipped this held action; nothing was sent'],
  undo: ['you undid it', 'You undid what Auto was about to do; nothing was sent'],
};

/** A turn the host ran for a held action (Auto, a Confirm, a Skip, an Undo): it folds like a confirmed one. */
const hostTurn = (t: TabTurn) => !!t.trigger && t.trigger !== 'asks';

function turnHtml(t: TabTurn, m: LeadTabModel, busy: boolean): string {
  const you = t.ask
    ? `<div class="lt lt-you"><div class="lt-cap">${t.voiceSecs !== undefined ? `<span title="Spoken, transcribed on this machine">🎙 ${Math.round(t.voiceSecs)} s</span>` : 'You'}${t.at ? `<span class="tm">${escapeHtml(clock(t.at))}</span>` : ''}</div><div class="q">${escapeHtml(t.ask)}</div></div>`
    : '';
  const working = t.live && !t.segments.length
    ? `<div class="lt-work"><span class="spin"></span>${t.phase === 'booting' ? 'Starting the Lead…' : 'Working…'}</div>` : '';
  const text = t.segments.length ? sayHtml(t.segments, m) : '';
  const linked = new Set(t.segments.flatMap((s) => s.kind === 'ref' ? [JSON.stringify(s.ref)] : []));
  const refs = t.live ? '' : t.refs.filter((r) => !linked.has(JSON.stringify(r))).map(refRow).join('');
  const again = t.ask && !t.live ? `<div class="row"><button class="alt" data-lead-again="${escapeHtml(t.ask)}"${busy ? ' disabled' : ''}>Ask again</button></div>` : '';
  const err = t.error ? `<div class="lt-err">${escapeHtml(t.error)}${again}</div>` : '';
  const why = t.trigger ? TRIGGER_WHY[t.trigger] : undefined;
  const cap = why
    ? `✳ Lead<span class="why" title="${escapeHtml(why[1])}">· ${why[0]}</span>${t.at ? `<span class="tm">${escapeHtml(clock(t.at))}</span>` : ''}`
    : '✳ Lead';
  return `${you}<div class="lt lt-lead${t.trigger ? ' own' : ''}" data-key="${escapeHtml(t.key)}"><div class="lt-cap">${cap}</div>${working}${text}${refs}${actionsHtml(t, m, busy)}${err}</div>`;
}

/** The Lead's own reply box: the reply box's look (REPLY_BOX_CSS) with its own ids, so the
 *  pinned card's box and this one never answer for each other. It is `data-keep` (a patch
 *  never redraws inside it, so what you type survives); the mic and busy state ride on its
 *  attributes and the panel script copies them inward (`syncLeadBox`). */
function askBox(m: LeadTabModel): string {
  const mic = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="1.5" width="5" height="8.5" rx="2.5"/><path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2"/></svg>';
  return `<div class="lead-ask" data-keep data-mic="${m.mic}" data-busy="${m.busy}"><div class="reply-box">` +
    '<textarea id="lead-input" rows="1" placeholder="Ask the Lead… (Enter asks)"></textarea>' +
    '<div class="dictation" hidden><span class="dict-dot"></span><span class="dict-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="dict-t"></span></div>' +
    `<button type="button" class="reply-mic" id="lead-mic" title="Talk to the Lead: click to start, again to send" aria-label="Talk to the Lead" aria-pressed="false">${mic}</button>` +
    '</div><div class="hint"><span><kbd>Enter</kbd> asks</span></div></div>';
}

/** The whole tab: the conversation and the box. It has no controls of its own on the tab
 *  row: it redraws when agents-cli writes the history (`watchLeadHistory`), and reading
 *  answers aloud is a setting (owner, 2026-10-27 4:51 AM). */
export function renderLeadTab(m: LeadTabModel): string {
  // Ask first or Auto, per project, shown only when agents-cli reports the mode.
  const mode = m.mode ? `<span class="lmode" role="group" aria-label="Lead mode">` +
    `<button data-lead-mode="ask" aria-pressed="${m.mode === 'ask'}" title="The Lead drafts; nothing goes until you send it">Ask first</button>` +
    `<button data-lead-mode="auto" aria-pressed="${m.mode === 'auto'}" title="The Lead sends routine answers and starts reviewers itself, each after 5 s with Undo; what only you can decide stays in Your move">Auto</button></span>` : '';
  const id = `<div class="lead-id"><span class="live${m.state === 'warm' || m.busy ? ' on' : ''}"></span><span class="who" title="One Claude session for this project, kept across every question">Lead · ${escapeHtml(m.project || 'no project')}</span><span class="st">${escapeHtml([m.model, m.busy ? 'working' : m.state].filter(Boolean).join(' · '))}</span>${m.host ? `<span class="sid">${escapeHtml(m.host)}</span>` : ''}${mode}</div>`;
  // The latest turn sits over the box; older ones fold away, except one still holding an action for your ✓.
  // The latest turn is the latest anyone talked in; a host turn folds unless it failed.
  let last = m.turns.length - 1;
  while (last >= 0 && hostTurn(m.turns[last]) && !m.turns[last].error) last--;
  // As Auto's record says it stands: a turn whose action Auto sent folds like a confirmed one.
  const holds = (t: TabTurn) => t.confirms.some((c) => { const x = asAuto(c, m); return x.state === 'open' || x.state === 'running'; });
  const folded = m.turns.filter((t, i) => i !== last && !holds(t));
  const shown = m.turns.filter((t, i) => i === last || holds(t));
  const earlier = folded.length ? `<details class="lt-earlier"><summary data-n="${folded.length}">Earlier</summary>${folded.map((t) => turnHtml(t, m, m.busy)).join('')}</details>` : '';
  const body = m.turns.length
    ? earlier + shown.map((t) => turnHtml(t, m, m.busy)).join('')
    : `<div class="empty">${m.loading ? 'Reading the Lead’s history…' : m.error ? '' : 'Ask about this project, or tell the Lead what to do: answer an agent, message a tab, start an agent, act on a PR. Anything that changes something waits for your ✓.'}</div>`;
  const err = m.error ? `<div class="lt-err">${escapeHtml(m.error)}</div>` : '';
  const move = m.move ? moveHtml(m.move, m.now, m.mode !== undefined) : '';
  const auto = autoHtml(m);
  return `<div class="lead">${id}${auto.handling}${move}${auto.handled}<div class="lt-talk">${err}${body}</div>${askBox(m)}</div>`;
}

export const LEAD_TAB_CSS = `
  .lead { display: flex; flex-direction: column; gap: 8px; padding: 2px 2px 10px; }
  .lead-id { display: flex; align-items: center; gap: 6px; white-space: nowrap; font: 500 10.5px var(--r-sans); color: var(--r-caption); }
  .lead-id .who { color: var(--r-text); font-weight: 600; margin-left: 0; }
  .lead-id .live { width: 6px; height: 6px; border-radius: 50%; background: var(--r-faint); flex: none; }
  .lead-id .live.on { background: var(--r-ok); }
  .lead-id .st { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .lead-id .sid { margin-left: auto; font-family: var(--r-mono); color: var(--r-faint); }
  .lt { display: flex; flex-direction: column; gap: 4px; }
  .lt-cap { display: flex; align-items: center; gap: 6px; font: 500 10px var(--r-sans); letter-spacing: .06em; text-transform: uppercase; color: var(--r-faint); }
  .lt-cap .why { text-transform: none; letter-spacing: 0; }
  .lt-cap .tm { margin-left: auto; text-transform: none; letter-spacing: 0; font-family: var(--r-mono); }
  .lt-you .q { font-size: 12px; color: var(--r-text); line-height: 1.45; padding: 6px 8px; border-radius: 6px; background: var(--r-well); white-space: pre-wrap; overflow-wrap: anywhere; }
  .lt-lead.own { background: transparent; }
  .lt-lead { border: 1px solid var(--r-edge); border-radius: 8px; padding: 8px 9px; gap: 6px; background: var(--r-glass); }
  .lt-say { font-size: 12px; line-height: 1.5; color: var(--r-text); margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .lt-link { font: inherit; color: var(--r-link); text-decoration: underline; text-decoration-color: var(--r-edge-hi); background: none; border: 0; padding: 0; cursor: pointer; text-align: left; }
  .lt-work { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--r-caption); }
  .lt-work .spin { width: 9px; height: 9px; border: 1.5px solid var(--r-edge-hi); border-top-color: var(--r-gold-line); border-radius: 50%; animation: lt-rot .8s linear infinite; }
  @keyframes lt-rot { to { transform: rotate(360deg); } }
  .lt-ref { display: flex; align-items: center; gap: 7px; font: inherit; font-size: 11.5px; padding: 5px 7px; border: 1px solid var(--r-edge); border-radius: 6px; background: transparent; cursor: pointer; color: var(--r-text); text-align: left; }
  .lt-ref:hover { background: var(--r-glass-hover); }
  .lt-ref .d { width: 7px; height: 7px; border-radius: 50%; background: var(--r-caption); flex: none; }
  .lt-ref .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .lt-row { display: grid; grid-template-columns: 8px minmax(0, 1fr) auto; column-gap: 7px; row-gap: 1px; align-items: center; font: inherit; text-align: left; padding: 5px 6px; margin: 0 -6px; border: 0; border-radius: 6px; background: transparent; color: var(--r-text); cursor: pointer; }
  .lt-row:hover { background: var(--r-glass-hover); }
  .lt-row .t { font-size: 12px; font-weight: 600; white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
  .lt-row .m, .lt-card .m { font: 10px var(--r-mono); color: var(--r-faint); white-space: nowrap; }
  .lt-row .l { grid-column: 2 / 4; font-size: 11.5px; line-height: 1.45; color: var(--r-caption); overflow-wrap: anywhere; }
  .lt-row .d, .lt-card .d { width: 7px; height: 7px; border-radius: 50%; background: var(--r-faint); }
  .lt-row.s-working .d, .lt-card .d.s-working { background: var(--r-ok); box-shadow: 0 0 0 3px var(--r-ok-tint); }
  .lt-row.s-asks .d, .lt-row.s-stuck .d, .lt-card .d.s-asks, .lt-card .d.s-stuck { background: var(--r-need); }
  .lt-row.s-ended .d, .lt-card .d.s-ended { background: transparent; border: 1px solid var(--r-faint); }
  .lt-card { display: flex; flex-direction: column; gap: 4px; border: 1px solid var(--r-gold-line); border-radius: 8px; padding: 7px 8px; }
  .lt-card .h { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; }
  .lt-card .h .lt-link { color: var(--r-text); font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
  .lt-card .h .m { margin-left: auto; }
  .lt-card .cap { font: 500 10px var(--r-sans); letter-spacing: .05em; text-transform: uppercase; color: var(--r-faint); }
  .lt-card .ask { font-size: 11.5px; line-height: 1.45; color: var(--r-caption); overflow-wrap: anywhere; display: flex; flex-direction: column; gap: 1px; }
  .lt-card .reply { font-size: 12px; line-height: 1.5; color: var(--r-text); white-space: pre-wrap; overflow-wrap: anywhere; padding: 6px 8px; border-radius: 6px; background: var(--r-well); }
  .lt-card .row { display: flex; gap: 6px; margin-top: 2px; }
  .lt-card .go { font: 600 11px var(--r-sans); background: var(--r-gold); color: var(--r-on-gold); border: 0; border-radius: 5px; padding: 4px 12px; cursor: pointer; }
  .lt-card .go[disabled] { opacity: .5; cursor: default; }
  .lt-card .alt, .lt-err .alt { font: 500 11px var(--r-sans); background: transparent; color: var(--r-text); border: 1px solid var(--r-edge-hi); border-radius: 5px; padding: 3px 10px; cursor: pointer; }
  .lt-card .ed[data-busy="true"] button { opacity: .5; pointer-events: none; }
  .lt-card .ed .e, .lt-card .ed .sw.editing .v { display: none; }
  .lt-card .ed .sw.editing .e { display: block; }
  .lt-card .lt-edit-input { display: block; width: 100%; box-sizing: border-box; resize: vertical; font: 12px/1.5 var(--r-sans); color: var(--r-text); background: var(--r-well); border: 1px solid var(--r-gold-line); border-radius: 6px; padding: 6px 8px; }
  .lt-card .hint { margin-left: auto; align-self: center; font-size: 10.5px; color: var(--r-faint); }
  .lt-card.s-skipped .st { color: var(--r-faint); }
  .lt-card .st { font-size: 11px; color: var(--r-caption); }
  .lt-card.s-done .st { color: var(--r-ok); }
  .lt-card.s-failed .st, .lt-card .err { color: var(--r-bad); }
  .lt-card .err { font-size: 11px; margin-top: 4px; }
  .lt-acts { display: flex; flex-direction: column; gap: 5px; border: 1px solid var(--r-gold-line); border-radius: 8px; padding: 7px; }
  .lt-act { display: flex; align-items: flex-start; gap: 8px; }
  .lt-act .k { width: 16px; flex: none; text-align: center; color: var(--r-gold-line); font-size: 12px; line-height: 1.4; }
  .lt-act.s-done .k, .lt-act.s-done .w b { color: var(--r-ok); }
  .lt-act.s-failed .k, .lt-act.s-failed .w b { color: var(--r-bad); }
  .lt-act .w { display: flex; flex-direction: column; min-width: 0; flex: 1; }
  .lt-act .w b { font-size: 11.5px; font-weight: 600; color: var(--r-text); }
  .lt-act .w span { font-size: 11px; line-height: 1.4; color: var(--r-caption); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
  .lt-act .one { flex: none; font: 600 11px var(--r-sans); width: 24px; height: 22px; border-radius: 5px; border: 1px solid var(--r-edge); background: transparent; color: var(--r-text); cursor: pointer; }
  .lt-act .one:hover { background: var(--r-glass-hover); }
  .lt-acts .row { display: flex; gap: 6px; margin-top: 2px; }
  .lt-acts .go { font: 600 11px var(--r-sans); background: var(--r-gold); color: var(--r-on-gold); border: 0; border-radius: 5px; padding: 4px 10px; cursor: pointer; }
  .lt-acts button[disabled] { opacity: .5; cursor: default; }
  .lt-err { font-size: 11px; color: var(--r-bad); overflow-wrap: anywhere; }
  .lt-err .row { margin-top: 5px; }
  .lt-err .alt:hover { background: var(--r-glass-hover); }
  .lt-err .alt[disabled] { opacity: .5; cursor: default; }
  .lead-ask { position: sticky; bottom: 0; padding-top: 6px; background: var(--vscode-sideBar-background); }
  .lead-ask .hint { font-size: 10px; color: var(--r-faint); margin-top: 4px; display: flex; gap: 8px; }
  .lead-ask .hint kbd { font: 10px var(--r-mono); border: 1px solid var(--r-edge); border-radius: 3px; padding: 0 3px; }
  .lm { display: flex; flex-direction: column; gap: 6px; }
  .lm-h { display: flex; align-items: center; gap: 6px; min-height: 24px; }
  .lm-cap, .lm-moved summary, .lt-earlier summary { font: 500 10px var(--r-sans); letter-spacing: .06em; text-transform: uppercase; color: var(--r-faint); }
  .lm-h .c { font: 10px var(--r-mono); color: var(--r-caption); }
  .lm-h .go, .lm-row .lm-opt { font: 600 11px var(--r-sans); border-radius: 5px; padding: 4px 10px; cursor: pointer; }
  .lm-h .go { margin-left: 6px; background: var(--r-gold); color: var(--r-on-gold); border: 0; }
  .lm-h .lm-ed { margin-left: auto; font-size: 10.5px; color: var(--r-caption); }
  .lm-h .go:hover { background: var(--r-gold-hover); }
  .lm-h .go[disabled] { opacity: .5; cursor: default; }
  .lm-g { display: flex; flex-direction: column; gap: 6px; }
  .lm-g.yours + .lm-g.drafts { border-top: 1px solid var(--r-edge); padding-top: 6px; }
  .lm-row { display: flex; flex-direction: column; gap: 3px; border: 1px solid var(--r-edge); border-radius: 8px; padding: 6px 8px; background: var(--r-glass); }
  .lm-row .h { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 12px; }
  .lm-row .n { font: 600 10.5px var(--r-mono); color: var(--r-caption); min-width: 10px; text-align: right; }
  .lm-row .h .pri { margin-top: 0; }
  .lm-row .h .t { font: inherit; font-weight: 600; color: var(--r-text); background: none; border: 0; padding: 0; cursor: pointer; text-align: left; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lm-row .h .t:hover { text-decoration: underline; text-decoration-color: var(--r-edge-hi); }
  .lm-row .tk { font: 10px var(--r-mono); color: var(--r-faint); white-space: nowrap; }
  .lm-row .m { margin-left: auto; font: 10px var(--r-mono); color: var(--r-faint); white-space: nowrap; }
  .lm-row .q { font-size: 12px; line-height: 1.45; color: var(--r-text-2); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; cursor: pointer; }
  .lm-row.open .q { -webkit-line-clamp: unset; }
  .lm-row .dr { display: flex; align-items: flex-start; gap: 5px; padding: 4px 4px 4px 7px; border-radius: 6px; background: var(--r-well); font-size: 12px; line-height: 1.45; color: var(--r-text); }
  .lm-row .dr .rs { color: var(--r-gold-line); flex: none; }
  .lm-row .dr .dt { flex: 1; min-width: 0; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .lm-row.open .dr .dt { -webkit-line-clamp: unset; }
  .lm-row .dr .dt[hidden] { display: none; }
  .lm-row .dr textarea:focus, .lm-row .rp input:focus { outline: none; border-color: var(--r-focus); }
  .lm-row .dr textarea { flex: 1; min-width: 0; resize: vertical; font: 12px/1.45 var(--r-sans); color: var(--r-text); background: transparent; border: 1px solid var(--r-gold-line); border-radius: 5px; padding: 3px 6px; }
  .lm-row .ic { flex: none; width: 20px; height: 20px; border: 0; border-radius: 4px; background: transparent; color: var(--r-faint); cursor: pointer; font: 12px var(--r-sans); line-height: 20px; padding: 0; }
  .lm-row .ic:hover { background: var(--r-glass-hover); color: var(--r-text); }
  .lm-row.edited .dr .rs { color: var(--r-info); }
  .lm-row.skip { opacity: .55; }
  .lm-row.skip .dr .dt { text-decoration: line-through; }
  .lm-row.skip [data-lm-skip] { color: var(--r-text); }
  .lm-row .acts { display: flex; flex-wrap: wrap; gap: 5px; }
  .lm-row .lm-opt { background: transparent; color: var(--r-text); border: 1px solid var(--r-edge-hi); text-align: left; line-height: 1.35; }
  .lm-row .lm-opt:hover { background: var(--r-glass-hover); }
  .lm-row .lm-opt[disabled] { opacity: .5; cursor: default; }
  .lm-row .rp input { width: 100%; box-sizing: border-box; font: 12px var(--r-sans); color: var(--r-text); background: var(--r-well); border: 1px solid var(--r-edge); border-radius: 5px; padding: 4px 7px; }
  .lm-row .st { font-size: 11px; color: var(--r-caption); }
  .lm-row .st:empty { display: none; }
  .lm-row.sent { opacity: .55; }
  .lm-row.sent .st { color: var(--r-ok); }
  .lm-row.failed .st { color: var(--r-bad); }
  .lm-alert { font-size: 11.5px; line-height: 1.45; color: var(--r-caption); padding: 2px 2px; }
  .lm-alert b { color: var(--r-text); font-weight: 600; }
  .lm-none { font-size: 12px; color: var(--r-caption); padding: 2px; }
  .lm-moved, .lt-earlier { display: flex; flex-direction: column; }
  .lm-moved summary, .lt-earlier summary { cursor: pointer; list-style: none; padding: 3px 0; }
  .lm-moved summary::-webkit-details-marker, .lt-earlier summary::-webkit-details-marker { display: none; }
  .lm-moved summary::after, .lt-earlier summary::after { content: ' · ' attr(data-n) ' ▸'; }
  .lm-moved[open] summary::after, .lt-earlier[open] summary::after { content: ' · ' attr(data-n) ' ▾'; }
  .lm-moved[open] summary, .lt-earlier[open] summary { margin-bottom: 2px; }
  .lt-earlier[open] { gap: 8px; }
  .lm-moved > .lt-row { width: calc(100% + 12px); }
  .lm-more { font-size: 11px; color: var(--r-faint); padding: 2px 0; }
  .lt-talk { display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--r-edge); padding-top: 8px; margin-top: 2px; }
  .lead-id .lmode { margin-left: auto; flex: none; display: inline-flex; border: 1px solid var(--r-edge-hi); border-radius: 6px; overflow: hidden; }
  .lead-id .sid + .lmode { margin-left: 8px; }
  .lead-id .lmode button { font: 600 10.5px var(--r-sans); padding: 2px 8px; border: 0; background: transparent; color: var(--r-caption); cursor: pointer; }
  .lead-id .lmode button:hover { color: var(--r-text); }
  .lead-id .lmode button[aria-pressed="true"] { background: var(--r-gold); color: var(--r-on-gold); cursor: default; }
  .lead-id .lmode button[disabled] { opacity: .6; cursor: default; }
  .lead mark.hl { color: var(--r-text); padding: .05em .15em; margin: 0 -.1em; border-radius: .3em .5em .35em .45em; -webkit-box-decoration-break: clone; box-decoration-break: clone; background: var(--r-hl-y); }
  .lead mark.hl.r { background: var(--r-hl-r); font-weight: 600; }
  .la { display: flex; flex-direction: column; gap: 6px; }
  .la-row { display: flex; flex-direction: column; gap: 4px; border: 1px solid var(--r-gold-line); border-radius: 8px; padding: 6px 8px; background: var(--r-glass); }
  .la-row .h, .la-done .h { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 12px; }
  .la-row .k, .la-done .k { flex: none; width: 14px; text-align: center; color: var(--r-gold-line); font-size: 11.5px; }
  .la .d { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--r-faint); }
  .la .d.s-working { background: var(--r-ok); }
  .la .d.s-asks, .la .d.s-stuck, .la .d.s-review { background: var(--r-need); }
  .la .t { font: inherit; font-weight: 600; color: var(--r-text); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-decoration: none; }
  .la button.t:hover { text-decoration: underline; text-decoration-color: var(--r-edge-hi); }
  .la .m { margin-left: auto; flex: none; font: 10px var(--r-mono); color: var(--r-faint); white-space: nowrap; }
  .la-row .la-left { color: var(--r-caption); }
  .la-row .dr { display: flex; align-items: flex-start; gap: 5px; padding: 4px 7px; border-radius: 6px; background: var(--r-well); font-size: 12px; line-height: 1.45; color: var(--r-text); }
  .la-row .dr .rs { color: var(--r-gold-line); flex: none; }
  .la-row .dr .dt { min-width: 0; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .la-row .acts { display: flex; gap: 6px; }
  .la-row .alt { font: 600 11px var(--r-sans); background: transparent; color: var(--r-text); border: 1px solid var(--r-edge-hi); border-radius: 5px; padding: 3px 12px; cursor: pointer; }
  .la-row .alt:hover { background: var(--r-glass-hover); }
  .la-row .alt[disabled] { opacity: .5; cursor: default; }
  .la-bar { height: 2px; border-radius: 2px; background: var(--r-edge); overflow: hidden; }
  .la-bar i { display: block; height: 100%; background: var(--r-gold-line); transition: width 1s linear; }
  .la-done { display: flex; flex-direction: column; gap: 1px; padding: 2px 0; }
  .la-done.s-done .k { color: var(--r-ok); }
  .la-done.s-failed .k, .la-done.s-failed .w { color: var(--r-bad); }
  .la-done.s-cancelled .k { color: var(--r-faint); }
  .la-done .w { padding-left: 33px; font-size: 11.5px; line-height: 1.45; color: var(--r-caption); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .lm-row .why { font-size: 10.5px; line-height: 1.4; color: var(--r-need); }
  .lm-row .lm-opt.lead { border-color: var(--r-gold-line); }
  .lm-row .lm-rev { font: 600 11px var(--r-sans); border-radius: 5px; padding: 4px 10px; cursor: pointer; background: var(--r-gold); color: var(--r-on-gold); border: 0; }
  .lm-row .lm-rev:hover { background: var(--r-gold-hover); }
  .lm-row .lm-rev[disabled] { opacity: .5; cursor: default; }
  .lt-row.many { cursor: default; }
  .lt-row.many:hover { background: transparent; }
  .lt-row.many .t .lt-link { font-weight: 600; }
  @media (prefers-reduced-motion: reduce) { .la-bar i { transition: none; } }
  @media (prefers-reduced-motion: reduce) { .lt-work .spin { animation: none; } }
`;
