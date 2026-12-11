// The overview's activity bar (Settings > Activity bar on the overview, off by default): the
// session's tool calls over time, red at the foot where they failed or were blocked, your
// messages numbered under it and its subagents on a second row. A stretch of three or more
// empty buckets folds into one "18h 32m idle" gap so a long pause does not flatten the rest.

import { escapeHtml } from '../shared/sessionCards';

export interface ActivityHistogram {
  startMs: number;
  endMs: number;
  buckets: { tools: number; failed?: number; blocked?: number }[];
  userAtMs?: number[];
}

type Segment = { gap: true; from: number; to: number } | { gap: false; i: number };

function segments(h: ActivityHistogram): Segment[] {
  const empty = (i: number) => !h.buckets[i]!.tools && !h.buckets[i]!.failed && !h.buckets[i]!.blocked;
  const out: Segment[] = [];
  for (let i = 0; i < h.buckets.length;) {
    let j = i;
    while (j < h.buckets.length && empty(j)) j++;
    if (j - i >= 3) { out.push({ gap: true, from: i, to: j }); i = j; continue; }
    out.push({ gap: false, i });
    i++;
  }
  return out;
}

/** "18h 32m", "2d 4h", "7m". */
function compactDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const minutes = Math.max(1, Math.floor(ms / 60000));
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/** "today 3:54 PM", "yesterday 10:13 PM" or "Oct 1, 10:13 PM". */
function clockTime(ms: number, now: number): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const day = (t: number) => { const x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const diff = Math.round((day(now) - day(ms)) / 86400000);
  if (diff === 0) return `today ${time}`;
  if (diff === 1) return `yesterday ${time}`;
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

export function renderActivityBar(h: ActivityHistogram | undefined, o: { now: number; subagentsAtMs?: number[]; needsYou?: boolean }): string {
  if (!h || !h.buckets.length || !(h.endMs > h.startMs)) return '';
  const n = h.buckets.length;
  const bucketMs = (h.endMs - h.startMs) / n;
  const max = Math.max(1, ...h.buckets.map((b) => b.tools));
  const segs = segments(h);
  const units = segs.reduce((acc, s) => acc + (s.gap ? 3 : 1), 0);
  const leftOf: number[] = [];
  let u = 0;
  for (const s of segs) {
    if (s.gap) { for (let k = s.from; k < s.to; k++) leftOf[k] = (u + 1.5) / units * 100; u += 3; }
    else { leftOf[s.i] = (u + 0.5) / units * 100; u += 1; }
  }
  const bucketOf = (ms: number) => Math.max(0, Math.min(n - 1, Math.floor((ms - h.startMs) / bucketMs)));
  const bars = segs.map((s) => {
    if (s.gap) {
      const idle = compactDuration((s.to - s.from) * bucketMs);
      return `<div class="seek-gap" role="img" aria-label="${escapeHtml(`${idle} idle`)}">${escapeHtml(idle)}<br>idle</div>`;
    }
    const b = h.buckets[s.i]!;
    const height = b.tools ? Math.max(8, Math.round(b.tools / max * 100)) : 4;
    const tip = `${clockTime(h.startMs + (s.i + 0.5) * bucketMs, o.now)} · ${b.tools} tools${b.failed ? ` · ${b.failed} failed` : ''}${b.blocked ? ` · ${b.blocked} blocked` : ''}`;
    return `<span class="seek-bar${b.failed || b.blocked ? ' bad' : ''}" title="${escapeHtml(tip)}"><i style="height:${height}%"></i></span>`;
  }).join('');
  // Messages in one bucket share one mark, whose tooltip lists them all.
  const mark = (cls: string, bucket: number, label: string, tip: string) => `<span class="seek-mk ${cls}" role="img" aria-label="${escapeHtml(tip)}" title="${escapeHtml(tip)}" style="left:${leftOf[bucket]!.toFixed(2)}%">${escapeHtml(label)}</span>`;
  const group = (times: number[]) => {
    const by = new Map<number, number[]>();
    times.forEach((t, k) => { const b = bucketOf(t); by.set(b, [...(by.get(b) ?? []), k + 1]); });
    return by;
  };
  const marks = [
    ...[...group(h.userAtMs ?? [])].map(([b, nums]) => mark('you', b, nums.length === 1 ? String(nums[0]) : `${nums[0]}+`, `Your message${nums.length > 1 ? 's' : ''} ${nums.join(', ')}`)),
    ...[...group(o.subagentsAtMs ?? [])].map(([b, nums]) => mark('sub low', b, nums.length > 1 ? String(nums.length) : 'S', nums.length > 1 ? `${nums.length} subagents` : 'Subagent')),
    ...(o.needsYou ? [mark('ask low', n - 1, '!', 'Needs you')] : []),
  ];
  const tools = h.buckets.reduce((acc, b) => acc + b.tools, 0);
  return `<div class="seek" role="group" aria-label="Session activity"><div class="seek-bars">${bars}</div><div class="seek-marks">${marks.join('')}</div>`
    + `<div class="seek-axis"><span>${escapeHtml(clockTime(h.startMs, o.now))}</span><span class="seek-hint">${tools} tools</span><span>${escapeHtml(clockTime(h.endMs, o.now))}</span></div></div>`;
}
