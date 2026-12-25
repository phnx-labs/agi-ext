// The two pages the session panels draw from one set of rows: the right sidebar's overview
// (when a tab is in front or a Home card is peeked) followed by the AGI sidebar's list. Tests
// that check the front card and the list together read them as one string.

import { renderOverview, renderSessions, type SessionLike, type SessionListOptions } from '../core/projectPanel';

export function bothPanels(rows: SessionLike[], now: number, opts: SessionListOptions): string {
  return (!opts.board && (opts.frontId || opts.peek) ? renderOverview(rows, now, opts) : '') + renderSessions(rows, now, opts);
}

/** The pages as they look before the pointer rests on a card: without each listed card's grown
 *  part (Settings › Hover a card), which stays hidden until then. */
export function atRest(html: string): string {
  let out = '', at = 0;
  for (let i = html.indexOf('<div class="gx">'); i >= 0; i = html.indexOf('<div class="gx">', at)) {
    out += html.slice(at, i);
    let depth = 0, j = i;
    do {
      const open = html.indexOf('<div', j), close = html.indexOf('</div>', j);
      if (open >= 0 && open < close) { depth++; j = open + 4; } else { depth--; j = close + 6; }
    } while (depth > 0);
    at = j;
  }
  return out + html.slice(at);
}
