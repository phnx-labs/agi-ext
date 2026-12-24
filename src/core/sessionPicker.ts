// "Agents: Resume Session…": the window's project sessions as picker rows, and the
// one notification every resume surface (picker, side panel ↻) shows
// for the answer `agents.resumeSession` gives. Pure; the vscode glue is
// src/vscode/resumeSession.vscode.ts.
//
// Rows come from the session stream already in the presentation store, scoped by
// the CLI's own `confirmedProject` (the Project sidebar's list, `projectSessions`).
// A row is usable with only its id, title, machine and last activity: a field the
// row does not carry is left out, never filled in.

import { preferLive, projectSessions, streamTitle, type ProjectFallback, type SessionLike } from './projectPanel';
import type { SpawnAckStatus } from './spawn';
import { agentWords, firstLineOf, latestUserText } from '../shared/sessionText';
import { ageWords } from '../shared/sessionState';

/** The stream-row fields the picker reads (RemoteSession satisfies it). */
export interface PickerRow {
  sessionId: string;
  host: string;
  title?: string;
  label?: string;
  topic?: string;
  lastActivityMs: number;
  confirmedProject: string | null;
  /** Where it runs, for the repository-path stopgap (`projectSessions`). */
  cwd?: string;
  state?: string;
  phase?: SessionLike['phase'];
  liveStatus?: string;
  userTurns?: Array<{ text: string }>;
  request?: { text?: string; headline?: string };
  firstUserMessage?: string;
  lastResponse?: string;
  tail?: string[];
  timeline?: { steps: Array<{ text: string; source: string }> };
}

export interface ResumeItem {
  sessionId: string;
  host: string;
  title: string;
  /** Machine name to show; this machine's own name for a local row. */
  machine: string;
  /** Your last message; '' when the row has none. */
  you: string;
  /** The agent's last line; '' when the row has none. */
  agent: string;
  lastActivityMs: number;
  /** A tab in this window already shows the session. */
  open: boolean;
}

/** The sessions of these projects (every project a window folder belongs to),
 *  newest first, as picker items. */
export function resumeItems(
  rows: PickerRow[],
  projects: readonly string[],
  opts: { localHost: string; localName: string; isOpen(sessionId: string): boolean; fallback?: ReadonlyMap<string, ProjectFallback> },
): ResumeItem[] {
  const live = preferLive(rows);
  // The same repository-path stopgap as the Project panel, so both list the same sessions.
  const scoped = [...new Map(projects.flatMap((project) => projectSessions(live, project, opts.fallback?.get(project))).map((r) => [`${r.sessionId}@${r.host}`, r])).values()].sort((a, b) => b.lastActivityMs - a.lastActivityMs);
  return scoped.map((r) => ({
    sessionId: r.sessionId,
    host: r.host,
    title: streamTitle(r) || r.sessionId.slice(0, 8),
    machine: r.host === opts.localHost ? opts.localName : r.host,
    you: firstLineOf(latestUserText({ userTurns: r.userTurns, latestRequest: r.request?.text, firstUserMessage: r.firstUserMessage })),
    agent: firstLineOf(agentWords([r.lastResponse, r.tail?.[r.tail.length - 1]], r.timeline)),
    lastActivityMs: r.lastActivityMs,
    open: opts.isOpen(r.sessionId),
  }));
}

/** "now", "12m ago", "3h ago", "2d ago"; '' when unknown. */
export function ago(ms: number, now: number): string {
  const age = ageWords(ms, now);
  return age && age !== 'now' ? `${age} ago` : age;
}

/** The QuickPick row: title, then machine · age · OPEN, then your and the agent's lines.
 *  VS Code matches typing against the label and the detail, so title and messages filter. */
export function pickRow(item: ResumeItem, now: number): { label: string; description: string; detail: string } {
  const description = [item.machine, ago(item.lastActivityMs, now), item.open ? 'OPEN' : ''].filter(Boolean).join(' · ');
  const detail = [item.you && `You › ${item.you}`, item.agent && `Agent › ${item.agent}`].filter(Boolean).join('   ');
  return { label: item.title, description, detail };
}

/** What `agents.resumeSession` answered. */
export interface ResumeAnswer {
  status: SpawnAckStatus;
  terminalId: string | null;
  reason: string | null;
}

/** The notification for a resume, or null when its tab is in this window and so already
 *  on screen: a tab here (`terminalId`), or the window the CLI's last line names
 *  (`→ VSCodium window "agents", new tab …`) when that is this one (`here`). A focus or open
 *  anywhere else names that window, or the click would look like it did nothing. A failure
 *  is always an error. */
export function resumeNotice(
  answer: ResumeAnswer,
  session: { title: string; machine: string },
  here: string | undefined,
): { level: 'info' | 'error'; text: string } | null {
  const name = `"${session.title}"${session.machine ? ` (${session.machine})` : ''}`;
  if (answer.status === 'focused-existing' || answer.status === 'opened') {
    const where = windowIn(answer.reason);
    if (answer.terminalId || (where && where === here)) return null;
    const verb = answer.status === 'opened' ? 'Opened' : 'Focused';
    return { level: 'info', text: `${verb} ${name}${where ? ` in ${where}` : ''}.` };
  }
  if (answer.status === 'wrong-window') {
    return { level: 'error', text: `Could not resume ${name}: ${answer.reason || 'the request reached a window that does not hold its project'}` };
  }
  return { level: 'error', text: `Could not resume ${name}: ${answer.reason || 'no reason given'}` };
}

function windowIn(reason: string | null): string | null {
  return reason?.match(/window "([^"]+)"/)?.[1] ?? null;
}
