// Guards design rule 7 in AGENTS.md (the overview's subagent lines, approved prototype 2026-12-12).
import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { currentSubagents, renderSubagents } from './subagentLines';

const NOW = Date.parse('2026-12-12T05:03:00Z');
const MIN = 60_000;
const TURN = NOW - 33 * MIN;
const running = { id: 'g', agentType: 'general-purpose', description: 'Monitoring grid3 scrape completion', status: 'running' as const, startedAtMs: NOW - 32 * MIN, prompt: 'Watch grid3.jsonl.', messages: [{ atMs: NOW - 31 * MIN, kind: 'did' as const, text: 'Read 2 files, ran 9 commands' }, { atMs: NOW - 2 * MIN, kind: 'said' as const, text: '214 rows.' }] };
const done = { id: 'r', agentType: 'code-reviewer', description: 'Review PR 308', status: 'done' as const, startedAtMs: NOW - 13 * MIN, endedAtMs: NOW - 6 * MIN, prompt: 'Review PR #308.', messages: [{ atMs: NOW - 7 * MIN, kind: 'said' as const, text: 'Reading the diff.' }, { atMs: NOW - 6 * MIN, kind: 'report' as const, text: 'Verdict: NON-BLOCKING. Posted on the PR.' }] };
const failed = { id: 'f', description: 'Search zion histories', status: 'failed' as const, startedAtMs: NOW - 4 * MIN, endedAtMs: NOW - 2 * MIN };
const lastTurn = { id: 'old', description: 'Earlier review', status: 'done' as const, startedAtMs: TURN - 20 * MIN, endedAtMs: TURN - 10 * MIN };
const lastTurnStill = { id: 'still', description: 'Still scraping', status: 'running' as const, startedAtMs: TURN - 5 * MIN };

const dom = (html: string) => { const d = new Window().document; d.body.innerHTML = html; return d; };

test('this turn’s subagents and any still running, in the order they started', () => {
  expect(currentSubagents([done, lastTurn, running, lastTurnStill, failed, { description: 'no id', status: 'running' }], TURN).map((x) => x.id)).toEqual(['still', 'g', 'r', 'f']);
  expect(renderSubagents([lastTurn], TURN, NOW)).toBe('');
});

test('each line is the cards’ dot, its description and an age of at most three characters, with no label', () => {
  const d = dom(renderSubagents([running, done, failed], TURN, NOW));
  const lines = [...d.querySelectorAll('.fc-sal')];
  expect(lines.map((l) => l.querySelector('.pill')!.className)).toEqual(['pill st-working solo', 'pill st-met solo', 'pill st-stuck solo']);
  expect(lines.map((l) => l.querySelector('.pill')!.getAttribute('aria-label'))).toEqual(['Running', 'Done', 'Failed']);
  // Running: since it started; done: since it ended.
  expect(lines.map((l) => l.querySelector('.ag')!.textContent)).toEqual(['32m', '6m', '2m']);
  expect(lines.every((l) => l.querySelector('.ag')!.textContent!.length <= 3)).toBe(true);
  // Nothing but the dot, the words and the age: no word beside the dot, no tree mark.
  expect(lines.map((l) => l.textContent)).toEqual(['Monitoring grid3 scrape completion32m', 'Review PR 3086m', 'Search zion histories2m']);
  // The details are the line's hover, and nothing is drawn open.
  expect(lines[1]!.getAttribute('title')).toContain('code-reviewer · Done');
  expect(d.querySelectorAll('.fc-sa[data-sa-open]').length).toBe(0);
});

test('opened, it reads what it said newest first with the report’s first sentence bold, then what it was asked', () => {
  const d = dom(renderSubagents([done], TURN, NOW));
  const rows = [...d.querySelectorAll('.fc-sah li')];
  expect(rows.map((r) => [r.querySelector('.w')!.textContent, r.className, r.querySelector('.fc-at')!.textContent])).toEqual([
    ['·', 'report', 'Verdict: NON-BLOCKING. Posted on the PR.'],
    ['·', '', 'Reading the diff.'],
    ['›', 'asked-it', 'Review PR #308.'],
  ]);
  expect(rows[0]!.querySelector('b')!.textContent).toBe('Verdict: NON-BLOCKING.');
});

test('an older agents-cli without messages shows its result, then what it was asked; with neither, the line opens nothing', () => {
  const { messages: _, ...old } = done;
  const d = dom(renderSubagents([{ ...old, resultExcerpt: 'All green.' }], TURN, NOW));
  expect([...d.querySelectorAll('.fc-sah li .fc-at')].map((x) => x.textContent)).toEqual(['All green.', 'Review PR #308.']);
  // A newer agents-cli whose messages were all dropped reads the same way.
  const none = dom(renderSubagents([{ ...old, messages: [], resultExcerpt: 'All green.' }], TURN, NOW));
  expect([...none.querySelectorAll('.fc-sah li .fc-at')].map((x) => x.textContent)).toEqual(['All green.', 'Review PR #308.']);
  const bare = dom(renderSubagents([failed], TURN, NOW));
  expect(bare.querySelector('.fc-sah')).toBeNull();
  expect(bare.querySelector('.fc-sal')!.hasAttribute('role')).toBe(false);
});
