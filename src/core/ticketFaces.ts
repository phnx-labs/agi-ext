// What a ticket tile shows beyond its ID: the title and state from a Linear read
// this window already made (the Issues list, or a ticket opened to read), and the
// priority the Issues list carried, which ranks the Lead tab's Your move. The
// session row carries only the ID, and a tile never reads Linear on its own, so
// a ticket nobody has read yet shows its ID alone.

import type { TicketGroup } from './projectPanel';

export interface TicketFace {
  id: string;
  title?: string;
  state?: string;
  /** Linear's priority (1 urgent … 4 low, 0 none), known once the Issues read listed it. */
  priority?: number;
}

const faces = new Map<string, { title: string; state: string; priority?: number }>();

function remember(id: string, title: string, state: string, priority?: number): boolean {
  const was = faces.get(id);
  const p = priority ?? was?.priority;
  if (was && was.title === title && was.state === state && was.priority === p) return false;
  faces.set(id, { title, state, ...(p !== undefined ? { priority: p } : {}) });
  return true;
}

/** Record every ticket in an Issues read; true when a tile would change. */
export function rememberTicketGroups(groups: TicketGroup[]): boolean {
  let changed = false;
  for (const g of groups) for (const t of g.tickets) if (remember(t.identifier, t.title, g.state, t.priority)) changed = true;
  return changed;
}

/** Record one ticket read in full; true when a tile would change. */
export function rememberTicket(t: { identifier: string; title: string; state: string }): boolean {
  return remember(t.identifier, t.title, t.state);
}

export function ticketFace(id: string): TicketFace {
  const f = faces.get(id);
  return f ? { id, title: f.title, state: f.state, ...(f.priority !== undefined ? { priority: f.priority } : {}) } : { id };
}
