// The AGI sidebar's list in happy-dom with the panel's real script (owner, 2026-12-19: "hovering on
// the cards on the left panel ... I'll be able to see the updates on the right side"): resting the
// pointer on a card for 150 ms shows it in the Overview, and no tab comes forward. Leaving the
// sidebar keeps it, so the pointer can cross to the Overview; passing over a card does not peek it.
import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const { DEFAULT_SESSION_PREFS, DEFAULT_CARD_SETTINGS, renderSessions, renderOverview } = await import('../core/projectPanel');
const { bothPanels } = await import('../testing/panelPages');
type Row = import('../core/projectPanel').SessionLike;

const NOW = Date.parse('2026-12-19T22:00:00Z');
const HERE = { device: 'zion', localHost: 'this-mac', workspace: 'agi-ext', editor: 'vscodium' as const, editorName: 'VSCodium', icons: {} };
const row = (id: string, i: number): Row => ({
  sessionId: id, host: 'this-mac', title: `Task ${id}`, label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: `Done with ${id}.`, agentType: 'claude',
  activity: '', ticket: null, lastActivityMs: NOW - i * 60_000, confirmedProject: 'agi', tabHere: true, tabIndex: i + 1,
});
const rows: Row[] = [row('a', 0), row('b', 1), row('c', 2)];
const opts = { selectedId: 'a', frontId: 'a', here: HERE, prefs: DEFAULT_SESSION_PREFS };

const window = new Window();
afterAll(() => window.happyDOM.close());
const { document } = window;
const page = shell('vscode-webview:');
document.body.innerHTML = page.slice(page.indexOf('<body>') + 6, page.indexOf('<script'));
const sent: { type: string; sessionId?: string; host?: string }[] = [];
const script = page.match(/<script[^>]*>([\s\S]*?)<\/script[^>]*>/i)![1];
const main = document.querySelector('main') as unknown as HTMLElement;
(window.HTMLElement.prototype as unknown as { animate(): unknown }).animate = function () { return {}; };
new Function('window', 'document', 'acquireVsCodeApi', 'CSS', 'IntersectionObserver', 'innerWidth', 'innerHeight', script)(
  window, document, () => ({ postMessage: (m: { type: string }) => sent.push(m), getState: () => ({}), setState: () => undefined }), { escape: (s: string) => s.replace(/["\\]/g, '\\$&') },
  class { observe() { /* the thumbnails are not under test */ } unobserve() { /* noop */ } disconnect() { /* noop */ } }, 800, 600,
);
const deliver = (data: unknown) => window.dispatchEvent(new window.MessageEvent('message', { data }));
const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));
const peeks = () => sent.filter((m) => m.type === 'peek');
const top = (id: string) => main.querySelector(`.card[data-session="${id}"] .top`) as unknown as Element;
const over = (id: string) => top(id).dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }) as unknown as Event);
const out = (id: string, to: Element | null) => top(id).dispatchEvent(new window.MouseEvent('mouseout', { bubbles: true, relatedTarget: to as never }) as unknown as Event);
const leave = () => document.documentElement.dispatchEvent(new window.MouseEvent('mouseleave') as unknown as Event);

deliver({ type: 'tab', tab: 'sessions' });
deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, opts) });

test('resting on a card shows it in the Overview, and leaving the sidebar keeps it', async () => {
  sent.length = 0;
  over('b');
  await settle(60);
  expect(peeks()).toEqual([]);
  await settle(140);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
  leave();
  await settle(20);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
});

test('passing over a card on the way out does not peek it', async () => {
  over('c');
  out('c', null);
  sent.length = 0;
  await settle(200);
  expect(peeks()).toEqual([]);
});

test('after the pointer leaves, the same card peeks again (a tab may have come forward meanwhile)', async () => {
  leave();
  sent.length = 0;
  over('b');
  await settle(200);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
});

test('with the Overview at the top of the sidebar, the list does not peek', async () => {
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, overview: 'top' } }) });
  expect(main.querySelector('.front-pin')).not.toBeNull();
  leave();
  sent.length = 0;
  over('c');
  await settle(200);
  expect(peeks()).toEqual([]);
});

test('a peeked card says so in the Overview, and Back to the open tab ends the peek', () => {
  const html = renderOverview(rows, NOW, { ...opts, peek: { sessionId: 'c', host: 'this-mac' } });
  expect(html).toContain('Previewing');
  expect(html).toContain('data-unpeek');
  expect(html).not.toContain('ov-next');
  expect(html).toContain('data-session="c"');
  expect(bothPanels(rows, NOW, opts)).not.toContain('Previewing');
  deliver({ type: 'html', tab: 'sessions', html: html + renderSessions(rows, NOW, opts) });
  sent.length = 0;
  (main.querySelector('button[data-unpeek]') as unknown as HTMLElement).click();
  expect(peeks()).toEqual([{ type: 'peek' }]);
});

test('when the host ends the peek (a tab came forward), the card under the pointer peeks again', async () => {
  deliver({ type: 'html', tab: 'sessions', html: renderSessions(rows, NOW, opts) });
  leave();
  over('b');
  await settle(200);
  deliver({ type: 'unpeeked' });
  sent.length = 0;
  over('b');
  await settle(200);
  expect(peeks()).toEqual([{ type: 'peek', sessionId: 'b', host: 'this-mac' }]);
});

test('resting on the open tab’s own card is not a preview: the Overview keeps ‹ and Next', () => {
  const html = renderOverview(rows, NOW, { ...opts, peek: { sessionId: 'a', host: 'this-mac' } });
  expect(html).not.toContain('Previewing');
  expect(html).toContain('ov-next');
});
