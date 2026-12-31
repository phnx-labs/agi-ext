// The Project panel's ✳ Lead tab: the real webview script in happy-dom, drawing
// renderLeadTab's markup. Enter asks, the mic talks, each held action's ✓ and
// ✓ Confirm all post one message each, a ref opens through the host, and a redraw
// never wipes what you are typing (the box is data-keep; its mic state is copied in).
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';
import type { LeadMove, LeadTabModel, TabTurn } from '../core/leadView';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { renderLeadTab } = await import('../core/leadView');

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const sent: Record<string, unknown>[] = [];
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: (m: Record<string, unknown>) => sent.push(m), getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const el = (sel: string) => document.querySelector(sel) as unknown as HTMLElement;

const held: TabTurn = {
  key: 't_3', ask: 'Tell the Automations tab to skip drafts, close 4281, start a Codex tab', voiceSecs: 12.6, at: Date.parse('2026-10-19T07:48:00Z'),
  segments: [{ kind: 'text', text: "I've queued all three, and none has run yet." }],
  confirms: [
    { token: 'c_a', action: 'send', label: 'Message “Automations”', detail: 'From now on, skip draft PRs.', state: 'open' },
    { token: 'c_b', action: 'pr', label: 'Close phnx-labs/agents#4281', detail: 'WIP: blog draft', state: 'open' },
    { token: 'c_c', action: 'start', label: 'Start codex', detail: 'Fix the flaky console test', state: 'open' },
  ],
  refs: [{ kind: 'session', id: 'c106a56b-2ccb', title: 'Rush account creation' }], live: false,
};
const model = (over: Partial<LeadTabModel> = {}): LeadTabModel => ({ project: 'agents', turns: [held], busy: false, mic: 'idle', model: 'opus', state: 'warm', host: 'yosemite-s0', loading: false, now: Date.now(), ...over });

deliver({ type: 'tab', tab: 'lead' });
deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model()) });

test('the page draws no tab row: the tabs are buttons in VS Code\'s row (owner, 2026-11-05 2:21 AM), so the Lead starts at the top', () => {
  expect(document.querySelector('.tab, .tabs, [role="tablist"]')).toBeNull();
  expect(el('.frow').hidden).toBe(true);
  expect(el('main').getAttribute('aria-label')).toBe('Lead');
});

test('Enter in the Lead box asks once with the trimmed words; Shift+Enter does not', () => {
  const input = el('#lead-input') as unknown as HTMLTextAreaElement;
  input.value = '  what is blocked on me?  ';
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }) as unknown as Event);
  expect(sent.filter((m) => m.type === 'leadAsk')).toEqual([]);
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  expect(sent.filter((m) => m.type === 'leadAsk')).toEqual([{ type: 'leadAsk', text: 'what is blocked on me?' }]);
  expect(input.value).toBe('');
});

test('a redraw keeps the words being typed, and the mic state reaches the kept box', () => {
  const input = el('#lead-input') as unknown as HTMLTextAreaElement;
  input.value = 'half a thought';
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mic: 'listening' })) });
  expect((el('#lead-input') as unknown as HTMLTextAreaElement).value).toBe('half a thought');
  expect(el('.lead-ask .reply-box').classList.contains('listening')).toBe(true);
  expect(el('.lead-ask .dictation').hidden).toBe(false);
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model()) });
  expect(el('.lead-ask .reply-box').classList.contains('listening')).toBe(false);
});

test('the mic posts leadTalk', () => {
  el('#lead-mic').click();
  expect(sent.filter((m) => m.type === 'leadTalk').length).toBe(1);
});

test('one action’s ✓ confirms only that token; ✓ Confirm all sends every open token', () => {
  el('[data-lead-confirm="c_b"]').click();
  expect(sent.filter((m) => m.type === 'leadConfirm')).toEqual([{ type: 'leadConfirm', key: 'c_b' }]);
  el('[data-lead-confirm-all]').click();
  expect(sent.filter((m) => m.type === 'leadConfirmAll')).toEqual([{ type: 'leadConfirmAll', tokens: 'c_a c_b c_c' }]);
});

test('a session the Lead named opens through the host', () => {
  el('[data-lead-ref]').click();
  expect(sent.filter((m) => m.type === 'leadRef')).toEqual([{ type: 'leadRef', ref: { kind: 'session', id: 'c106a56b-2ccb', title: 'Rush account creation' }, external: false }]);
});

test('the Lead adds no header: no speaker, no ⟳, and ⇅ has nothing to open', () => {
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model()) });
  expect(el('.sctl').querySelectorAll('button').length).toBe(1);
  expect(el('.sctl button').hasAttribute('disabled')).toBe(true);
  expect(document.querySelector('[data-lead-speak], [data-lead-refresh]')).toBeNull();
});

test('a new turn keeps the newest words in view when the viewer was at the end, and leaves a viewer who scrolled up', () => {
  // happy-dom has no layout: each drawn turn adds 180 px, so the page grows only when the patch draws it.
  const main = el('main');
  Object.defineProperty(main, 'clientHeight', { configurable: true, get: () => 400 });
  Object.defineProperty(main, 'scrollHeight', { configurable: true, get: () => 820 + 180 * main.querySelectorAll('.lt-lead').length });
  const ask: TabTurn = { key: 't_4', ask: 'Wait, why are you asking it to redraw the screenshot?', at: Date.now(), segments: [], confirms: [], refs: [], live: true };
  main.scrollTop = 600;
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ turns: [held, ask], busy: true })) });
  expect(main.scrollTop).toBe(1180);
  main.scrollTop = 200;
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ turns: [held, ask, { ...ask, key: 't_5' }], busy: true })) });
  expect(main.scrollTop).toBe(200);
});

test('a failed turn offers Ask again, which asks its own words once; a busy Lead greys it', () => {
  const failed: TabTurn = { key: 't_9', ask: 'what needs me?', segments: [], confirms: [], refs: [], error: 'Failed to authenticate: OAuth session expired', live: false };
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ turns: [failed], busy: true })) });
  expect((el('[data-lead-again]') as unknown as HTMLButtonElement).disabled).toBe(true);
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ turns: [failed] })) });
  const before = sent.filter((m) => m.type === 'leadAsk').length;
  const again = el('[data-lead-again]');
  again.click();
  again.click();
  expect(sent.filter((m) => m.type === 'leadAsk').slice(before)).toEqual([{ type: 'leadAsk', text: 'what needs me?' }]);
});

test('a failed turn a Confirm started has no words to ask again, so it offers no button', () => {
  const confirmed: TabTurn = { key: 't_10', ask: '', segments: [], confirms: [], refs: [], error: 'agents send refused', live: false };
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ turns: [confirmed] })) });
  expect(document.querySelector('.lt-err')).not.toBeNull();
  expect(document.querySelector('[data-lead-again]')).toBeNull();
});

// Your move: one Send answers every drafted row through the same `answer` a card's ★ sends;
// × leaves a row out, ✎ changes its words first, and an owner's own call is one click.
const yourMove = (undo = false): LeadMove => ({
  undo,
  yours: [{ n: 1, key: 'zion/own/1', sessionId: 'own', host: 'zion', title: 'Pricing page', question: 'Publish the new prices?', priority: 2, waitedMs: 60_000, choices: [{ id: 'a', label: 'Publish' }, { id: 'b', label: 'Hold' }] }],
  drafted: [
    { n: 2, key: 'zion/d1/1', sessionId: 'd1', host: 'zion', title: 'Deploy API', question: 'Staging or prod?', priority: 1, waitedMs: 1, draft: { label: 'Staging', choiceId: '1' }, choices: [] },
    { n: 3, key: 'zion/d2/1', sessionId: 'd2', host: 'zion', title: 'Fix flaky test', question: 'Rebase first?', priority: 3, waitedMs: 1, draft: { label: 'Yes, rebase on main', text: 'Yes, rebase on main' }, choices: [] },
    { n: 4, key: 'zion/d3/1', sessionId: 'd3', host: 'zion', title: 'Docs', question: 'Ship the draft?', priority: 0, waitedMs: 1, draft: { label: 'Ship it', text: 'Ship it' }, choices: [] },
  ],
  alerts: [], moved: [],
});
const answers = () => sent.filter((m) => m.type === 'answer');

test('Send N drafts answers every drafted row once; × leaves one out and ✎ sends the owner\'s words in its place', () => {
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ turns: [], move: yourMove() })) });
  const send = el('[data-lm-send-all]') as unknown as HTMLButtonElement;
  expect(send.textContent).toBe('Send 3 drafts');
  el('.lm-row[data-ask="zion/d3/1"] [data-lm-skip]').click();
  expect(send.textContent).toBe('Send 2 drafts');
  expect(el('.lm-row[data-ask="zion/d3/1"]').classList.contains('skip')).toBe(true);
  el('.lm-row[data-ask="zion/d2/1"] [data-lm-edit]').click();
  const ta = el('.lm-row[data-ask="zion/d2/1"] .dr textarea') as unknown as HTMLTextAreaElement;
  expect(ta.value).toBe('Yes, rebase on main');
  ta.value = 'No, just rerun it';
  ta.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  expect(el('.lm-row[data-ask="zion/d2/1"] .dt').textContent).toBe('No, just rerun it');
  // A stream tick redraws the rows; what the owner chose stays.
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ turns: [], move: yourMove() })) });
  expect(el('.lm-row[data-ask="zion/d2/1"] .dt').textContent).toBe('No, just rerun it');
  expect((el('[data-lm-send-all]') as unknown as HTMLButtonElement).textContent).toBe('Send 2 drafts');
  const before = answers().length;
  el('[data-lm-send-all]').click();
  expect(answers().slice(before)).toEqual([
    { type: 'answer', key: 'zion/d1/1', choice: '1', text: undefined },
    { type: 'answer', key: 'zion/d2/1', choice: undefined, text: 'No, just rerun it' },
  ]);
  expect((el('[data-lm-send-all]') as unknown as HTMLButtonElement).disabled).toBe(true);
  el('[data-lm-send-all]').click();
  expect(answers().length).toBe(before + 2);
});

test('the CLI\'s receipt marks each row Sent or says why not', () => {
  deliver({ type: 'answered', key: 'zion/d1/1' });
  deliver({ type: 'answered', key: 'zion/d2/1', error: 'Not delivered: tab closed' });
  expect(el('.lm-row[data-ask="zion/d1/1"]').classList.contains('sent')).toBe(true);
  expect(el('.lm-row[data-ask="zion/d1/1"] .st').textContent).toBe('Sent');
  expect(el('.lm-row[data-ask="zion/d2/1"] .st').textContent).toBe('Not sent: Not delivered: tab closed');
  // A failed one goes back into the batch.
  expect((el('[data-lm-send-all]') as unknown as HTMLButtonElement).textContent).toBe('Send 1 draft');
});

test('an owner\'s own call is one click on its choice', () => {
  const before = answers().length;
  el('.lm-row[data-ask="zion/own/1"] .lm-opt[data-choice="b"]').click();
  expect(answers().slice(before)).toEqual([{ type: 'answer', key: 'zion/own/1', choice: 'b', text: undefined }]);
  expect((el('.lm-row[data-ask="zion/own/1"] .lm-opt[data-choice="a"]') as unknown as HTMLButtonElement).disabled).toBe(true);
});

// Review of #349 (2026-12-29): each of these was reproduced against the real page script.
const one = (key: string, draft: { label: string; text?: string; choiceId?: string }, undo = false, extra: Partial<LeadMove> = {}): LeadMove => ({
  undo, alerts: [], moved: [], yours: [], drafted: [{ n: 1, key, sessionId: key, host: 'zion', title: 'Deploy', question: 'Where to?', priority: 1, waitedMs: 1, draft, choices: [] }], ...extra,
});
const draw = (m: LeadMove) => deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ turns: [], move: m })) });
const row = (key: string) => el(`.lm-row[data-ask="${key}"]`);
const sentFor = (key: string) => answers().filter((a) => a.key === key);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const noteEl = () => el('.hnote');

test('a draft the Lead rewrites under the same ask shows and sends the new words', () => {
  draw(one('rev/1', { label: 'Deploy to STAGING', choiceId: '1' }));
  draw(one('rev/1', { label: 'Deploy to PROD', choiceId: '2' }));
  expect(row('rev/1').querySelector('.dt')!.textContent).toBe('Deploy to PROD');
  el('[data-lm-send-all]').click();
  expect(sentFor('rev/1')).toEqual([{ type: 'answer', key: 'rev/1', choice: '2', text: undefined }]);
});

test('✎ on a choice draft left as it was still answers with the choice', () => {
  draw(one('ch/1', { label: 'Ship with the release', choiceId: 'ship' }));
  row('ch/1').querySelector<HTMLElement>('[data-lm-edit]')!.click();
  const ta = row('ch/1').querySelector('textarea') as unknown as HTMLTextAreaElement;
  ta.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  el('[data-lm-send-all]').click();
  expect(sentFor('ch/1')).toEqual([{ type: 'answer', key: 'ch/1', choice: 'ship', text: undefined }]);
});

test('an open question and words half typed into ✎ survive a redraw', () => {
  draw(one('keep/1', { label: 'x', text: 'x' }));
  row('keep/1').querySelector<HTMLElement>('.q')!.click();
  draw(one('keep/1', { label: 'x', text: 'x' }));
  expect(row('keep/1').classList.contains('open')).toBe(true);
  row('keep/1').querySelector<HTMLElement>('[data-lm-edit]')!.click();
  const ta = row('keep/1').querySelector('textarea') as unknown as HTMLTextAreaElement;
  ta.value = 'half typed';
  ta.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  const own = { n: 1, key: 'keep-own/1', sessionId: 'o', host: 'zion', title: 'N', question: 'q', priority: 1, waitedMs: 1, choices: [] };
  draw({ ...one('keep/1', { label: 'x', text: 'x' }), yours: [own] });
  expect((row('keep/1').querySelector('textarea') as unknown as HTMLTextAreaElement).value).toBe('half typed');
  expect((row('keep/1').querySelector('.dt') as unknown as HTMLElement).hidden).toBe(true);
});

test('with Settings > Undo the batch goes when the wait ends, exactly as the owner saw it', async () => {
  draw(one('go/1', { label: 'Rerun it', text: 'Rerun it' }, true));
  el('[data-lm-send-all]').click();
  expect(sentFor('go/1')).toEqual([]);
  expect(row('go/1').querySelector('.st')!.textContent).toBe('Sending in 5 s…');
  draw(one('go/1', { label: 'Rerun it', text: 'Rerun it' }, true));
  await wait(5300);
  expect(sentFor('go/1')).toEqual([{ type: 'answer', key: 'go/1', choice: undefined, text: 'Rerun it' }]);
}, 12_000);

test('a draft rewritten or removed during the wait is dropped and named; the rest still goes', async () => {
  const two = (a: { label: string; text?: string; choiceId?: string }, b: boolean): LeadMove => ({
    undo: true, alerts: [], moved: [], yours: b ? [] : [{ n: 1, key: 'rm/1', sessionId: 'rm', host: 'zion', title: 'R', question: 'q?', priority: 1, waitedMs: 1, choices: [] }],
    drafted: [
      { n: 2, key: 'rw/1', sessionId: 'rw', host: 'zion', title: 'W', question: 'Where?', priority: 1, waitedMs: 1, draft: a, choices: [] },
      ...(b ? [{ n: 3, key: 'rm/1', sessionId: 'rm', host: 'zion', title: 'R', question: 'q?', priority: 1, waitedMs: 1, draft: { label: 'ok', text: 'ok' }, choices: [] }] : []),
      { n: 4, key: 'ok/1', sessionId: 'okk', host: 'zion', title: 'K', question: 'q?', priority: 1, waitedMs: 1, draft: { label: 'fine', text: 'fine' }, choices: [] },
    ],
  });
  draw(two({ label: 'Deploy to STAGING', choiceId: '1' }, true));
  el('[data-lm-send-all]').click();
  // The Lead rewrites one draft and the owner's skip on its held row removes another.
  draw(two({ label: 'Deploy to PROD', choiceId: '2' }, false));
  expect(noteEl().querySelector('span')!.textContent).toBe('Sending 1 answer in 5 s. 2 changed, not sent');
  await wait(5300);
  expect([...sentFor('rw/1'), ...sentFor('rm/1')]).toEqual([]);
  expect(sentFor('ok/1')).toEqual([{ type: 'answer', key: 'ok/1', choice: undefined, text: 'fine' }]);
  expect(noteEl().querySelector('span')!.textContent).toBe('Sent 1. 2 changed, not sent.');
}, 12_000);

test('an ask that closes during the wait is named, and the rest still goes', async () => {
  const m = (both: boolean): LeadMove => ({ undo: true, alerts: [], moved: [], yours: [], drafted: [
    ...(both ? [{ n: 1, key: 'gone/1', sessionId: 'g1', host: 'zion', title: 'G', question: 'q?', priority: 1, waitedMs: 1, draft: { label: 'ok', text: 'ok' }, choices: [] }] : []),
    { n: 2, key: 'stay/1', sessionId: 'g2', host: 'zion', title: 'S', question: 'q?', priority: 1, waitedMs: 1, draft: { label: 'ok', text: 'ok' }, choices: [] },
  ] });
  draw(m(true));
  el('[data-lm-send-all]').click();
  draw(m(false));
  expect(noteEl().querySelector('span')!.textContent).toBe('Sending 1 answer in 5 s. 1 answer not sent: its ask left the list');
  await wait(5300);
  expect(sentFor('gone/1')).toEqual([]);
  expect(sentFor('stay/1').length).toBe(1);
}, 12_000);

test('✎ during the wait takes the row out of it', async () => {
  draw(one('ed/1', { label: 'ok', text: 'ok' }, true));
  el('[data-lm-send-all]').click();
  row('ed/1').querySelector<HTMLElement>('[data-lm-edit]')!.click();
  expect(row('ed/1').querySelector('.st')!.textContent).toBe('');
  await wait(5300);
  expect(sentFor('ed/1')).toEqual([]);
}, 12_000);

test('a ✎ box the owner empties leaves its row out of Send, never falling back to the Lead\'s words', () => {
  draw({ ...one('clr/1', { label: 'Delete it', text: 'Delete it' }), drafted: [...one('clr/1', { label: 'Delete it', text: 'Delete it' }).drafted, { n: 2, key: 'clr2/1', sessionId: 'c2', host: 'zion', title: 'C', question: 'q?', priority: 1, waitedMs: 1, draft: { label: 'ok', text: 'ok' }, choices: [] }] });
  row('clr/1').querySelector<HTMLElement>('[data-lm-edit]')!.click();
  const ta = row('clr/1').querySelector('textarea') as unknown as HTMLTextAreaElement;
  ta.value = '';
  ta.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  expect(el('[data-lm-send-all]').textContent).toBe('Send 1 draft');
  el('[data-lm-send-all]').click();
  expect(sentFor('clr/1')).toEqual([]);
  expect(sentFor('clr2/1').length).toBe(1);
});

test('a redraw keeps the ✎ box itself, so the caret stays where the owner left it', () => {
  const m = one('car/1', { label: 'Rerun the test once', text: 'Rerun the test once' });
  draw(m);
  row('car/1').querySelector<HTMLElement>('[data-lm-edit]')!.click();
  const ta = row('car/1').querySelector('textarea') as unknown as HTMLTextAreaElement;
  ta.setSelectionRange(5, 5);
  draw(m);
  const after = row('car/1').querySelector('textarea') as unknown as HTMLTextAreaElement;
  expect(after).toBe(ta);
  expect(after.selectionStart).toBe(5);
  expect(document.activeElement).toBe(after as unknown as Element);
});

test('words typed into an owner call\'s box become the ✎ words when the Lead then drafts it', () => {
  const owner = { n: 1, key: 'typ/1', sessionId: 'typ', host: 'zion', title: 'T', question: 'q?', priority: 1, waitedMs: 1, choices: [] };
  draw({ undo: false, alerts: [], moved: [], yours: [owner], drafted: [] });
  const box = row('typ/1').querySelector('[data-lm-reply]') as unknown as HTMLInputElement;
  box.value = 'my own words';
  box.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  draw(one('typ/1', { label: 'ok', text: 'ok' }));
  const ta = row('typ/1').querySelector('.dr textarea') as unknown as HTMLTextAreaElement;
  expect(ta.value).toBe('my own words');
  // Carried-over words are not committed: the row stays out of Send until Enter.
  expect(el('[data-lm-send-all]').textContent).toBe('Send 0 drafts');
  expect(el('.lm-ed').textContent).toBe('1 being edited');
  el('[data-lm-send-all]').click();
  expect(sentFor('typ/1')).toEqual([]);
  ta.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  expect(el('.lm-ed').textContent).toBe('');
  el('[data-lm-send-all]').click();
  expect(sentFor('typ/1')).toEqual([{ type: 'answer', key: 'typ/1', choice: undefined, text: 'my own words' }]);
});

test('words discarded with Esc in an owner call\'s box never come back, so Send posts the Lead\'s draft', () => {
  const owner = { n: 1, key: 'esc/1', sessionId: 'esc', host: 'zion', title: 'E', question: 'Delete the branch?', priority: 1, waitedMs: 1, choices: [] };
  draw({ undo: false, alerts: [], moved: [], yours: [owner], drafted: [] });
  const box = row('esc/1').querySelector('[data-lm-reply]') as unknown as HTMLInputElement;
  box.value = 'yes, delete the branch';
  box.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  box.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }) as unknown as Event);
  draw({ undo: false, alerts: [], moved: [], yours: [owner], drafted: [] });
  expect((row('esc/1').querySelector('[data-lm-reply]') as unknown as HTMLInputElement).value).toBe('');
  draw(one('esc/1', { label: 'Keep the branch', text: 'Keep the branch' }));
  expect(row('esc/1').querySelector('.dr textarea')).toBeNull();
  el('[data-lm-send-all]').click();
  expect(sentFor('esc/1')).toEqual([{ type: 'answer', key: 'esc/1', choice: undefined, text: 'Keep the branch' }]);
});

test('the host moving the tab, a project change and the panel hiding each cancel the wait and say so', async () => {
  draw(one('host/1', { label: 'ok', text: 'ok' }, true));
  el('[data-lm-send-all]').click();
  deliver({ type: 'tab', tab: 'tickets' });
  expect(noteEl().querySelector('span')!.textContent).toBe('Answer not sent: the tab changed before it went.');
  deliver({ type: 'tab', tab: 'lead' });
  draw(one('host/1', { label: 'ok', text: 'ok' }, true));
  el('[data-lm-send-all]').click();
  deliver({ type: 'hidden' });
  expect(noteEl().querySelector('span')!.textContent).toBe('Answer not sent: the panel was hidden before it went.');
  el('[data-lm-send-all]').click();
  deliver({ type: 'project', name: 'first' });
  deliver({ type: 'project', name: 'second' });
  expect(noteEl().querySelector('span')!.textContent).toBe('Answer not sent: the project changed before it went.');
  await wait(5300);
  expect(sentFor('host/1')).toEqual([]);
}, 12_000);

test('× during the wait takes the row out, and nothing goes', async () => {
  draw(one('skip/1', { label: 'Delete the branch', text: 'Delete the branch' }, true));
  el('[data-lm-send-all]').click();
  row('skip/1').querySelector<HTMLElement>('[data-lm-skip]')!.click();
  expect(row('skip/1').querySelector('.st')!.textContent).toBe('');
  expect(noteEl().hidden).toBe(true);
  await wait(5300);
  expect(sentFor('skip/1')).toEqual([]);
}, 12_000);

test('a second send inside the wait joins the first under one Undo, which takes back both', async () => {
  const own = { n: 1, key: 'two-own/1', sessionId: 'p', host: 'zion', title: 'P', question: 'Publish?', priority: 1, waitedMs: 1, choices: [{ id: 'a', label: 'Publish' }] };
  draw(one('two-d/1', { label: 'ok', text: 'ok' }, true, { yours: [own] }));
  row('two-own/1').querySelector<HTMLElement>('.lm-opt')!.click();
  await wait(2000);
  el('[data-lm-send-all]').click();
  expect(noteEl().querySelector('span')!.textContent).toBe('Sending 2 answers in 5 s');
  await wait(3300);
  expect(noteEl().hidden).toBe(false);
  expect([...sentFor('two-own/1'), ...sentFor('two-d/1')]).toEqual([]);
  noteEl().querySelector<HTMLElement>('[data-undo]')!.click();
  await wait(2500);
  expect([...sentFor('two-own/1'), ...sentFor('two-d/1')]).toEqual([]);
  expect(row('two-d/1').querySelector('.st')!.textContent).toBe('');
}, 15_000);

test('after Undo, a new send waits its own full 5 s: the old wait never fires it early', async () => {
  draw(one('again/1', { label: 'ok', text: 'ok' }, true));
  el('[data-lm-send-all]').click();
  await wait(2000);
  noteEl().querySelector<HTMLElement>('[data-undo]')!.click();
  el('[data-lm-send-all]').click();
  await wait(3500);
  expect(sentFor('again/1')).toEqual([]);
  await wait(2000);
  expect(sentFor('again/1')).toEqual([{ type: 'answer', key: 'again/1', choice: undefined, text: 'ok' }]);
}, 12_000);

test('leaving the Lead tab cancels what is still waiting', async () => {
  draw(one('leave/1', { label: 'ok', text: 'ok' }, true));
  el('[data-lm-send-all]').click();
  deliver({ type: 'choose', tab: 'sessions' });
  expect(noteEl().querySelector('span')!.textContent).toBe('Answer not sent: you left the Lead before it went.');
  deliver({ type: 'tab', tab: 'lead' });
  await wait(5300);
  expect(sentFor('leave/1')).toEqual([]);
}, 12_000);

// Auto: the switch, Undo on what the Lead is about to do, Start reviewer on a review ask, and the
// countdown the page ticks itself.
const pending = (left: number) => [{ token: 'a_1', action: 'answer' as const, label: 'Answer “Graph API run”', detail: 'Yes, start with the token run.', sessionId: 's-1', key: 'zion/s-1/1', state: 'pending' as const, runAtMs: Date.now() + left, at: Date.now() - 1_000 }];
const reviewMove = (): LeadMove => ({ undo: false, alerts: [], moved: [], drafted: [], yours: [{ n: 1, key: 'zion/pr/r', sessionId: 'pr', host: 'zion', title: 'Open source fix', question: 'Review PR #77 before merge', priority: 0, waitedMs: 60_000, choices: [], review: true }] });

test('the mode switch posts the other mode once, and never the one already on', () => {
  deliver({ type: 'tab', tab: 'lead' });
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'ask' })) });
  el('[data-lead-mode="ask"]').click();
  expect(sent.filter((m) => m.type === 'leadMode')).toEqual([]);
  el('[data-lead-mode="auto"]').click();
  el('[data-lead-mode="auto"]').click();
  expect(sent.filter((m) => m.type === 'leadMode')).toEqual([{ type: 'leadMode', value: 'auto' }]);
  // A redraw before the host answers keeps the switch off; its answer gives it back.
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'ask' })) });
  expect((el('[data-lead-mode="ask"]') as unknown as HTMLButtonElement).disabled).toBe(true);
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'auto' })) });
  deliver({ type: 'leadActed' });
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'auto' })) });
  expect((el('[data-lead-mode="ask"]') as unknown as HTMLButtonElement).disabled).toBe(false);
  // A change the CLI refused: the host answers with no redraw after it, and the switch works again.
  el('[data-lead-mode="ask"]').click();
  expect((el('[data-lead-mode="ask"]') as unknown as HTMLButtonElement).disabled).toBe(true);
  deliver({ type: 'leadActed' });
  expect((el('[data-lead-mode="ask"]') as unknown as HTMLButtonElement).disabled).toBe(false);
  expect((el('[data-lead-mode="auto"]') as unknown as HTMLButtonElement).disabled).toBe(false);
  expect(el('[data-lead-mode="auto"]').getAttribute('aria-pressed')).toBe('true');
});

test('the countdown ticks in the page with no redraw, and Undo posts the token once', async () => {
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'auto', auto: pending(3_500), move: yourMove() })) });
  const left = el('.la-left');
  expect(left.textContent).toBe('Sends in 4 s');
  await Bun.sleep(1_100);
  expect(left.textContent).toBe('Sends in 3 s');
  expect(Number.parseFloat((el('.la-bar i') as unknown as HTMLElement).style.width)).toBeLessThan(60);
  const undo = el('[data-lead-undo="a_1"]');
  undo.click();
  undo.click();
  expect(sent.filter((m) => m.type === 'leadUndo')).toEqual([{ type: 'leadUndo', key: 'a_1' }]);
  expect(undo.textContent).toBe('Undoing…');
  // A redraw while the Undo runs never arms the button again.
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'auto', auto: pending(2_000), move: yourMove() })) });
  expect((el('[data-lead-undo="a_1"]') as unknown as HTMLButtonElement).disabled).toBe(true);
  expect(el('[data-lead-undo="a_1"]').textContent).toBe('Undoing…');
  deliver({ type: 'leadActed' });
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'auto', auto: pending(2_000), move: yourMove() })) });
  expect((el('[data-lead-undo="a_1"]') as unknown as HTMLButtonElement).disabled).toBe(false);
});

test('Start reviewer posts the ask\'s key once and shows what the host says', () => {
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'ask', move: reviewMove() })) });
  const b = el('[data-lead-review]') as unknown as HTMLButtonElement;
  b.click();
  b.click();
  expect(sent.filter((m) => m.type === 'leadReview')).toEqual([{ type: 'leadReview', key: 'zion/pr/r' }]);
  expect(el('.lm-row.review .st').textContent).toBe('Starting a reviewer…');
  expect(sent.filter((m) => m.type === 'answer' && m.key === 'zion/pr/r')).toEqual([]);
  deliver({ type: 'leadReviewed', key: 'zion/pr/r', error: 'no reviewer agent is configured' });
  expect(el('.lm-row.review .st').textContent).toBe('Not started: no reviewer agent is configured');
  expect(b.disabled).toBe(false);
  // A redraw keeps what the host said until the ask closes.
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ mode: 'ask', move: reviewMove() })) });
  expect(el('.lm-row.review .st').textContent).toBe('Not started: no reviewer agent is configured');
  deliver({ type: 'leadReviewed', key: 'zion/pr/r', running: true });
  expect(el('.lm-row.review .st').textContent).toBe('A reviewer is already running');
  deliver({ type: 'leadReviewed', key: 'zion/pr/r' });
  expect(el('.lm-row.review .st').textContent).toBe('Reviewer started');
});

test('a held draft is the owner\'s one click, never in Send N drafts', () => {
  const m: LeadMove = { ...yourMove(), yours: [{ n: 1, key: 'zion/h/1', sessionId: 'h', host: 'zion', title: 'Docs', question: 'Delete the old page?', priority: 0, waitedMs: 1, choices: [], held: { why: 'undone', label: 'Yes, delete it', text: 'Yes, delete it' } }] };
  deliver({ type: 'html', tab: 'lead', html: renderLeadTab(model({ move: m })) });
  const before = answers().length;
  el('[data-lm-send-all]').click();
  expect(answers().slice(before).some((a) => a.key === 'zion/h/1')).toBe(false);
  el('.lm-row.held .lm-opt.lead').click();
  expect(answers().slice(before).filter((a) => a.key === 'zion/h/1')).toEqual([{ type: 'answer', key: 'zion/h/1', choice: undefined, text: 'Yes, delete it' }]);
});
