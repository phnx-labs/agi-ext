// The page panel: one built-in browser tab right of the agent tab in front (`agents.links.tabs`
// `beside`, the default), below it (`below`) or floating over it (`floating`), showing a page that
// agent's tab or any of its cards opened. Below keeps the tab strip and the terminal's width but
// halves the page's height, which the owner found hard to read (2026-12-08), so right is the
// default. Floating resizes nothing, so the agent never rewraps. It follows the front tab: another agent in
// front shows that agent's page, or none. ⌘; hides and shows it, Esc hides it while it has
// focus, ⌥↑ ⌥↓ flip through the front agent's pages and ⌥L lists them to pick one. Each tab's
// list is `PagePanelState`.

import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import { PagePanelState } from '../core/pagePanel';
import type { LinkTabs } from '../core/webviewSecurity';
import { onDidChangeFrontTab, frontTerminal } from './frontTab.vscode';
import * as terminals from './terminals.vscode';
import { deliverReply } from './sessionReply';
import { runAgentsArgs } from '../core/agentsBin';

const KEY_SHOWN = 'agents.pagePanel.shown';
/** Our tab is the editor's active browser tab; with `activeEditor == 'workbench.editor.browser'` it has focus. */
const KEY_ACTIVE = 'agents.pagePanel.active';
const KEY_PAGES = 'agents.pagePanel.pages';
/** The page shows in the floating overlay, whose ⌘\ and header button bring the agent in beside it. */
const KEY_FLOATING = 'agents.pagePanel.floating';
/** The agent's tab sits in the overlay, left of its page. */
const KEY_SPLIT = 'agents.pagePanel.split';
/** The viewer's `workbench.editor.useModal` while a split's move has it at `all`, kept in
 *  workspaceState so this window's next activation puts it back if the window died in between. */
const KEY_MODAL_WAS = 'agents.pagePanel.useModalWas';
/** The page our tab shows, kept in workspaceState so a restart can find the tab it left. */
const KEY_OPEN = 'agents.pagePanel.open';

const state = new PagePanelState();
const listeners = new Set<(url: string | undefined) => void>();
/** Our browser tab, the page it was asked to show, and the agent tab it shows it for. */
let ours: { tab: vscode.BrowserTab; url: string; key: string; floating: boolean } | undefined;
/** Tabs we closed ourselves, whose close event is not the viewer hiding the panel. */
const closing = new Set<vscode.BrowserTab>();
/** Whose pages the panel shows: the front agent tab's, or the session whose card opened a link. */
let front: string | undefined;
/** The front tab's agent as `onDidChangeFrontTab` last reported it. Only a change of it takes the
 *  panel back from a card's session; the editor reports the same tab again after an overlay. */
let tabFront: string | undefined;
let column: vscode.ViewColumn | undefined;
/** The group the front agent tab sits in, noted with `column`. */
let agentGroup: vscode.TabGroup | undefined;
/** The group the panel last made (`below`) and the agent group it sits under. */
let below: { group: vscode.TabGroup; under: vscode.TabGroup | undefined } | undefined;
/** Every group the panel made; one it no longer shows a page in is closed once empty. */
const made = new Set<vscode.TabGroup>();
let hidden = false;
/** The floating page the viewer's click just closed, and when: a page it opened in a new tab
 *  arrives right after it (`followFromFloat`). */
let floatGone: { key: string; at: number } | undefined;
/** A tab the panel did not open that appeared while a page floated: if the overlay closes right
 *  after, the floating page opened it. */
let stray: { tab: vscode.BrowserTab; at: number } | undefined;
/** The panel is opening a tab of its own: whatever opens now is not the floating page's. */
let opening = 0;
/** The agent's tab moved into the overlay beside its page (⌘\), the groups each sits in there, until the overlay closes. */
let split: { agent: vscode.Terminal; agentGroup: vscode.TabGroup; pageGroup: vscode.TabGroup } | undefined;
/** Where pages open now; a settings change that leaves it the same moves nothing. */
let placed: LinkTabs | undefined;
let memo: vscode.Memento | undefined;
let saved: string | undefined;
/** The page a restart closed, shown again for the first agent tab in front. */
let restore: string | undefined;
let queue: Promise<void> = Promise.resolve();
/** Each page's title as the browser last reported it, for the page list (⌥L). */
const titles = new Map<string, string>();
/** The editor's group id for its modal editor part (`MODAL_GROUP` in `editorService.ts`). */
const MODAL_GROUP = -4;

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
  return apiAvailable() && (p === 'below' || p === 'beside' || p === 'floating');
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

/** Floating: the editor's modal editor, the overlay Keyboard Shortcuts opens in (owner,
 *  2026-12-09). `openBrowserTab` cannot place a tab there, so the page opens through
 *  `_workbench.open` with the modal group and a browser resource built as `openBrowserTab`
 *  builds one. The overlay blocks clicks around it; Esc, its ✕ or ⌘; closes it, and with it
 *  the page: that is hiding. The new tab is the one showing `url` that was not open before, so
 *  a tab an agent's own browser opens meanwhile is never taken for it. */
async function openFloating(url: string): Promise<vscode.BrowserTab> {
  // Split, the next page joins the page's own group in the overlay, never the agent's. A column
  // there is that group's index across the window's and the overlay's groups, and a browser page
  // may open in the overlay's groups (VSCodium 1.135).
  const into = split && alive(split.pageGroup) ? split.pageGroup.viewColumn - 1 : MODAL_GROUP;
  if (vscode.workspace.getConfiguration('workbench.editor').get<string>('useModal') === 'off') {
    throw new Error('Floating pages need the editor setting workbench.editor.useModal set to some or all');
  }
  const before = new Set(vscode.window.browserTabs);
  // The browser reports a normalized URL (`https://example.com` shows as `https://example.com/`).
  const href = (u: string) => { try { return new URL(u).href; } catch { return u; } };
  const fresh = (t: vscode.BrowserTab) => !before.has(t) && href(t.url) === href(url);
  let sub: vscode.Disposable | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const opened = new Promise<vscode.BrowserTab | undefined>((resolve) => {
    sub = vscode.window.onDidOpenBrowserTab((t) => { if (fresh(t)) resolve(t); });
    timer = setTimeout(() => resolve(undefined), 2000);
  });
  try {
    const resource = vscode.Uri.from({ scheme: 'vscode-browser', path: `/${randomUUID()}` });
    await vscode.commands.executeCommand('_workbench.open', resource, [into, { viewState: { url }, pinned: true }]);
    const tab = vscode.window.browserTabs.find(fresh) ?? await opened;
    if (!tab) throw new Error('the floating page did not open');
    return tab;
  } finally {
    sub?.dispose();
    clearTimeout(timer);
  }
}

/** Closes one of our tabs. `lastFloating` is the overlay's last page: it closes with the overlay
 *  (`closeModalEditor`), since disposing it through the API makes the editor track a fresh copy
 *  of the page at once that no one can close (VSCodium 1.135: open, close, open). */
async function closeTab(tab: vscode.BrowserTab, lastFloating: boolean): Promise<void> {
  if (lastFloating && split) {
    // Closing the overlay closes every editor in it, and the agent's terminal with it: both go
    // back to the window first, and the page closes there.
    await unsplit();
    await tab.close();
  } else if (lastFloating) await vscode.commands.executeCommand('workbench.action.closeModalEditor');
  else await tab.close();
}

/** Every editor in the overlay, the agent's tab and its page, goes back to the window. */
async function unsplit(): Promise<void> {
  if (!split) return;
  split = undefined;
  await vscode.commands.executeCommand('workbench.action.moveModalEditorToMain');
}

/** A floating page that closes leaves focus nowhere, so ⌘; (a terminal key) would do nothing:
 *  the agent behind it gets focus back. */
function refocusAgent(): void {
  frontTerminal()?.show(false);
}

/** With more than one page, says which one shows and how to reach the others: no tab strip lists
 *  them, and a floating page has no tab at all. */
function notePosition(key: string): void {
  const n = state.count(key);
  if (n < 2) return;
  const keys = process.platform === 'darwin' ? '⌥↑ ⌥↓, ⌥L' : 'Alt+↑ Alt+↓, Alt+L';
  vscode.window.setStatusBarMessage(`Page ${state.position(key) + 1} of ${n} for this agent. ${keys} for the others.`, 5000);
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

/** Whose pages a link joins: an agent tab here, or a session with no tab in this window
 *  (remote or ended), whose pages are its own list for as long as it is the one shown. */
export type PageOwner = vscode.Terminal | { sessionId: string };

/** A card's links belong to its session: its agent tab when this window has one. */
export function cardPageOwner(sessionId: unknown): PageOwner | undefined {
  if (typeof sessionId !== 'string' || !sessionId) return undefined;
  return terminals.getBySessionId(sessionId)?.terminal ?? { sessionId };
}

function keyOf(t: PageOwner | undefined): string | undefined {
  if (t && 'sessionId' in t) return `session:${t.sessionId}`;
  return t && terminals.isAgentTerminal(t) ? terminals.getByTerminal(t)?.id : undefined;
}

/** Fires with the page the panel shows for the front agent, or undefined when it shows none. */
export function onDidChangePagePanel(listener: (url: string | undefined) => void): vscode.Disposable {
  listeners.add(listener);
  return { dispose: () => { listeners.delete(listener); } };
}

/** The page the panel shows beside the front agent, if any. */
export function pageBeside(): string | undefined {
  return ours && ours.key === tabFront ? ours.url : undefined;
}

function syncActive(): void {
  // The editor makes a new tab its active browser tab before `openBrowserTab` resolves, so this
  // runs again once `ours` is known, not only on the editor's event.
  void vscode.commands.executeCommand('setContext', KEY_ACTIVE, !!ours && vscode.window.activeBrowserTab === ours.tab);
}

function sync(): void {
  void vscode.commands.executeCommand('setContext', KEY_SHOWN, !!ours);
  void vscode.commands.executeCommand('setContext', KEY_FLOATING, !!ours?.floating);
  void vscode.commands.executeCommand('setContext', KEY_SPLIT, !!split);
  if (apiAvailable()) syncActive();
  void vscode.commands.executeCommand('setContext', KEY_PAGES, front ? state.count(front) : 0);
  const url = pageBeside();
  for (const l of listeners) l(url);
  // While a restart's page waits for an agent tab, the stored URL is still the only copy.
  if (memo && !restore && ours?.url !== saved) { saved = ours?.url; void memo.update(KEY_OPEN, saved); }
}

function noteFront(t: PageOwner | undefined): void {
  front = keyOf(t);
  // A restart's page is the first agent tab's, never a card's session elsewhere.
  if (restore && front && !(t && 'sessionId' in t)) { state.show(front, restore); restore = undefined; }
  noteColumn();
}

function noteColumn(): void {
  const group = vscode.window.tabGroups.activeTabGroup;
  // The agent's group in the overlay is not where a page beside or below it would open.
  if (split && group === split.agentGroup) return;
  if (group?.activeTab?.input instanceof vscode.TabInputTerminal) { column = group.viewColumn; agentGroup = group; }
}

/** Makes the panel show what it should: the front agent's current page unless hidden. Runs one
 *  at a time. `back` is the terminal the gesture came from: once a page opens, the editor no
 *  longer counts that terminal as focused though it still takes typing, so a terminal key
 *  (⌘;, ⌥↑) would go to the shell; focusing it again gives the keys back. */
function display(back?: vscode.Terminal): Promise<void> {
  queue = queue.then(async () => {
    const key = front;
    const url = key && !hidden ? state.current(key) : undefined;
    const old = ours;
    if (old && url && old.url === url && old.key === key) { sync(); return; }
    // Another agent's page: the split agent goes back to the window with its page, which then
    // closes there like any tab, and the new page floats alone.
    if (split && old && url && old.key !== key) { await unsplit(); old.floating = false; }
    if (url && key) {
      const floating = placement() === 'floating';
      const { viewColumn, refocus } = floating ? { viewColumn: undefined, refocus: false } : await pageColumn();
      // A page the panel shows now is the viewer's own choice: a float closed just before opened nothing.
      floatGone = undefined;
      stray = undefined;
      opening++;
      const tab = await Promise.resolve(viewColumn === undefined
        ? openFloating(url)
        : vscode.window.openBrowserTab(url, { viewColumn, preserveFocus: true })).finally(() => { opening--; });
      // The viewer closed the old page while this one opened: they hid the panel.
      if (old && ours !== old) { closing.add(tab); await closeTab(tab, floating); await sweepGroups(); sync(); return; }
      ours = { tab, url, key, floating };
      noteTitle(tab);
      // A floating page keeps focus: focusing the agent behind it would close the overlay.
      if (!floating) (back ?? (refocus ? frontTerminal() : undefined))?.show(false);
      notePosition(key);
    } else {
      ours = undefined;
    }
    // The new page opens before the old one closes, so the column never collapses in between.
    // A flip inside the overlay closes the old page while the new one keeps the overlay open.
    if (old && old.tab !== ours?.tab) { closing.add(old.tab); await closeTab(old.tab, old.floating && !ours?.floating); }
    // Hidden, or moved out of the overlay by a settings change: the overlay took focus with it.
    if (old?.floating && ours?.floating !== true) refocusAgent();
    await sweepGroups();
    sync();
  }).catch((e) => {
    void vscode.window.showWarningMessage(`Could not show the page with the agent: ${e instanceof Error ? e.message : String(e)}`);
  });
  return queue;
}

/** Opens `url` in the page panel for `from`, an agent tab or a card's session; false when that
 *  is a tab that runs no agent or the panel is off, so the caller opens it the usual way. The
 *  page shows at once even when `from` is not the tab in front; the next front tab takes the
 *  panel back. `typing` says the click came from that agent tab, which keeps its focus. */
export function openBeside(from: PageOwner | undefined, url: string, typing = false): boolean {
  const key = keyOf(from);
  if (!key || !pagePanelOn()) return false;
  // noteFront first: a page a restart is holding joins this tab's list, and the clicked one shows.
  noteFront(from);
  state.show(key, url);
  hidden = false;
  void display(typing && !('sessionId' in from!) ? from : undefined);
  return true;
}

/** The front terminal, when a key binding says it was pressed there (`args: "terminal"`). */
const pressedIn = (from: unknown) => (from === 'terminal' ? frontTerminal() : undefined);

/** One thing an agent made, from its card's Made row, which the Project panel reads: what ⌘;
 *  opens first, and what ⌥L lists after the pages already opened. `open` is true when it opened. */
export interface MadeEntry { app: string; label: string; detail: string; url?: string; open: (owner: PageOwner) => Promise<boolean> }
let madeOf: ((sessionId: string) => MadeEntry[]) | undefined;
export function setMadeOf(list: (sessionId: string) => MadeEntry[]): void {
  madeOf = list;
}

/** The agent a page key names, and its session id when one is known. */
function sessionOfOwner(owner: PageOwner | undefined): string | undefined {
  return owner && ('sessionId' in owner ? owner.sessionId : terminals.getSessionId(owner));
}

/** The agent a page key names: its tab here, or a session with no tab in this window. */
function ownerOf(key: string): PageOwner | undefined {
  if (key.startsWith('session:')) return { sessionId: key.slice('session:'.length) };
  return terminals.getById(key)?.terminal;
}

/** A link the floating page opened in a new tab: VSCodium closes the overlay, its page with it,
 *  and puts the new page behind the agent where it cannot be seen (checked in 1.135; owner,
 *  2026-12-14: "if I click on a link in this panel, then I can't really see that other web
 *  page"). The new page joins the agent's pages and floats in its place; ⌥↑ goes back. */
function followFromFloat(tab: vscode.BrowserTab): void {
  if (tab === ours?.tab || opening > 0) return;
  const gone = floatGone;
  floatGone = undefined;
  if (gone && Date.now() - gone.at < 1500) adoptFromFloat(gone.key, tab);
  else if (ours?.floating) stray = { tab, at: Date.now() };
}

/** The page `tab` shows joins `key`'s pages and floats; the tab itself closes. Its address may
 *  arrive a moment after it opens. */
function adoptFromFloat(key: string, tab: vscode.BrowserTab): void {
  const owner = ownerOf(key);
  if (!owner) return;
  const go = (url: string) => {
    closing.add(tab);
    void Promise.resolve(tab.close()).catch(() => closing.delete(tab));
    openBeside(owner, url);
  };
  if (/^https?:/i.test(tab.url)) { go(tab.url); return; }
  const sub = vscode.window.onDidChangeBrowserTabState((t) => {
    if (t !== tab || !/^https?:/i.test(t.url)) return;
    sub.dispose();
    clearTimeout(timer);
    go(t.url);
  });
  const timer = setTimeout(() => sub.dispose(), 3000);
}

/** ⌘' over a page: a box that messages the agent that made it, which stays where it is
 *  (owner, 2026-12-14: "when it's looking at the artifact, he can also say something to the
 *  Agents"). Its tab here gets it as the overview's reply box sends, without coming forward,
 *  since that would close the overlay; a session with no tab here gets one `agents send`. */
async function messagePageAgent(): Promise<void> {
  const page = ours;
  if (!page) return;
  const owner = ownerOf(page.key);
  const entry = owner && !('sessionId' in owner) ? terminals.getById(page.key) : undefined;
  const sessionId = owner && 'sessionId' in owner ? owner.sessionId : undefined;
  if (!entry && !sessionId) {
    vscode.window.setStatusBarMessage('The agent that made this page has no tab any more.', 4000);
    return;
  }
  const name = entry?.terminal.name ?? 'the agent that made this page';
  const text = await vscode.window.showInputBox({
    title: `Message ${name}`,
    prompt: titles.get(page.url) ?? page.url,
    placeHolder: 'What should it change? Enter sends.',
  });
  if (!text?.trim()) return;
  if (entry) {
    const error = deliverReply(entry, text, false);
    if (error) { void vscode.window.showWarningMessage(`Could not message ${name}: ${error}`); return; }
  } else {
    try {
      await runAgentsArgs(['send', '--channel', 'session', '--to', sessionId!, '--text', text.trim()], { timeout: 20_000 });
    } catch (e) {
      void vscode.window.showWarningMessage(`Could not message ${name}: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
  }
  vscode.window.setStatusBarMessage(`Sent to ${name}`, 4000);
}

/** ⌘;: hides the panel, or brings back the front agent's page; with none opened yet, its newest
 *  page opens (owner, 2026-12-12 2:02 AM: "the latest artifact should just open"). */
async function togglePagePanel(back?: vscode.Terminal): Promise<void> {
  if (ours) return hidePagePanel();
  if (!front || state.count(front) === 0) {
    const owner = front ? ownerOf(front) : back;
    const sessionId = sessionOfOwner(owner);
    const made = sessionId && madeOf ? madeOf(sessionId) : [];
    const first = made.find((m) => m.app === 'pages') ?? made.find((m) => m.app === 'github');
    if (owner && first && await first.open(owner)) return;
    vscode.window.setStatusBarMessage('Nothing to show yet: it has made no pages.', 4000);
    return;
  }
  hidden = false;
  return display(back);
}

/** Esc over the panel, and ⌘; while it shows: closes the tab and remembers the page. */
function hidePagePanel(): Promise<void> {
  hidden = true;
  return display();
}

/** ⌘\ or the overlay's split button: the agent's own tab moves into the overlay, left of its
 *  page, so both show there side by side (owner, 2026-12-14: "I want the split to be shown inside
 *  the floating window"). VSCodium sends every editor but a page out of the overlay while
 *  `workbench.editor.useModal` is `some`, so the setting reads `all` for the two moves and goes
 *  back to what it was. The overlay closes every editor in it: this panel's own closes move the
 *  agent back first (`closeTab`), but its ✕ or a click beside it closes the agent's terminal too. */
function splitPagePanel(): Promise<void> {
  queue = queue.then(async () => {
    const page = ours;
    const agent = page?.floating ? terminals.getById(page.key)?.terminal : undefined;
    const pageGroup = vscode.window.tabGroups.activeTabGroup;
    if (!agent || split || !pageGroup || pageGroup.activeTab?.input instanceof vscode.TabInputTerminal) return;
    const home = agentGroup;
    let moved = 0;
    try {
      await withEveryEditorFloating(async () => {
        agent.show(false);
        await vscode.commands.executeCommand('moveActiveEditor', { to: 'position', by: 'group', value: pageGroup.viewColumn });
        moved = 1;
        await vscode.commands.executeCommand('moveActiveEditor', { to: 'left', by: 'group' });
        moved = 2;
      });
    } finally {
      try {
        const group = vscode.window.tabGroups.activeTabGroup;
        if (moved === 2 && group && group !== pageGroup && group.activeTab?.input instanceof vscode.TabInputTerminal) split = { agent, agentGroup: group, pageGroup };
        // Half moved, the agent shares the page's group: it goes back to its own group, or the
        // window's first when moving it out emptied and closed that one, so the overlay's close
        // never takes it.
        else if (moved === 1) {
          await vscode.commands.executeCommand('moveActiveEditor', { to: 'position', by: 'group', value: home && alive(home) ? home.viewColumn : 1 });
        }
      } finally {
        sync();
      }
    }
  }).catch((e) => {
    void vscode.window.showWarningMessage(`Could not show the agent beside its page: ${e instanceof Error ? e.message : String(e)}`);
  });
  return queue;
}

/** Runs `move` with `workbench.editor.useModal` at `all`, then puts back the viewer's value,
 *  unless they changed it meanwhile. A folder's own value would win over any write, so it refuses. */
async function withEveryEditorFloating(move: () => Promise<void>): Promise<void> {
  const editor = vscode.workspace.getConfiguration('workbench.editor');
  if (editor.get<string>('useModal') === 'all') return move();
  const set = editor.inspect<string>('useModal');
  if (set?.workspaceFolderValue !== undefined) throw new Error('workbench.editor.useModal is set in this folder\'s settings');
  const workspace = set?.workspaceValue !== undefined;
  const was: ModalWas = { value: workspace ? set?.workspaceValue : set?.globalValue, workspace };
  await memo?.update(KEY_MODAL_WAS, was);
  await editor.update('useModal', 'all', workspace ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global);
  try { await move(); } finally { await restoreModal(was); }
}

interface ModalWas { value: string | undefined; workspace: boolean }

/** Puts back the `useModal` a split's move replaced, if it still reads `all`. */
async function restoreModal(was = memo?.get<ModalWas>(KEY_MODAL_WAS)): Promise<void> {
  if (!was) return;
  await memo?.update(KEY_MODAL_WAS, undefined);
  const editor = vscode.workspace.getConfiguration('workbench.editor');
  if (editor.get<string>('useModal') !== 'all') return;
  await editor.update('useModal', was.value, was.workspace ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global);
}

/** Closes the page showing and shows it again where `agents.links.tabs` now says. */
function movePagePanel(): Promise<void> {
  queue = queue.then(async () => {
    const was = ours;
    if (!was) return;
    ours = undefined;
    closing.add(was.tab);
    await closeTab(was.tab, was.floating);
    // The overlay took focus with it; a page that shows elsewhere opens without taking it.
    if (was.floating) refocusAgent();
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

/** Keeps the title the browser reports for our page, which VSCodium (1.135) gives as "Title (address)". */
function noteTitle(tab: vscode.BrowserTab): void {
  const suffix = ` (${tab.url})`;
  const title = tab.title.endsWith(suffix) ? tab.title.slice(0, -suffix.length) : tab.title;
  if (title && title !== tab.url) titles.set(tab.url, title);
}

/** ⌥L: the front agent's pages as a list; the one picked shows, where the panel shows pages.
 *  The floating overlay has no tab strip (VSCodium draws tabs in it only under
 *  `workbench.editor.useModal: all`, which would float every file too), so this is how to see them all. */
async function pickPage(back?: vscode.Terminal): Promise<void> {
  const key = front;
  const urls = key ? state.pages(key) : [];
  const owner = key ? ownerOf(key) : undefined;
  const sessionId = sessionOfOwner(owner);
  // Everything else it made (owner, 2026-12-14: "see the other artifacts that the Agents
  // generated"), after the pages already opened, without repeating one.
  const made = (sessionId && madeOf ? madeOf(sessionId) : []).filter((m) => !m.url || !urls.includes(m.url));
  if (!key || (urls.length === 0 && made.length === 0)) {
    vscode.window.setStatusBarMessage('No pages for this agent yet. Click a link in its tab or its card.', 4000);
    return;
  }
  const at = state.position(key);
  type Item = vscode.QuickPickItem & { url?: string; made?: MadeEntry };
  const items: Item[] = urls.map((url, i) => {
    const title = titles.get(url);
    const bare = url.replace(/^https?:\/\//i, '');
    return { url, label: title && title !== url ? title : bare, description: [title && title !== url ? bare : '', i === at && ours?.key === key ? 'showing' : ''].filter(Boolean).join(' · ') };
  });
  if (made.length) {
    items.push({ label: 'Made by this agent', kind: vscode.QuickPickItemKind.Separator });
    for (const m of made) items.push({ label: m.label, description: m.detail, made: m });
  }
  const picked = await vscode.window.showQuickPick(items, { placeHolder: `Pages for this agent (${urls.length + made.length})`, matchOnDescription: true });
  if (!picked || front !== key) return;
  if (picked.made) {
    if (!owner || !await picked.made.open(owner)) vscode.window.setStatusBarMessage(`Could not open ${picked.label}.`, 4000);
    return;
  }
  if (!picked.url) return;
  state.show(key, picked.url);
  hidden = false;
  await display(back);
}

/** A restart forgets which tab was ours, so the page would stay where it was (right of the
 *  agent after the 0.9.477 update, owner 2026-12-08 7:55 PM) with ⌘; unable to hide it.
 *  The tab showing the page we last showed is closed, and the page comes back in the
 *  current placement for the first agent tab in front; floating, it waits for ⌘;. */
function adoptLeftover(context: vscode.ExtensionContext): void {
  memo = context.workspaceState;
  // A window that died during a split's move left the viewer's useModal at `all`.
  void restoreModal().catch(() => undefined);
  saved = memo?.get<string>(KEY_OPEN);
  if (!saved || !apiAvailable()) return;
  const left = vscode.window.browserTabs.filter((t) => t.url === saved);
  if (left.length === 0) { saved = undefined; void memo?.update(KEY_OPEN, undefined); return; }
  restore = saved;
  // A window reload never pops an overlay over the agent: the page waits for ⌘;.
  if (placement() === 'floating') hidden = true;
  queue = queue.then(async () => {
    for (const t of left) { closing.add(t); await t.close(); }
  }).catch(() => undefined);
}

export function registerPagePanel(context: vscode.ExtensionContext): void {
  placed = placement();
  adoptLeftover(context);
  noteFront(frontTerminal());
  tabFront = front;
  if (front && state.count(front) > 0) void display();
  const subs: vscode.Disposable[] = [
    vscode.commands.registerCommand('agents.pagePanel.toggle', (from: unknown) => togglePagePanel(pressedIn(from))),
    vscode.commands.registerCommand('agents.pagePanel.hide', () => hidePagePanel()),
    vscode.commands.registerCommand('agents.pagePanel.previous', (from: unknown) => flipPagePanel(-1, pressedIn(from))),
    vscode.commands.registerCommand('agents.pagePanel.next', (from: unknown) => flipPagePanel(1, pressedIn(from))),
    vscode.commands.registerCommand('agents.pagePanel.list', (from: unknown) => pickPage(pressedIn(from))),
    vscode.commands.registerCommand('agents.pagePanel.split', () => splitPagePanel()),
    vscode.commands.registerCommand('agents.pagePanel.message', () => messagePageAgent()),
    onDidChangeFrontTab((t) => {
      const before = front;
      const was = tabFront;
      tabFront = keyOf(t);
      if (tabFront === was) { noteColumn(); return; }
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
    // A session whose card opened pages now has a tab here: its pages are that tab's.
    terminals.onSessionBindingChanged(() => {
      for (const e of terminals.getAllTerminals()) {
        const from = e.sessionId ? `session:${e.sessionId}` : undefined;
        if (!from || state.count(from) === 0) continue;
        state.adopt(from, e.id);
        if (front === from) front = e.id;
        if (ours?.key === from) ours.key = e.id;
      }
      sync();
    }),
    vscode.window.onDidCloseTerminal((t) => {
      if (split?.agent === t) split = undefined;
      const key = keyOf(t);
      if (key) state.forget(key);
    }),
  ];
  if (apiAvailable()) {
    subs.push(
      vscode.window.onDidCloseBrowserTab((tab) => {
        if (closing.delete(tab)) return;
        if (ours?.tab !== tab) return;
        // The viewer closed it: hidden until ⌘; or the next link.
        const was = ours;
        ours = undefined;
        hidden = true;
        // The overlay closed with its page: the agent's tab beside it closed too.
        split = undefined;
        if (was.floating) {
          const opened = stray && Date.now() - stray.at < 1500 && vscode.window.browserTabs.includes(stray.tab) ? stray.tab : undefined;
          stray = undefined;
          // After the overlay has finished closing, or the new page would close with it.
          if (opened) setTimeout(() => adoptFromFloat(was.key, opened), 0);
          else { floatGone = { key: was.key, at: Date.now() }; refocusAgent(); }
        }
        queue = queue.then(sweepGroups).catch(() => undefined);
        sync();
      }),
      vscode.window.onDidOpenBrowserTab((tab) => followFromFloat(tab)),
      vscode.window.onDidChangeBrowserTabState((tab) => {
        if (ours?.tab === tab) noteTitle(tab);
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
