// The Lead client: one long-lived headless Claude per project that agents-cli owns
// (`agents lead … --json`). The extension is a thin client: every gesture is one
// `agents lead` verb, and what it shows is the NDJSON that verb prints. These are
// the pure parts plus the process boundary; the status bar and the mic live in
// src/vscode/lead.vscode.ts, and the Project panel's Lead tab draws src/core/leadView.ts.

import { spawn, type ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { createInterface } from 'readline';
import { bootstrapPath, resolveAgentsBin } from './agentsBin';

// ── Stream events (`agents lead ask|confirm --json`) ──

export type LeadEngine = 'warm' | 'cold';
type LeadPhase = 'booting' | 'thinking' | 'tool' | 'answering';

export type LeadRef =
  | { kind: 'ticket'; id: string; url?: string }
  | { kind: 'pr'; repo: string; number: number; url?: string }
  | { kind: 'session'; id: string; title?: string; host?: string };

interface LeadTiming { boot?: number; model?: number; tools?: number }

export type LeadEvent =
  | { type: 'turn'; turn: string; project: string; session: string; engine: LeadEngine }
  | { type: 'status'; state: LeadPhase }
  | { type: 'tool'; id: string; label: string; cmd?: string; state: 'run' | 'ok' | 'fail'; secs?: number }
  | { type: 'text'; delta: string }
  | { type: 'confirm'; token: string; action: string; sessionId?: string; label: string; detail?: string; editable?: boolean; runAtMs?: number }
  | { type: 'open'; ref: LeadRef }
  | { type: 'done'; turn: string; text: string; summary: string; refs: LeadRef[]; timing?: LeadTiming }
  | { type: 'error'; message: string };

const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** A ref's url opens only as a web page: http(s), nothing else. */
export function isWebUrl(v: unknown): v is string {
  if (!str(v)) return false;
  try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
}

export function parseLeadRef(v: unknown): LeadRef | null {
  if (!obj(v)) return null;
  if (v.kind === 'ticket' && str(v.id) && v.id) return { kind: 'ticket', id: v.id, ...(isWebUrl(v.url) ? { url: v.url } : {}) };
  if (v.kind === 'pr' && str(v.repo) && /^[\w-][\w.-]*\/[\w-][\w.-]*$/.test(v.repo) && num(v.number)) return { kind: 'pr', repo: v.repo, number: v.number, ...(isWebUrl(v.url) ? { url: v.url } : {}) };
  if (v.kind === 'session' && str(v.id) && v.id) {
    return { kind: 'session', id: v.id, ...(str(v.title) ? { title: v.title } : {}), ...(str(v.host) ? { host: v.host } : {}) };
  }
  return null;
}

function parseRefs(v: unknown): LeadRef[] {
  return Array.isArray(v) ? v.map(parseLeadRef).filter((r): r is LeadRef => !!r) : [];
}

function parseTiming(v: unknown): LeadTiming | undefined {
  if (!obj(v)) return undefined;
  const t: LeadTiming = {};
  if (num(v.boot)) t.boot = v.boot;
  if (num(v.model)) t.model = v.model;
  if (num(v.tools)) t.tools = v.tools;
  return t;
}

/** One NDJSON line to a typed event, or null for a line that is not one of the contract's events. */
export function parseLeadLine(line: string): LeadEvent | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('{')) return null;
  let v: unknown;
  try { v = JSON.parse(trimmed); } catch { return null; }
  if (!obj(v)) return null;
  switch (v.type) {
    case 'turn':
      if (!str(v.turn)) return null;
      return { type: 'turn', turn: v.turn, project: str(v.project) ? v.project : '', session: str(v.session) ? v.session : '', engine: v.engine === 'cold' ? 'cold' : 'warm' };
    case 'status':
      return v.state === 'booting' || v.state === 'thinking' || v.state === 'tool' || v.state === 'answering' ? { type: 'status', state: v.state } : null;
    case 'tool':
      if (!str(v.id) || !(v.state === 'run' || v.state === 'ok' || v.state === 'fail')) return null;
      return { type: 'tool', id: v.id, label: str(v.label) ? v.label : '', state: v.state, ...(str(v.cmd) ? { cmd: v.cmd } : {}), ...(num(v.secs) ? { secs: v.secs } : {}) };
    case 'text':
      return str(v.delta) ? { type: 'text', delta: v.delta } : null;
    case 'confirm':
      if (!str(v.token) || !v.token) return null;
      return { type: 'confirm', token: v.token, action: str(v.action) ? v.action : '', label: str(v.label) ? v.label : 'Confirm', ...(str(v.sessionId) ? { sessionId: v.sessionId } : {}), ...(str(v.detail) && v.detail ? { detail: v.detail } : {}), ...(v.editable === true ? { editable: true } : {}), ...(num(v.runAtMs) ? { runAtMs: v.runAtMs } : {}) };
    case 'open': {
      const ref = parseLeadRef(v.ref);
      return ref ? { type: 'open', ref } : null;
    }
    case 'done': {
      const text = str(v.text) ? v.text : '';
      return { type: 'done', turn: str(v.turn) ? v.turn : '', text, summary: str(v.summary) && v.summary ? v.summary : summaryOf(text), refs: parseRefs(v.refs), ...(parseTiming(v.timing) ? { timing: parseTiming(v.timing) } : {}) };
    }
    case 'error':
      return { type: 'error', message: str(v.message) && v.message ? v.message : 'The Lead reported an error without a message.' };
    default:
      return null;
  }
}

/** The contract's summary: the first sentence, at most 80 characters. */
export function summaryOf(text: string): string {
  const first = (text.trim().match(/^[\s\S]*?[.?!](\s|$)/) || [text.trim()])[0].replace(/\s+/g, ' ').trim();
  return first.length > 80 ? first.slice(0, 79) + '…' : first;
}

/** What the editor shows when you ask: the tab in front and the open tabs, so "this one" resolves. */
export interface LeadContext {
  front?: { sessionId: string; title: string; tab?: number };
  tabs: { sessionId: string; title: string; tab?: number }[];
}

export interface LeadAskOptions {
  /** The words were spoken: the recording's length in seconds. */
  voiceSecs?: number;
  context?: LeadContext;
  /** agents-cli speaks the answer on this machine as it streams. */
  speak?: boolean;
}

export function leadAskArgs(project: string, text: string, opts: LeadAskOptions = {}): string[] {
  return [
    'ask', '--project', project,
    ...(opts.voiceSecs !== undefined ? ['--voice', opts.voiceSecs.toFixed(1)] : []),
    ...(opts.context && (opts.context.front || opts.context.tabs.length) ? ['--context', JSON.stringify(opts.context)] : []),
    ...(opts.speak ? ['--speak'] : []),
    '--json', '--', text,
  ];
}

// ── One turn, as the events build it ──

interface LeadToolRow { id: string; label: string; cmd?: string; state: 'run' | 'ok' | 'fail'; secs?: number }
/** What `agents send` puts before a message the Lead holds for a session. */
export const SEND_LABEL = '[Lead] ';

/** `runAtMs`: Auto runs it then unless Undo comes first, so the row shows a countdown, not Send. */
export interface LeadConfirmRow { token: string; action: string; sessionId?: string; label: string; detail?: string; editable?: boolean; runAtMs?: number; state: 'open' | 'running' | 'done' | 'skipped' | 'failed'; message?: string; refusedEdit?: string }

/** How the owner settles a held action: as held, in their own words, or not at all. */
export type ConfirmChoice = { text?: string; skip?: boolean };

export interface LeadTurn {
  /** The words you sent; empty for a turn a Confirm started. */
  ask: string;
  voiceSecs?: number;
  turn?: string;
  project?: string;
  session?: string;
  engine?: LeadEngine;
  phase?: LeadPhase;
  tools: LeadToolRow[];
  text: string;
  confirms: LeadConfirmRow[];
  refs: LeadRef[];
  summary?: string;
  timing?: LeadTiming;
  error?: string;
  finished: boolean;
  startedAt: number;
  endedAt?: number;
}

export function newTurn(ask: string, now: number, voiceSecs?: number): LeadTurn {
  return { ask, ...(voiceSecs !== undefined ? { voiceSecs } : {}), tools: [], text: '', confirms: [], refs: [], finished: false, startedAt: now };
}

/** Apply one event to the turn in place; returns the turn for chaining. */
export function applyLeadEvent(t: LeadTurn, e: LeadEvent, now: number): LeadTurn {
  switch (e.type) {
    case 'turn': t.turn = e.turn; t.project = e.project || t.project; t.session = e.session || t.session; t.engine = e.engine; break;
    case 'status': t.phase = e.state; break;
    case 'tool': {
      const row = t.tools.find((x) => x.id === e.id);
      if (row) { row.state = e.state; if (e.label) row.label = e.label; if (e.cmd) row.cmd = e.cmd; if (e.secs !== undefined) row.secs = e.secs; }
      else t.tools.push({ id: e.id, label: e.label || e.cmd || e.id, state: e.state, ...(e.cmd ? { cmd: e.cmd } : {}), ...(e.secs !== undefined ? { secs: e.secs } : {}) });
      break;
    }
    case 'text': t.text += e.delta; break;
    case 'confirm':
      if (!t.confirms.some((c) => c.token === e.token)) t.confirms.push({ token: e.token, action: e.action, label: e.label, state: 'open', ...(e.sessionId ? { sessionId: e.sessionId } : {}), ...(e.detail ? { detail: e.detail } : {}), ...(e.editable ? { editable: true } : {}), ...(e.runAtMs !== undefined ? { runAtMs: e.runAtMs } : {}) });
      break;
    case 'done':
      if (e.turn) t.turn = e.turn;
      t.text = e.text || t.text; t.summary = e.summary; t.refs = e.refs;
      if (e.timing) t.timing = e.timing;
      t.finished = true; t.endedAt = now;
      break;
    case 'error': t.error = e.message; t.finished = true; t.endedAt = now; break;
  }
  return t;
}

// ── Inline links ──

export type LeadSegment = { kind: 'text'; text: string } | { kind: 'ref'; text: string; ref: LeadRef };

const TICKET_RE = /\b[A-Z][A-Z0-9]{1,9}-\d{1,6}\b/g;
const PR_RE = /(^|[\s(\[,;:])#(\d{1,6})\b/g;

/**
 * Split the Lead's plain text into text and links. A ticket id links when the turn
 * named it in `refs`, or when it carries the prefix of a ticket the turn named
 * (PHNX-9 beside PHNX-4365) or one of `knownPrefixes`; so UTF-8, SHA-256 or GPT-4
 * stay text. A PR number links only to a PR in `refs`, since `#3607` alone does not
 * say which repository; a session links where its title (from `refs`) appears verbatim.
 */
export function linkify(text: string, refs: readonly LeadRef[], knownPrefixes: readonly string[] = []): LeadSegment[] {
  type Hit = { start: number; end: number; ref: LeadRef };
  const hits: Hit[] = [];
  const tickets = refs.filter((r): r is Extract<LeadRef, { kind: 'ticket' }> => r.kind === 'ticket');
  const prefixes = new Set([...knownPrefixes, ...tickets.map((r) => r.id.replace(/-\d+$/, ''))]);
  for (const m of text.matchAll(TICKET_RE)) {
    const id = m[0];
    const ref = tickets.find((r) => r.id === id) ?? (prefixes.has(id.replace(/-\d+$/, '')) ? { kind: 'ticket' as const, id } : undefined);
    if (ref) hits.push({ start: m.index!, end: m.index! + id.length, ref });
  }
  for (const m of text.matchAll(PR_RE)) {
    const n = Number(m[2]);
    const ref = refs.find((r) => r.kind === 'pr' && r.number === n);
    if (!ref) continue;
    const start = m.index! + m[1].length;
    hits.push({ start, end: start + 1 + m[2].length, ref });
  }
  for (const r of refs) {
    if (r.kind !== 'session' || !r.title || r.title.length < 3) continue;
    let from = 0;
    for (;;) {
      const i = text.indexOf(r.title, from);
      if (i < 0) break;
      hits.push({ start: i, end: i + r.title.length, ref: r });
      from = i + r.title.length;
    }
  }
  // Earliest first; on overlap the longer match wins.
  hits.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const out: LeadSegment[] = [];
  let at = 0;
  for (const h of hits) {
    if (h.start < at) continue;
    if (h.start > at) out.push({ kind: 'text', text: text.slice(at, h.start) });
    out.push({ kind: 'ref', text: text.slice(h.start, h.end), ref: h.ref });
    at = h.end;
  }
  if (at < text.length) out.push({ kind: 'text', text: text.slice(at) });
  return out;
}

/** Ticket ids, PR numbers or session ids are the identity; one row per ref. */
export function refKey(r: LeadRef): string {
  return r.kind === 'ticket' ? `t:${r.id}` : r.kind === 'pr' ? `p:${r.repo}#${r.number}` : `s:${r.id}`;
}

export function uniqueRefs(refs: readonly LeadRef[]): LeadRef[] {
  const seen = new Set<string>();
  return refs.filter((r) => { const k = refKey(r); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** "now", "12s", "5m", "3h", "2d": the status bar's age of the last summary. */
export function ageText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 5) return 'now';
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

// ── history and status (`agents lead history|status --json`) ──

/** One finished turn from `agents lead history --json`. */
export interface LeadHistoryTurn {
  turn: string;
  at?: number;
  ask: string;
  /** Nobody typed it, so `ask` is empty: `asks`, the Lead drafting replies (agents-cli 1.23.45);
   *  `auto`, `confirm`, `skip`, `undo`, the host running, confirming, skipping or undoing a held action. */
  trigger?: LeadTrigger;
  voiceSecs?: number;
  text: string;
  summary: string;
  refs: LeadRef[];
  tools: LeadToolRow[];
  timing?: LeadTiming;
}

export type LeadTrigger = 'asks' | 'auto' | 'confirm' | 'skip' | 'undo';
const TRIGGERS = new Set<string>(['asks', 'auto', 'confirm', 'skip', 'undo']);

function parseAt(v: unknown): number | undefined {
  if (num(v)) return v < 1e12 ? v * 1000 : v;
  if (str(v)) { const t = Date.parse(v); return Number.isFinite(t) ? t : undefined; }
  return undefined;
}

function parseHistoryTurn(v: unknown): LeadHistoryTurn | null {
  if (!obj(v)) return null;
  const text = str(v.text) ? v.text : '';
  const said = str(v.ask) ? v.ask : str(v.prompt) ? v.prompt : str(v.input) ? v.input : '';
  if (!text && !said) return null;
  const trigger = str(v.trigger) && TRIGGERS.has(v.trigger) ? v.trigger as LeadTrigger : undefined;
  // A turn nobody typed has no words of the owner's to show, whatever an older line carried.
  const ask = trigger ? '' : said;
  const tools = Array.isArray(v.tools) ? v.tools.filter(obj).map((x, i) => ({
    id: str(x.id) ? x.id : String(i), label: str(x.label) ? x.label : str(x.cmd) ? x.cmd : 'tool',
    state: (x.state === 'fail' ? 'fail' : x.state === 'run' ? 'run' : 'ok') as LeadToolRow['state'],
    ...(str(x.cmd) ? { cmd: x.cmd } : {}), ...(num(x.secs) ? { secs: x.secs } : {}),
  })) : [];
  const at = parseAt(v.at ?? v.ts ?? v.endedAt);
  return {
    turn: str(v.turn) ? v.turn : '', ...(at !== undefined ? { at } : {}), ask, ...(trigger ? { trigger } : {}),
    ...(num(v.voice) ? { voiceSecs: v.voice } : num(v.voiceSecs) ? { voiceSecs: v.voiceSecs } : {}),
    text, summary: str(v.summary) && v.summary ? v.summary : summaryOf(text), refs: parseRefs(v.refs), tools,
    ...(parseTiming(v.timing) ? { timing: parseTiming(v.timing) } : {}),
  };
}

/** `history --json` prints a JSON array, `{ turns: [...] }`, or one turn per line; oldest first. */
export function parseLeadHistory(stdout: string): LeadHistoryTurn[] {
  const s = stdout.trim();
  if (!s) return [];
  let items: unknown[] | null = null;
  try {
    const v: unknown = JSON.parse(s);
    items = Array.isArray(v) ? v : obj(v) && Array.isArray(v.turns) ? v.turns : obj(v) ? [v] : null;
  } catch { /* NDJSON */ }
  if (!items) items = s.split('\n').map((l) => { try { return JSON.parse(l) as unknown; } catch { return null; } });
  return items.map(parseHistoryTurn).filter((t): t is LeadHistoryTurn => !!t);
}

export interface LeadStatus {
  project: string;
  state: string;
  session?: string;
  engine?: LeadEngine;
  model?: string;
  host?: string;
  startedAt?: number;
  brief: string[];
  memory: string[];
  tools: string[];
  /** Ask first or Auto, per project; absent from a CLI without `agents lead mode`. */
  mode?: LeadMode;
  /** What the Lead did or will do on its own in Auto, newest first (agents-cli keeps the last 20). */
  auto?: LeadAutoAction[];
}

/** `ask`: the Lead drafts and waits for the owner. `auto`: it sends routine answers and starts reviewers itself. */
export type LeadMode = 'ask' | 'auto';

/** One action the Lead takes on its own in Auto: pending until `runAtMs` (Undo cancels it), then done or failed. */
export interface LeadAutoAction {
  token: string;
  action: 'answer' | 'send' | 'review';
  label: string;
  detail?: string;
  sessionId?: string;
  /** The attention key it answers or reviews. */
  key?: string;
  state: 'pending' | 'done' | 'cancelled' | 'failed';
  runAtMs: number;
  /** When it was decided (pending) or settled (otherwise). */
  at: number;
  error?: string;
  /** Cancelled or failed by agents-cli, not the owner (Auto turned off, a refused edit, the host stopped):
   *  its token is still held, so the owner's Confirm still sends it. */
  handedBack?: true;
}

const AUTO_ACTIONS = new Set(['answer', 'send', 'review']);
const AUTO_STATES = new Set(['pending', 'done', 'cancelled', 'failed']);

function parseAutoAction(v: unknown): LeadAutoAction | null {
  if (!obj(v) || !str(v.token) || !v.token || !str(v.action) || !AUTO_ACTIONS.has(v.action) || !str(v.state) || !AUTO_STATES.has(v.state)) return null;
  const runAtMs = parseAt(v.runAtMs);
  const at = parseAt(v.at) ?? runAtMs;
  if (runAtMs === undefined || at === undefined) return null;
  return {
    token: v.token, action: v.action as LeadAutoAction['action'], label: str(v.label) && v.label ? v.label : v.action, state: v.state as LeadAutoAction['state'], runAtMs, at,
    ...(str(v.detail) && v.detail ? { detail: v.detail } : {}), ...(str(v.sessionId) && v.sessionId ? { sessionId: v.sessionId } : {}),
    ...(str(v.key) && v.key ? { key: v.key } : {}), ...(str(v.error) && v.error ? { error: v.error } : {}),
    ...(v.handedBack === true && (v.state === 'cancelled' || v.state === 'failed') ? { handedBack: true as const } : {}),
  };
}

const lines = (v: unknown): string[] => Array.isArray(v) ? v.filter(str).map((x) => x.trim()).filter(Boolean)
  : str(v) ? v.split('\n').map((x) => x.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean) : [];

/** `status --json` for one project: an object, or the project's entry in an array or `{ projects }`. */
export function parseLeadStatus(stdout: string, project: string): LeadStatus | null {
  let v: unknown;
  try { v = JSON.parse(stdout.trim()); } catch { return null; }
  const list = Array.isArray(v) ? v : obj(v) && Array.isArray(v.projects) ? v.projects : [v];
  const hit = list.filter(obj).find((x) => !str(x.project) || x.project === project);
  if (!hit) return null;
  const at = parseAt(hit.startedAt);
  return {
    project: str(hit.project) ? hit.project : project,
    state: str(hit.state) ? hit.state : str(hit.status) ? hit.status : 'unknown',
    ...(str(hit.session) ? { session: hit.session } : str(hit.sessionId) ? { session: hit.sessionId } : {}),
    ...(hit.engine === 'warm' || hit.engine === 'cold' ? { engine: hit.engine } : {}),
    ...(str(hit.model) ? { model: hit.model } : {}),
    ...(str(hit.host) ? { host: hit.host } : {}),
    ...(at !== undefined ? { startedAt: at } : {}),
    brief: lines(hit.brief), memory: lines(hit.memory), tools: lines(hit.tools ?? hit.allowedTools),
    ...(hit.mode === 'ask' || hit.mode === 'auto' ? { mode: hit.mode } : {}),
    ...(Array.isArray(hit.auto) ? { auto: hit.auto.map(parseAutoAction).filter((a): a is LeadAutoAction => !!a) } : {}),
  };
}

// ── Highlights (`==what to know==`, `!!broken or waiting on you!!`) ──

/** A highlight the Lead wrote: `open` and `close` index each mark's two characters; `y` yellow, `r` red. */
export interface LeadMark { open: number; close: number; kind: 'y' | 'r' }

// Letters, digits and the mark characters themselves: a mark touching one is not a mark (`a==b`, `===`, `Wow!!`).
const MARK_WORD = /[\p{L}\p{N}=!]/u;
// A URL ends before a closing mark, so `!!CI is red: https://x/pull/1!!` still pairs.
const MARK_LITERAL = /`[^`\n]*`|\bhttps?:\/\/(?:(?!==|!!)\S)+/g;

/**
 * The highlights in `s`, paired left to right on one line. An opener is `==` or `!!` not glued to a word
 * before it and followed by a non-space; its closer is the next same pair preceded by a non-space and not
 * glued to a word after it. Unpaired marks, and marks inside a code span or a URL, stay as written.
 */
export function leadMarks(s: string): LeadMark[] {
  const literal: [number, number][] = [...s.matchAll(MARK_LITERAL)].map((m) => [m.index!, m.index! + m[0].length]);
  const free = (i: number) => !literal.some(([a, b]) => i + 1 >= a && i < b);
  const glued = (c: string | undefined) => c !== undefined && MARK_WORD.test(c);
  const out: LeadMark[] = [];
  for (let i = 0; i < s.length - 1;) {
    const d = s.slice(i, i + 2);
    const kind = d === '==' ? 'y' : d === '!!' ? 'r' : undefined;
    const next = s[i + 2];
    if (!kind || !free(i) || glued(s[i - 1]) || next === undefined || /\s/.test(next) || next === d[0]) { i++; continue; }
    let close = -1;
    for (let j = s.indexOf(d, i + 3); j >= 0; j = s.indexOf(d, j + 1)) {
      if (s.slice(i + 2, j).includes('\n')) break;
      if (free(j) && !/\s/.test(s[j - 1]) && s[j - 1] !== d[0] && !glued(s[j + 2])) { close = j; break; }
    }
    if (close < 0) { i++; continue; }
    out.push({ open: i, close, kind });
    i = close + 2;
  }
  return out;
}

/** The Lead's words with its highlight marks taken out, for plain text: the status bar, a notification, a tooltip. */
export function stripLeadMarks(s: string): string {
  const cut = new Set(leadMarks(s).flatMap((m) => [m.open, m.open + 1, m.close, m.close + 1]));
  if (!cut.size) return s;
  let out = '';
  for (let i = 0; i < s.length; i++) if (!cut.has(i)) out += s[i];
  return out;
}

// ── The shared surface switch (`~/.agents/lead/surface.json`) ──

export type LeadSurface = 'bubble' | 'docked';

function leadDir(home: string = os.homedir()): string {
  return path.join(home, '.agents', 'lead');
}

function surfacePath(home: string = os.homedir()): string {
  return path.join(leadDir(home), 'surface.json');
}

export function parseSurface(text: string): LeadSurface | null {
  try {
    const v: unknown = JSON.parse(text);
    return obj(v) && (v.surface === 'bubble' || v.surface === 'docked') ? v.surface : null;
  } catch { return null; }
}

/** What the file says: a surface, `absent` (no file, or no folder), or `invalid` (unreadable or malformed). */
export function readSurfaceFile(home: string = os.homedir()): LeadSurface | 'absent' | 'invalid' {
  let text: string;
  try { text = fs.readFileSync(surfacePath(home), 'utf8'); } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT' || (e as NodeJS.ErrnoException).code === 'ENOTDIR' ? 'absent' : 'invalid';
  }
  return parseSurface(text) ?? 'invalid';
}

/**
 * The next surface given what was last known: FastWispr writes "bubble" when its
 * Lead mode is on; no file means the extension is the Lead's surface; a file
 * caught half-written or malformed keeps the last known value.
 */
function nextSurface(read: LeadSurface | 'absent' | 'invalid', last: LeadSurface): LeadSurface {
  return read === 'absent' ? 'docked' : read === 'invalid' ? last : read;
}

export function readSurface(home: string = os.homedir()): LeadSurface {
  return nextSurface(readSurfaceFile(home), 'docked');
}

/** Write the switch atomically, so the other client never reads half a file. */
export function writeSurface(surface: LeadSurface, home: string = os.homedir()): void {
  const file = surfacePath(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ surface }) + '\n');
  fs.renameSync(tmp, file);
}

/**
 * Watch the switch without creating anything: `onChange` gets the surface each
 * time it differs from the last one seen. Three sources feed one `sync`, because
 * no single one is reliable on every platform:
 * - a watcher on ~/.agents/lead, while it exists;
 * - a watcher on ~/.agents, for the lead folder appearing or going away (on
 *   macOS, FSEvents may say nothing to a watcher whose own folder is deleted, and
 *   a watcher does not follow a folder recreated at the same path);
 * - an unref'd read every `pollMs` (default 2 s), since FSEvents can coalesce or
 *   drop events. surface.json is a few bytes; the read is the comparison.
 * Each `sync` re-arms whichever watcher no longer matches what is on disk.
 */
export function watchSurface(onChange: (s: LeadSurface) => void, home: string = os.homedir(), opts: { pollMs?: number } = {}): { dispose(): void } {
  const dir = leadDir(home);
  const parent = path.dirname(dir);
  let last = readSurface(home);
  let dirWatcher: fs.FSWatcher | undefined;
  let parentWatcher: fs.FSWatcher | undefined;
  let disposed = false;
  const check = () => { const now = nextSurface(readSurfaceFile(home), last); if (now !== last) { last = now; onChange(now); } };
  const watch = (target: string): fs.FSWatcher | undefined => {
    try {
      const w = fs.watch(target, () => sync());
      // A broken watcher is dropped; the next sync (at the latest the poll) re-arms it.
      w.on('error', () => { w.close(); if (dirWatcher === w) dirWatcher = undefined; if (parentWatcher === w) parentWatcher = undefined; });
      return w;
    } catch { return undefined; }
  };
  let dirIno: number | undefined;
  function sync(): void {
    if (disposed) return;
    let ino: number | undefined;
    try { ino = fs.statSync(dir).ino; } catch { ino = undefined; }
    // The folder went away, or was recreated (a new inode): the old watcher is stale.
    if (ino !== dirIno) { dirWatcher?.close(); dirWatcher = undefined; dirIno = ino; }
    if (ino !== undefined && !dirWatcher) dirWatcher = watch(dir);
    if (!parentWatcher && fs.existsSync(parent)) parentWatcher = watch(parent);
    check();
  }
  const timer = setInterval(sync, opts.pollMs ?? 2_000);
  timer.unref?.();
  sync();
  return {
    dispose: () => {
      disposed = true;
      clearInterval(timer);
      dirWatcher?.close();
      parentWatcher?.close();
      dirWatcher = parentWatcher = undefined;
    },
  };
}

/** agents-cli's own writes that change what the Lead tab shows: a finished turn (one it ran on
 *  its own included), its host starting or stopping, the project's mode and what it did in Auto.
 *  Every JSON or NDJSON file of the project, so a new record needs no release here; never the
 *  host's log, socket or lock, which change on every turn, nor a temp file mid-write. */
const LEAD_TAB_FILE = /^[\w.-]+\.(?:nd)?json(?:\.\d+)?$/;

/** True for exactly one caller per key, across every window of this machine: an exclusive create of the
 *  key's file in `dir` (the extension's global storage), so two windows never both tell one ask. Keeps the
 *  newest `keep` keys. */
export function claimOnce(dir: string, key: string, keep = 500): boolean {
  fs.mkdirSync(dir, { recursive: true });
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  const file = path.join(dir, `${h.toString(36)}-${key.length}`);
  try { fs.closeSync(fs.openSync(file, 'wx')); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw e;
  }
  const names = fs.readdirSync(dir);
  if (names.length > keep) {
    const byAge = names.map((n) => { try { return { n, t: fs.statSync(path.join(dir, n)).mtimeMs }; } catch { return { n, t: 0 }; } }).sort((a, b) => a.t - b.t);
    for (const { n } of byAge.slice(0, names.length - keep)) fs.rmSync(path.join(dir, n), { force: true });
  }
  return true;
}

/** Whether the Lead ever ran for `project` here: its folder exists. Nothing reads a Lead that never ran. */
export function leadRan(project: string, home: string = os.homedir()): boolean {
  return fs.existsSync(path.join(leadDir(home), project));
}

/** What the tab's files of `dir` are now (name, size, mtime), so a change is a different string. */
function leadFilesSig(dir: string): string {
  let names: string[];
  let ino: number;
  try { ino = fs.statSync(dir).ino; names = fs.readdirSync(dir); } catch { return ''; }
  // The folder's own inode leads, so its appearing (empty) or being recreated is a change too.
  return `${ino}#` + names.filter((n) => LEAD_TAB_FILE.test(n)).sort().map((n) => {
    try { const st = fs.statSync(path.join(dir, n)); return `${n}:${st.size}:${st.mtimeMs}`; } catch { return n; }
  }).join('|');
}

/**
 * Calls `onChange` (at most once per `settleMs`) when agents-cli writes the project's Lead
 * history, host, mode or Auto record, so the tab reads `history|status` again without a ⟳.
 * Like `watchSurface`, three sources feed one `sync` that compares the files themselves, since
 * no event alone is reliable: on macOS FSEvents delays and coalesces, a watcher on a folder that
 * did not exist yet never fires, and an event may come with no file name.
 * - a watcher on the nearest of the project's folder, ~/.agents/lead and ~/.agents that exists, so
 *   a Lead that first runs after the window opened is seen, moved inward as folders appear;
 * - an unref'd stat of the folder's few JSON files every `pollMs` (default 2 s). It reads nothing
 *   and fires only when a file changed, so the tab still reads only when agents-cli wrote.
 * Nothing here creates a folder.
 */
export function watchLeadHistory(project: string, onChange: () => void, home: string = os.homedir(), settleMs = 300, opts: { pollMs?: number } = {}): { dispose(): void } {
  const root = leadDir(home);
  const dir = path.join(root, project);
  const watchers = new Map<string, { w: fs.FSWatcher; ino: number }>();
  let settle: NodeJS.Timeout | undefined;
  let disposed = false;
  let last = leadFilesSig(dir);
  const ino = (p: string): number | undefined => { try { return fs.statSync(p).ino; } catch { return undefined; } };
  function sync(): void {
    if (disposed) return;
    // Watch only the nearest folder that exists: the project's, else the Lead root, else ~/.agents.
    const want = [dir, root, path.dirname(root)].find((t) => ino(t) !== undefined);
    for (const [t, had] of watchers) if (t !== want || had.ino !== ino(t)) { had.w.close(); watchers.delete(t); }
    const at = want ? ino(want) : undefined;
    if (want && at !== undefined && !watchers.has(want)) {
      try {
        const w = fs.watch(want, () => sync());
        w.on('error', () => { w.close(); if (watchers.get(want)?.w === w) watchers.delete(want); });
        watchers.set(want, { w, ino: at });
      } catch { /* the poll covers a folder that cannot be watched */ }
    }
    const sig = leadFilesSig(dir);
    if (sig === last) return;
    last = sig;
    if (settle) clearTimeout(settle);
    settle = setTimeout(onChange, settleMs);
  }
  const timer = setInterval(sync, opts.pollMs ?? 2_000);
  timer.unref?.();
  sync();
  return {
    dispose: () => {
      disposed = true;
      clearInterval(timer);
      if (settle) clearTimeout(settle);
      for (const { w } of watchers.values()) w.close();
      watchers.clear();
    },
  };
}

// ── The process boundary ──

export interface LeadRunOptions {
  /** The `agents` binary; the shared resolver by default. Tests pass the stub. */
  resolveBin?: () => Promise<string>;
  cwd?: string;
  /** End a turn that prints nothing for this long (default 120 s). */
  idleMs?: number;
  /** End a turn that runs longer than this, output or not (default 15 min). */
  maxMs?: number;
}

export interface LeadRun { child: ChildProcess; exited: Promise<number | null>; kill(reason: string): void }

const LEAD_IDLE_MS = 120_000;
const LEAD_MAX_MS = 15 * 60_000;

function spawnLead(bin: string, args: string[], cwd: string | undefined): ChildProcess {
  return spawn(bin, ['lead', ...args], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd,
    windowsHide: true,
    env: { ...process.env, PATH: `${bootstrapPath(bin)}:${process.env.PATH ?? ''}` },
  });
}

/** A CLI without the `lead` noun is an upgrade error, said as one. */
function upgradeHint(why: string): string {
  return /unknown command|no such command|invalid choice|unknown subcommand/i.test(why) ? `This agents CLI has no \`agents lead\`. Upgrade agents-cli. (${why})` : why;
}

const secsText = (ms: number) => ms >= 60_000 ? `${Math.round(ms / 60_000)} min` : `${Math.round(ms / 1000)} s`;

/**
 * Spawn one `agents lead <args>` and hand each contract event to `onEvent`. A
 * process that ends without `done` or `error` is reported as an `error` event
 * carrying its stderr; one silent for `idleMs`, or running past `maxMs`, is
 * killed and reported the same way, so a turn never hangs.
 */
async function runLeadStream(args: string[], onEvent: (e: LeadEvent) => void, opts: LeadRunOptions = {}): Promise<LeadRun> {
  const bin = await (opts.resolveBin ?? resolveAgentsBin)();
  const child = spawnLead(bin, args, opts.cwd);
  const idleMs = opts.idleMs ?? LEAD_IDLE_MS;
  let ended = false;
  let stderr = '';
  let killedFor: string | undefined;
  const kill = (reason: string) => {
    if (killedFor || child.exitCode !== null || child.signalCode !== null) return;
    killedFor = reason;
    child.kill('SIGTERM');
  };
  let idle = setTimeout(() => kill(`The Lead printed nothing for ${secsText(idleMs)}; this turn was stopped.`), idleMs);
  const cap = setTimeout(() => kill(`The turn ran past ${secsText(opts.maxMs ?? LEAD_MAX_MS)}; it was stopped.`), opts.maxMs ?? LEAD_MAX_MS);
  const touch = () => { clearTimeout(idle); idle = setTimeout(() => kill(`The Lead printed nothing for ${secsText(idleMs)}; this turn was stopped.`), idleMs); };
  child.stdout?.on('data', touch);
  child.stderr?.on('data', (d: Buffer) => { touch(); stderr = (stderr + d.toString()).slice(-4000); });
  // readline joins a line split across chunks before it is parsed.
  const rl = createInterface({ input: child.stdout! });
  rl.on('line', (line) => {
    if (ended) return;
    const e = parseLeadLine(line);
    if (!e) return;
    if (e.type === 'done' || e.type === 'error') ended = true;
    onEvent(e);
  });
  const lineDone = new Promise<void>((resolve) => rl.on('close', resolve));
  const exited = new Promise<number | null>((resolve) => {
    let spawnError: Error | undefined;
    child.on('error', (err) => { spawnError = err; });
    child.on('close', async (code, signal) => {
      clearTimeout(idle);
      clearTimeout(cap);
      await lineDone;
      if (!ended) {
        ended = true;
        const last = stderr.trim().split('\n').filter(Boolean).pop();
        const why = killedFor ?? spawnError?.message ?? last ?? `agents lead ${args[0]} ${signal ? `was killed (${signal})` : `exited ${code}`} without an answer`;
        onEvent({ type: 'error', message: upgradeHint(why) });
      }
      resolve(spawnError ? -1 : code);
    });
  });
  return { child, exited, kill };
}

/** `agents lead <args>` that prints one JSON document (history, status). */
async function runLeadJson(args: string[], opts: LeadRunOptions): Promise<string> {
  const bin = await (opts.resolveBin ?? resolveAgentsBin)();
  const child = spawnLead(bin, args, opts.cwd);
  let stdout = '';
  let stderr = '';
  child.stdout?.on('data', (d: Buffer) => { stdout += d.toString(); });
  child.stderr?.on('data', (d: Buffer) => { stderr = (stderr + d.toString()).slice(-4000); });
  const timer = setTimeout(() => child.kill('SIGTERM'), 30_000);
  return new Promise((resolve, reject) => {
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) { resolve(stdout); return; }
      // With --json agents-cli prints its refusal on stdout (`{"type":"error","reason","message"}`).
      // `lead review` refuses as `{"started":false,"reason":"failed","error"|"message"}`.
      const said = stdout.trim().split('\n').map(jsonObject).map((o) => (o?.type === 'error' || o?.started === false ? refusalText(o) : undefined)).find(Boolean);
      reject(new Error(said ?? upgradeHint(stderr.trim().split('\n').filter(Boolean).pop() || `agents lead ${args[0]} exited ${code ?? 'on a signal'}`)));
    });
  });
}

/** The words of a refusal agents-cli printed as JSON: its `message`, else its `error`. */
function refusalText(o: Record<string, unknown> | undefined): string | undefined {
  return str(o?.message) && o.message ? o.message : str(o?.error) && o.error ? o.error : undefined;
}

function jsonObject(out: string): Record<string, unknown> | undefined {
  try { const v: unknown = JSON.parse(out.trim()); return obj(v) ? v : undefined; } catch { return undefined; }
}

// ── The client: one per window ──

export interface LeadSnapshot {
  project: string | undefined;
  busy: boolean;
  current: LeadTurn | undefined;
  /** Turns finished in this window, oldest first. */
  turns: LeadTurn[];
  last: { summary: string; at: number } | undefined;
  session?: string;
  engine?: LeadEngine;
}

export class LeadClient {
  private current: LeadTurn | undefined;
  private finished: LeadTurn[] = [];
  private last: { summary: string; at: number } | undefined;
  private session: string | undefined;
  private engine: LeadEngine | undefined;
  private project: string | undefined;
  private running: LeadRun | undefined;
  private listeners = new Set<(s: LeadSnapshot) => void>();
  private openers = new Set<(r: LeadRef) => void>();

  constructor(private readonly opts: LeadRunOptions & { now?: () => number } = {}) {}

  private now(): number { return (this.opts.now ?? Date.now)(); }

  onChange(fn: (s: LeadSnapshot) => void): { dispose(): void } {
    this.listeners.add(fn);
    return { dispose: () => this.listeners.delete(fn) };
  }

  snapshot(): LeadSnapshot {
    return { project: this.project, busy: this.busy, current: this.current, turns: [...this.finished], last: this.last, session: this.session, engine: this.engine };
  }

  get busy(): boolean { return !!this.current && !this.current.finished; }

  private emit(): void { const s = this.snapshot(); for (const fn of this.listeners) fn(s); }

  /** Seed the last summary from history, unless this window has a newer one. */
  noteSummary(summary: string, at: number): void {
    if (!summary || (this.last && this.last.at >= at)) return;
    this.last = { summary, at };
    this.emit();
  }

  /** `agents lead ask --project <p> [--voice <secs>] [--context <json>] [--speak] --json <text>`; resolves when the turn ends. */
  async ask(project: string, text: string, opts: LeadAskOptions = {}): Promise<LeadTurn> {
    if (this.busy) throw new Error('The Lead is still working on the last turn.');
    return this.run(project, newTurn(text, this.now(), opts.voiceSecs), leadAskArgs(project, text, opts));
  }

  /** Every open Confirm of one turn, one `agents lead confirm` after another; stops at the first that fails. */
  async confirmAll(tokens: readonly string[]): Promise<void> {
    for (const token of tokens) {
      if (!this.hasOpenConfirm(token)) continue;
      const done = await this.confirm(token);
      if (done.error) return;
    }
  }

  /** `agents lead confirm <token> [--text …|--skip] --json`: runs (or drops) the gated action as its own turn. */
  async confirm(token: string, choice: ConfirmChoice = {}): Promise<LeadTurn> {
    if (this.busy) throw new Error('The Lead is still working on the last turn.');
    const row = [this.current, ...this.finished].flatMap((t) => t?.confirms ?? []).find((c) => c.token === token);
    if (row) row.state = 'running';
    const turn = newTurn('', this.now());
    turn.project = this.project;
    const args = ['confirm', token, ...(choice.text !== undefined ? ['--text', choice.text] : []), ...(choice.skip ? ['--skip'] : []), '--json'];
    const done = await this.run(this.project, turn, args);
    if (row) {
      const refused = !!done.error && choice.text !== undefined && done.tools.length === 0;
      row.state = refused ? 'open' : done.error ? 'failed' : choice.skip ? 'skipped' : 'done';
      row.refusedEdit = refused ? choice.text : undefined;
      if (done.error) row.message = done.error;
      else if (choice.text !== undefined) row.detail = row.action === 'send' ? `${SEND_LABEL}${choice.text}` : choice.text;
    }
    this.emit();
    return done;
  }

  private async run(project: string | undefined, turn: LeadTurn, args: string[]): Promise<LeadTurn> {
    if (this.current?.finished) this.finished.push(this.current);
    this.current = turn;
    if (project) { this.project = project; turn.project = project; }
    this.emit();
    try {
      this.running = await runLeadStream(args, (e) => {
        applyLeadEvent(turn, e, this.now());
        if (e.type === 'turn') { if (e.session) this.session = e.session; this.engine = e.engine; }
        if (e.type === 'open') for (const fn of this.openers) fn(e.ref);
        if (e.type === 'done' && e.summary) this.last = { summary: e.summary, at: this.now() };
        this.emit();
      }, this.opts);
      await this.running.exited;
    } catch (err) {
      applyLeadEvent(turn, { type: 'error', message: err instanceof Error ? err.message : String(err) }, this.now());
      this.emit();
    } finally {
      this.running = undefined;
    }
    return turn;
  }

  /** The Lead asked to open a session, PR or ticket on the owner's screen. */
  onOpen(fn: (r: LeadRef) => void): { dispose(): void } {
    this.openers.add(fn);
    return { dispose: () => { this.openers.delete(fn); } };
  }

  history(project: string, limit = 50): Promise<LeadHistoryTurn[]> {
    return runLeadJson(['history', '--project', project, '--limit', String(limit), '--json'], this.opts).then(parseLeadHistory);
  }

  status(project: string): Promise<LeadStatus | null> {
    return runLeadJson(['status', '--project', project, '--json'], this.opts).then((out) => parseLeadStatus(out, project));
  }

  /** `agents lead mode <ask|auto> --project <p> --json`: the mode agents-cli now holds for the project. */
  async setMode(project: string, mode: LeadMode): Promise<LeadMode> {
    const out = await runLeadJson(['mode', mode, '--project', project, '--json'], this.opts);
    const v = jsonObject(out);
    if (v?.mode !== 'ask' && v?.mode !== 'auto') throw new Error('agents lead mode answered without a mode. Upgrade agents-cli.');
    return v.mode;
  }

  /** `agents lead confirm <token> --cancel --json`: Undo on an action the Lead would take on its own. */
  async cancelAuto(token: string): Promise<void> {
    await runLeadJson(['confirm', token, '--cancel', '--json'], this.opts);
  }

  /** `agents lead review --key <attention key> --project <p> --json`: start a reviewer on a review ask.
   *  `running` when agents-cli already has one running for it, so a second click never starts two. */
  async review(project: string, key: string): Promise<'started' | 'running'> {
    const v = jsonObject(await runLeadJson(['review', '--key', key, '--project', project, '--json'], this.opts));
    if (v?.started === true) return 'started';
    if (v?.started === false && v.reason === 'already-running') return 'running';
    throw new Error(refusalText(v) ?? 'agents lead review did not start a reviewer.');
  }

  /** Window teardown: SIGTERM an unfinished `ask`/`confirm` child. The Lead's own process is agents-cli's and runs on. */
  dispose(): void {
    this.listeners.clear();
    this.running?.kill('The window closed while the Lead was answering.');
  }

  /** True when `token` is an open Confirm row of a turn this client knows. */
  hasOpenConfirm(token: string): boolean {
    return [this.current, ...this.finished].some((t) => t?.confirms.some((c) => c.token === token && c.state === 'open'));
  }
}
