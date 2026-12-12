// The overview's subagent lines (approved prototype, 2026-12-12, option A: subagents only): under
// the step the agent is on now, one line per subagent of this turn, its state as the cards' dot,
// its description and its age. A click opens what it said, newest first, then what it was asked.
import { escapeHtml } from '../shared/sessionCards';
import { ageWords, agoWords, relTime } from '../shared/sessionState';
import type { SubagentMessage } from './remoteSessions';

/** A subagent as the stream row carries it (agents-cli `subagents[]`); every field may be missing. */
export interface SubagentLike {
  id?: string;
  agentType?: string;
  description?: string;
  status?: 'running' | 'done' | 'failed';
  startedAtMs?: number;
  endedAtMs?: number;
  prompt?: string;
  resultExcerpt?: string;
  messages?: readonly SubagentMessage[];
}

const LOOK = { running: 'working', done: 'met', failed: 'stuck' } as const;
const WORD = { running: 'Running', done: 'Done', failed: 'Failed' } as const;

/** The subagents of the current turn, in the order they started: every one started after your
 *  last message, and any still running from before it. */
export function currentSubagents(subs: readonly SubagentLike[] | undefined, lastUserAtMs: number): SubagentLike[] {
  return (subs ?? [])
    .filter((x) => x.id && (x.status === 'running' || (x.startedAtMs ?? 0) > lastUserAtMs))
    .sort((a, b) => (a.startedAtMs ?? 0) - (b.startedAtMs ?? 0));
}

function row(cls: string, mark: string, body: string, at: number | undefined, now: number): string {
  const age = at ? `<span class="ag" title="${escapeHtml(relTime(at, now))}">${ageWords(at, now)}</span>` : '<span class="ag"></span>';
  return `<li${cls ? ` class="${cls}"` : ''}><span class="w">${mark}</span><span class="fc-at">${body}</span>${age}</li>`;
}

/** A report leads with its first sentence in bold, as the prototype read "Verdict: NON-BLOCKING." */
function reportBody(text: string): string {
  const m = /^(.{1,140}?[.!?])(\s|$)/s.exec(text);
  return m ? `<b>${escapeHtml(m[1]!)}</b>${escapeHtml(text.slice(m[1]!.length))}` : escapeHtml(text);
}

/** What one subagent said, newest first, then what it was asked (›). An older agents-cli
 *  without `messages`, or with none it could keep, shows its result excerpt as the one thing it said. */
function history(x: SubagentLike, now: number): string {
  const said: SubagentMessage[] = x.messages?.length
    ? [...x.messages]
    : x.resultExcerpt ? [{ atMs: x.endedAtMs ?? x.startedAtMs ?? 0, kind: x.status === 'running' ? 'said' : 'report', text: x.resultExcerpt }] : [];
  const rows = said.reverse().map((m) => row(m.kind === 'said' ? '' : m.kind, '·', m.kind === 'report' ? reportBody(m.text) : escapeHtml(m.text), m.atMs, now));
  if (x.prompt) rows.push(row('asked-it', '›', escapeHtml(x.prompt), x.startedAtMs, now));
  return rows.join('');
}

/** The lines, or '' with none. Each `.fc-sa` is keyed by its id (`data-sa`); the page opens it
 *  on a click and keeps it open through a redraw. */
export function renderSubagents(subs: readonly SubagentLike[] | undefined, lastUserAtMs: number, now: number): string {
  return currentSubagents(subs, lastUserAtMs).map((x) => {
    const status = x.status ?? 'done';
    const at = status === 'running' ? x.startedAtMs : x.endedAtMs ?? x.startedAtMs;
    const age = !at ? '' : status === 'running' ? agoWords(Math.max(0, now - at)) : ageWords(at, now);
    const ran = x.startedAtMs && x.endedAtMs ? `, ran ${agoWords(x.endedAtMs - x.startedAtMs)}` : '';
    const tip = [x.agentType, `${WORD[status]}${at ? ` · ${status === 'running' ? 'started' : 'ended'} ${relTime(at, now)}` : ''}${ran}`].filter(Boolean).join(' · ');
    const rows = history(x, now);
    const open = rows ? ' role="button" tabindex="0" aria-expanded="false"' : '';
    const desc = x.description || x.agentType || 'Subagent';
    return `<div class="fc-sa" data-sa="${escapeHtml(x.id!)}"><div class="fc-sal"${open} title="${escapeHtml(tip)}">`
      + `<span class="pill st-${LOOK[status]} solo" role="img" aria-label="${WORD[status]}"><i></i></span>`
      + `<span class="d">${escapeHtml(desc)}</span><span class="ag">${age}</span></div>`
      + (rows ? `<ol class="fc-sah">${rows}</ol>` : '') + '</div>';
  }).join('');
}
