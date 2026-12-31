import { describe, expect, test } from 'bun:test';
import { OwnerAskNotices, autoLeft, autoRef, cardRef, leadMove, leadSeenLeft, leadSeenSince, mergeTurns, ownerAskText, ownerAsks, renderLeadTab, type LeadTabModel, type TabTurn } from './leadView';
import type { SessionLike } from './projectPanel';
import { linkify, newTurn, parseLeadHistory, type LeadAutoAction, type LeadHistoryTurn } from './lead';
import { ballOf, sessionStateOf } from '../shared/sessionState';
import { escapeHtml } from '../shared/sessionCards';

const base: LeadTabModel = { project: 'agents', turns: [], busy: false, mic: 'idle', loading: false, now: 0 };
const turn = (over: Partial<TabTurn>): TabTurn => ({ key: 'k', ask: 'hi', segments: [], confirms: [], refs: [], live: false, ...over });

describe('renderLeadTab', () => {
  test('a live turn without words shows one quiet working line, never the commands it runs', () => {
    const html = renderLeadTab({ ...base, busy: true, turns: [turn({ live: true, phase: 'tool' })] });
    expect(html).toContain('Working…');
    expect(html).not.toContain('agents lead tool');
  });

  test('one held action has a single ✓ Confirm; several have their own ✓ and ✓ Confirm all', () => {
    const one = renderLeadTab({ ...base, turns: [turn({ confirms: [{ token: 'c_1', action: 'dispatch', label: 'Dispatch PHNX-4409', detail: 'Release the API first.', state: 'open' }] })] });
    expect(one).toContain('data-lead-confirm="c_1">✓ Confirm</button>');
    expect(one).not.toContain('class="one"');
    expect(one).toContain('Release the API first.');
    const three = renderLeadTab({ ...base, turns: [turn({ confirms: ['a', 'b', 'c'].map((x) => ({ token: `c_${x}`, action: 'send', label: x, state: x === 'a' ? 'done' : 'open' })) })] });
    expect(three).toContain('data-lead-confirm-all="c_b c_c">✓ Confirm all 2</button>');
    expect(three).toContain('Done: a');
    expect((three.match(/class="one"/g) ?? []).length).toBe(2);
  });

  test('a line per session draws as a row with the panel\'s dot and age, and the whole row opens it', () => {
    const ref = { kind: 'session' as const, id: 's-1', title: 'Fix login', host: 'box' };
    const other = { kind: 'session' as const, id: 's-2', title: 'Daily report' };
    const text = 'Two are moving.\n- Fix login: running the login tests\n- Daily report — waiting on your OK\nAsk if you want either.';
    const html = renderLeadTab({ ...base, now: 600_000, sessions: { 's-1': { state: 'working', lastActivityMs: 300_000 } },
      turns: [turn({ segments: linkify(text, [ref, other]), refs: [ref, other] })] });
    expect(html).toContain(`<button class="lt-row s-working" data-lead-ref="${escapeHtml(JSON.stringify(ref))}"><span class="d"></span><span class="t">Fix login</span><span class="m">5m</span><span class="l">running the login tests</span></button>`);
    expect(html).toContain('<button class="lt-row s-unknown"');
    expect(html).toContain('<span class="l">waiting on your OK</span>');
    expect(html).toContain('<p class="lt-say">Two are moving.</p>');
    expect(html).toContain('<p class="lt-say">Ask if you want either.</p>');
    expect(html).not.toContain('class="lt-ref');
  });

  test('a sentence naming a session keeps the inline link; only a "- <title>: …" line becomes a row', () => {
    const ref = { kind: 'session' as const, id: 's-1', title: 'Fix login' };
    const html = renderLeadTab({ ...base, turns: [turn({ segments: linkify('Fix login is done.\n- Fix login and Daily report want reviews.', [ref]), refs: [ref] })] });
    expect(html).toContain('<p class="lt-say"><button class="lt-link"');
    expect(html).toContain('- <button class="lt-link"');
    expect(html).not.toContain('lt-row');
  });

  test('a held reply is a card: the session it goes to, what it asked, the whole reply and Send', () => {
    const reply = 'Trace the Enrich button to its file and confirm it starts research for a tracked company, then give me the exact click path. '.repeat(3);
    const html = renderLeadTab({ ...base, now: 120_000, sessions: { 's-9': { state: 'asks', lastActivityMs: 60_000, question: 'Use Enrich for a tracked company?' } },
      turns: [turn({ confirms: [{ token: 'c_9', action: 'answer', sessionId: 's-9', label: 'Answer “SV Atlas startup-finding agent”', detail: reply, state: 'open' }] })] });
    expect(html).toContain('<div class="lt-card s-open" data-token="c_9">');
    expect(html).toContain(`data-lead-ref="${escapeHtml(JSON.stringify({ kind: 'session', id: 's-9', title: 'SV Atlas startup-finding agent' }))}">SV Atlas startup-finding agent</button>`);
    expect(html).toContain('<span class="cap">It asked</span>Use Enrich for a tracked company?');
    expect(html).toContain(`<div class="reply">${escapeHtml(reply)}</div>`);
    expect(html).toContain('<button class="go" data-lead-confirm="c_9">Send</button>');
    expect(html).not.toContain('✓ Confirm');
    const sent = renderLeadTab({ ...base, turns: [turn({ confirms: [{ token: 'c_9', action: 'send', sessionId: 's-9', label: 'Send to “X”', detail: 'go', state: 'done' }] })] });
    expect(sent).toContain('✓ Sent');
    expect(sent).not.toContain('It asked');
  });

  test('an editable held message offers Edit with its words in a kept box; a choice answer offers Send and Skip only', () => {
    const msg = renderLeadTab({ ...base, turns: [turn({ confirms: [{ token: 'c_5', action: 'send', sessionId: 's-1', label: 'Send to “X”', detail: '[Lead] rebase on <main>', editable: true, state: 'open' }] })] });
    expect(msg).toContain('<div class="ed" data-keep data-busy="false">');
    expect(msg).toContain('<button class="alt" data-lead-edit="c_5">Edit</button><button class="alt" data-lead-skip="c_5">Skip</button>');
    expect(msg).toContain('<textarea class="lt-edit-input" rows="3" aria-label="Your reply">rebase on &lt;main&gt;</textarea>');
    expect(msg).toContain('data-lead-send-edit="c_5">Send</button>');
    const choice = renderLeadTab({ ...base, turns: [turn({ confirms: [{ token: 'c_6', action: 'answer', sessionId: 's-1', label: 'Answer “X”', detail: 'Production', state: 'open' }] })] });
    expect(choice).toContain('data-lead-skip="c_6">Skip</button>');
    expect(choice).not.toContain('data-lead-edit=');
    expect(choice).not.toContain('lt-edit-input');
  });

  test('an edit the CLI refused reopens in the box with the owner\'s words and the reason', () => {
    const html = renderLeadTab({ ...base, turns: [turn({ confirms: [{ token: 'c_9', action: 'send', label: 'Send to “X”', detail: '[Lead] go', editable: true, state: 'open', refusedEdit: '#12 <done>', message: 'starts with #' }] })] });
    expect(html).toContain('<div class="sw editing">');
    expect(html).toContain('aria-label="Your reply">#12 &lt;done&gt;</textarea><div class="err">Not sent: starts with #</div>');
  });

  test('a skipped reply says nothing was sent, and a busy Lead marks the kept box busy', () => {
    const skipped = renderLeadTab({ ...base, turns: [turn({ confirms: [{ token: 'c_7', action: 'send', label: 'Send to “X”', detail: 'go', state: 'skipped' }] })] });
    expect(skipped).toContain('<span class="st">Skipped, nothing sent</span>');
    expect(skipped).not.toContain('data-lead-confirm=');
    const busy = renderLeadTab({ ...base, busy: true, turns: [turn({ confirms: [{ token: 'c_8', action: 'send', label: 'Send to “X”', detail: 'go', state: 'open' }] })] });
    expect(busy).toContain('data-busy="true"');
  });

  test('two held replies offer Send all beside each card\'s own Send', () => {
    const c = (x: string) => ({ token: `c_${x}`, action: 'answer', sessionId: `s-${x}`, label: `Answer “${x}”`, detail: `reply ${x}`, state: 'open' });
    const html = renderLeadTab({ ...base, turns: [turn({ confirms: [c('a'), c('b')] })] });
    expect((html.match(/>Send<\/button>/g) ?? []).length).toBe(2);
    expect(html).toContain('data-lead-confirm-all="c_a c_b">Send all 2</button>');
  });

  test('a busy Lead disables the confirm buttons', () => {
    const html = renderLeadTab({ ...base, busy: true, turns: [turn({ confirms: [{ token: 'c_1', action: 'stop', label: 'Stop x', state: 'open' }] })] });
    expect(html).toContain('data-lead-confirm="c_1" disabled');
  });

  test('every string from the Lead goes in escaped', () => {
    const html = renderLeadTab({ ...base, project: '<p>', turns: [turn({ ask: '<b>x</b>', segments: [{ kind: 'text', text: '<img src=x>' }], confirms: [{ token: 'c_"1', action: 'send', label: '<em>', detail: '"&', state: 'open' }] })] });
    expect(html).not.toContain('<b>x</b>');
    expect(html).not.toContain('<img src=x>');
    expect(html).not.toContain('<em>');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
  });

  test('a turn the Lead ran on its own for new asks draws no words of yours, only its answer with when', () => {
    const own = parseLeadHistory(JSON.stringify([{ turn: 't_1', at: '2026-10-22T21:54:36.735Z', ask: '', trigger: 'asks', text: 'Improve is still waiting on you.' }]));
    const html = renderLeadTab({ ...base, turns: mergeTurns(own, []) });
    expect(html).not.toContain('lt-you');
    expect(html).toContain('<div class="lt lt-lead own" data-key="t_1"><div class="lt-cap">✳ Lead<span class="why"');
    expect(html).toContain('· for new asks</span><span class="tm">');
  });

  test('the model and state sit on the Lead line; the tab draws no heading row', () => {
    const html = renderLeadTab({ ...base, model: 'opus', state: 'stopped' });
    expect(html.startsWith('<div class="lead">')).toBe(true);
    expect(html).toContain('<span class="st">opus · stopped</span>');
  });

  test('the mic and busy state ride on the kept box’s attributes', () => {
    const html = renderLeadTab({ ...base, mic: 'listening', busy: true });
    expect(html).toContain('<div class="lead-ask" data-keep data-mic="listening" data-busy="true">');
  });
});

describe('mergeTurns', () => {
  test('history first, then live turns it does not hold; a turn a Confirm started draws nothing of its own', () => {
    const history: LeadHistoryTurn[] = [{ turn: 't_0', ask: 'old', text: 'Old answer.', summary: 'Old answer.', refs: [], tools: [] }];
    const asked = newTurn('new', 1);
    const confirmed = { ...newTurn('', 2), text: 'Stopped it.', finished: true };
    const again = { ...newTurn('old', 3), turn: 't_0' };
    expect(mergeTurns(history, [again, asked, confirmed]).map((t) => t.ask)).toEqual(['old', 'new']);
  });

  test('a quoted title still makes a row', () => {
    const ref = { kind: 'session' as const, id: 's-2', title: '-- fix the thing' };
    const html = renderLeadTab({ ...base, turns: [turn({ segments: linkify('One waits:\n- "-- fix the thing": wants your OK', [ref]), refs: [ref] })] });
    expect(html).toContain('<span class="t">-- fix the thing</span>');
    expect(html).toContain('<span class="l">wants your OK</span>');
  });

  test('a reply card names its session as a ref the host may open', () => {
    const c = { token: 'c_8', action: 'answer', sessionId: 's-9', label: 'Answer “Fix login”', detail: 'yes', state: 'open' as const };
    expect(cardRef(c)).toEqual({ kind: 'session', id: 's-9', title: 'Fix login' });
    expect(cardRef({ ...c, action: 'dispatch' })).toBeUndefined();
  });

  test('a turn history already holds keeps the actions this window saw it hold', () => {
    const history: LeadHistoryTurn[] = [{ turn: 't_1', ask: 'queue it', text: 'Queued. Send it?', summary: 'Queued.', refs: [], tools: [] }];
    const live = { ...newTurn('queue it', 1), turn: 't_1', finished: true };
    live.confirms.push({ token: 'c_7', action: 'send', sessionId: 's-1', label: 'Send to “x”', detail: 'hello', state: 'open' });
    const [t] = mergeTurns(history, [live]);
    expect(t.confirms).toEqual([{ token: 'c_7', action: 'send', sessionId: 's-1', label: 'Send to “x”', detail: 'hello', state: 'open' }]);
    expect(renderLeadTab({ ...base, turns: [t] })).toContain('data-lead-confirm="c_7">Send</button>');
  });

  test('a live turn of another project stays out, so its Ask again never reaches this Lead', () => {
    const mine = { ...newTurn('here', 1), project: 'rush', error: 'stopped', finished: true };
    const theirs = { ...newTurn('there', 2), project: 'agi', error: 'stopped', finished: true };
    expect(mergeTurns([], [mine, theirs], 'rush').map((t) => t.ask)).toEqual(['here']);
  });

  test('a Confirm turn that failed, or that holds another action, still draws', () => {
    const failed = { ...newTurn('', 1), error: 'confirm token c_1 expired', finished: true };
    const holding = newTurn('', 2);
    holding.confirms.push({ token: 'c_2', action: 'send', label: 'Message “x”', state: 'open' });
    const turns = mergeTurns([], [failed, holding]);
    expect(turns.map((t) => [t.error ?? '', t.confirms.length])).toEqual([['confirm token c_1 expired', 0], ['', 1]]);
  });
});

const NOW = Date.parse('2026-12-29T12:00:00Z');
const min = 60_000;
const row = (o: Partial<SessionLike>): SessionLike => ({
  sessionId: 's', host: 'zion', title: 'T', label: '', topic: '', phase: 'idle', liveStatus: 'idle',
  lastResponse: '', activity: '', ticket: null, lastActivityMs: NOW - 60 * min, confirmedProject: 'rush', ...o,
});
const ask = (id: string, o: { ticket?: string; urgency?: string; waited?: number; draft?: { label: string; text?: string; choiceId?: string; hold?: 'owner' | 'undone' | 'failed'; at?: string }; source?: string; text?: string; choices?: { id: string; label: string }[]; noKey?: boolean } = {}): SessionLike => row({
  sessionId: id, title: `Agent ${id}`, ticket: o.ticket ?? null,
  attention: {
    ...(o.noKey ? {} : { key: `zion/${id}/1` }), kind: o.source === 'system' ? 'stall' : 'question', state: 'open', openedAt: new Date(NOW - (o.waited ?? 1) * min).toISOString(),
    ...(o.urgency ? { urgency: o.urgency } : {}), ...(o.source ? { source: o.source } : {}), ...(o.draft ? { draft: o.draft } : {}),
    question: { text: o.text ?? `Question from ${id}?`, reason: 'question', options: [] } as never, ...(o.choices ? { choices: o.choices } : {}),
  },
});
const PRIO: Record<string, number> = { 'PHNX-1': 1, 'PHNX-2': 2, 'PHNX-4': 4 };
const move = (rows: SessionLike[], since = NOW - 30 * min) => leadMove(rows, { now: NOW, since, priorityOf: (t) => PRIO[t] });

describe('leadMove', () => {
  test('asks rank by the ticket\'s Linear priority, then the CLI\'s urgency, then the longest wait; no priority sorts last', () => {
    const m = move([
      ask('none', { waited: 90, draft: { label: 'ok', text: 'ok' } }),
      ask('low', { ticket: 'PHNX-4', draft: { label: 'ok', text: 'ok' } }),
      ask('urgent-new', { ticket: 'PHNX-1', waited: 1, draft: { label: 'ok', text: 'ok' } }),
      ask('urgent-old', { ticket: 'PHNX-1', waited: 50, draft: { label: 'ok', text: 'ok' } }),
      ask('urgent-hot', { ticket: 'PHNX-1', waited: 1, urgency: 'urgent', draft: { label: 'ok', text: 'ok' } }),
      ask('high', { ticket: 'PHNX-2', draft: { label: 'ok', text: 'ok' } }),
    ]);
    expect(m.drafted.map((a) => a.sessionId)).toEqual(['urgent-hot', 'urgent-old', 'urgent-new', 'high', 'low', 'none']);
    expect(m.drafted.map((a) => a.n)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test('an ask the Lead left undrafted is the owner\'s own call: its group comes first and the numbers run on', () => {
    const m = move([
      ask('a', { ticket: 'PHNX-1', draft: { label: 'Use staging', text: 'Use staging' } }),
      ask('money', { ticket: 'PHNX-4', choices: [{ id: '1', label: 'Pay' }, { id: '2', label: 'Wait' }] }),
    ]);
    expect(m.yours.map((a) => [a.n, a.sessionId, a.choices.map((c) => c.label)])).toEqual([[1, 'money', ['Pay', 'Wait']]]);
    expect(m.drafted.map((a) => [a.n, a.sessionId, a.draft?.label])).toEqual([[2, 'a', 'Use staging']]);
  });

  test('one row per session; alerts agents-cli raised itself fold into one line whatever their numbers, unless they can be answered', () => {
    const m = move([
      ask('a', { draft: { label: 'y', text: 'y' } }), ask('a', { draft: { label: 'y', text: 'y' } }),
      ask('x', { source: 'system', text: 'Spent $12.40 in 10 minutes', noKey: true }),
      ask('y', { source: 'system', text: 'Spent $31.00 in 10 minutes', noKey: true }),
      ask('z', { source: 'system', text: 'Spent $9.00 in 10 minutes', choices: [{ id: 'stop', label: 'Stop it' }, { id: 'go', label: 'Keep going' }] }),
    ]);
    expect(m.drafted.length).toBe(1);
    expect(m.yours.map((a) => [a.sessionId, a.key, a.choices.map((c) => c.id)])).toEqual([['z', 'zion/z/1', ['stop', 'go']]]);
    expect(m.alerts).toEqual([{ text: 'Spent $12.40 in 10 minutes', sessions: [{ sessionId: 'x', host: 'zion', title: 'Agent x' }, { sessionId: 'y', host: 'zion', title: 'Agent y' }] }]);
  });

  test('Moved without you lists what moved since the last look, newest first, with its newest post when that is newer', () => {
    const m = move([
      row({ sessionId: 'old', title: 'Old', lastActivityMs: NOW - 45 * min }),
      row({ sessionId: 'done', title: 'Done one', phase: 'done', liveStatus: 'closed', lastActivityMs: NOW - 5 * min, updates: [{ title: 'PR #12 merged', detail: '', atMs: NOW - 6 * min, level: 'milestone' }] }),
      row({ sessionId: 'run', title: 'Running', phase: 'running', liveStatus: 'running', lastActivityMs: NOW - 1 * min, lastResponse: 'Running the tests' }),
      ask('a', { draft: { label: 'y', text: 'y' } }),
    ]);
    expect(m.moved.map((r) => [r.sessionId, r.state, r.line])).toEqual([['run', 'working', 'Running the tests'], ['done', 'ended', 'PR #12 merged']]);
  });
});

describe('renderLeadTab: Your move', () => {
  const rows = [
    ask('d1', { ticket: 'PHNX-1', draft: { label: 'Yes, use staging', choiceId: '1' } }),
    ask('d2', { ticket: 'PHNX-2', draft: { label: 'Rebase on main and push', text: 'Rebase on main and push' } }),
    ask('own', { choices: [{ id: 'a', label: 'Publish' }, { id: 'b', label: 'Hold' }] }),
    ask('free'),
  ];
  const html = renderLeadTab({ ...base, now: NOW, move: move(rows) });

  test('one Send N drafts at the top; each drafted row shows its ★ draft as the answer with ✎ and ×, and no per-row Lead or voice button', () => {
    expect(html).toContain('<div class="lm-h"><span class="lm-cap">Your move</span><span class="c">4</span><span class="lm-ed" aria-live="polite"></span><button class="go" data-lm-send-all>Send 2 drafts</button></div>');
    expect(html).toMatch(/<div class="dr" data-keep id="lmd-[0-9a-z]+" data-choice="1" data-label="Yes, use staging" data-edit-from="Yes, use staging"><span class="rs" aria-hidden="true">★<\/span><span class="dt">Yes, use staging<\/span>/);
    expect(html).toContain('data-text="Rebase on main and push"');
    expect((html.match(/data-lm-edit/g) ?? []).length).toBe(2);
    expect((html.match(/data-lm-skip/g) ?? []).length).toBe(2);
    expect(html).not.toContain('Let the Lead handle it');
    expect(html).not.toContain('Reply by voice');
  });

  test('the owner\'s own calls sit above the drafts, numbered first, each choice one button; one with no choices takes words', () => {
    const yours = html.indexOf('lm-g yours');
    expect(yours).toBeGreaterThan(-1);
    expect(yours).toBeLessThan(html.indexOf('lm-g drafts'));
    expect(html).toContain('<div class="acts"><button class="lm-opt" data-choice="a">Publish</button><button class="lm-opt" data-choice="b">Hold</button></div>');
    expect(html).toContain('<input data-lm-reply aria-label="Your answer to 2" placeholder="Your answer (Enter sends)">');
    expect(html).toContain('<input data-lm-reply aria-label="Your answer to 1" placeholder="Other answer (Enter sends)">');
    expect([...html.matchAll(/data-n="(\d)"/g)].map((x) => x[1])).toEqual(['1', '2', '3', '4']);
    expect(html).toContain('data-ask="zion/d1/1" data-n="3"');
  });

  test('a row names its agent (a click goes to it), its ticket and the priority bars the Issues tab draws', () => {
    expect(html).toContain('<span class="n">3</span><span class="pri p1" role="img" aria-label="Urgent"');
    expect(html).toContain('<button class="t" data-open-session="d1" data-host="zion" title="Go to this agent">Agent d1</button><span class="tk">PHNX-1</span>');
  });

  test('the draft line\'s id follows the draft, so a rewritten draft is drawn anew and an unchanged one is kept', () => {
    const id = (label: string) => /id="(lmd-[0-9a-z]+)"/.exec(renderLeadTab({ ...base, now: NOW, move: move([ask('d', { draft: { label, text: label } })]) }))![1];
    expect(id('Rerun it')).toBe(id('Rerun it'));
    expect(id('Rerun it')).not.toBe(id('Rerun it twice'));
    // Two emoji sharing a high surrogate (U+D83D) differ only in their low half.
    expect(id('Approve 👍')).not.toBe(id('Approve 👎'));
  });

  test('every choice shows, however many, with a box for another answer', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, label: `Choice ${i}` }));
    const many = renderLeadTab({ ...base, now: NOW, move: move([ask('m', { choices: eight })]) });
    expect((many.match(/class="lm-opt"/g) ?? []).length).toBe(8);
    expect(many).toContain('data-choice="c7">Choice 7</button>');
    expect(many).toContain('placeholder="Other answer (Enter sends)"');
  });

  test('with nothing open it says so, and the batch button is gone', () => {
    const none = renderLeadTab({ ...base, now: NOW, move: move([]) });
    expect(none).toContain('Nothing needs you.');
    expect(none).not.toContain('data-lm-send-all');
  });

  test('every agent string goes in escaped', () => {
    const bad = renderLeadTab({ ...base, now: NOW, move: move([ask('<x>', { text: '<img src=x>', draft: { label: '<b>', text: '"&' } })]) });
    expect(bad).not.toContain('<img src=x>');
    expect(bad).not.toContain('<b>');
    expect(bad).toContain('data-text="&quot;&amp;"');
  });
});

describe('renderLeadTab: the talk box', () => {
  test('the latest turn sits over the box and older ones fold away; a turn still holding an action stays out', () => {
    const turns = [
      turn({ key: 'a', ask: 'first', segments: [{ kind: 'text', text: 'Old answer.' }] }),
      turn({ key: 'b', ask: 'second', confirms: [{ token: 'c_1', action: 'stop', label: 'Stop x', state: 'open' }] }),
      turn({ key: 'c', ask: 'third', segments: [{ kind: 'text', text: 'Newest answer.' }] }),
    ];
    const html = renderLeadTab({ ...base, turns });
    const fold = html.slice(html.indexOf('<details class="lt-earlier">'), html.indexOf('</details>'));
    expect(fold).toContain('<summary data-n="1">Earlier</summary>');
    expect(fold).toContain('Old answer.');
    expect(fold).not.toContain('Newest answer.');
    expect(html.indexOf('Newest answer.')).toBeGreaterThan(html.indexOf('</details>'));
    expect(html.indexOf('data-lead-confirm="c_1"')).toBeGreaterThan(html.indexOf('</details>'));
    expect(html.indexOf('Newest answer.')).toBeLessThan(html.indexOf('class="lead-ask"'));
  });

  test('a failed latest turn still offers Ask again', () => {
    const html = renderLeadTab({ ...base, turns: [turn({ key: 'a' }), turn({ key: 'b', ask: 'which are stuck?', error: 'Failed to authenticate' })] });
    expect(html).toContain('<div class="lt-err">Failed to authenticate<div class="row"><button class="alt" data-lead-again="which are stuck?">Ask again</button></div></div>');
  });
});

describe('agents.lead.seenAt', () => {
  test('each project keeps its own last visit; a project never visited looks back twelve hours', () => {
    const seen = leadSeenLeft(leadSeenLeft(undefined, 'rush', 1000), 'agi', 2000);
    expect(seen).toEqual({ rush: 1000, agi: 2000 });
    expect(leadSeenSince(seen, 'rush', NOW)).toBe(1000);
    expect(leadSeenSince(seen, 'other', NOW)).toBe(NOW - 12 * 3600_000);
    // A value from before it was kept per project reads as no visit.
    expect(leadSeenSince(5000, 'rush', NOW)).toBe(NOW - 12 * 3600_000);
    expect(leadSeenLeft(seen, 'rush', 3000)).toEqual({ rush: 3000, agi: 2000 });
  });
});

describe('highlights', () => {
  const say = (text: string, refs: Parameters<typeof linkify>[1] = []) => renderLeadTab({ ...base, turns: [turn({ ask: '', segments: linkify(text, refs), refs: [...refs] })] });

  test('==x== is a yellow highlight and !!x!! a red one, in the Lead\'s words', () => {
    const html = say('The agent ==recommends A==. !!Approving it is yours!!.');
    expect(html).toContain('<p class="lt-say">The agent <mark class="hl y">recommends A</mark>. <mark class="hl r">Approving it is yours</mark>.</p>');
  });

  test('marks go in after escaping: nothing inside or around one becomes markup', () => {
    const html = say('==<img src=x onerror=alert(1)>== and !!</mark><script>x</script>!!');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script>');
    expect(html).toContain('<mark class="hl y">&lt;img src=x onerror=alert(1)&gt;</mark>');
    expect(html).toContain('<mark class="hl r">&lt;/mark&gt;&lt;script&gt;x&lt;/script&gt;</mark>');
  });

  test('unbalanced marks, comparisons, shouting and marks in a code span or a URL stay as written', () => {
    for (const text of ['==half open', 'if a == b then', 'x === y', 'Wow!! Great!!', 'a==b==c', '`a ==b== c`', 'see https://x.dev/?q==a== now', '== spaced ==']) {
      expect(say(text)).not.toContain('<mark');
    }
  });

  test('a mark may hold a link, and a link stays a link inside it', () => {
    const ref = { kind: 'session' as const, id: 's-1', title: 'Directory skills' };
    const html = say('!!Directory skills can\'t run!! until the model changes.', [ref]);
    expect(html).toContain(`<mark class="hl r"><button class="lt-link" data-lead-ref="${escapeHtml(JSON.stringify(ref))}">Directory skills</button>${escapeHtml(" can't run")}</mark> until`);
  });

  test('Your move\'s question line draws the marks; its tooltip is plain', () => {
    const html = renderLeadTab({ ...base, now: NOW, move: move([ask('q', { text: 'Ship it? !!The release is blocked!!' })]) });
    expect(html).toContain('title="Ship it? The release is blocked">Ship it? <mark class="hl r">The release is blocked</mark></div>');
  });
});

describe('list rows', () => {
  test('a list item that opens with several sessions is one row, each title its own link, then the rest of the line', () => {
    const a = { kind: 'session' as const, id: 's-a', title: 'Portfolio site visual redesign' };
    const b = { kind: 'session' as const, id: 's-b', title: 'Apps for creating boards' };
    const text = 'Still waiting on you:\n- Portfolio site visual redesign and Apps for creating boards: ==two drafts ready to send==';
    const html = renderLeadTab({ ...base, now: 600_000, sessions: { 's-a': { state: 'asks', lastActivityMs: 540_000 } }, turns: [turn({ segments: linkify(text, [a, b]), refs: [a, b] })] });
    expect(html).toContain(`<div class="lt-row many s-asks"><span class="d"></span><span class="t"><button class="lt-link" data-lead-ref="${escapeHtml(JSON.stringify(a))}">Portfolio site visual redesign</button> and <button class="lt-link" data-lead-ref="${escapeHtml(JSON.stringify(b))}">Apps for creating boards</button></span><span class="m">1m</span><span class="l"><mark class="hl y">two drafts ready to send</mark></span></div>`);
    expect(html).not.toContain('- <button');
  });

  test('a one-session row keeps its marks inside the row\'s button', () => {
    const ref = { kind: 'session' as const, id: 's-1', title: 'Fix login' };
    const html = renderLeadTab({ ...base, turns: [turn({ segments: linkify('- Fix login: !!needs a reviewer!!', [ref]), refs: [ref] })] });
    expect(html).toContain('<span class="t">Fix login</span><span class="l"><mark class="hl r">needs a reviewer</mark></span></button>');
  });
});

const review = (id: string, o: { noKey?: boolean } = {}): SessionLike => row({
  sessionId: id, title: `Agent ${id}`,
  attention: { ...(o.noKey ? {} : { key: `zion/${id}/r` }), kind: 'review', state: 'open', openedAt: new Date(NOW - 14 * min).toISOString(), question: { text: 'Review PR #76277 before merge', reason: 'review', options: [] } as never },
});

describe('review asks', () => {
  test('an open review ask is the owner\'s move in the Lead tab, counted, with Start reviewer when the CLI can start one', () => {
    const m = move([review('pr'), ask('d', { draft: { label: 'ok', text: 'ok' } })]);
    expect(m.yours.map((a) => [a.sessionId, a.review, a.choices.length, a.draft])).toEqual([['pr', true, 0, undefined]]);
    const html = renderLeadTab({ ...base, now: NOW, mode: 'ask', move: m });
    expect(html).toContain('<span class="lm-cap">Your move</span><span class="c">2</span>');
    expect(html).toContain('class="lm-row review" data-key="zion/pr/r" data-ask="zion/pr/r"');
    expect(html).toContain('<button class="lm-rev" data-lead-review');
    expect(html).not.toContain('aria-label="Your answer to 1"');
  });

  test('a CLI that reports no mode cannot start a reviewer: the row stays, without the button', () => {
    const html = renderLeadTab({ ...base, now: NOW, move: move([review('pr')]) });
    expect(html).toContain('lm-row review');
    expect(html).not.toContain('data-lead-review');
  });

  test('the Sessions tab still files it under Ready for review, not Your move', () => {
    const r = review('pr');
    expect(sessionStateOf(r)).toBe('review');
    expect(ballOf(sessionStateOf(r))).toBe('review');
  });
});

const act = (o: Partial<LeadAutoAction> & Pick<LeadAutoAction, 'token' | 'state'>): LeadAutoAction => ({
  action: 'answer', label: 'Answer “Agent a”', sessionId: 'a', key: 'zion/a/1', runAtMs: NOW + 4_000, at: NOW - 1_000, ...o,
});

describe('Auto', () => {
  test('the switch shows only when agents-cli reports the mode, pressed on the project\'s mode', () => {
    expect(renderLeadTab(base)).not.toContain('data-lead-mode');
    const html = renderLeadTab({ ...base, mode: 'auto' });
    expect(html).toContain('<button data-lead-mode="ask" aria-pressed="false"');
    expect(html).toContain('<button data-lead-mode="auto" aria-pressed="true"');
  });

  test('Lead is handling sits above Your move: each pending action, its countdown and bar for the page to tick, and Undo', () => {
    const auto = [act({ token: 'p1', state: 'pending', detail: 'Yes, ==start with the token run==.' })];
    const html = renderLeadTab({ ...base, now: NOW, mode: 'auto', auto, move: move([ask('b')]) });
    expect(html.indexOf('aria-label="Lead is handling"')).toBeLessThan(html.indexOf('aria-label="Your move"'));
    expect(html).toContain('<span class="m la-left" data-run-at="' + (NOW + 4_000) + '" data-action="answer" aria-live="off">Sends in 4 s</span>');
    // The words exactly as they will be sent, marks and all.
    expect(html).toContain('<span class="dt">Yes, ==start with the token run==.</span>');
    expect(html).toContain('data-lead-undo="p1"');
    expect(html).toContain('<i data-run-at="' + (NOW + 4_000) + '" data-span="5000" style="width:80%"></i>');
  });

  test('the countdown reads seconds left, then what it is doing, for answers and reviews', () => {
    expect([autoLeft('answer', 4_200), autoLeft('send', 900), autoLeft('answer', 0), autoLeft('review', 3_000), autoLeft('review', -5)])
      .toEqual(['Sends in 5 s', 'Sends in 1 s', 'Sending…', 'Starts in 3 s', 'Starting…']);
  });

  test('Lead handled lists what settled, newest first and at most ten: ✓ done, failure in red with its error, "You undid it"', () => {
    const auto = [
      act({ token: 'old', state: 'done', detail: 'Sent: yes', at: NOW - 9 * min }),
      act({ token: 'bad', state: 'failed', error: 'the ask closed', at: NOW - 2 * min }),
      act({ token: 'undo', state: 'cancelled', at: NOW - 1 * min }),
      ...Array.from({ length: 10 }, (_, i) => act({ token: `x${i}`, state: 'done', at: NOW - (20 + i) * min })),
    ];
    const html = renderLeadTab({ ...base, now: NOW, mode: 'auto', auto });
    const handled = html.slice(html.indexOf('aria-label="Lead handled"'));
    expect(handled).toContain('<span class="c">13</span>');
    expect((handled.match(/class="la-done /g) ?? []).length).toBe(10);
    expect(handled.indexOf('You undid it')).toBeLessThan(handled.indexOf('Failed: the ask closed'));
    expect(handled.indexOf('Failed: the ask closed')).toBeLessThan(handled.indexOf('Sent: yes'));
    expect(handled).toContain('<div class="la-done s-failed"><span class="h"><span class="k">✕</span>');
    const withMove = renderLeadTab({ ...base, now: NOW, mode: 'auto', auto, move: move([ask('b')]) });
    expect(withMove.indexOf('aria-label="Lead handled"')).toBeGreaterThan(withMove.indexOf('aria-label="Your move"'));
  });

  test('an ask the Lead is handling or handled leaves Your move; one you undid comes back', () => {
    const auto = [act({ token: 'p', state: 'pending', key: 'zion/a/1' }), act({ token: 'd', state: 'done', key: 'zion/b/1' }), act({ token: 'c', state: 'cancelled', key: 'zion/c/1' })];
    const m = leadMove([ask('a', { draft: { label: 'y', text: 'y' } }), ask('b'), ask('c')], { now: NOW, since: NOW, priorityOf: () => undefined, auto });
    expect([...m.yours, ...m.drafted].map((a) => a.sessionId)).toEqual(['c']);
  });

  test('a draft undone, failed or held for the owner is never in Send N drafts: it is the owner\'s row, with the draft one click', () => {
    const auto = [
      act({ token: 'u', state: 'cancelled', key: 'zion/undone/1' }),
      act({ token: 'f', state: 'failed', key: 'zion/failed/1', error: 'the ask closed' }),
      // Auto turned off mid-countdown: agents-cli hands it back with its reason; still never in the batch.
      act({ token: 'o', state: 'cancelled', key: 'zion/off/1', handedBack: true, error: 'Auto mode was turned off; it waits for the owner\'s Confirm.' }),
    ];
    const draft = { label: 'Yes, go ahead', text: 'Yes, go ahead' };
    const m = leadMove([
      ask('undone', { draft }), ask('failed', { draft }), ask('owner', { draft: { ...draft, hold: 'owner' } }), ask('off', { draft }), ask('fresh', { draft }),
    ], { now: NOW, since: NOW, priorityOf: () => undefined, auto });
    expect(m.drafted.map((a) => a.sessionId)).toEqual(['fresh']);
    expect(m.yours.map((a) => [a.sessionId, a.held?.why])).toEqual([['undone', 'undone'], ['failed', 'failed'], ['owner', 'owner'], ['off', 'handed']]);
    const html = renderLeadTab({ ...base, now: NOW, mode: 'auto', auto, move: m });
    expect(html).toContain('Send 1 draft');
    expect(html).toContain('Handed back to you: Auto mode was turned off');
    expect(html).toContain('<div class="why">You undid the Lead’s answer</div>');
    expect(html).toContain('<div class="why">The Lead’s answer failed: the ask closed</div>');
    expect(html).toContain('Held for you');
    expect(html).toContain('<button class="lm-opt lead" data-text="Yes, go ahead" title="Send the Lead’s answer">');
    expect((html.match(/class="lm-row held"/g) ?? []).length).toBe(4);
  });

  test('a turn\'s held action Auto will run counts down with Undo, then shows how it ended, and Confirm all leaves it out', () => {
    const confirms = [
      { token: 'c_auto', action: 'answer', sessionId: 'a', label: 'Answer “Agent a”', detail: 'yes', runAtMs: NOW + 3_000, state: 'open' as const },
      { token: 'c_x', action: 'stop', label: 'Stop “x”', state: 'open' as const },
      { token: 'c_y', action: 'start', label: 'Start codex', state: 'open' as const },
    ];
    const counting = renderLeadTab({ ...base, now: NOW, turns: [turn({ confirms })] });
    expect(counting).toContain('data-lead-undo="c_auto"');
    expect(counting).toContain('>Sends in 3 s</span>');
    expect(counting).not.toContain('data-lead-confirm="c_auto"');
    expect(counting).toContain('data-lead-confirm-all="c_x c_y"');
    const sent = renderLeadTab({ ...base, now: NOW, auto: [act({ token: 'c_auto', state: 'done' })], turns: [turn({ confirms })] });
    expect(sent).toContain('✓ Sent');
    expect(sent).not.toContain('data-lead-undo="c_auto"');
    const undone = renderLeadTab({ ...base, now: NOW, auto: [act({ token: 'c_auto', state: 'cancelled' })], turns: [turn({ confirms })] });
    expect(undone).toContain('You undid it, nothing sent');
    // Auto turned off: held again for the owner's Send.
    const off = renderLeadTab({ ...base, now: NOW, auto: [act({ token: 'c_auto', state: 'cancelled', handedBack: true, error: 'Auto mode was turned off' })], turns: [turn({ confirms })] });
    expect(off).toContain('data-lead-confirm="c_auto">Send</button>');
    // The host stopped mid-countdown: failed but handed back, so Send still sends it.
    const stopped = renderLeadTab({ ...base, now: NOW, auto: [act({ token: 'c_auto', state: 'failed', handedBack: true, error: 'the Lead host stopped' })], turns: [turn({ confirms })] });
    expect(stopped).toContain('data-lead-confirm="c_auto">Send</button>');
    const failed = renderLeadTab({ ...base, now: NOW, auto: [act({ token: 'c_auto', state: 'failed', error: 'the ask closed' })], turns: [turn({ confirms })] });
    expect(failed).toContain('✕ Not sent: the ask closed');
  });

  test('an action agents-cli handed back (Auto turned off) says so with its reason, not "You undid it"; the preview shows marks as they will be sent', () => {
    const html = renderLeadTab({ ...base, now: NOW, mode: 'ask', auto: [
      act({ token: 'off', state: 'cancelled', handedBack: true, error: 'Auto mode was turned off; it waits for the owner\'s Confirm.' }),
      act({ token: 'p', state: 'pending', detail: 'Use ==staging== first' }),
    ] });
    expect(html).toContain(escapeHtml('Handed back to you: Auto mode was turned off; it waits for the owner\'s Confirm.'));
    expect(html).not.toContain('You undid it');
    expect(html).toContain('<span class="dt">Use ==staging== first</span>');
  });

  test('a turn whose action Auto sent folds under Earlier like a confirmed one; one still counting stays out', () => {
    const c = { token: 'c_auto', action: 'answer', sessionId: 'a', label: 'Answer “Agent a”', detail: 'yes', runAtMs: NOW + 3_000, state: 'open' as const };
    const turns = [turn({ key: 'old', confirms: [c] }), turn({ key: 'new' })];
    const sent = renderLeadTab({ ...base, now: NOW, auto: [act({ token: 'c_auto', state: 'done' })], turns });
    expect(sent.indexOf('data-key="old"')).toBeGreaterThan(sent.indexOf('lt-earlier'));
    expect(sent.indexOf('data-key="old"')).toBeLessThan(sent.indexOf('</details>'));
    const counting = renderLeadTab({ ...base, now: NOW, turns });
    expect(counting).not.toContain('lt-earlier');
  });

  test('every Auto action\'s session is a ref the tab may open', () => {
    expect(autoRef({ sessionId: 's-1', label: 'Answer “Graph API run”' })).toEqual({ kind: 'session', id: 's-1', title: 'Graph API run' });
    expect(autoRef({ label: 'Review “x”' })).toBeUndefined();
  });
});

describe('owner asks in Auto', () => {
  const lookedAt = (at: number): TabTurn[] => [turn({ ask: '', trigger: 'asks', at })];
  const draft = { label: 'Delete it', text: 'Delete it' };

  test('the owner\'s asks: held for the owner, failed, or undrafted and read by the Lead since it opened; never one undone or not yet read', () => {
    const auto = [act({ token: 'f', state: 'failed', key: 'zion/failed/1', at: NOW - 30_000 }), act({ token: 'u', state: 'cancelled', key: 'zion/undone/1' })];
    const m = leadMove([
      ask('mine', { waited: 5 }), ask('drafted', { waited: 5, draft: { label: 'y', text: 'y' } }),
      ask('owner', { waited: 5, draft: { ...draft, hold: 'owner', at: new Date(NOW - 4 * min).toISOString() } }),
      ask('failed', { waited: 5, draft }), ask('undone', { waited: 5, draft }),
    ], { now: NOW, since: NOW, priorityOf: () => undefined, auto });
    expect(ownerAsks(m, lookedAt(NOW - 1 * min), NOW).map((x) => [x.ask.sessionId, x.atMs])).toEqual([
      ['mine', NOW - 1 * min], ['owner', NOW - 4 * min], ['failed', NOW - 30_000],
    ]);
    expect(ownerAsks(m, lookedAt(NOW - 10 * min), NOW).map((x) => x.ask.sessionId)).toEqual(['owner', 'failed']);
  });

  test('an answer the owner undid is never told, even once its Auto record left the newest 20', () => {
    const m = leadMove([ask('old', { draft: { label: 'y', text: 'y', hold: 'undone' } })], { now: NOW, since: NOW, priorityOf: () => undefined, auto: [] });
    expect(m.yours.map((a) => [a.sessionId, a.held?.why, a.undone])).toEqual([['old', 'undone', undefined]]);
    expect(ownerAsks(m, [turn({ ask: '', trigger: 'asks', at: NOW })], NOW)).toEqual([]);
  });

  test('a reviewer the owner undid is theirs in Your move, but never told as "needs you"', () => {
    const m = leadMove([review('pr')], { now: NOW, since: NOW, priorityOf: () => undefined, auto: [act({ token: 'r', action: 'review', state: 'cancelled', key: 'zion/pr/r' })] });
    expect(m.yours.map((a) => [a.sessionId, a.undone])).toEqual([['pr', true]]);
    expect(ownerAsks(m, [turn({ ask: '', trigger: 'asks', at: NOW })], NOW)).toEqual([]);
  });

  test('one notification per ask key, for what became the owner\'s after Auto was first read; a late-arriving old ask, an unknown mode and Ask first stay quiet', () => {
    const n = new OwnerAskNotices();
    const claimed = new Set<string>();
    const claim = (k: string) => { if (claimed.has(k)) return false; claimed.add(k); return true; };
    const at = (id: string, atMs: number) => ({ ask: move([ask(id)]).yours[0], atMs });
    const step = (mode: 'ask' | 'auto' | undefined, xs: { ask: ReturnType<typeof at>['ask']; atMs: number }[], now = NOW) => n.next(mode, xs, now, claim).map((a) => a.sessionId);
    expect(step(undefined, [at('early', NOW)])).toEqual([]);
    expect(step('auto', [])).toEqual([]);
    // A remote device's rows arrive after the first read: older than Auto here, so quiet.
    expect(step('auto', [at('old1', NOW - 5 * min), at('old2', NOW - 1)])).toEqual([]);
    expect(step('auto', [at('new', NOW + 1_000)], NOW + 2_000)).toEqual(['new']);
    expect(step('auto', [at('new', NOW + 1_000)], NOW + 3_000)).toEqual([]);
    // A failed status read (no mode) neither tells nor swallows: the next read still tells it.
    expect(step(undefined, [at('later', NOW + 4_000)], NOW + 5_000)).toEqual([]);
    expect(step('auto', [at('later', NOW + 4_000)], NOW + 6_000)).toEqual(['later']);
    // Another window claimed it first.
    claimed.add('zion/other/1');
    expect(step('auto', [at('other', NOW + 7_000)], NOW + 8_000)).toEqual([]);
    expect(step('ask', [at('quiet', NOW + 9_000)], NOW + 9_000)).toEqual([]);
  });

  test('the notification is plain: no marks, one line, about 80 characters of the question', () => {
    const text = ownerAskText({ title: 'portfolio', question: '!!Sign in!! to the bank portal,\n the card site and the broker in the browser, then re-run the import so the ==three accounts== show up' });
    expect(text.startsWith('portfolio needs you: Sign in to the bank portal, the card site and the broker')).toBe(true);
    expect(text).not.toMatch(/==|!!|\n/);
    expect(text.length).toBeLessThanOrEqual('portfolio needs you: '.length + 80);
    expect(text.endsWith('…')).toBe(true);
  });
});

describe('turns the host ran for a held action', () => {
  const hist = (o: Record<string, unknown>) => parseLeadHistory(JSON.stringify(o));

  test('an Auto, Confirm, Skip or Undo turn draws no "You", says what happened, and folds under Earlier', () => {
    const turns = mergeTurns([
      ...hist({ turn: 't1', at: '2026-12-31T04:20:00Z', ask: 'what is waiting?', text: 'Two asks wait on you.' }),
      ...hist({ turn: 't2', at: '2026-12-31T04:25:35Z', ask: '', trigger: 'auto', token: 'c_d6b2dba149d0a3a5', text: 'Done: Answer “Fix the flaky login test”.' }),
      ...hist({ turn: 't3', at: '2026-12-31T04:26:00Z', ask: '', trigger: 'undo', token: 'c_0f7e81e658ef3aec', text: 'Undone: Answer “Docs”. Nothing was sent; the draft stays on the card.' }),
    ], []);
    expect(turns.map((t) => [t.trigger ?? '', t.ask])).toEqual([['', 'what is waiting?'], ['auto', ''], ['undo', '']]);
    const html = renderLeadTab({ ...base, turns });
    expect((html.match(/lt-you/g) ?? []).length).toBe(1);
    expect(html).toContain('· sent on its own</span>');
    expect(html).toContain('· you undid it</span>');
    // The owner's own turn stays over the box; the host's two fold under Earlier.
    const earlier = html.slice(html.indexOf('lt-earlier'), html.indexOf('</details>'));
    expect(earlier).toContain('data-key="t2"');
    expect(earlier).toContain('data-key="t3"');
    expect(earlier).not.toContain('data-key="t1"');
    expect(html.indexOf('data-key="t1"')).toBeGreaterThan(html.indexOf('</details>'));
  });

  test('confirm and skip caption as the owner\'s own act; a trigger agents-cli does not send is no trigger', () => {
    expect(hist({ turn: 'c', ask: '', trigger: 'confirm', text: 'Done.' })[0].trigger).toBe('confirm');
    expect(hist({ turn: 's', ask: '', trigger: 'skip', text: 'Skipped.' })[0].trigger).toBe('skip');
    expect(hist({ turn: 'n', ask: 'hello', trigger: null, text: 'Hi.' })[0]).not.toHaveProperty('trigger');
    const html = renderLeadTab({ ...base, turns: mergeTurns(hist({ turn: 'c', ask: '', trigger: 'confirm', text: 'Done.' }), []) });
    expect(html).toContain('· you confirmed</span>');
    expect(html).not.toContain('lt-you');
  });
});
