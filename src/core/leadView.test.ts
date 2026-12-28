import { describe, expect, test } from 'bun:test';
import { cardRef, mergeTurns, renderLeadTab, type LeadTabModel, type TabTurn } from './leadView';
import { linkify, newTurn, parseLeadHistory, type LeadHistoryTurn } from './lead';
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
