// The two pages the session panels draw from one set of rows: the right sidebar's overview
// (when a tab is in front or a Home card is peeked) followed by the AGI sidebar's list. Tests
// that check the front card and the list together read them as one string.

import { renderOverview, renderSessions, type SessionLike, type SessionListOptions } from '../core/projectPanel';

export function bothPanels(rows: SessionLike[], now: number, opts: SessionListOptions): string {
  return (!opts.board && (opts.frontId || opts.peek) ? renderOverview(rows, now, opts) : '') + renderSessions(rows, now, opts);
}
