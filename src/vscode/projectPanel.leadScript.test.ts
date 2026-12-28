// The Project panel's ✳ Lead tab: the real webview script in happy-dom, drawing
// renderLeadTab's markup. Enter asks, the mic talks, each held action's ✓ and
// ✓ Confirm all post one message each, a ref opens through the host, and a redraw
// never wipes what you are typing (the box is data-keep; its mic state is copied in).
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';
import type { LeadTabModel, TabTurn } from '../core/leadView';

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
