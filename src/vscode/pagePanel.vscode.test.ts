// The page panel through its real module: links from two agent tabs, the front tab moving
// between them, ⌘;, Esc, ⌥↑ ⌥↓, and the viewer closing the tab, beside the agent, below it and
// floating over it. The browser tabs and editor groups are the editor's (`openBrowserTab`,
// `newGroupBelow`, `_workbench.open` into the modal group, `tabGroups` and their events),
// drawn by the double.

import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { vscodeDouble } from '../testing/vscodeDouble';

const { TabInputTerminal } = vscodeDouble();
type Cb = (x?: unknown) => void;
const on: Record<string, Cb[]> = {};
const sub = (k: string) => (cb: Cb) => { (on[k] ??= []).push(cb); return { dispose: () => { on[k] = on[k]!.filter((c) => c !== cb); } }; };
const emit = (k: string, x?: unknown) => { for (const cb of on[k] ?? []) cb(x); };

interface FakeTab { label: string; input: unknown }
interface Page { url: string; title: string; close(): Promise<void> }
interface Group { viewColumn: number; tabs: FakeTab[]; activeTab: FakeTab | undefined }
const group: Group = { viewColumn: 1, tabs: [], activeTab: undefined };
/** The editor's groups in order; with the default `closeEmptyGroups`, a group a closed page empties goes away. */
let groups: Group[] = [group];
/** The overlay's own groups, which VSCodium (1.135) lists after the window's in `tabGroups`. */
let overlay: Group[] = [];
let activeGroup = group;
const renumber = () => [...groups, ...overlay].forEach((g, i) => { g.viewColumn = i + 1; });
/** A `moveActiveEditor` direction the editor refuses once. */
let failMove: string | undefined;
/** Every `workbench.editor.useModal` the panel wrote, in order. */
const modalWrites: unknown[] = [];
/** Terminals the editor closed: the overlay closes every editor in it. */
const killed: string[] = [];
const opened: { url: string; viewColumn: unknown; preserveFocus: unknown }[] = [];
/** What `_workbench.open` was asked: the resource, then the group and editor options. */
const floated: { resource: { scheme: string; path: string }; group: unknown; options: unknown }[] = [];
const ran: string[] = [];
let pages: Page[] = [];
const contexts = new Map<string, unknown>();
const commands = new Map<string, (...a: unknown[]) => unknown>();
let tabsSetting = 'beside';
let useModal = 'some';
/** A tab something else opens while `_workbench.open` runs, ahead of the page's own. */
let intruder: string | undefined;
/** The pages in the modal editor, which `closeModalEditor` closes. */
const modal = new Set<Page>();
let overlayClosing = false;
/** The viewer's Esc or ✕: the editor closes the overlay and every page in it, leaving nothing. */
async function closeOverlay(): Promise<void> {
  overlayClosing = true;
  for (const p of [...modal]) if (pages.includes(p)) await p.close();
  for (const g of overlay) for (const t of g.tabs) {
    if (!(t.input instanceof TabInputTerminal)) continue;
    killed.push(t.label);
    homeOf.delete(t.label);
    emit('closeTerminal', win.terminals.find((x) => x.name === t.label));
  }
  overlay = [];
  renumber();
  if (!groups.includes(activeGroup)) activeGroup = group;
  overlayClosing = false;
}
/** As the editor does: moves the active group's active tab into `to`, which becomes active. */
function moveTab(to: Group): void {
  const from = activeGroup;
  const tab = from.activeTab;
  if (!tab || to === from) return;
  from.tabs = from.tabs.filter((t) => t !== tab);
  from.activeTab = from.tabs.at(-1);
  to.tabs.push(tab);
  to.activeTab = tab;
  if (homeOf.has(tab.label)) homeOf.set(tab.label, to);
  for (const r of homes) if (r.tab === tab) r.home = to;
  if (from.tabs.length === 0 && from !== group) { groups = groups.filter((g) => g !== from); overlay = overlay.filter((g) => g !== from); }
  renumber();
  activeGroup = to;
}
let status = '';
let offered: { items: { label: string; description: string }[]; placeHolder: string } | undefined;
let choose: string | undefined;

const win = {
  activeTerminal: undefined as unknown,
  activeBrowserTab: undefined as unknown,
  get browserTabs() { return pages; },
  terminals: [] as { name: string }[],
  onDidChangeActiveTerminal: sub('active'),
  onDidCloseTerminal: sub('closeTerminal'),
  tabGroups: {
    get all() { return [...groups, ...overlay]; },
    get activeTabGroup() { return activeGroup; },
    close: async (g: Group) => { if (!groups.includes(g)) throw new Error('Invalid tab group'); groups = groups.filter((x) => x !== g); renumber(); return true; },
    onDidChangeTabs: sub('tabs'),
    onDidChangeTabGroups: sub('groups'),
  },
  openBrowserTab: async (url: string, o: { viewColumn: unknown; preserveFocus: unknown }) => {
    opened.push({ url, ...o });
    let home = groups.find((g) => g.viewColumn === o.viewColumn);
    // As the editor does: the column after the last one is a new group on the right.
    if (!home && o.viewColumn === groups.length + 1) { home = { viewColumn: 0, tabs: [], activeTab: undefined }; groups.push(home); renumber(); }
    return addPage(url, home);
  },
  onDidOpenBrowserTab: sub('openBrowser'),
  onDidCloseBrowserTab: sub('closeBrowser'),
  onDidChangeBrowserTabState: sub('browserState'),
  onDidChangeActiveBrowserTab: sub('activeBrowser'),
  setStatusBarMessage: (text: string) => { status = text; return { dispose() { /* gone */ } }; },
  /** The viewer's pick from the page list (⌥L): what it offered, then the item `choose` names. */
  showQuickPick: async (items: { label: string; description: string }[], o: { placeHolder: string }) => { offered = { items, placeHolder: o.placeHolder }; return items.find((i) => i.label === choose); },
  showWarningMessage: (text: string) => { throw new Error(text); },
};
/** Where each page's tab is, which moves with it. */
const homes: { tab: FakeTab; home: Group | undefined }[] = [];
/** A browser tab the editor opened, in `home` (one of the overlay's groups when it floats). */
function addPage(url: string, home: Group | undefined): Page {
  const tab: FakeTab = { label: url, input: {} };
  const rec = { tab, home };
  homes.push(rec);
  if (home) { home.tabs.push(tab); home.activeTab = tab; }
  const page: Page = {
    url, title: url,
    close: async () => {
      pages = pages.filter((p) => p !== page);
      const at = rec.home;
      if (at) {
        at.tabs = at.tabs.filter((t) => t !== tab);
        at.activeTab = at.tabs.at(-1);
        if (at.tabs.length === 0 && at !== group) { groups = groups.filter((g) => g !== at); overlay = overlay.filter((g) => g !== at); renumber(); }
        if (!groups.includes(activeGroup) && !overlay.includes(activeGroup)) activeGroup = overlay[0] ?? group;
      }
      emit('closeBrowser', page);
    },
  };
  pages.push(page);
  // As the editor does: the new tab is the active browser tab before the promise resolves.
  win.activeBrowserTab = page;
  emit('activeBrowser', page);
  return page;
}
mock.module('vscode', () => vscodeDouble({
  window: win,
  workspace: {
    getConfiguration: (section?: string) => ({
      get: (k: string, d: unknown) => (section === 'workbench.editor' ? (k === 'useModal' ? useModal : d) : k === 'links.tabs' ? tabsSetting : d),
      inspect: (k: string) => (section === 'workbench.editor' && k === 'useModal' ? { globalValue: useModal } : undefined),
      update: async (k: string, v: unknown) => { if (section === 'workbench.editor' && k === 'useModal') { modalWrites.push(v); useModal = (v as string) ?? 'some'; } },
    }),
    onDidChangeConfiguration: sub('config'),
  },
  commands: {
    registerCommand: (id: string, cb: (...a: unknown[]) => unknown) => { commands.set(id, cb); return { dispose() { commands.delete(id); } }; },
    executeCommand: async (id: string, key?: unknown, value?: unknown) => {
      if (id === 'setContext') { contexts.set(key as string, value); return; }
      ran.push(id);
      // As the editor does: the modal editor group (-4) opens the browser resource over everything.
      if (id === '_workbench.open') {
        const [g, options] = value as [unknown, { viewState: { url: string } }];
        floated.push({ resource: key as never, group: g, options });
        if (intruder) addPage(intruder, undefined);
        // The overlay's active group, or one it makes; a column there names that group.
        let home = g === -4 ? (overlay.includes(activeGroup) ? activeGroup : overlay[0]) : [...groups, ...overlay][g as number];
        if (!home) { home = { viewColumn: 0, tabs: [], activeTab: undefined }; overlay.push(home); renumber(); }
        // As the browser does: it reports the URL normalized.
        const page = addPage(new URL(options.viewState.url).href, home);
        activeGroup = home;
        modal.add(page);
        // As VSCodium 1.135 does: the overlay's last page closed through the API comes straight
        // back as a copy no one can close.
        const close = page.close;
        page.close = async () => {
          const last = modal.size === 1 && modal.has(page) && !overlayClosing;
          modal.delete(page);
          await close();
          if (last) pages.push({ url: page.url, title: page.url, close: async () => { /* gone from the editor */ } });
        };
      }
      // As the editor does: the overlay closes with every page in it.
      if (id === 'workbench.action.closeModalEditor') {
        await closeOverlay();
      }
      if (id === 'moveActiveEditor') {
        const a = key as { to: string; value?: number };
        if (a.to === failMove) { failMove = undefined; throw new Error('the editor refused the move'); }
        if (a.to === 'position') moveTab([...groups, ...overlay][a.value! - 1]!);
        if (a.to === 'left') {
          const g: Group = { viewColumn: 0, tabs: [], activeTab: undefined };
          const list = overlay.includes(activeGroup) ? overlay : groups;
          list.splice(list.indexOf(activeGroup), 0, g);
          moveTab(g);
        }
      }
      // As the editor does: every editor in the overlay joins the window's group, and the overlay closes.
      if (id === 'workbench.action.moveModalEditorToMain') {
        for (const g of overlay) for (const t of g.tabs) {
          group.tabs.push(t);
          if (homeOf.has(t.label)) homeOf.set(t.label, group);
          for (const r of homes) if (r.tab === t) r.home = group;
        }
        overlay = [];
        modal.clear();
        renumber();
        activeGroup = group;
      }
      // As the editor does: a new empty group right under the active one, made active.
      if (id === 'workbench.action.newGroupBelow') {
        const g: Group = { viewColumn: 0, tabs: [], activeTab: undefined };
        groups.splice(groups.indexOf(activeGroup) + 1, 0, g);
        renumber();
        activeGroup = g;
      }
    },
  },
}));

const panel = await import('./pagePanel.vscode');
const terminals = await import('./terminals.vscode');
const { openWebviewUrl } = await import('./webviewSecurity');

const PLAN = 'https://share.getrush.ai/muqsit/plan';
const PR = 'https://github.com/me/agi-ext/pull/257';
const TICKET = 'https://linear.app/phnx/issue/PHNX-4714';

const refocused: string[] = [];
/** Which group each terminal's tab is in: showing a terminal makes its group the active one, as the editor does. */
const homeOf = new Map<string, Group>();
/** What each fake agent tab was typed, by tab name. */
const typed: { name: string; text: string }[] = [];
const term = (name: string) => ({ name, sendText: (text: string) => { typed.push({ name, text }); }, show: (preserveFocus?: boolean) => {
  if (preserveFocus === false) refocused.push(name);
  const g = homeOf.get(name);
  // As VSCodium does: bringing a tab of the window forward closes the overlay, except under useModal all.
  if (g && groups.includes(g) && overlay.length && !preserveFocus && useModal !== 'all') void closeOverlay();
  if (g && (groups.includes(g) || overlay.includes(g))) activeGroup = g;
} }) as never;
const agentA = term('CC - plan'), agentB = term('CX - ui'), shell = term('zsh');
const tabA: FakeTab = { label: 'CC - plan', input: new TabInputTerminal() };
const tabB: FakeTab = { label: 'CX - ui', input: new TabInputTerminal() };
win.terminals = [agentA, agentB, shell];
homeOf.set('CC - plan', group);
homeOf.set('CX - ui', group);
group.tabs = [tabA, tabB];
const AGENT = { title: 'Claude', command: 'claude' } as never;
terminals.register(agentA, 'CL-1-1', AGENT);
terminals.register(agentB, 'CL-1-2', AGENT);

const marks: (string | undefined)[] = [];
/** This workspace's workspaceState, kept across the restart the last test simulates. */
const stored = new Map<string, unknown>();
const workspaceState = { get: (k: string) => stored.get(k), update: async (k: string, v: unknown) => { stored.set(k, v); } };
panel.registerPagePanel({ subscriptions: [], workspaceState } as never);
panel.onDidChangePagePanel((url) => marks.push(url));
const front = (tab: FakeTab, t: unknown, g: Group = group) => { activeGroup = g; g.activeTab = tab; win.activeTerminal = t; emit('active'); };
const settle = () => new Promise((r) => setTimeout(r, 5));
const shown = () => pages.map((p) => p.url);

describe('the page panel beside the agent (the default)', () => {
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

  test('⌘; hides and brings back the page; Esc hides; closing the tab yourself hides it until ⌘;', async () => {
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

  test('⌘; on a tab that made no pages says so and opens nothing', async () => {
    front(tabB, agentB);
    await settle();
    terminals.register(shell, 'CL-1-3', null);
    front({ label: 'zsh', input: new TabInputTerminal() }, shell);
    await settle();
    status = '';
    await commands.get('agents.pagePanel.toggle')!();
    expect(opened).toEqual([]);
    expect(status).toBe('Nothing to show yet: it has made no pages.');
    terminals.unregister(shell);
  });

  test('⌘; on an agent none of whose pages you opened opens the newest it made; with none made, it says so (owner, 2026-12-12 2:02 AM)', async () => {
    const fresh = term('CC - fresh');
    terminals.register(fresh, 'CL-1-9', AGENT);
    terminals.setSessionId(fresh, 'sess-fresh');
    front({ label: 'CC - fresh', input: new TabInputTerminal() }, fresh);
    await settle();
    const asked: { sessionId: string; owner: unknown }[] = [];
    const madeBy = (sessionId: string) => [
      { app: 'github', label: 'PR 257', detail: 'Ready', url: PR, open: async (owner: never) => { asked.push({ sessionId, owner }); panel.openBeside(owner, PR); return true; } },
      { app: 'pages', label: 'The plan', detail: 'share.getrush.ai/muqsit/plan', url: PLAN, open: async (owner: never) => { asked.push({ sessionId, owner }); panel.openBeside(owner, PLAN); return true; } },
    ];
    panel.setMadeOf(madeBy);
    status = '';
    await commands.get('agents.pagePanel.toggle')!();
    await settle();
    expect(asked).toEqual([{ sessionId: 'sess-fresh', owner: fresh }]);
    expect(shown()).toEqual([PLAN]);
    expect(status).toBe('');
    // The page it opened is now one of its pages: ⌘; hides it and brings it back as any other.
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([]);
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([PLAN]);
    expect(asked).toHaveLength(1);
    await commands.get('agents.pagePanel.toggle')!();
    // An agent that made nothing: the provider opens nothing and the status bar says so.
    const empty = term('CC - empty');
    terminals.register(empty, 'CL-1-10', AGENT);
    terminals.setSessionId(empty, 'sess-empty');
    front({ label: 'CC - empty', input: new TabInputTerminal() }, empty);
    await settle();
    panel.setMadeOf((id) => (id === 'sess-empty' ? [] : madeBy(id)));
    await commands.get('agents.pagePanel.toggle')!();
    expect(status).toBe('Nothing to show yet: it has made no pages.');
    // ⌥L lists the pages opened, then the rest it made, without repeating the plan.
    front({ label: 'CC - fresh', input: new TabInputTerminal() }, fresh);
    await settle();
    choose = 'PR 257';
    await commands.get('agents.pagePanel.list')!();
    await settle();
    expect(offered!.items.map((i) => i.label)).toEqual(['share.getrush.ai/muqsit/plan', 'Made by this agent', 'PR 257']);
    expect(shown()).toEqual([PR]);
    choose = undefined;
    await commands.get('agents.pagePanel.hide')!();
    panel.setMadeOf(() => []);
    terminals.unregister(fresh); terminals.unregister(empty);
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

describe('the page panel below the agent', () => {
  beforeEach(async () => {
    tabsSetting = 'below';
    front(tabA, agentA);
    await settle();
    if (pages.length) await commands.get('agents.pagePanel.hide')!();
    opened.length = 0;
    ran.length = 0;
    refocused.length = 0;
  });

  test('a link makes one group under the agent, opens the page there and gives the agent its focus back', async () => {
    expect(panel.openBeside(agentA, PLAN)).toBe(true);
    await settle();
    expect(ran).toEqual(['workbench.action.newGroupBelow']);
    expect(groups).toHaveLength(2);
    expect(opened).toEqual([{ url: PLAN, viewColumn: 2, preserveFocus: true }]);
    expect(groups[1]!.tabs.map((t) => t.label)).toEqual([PLAN]);
    // The agent's tab comes forward so the split is its group's, and gets focus back from the new group.
    expect(refocused).toEqual(['CC - plan', 'CC - plan']);
    expect(group.tabs).toEqual([tabA, tabB]);
  });

  test('the next page, a flip and another agent in front reuse that group; nothing makes a second one', async () => {
    panel.openBeside(agentA, PLAN);
    panel.openBeside(agentA, PR);
    await settle();
    await commands.get('agents.pagePanel.previous')!();
    panel.openBeside(agentB, TICKET);
    await settle();
    expect(ran).toEqual(['workbench.action.newGroupBelow']);
    expect(groups).toHaveLength(2);
    // The two links in a row open once: the first run already finds the newer page.
    expect(opened.map((o) => o.viewColumn)).toEqual([2, 2, 2]);
    expect(shown()).toEqual([TICKET]);
  });

  test('⌘; closes the group so the agent has its full height, and brings the page back under it', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    await commands.get('agents.pagePanel.toggle')!();
    expect(groups).toEqual([group]);
    expect(contexts.get('agents.pagePanel.shown')).toBe(false);
    await commands.get('agents.pagePanel.toggle')!();
    expect(groups).toHaveLength(2);
    expect(shown()).toEqual([PLAN]);
  });

  test('switching to an agent with no page closes the group; closing the page yourself leaves no empty group', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    terminals.register(shell, 'CL-1-4', AGENT);
    const tabS: FakeTab = { label: 'zsh', input: new TabInputTerminal() };
    front(tabS, shell);
    await settle();
    expect(groups).toEqual([group]);
    front(tabA, agentA);
    await settle();
    expect(groups).toHaveLength(2);
    await pages[0]!.close();
    await settle();
    expect(groups).toEqual([group]);
    terminals.unregister(shell);
  });

  test('the split is from the agent\'s group, even when another group was active', async () => {
    const other: Group = { viewColumn: 0, tabs: [{ label: 'notes.md', input: {} }], activeTab: undefined };
    groups.push(other);
    renumber();
    front(tabA, agentA);
    await settle();
    activeGroup = other; // say, a file you clicked last, then a link on the pinned card
    panel.openBeside(agentA, PLAN);
    await settle();
    expect(groups.map((g) => g.tabs.map((t) => t.label))).toEqual([['CC - plan', 'CX - ui'], [PLAN], ['notes.md']]);
    await commands.get('agents.pagePanel.hide')!();
    groups = groups.filter((g) => g !== other);
    renumber();
  });

  test('an agent in another group gets its page under its own group, and the old page group closes', async () => {
    const agentC = term('OC - api');
    const tabC: FakeTab = { label: 'OC - api', input: new TabInputTerminal() };
    const right: Group = { viewColumn: 0, tabs: [tabC], activeTab: tabC };
    groups.push(right);
    renumber();
    homeOf.set('OC - api', right);
    win.terminals = [agentA, agentB, shell, agentC];
    terminals.register(agentC, 'CL-1-5', AGENT);
    panel.openBeside(agentA, PLAN);
    await settle();
    expect(groups.map((g) => g.tabs.map((t) => t.label))).toEqual([['CC - plan', 'CX - ui'], [PLAN], ['OC - api']]);
    front(tabC, agentC, right);
    panel.openBeside(agentC, PR);
    await settle();
    expect(groups.map((g) => g.tabs.map((t) => t.label))).toEqual([['CC - plan', 'CX - ui'], ['OC - api'], [PR]]);
    await commands.get('agents.pagePanel.hide')!();
    expect(groups.map((g) => g.tabs.map((t) => t.label))).toEqual([['CC - plan', 'CX - ui'], ['OC - api']]);
    terminals.unregister(agentC);
    win.terminals = [agentA, agentB, shell];
    groups = groups.filter((g) => g !== right);
    renumber();
  });

  test('closing the page yourself while the next one opens leaves no group behind', async () => {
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
    expect(groups).toEqual([group]);
  });

  test('changing where pages open moves the page showing at once; turning the panel off closes it', async () => {
    const setTabs = async (v: string) => { tabsSetting = v; emit('config', { affectsConfiguration: (k: string) => k === 'agents.links.tabs' }); await settle(); };
    panel.openBeside(agentA, PLAN);
    await settle();
    expect(groups[1]!.tabs.map((t) => t.label)).toEqual([PLAN]);
    await setTabs('beside');
    // Right of the agent: the next column, and no group left under the agent.
    expect(opened.at(-1)).toEqual({ url: PLAN, viewColumn: 2, preserveFocus: true });
    expect(groups.map((g) => g.tabs.map((t) => t.label))).toEqual([['CC - plan', 'CX - ui'], [PLAN]]);
    await setTabs('below');
    expect(shown()).toEqual([PLAN]);
    expect(ran.filter((c) => c === 'workbench.action.newGroupBelow')).toHaveLength(2);
    await setTabs('reuse');
    expect(shown()).toEqual([]);
    expect(groups).toEqual([group]);
    // Another setting, or this one written with the value it already has (a workspace override
    // in effect), moves nothing: no close and reopen.
    await setTabs('below');
    panel.openBeside(agentA, PLAN);
    await settle();
    const before = opened.length;
    emit('config', { affectsConfiguration: (k: string) => k === 'agents.lead.speak' });
    emit('config', { affectsConfiguration: (k: string) => k === 'agents.links.tabs' });
    await settle();
    expect(opened).toHaveLength(before);
    expect(shown()).toEqual([PLAN]);
  });

  test('a group the editor left behind (closeEmptyGroups off) is closed with the page', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    const made = groups[1]!;
    // The page leaves its group without the editor removing it.
    const page = pages[0]!;
    pages = [];
    made.tabs = [];
    emit('closeBrowser', page);
    await settle();
    expect(groups).toEqual([group]);
  });
});

describe('the page panel floating over the agent', () => {
  beforeEach(async () => {
    tabsSetting = 'floating';
    front(tabA, agentA);
    await settle();
    if (pages.length) await commands.get('agents.pagePanel.hide')!();
    opened.length = 0;
    floated.length = 0;
    ran.length = 0;
    refocused.length = 0;
    status = '';
  });

  test('a link opens the page in the modal editor: no group, no column, and the agent keeps its size', async () => {
    expect(panel.openBeside(agentA, PLAN, true)).toBe(true);
    await settle();
    expect(floated).toHaveLength(1);
    expect(floated[0]!.group).toBe(-4);
    expect(floated[0]!.resource.scheme).toBe('vscode-browser');
    expect(floated[0]!.options).toEqual({ viewState: { url: PLAN }, pinned: true });
    expect(opened).toEqual([]);
    expect(groups).toEqual([group]);
    expect(shown()).toEqual([PLAN]);
    expect(panel.pageBeside()).toBe(PLAN);
    // Focusing the agent behind the overlay would close it, so the page keeps focus.
    expect(refocused).toEqual([]);
  });

  test('a link on any card floats like the pinned card\'s: a listed card\'s agent, and a session with no tab here', async () => {
    terminals.setSessionId(agentB, 'sess-b');
    // Agent A, in front, has a page of its own from its pinned card.
    panel.openBeside(agentA, PLAN);
    await settle();
    await commands.get('agents.pagePanel.hide')!();
    floated.length = 0;
    // The link is on agent B's listed card.
    await openWebviewUrl(PR, false, panel.cardPageOwner('sess-b'));
    await settle();
    expect(floated.map((f) => f.group)).toEqual([-4]);
    expect(opened).toEqual([]);
    expect(shown()).toEqual([PR]);
    // The editor reports agent A's tab again (the overlay was the active editor a moment): the
    // front tab did not change, so B's page stays and A's never replaces it.
    const page: FakeTab = { label: PR, input: {} };
    group.activeTab = page;
    emit('tabs');
    group.activeTab = tabA;
    emit('tabs');
    await settle();
    expect(shown()).toEqual([PR]);
    expect(floated).toHaveLength(1);
    // A remote or ended session's card opens in the same overlay, as that session's own list.
    await openWebviewUrl(TICKET, false, panel.cardPageOwner('remote-1'));
    await settle();
    expect(floated.map((f) => f.group)).toEqual([-4, -4]);
    expect(opened).toEqual([]);
    expect(shown()).toEqual([TICKET]);
    expect(contexts.get('agents.pagePanel.pages')).toBe(1);
    // Agent B keeps its page: in front, ⌘; shows it.
    await commands.get('agents.pagePanel.hide')!();
    front(tabB, agentB);
    await settle();
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([PR]);
    await commands.get('agents.pagePanel.hide')!();
  });

  test('a session whose card opened pages takes them to its tab once it has one here', async () => {
    await openWebviewUrl(PLAN, false, panel.cardPageOwner('ended-7'));
    await settle();
    expect(shown()).toEqual([PLAN]);
    await commands.get('agents.pagePanel.hide')!();
    // Resumed here: the tab binds the session, and its pages come with it.
    const resumed = term('CC - resumed');
    const tabR: FakeTab = { label: 'CC - resumed', input: new TabInputTerminal() };
    win.terminals.push(resumed);
    group.tabs.push(tabR);
    terminals.register(resumed, 'CL-1-20', AGENT);
    terminals.setSessionId(resumed, 'ended-7');
    front(tabR, resumed);
    await settle();
    expect(contexts.get('agents.pagePanel.pages')).toBe(1);
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([PLAN]);
    await commands.get('agents.pagePanel.hide')!();
    group.tabs = group.tabs.filter((t) => t !== tabR);
    terminals.unregister(resumed);
  });

  test('more pages cycle in the same overlay with ⌥↑ ⌥↓, and the status bar says which one shows', async () => {
    // An agent with no pages yet: one page says nothing.
    const agentC = term('CC - fresh');
    const tabC: FakeTab = { label: 'CC - fresh', input: new TabInputTerminal() };
    homeOf.set('CC - fresh', group);
    group.tabs.push(tabC);
    terminals.register(agentC, 'CL-1-7', AGENT);
    front(tabC, agentC);
    await settle();
    panel.openBeside(agentC, PLAN);
    await settle();
    expect(status).toBe('');
    panel.openBeside(agentC, PR);
    await settle();
    expect(shown()).toEqual([PR]);
    expect(status).toContain('Page 2 of 2');
    panel.openBeside(agentC, TICKET);
    await settle();
    expect(status).toContain('Page 3 of 3');
    await commands.get('agents.pagePanel.next')!();
    expect(shown()).toEqual([PLAN]);
    expect(status).toContain('Page 1 of 3');
    await commands.get('agents.pagePanel.previous')!();
    expect(shown()).toEqual([TICKET]);
    expect(floated.every((f) => f.group === -4)).toBe(true);
    // A flip closes the old page alone; hiding closes the overlay, never the last page through
    // the API (which leaves a copy of it behind in the editor).
    expect(ran).not.toContain('workbench.action.closeModalEditor');
    await commands.get('agents.pagePanel.hide')!();
    expect(ran.filter((c) => c === 'workbench.action.closeModalEditor')).toHaveLength(1);
    expect(shown()).toEqual([]);
    group.tabs = group.tabs.filter((t) => t !== tabC);
    terminals.unregister(agentC);
  });

  test('⌥L lists the agent\'s pages by title, and the one picked shows in the overlay', async () => {
    const agentD = term('CC - list');
    const tabD: FakeTab = { label: 'CC - list', input: new TabInputTerminal() };
    homeOf.set('CC - list', group);
    group.tabs.push(tabD);
    terminals.register(agentD, 'CL-1-8', AGENT);
    front(tabD, agentD);
    await settle();
    // No pages yet: it says so instead of an empty list.
    offered = undefined;
    await commands.get('agents.pagePanel.list')!();
    expect(offered).toBeUndefined();
    expect(status).toContain('No pages for this agent yet');
    panel.openBeside(agentD, PLAN);
    await settle();
    panel.openBeside(agentD, PR);
    await settle();
    panel.openBeside(agentD, TICKET);
    await settle();
    // The browser reports the showing page's title once it loads.
    const page = pages.find((p) => p.url === TICKET)!;
    // As VSCodium 1.135 does: the address follows the title in parentheses.
    page.title = `PHNX-4714 Shared-page comments (${TICKET})`;
    emit('browserState', page);
    // Esc in the list changes nothing.
    choose = undefined;
    await commands.get('agents.pagePanel.list')!();
    expect(offered!.placeHolder).toBe('Pages for this agent (3)');
    expect(offered!.items).toEqual([
      { url: PLAN, label: 'share.getrush.ai/muqsit/plan', description: '' },
      { url: PR, label: 'github.com/me/agi-ext/pull/257', description: '' },
      { url: TICKET, label: 'PHNX-4714 Shared-page comments', description: 'linear.app/phnx/issue/PHNX-4714 · showing' },
    ] as never);
    expect(shown()).toEqual([TICKET]);
    choose = 'share.getrush.ai/muqsit/plan';
    await commands.get('agents.pagePanel.list')!();
    expect(shown()).toEqual([PLAN]);
    expect(floated.at(-1)!.group).toBe(-4);
    expect(status).toContain('Page 1 of 3');
    // Hidden, a pick brings the page back.
    await commands.get('agents.pagePanel.hide')!();
    choose = 'PHNX-4714 Shared-page comments';
    await commands.get('agents.pagePanel.list')!();
    expect(shown()).toEqual([TICKET]);
    expect(offered!.items.every((i) => !i.description.includes('showing'))).toBe(true);
    await commands.get('agents.pagePanel.hide')!();
    group.tabs = group.tabs.filter((t) => t !== tabD);
    terminals.unregister(agentD);
  });

  test('a link the floating page opens in a new tab floats in its place, never behind the agent, and the page it came from stays listed', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    // VSCodium (1.135): the overlay closes with its page, and the new page opens behind the agent.
    await closeOverlay();
    const NET = 'https://example.net/';
    const stray = addPage(NET, group);
    emit('openBrowser', stray);
    await settle();
    expect(pages).not.toContain(stray);
    expect(shown()).toEqual([NET]);
    expect(inOverlay()).toEqual([[NET]]);
    // The artifact it came from stays in the agent's pages (⌥L, ⌥↑).
    choose = undefined;
    await commands.get('agents.pagePanel.list')!();
    const listed = offered!.items.map((i) => i.label + i.description);
    expect(listed.some((l) => l.includes('share.getrush.ai/muqsit/plan'))).toBe(true);
    expect(listed.some((l) => l.includes('example.net'))).toBe(true);
    await commands.get('agents.pagePanel.hide')!();
    // The other order, also seen: the new tab opens first, then the overlay closes.
    panel.openBeside(agentA, PLAN);
    await settle();
    const ORG = 'https://example.org/first';
    const early = addPage(ORG, group);
    emit('openBrowser', early);
    await closeOverlay();
    await settle();
    expect(pages).not.toContain(early);
    expect(inOverlay()).toEqual([[ORG]]);
    // Esc, then ⌘; at once: the panel's own new page is never taken for one the float opened.
    await closeOverlay();
    await settle();
    await commands.get('agents.pagePanel.toggle')!();
    await settle();
    expect(inOverlay()).toEqual([[ORG]]);
    expect(pages.filter((t) => t.url === ORG)).toHaveLength(1);
    await commands.get('agents.pagePanel.toggle')!();
    expect(inOverlay()).toEqual([]);
    await commands.get('agents.pagePanel.toggle')!();
    expect(inOverlay()).toEqual([[ORG]]);
    await commands.get('agents.pagePanel.hide')!();
    // A tab that opens with no floating page just closed is someone else's and is left alone.
    const other = addPage('https://example.com/other', group);
    emit('openBrowser', other);
    await settle();
    expect(pages).toContain(other);
    await other.close();
    await commands.get('agents.pagePanel.hide')!();
  });

  test('Esc or the overlay\'s ✕ closes it and hides the page; ⌘; brings it back floating', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    // The editor closes the modal editor, and the browser tab with it; the agent gets focus back
    // so ⌘;, a terminal key, works.
    await closeOverlay();
    expect(panel.pageBeside()).toBeUndefined();
    expect(refocused).toEqual(['CC - plan']);
    expect(contexts.get('agents.pagePanel.shown')).toBe(false);
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([PLAN]);
    expect(floated).toHaveLength(2);
    // ⌘; over the page hides it the same way.
    refocused.length = 0;
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([]);
    expect(refocused).toEqual(['CC - plan']);
  });

  test('a browser tab something else opens meanwhile is never taken for the floating page', async () => {
    // The agent's own browser opens a tab while the overlay opens, before the page's tab.
    intruder = 'https://example.com/agent-browser';
    panel.openBeside(agentA, PR);
    await settle();
    intruder = undefined;
    expect(panel.pageBeside()).toBe(PR);
    await commands.get('agents.pagePanel.hide')!();
    // Hiding closed the page, not the other tab.
    expect(shown()).toEqual(['https://example.com/agent-browser']);
    await pages[0]!.close();
  });

  test('a link without a trailing slash still finds its floating page', async () => {
    panel.openBeside(agentA, 'https://example.com');
    await settle();
    expect(shown()).toEqual(['https://example.com/']);
    expect(contexts.get('agents.pagePanel.shown')).toBe(true);
  });

  test('with workbench.editor.useModal off it says why instead of opening the page over the agent', async () => {
    useModal = 'off';
    const warned: string[] = [];
    const warn = win.showWarningMessage;
    win.showWarningMessage = (text: string) => { warned.push(text); return undefined as never; };
    panel.openBeside(agentA, PLAN);
    await settle();
    useModal = 'some';
    win.showWarningMessage = warn;
    expect(floated).toEqual([]);
    expect(shown()).toEqual([]);
    expect(warned[0]).toContain('workbench.editor.useModal');
  });

  test('leaving floating in Settings gives the agent focus back once the overlay closes', async () => {
    const setTabs = async (v: string) => { tabsSetting = v; emit('config', { affectsConfiguration: (k: string) => k === 'agents.links.tabs' }); await settle(); };
    panel.openBeside(agentA, PLAN);
    await settle();
    refocused.length = 0;
    await setTabs('beside');
    expect(opened.at(-1)?.url).toBe(PLAN);
    expect(refocused).toEqual(['CC - plan']);
    // One page, right of the agent: the overlay's page left nothing behind.
    expect(shown()).toEqual([PLAN]);
    await setTabs('floating');
  });

  /** The overlay's groups by what each shows. */
  const inOverlay = () => overlay.map((g) => g.tabs.map((t) => t.label));
  const putBack = () => { if (!group.tabs.includes(tabA)) group.tabs.unshift(tabA); homeOf.set('CC - plan', group); };

  test('⌘\\ brings the agent\'s tab into the overlay left of its page, under useModal all only for the move', async () => {
    panel.openBeside(agentA, PLAN);
    panel.openBeside(agentA, PR);
    await settle();
    expect(inOverlay()).toEqual([[PR]]);
    modalWrites.length = 0;
    await commands.get('agents.pagePanel.split')!();
    await settle();
    expect(inOverlay()).toEqual([['CC - plan'], [PR]]);
    expect(group.tabs).not.toContain(tabA);
    // The setting read `all` for the two moves and is back to what it was.
    expect(modalWrites).toEqual(['all', 'some']);
    expect(useModal).toBe('some');
    expect(contexts.get('agents.pagePanel.split')).toBe(true);
    expect(killed).toEqual([]);
    // Typing in the agent, ⌥↑ shows the other page in the page's own group, never over the agent.
    activeGroup = overlay[0]!;
    await commands.get('agents.pagePanel.previous')!();
    await settle();
    expect(inOverlay()).toEqual([['CC - plan'], [PLAN]]);
    expect(floated.at(-1)!.group).toBe(overlay[1]!.viewColumn - 1);
    // Split already, it does nothing.
    modalWrites.length = 0;
    await commands.get('agents.pagePanel.split')!();
    await settle();
    expect(modalWrites).toEqual([]);
    // ⌘; moves the agent back into the window before the overlay closes: it lives on.
    await commands.get('agents.pagePanel.toggle')!();
    await settle();
    expect(overlay).toEqual([]);
    expect(group.tabs).toContain(tabA);
    expect(killed).toEqual([]);
    expect(shown()).toEqual([]);
    expect(contexts.get('agents.pagePanel.split')).toBe(false);
    // Shown again, the page floats alone.
    await commands.get('agents.pagePanel.toggle')!();
    await settle();
    expect(inOverlay()).toEqual([[PLAN]]);
  });

  test('a settings change while split moves the agent back first; with useModal all nothing is written', async () => {
    const setTabs = async (v: string) => { tabsSetting = v; emit('config', { affectsConfiguration: (k: string) => k === 'agents.links.tabs' }); await settle(); };
    useModal = 'all';
    panel.openBeside(agentA, PLAN);
    await settle();
    modalWrites.length = 0;
    await commands.get('agents.pagePanel.split')!();
    await settle();
    expect(inOverlay()).toEqual([['CC - plan'], [PLAN]]);
    expect(modalWrites).toEqual([]);
    await setTabs('beside');
    expect(killed).toEqual([]);
    expect(overlay).toEqual([]);
    expect(group.tabs).toContain(tabA);
    expect(shown()).toEqual([PLAN]);
    useModal = 'some';
    await setTabs('floating');
  });

  test('a move the editor refuses halfway puts the agent back in the window: never left in the page\'s group', async () => {
    const warned: string[] = [];
    const warn = win.showWarningMessage;
    win.showWarningMessage = (text: string) => { warned.push(text); return undefined as never; };
    panel.openBeside(agentA, PLAN);
    await settle();
    failMove = 'left';
    await commands.get('agents.pagePanel.split')!();
    await settle();
    win.showWarningMessage = warn;
    expect(warned[0]).toContain('Could not show the agent beside its page');
    expect(group.tabs).toContain(tabA);
    expect(inOverlay()).toEqual([[PLAN]]);
    expect(useModal).toBe('some');
    expect(contexts.get('agents.pagePanel.split')).toBe(false);
  });

  test('a first move the editor refuses leaves the agent where it was and nothing split', async () => {
    const warn = win.showWarningMessage;
    win.showWarningMessage = () => undefined as never;
    panel.openBeside(agentA, PLAN);
    await settle();
    failMove = 'position';
    await commands.get('agents.pagePanel.split')!();
    await settle();
    win.showWarningMessage = warn;
    expect(group.tabs).toContain(tabA);
    expect(inOverlay()).toEqual([[PLAN]]);
    expect(contexts.get('agents.pagePanel.split')).toBe(false);
    await commands.get('agents.pagePanel.hide')!();
  });

  test('an agent alone in its group goes back to the window when its group closed under a half move', async () => {
    const warn = win.showWarningMessage;
    win.showWarningMessage = () => undefined as never;
    group.tabs = group.tabs.filter((t) => t !== tabA);
    const own: Group = { viewColumn: 0, tabs: [tabA], activeTab: tabA };
    groups.push(own);
    homeOf.set('CC - plan', own);
    renumber();
    front(tabA, agentA, own);
    await settle();
    panel.openBeside(agentA, PLAN);
    await settle();
    failMove = 'left';
    await commands.get('agents.pagePanel.split')!();
    await settle();
    win.showWarningMessage = warn;
    expect(groups).not.toContain(own);
    expect(group.tabs).toContain(tabA);
    expect(inOverlay()).toEqual([[PLAN]]);
    expect(contexts.get('agents.pagePanel.split')).toBe(false);
    await commands.get('agents.pagePanel.hide')!();
    homeOf.set('CC - plan', group);
    front(tabA, agentA);
    await settle();
  });

  test('⌘\' over the floating page types into the agent that made it, which stays in the window, and the page keeps floating', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    typed.length = 0;
    let asked: { title?: string } | undefined;
    const ask = (win as Record<string, unknown>).showInputBox;
    (win as Record<string, unknown>).showInputBox = async (o: { title?: string }) => { asked = o; return 'make the header blue'; };
    await commands.get('agents.pagePanel.message')!();
    await settle();
    (win as Record<string, unknown>).showInputBox = ask;
    expect(asked?.title).toBe('Message CC - plan');
    expect(typed.map((t) => t.name)).toContain('CC - plan');
    expect(typed.some((t) => t.text.includes('make the header blue'))).toBe(true);
    expect(inOverlay()).toEqual([[PLAN]]);
    expect(group.tabs).toContain(tabA);
    await commands.get('agents.pagePanel.hide')!();
  });

  test('⌘\' cancelled types nothing; an agent whose tab closed is said, never silently dropped', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    typed.length = 0;
    const ask = (win as Record<string, unknown>).showInputBox;
    (win as Record<string, unknown>).showInputBox = async () => undefined;
    await commands.get('agents.pagePanel.message')!();
    await settle();
    expect(typed).toEqual([]);
    (win as Record<string, unknown>).showInputBox = ask;
    await commands.get('agents.pagePanel.hide')!();
    const gone = term('CC - gone');
    terminals.register(gone, 'CL-1-77', AGENT);
    panel.openBeside(gone, PR);
    await settle();
    terminals.unregister(gone);
    status = '';
    await commands.get('agents.pagePanel.message')!();
    expect(status).toContain('has no tab');
    await commands.get('agents.pagePanel.hide')!();
  });

  test('another agent\'s page while split: the agent goes back to the window and the new page floats alone', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    await commands.get('agents.pagePanel.split')!();
    await settle();
    front(tabB, agentB);
    panel.openBeside(agentB, PR);
    await settle();
    expect(killed).toEqual([]);
    expect(group.tabs).toContain(tabA);
    expect(inOverlay()).toEqual([[PR]]);
    expect(shown()).toEqual([PR]);
    expect(contexts.get('agents.pagePanel.split')).toBe(false);
    await commands.get('agents.pagePanel.hide')!();
    front(tabA, agentA);
  });

  test('the overlay\'s ✕ closes the agent\'s terminal with it (VSCodium closes every editor in it); the split ends', async () => {
    panel.openBeside(agentA, PLAN);
    await settle();
    await commands.get('agents.pagePanel.split')!();
    await settle();
    await closeOverlay();
    await settle();
    expect(killed).toEqual(['CC - plan']);
    expect(contexts.get('agents.pagePanel.split')).toBe(false);
    killed.length = 0;
    putBack();
  });

  test('switching to floating moves the page showing beside the agent into the overlay', async () => {
    const setTabs = async (v: string) => { tabsSetting = v; emit('config', { affectsConfiguration: (k: string) => k === 'agents.links.tabs' }); await settle(); };
    await setTabs('beside');
    panel.openBeside(agentA, PLAN);
    await settle();
    expect(groups).toHaveLength(2);
    await setTabs('floating');
    expect(shown()).toEqual([PLAN]);
    expect(floated).toHaveLength(1);
    expect(groups).toEqual([group]);
  });
});

describe('a restart of the extension host', () => {
  test('the page it was showing comes back in the current placement, and the tab it left is closed', async () => {
    tabsSetting = 'beside';
    front(tabA, agentA);
    await settle();
    if (pages.length) await commands.get('agents.pagePanel.hide')!();
    panel.openBeside(agentA, PLAN);
    await settle();
    expect(stored.get('agents.pagePanel.open')).toBe(PLAN);
    const left = pages[0]!;
    // The extension host restarts with the new default; the editor keeps the old tab where it was.
    tabsSetting = 'below';
    for (const k of Object.keys(on)) on[k] = [];
    opened.length = 0;
    const fresh = await import('./pagePanel.vscode.ts?restart');
    fresh.registerPagePanel({ subscriptions: [], workspaceState } as never);
    await settle();
    expect(pages).not.toContain(left);
    expect(shown()).toEqual([PLAN]);
    expect(opened.at(-1)).toEqual({ url: PLAN, viewColumn: groups.indexOf(groups.find((g) => g.tabs.some((t) => t.label === PLAN))!) + 1, preserveFocus: true });
    // It sits under the agent's group, not right of it.
    expect(groups[groups.indexOf(group) + 1]!.tabs.map((t) => t.label)).toEqual([PLAN]);
  });
});

describe('a restart after a split\'s move was cut short', () => {
  test('useModal left at all goes back to the viewer\'s value; one they changed since is left alone', async () => {
    stored.set('agents.pagePanel.useModalWas', { value: 'some', workspace: false });
    useModal = 'all';
    modalWrites.length = 0;
    for (const k of Object.keys(on)) on[k] = [];
    const fresh = await import('./pagePanel.vscode.ts?modal-crash');
    fresh.registerPagePanel({ subscriptions: [], workspaceState } as never);
    await settle();
    expect(useModal).toBe('some');
    expect(modalWrites).toEqual(['some']);
    expect(stored.get('agents.pagePanel.useModalWas')).toBeUndefined();
    // The viewer set it themselves after the crash: nothing is written.
    stored.set('agents.pagePanel.useModalWas', { value: 'some', workspace: false });
    useModal = 'off';
    modalWrites.length = 0;
    const again = await import('./pagePanel.vscode.ts?modal-crash-2');
    again.registerPagePanel({ subscriptions: [], workspaceState } as never);
    await settle();
    expect(modalWrites).toEqual([]);
    expect(useModal).toBe('off');
    useModal = 'some';
  });
});

describe('a restart with no agent tab in front yet', () => {
  test('the stored page waits, survives syncs, and a clicked link still shows; the old page is one flip away', async () => {
    tabsSetting = 'below';
    for (const k of Object.keys(on)) on[k] = [];
    pages = [];
    groups = [group];
    renumber();
    // The last session showed PLAN; its tab is still open where the editor kept it.
    stored.set('agents.pagePanel.open', PLAN);
    await win.openBrowserTab(PLAN, { viewColumn: 1, preserveFocus: true });
    const left = pages[0]!;
    group.tabs = group.tabs.filter((t) => t.label !== PLAN);
    // A file is in front, so no agent tab yet.
    group.activeTab = { label: 'notes.md', input: {} };
    win.activeTerminal = undefined;
    const fresh = await import('./pagePanel.vscode.ts?restart-no-front');
    fresh.registerPagePanel({ subscriptions: [], workspaceState } as never);
    await settle();
    expect(pages).not.toContain(left);
    // Changing where pages open syncs the panel; the stored page must survive it.
    tabsSetting = 'beside';
    emit('config', { affectsConfiguration: (k: string) => k === 'agents.links.tabs' });
    await settle();
    tabsSetting = 'below';
    emit('config', { affectsConfiguration: (k: string) => k === 'agents.links.tabs' });
    await settle();
    expect(stored.get('agents.pagePanel.open')).toBe(PLAN);
    // A settings event that leaves the placement as it was moves nothing.
    const before = opened.length;
    emit('config', { affectsConfiguration: (k: string) => k === 'agents.links.tabs' });
    await settle();
    expect(opened).toHaveLength(before);
    expect(stored.get('agents.pagePanel.open')).toBe(PLAN);
    // A link on a remote session's card shows alone: the stored page waits for an agent tab.
    fresh.openBeside({ sessionId: 'remote-9' }, PR);
    await settle();
    expect(shown()).toEqual([PR]);
    expect(contexts.get('agents.pagePanel.pages')).toBe(1);
    await commands.get('agents.pagePanel.hide')!();
    // A link in agent B: the clicked page shows, not the restored one.
    group.activeTab = tabB;
    win.activeTerminal = agentB;
    fresh.openBeside(agentB, TICKET, true);
    await settle();
    expect(shown()).toEqual([TICKET]);
    expect(stored.get('agents.pagePanel.open')).toBe(TICKET);
    await commands.get('agents.pagePanel.previous')!();
    expect(shown()).toEqual([PLAN]);
  });
});

describe('a restart while pages float', () => {
  test('the stored page waits for ⌘; instead of popping over the agent', async () => {
    tabsSetting = 'floating';
    for (const k of Object.keys(on)) on[k] = [];
    pages = [];
    groups = [group];
    renumber();
    floated.length = 0;
    stored.set('agents.pagePanel.open', PLAN);
    await win.openBrowserTab(PLAN, { viewColumn: 1, preserveFocus: true });
    group.tabs = group.tabs.filter((t) => t.label !== PLAN);
    group.activeTab = tabA;
    win.activeTerminal = agentA;
    const fresh = await import('./pagePanel.vscode.ts?restart-floating');
    fresh.registerPagePanel({ subscriptions: [], workspaceState } as never);
    await settle();
    expect(shown()).toEqual([]);
    expect(floated).toEqual([]);
    await commands.get('agents.pagePanel.toggle')!();
    expect(shown()).toEqual([PLAN]);
    expect(floated).toHaveLength(1);
  });
});
