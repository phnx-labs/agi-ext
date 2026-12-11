// The Project panel's real webview script, run in happy-dom against the real card
// markup (testdata/session-rows.asks.json). With Settings' 5 s Undo, an answer waits
// before its one `answer` message, a key 1-9 answers the selected card, a redraw keeps
// the countdown, and the CLI's error lands on the card. By default it goes at once.
import { afterAll, expect, mock, test } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS, renderSessions } = await import('../core/projectPanel');
// Listed cards answer asks in the Extended view; Default's listed card shows the title row, update and what it made.
const EXTENDED = { ...DEFAULT_SESSION_PREFS, view: 'extended' as const };
const { DEFAULT_CARD_SETTINGS } = await import('../core/settings');
const UNDO = { ...DEFAULT_CARD_SETTINGS, asks: 'answers' as const, answerUndo: 'five' as const };

const ROWS = JSON.parse(fs.readFileSync(path.join(import.meta.dir, '..', 'core', 'testdata', 'session-rows.asks.json'), 'utf8'));
const NOW = Date.parse('2026-10-14T01:37:00Z');
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agents', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const draw = (selectedId: string | null, cards = UNDO) => renderSessions(ROWS, NOW, { selectedId, here: HERE, prefs: EXTENDED, cards });
const KEY = 'yosemite-m5/9b1f0c2e-publish/b-7f3a';

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const sent: { type: string; key?: string; choice?: string; text?: string }[] = [];
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script>/)![1];
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: (m: { type: string }) => sent.push(m), getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* the thumbnails are not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const ask = () => document.querySelector(`.ask[data-ask="${KEY}"]`)!;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

deliver({ type: 'tab', tab: 'sessions' });
deliver({ type: 'html', tab: 'sessions', html: draw(null) });

test('a click holds the answer 5 s with Undo; Undo sends nothing', async () => {
  (ask().querySelector('[data-choice="yes-publish-from-zion"]') as unknown as HTMLElement).click();
  expect(ask().querySelector('.asend')!.textContent).toBe('Sending “Yes, publish from zion” in 5s · Undo');
  expect((ask().querySelector('.opts') as unknown as HTMLElement).hidden).toBe(true);
  (ask().querySelector('[data-ask-undo]') as unknown as HTMLElement).click();
  expect((ask().querySelector('.asend') as unknown as HTMLElement).hidden).toBe(true);
  expect((ask().querySelector('.opts') as unknown as HTMLElement).hidden).toBe(false);
  await sleep(1100);
  expect(sent.filter((m) => m.type === 'answer')).toEqual([]);
});

test('key 2 answers the selected card; a redraw keeps the countdown; after 5 s one answer message goes; the CLI error shows on the card', async () => {
  deliver({ type: 'html', tab: 'sessions', html: draw('9b1f0c2e-publish') });
  document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: '2', bubbles: true }));
  expect(ask().querySelector('.asend')!.textContent).toBe('Sending “Copy the token to m5” in 5s · Undo');
  await sleep(1100);
  deliver({ type: 'html', tab: 'sessions', html: draw('9b1f0c2e-publish') });
  expect(ask().querySelector('.asend')!.textContent).toBe('Sending “Copy the token to m5” in 4s · Undo');
  await sleep(4100);
  expect(sent.filter((m) => m.type === 'answer')).toEqual([{ type: 'answer', key: KEY, choice: 'copy-the-token-to-m5', text: undefined }]);
  expect(ask().querySelector('.asend')!.textContent).toBe('Sending “Copy the token to m5”…');
  deliver({ type: 'answered', key: KEY, error: 'Not delivered: the terminal is gone' });
  expect(ask().querySelector('.asend')!.className).toBe('asend err');
  expect(ask().querySelector('.asend')!.textContent).toBe('Not sent: Not delivered: the terminal is gone');
  // The answers come back so it can be tried again.
  expect((ask().querySelector('.opts') as unknown as HTMLElement).hidden).toBe(false);
}, 15_000);

test('Other… opens a reply box; Enter holds the typed words like any answer', () => {
  const card = document.querySelector('.ask[data-ask="yosemite-m6/e4d2a913-cards/b-5a01"]')!;
  (card.querySelector('[data-ask-other]') as unknown as HTMLElement).click();
  const input = card.querySelector('[data-ask-input]') as unknown as HTMLInputElement;
  expect((card.querySelector('.aother') as unknown as HTMLElement).hidden).toBe(false);
  input.value = 'Longest wait, but blocked agents first';
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
  expect(card.querySelector('.asend')!.textContent).toBe('Sending “Longest wait, but blocked agents first” in 5s · Undo');
  (card.querySelector('[data-ask-undo]') as unknown as HTMLElement).click();
});

test('an answer whose card leaves the list before its 5 s is not sent', async () => {
  const before = sent.filter((m) => m.type === 'answer').length;
  deliver({ type: 'html', tab: 'sessions', html: draw(null) });
  (ask().querySelector('[data-choice="wait-until-morning"]') as unknown as HTMLElement).click();
  const without = renderSessions(ROWS.filter((r: { sessionId: string }) => r.sessionId !== '9b1f0c2e-publish'), NOW, { selectedId: null, here: HERE, prefs: EXTENDED, cards: UNDO });
  deliver({ type: 'html', tab: 'sessions', html: without });
  await sleep(5300);
  expect(sent.filter((m) => m.type === 'answer').length).toBe(before);
  expect(document.querySelector('.hnote')!.textContent).toContain('Answer not sent: its card left the list before it went.');
}, 15_000);

test('by default an answer goes at once; from the list it selects its agent without changing the tab in front (owner video, 2026-11-07 0:04)', () => {
  deliver({ type: 'html', tab: 'sessions', html: draw(null, { ...DEFAULT_CARD_SETTINGS, asks: 'answers' }) });
  const from = sent.length;
  (ask().querySelector('[data-choice="yes-publish-from-zion"]') as unknown as HTMLElement).click();
  const card = ask().closest('.card') as unknown as HTMLElement;
  expect(sent.slice(from)).toEqual([
    { type: 'select', sessionId: '9b1f0c2e-publish', host: card.dataset.host, focus: false, answer: true },
    { type: 'answer', key: KEY, choice: 'yes-publish-from-zion', text: undefined },
  ]);
  expect(ask().querySelector('.asend')!.textContent).toBe('Sending “Yes, publish from zion”…');
});

test('a listed card with no tab here hides from multi-select, its ⋯ gone (owner video, 2026-12-09 7:59 PM)', () => {
  deliver({ type: 'html', tab: 'sessions', html: draw(null) });
  const card = document.querySelector('.grp .card[data-tab="0"]') as unknown as HTMLElement;
  expect(card.querySelector('.cmore')).toBeNull();
  card.dispatchEvent(new window.MouseEvent('click', { bubbles: true, metaKey: true }) as unknown as Event);
  const from = sent.length;
  (document.querySelector('.bulk [data-bulk="close"]') as unknown as HTMLElement).click();
  expect(sent.slice(from)).toEqual([{ type: 'hide', targets: [{ sessionId: card.dataset.session!, host: card.dataset.host! }] }]);
});

test('Shift+Enter on a focused card selects it for the same bar, so a keyboard can hide it too', () => {
  deliver({ type: 'html', tab: 'sessions', html: draw(null) });
  const card = document.querySelector('.grp .card[data-tab="0"]') as unknown as HTMLElement;
  card.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }) as unknown as Event);
  expect(card.classList.contains('multi')).toBe(true);
  expect((document.querySelector('.bulk') as unknown as HTMLElement).hidden).toBe(false);
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }) as unknown as Event);
});


test('the Lead\'s draft: its ★ answers with its words like any button; ▾ > Edit the draft opens Other… holding them', () => {
  const rows = ROWS.map((r: { sessionId: string; attention?: object }) => r.sessionId === 'e4d2a913-cards'
    ? { ...r, attention: { ...r.attention, draft: { text: 'Wait for CI, then publish from zion', label: 'Wait for CI, then publish from zion' } } } : r);
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, { selectedId: null, here: HERE, prefs: EXTENDED, cards: { ...DEFAULT_CARD_SETTINGS, asks: 'answers' } }) });
  const box = () => document.querySelector('.ask[data-ask="yosemite-m6/e4d2a913-cards/b-5a01"]')!;
  (box().querySelector('[data-ask-edit]') as unknown as HTMLElement).click();
  const input = box().querySelector('[data-ask-input]') as unknown as HTMLInputElement;
  expect((box().querySelector('.aother') as unknown as HTMLElement).hidden).toBe(false);
  expect(input.value).toBe('Wait for CI, then publish from zion');
  const from = sent.length;
  (box().querySelector('.rec') as unknown as HTMLElement).click();
  expect(sent.slice(from).filter((m) => m.type === 'answer')).toEqual([{ type: 'answer', key: 'yosemite-m6/e4d2a913-cards/b-5a01', choice: undefined, text: 'Wait for CI, then publish from zion' }]);
  expect((box().querySelector('.rec') as unknown as HTMLElement).hidden).toBe(true);
});

test('▾ on a drafted ask stays open through a redraw, and words typed in Other… survive it (review on #215)', () => {
  const drafted = (lastResponse: string) => ROWS.map((r: { sessionId: string; attention?: object }) => r.sessionId === 'e4d2a913-cards'
    ? { ...r, lastResponse, attention: { ...r.attention, draft: { choiceId: 'publish-now', label: 'Publish now' } } } : r);
  const drawn = (lastResponse: string) => renderSessions(drafted(lastResponse), NOW, { selectedId: null, here: HERE, prefs: EXTENDED, cards: { ...DEFAULT_CARD_SETTINGS, asks: 'answers' } });
  deliver({ type: 'html', tab: 'sessions', html: drawn('first') });
  const box = () => document.querySelector('.ask[data-ask="yosemite-m6/e4d2a913-cards/b-5a01"]')!;
  const card = () => box().closest('.card') as unknown as HTMLElement;
  (box().querySelector('.amore-t') as unknown as HTMLElement).click();
  expect(card().classList.contains('ask-open')).toBe(true);
  (box().querySelector('[data-ask-other]') as unknown as HTMLElement).click();
  const input = box().querySelector('[data-ask-input]') as unknown as HTMLInputElement;
  input.value = 'Hold it until the docs land';
  // The agent says something new: the card's hash changes and it is patched in place.
  deliver({ type: 'html', tab: 'sessions', html: drawn('second') });
  expect(card().classList.contains('ask-open')).toBe(true);
  expect(box().querySelector('[data-ask-input]')).toBe(input);
  expect(input.value).toBe('Hold it until the docs land');
});
