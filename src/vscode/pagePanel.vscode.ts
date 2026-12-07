// The page panel: one built-in browser tab beside the agent tab in front, showing a page
// that agent's tab or its pinned card opened. It follows the front tab: another agent in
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

const state = new PagePanelState();
const listeners = new Set<(url: string | undefined) => void>();
/** Our browser tab, the page it was asked to show, and the agent tab it shows it for. */
let ours: { tab: vscode.BrowserTab; url: string; key: string } | undefined;
/** Tabs we closed ourselves, whose close event is not the viewer hiding the panel. */
const closing = new Set<vscode.BrowserTab>();
let front: string | undefined;
let column: vscode.ViewColumn | undefined;
let hidden = false;
let queue: Promise<void> = Promise.resolve();

/** The editor lets the extension open browser tabs beside an editor (the `browser` proposal). */
function apiAvailable(): boolean {
  return typeof vscode.window.openBrowserTab === 'function';
}

/** Whether links from agent tabs and the pinned card open in the page panel. */
export function pagePanelOn(): boolean {
  return apiAvailable() && vscode.workspace.getConfiguration('agents').get<LinkTabs>('links.tabs', 'beside') === 'beside';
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
}

function noteFront(t: vscode.Terminal | undefined): void {
  front = keyOf(t);
  const group = vscode.window.tabGroups.activeTabGroup;
  if (group?.activeTab?.input instanceof vscode.TabInputTerminal) column = group.viewColumn;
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
      const viewColumn = column !== undefined ? column + 1 : vscode.ViewColumn.Beside;
      const tab = await vscode.window.openBrowserTab(url, { viewColumn, preserveFocus: true });
      // The viewer closed the old page while this one opened: they hid the panel.
      if (old && ours !== old) { closing.add(tab); await tab.close(); sync(); return; }
      ours = { tab, url, key };
      back?.show(false);
    } else {
      ours = undefined;
    }
    // The new page opens before the old one closes, so the column never collapses in between.
    if (old && old.tab !== ours?.tab) { closing.add(old.tab); await old.tab.close(); }
    sync();
  }).catch((e) => {
    void vscode.window.showWarningMessage(`Could not show the page beside the agent: ${e instanceof Error ? e.message : String(e)}`);
  });
  return queue;
}

/** Opens `url` in the page panel for the agent tab `from`; false when that is not an agent
 *  tab here or the panel is off, so the caller opens it the usual way. `typing` says the click
 *  came from that tab, which keeps its focus. */
export function openBeside(from: vscode.Terminal | undefined, url: string, typing = false): boolean {
  const key = keyOf(from);
  if (!key || !pagePanelOn()) return false;
  state.show(key, url);
  noteFront(from);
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

/** ⌥↑ ⌥↓: the front agent's previous or next page. */
function flipPagePanel(dir: -1 | 1, back?: vscode.Terminal): Promise<void> {
  if (!front || !state.flip(front, dir)) return Promise.resolve();
  hidden = false;
  return display(back);
}

export function registerPagePanel(context: vscode.ExtensionContext): void {
  noteFront(frontTerminal());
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
