// The page panel through its real module: links from two agent tabs, the front tab moving
// between them, ⌘D, Esc, ⌥↑ ⌥↓, and the viewer closing the tab. The browser tabs are the
// editor's (`openBrowserTab` and its events), drawn by the double.

import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { vscodeDouble } from '../testing/vscodeDouble';

const { TabInputTerminal } = vscodeDouble();
type Cb = (x?: unknown) => void;
const on: Record<string, Cb[]> = {};
const sub = (k: string) => (cb: Cb) => { (on[k] ??= []).push(cb); return { dispose: () => { on[k] = on[k]!.filter((c) => c !== cb); } }; };
const emit = (k: string, x?: unknown) => { for (const cb of on[k] ?? []) cb(x); };

interface FakeTab { label: string; input: unknown }
interface Page { url: string; title: string; close(): Promise<void> }
const group: { viewColumn: number; tabs: FakeTab[]; activeTab: FakeTab | undefined } = { viewColumn: 1, tabs: [], activeTab: undefined };
const opened: { url: string; viewColumn: unknown; preserveFocus: unknown }[] = [];
let pages: Page[] = [];
const contexts = new Map<string, unknown>();
const commands = new Map<string, (...a: unknown[]) => unknown>();
let tabsSetting = 'beside';
let status = '';

const win = {
  activeTerminal: undefined as unknown,
  activeBrowserTab: undefined as unknown,
  terminals: [] as { name: string }[],
  onDidChangeActiveTerminal: sub('active'),
  onDidCloseTerminal: sub('closeTerminal'),
  tabGroups: { get all() { return [group]; }, get activeTabGroup() { return group; }, onDidChangeTabs: sub('tabs'), onDidChangeTabGroups: sub('groups') },
  openBrowserTab: async (url: string, o: { viewColumn: unknown; preserveFocus: unknown }) => {
    opened.push({ url, ...o });
    const page: Page = { url, title: url, close: async () => { pages = pages.filter((p) => p !== page); emit('closeBrowser', page); } };
    pages.push(page);
    // As the editor does: the new tab is the active browser tab before the promise resolves.
    win.activeBrowserTab = page;
    emit('activeBrowser', page);
    return page;
  },
  onDidCloseBrowserTab: sub('closeBrowser'),
  onDidChangeBrowserTabState: sub('browserState'),
  onDidChangeActiveBrowserTab: sub('activeBrowser'),
  setStatusBarMessage: (text: string) => { status = text; return { dispose() { /* gone */ } }; },
  showWarningMessage: (text: string) => { throw new Error(text); },
};
mock.module('vscode', () => vscodeDouble({
  window: win,
  workspace: { getConfiguration: () => ({ get: (k: string, d: unknown) => (k === 'links.tabs' ? tabsSetting : d) }) },
  commands: {
    registerCommand: (id: string, cb: (...a: unknown[]) => unknown) => { commands.set(id, cb); return { dispose() { commands.delete(id); } }; },
    executeCommand: async (id: string, key?: string, value?: unknown) => { if (id === 'setContext') contexts.set(key!, value); },
  },
}));

const panel = await import('./pagePanel.vscode');
const terminals = await import('./terminals.vscode');

const PLAN = 'https://share.getrush.ai/muqsit/plan';
const PR = 'https://github.com/me/agi-ext/pull/257';
const TICKET = 'https://linear.app/phnx/issue/PHNX-4714';

const refocused: string[] = [];
const term = (name: string) => ({ name, show: (preserveFocus?: boolean) => { if (preserveFocus === false) refocused.push(name); } }) as never;
const agentA = term('CC - plan'), agentB = term('CX - ui'), shell = term('zsh');
const tabA: FakeTab = { label: 'CC - plan', input: new TabInputTerminal() };
const tabB: FakeTab = { label: 'CX - ui', input: new TabInputTerminal() };
win.terminals = [agentA, agentB, shell];
group.tabs = [tabA, tabB];
const AGENT = { title: 'Claude', command: 'claude' } as never;
terminals.register(agentA, 'CL-1-1', AGENT);
terminals.register(agentB, 'CL-1-2', AGENT);

const marks: (string | undefined)[] = [];
panel.registerPagePanel({ subscriptions: [] } as never);
panel.onDidChangePagePanel((url) => marks.push(url));
const front = (tab: FakeTab, t: unknown) => { group.activeTab = tab; win.activeTerminal = t; emit('active'); };
const settle = () => new Promise((r) => setTimeout(r, 5));
const shown = () => pages.map((p) => p.url);

describe('the page panel beside the agent', () => {
  beforeEach(async () => {
    tabsSetting = 'beside';
    front(tabA, agentA);
    await settle();
    // Each test starts with nothing showing; earlier tests' pages stay on their tabs.
    if (pages.length) await commands.get('agents.pagePanel.hide')!();
    opened.length = 0;
    marks.length = 0;
  });

  test('a link from the front agent opens one tab in the next column, without taking focus', async () => {
    expect(panel.openBeside(agentA, PLAN)).toBe(true);
    await settle();
    expect(opened).toEqual([{ url: PLAN, viewColumn: 2, preserveFocus: true }]);
    expect(shown()).toEqual([PLAN]);
    expect(panel.pageBeside()).toBe(PLAN);
    expect(marks.at(-1)).toBe(PLAN);
    expect(contexts.get('agents.pagePanel.shown')).toBe(true);
    // Esc's key: set once the tab is known, though the editor's event came before that.
    expect(contexts.get('agents.pagePanel.active')).toBe(true);
  });

  test('a second page replaces the first in the same slot, never a second tab, and ⌥↑ ⌥↓ flip back', async () => {
    panel.openBeside(agentA, PLAN);
    panel.openBeside(agentA, PR);
    await settle();
    expect(shown()).toEqual([PR]);
    expect(contexts.get('agents.pagePanel.pages')).toBe(2);
    await commands.get('agents.pagePanel.previous')!();
    expect(shown()).toEqual([PLAN]);
    await commands.get('agents.pagePanel.next')!();
    expect(shown()).toEqual([PR]);
  });

  test('the panel follows the front tab: each agent shows its own page, and one with none shows nothing', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    front(tabB, agentB);
    await settle();
    expect(shown()).toEqual([]);
    expect(marks.at(-1)).toBeUndefined();
    panel.openBeside(agentB, TICKET);
    await settle();
    expect(shown()).toEqual([TICKET]);
    front(tabA, agentA);
    await settle();
    expect(shown()).toEqual([PLAN]);
  });

  test('⌘D hides and brings back the page; Esc hides; closing the tab yourself hides it until ⌘D', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([]);
    expect(contexts.get('agents.pagePanel.shown')).toBe(false);
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([PLAN]);
    await commands.get('agents.pagePanel.hide')!();
    expect(shown()).toEqual([]);
    await commands.get('agents.pagePanel.toggle')!();
    await pages[0]!.close();
    expect(panel.pageBeside()).toBeUndefined();
    // Hidden stays hidden across tab switches.
    front(tabB, agentB);
    front(tabA, agentA);
    await settle();
    expect(shown()).toEqual([]);
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([PLAN]);
  });

  test('⌘D on an agent with no pages says so and opens nothing', async () => {
    front(tabB, agentB);
    await settle();
    terminals.register(shell, 'CL-1-3', null);
    front({ label: 'zsh', input: new TabInputTerminal() }, shell);
    await settle();
    status = '';
    await commands.get('agents.pagePanel.toggle')!();
    expect(opened).toEqual([]);
    expect(status).toContain('No pages for this agent yet');
    terminals.unregister(shell);
  });

  test('following a link inside the panel keeps that page as the current one', async () => {
    panel.openBeside(agentA, TICKET);
    await settle();
    const page = pages[0]!;
    page.url = `${TICKET}#comment-1`;
    emit('browserState', page);
    expect(panel.pageBeside()).toBe(`${TICKET}#comment-1`);
    await commands.get('agents.pagePanel.hide')!();
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([`${TICKET}#comment-1`]);
  });

  test('a click or key in the agent tab gives it focus back once the page opens; a card click does not', async () => {
    refocused.length = 0;
    panel.openBeside(agentA, PLAN);
    await settle();
    expect(refocused).toEqual([]);
    panel.openBeside(agentA, PR, true);
    await settle();
    expect(refocused).toEqual(['CC - plan']);
    win.activeTerminal = agentA;
    await commands.get('agents.pagePanel.previous')!('terminal');
    expect(refocused).toEqual(['CC - plan', 'CC - plan']);
    // Hiding opens nothing, so nothing is refocused.
    await commands.get('agents.pagePanel.toggle')!('terminal');
    expect(refocused).toHaveLength(2);
  });

  test('the front tab changing while a page opens files the page under the agent it was for', async () => {
    let release: () => void = () => undefined;
    const open = win.openBrowserTab;
    win.openBrowserTab = async (url, o) => { await new Promise<void>((r) => { release = r; }); return open(url, o); };
    panel.openBeside(agentA, PR);
    await settle();
    front(tabB, agentB);
    release();
    win.openBrowserTab = open;
    await settle();
    // B shows its own ticket (from the earlier test); the PR stays A's.
    expect(shown()).toEqual([TICKET]);
    expect(panel.pageBeside()).toBe(TICKET);
    front(tabA, agentA);
    await settle();
    expect(shown()).toEqual([PR]);
  });

  test('closing the page yourself while the next one opens hides the panel, and nothing is left open', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    let release: () => void = () => undefined;
    const open = win.openBrowserTab;
    win.openBrowserTab = async (url, o) => { await new Promise<void>((r) => { release = r; }); return open(url, o); };
    panel.openBeside(agentA, PR);
    await settle();
    await pages[0]!.close();
    release();
    win.openBrowserTab = open;
    await settle();
    expect(shown()).toEqual([]);
    expect(panel.pageBeside()).toBeUndefined();
    expect(contexts.get('agents.pagePanel.shown')).toBe(false);
  });

  test('a plain shell, even one the extension opened, or another links.tabs choice, leaves the link to the usual opener', () => {
    expect(panel.openBeside(shell, PLAN)).toBe(false);
    terminals.register(shell, 'CL-1-9', null);
    expect(panel.openBeside(shell, PLAN)).toBe(false);
    terminals.unregister(shell);
    tabsSetting = 'reuse';
    expect(panel.openBeside(agentA, PLAN)).toBe(false);
  });
});
