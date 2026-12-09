// The page panel: one built-in browser tab right of the agent tab in front (`agents.links.tabs`
// `beside`, the default) or below it (`below`), showing a page that agent's tab or its
// pinned card opened. Below keeps the tab strip and the terminal's width but halves the page's
// height, which the owner found hard to read (2026-12-08), so right is the default. It follows the front tab: another agent in
// front shows that agent's page, or none. ⌘D hides and shows it, Esc hides it while it has
// focus, ⌥↑ ⌥↓ flip through the front agent's pages. Each tab's list is `PagePanelState`.

import * as vscode from 'vscode';
import { PagePanelState } from '../core/pagePanel';
import type { LinkTabs } from '../core/webviewSecurity';
import { onDidChangeFrontTab, frontTerminal } from './frontTab.vscode';
import * as terminals from './terminals.vscode';

const KEY_SHOWN = 'agents.pagePanel.shown';
/** Our tab is the editor's active browser tab; with `activeEditor == 'workbench.editor.browser'` it has focus. */
const KEY_ACTIVE = 'agents.pagePanel.active';
const KEY_PAGES = 'agents.pagePanel.pages';
/** The page our tab shows, kept in workspaceState so a restart can find the tab it left. */
const KEY_OPEN = 'agents.pagePanel.open';

const state = new PagePanelState();
const listeners = new Set<(url: string | undefined) => void>();
/** Our browser tab, the page it was asked to show, and the agent tab it shows it for. */
let ours: { tab: vscode.BrowserTab; url: string; key: string } | undefined;
/** Tabs we closed ourselves, whose close event is not the viewer hiding the panel. */
const closing = new Set<vscode.BrowserTab>();
let front: string | undefined;
let column: vscode.ViewColumn | undefined;
/** The group the front agent tab sits in, noted with `column`. */
let agentGroup: vscode.TabGroup | undefined;
/** The group the panel last made (`below`) and the agent group it sits under. */
let below: { group: vscode.TabGroup; under: vscode.TabGroup | undefined } | undefined;
/** Every group the panel made; one it no longer shows a page in is closed once empty. */
const made = new Set<vscode.TabGroup>();
let hidden = false;
/** Where pages open now; a settings change that leaves it the same moves nothing. */
let placed: LinkTabs | undefined;
let memo: vscode.Memento | undefined;
let saved: string | undefined;
/** The page a restart closed, shown again for the first agent tab in front. */
let restore: string | undefined;
let queue: Promise<void> = Promise.resolve();

/** The editor lets the extension open browser tabs beside an editor (the `browser` proposal). */
function apiAvailable(): boolean {
  return typeof vscode.window.openBrowserTab === 'function';
}

function placement(): LinkTabs {
  return vscode.workspace.getConfiguration('agents').get<LinkTabs>('links.tabs', 'beside');
}

/** Whether links from agent tabs and the pinned card open in the page panel. */
export function pagePanelOn(): boolean {
  const p = placement();
  return apiAvailable() && (p === 'below' || p === 'beside');
}

const alive = (g: vscode.TabGroup) => vscode.window.tabGroups.all.includes(g);

/** Where the next page opens. Below: the group the panel made under the front agent's group
 *  while it is still there, else a new one split from the agent's group. Splitting focuses the
 *  new group, so the agent's tab is brought forward first (the split is from the active group)
 *  and gets focus back once the page opens (`refocus`). */
async function pageColumn(): Promise<{ viewColumn: vscode.ViewColumn; refocus: boolean }> {
  if (placement() !== 'below') return { viewColumn: column !== undefined ? column + 1 : vscode.ViewColumn.Beside, refocus: false };
  if (below && alive(below.group) && below.under === agentGroup) return { viewColumn: below.group.viewColumn, refocus: false };
  frontTerminal()?.show(false);
  await vscode.commands.executeCommand('workbench.action.newGroupBelow');
  const group = vscode.window.tabGroups.activeTabGroup;
  below = { group, under: agentGroup };
  made.add(group);
  return { viewColumn: group.viewColumn, refocus: true };
}

/** Closes the groups the panel made that hold none of our page and nothing else. Runs in the
 *  queue. With `workbench.editor.closeEmptyGroups` (the default) the editor removes an emptied
 *  group too, and whichever lands second finds none; either way it is gone. */
async function sweepGroups(): Promise<void> {
  for (const g of [...made]) {
    if (!alive(g)) { made.delete(g); continue; }
    if (ours && g === below?.group) continue;
    if (g.tabs.length > 0) continue;
    made.delete(g);
    await vscode.window.tabGroups.close(g, true).then(undefined, () => undefined);
  }
  if (below && !made.has(below.group)) below = undefined;
}

function keyOf(t: vscode.Terminal | undefined): string | undefined {
  return t && terminals.isAgentTerminal(t) ? terminals.getByTerminal(t)?.id : undefined;
}

/** Fires with the page the panel shows for the front agent, or undefined when it shows none. */
export function onDidChangePagePanel(listener: (url: string | undefined) => void): vscode.Disposable {
  listeners.add(listener);
  return { dispose: () => { listeners.delete(listener); } };
}

/** The page the panel shows beside the front agent, if any. */
export function pageBeside(): string | undefined {
  return ours && ours.key === front ? ours.url : undefined;
}

function syncActive(): void {
  // The editor makes a new tab its active browser tab before `openBrowserTab` resolves, so this
  // runs again once `ours` is known, not only on the editor's event.
  void vscode.commands.executeCommand('setContext', KEY_ACTIVE, !!ours && vscode.window.activeBrowserTab === ours.tab);
}

function sync(): void {
  void vscode.commands.executeCommand('setContext', KEY_SHOWN, !!ours);
  if (apiAvailable()) syncActive();
  void vscode.commands.executeCommand('setContext', KEY_PAGES, front ? state.count(front) : 0);
  const url = pageBeside();
  for (const l of listeners) l(url);
  // While a restart's page waits for an agent tab, the stored URL is still the only copy.
  if (memo && !restore && ours?.url !== saved) { saved = ours?.url; void memo.update(KEY_OPEN, saved); }
}

function noteFront(t: vscode.Terminal | undefined): void {
  front = keyOf(t);
  if (restore && front) { state.show(front, restore); restore = undefined; }
  const group = vscode.window.tabGroups.activeTabGroup;
  if (group?.activeTab?.input instanceof vscode.TabInputTerminal) { column = group.viewColumn; agentGroup = group; }
}

/** Makes the panel show what it should: the front agent's current page unless hidden. Runs one
 *  at a time. `back` is the terminal the gesture came from: once a page opens, the editor no
 *  longer counts that terminal as focused though it still takes typing, so a terminal key
 *  (⌘D, ⌥↑) would go to the shell; focusing it again gives the keys back. */
function display(back?: vscode.Terminal): Promise<void> {
  queue = queue.then(async () => {
    const key = front;
    const url = key && !hidden ? state.current(key) : undefined;
    const old = ours;
    if (old && url && old.url === url && old.key === key) { sync(); return; }
    if (url && key) {
      const { viewColumn, refocus } = await pageColumn();
      const tab = await vscode.window.openBrowserTab(url, { viewColumn, preserveFocus: true });
      // The viewer closed the old page while this one opened: they hid the panel.
      if (old && ours !== old) { closing.add(tab); await tab.close(); await sweepGroups(); sync(); return; }
      ours = { tab, url, key };
      (back ?? (refocus ? frontTerminal() : undefined))?.show(false);
    } else {
      ours = undefined;
    }
    // The new page opens before the old one closes, so the column never collapses in between.
    if (old && old.tab !== ours?.tab) { closing.add(old.tab); await old.tab.close(); }
    await sweepGroups();
    sync();
  }).catch((e) => {
    void vscode.window.showWarningMessage(`Could not show the page with the agent: ${e instanceof Error ? e.message : String(e)}`);
  });
  return queue;
}

/** Opens `url` in the page panel for the agent tab `from`; false when that is not an agent
 *  tab here or the panel is off, so the caller opens it the usual way. `typing` says the click
 *  came from that tab, which keeps its focus. */
export function openBeside(from: vscode.Terminal | undefined, url: string, typing = false): boolean {
  const key = keyOf(from);
  if (!key || !pagePanelOn()) return false;
  // noteFront first: a page a restart is holding joins this tab's list, and the clicked one shows.
  noteFront(from);
  state.show(key, url);
  hidden = false;
  void display(typing ? from : undefined);
  return true;
}

/** The front terminal, when a key binding says it was pressed there (`args: "terminal"`). */
const pressedIn = (from: unknown) => (from === 'terminal' ? frontTerminal() : undefined);

/** ⌘D: hides the panel, or brings back the front agent's page. */
function togglePagePanel(back?: vscode.Terminal): Promise<void> {
  if (ours) return hidePagePanel();
  if (!front || state.count(front) === 0) {
    vscode.window.setStatusBarMessage('No pages for this agent yet. Click a link in its tab or its card.', 4000);
    return Promise.resolve();
  }
  hidden = false;
  return display(back);
}

/** Esc over the panel, and ⌘D while it shows: closes the tab and remembers the page. */
function hidePagePanel(): Promise<void> {
  hidden = true;
  return display();
}

/** Closes the page showing and shows it again where `agents.links.tabs` now says. */
function movePagePanel(): Promise<void> {
  queue = queue.then(async () => {
    const was = ours;
    if (!was) return;
    ours = undefined;
    closing.add(was.tab);
    await was.tab.close();
    await sweepGroups();
    sync();
  }).catch(() => undefined);
  return pagePanelOn() ? display() : queue;
}

/** ⌥↑ ⌥↓: the front agent's previous or next page. */
function flipPagePanel(dir: -1 | 1, back?: vscode.Terminal): Promise<void> {
  if (!front || !state.flip(front, dir)) return Promise.resolve();
  hidden = false;
  return display(back);
}

/** A restart forgets which tab was ours, so the page would stay where it was (right of the
 *  agent after the 0.9.477 update, owner 2026-12-08 7:55 PM) with ⌘D unable to hide it.
 *  The tab showing the page we last showed is closed, and the page comes back in the
 *  current placement for the first agent tab in front. */
function adoptLeftover(context: vscode.ExtensionContext): void {
  memo = context.workspaceState;
  saved = memo?.get<string>(KEY_OPEN);
  if (!saved || !apiAvailable()) return;
  const left = vscode.window.browserTabs.filter((t) => t.url === saved);
  if (left.length === 0) { saved = undefined; void memo?.update(KEY_OPEN, undefined); return; }
  restore = saved;
  queue = queue.then(async () => {
    for (const t of left) { closing.add(t); await t.close(); }
  }).catch(() => undefined);
}

export function registerPagePanel(context: vscode.ExtensionContext): void {
  placed = placement();
  adoptLeftover(context);
  noteFront(frontTerminal());
  if (front && state.count(front) > 0) void display();
  const subs: vscode.Disposable[] = [
    vscode.commands.registerCommand('agents.pagePanel.toggle', (from: unknown) => togglePagePanel(pressedIn(from))),
    vscode.commands.registerCommand('agents.pagePanel.hide', () => hidePagePanel()),
    vscode.commands.registerCommand('agents.pagePanel.previous', (from: unknown) => flipPagePanel(-1, pressedIn(from))),
    vscode.commands.registerCommand('agents.pagePanel.next', (from: unknown) => flipPagePanel(1, pressedIn(from))),
    onDidChangeFrontTab((t) => {
      const before = front;
      noteFront(t);
      if (front !== before) void display();
    }),
    // Settings > A page from an agent opens: a page showing moves to the new place at once,
    // or closes when the panel is turned off.
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration('agents.links.tabs') || placement() === placed) return;
      placed = placement();
      void movePagePanel();
    }),
    vscode.window.onDidCloseTerminal((t) => {
      const key = keyOf(t);
      if (key) state.forget(key);
    }),
  ];
  if (apiAvailable()) {
    subs.push(
      vscode.window.onDidCloseBrowserTab((tab) => {
        if (closing.delete(tab)) return;
        if (ours?.tab !== tab) return;
        // The viewer closed it: hidden until ⌘D or the next link.
        ours = undefined;
        hidden = true;
        queue = queue.then(sweepGroups).catch(() => undefined);
        sync();
      }),
      vscode.window.onDidChangeBrowserTabState((tab) => {
        if (ours?.tab !== tab || !/^https?:/i.test(tab.url) || tab.url === ours.url) return;
        state.navigated(ours.key, tab.url);
        ours.url = tab.url;
        sync();
      }),
      vscode.window.onDidChangeActiveBrowserTab(() => syncActive()),
    );
  }
  context.subscriptions.push(...subs);
}
