// The selected session: the LAST of { the front agent tab's session, a session clicked in
// the Project panel }. The panel draws its selected rail from it. Presentation state only:
// module-local, never persisted. It is stored rather than recomputed so a redraw triggered by
// something else (a stream fact) cannot snap the selection back to the front tab after you
// picked a different session.

import * as terminals from './terminals.vscode';
import { frontTerminal } from './frontTab.vscode';

interface Subject {
  sessionId: string;
  /** Stable editor-terminal identity for a terminal-origin subject. */
  terminalId?: string;
  /** Owning device for a Project subject; '' when the row is on this machine. */
  host?: string;
  source: 'terminal' | 'project';
}

let subject: Subject | undefined;

/** The agent terminal in the front tab, when it is an agent tab; a shell (SH, until an
 *  agent is adopted into it) is not one. */
function activeAgentEntry(): terminals.EditorTerminal | undefined {
  const active = frontTerminal();
  if (!active) return undefined;
  const entry = terminals.getByTerminal(active);
  return entry?.agentConfig && entry.agentConfig.prefix !== 'sh' ? entry : undefined;
}

/** The stored subject while it still resolves (a live tab, or any clicked session), else the
 *  front agent tab. `entry` is undefined for a session with no tab here. */
function resolveSubject(): { sessionId: string; entry?: terminals.EditorTerminal; host?: string; source: 'terminal' | 'project' } | undefined {
  if (subject?.source === 'terminal') {
    const entry = subject.terminalId ? terminals.getById(subject.terminalId) : undefined;
    if (entry?.agentConfig) return { sessionId: entry.sessionId ?? '', entry, source: 'terminal' };
    // Its exact tab is gone: fall through to what is in front now, never to another tab
    // that happens to carry the same session id.
    subject = undefined;
  } else if (subject) {
    const id = subject.sessionId;
    const entry = terminals.getAllTerminals().find((e) => e.agentConfig && e.sessionId === id);
    return { sessionId: id, entry, ...(subject.host ? { host: subject.host } : {}), source: 'project' };
  }
  const entry = activeAgentEntry();
  return entry ? { sessionId: entry.sessionId ?? '', entry, source: 'terminal' } : undefined;
}

/** A session clicked in the Project panel becomes the subject. */
export function setSubjectFromProject(sessionId: string, host?: string): void {
  const id = (sessionId || '').trim();
  if (id) subject = { sessionId: id, source: 'project', ...(host ? { host } : {}) };
}

/** The front tab's session becomes the subject (the Project panel calls this before it
 *  redraws, so its selection never lags the tab). A tab with no session id yet (Codex, Grok)
 *  still takes it: the subject is the tab, and its id is read when it lands. A shell in front
 *  clears it. */
export function followFrontTerminal(): void {
  const entry = activeAgentEntry();
  if (entry) subject = { sessionId: entry.sessionId ?? '', terminalId: entry.id, source: 'terminal' };
  else if (frontTerminal()) subject = undefined;
}

/** Forget the subject (the reset point for tests). */
export function clearSubject(): void {
  subject = undefined;
}

/** The selected session after last-wins resolution; undefined when nothing is in front and
 *  nothing was clicked. */
export function currentSubject(): { sessionId: string; host?: string; source: 'terminal' | 'project'; hasTerminal: boolean } | undefined {
  const s = resolveSubject();
  return s ? { sessionId: s.sessionId, ...(s.host ? { host: s.host } : {}), source: s.source, hasTerminal: !!s.entry } : undefined;
}
