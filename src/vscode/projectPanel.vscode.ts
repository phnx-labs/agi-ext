import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { runAgentsArgs, runCliArgs } from '../core/agentsBin';
import { AvatarCache, gravatarUrl } from '../core/avatarCache';
import { issuesMenu, nextMilestone, openMilestones, parseGoals, type Goals } from '../core/goals';
import { resolveLaunchTarget, type LaunchTarget } from '../core/launchTarget';
import { HIDDEN_FOR_KEY, hideCommand, isPanelBar, showCommands, overviewContainer } from '../core/pageFocus';
import { mergeNow } from './prMerge.vscode';
import { sessionPresentationStore } from '../core/sessionPresentationStore';
import { coalesceTrailing, createTrailingCoalesce } from '../core/cachedInFlight';
import { madeShelf, requestImageThumbs, sessionCardFields } from '../core/sessionCardFields';
import { frontTerminal, onDidChangeFrontTab, terminalTabNumbers } from './frontTab.vscode';
import { cardPageOwner, onDidChangePagePanel, pageBeside, setMadeOf, type MadeEntry, type PageOwner } from './pagePanel.vscode';
import { normalizeHost } from '../shared/project';
import type { RemoteSession } from '../core/remoteSessions';
import { sessionStreamDemand } from '../monitor/sessionDemand';
import {
  preferLive,
  parsePrs,
  parseProjectDetection,
  parseTickets,
  projectSessions,
  heldHere,
  projectFallback,
  parseLinearProjects,
  projectMenu,
  displayHome,
  renderPrs,
  prFixPrompt,
  renderPrsProgress,
  paletteMatch,
  paletteWords,
  moveFavorite,
  PALETTE_FUZZY,
  saidSnippet,
  renderPalette,
  renderOverview,
  renderSessions,
  renderCardPreview,
  nextThatNeedsYou,
  renderTickets, type TicketRowExtras,
  moveSection,
  readSessionPrefs,
  readReviewPrefs,
  onTicket,
  sessionTitle,
  applyReviewPref,
  sessionCount,
  sessionMade,
  answerArgv,
  answerFailure,
  type LinearProject,
  type ProjectMenuRow,
  type ProjectRef,
  type PrsModel,
  type SessionHere,
  type SessionLike,
  type SessionListPrefs,
  type SessionListOptions,
  type Ticket,
  type TicketGroup,
  tabHead,
  prFacts,
  TAB_ACTS,
} from '../core/projectPanel';
import type { PrFact } from '../core/madeRow';
import { SESSION_STATE_WORD, agoWords, relTime, sessionStateOf } from '../shared/sessionState';
import { readRegistry, registrySnapshot } from './projectRegistry.vscode';
import { currentSubject, followFrontTerminal, setSubjectFromProject } from './sessionSubject.vscode';
import { deliverReply, renameSession } from './sessionReply';
import { dictation, dictationMessage } from './dictation.vscode';
import { LOCAL_LABEL, LOCAL_MACHINE_ID, remoteDeviceArg } from './remoteSessions.vscode';
import * as terminals from './terminals.vscode';
import { openListedArtifact } from './sessionCardActions';
import { openLink, openWebviewUrl } from './webviewSecurity';
import { frontOpenPage, HomePages, onOpenBrowserPagesChange, openBrowserPages } from './pages.vscode';
import { MADE_CSS, MADE_SCRIPT, PATCH_SCRIPT, RUSH_THEME_CSS, SERVICE_SPRITE, THUMB_SCRIPT, escapeHtml } from '../shared/sessionCards';
import { REPLY_BOX_CSS, REPLY_SCRIPT } from '../shared/replyBox';
import { LEAD_TAB_CSS, OwnerAskNotices, autoLeft, leadMove, leadSeenLeft, leadSeenSince, ownerAskText, ownerAsks, renderLeadTab, type LeadSessionFacts } from '../core/leadView';
import { claimOnce, leadRan } from '../core/lead';
import { leadPanel } from './lead.vscode';
import { getNonce } from './htmlReader';
import { parseTicketView, renderTicketPeek, ticketPrompt } from '../core/ticketPeek';
import { applyPanelSetting, deviceSettingArgv, PAGE_PLACES, parseSettingsDevices, PICKABLE_AGENTS, renderPanelSettings, type DevicesState } from '../core/panelSettings';
import type { LinkTabs } from '../core/webviewSecurity';
import { cardSettings, PANEL_HEADER, panelHeader, validMergeMethod } from '../core/settings';
import { FrontHistory } from '../core/frontNav';
import { getSettings, maybeUpdateTerminalTitles, saveSettings } from './agentSettings.vscode';
import { harnessLogoCss } from './theme.vscode';
import { rememberTicket, rememberTicketGroups, ticketFace } from '../core/ticketFaces';
import { PanelDock, tabHost, type PanelHost } from './panelDock.vscode';
import { madeGroups, madeItems } from '../core/madeRow';


// The Project sidebar panel (PHNX-4289): one view with tabs (Sessions, Issues,
// Review, and a Settings gear) for one project, while the other sidebar keeps the
// focused session. Only the active tab loads. Issues and Review each read their
// one CLI verb when shown (at most once per
// FRESH_MS) or on Refresh; a ticket row opens its Linear page as a tab and peeks at the
// description that read carried. Sessions draws the stream rows already in the presentation
// store and demands the stream only while it is the visible tab. Settings reads
// agentSettings and nothing else. Above the tabs, the company goal and today's
// goal are one `linear goals` read when the panel shows (at most once per
// FRESH_MS) or on Refresh. No timer anywhere.

const PICKED_PROJECT_KEY = 'agents.projectPanel.project';
const TAB_KEY = 'agents.projectPanel.tab';
/** When the owner last left each project's Lead tab (`LeadSeen`): Moved without you lists what changed after it. */
const LEAD_SEEN_KEY = 'agents.lead.seenAt';
/** After a project read fails, the owner-ask notifier looks again this soon. */
const NOTICE_RETRY_MS = 30_000;
const MILESTONE_KEY = 'agents.projectPanel.milestone';
const SESSION_PREFS_KEY = 'agents.projectPanel.sessionPrefs';
const REVIEW_PREFS_KEY = 'agents.projectPanel.reviewPrefs';
/** Starred session ids: a per-user preference, kept across windows and reloads. */
const FAVORITES_KEY = 'agents.projectPanel.favorites';
/** Session ids this window sent to the background, newest last: their tab is gone, so this is how the window knows they were its own. */
const SENT_HERE_KEY = 'agents.projectPanel.sentHere';
/** When the viewer opened each PR and page from a Made row, and since when that is kept (C5). */
const MADE_OPENED_KEY = 'agents.made.opened';
const MADE_SINCE_KEY = 'agents.made.since';
const MADE_OPENED_MAX = 3000;
const BOARD_VIEW = 'agents.sessions';
const FRESH_MS = 60_000;

type TabId = 'sessions' | 'tickets' | 'prs' | 'lead' | 'settings';
const TABS: readonly TabId[] = ['sessions', 'tickets', 'prs', 'lead', 'settings'];
const DEFAULT_AGENT_KEY = 'agents.defaultAgentTitle';
const SECONDARY_AGENT_KEY = 'agents.secondaryAgentTitle';
const VIEW_ID = 'agentsProject.panel';
const OVERVIEW_VIEW_ID = 'agentsPanel.terminal';
/** Where pasted images live on this machine: the only files the panel shows or opens. */
const IMAGE_DIRS = () => [path.join(os.homedir(), '.agents', '.history', 'attachments'), path.join(os.homedir(), '.agents', '.cache', 'attachments')];

interface SessionTarget { sessionId: string; host: string }
interface PanelMessage {
  type?: string; tab?: unknown; url?: unknown; sessionId?: unknown; host?: unknown; path?: unknown;
  targets?: SessionTarget[]; tokens?: unknown; ref?: unknown; key?: unknown; value?: unknown; group?: unknown; id?: unknown; text?: unknown; repo?: unknown; number?: unknown; name?: unknown; agent?: unknown; where?: unknown; focus?: unknown; here?: unknown; answer?: unknown; sha?: unknown; choice?: unknown; field?: unknown; external?: unknown; dir?: unknown; shown?: unknown; topic?: unknown; from?: unknown; title?: unknown; target?: unknown; after?: unknown; act?: unknown; skip?: unknown;
}

interface TabState {
  html: string | undefined;
  loadedFor: string | undefined;
  loadedAt: number;
  generation: number;
}

/** The tab buttons in VS Code's row, each with the variants package.json draws by context key. */
const HEADER_TAB_COMMANDS: [string, TabId][] = (['lead', 'sessions', 'prs', 'tickets'] as const).flatMap((tab) =>
  (tab === 'sessions' ? ['', '.on', '.asks', '.on.asks'] : ['', '.on']).map((v): [string, TabId] => [`agents.project.tab.${tab}${v}`, tab]));

class ProjectView implements vscode.WebviewViewProvider {
  view: PanelHost | undefined;
  readonly dock: PanelDock;
  private active: TabId;
  private paletteOpen = false;
  private leadProject: string | undefined;
  private leadRef: ProjectRef | undefined;
  /** The last visit's end while the Lead tab shows; undefined while it does not. */
  private leadSince: number | undefined;
  private leadSub: vscode.Disposable | undefined;
  private readonly tabs = new Map<TabId, TabState>(TABS.map((t) => [t, { html: undefined, loadedFor: undefined, loadedAt: 0, generation: 0 }]));

  /** `panel`: the AGI sidebar with its tabs. `board`: the Sessions editor tab (⌘⇧K), which draws
   *  only Sessions, as a grid. `overview`: the right sidebar, the front tab's card alone. */
  constructor(private readonly controller: ProjectPanelController, private readonly context: vscode.ExtensionContext, readonly kind: 'panel' | 'board' | 'overview' = 'panel') {
    this.dock = kind === 'overview'
      ? new PanelDock({ viewType: 'agents.activeSession', command: 'agents.activeSession.popOut', title: 'Overview', attach: (host) => this.attach(host) })
      : new PanelDock({ viewType: 'agents.project', command: 'agents.project.popOut', title: 'AGI', attach: (host) => this.attach(host) });
    const saved = kind !== 'panel' ? 'sessions' : context.workspaceState.get<string>(TAB_KEY);
    const header = panelHeader(getSettings(context).header);
    const hidden = (saved === 'prs' && !header.prs) || (saved === 'tickets' && !header.tickets) || (saved === 'lead' && !header.lead);
    this.active = (TABS as readonly string[]).includes(saved ?? '') && !hidden ? saved as TabId : 'sessions';
    this.syncTabContext();
  }

  private get board(): boolean { return this.kind === 'board'; }
  private get side(): boolean { return this.kind === 'panel'; }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.dock.resolveSidebar(view);
  }

  /** Draws the panel into the sidebar view or the tab it popped out into. */
  attach(view: PanelHost): vscode.Disposable {
    this.view = view;
    // The editor's app icons ship in assets/; artifact images the agent made live
    // under home, as in the session sidebar.
    view.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'assets'), vscode.Uri.file(os.homedir()), ...IMAGE_DIRS().map((d) => vscode.Uri.file(d))] };
    view.webview.html = shell(view.webview.cspSource, harnessLogoCss(view.webview, this.context.extensionUri), this.kind);
    // A click that opens something says "Opening …" in the page until the host has acted.
    const opened = (p: unknown) => { void Promise.resolve(p).finally(() => view.webview.postMessage({ type: 'opened' })); };
    const onMessage = view.webview.onDidReceiveMessage((msg: PanelMessage) => {
      const host = typeof msg.host === 'string' ? msg.host : undefined;
      const targets = Array.isArray(msg.targets) ? msg.targets.filter((x): x is SessionTarget => !!x && typeof x.sessionId === 'string' && typeof x.host === 'string') : [];
      if (msg.type === 'ready') this.onReady();
      else if (msg.type === 'refresh') this.controller.refresh();
      else if (msg.type === 'tab' && typeof msg.tab === 'string' && (TABS as readonly string[]).includes(msg.tab)) void this.show(msg.tab as TabId);
      // The Sessions tab: the card under the pointer is the panel's pinned card until the pointer leaves.
      else if (msg.type === 'peek') this.controller.peek(typeof msg.sessionId === 'string' && host ? { sessionId: msg.sessionId, host } : undefined, this.kind);
      // A link on any card (pinned, listed, ⌘K, Home) is its session's: it opens in the page panel.
      else if (msg.type === 'open') opened(openWebviewUrl(msg.url, msg.external === true, cardPageOwner(msg.sessionId)));
      // The Sessions tab's rail: an open page comes forward in the built-in browser.
      else if (msg.type === 'page' && typeof msg.url === 'string') opened(frontOpenPage(msg.url));
      // Home's pinned and recent pages open in the built-in browser; ☆ pins one, ✕ unpins it.
      else if (msg.type === 'openPage' && typeof msg.url === 'string') opened(this.controller.pages.open(msg.url, msg.external === true));
      else if (msg.type === 'pinPage' && typeof msg.url === 'string') void this.controller.pages.pin(msg.url, typeof msg.title === 'string' ? msg.title : '');
      else if (msg.type === 'unpinPage' && typeof msg.url === 'string') void this.controller.pages.unpin(msg.url);
      // Home's Review and Issues All: the panel's own tab.
      else if (msg.type === 'panelTab' && (msg.tab === 'prs' || msg.tab === 'tickets')) void this.controller.showPanelTab(msg.tab);
      // The Lead tab: each gesture is one bridge call, which is one `agents lead …` verb.
      else if (msg.type === 'leadAsk' && typeof msg.text === 'string' && msg.text.trim()) void leadPanel()?.ask(msg.text.trim());
      else if (msg.type === 'leadTalk') void leadPanel()?.talk();
      else if (msg.type === 'leadConfirm' && typeof msg.key === 'string') void leadPanel()?.confirm(msg.key, { ...(typeof msg.text === 'string' ? { text: msg.text } : {}), ...(msg.skip === true ? { skip: true } : {}) });
      else if (msg.type === 'leadConfirmAll' && typeof msg.tokens === 'string') void leadPanel()?.confirmAll(msg.tokens.split(' ').filter(Boolean));
      else if (msg.type === 'leadRef') void leadPanel()?.openRef(msg.ref, msg.external === true);
      else if (msg.type === 'leadMode' && (msg.value === 'ask' || msg.value === 'auto')) void this.leadAct(leadPanel()?.setMode(msg.value));
      else if (msg.type === 'leadUndo' && typeof msg.key === 'string') void this.leadAct(leadPanel()?.undo(msg.key));
      else if (msg.type === 'leadReview' && typeof msg.key === 'string') void this.leadReview(msg.key);
      else if (msg.type === 'pick') void vscode.commands.executeCommand('agents.project.pick');
      // The Overview's Next and ‹, and a sideways swipe over its card: forward is Next Agent That Needs You, back the tab in front before.
      else if (msg.type === 'swipe' && (msg.dir === 1 || msg.dir === -1)) void (msg.dir === 1 ? this.controller.nextNeedsYou() : this.controller.previousFront());
      else if (msg.type === 'ticketTab' && typeof msg.id === 'string') opened(this.openTicketTab(msg.id));
      else if (msg.type === 'image' && typeof msg.path === 'string') opened(this.controller.openImage(msg.path));
      else if (msg.type === 'select' && typeof msg.sessionId === 'string') opened(this.controller.select(msg.sessionId, host, msg.focus === true ? (msg.answer === true ? 'always' : 'card') : 'no'));
      else if (msg.type === 'favorite' && typeof msg.sessionId === 'string' && typeof msg.value === 'boolean') void this.controller.setFavorite(msg.sessionId, msg.value);
      else if (msg.type === 'moveFavorite' && typeof msg.sessionId === 'string' && typeof msg.target === 'string') void this.controller.moveFavorite(msg.sessionId, msg.target, msg.after === true);
      else if (msg.type === 'rename' && typeof msg.sessionId === 'string' && typeof msg.name === 'string') this.controller.rename(msg.sessionId, msg.name);
      else if (msg.type === 'setTopic' && typeof msg.sessionId === 'string' && typeof msg.topic === 'string') {
        const from = typeof msg.from === 'string' ? msg.from : '';
        void this.controller.setTopic(msg.sessionId, msg.topic).then((r) => view.webview.postMessage({ type: 'topicSet', sessionId: msg.sessionId, topic: msg.topic, from, ...r }));
      }
      else if (msg.type === 'openSession' && typeof msg.sessionId === 'string') void this.controller.goToSession(msg.sessionId, host);
      else if (msg.type === 'search') void this.openPalette();
      else if (msg.type === 'paletteClosed') this.paletteOpen = false;
      // The window's own focus change reaches the host just after the page's blur.
      else if (msg.type === 'paletteBlur') setTimeout(() => { if (this.view === view && vscode.window.state.focused) void view.webview.postMessage({ type: 'paletteClose' }); }, 150);
      else if (msg.type === 'paletteGo' && typeof msg.sessionId === 'string') opened(this.controller.paletteGo(msg.sessionId, host, msg.here === true));
      else if (msg.type === 'copy' && typeof msg.text === 'string') void vscode.env.clipboard.writeText(msg.text);
      else if ((msg.type === 'focus' || msg.type === 'resume') && typeof msg.sessionId === 'string') opened(this.controller.goToSession(msg.sessionId, host));
      else if (msg.type === 'artifact' && typeof msg.sessionId === 'string' && typeof msg.path === 'string') opened(this.controller.openArtifact(msg.sessionId, host, msg.path));
      // A PR or page opened from a Made row: it is no longer new to you (C5).
      else if (msg.type === 'seen' && typeof msg.key === 'string') void this.controller.markOpened(msg.key);
      else if (msg.type === 'tabAct' && typeof msg.sessionId === 'string' && typeof msg.act === 'string') void this.controller.tabAct(msg.sessionId, msg.act);
      else if (msg.type === 'close') void this.controller.closeSessions(targets);
      else if (msg.type === 'reopen') void this.controller.reopen(targets);
      else if (msg.type === 'hide') void this.controller.hide(targets, true);
      else if (msg.type === 'unhide') void this.controller.hide(targets, false);
      else if (msg.type === 'keys' && typeof msg.id === 'string') void vscode.commands.executeCommand('workbench.action.openGlobalKeybindings', `@command:${msg.id}`);
      else if (msg.type === 'closeAll') void this.controller.closeLeftoverTabs();
      else if (msg.type === 'prefs' && typeof msg.key === 'string') void this.controller.setPref(msg.key, msg.value);
      else if (msg.type === 'reviewPrefs' && typeof msg.key === 'string' && typeof msg.value === 'string') void this.controller.setReviewPref(msg.key, msg.value).then((html) => { if (html) this.post('prs', html); });
      else if (msg.type === 'fold' && typeof msg.group === 'string') void this.controller.toggleFold(msg.group);
      else if (msg.type === 'moveSection' && typeof msg.group === 'string' && (msg.dir === 'up' || msg.dir === 'down') && Array.isArray(msg.shown)) void this.controller.moveSection(msg.group, msg.dir, msg.shown.filter((k: unknown): k is string => typeof k === 'string'));
      else if (msg.type === 'startTicket' && typeof msg.id === 'string') void this.controller.startOnTicket(msg.id, typeof msg.agent === 'string' ? msg.agent : undefined, typeof msg.where === 'string' ? resolveLaunchTarget(msg.where) : undefined);
      else if (msg.type === 'milestone' && typeof msg.name === 'string') void this.pickMilestone(msg.name);
      else if (msg.type === 'fixPr' && typeof msg.repo === 'string' && typeof msg.number === 'number') void this.controller.fixPr(msg.repo, msg.number);
      // The front card's reply box: its words go into that session's tab here, through
      // the one reply rail; the mic is the one recorder (dictation.vscode.ts).
      else if (msg.type === 'reply' && typeof msg.sessionId === 'string' && typeof msg.text === 'string') {
        const error = deliverReply(terminals.getBySessionId(msg.sessionId), msg.text);
        void view.webview.postMessage({ type: 'replyResult', sessionId: msg.sessionId, ok: !error, ...(error ? { error } : {}) });
      }
      else if (msg.type === 'dictate' || msg.type === 'dictationState') dictationMessage(msg, view.webview);
      else if (msg.type === 'answer' && typeof msg.key === 'string' && (typeof msg.choice === 'string' || typeof msg.text === 'string')) void this.answer(msg.key, typeof msg.choice === 'string' ? { choice: msg.choice } : { text: msg.text as string });
      else if (msg.type === 'merge' && typeof msg.repo === 'string' && typeof msg.number === 'number') void this.mergeRow(msg.repo, msg.number, typeof msg.sha === 'string' ? msg.sha : undefined);
      else if (msg.type === 'setting' && typeof msg.key === 'string') {
        // Redraw either way, so a write that failed shows the stored value again.
        void this.controller.setSetting(msg.key, msg.value)
          .catch((e) => { void vscode.window.showErrorMessage(`Could not save the setting: ${errorText(e)}`); })
          .finally(() => { this.post('settings', this.settingsHtml()); this.postTabs(); });
      }
      else if (msg.type === 'device' && typeof msg.name === 'string' && (msg.field === 'enabled' || msg.field === 'preferred') && typeof msg.value === 'boolean') {
        const name = msg.name;
        // Only a device the CLI listed, so no page text can become a flag.
        if (this.devices && 'rows' in this.devices && this.devices.rows.some((d) => d.name === name) && !name.startsWith('-')) void this.setDevice(name, msg.field, msg.value);
      }
    });
    const onVisible = view.onDidChangeVisibility(() => {
      this.syncDemand();
      if (this.kind === 'overview') this.controller.view.overviewShown();
      if (view.visible) {
        // Shown any other way than ⌘S: ⌘S hides it again rather than restoring a stale bar.
        if (this.side) void vscode.commands.executeCommand('setContext', HIDDEN_FOR_KEY, undefined);
        void this.load(this.active, false); void this.loadGoals(false);
      }
      // A Lead answer still waiting out its Undo is cancelled: its Undo is off screen (the page keeps running hidden).
      else { this.controller.unpeek(this.kind); this.leaveLead(); void view.webview.postMessage({ type: 'hidden' }); }
    });
    this.syncDemand();
    void this.load(this.active, false);
    if (this.kind === 'overview') this.controller.view.overviewShown();
    return {
      dispose: () => {
        onMessage.dispose();
        onVisible.dispose();
        this.leadSub?.dispose();
        this.leadSub = undefined;
        this.leaveLead();
        this.view = undefined;
        if (this.kind === 'overview') this.controller.view.overviewShown();
        this.controller.unpeek(this.kind);
        this.paletteOpen = false;
        for (const t of this.tabs.values()) { t.loadedFor = undefined; t.generation++; }
        sessionStreamDemand.setProjectSessionsVisible(false, this.kind);
      },
    };
  }

  /** The Lead tab, drawn again from the bridge whenever the Lead or its mic changes. */
  private drawLead(): void {
    const lead = leadPanel();
    if (!lead || this.active !== 'lead' || !this.view?.visible) return;
    const now = Date.now();
    const model = lead.model(this.leadProject);
    const move = this.leadRef ? leadMove(this.controller.projectRows(this.leadRef), {
      now, since: this.leadSince ?? now, priorityOf: (id) => ticketFace(id).priority,
      undo: cardSettings(getSettings(this.context).cards).answerUndo === 'five', ...(model.auto ? { auto: model.auto } : {}),
    }) : undefined;
    this.post('lead', renderLeadTab({ ...model, sessions: this.leadSessionFacts(), ...(move ? { move } : {}) }));
  }

  /** Leaving the Lead tab (another tab, the panel hidden or closed) is the owner's last look. */
  private leaveLead(): void {
    if (this.leadSince === undefined || !this.leadProject) return;
    this.leadSince = undefined;
    void this.context.globalState.update(LEAD_SEEN_KEY, leadSeenLeft(this.context.globalState.get(LEAD_SEEN_KEY), this.leadProject, Date.now()));
  }

  /** Each live session's state, last move and open question, for the Lead tab's rows and reply cards. */
  private leadSessionFacts(): Record<string, LeadSessionFacts> {
    const out: Record<string, LeadSessionFacts> = {};
    for (const r of preferLive(sessionPresentationStore.presentedSessions(LOCAL_MACHINE_ID, LOCAL_LABEL)) as unknown as SessionLike[]) {
      const q = (r.attention?.state === 'open' ? r.attention.question?.text : undefined) ?? r.question?.text;
      out[r.sessionId] = { state: sessionStateOf(r), ...(r.lastActivityMs ? { lastActivityMs: r.lastActivityMs } : {}), ...(q ? { question: q } : {}) };
    }
    return out;
  }

  private syncDemand(): void {
    sessionStreamDemand.setProjectSessionsVisible(!!this.view?.visible && (this.active === 'sessions' || this.active === 'lead'), this.kind);
  }

  /** A message posted before the webview's script listens is dropped, so the first
   *  draw can be lost; the script says when it is ready and gets the tab again. */
  private onReady(): void {
    void this.view?.webview.postMessage({ type: 'tab', tab: this.active });
    if (this.side) this.overviewShown();
    this.beside(pageBeside());
    this.syncTabContext();
    this.postTabs();
    void this.loadGoals(false);
    const cached = this.tabs.get(this.active)!.html;
    if (cached) this.post(this.active, cached);
    else void this.load(this.active, false);
    this.postPalette();
  }

  /** Settings > In the header: which icons VS Code's row shows (its menus read these keys). */
  private postTabs(): void {
    if (!this.side) return;
    const header = panelHeader(getSettings(this.context).header);
    for (const k of PANEL_HEADER) void vscode.commands.executeCommand('setContext', `agents.project.show.${k}`, header[k]);
  }

  /** The tab buttons in VS Code's row: the one shown is drawn pressed. */
  private syncTabContext(): void {
    if (!this.side) return;
    void vscode.commands.executeCommand('setContext', 'agents.project.tab', this.active);
  }

  /** Home's Review or Issues All. */
  showTab(tab: 'prs' | 'tickets'): Promise<void> {
    return this.show(tab);
  }

  private async show(tab: TabId): Promise<void> {
    if (tab === this.active || !this.side) return;
    if (this.active === 'lead') this.leaveLead();
    this.active = tab;
    void this.context.workspaceState.update(TAB_KEY, tab);
    this.syncTabContext();
    this.syncDemand();
    const cached = this.tabs.get(tab)!.html;
    if (cached) this.post(tab, cached);
    await this.load(tab, false);
  }

  async load(tab: TabId, force: boolean): Promise<void> {
    const state = this.tabs.get(tab)!;
    // A forced refresh on a hidden tab still has to reread when it is shown.
    if (force) { state.loadedAt = 0; state.generation++; }
    const view = this.view;
    if (!view || !view.visible || tab !== this.active) return;
    if (tab === 'settings') {
      this.post(tab, this.settingsHtml());
      // The card preview draws this project's sessions; it joins the page once the project is known.
      void this.controller.project().then((p) => { this.settingsProject = p; if (this.active === 'settings') this.post('settings', this.settingsHtml()); }, () => undefined);
      void this.loadDevices(force);
      // The view's title names the project on every tab, Settings included.
      this.setTitle();
      return;
    }
    const gen = ++state.generation;
    let project: ProjectRef | null;
    try {
      project = await this.controller.project();
    } catch (e) {
      if (this.kind === 'overview') project = null;
      else {
        if (gen === state.generation) this.post(tab, `<div class="err">${escapeHtml(errorText(e))}</div>`);
        return;
      }
    }
    if (gen !== state.generation) return;
    // "AGI: RUSH": VS Code's top row names the project; the Sessions tab is "Sessions".
    this.projectName = this.side ? project?.name ?? '' : '';
    this.setTitle();
    void view.webview.postMessage({ type: 'project', name: project?.name ?? '', picked: this.controller.picked() });
    // The overview needs no project: in a folder no project maps to, it is the front tab's card all the same.
    if (this.kind === 'overview') {
      const own = project && !this.controller.ticketsOnly(project) ? project : null;
      if (own) { this.controller.warmTicketFaces(own); this.controller.warmPrs(own); }
      const html = this.controller.overviewHtml(own, view.webview);
      if (html !== state.html) this.post(tab, html);
      return;
    }
    if (!project) {
      this.post(tab, '<div class="empty">No project found for this folder. <a href="#" data-pick>Pick a project</a></div>');
      return;
    }
    if (tab === 'lead') {
      const lead = leadPanel();
      if (!lead) { this.post(tab, '<div class="err">The Lead is not loaded in this window.</div>'); return; }
      // Another project's tab is a visit of its own.
      if (this.leadProject !== project.name) this.leaveLead();
      this.leadProject = project.name;
      this.leadRef = project;
      this.leadSince ??= leadSeenSince(this.context.globalState.get(LEAD_SEEN_KEY), project.name, Date.now());
      // Your move ranks by each ticket's Linear priority: the Issues read Sessions shares, once per FRESH_MS.
      if (!this.controller.ticketsOnly(project)) this.controller.warmTicketFaces(project);
      if (!this.leadSub) this.leadSub = lead.onChange(() => this.drawLead());
      this.drawLead();
      void lead.load(project.name, force);
      return;
    }
    if (tab !== 'tickets' && this.controller.ticketsOnly(project)) {
      this.post(tab, `<div class="empty">${escapeHtml(project.name)} is a Linear project no agents project links, so it has tickets but no sessions or pull requests here.</div>`);
      return;
    }
    if (tab === 'sessions') {
      // Ticket tiles show titles from the Issues read; Sessions shares it, once per FRESH_MS.
      this.controller.warmTicketFaces(project);
      // A card's PR words and merge rings come from Review's read, shared the same way (C6–C8).
      this.controller.warmPrs(project);
      const { html, count } = this.controller.sessions(project, view.webview, this.board ? { board: true } : {});
      // VS Code's row has no room for a number: Sessions' icon takes an amber dot, and the
      // count goes on the bar's own icon.
      if (this.side) {
        void vscode.commands.executeCommand('setContext', 'agents.project.asks', count.asks > 0);
        view.badge = count.asks ? { value: count.asks, tooltip: `${count.asks} ${count.asks === 1 ? 'session asks' : 'sessions ask'} for you` } : undefined;
      }
      // Most stream facts are another project's: the page already shows this list, so a
      // copy of it (hundreds of KB for hundreds of sessions) is neither sent nor parsed.
      if (html !== state.html) this.post(tab, html);
      this.postPalette();
      return;
    }
    const fresh = state.loadedFor === project.name && Date.now() - state.loadedAt < FRESH_MS;
    if (fresh && !force) return;
    if (state.loadedFor !== project.name) this.post(tab, '<div class="empty">Loading…</div>');
    else void view.webview.postMessage({ type: 'loading' });
    let html: string;
    let ok = true;
    try {
      html = tab === 'prs' ? await this.controller.reviewByRepo(project, force, (partial) => { if (gen === state.generation) this.post(tab, partial); })
          : await this.controller.render(tab, project, force);
    } catch (e) {
      ok = false;
      html = `<div class="err">${escapeHtml(errorText(e))}</div>`;
    }
    if (gen !== state.generation) return; // a newer load (refresh / project switch) owns the tab
    state.loadedFor = project.name;
    // An error is not a fresh result: the next show reads again.
    state.loadedAt = ok ? Date.now() : 0;
    this.post(tab, html);
  }

  private readonly redraws = createTrailingCoalesce();

  /** A burst of redraws (stream facts, a click, the tab it fronts) is one draw plus one catch-up. */
  redrawSessions(): Promise<void> {
    return coalesceTrailing(this.redraws, 'sessions', () => {
      // The Lead tab's rows and reply cards read each session's state and age.
      this.drawLead();
      return this.load('sessions', false);
    });
  }

  /** Settings draws the list prefs too (Ended, Section order), so a change redraws it while shown. */
  redrawSettings(): void {
    if (this.active === 'settings') this.post('settings', this.settingsHtml());
  }

  /** The title bar's gear and ⌃1–⌃4: the panel comes up on that tab, through the page's own switch. */
  async open(tab: TabId): Promise<void> {
    // Not drawn yet: its ready message asks for the tab, so that is the one it shows.
    if (!this.view) { this.active = tab; void this.context.workspaceState.update(TAB_KEY, tab); this.syncTabContext(); }
    await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    void this.view?.webview.postMessage({ type: 'choose', tab });
  }

  /** Marks the page the panel shows beside the front agent on its pinned card. */
  beside(url: string | undefined): void {
    void this.view?.webview.postMessage({ type: 'beside', url: url ?? '' });
  }

  /** 🔍 and ⇅ in VS Code's row act in the page: ⌘K or the list's filter, and the ⇅ menu. */
  async page(type: 'find' | 'menu'): Promise<void> {
    if (this.view) this.view.show(false);
    else await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    void this.view?.webview.postMessage({ type });
  }

  /** ⌘K: the panel comes up on Sessions (its own view or the window it popped out into)
   *  and its page draws the session palette over the list; nothing else is opened. */
  async openPalette(): Promise<void> {
    this.paletteOpen = true;
    if (this.view) this.view.show(false);
    else await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    void this.view?.webview.postMessage({ type: 'choose', tab: 'sessions' });
    this.postPalette();
  }

  /** While ⌘K is open its rows follow the stream, as the list does. */
  private postPalette(): void {
    const view = this.view;
    if (!this.paletteOpen || !view) return;
    const waiting = !sessionPresentationStore.hasSeenReset();
    void view.webview.postMessage({ type: 'palette', html: waiting ? '' : this.controller.palette(view.webview), waiting });
  }

  /** Scroll the card for this session into view, once the list has it. */
  reveal(sessionId: string, flash = true): void {
    if (this.active === 'sessions') void this.view?.webview.postMessage({ type: 'reveal', sessionId, flash });
  }


  /** The host ended this page's card peek: the card under the pointer may peek again. */
  unpeeked(): void { void this.view?.webview.postMessage({ type: 'unpeeked' }); }

  /** Settings › Hover a card › Auto previews in the Overview while the right sidebar shows it, else grows the card. */
  overviewShown(): void { void this.view?.webview.postMessage({ type: 'overviewShown', on: !!this.controller.overview.view?.visible }); }

  /** A ticket tile, here or in the session panel: its row peeks in Issues and its Linear
   *  page opens as a tab. */
  async openTicketTab(id: string): Promise<void> {
    // The Sessions tab has no Issues: the panel peeks at the ticket.
    if (!this.side) return this.controller.view.openTicketTab(id);
    if (this.view) this.view.show(true);
    else await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    if (this.active !== 'tickets') {
      this.active = 'tickets';
      void this.context.workspaceState.update(TAB_KEY, 'tickets');
      this.syncTabContext();
      this.syncDemand();
    }
    void this.view?.webview.postMessage({ type: 'tab', tab: 'tickets' });
    void this.view?.webview.postMessage({ type: 'peek', id });
    const cached = this.tabs.get('tickets')!.html;
    if (cached) this.post('tickets', cached);
    await Promise.all([this.load('tickets', false), this.controller.openTicketPage(id)]);
  }

  notice(text: string): Thenable<boolean> | undefined {
    return this.view?.webview.postMessage({ type: 'notice', text });
  }

  /** Refresh rereads what is shown. */
  refresh(): void {
    for (const t of TABS) { this.tabs.get(t)!.html = undefined; void this.load(t, true); }
    void this.loadGoals(true);
  }

  private merging: Promise<void> = Promise.resolve();

  /** Merge from a PR row: one read of that PR (the list has no head commit), a
   *  method or admin merge from the menu, a dialog, then one pinned merge. */
  private async mergeRow(repo: string, number: number, sha: string | undefined): Promise<void> {
    // Merges run one after another, never dropped; Review is reread after each merge,
    // and a refused one keeps its reason on the row until the next read.
    this.merging = this.merging.then(async () => {
      // The row's ring says how it went: violet and Merged, or red with GitHub's reason on its meta line.
      let merged = false;
      let error = '';
      try {
        merged = await this.controller.mergeFromRow(repo, number, sha);
      } catch (e) {
        error = errorText(e).split('\n')[0] ?? 'merge failed';
      }
      // Merged: violet, then Review rereads. Refused by GitHub: red with its reason, and a
      // click tries again. Turned down here (a closed dialog, a new commit; its warning
      // says why): Review rereads, so the row shows what is true now.
      void this.view?.webview.postMessage({ type: 'merged', repo, number, error, merged });
      // Review and every card's chips read the PR lists again, so Merged shows where it was Ready.
      if (!error) await Promise.all([this.load('prs', true), this.controller.prsChanged()]);
    });
    await this.merging;
  }

  /** A Lead verb from the tab; what it refused is said at the panel's foot. */
  private async leadAct(done: Promise<string | undefined> | undefined): Promise<void> {
    const error = await done;
    if (error) void this.view?.webview.postMessage({ type: 'notice', text: error });
    void this.view?.webview.postMessage({ type: 'leadActed' });
  }

  /** Start reviewer on a Your move row: only a review ask the stream shows open in this project. */
  private async leadReview(key: string): Promise<void> {
    const lead = leadPanel();
    const open = !!this.leadRef && this.controller.projectRows(this.leadRef).some((r) => r.attention?.state === 'open' && r.attention.kind === 'review' && r.attention.key === key);
    const r = !lead ? { error: 'The Lead is not loaded in this window.' } : !open ? { error: 'That review ask is no longer open.' } : await lead.review(key);
    void this.view?.webview.postMessage({ type: 'leadReviewed', key, ...r });
  }

  /** An answer from a card (at once, or after the 5 s Undo Settings asks for): one
   *  `agents feed answer`; the card shows what the CLI said when it was not delivered. */
  private async answer(key: string, answer: { choice: string } | { text: string }): Promise<void> {
    const error = await this.controller.answer(key, answer);
    void this.view?.webview.postMessage({ type: 'answered', key, error });
  }

  private goalsAt = 0;
  private goalsGen = 0;
  /** VS Code's row reads "AGI: RUSH": the project's name only, no milestone (owner video,
   *  2026-11-05 12:23 AM, 1:24: "we don't really have to show the full milestone here"). */
  private projectName = '';
  private setTitle(): void {
    if (this.view) this.view.title = this.projectName;
  }

  /** A pick in Issues' ⇅: Issues lists only that milestone's tickets. */
  private async pickMilestone(name: string): Promise<void> {
    if (await this.controller.pickMilestone(name) && this.active === 'tickets') void this.load('tickets', false);
  }

  private async loadGoals(force: boolean): Promise<void> {
    if (!this.view?.visible) return;
    if (!force && Date.now() - this.goalsAt < FRESH_MS) return;
    this.goalsAt = Date.now();
    const gen = ++this.goalsGen;
    const before = this.controller.todayId;
    try {
      await this.controller.goals();
    } catch {
      this.goalsAt = 0;
    }
    // A read overtaken by a newer one (a project switch while it ran) is dropped.
    if (gen !== this.goalsGen) return;
    // Today's ticket marks its sessions with ☀; redraw the list when it changes.
    if (this.controller.todayId !== before && this.active === 'sessions') void this.load('sessions', false);
  }

  private devices: DevicesState = null;
  private devicesAt = 0;
  private devicesGen = 0;

  /** The Devices section's one `agents devices list --json` read: when Settings shows
   *  (at most once a minute), on Refresh, and after a checkbox or star. Never on a timer. */
  private async loadDevices(force: boolean): Promise<void> {
    if (!force && Date.now() - this.devicesAt < FRESH_MS) return;
    this.devicesAt = Date.now();
    const gen = ++this.devicesGen;
    let next: DevicesState;
    try {
      const { stdout } = await runAgentsArgs(['devices', 'list', '--json'], { timeout: 30_000 });
      next = { rows: parseSettingsDevices(stdout) };
    } catch (e) {
      this.devicesAt = 0;
      next = { error: `Devices could not be read: ${errorText(e).split('\n')[0] ?? ''}` };
    }
    if (gen !== this.devicesGen) return;
    this.devices = next;
    if (this.active === 'settings') this.post('settings', this.settingsHtml());
  }

  private async setDevice(name: string, field: 'enabled' | 'preferred', on: boolean): Promise<void> {
    try {
      await runAgentsArgs(deviceSettingArgv(name, field, on), { timeout: 30_000 });
    } catch (e) {
      void vscode.window.showErrorMessage(`Could not change ${name}: ${errorText(e).split('\n')[0] ?? ''}`);
    }
    await this.loadDevices(true);
  }

  private avatarTimer: ReturnType<typeof setTimeout> | undefined;

  /** Pictures that just reached the avatar cache: Issues or Review is drawn again from what it last read. */
  avatarsArrived(): void {
    clearTimeout(this.avatarTimer);
    this.avatarTimer = setTimeout(async () => {
      const tab = this.active;
      if ((tab !== 'tickets' && tab !== 'prs') || !this.view?.visible) return;
      const p = await this.controller.project().catch(() => null);
      const html = p ? await this.controller.redrawn(tab, p).catch(() => undefined) : undefined;
      if (html !== undefined && this.active === tab) this.post(tab, html);
    }, 250);
  }

  private settingsProject: ProjectRef | null = null;
  private settingsHtml(): string {
    return this.controller.settings(this.devices, this.controller.cardPreview(this.settingsProject, this.view?.webview));
  }

  private post(tab: TabId, html: string): void {
    this.tabs.get(tab)!.html = html;
    if (tab === this.active) void this.view?.webview.postMessage({ type: 'html', tab, html });
  }
}

/** One `linear` call in a project's Linear workspace. An unset profile is `default`, so the
 *  extension host's own folder never picks the workspace. */
function runLinear(args: string[], profile: string | null, timeout: number): Promise<{ stdout: string }> {
  return runCliArgs('linear', args, { timeout, maxBuffer: 20 * 1024 * 1024, env: { LINEAR_PROFILE: profile ?? 'default' } });
}

/** What the project menu stores for a window: an agents project, or a Linear project no
 *  agents project links. */
type PickedProject = { name: string; linear?: undefined } | { name?: undefined; linear: LinearProject & { profile: string | null } };

function errorText(e: unknown): string {
  return (e as { stderr?: string }).stderr?.trim() || (e instanceof Error ? e.message : String(e));
}

/** Settings › Overview: "At the top of the AGI panel" hides the right sidebar's Overview view
 *  (package.json, `!agents.overviewTop`) and pins the card above the list instead. Set at
 *  activation and on every change, so the view is hidden before anything draws. */
const overviewOnTop = (context: vscode.ExtensionContext) => cardSettings(getSettings(context).cards).overview === 'top';
function syncOverviewPlace(context: vscode.ExtensionContext): void {
  void vscode.commands.executeCommand('setContext', 'agents.overviewTop', overviewOnTop(context));
}

class ProjectPanelController {
  private detected: Promise<ProjectRef | null> | undefined;
  /** One `linear tasks` read feeds Issues (and a ticket's Start agent and peek). */
  private tickets: { project: string; at: number; groups: Promise<TicketGroup[]> } | undefined;
  /** The last Issues read that answered: Start and a ticket's page find a ticket in it. */
  private ticketsSeen: TicketGroup[] = [];
  /** The project `ticketsSeen` was read for; Home's Issues waits for it. */
  private ticketsRead: string | undefined;
  readonly view: ProjectView;
  /** The Sessions editor tab (⌘⇧K): the same cards for every session in the project, as a grid. */
  readonly board: ProjectView;
  /** The right sidebar: the front tab's card alone, at the sidebar's height. */
  readonly overview: ProjectView;
  readonly pages: HomePages;
  private boardTab: vscode.WebviewPanel | undefined;
  /** The Sessions tab's card under the pointer, which the overview shows in place of the front tab's. */
  peeked: { sessionId: string; host: string } | undefined;
  /** Which page's pointer set `peeked`: Home and the sidebar list each end only their own. */
  private peekedFrom: string | undefined;
  /** Which session tabs this window had in front, and when: Next that needs you reads it. */
  readonly history = new FrontHistory();

  private readonly avatars: AvatarCache;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.view = new ProjectView(this, context);
    this.board = new ProjectView(this, context, 'board');
    this.overview = new ProjectView(this, context, 'overview');
    setMadeOf((sessionId) => this.madeOf(sessionId));
    this.pages = new HomePages(context, () => { void this.board.redrawSessions(); });
    // Before the first run everything counts as seen, so nothing starts out marked new (C5).
    if (!context.globalState.get<number>(MADE_SINCE_KEY)) void context.globalState.update(MADE_SINCE_KEY, Date.now());
    // A picture that arrives redraws Issues or Review, and the Sessions tab, whose steps show yours.
    this.avatars = new AvatarCache(path.join(os.homedir(), '.agents', '.cache', 'avatars'), () => { this.view.avatarsArrived(); void this.board.redrawSessions(); });
    // The Sessions tab's rail lists the browser's open tabs.
    context.subscriptions.push(onOpenBrowserPagesChange(() => { void this.board.redrawSessions(); }));
  }

  /** A person's picture from the avatar cache as the webview loads it; null (initials) until it is there. */
  private avatarUri(url: string, webview = this.view.view?.webview): string | null {
    const file = this.avatars.file(url);
    return file && webview ? webview.asWebviewUri(vscode.Uri.file(file)).toString() : null;
  }

  /** Issues or Review drawn again from the read already made, never a new one. */
  async redrawn(tab: 'tickets' | 'prs', p: ProjectRef): Promise<string | undefined> {
    if (tab === 'tickets') return this.tickets?.project === p.name ? this.drawTickets(p, await this.tickets.groups) : undefined;
    const seen = this.reviewSeen;
    return seen ? renderPrsProgress(seen.slugs, seen.done, Date.now(), this.reviewOptions()) : undefined;
  }

  /** The picked project for this workspace, else the one containing its first folder. */
  project(): Promise<ProjectRef | null> {
    const picked = this.pickedState();
    if (picked?.linear) {
      const l = picked.linear;
      // A project linked to it since the pick takes over, so Sessions and Review follow.
      return readRegistry().then((all) => all.find((p) => p.linearId === l.id)
        ?? { name: l.name, linearName: l.name, linearId: l.id, linearProfile: l.profile, repos: [] });
    }
    if (picked?.name) {
      const name = picked.name;
      return readRegistry().then((all) => {
        const found = all.find((p) => p.name === name);
        if (!found) throw new Error(`The project picked for this window, ${name}, is no longer in agents projects list. Pick another.`);
        return found;
      });
    }
    return this.detectedProject();
  }

  private pickedState(): PickedProject | undefined {
    const v = this.context.workspaceState.get<PickedProject>(PICKED_PROJECT_KEY);
    return v?.name || v?.linear?.id ? v : undefined;
  }

  /** What detection gives this window's folder, asked once until it finds one. */
  private detectedProject(): Promise<ProjectRef | null> {
    if (!this.detected) {
      const detected = this.detect();
      this.detected = detected;
      // Keep only a found project; a failure or "no project" is asked again next time.
      detected.then((p) => { if (!p && this.detected === detected) this.detected = undefined; },
        () => { if (this.detected === detected) this.detected = undefined; });
    }
    return this.detected;
  }

  /** Whether the shown project is one the user picked, rather than found from the folder. */
  picked(): boolean {
    return !!this.pickedState();
  }

  /** A picked Linear project no agents project links: it has tickets, but no sessions or PRs. */
  ticketsOnly(p: ProjectRef): boolean {
    const l = this.pickedState()?.linear;
    return !!l && p.linearId === l.id && p.name === l.name && !p.repos?.length;
  }

  /** The project menu reads the list fresh each time it opens; the read also refreshes the shared registry. */
  private projectList(): Promise<ProjectRef[]> {
    return readRegistry(true);
  }

  /** The Linear projects the menu last read, so a pick stores the one it showed. */
  private linearSeen: { projects: LinearProject[]; profile: string | null } = { projects: [], profile: null };

  /** The project menu: one `agents projects list` and one `linear projects --json` read
   *  when it opens, in the shown project's Linear workspace. */
  async menu(): Promise<{ folder: string; picked: boolean; rows: ProjectMenuRow[]; linearError?: string }> {
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
    const [all, current, found] = await Promise.all([this.projectList(), this.project().catch(() => null), this.detectedProject().catch(() => null)]);
    const profile = current?.linearProfile ?? null;
    let linear: LinearProject[] | null = null;
    let linearError: string | undefined;
    try {
      linear = parseLinearProjects((await runLinear(['projects', '--json'], profile, 30_000)).stdout);
      this.linearSeen = { projects: linear, profile };
    } catch (e) {
      linearError = errorText(e).split('\n')[0] ?? 'failed';
    }
    return { folder: displayHome(folder), picked: this.picked(), rows: projectMenu(all, linear, current, found?.name ?? null), ...(linearError ? { linearError } : {}) };
  }

  /** Show what a menu row names here, remembered for the workspace; '' goes back to detection. */
  async pickByName(pick: string): Promise<void> {
    let next: PickedProject | undefined;
    if (pick.startsWith('linear:')) {
      const l = this.linearSeen.projects.find((x) => `linear:${x.id}` === pick);
      if (!l) throw new Error('That Linear project is not in the list just read. Open the menu again.');
      next = { linear: { ...l, profile: this.linearSeen.profile } };
    } else if (pick) {
      const p = (await this.projectList()).find((x) => x.name === pick);
      if (!p) throw new Error(`No project named ${pick}`);
      next = { name: p.name };
    }
    await this.context.workspaceState.update(PICKED_PROJECT_KEY, next);
    this.refresh(true);
  }

  private facesTriedAt = 0;

  /** Read the Issues list for ticket tiles at most once per FRESH_MS, failed or not; never throws. */
  warmTicketFaces(p: ProjectRef): void {
    if (!p.linearId || Date.now() - this.facesTriedAt < FRESH_MS) return;
    this.facesTriedAt = Date.now();
    this.ticketGroups(p, false).catch(() => undefined);
  }

  /** Open PRs per repository, drawn as each repository answers. */
  async reviewByRepo(p: ProjectRef, force: boolean, partial: (html: string) => void): Promise<string> {
    const epoch = this.prsEpoch;
    // The list as last read: Review's first draw waited on a fresh `agents projects list` before any PR read.
    const repos = (await readRegistry()).find((x) => x.name === p.name)?.repos ?? [];
    if (repos.length < 2) return this.render('prs', p, force);
    const done = new Map<string, PrsModel['repos'][number]>();
    const slugs = repos.map((r) => r.slug);
    if (epoch === this.prsEpoch) this.reviewSeen = { slugs, done };
    const draw = () => renderPrsProgress(slugs, done, Date.now(), this.reviewOptions());
    partial(draw());
    await Promise.all(repos.map(async (r) => {
      let stdout: string;
      try {
        ({ stdout } = await runAgentsArgs(['projects', 'prs', 'list', p.name, '--json', '--repo', r.slug], { timeout: 60_000 }));
      } catch (e) {
        const out = (e as { stdout?: string }).stdout;
        if (!out || !out.trim().startsWith('{')) { done.set(r.slug, { slug: r.slug, error: errorText(e).split('\n')[0] ?? 'failed', branch: null, release: null, open: [], merged: [] }); partial(draw()); return; }
        stdout = out;
      }
      try {
        for (const repo of parsePrs(stdout).repos) done.set(r.slug, repo);
      } catch (e) {
        done.set(r.slug, { slug: r.slug, error: errorText(e), branch: null, release: null, open: [], merged: [] });
      }
      if (!done.has(r.slug)) done.set(r.slug, { slug: r.slug, error: null, branch: null, release: null, open: [], merged: [] });
      partial(draw());
    }));
    if (epoch === this.prsEpoch) this.settlePrs(done.values());
    return draw();
  }

  /** Every repository's last complete read, by slug: cards read their PR words and rings from
   *  it, so a read in progress (which starts empty) never takes them away, and a repository that
   *  failed this time keeps what it had. */
  private prsSettled = new Map<string, PrsModel['repos'][number]>();
  /** Bumped by a project switch: a PR read that started before it settles nothing. */
  private prsEpoch = 0;

  private settlePrs(repos: Iterable<PrsModel['repos'][number]>): void {
    for (const r of repos) if (!r.error || !this.prsSettled.has(r.slug)) this.prsSettled.set(r.slug, r);
  }

  private async detect(): Promise<ProjectRef | null> {
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (!folder) return null;
    const { stdout } = await runAgentsArgs(['projects', 'status', '--path', folder, '--json'], { timeout: 30_000 });
    return parseProjectDetection(stdout);
  }

  private ticketGroups(p: ProjectRef, force: boolean): Promise<TicketGroup[]> {
    const cached = this.tickets;
    if (!force && cached && cached.project === p.name && Date.now() - cached.at < FRESH_MS) return cached.groups;
    const groups = (async () => {
      if (!p.linearId) throw new Error(`${p.name} has no Linear project. Pick one from the project menu, or link it: agents projects link ${p.name} --linear`);
      const { stdout } = await runLinear(['tasks', '--project', p.linearId, '--json'], p.linearProfile, 60_000);
      const parsed = parseTickets(stdout);
      // A read that lands after a project switch is not the shown project's.
      if (this.tickets?.project === p.name) { this.ticketsSeen = parsed; this.ticketsRead = p.name; }
      if (rememberTicketGroups(parsed)) void this.redrawSessions();
      return parsed;
    })();
    this.tickets = { project: p.name, at: Date.now(), groups };
    groups.catch(() => { if (this.tickets?.groups === groups) this.tickets = undefined; });
    return groups;
  }

  async render(id: Exclude<TabId, 'sessions' | 'settings'>, p: ProjectRef, force: boolean): Promise<string> {
    const epoch = this.prsEpoch;
    if (id === 'tickets') {
      return this.drawTickets(p, await this.ticketGroups(p, force));
    }
    // `prs list` exits 1 when a repo could not be read but still prints the envelope
    // with `partial: true`; render it rather than discarding it.
    let stdout: string;
    try {
      ({ stdout } = await runAgentsArgs(['projects', 'prs', 'list', p.name, '--json'], { timeout: 60_000 }));
    } catch (e) {
      const out = (e as { stdout?: string }).stdout;
      if (!out || !out.trim().startsWith('{')) throw e;
      stdout = out;
    }
    const model = parsePrs(stdout);
    if (epoch === this.prsEpoch) {
      this.reviewSeen = { slugs: model.repos.map((r) => r.slug), done: new Map(model.repos.map((r) => [r.slug, r])) };
      this.settlePrs(model.repos);
    }
    return renderPrs(model, Date.now(), this.reviewOptions());
  }

  private drawTickets(p: ProjectRef, all: TicketGroup[]): string {
    const chosen = this.chosenMilestone(p.name);
    const groups = all.map((g) => ({ ...g, tickets: chosen ? g.tickets.filter((t) => t.milestone === chosen) : g.tickets })).filter((g) => g.tickets.length);
    const where = resolveLaunchTarget(vscode.workspace.getConfiguration('agents').get<string>('launch.defaultTarget'));
    const seen = this.goalsSeen?.project === p.name ? this.goalsSeen : undefined;
    return renderTickets(groups, (t) => this.ticketRow(p, t), this.headMilestone, where, seen ? issuesMenu(seen.goals, seen.linearName, chosen) : null);
  }

  /** The PRs last read, so a ⇅ change redraws Review without reading GitHub again. */
  private reviewSeen: { slugs: string[]; done: Map<string, PrsModel['repos'][number]> } | undefined;

  private reviewOptions() {
    return { prefs: readReviewPrefs(this.context.workspaceState.get(REVIEW_PREFS_KEY)), mergeWith: getSettings(this.context).mergeMethod ?? 'squash', avatar: (url: string) => this.avatarUri(url), fixAgent: { key: this.defaultAgent().key, name: this.defaultAgent().name } };
  }

  /** One Review ⇅ choice; the redrawn tab, or undefined when nothing was read yet. */
  async setReviewPref(key: string, value: string): Promise<string | undefined> {
    const next = applyReviewPref(readReviewPrefs(this.context.workspaceState.get(REVIEW_PREFS_KEY)), key, value);
    if (!next) return undefined;
    await this.context.workspaceState.update(REVIEW_PREFS_KEY, next);
    const seen = this.reviewSeen;
    return seen ? renderPrsProgress(seen.slugs, seen.done, Date.now(), this.reviewOptions()) : undefined;
  }

  /** Merge one PR from the list through the shared flow (read, pick, confirm, merge). */
  async mergeFromRow(repo: string, number: number, sha: string | undefined): Promise<boolean> {
    const project = await this.project();
    return project ? mergeNow(project.name, repo, number, validMergeMethod(getSettings(this.context).mergeMethod) ?? 'squash', sha) : false;
  }

  /** Today's goal ticket from the last goals read; the Sessions tab marks and filters by it. */
  todayId: string | undefined;
  /** The milestone the header shows; Issues names a ticket's milestone only when it differs. */
  headMilestone: string | undefined;
  /** The last goals read, so a milestone pick redraws the header without reading again. */
  private goalsSeen: { goals: Goals; project: string; linearName: string | null | undefined } | undefined;

  /** The milestone Issues shows for a project, picked in the header's menu; none is all.
   *  A pick that is no longer open (finished, renamed) is all, as the header then shows. */
  private chosenMilestone(project: string): string | undefined {
    const name = this.context.workspaceState.get<Record<string, string>>(MILESTONE_KEY)?.[project] || undefined;
    const seen = this.goalsSeen;
    if (!name || !seen || seen.project !== project) return name;
    return openMilestones(seen.goals, seen.linearName).some((m) => m.name === name) ? name : undefined;
  }

  /** A pick in Issues' ⇅; false before the goals were read. */
  async pickMilestone(name: string): Promise<boolean> {
    const seen = this.goalsSeen;
    if (!seen) return false;
    await this.context.workspaceState.update(MILESTONE_KEY, { ...this.context.workspaceState.get<Record<string, string>>(MILESTONE_KEY), [seen.project]: name });
    this.headMilestone = this.milestoneOf(seen);
    return true;
  }

  private milestoneOf(seen: NonNullable<ProjectPanelController['goalsSeen']>): string | undefined {
    return this.chosenMilestone(seen.project) ?? nextMilestone(seen.goals, seen.linearName)?.name;
  }

  /** Today's ticket and the milestones of the project's Linear workspace: one `linear goals` read. */
  async goals(): Promise<void> {
    const project = await this.project().catch(() => null);
    const { stdout } = await runLinear(['goals', '--json'], project?.linearProfile ?? null, 30_000);
    const goals = parseGoals(stdout);
    this.todayId = goals.today?.id;
    this.goalsSeen = { goals, project: project?.name ?? '', linearName: project?.linearName };
    this.headMilestone = this.milestoneOf(this.goalsSeen);
  }

  private ticketById(id: string): Ticket | undefined {
    for (const g of this.ticketsSeen) for (const t of g.tickets) if (t.identifier === id) return t;
    return undefined;
  }

  /** A row's ▶ agent and its peek: the description the list read carried, and the live
   *  sessions on the ticket. */
  private ticketRow(p: ProjectRef, t: Ticket): TicketRowExtras {
    const agent = this.ticketAgent(t);
    const rows = this.projectRows(p).filter((r) => sessionStateOf(r) !== 'ended' && (r.ticket === t.identifier || onTicket(r, t.identifier)));
    const onIt = rows.map((r) => ({
      sessionId: r.sessionId, host: r.host, title: sessionTitle(r), state: SESSION_STATE_WORD[sessionStateOf(r)], where: r.host === LOCAL_LABEL || !r.host ? 'this machine' : r.host,
    }));
    return {
      agentKey: agent.key,
      agentName: agent.name,
      peek: renderTicketPeek(t.identifier, t.description, onIt),
      avatar: t.assigneeAvatar ? this.avatarUri(t.assigneeAvatar) : null,
      onIt: rows.map((r) => ({ agentType: r.agentType, state: sessionStateOf(r), title: sessionTitle(r), sessionId: r.sessionId, host: r.host })),
    };
  }

  /** Open a ticket's Linear page as a tab: the URL the Issues read carried (waiting for
   *  that read when it is still running), else one `linear tasks <ID>` read for a
   *  ticket not in it (a closed one). */
  async openTicketPage(id: string): Promise<void> {
    let url = this.ticketById(id)?.url;
    try {
      if (!url) {
        const project = await this.project();
        if (!project) throw new Error('No project found for this folder; pick one from the project menu to read its tickets.');
        await this.ticketGroups(project, false).catch(() => undefined);
        url = this.ticketById(id)?.url;
        if (!url) {
          const { stdout } = await runLinear(['tasks', id, '--json'], project.linearProfile, 60_000);
          const t = parseTicketView(stdout);
          if (rememberTicket(t)) void this.redrawSessions();
          url = t.url;
        }
      }
      if (!url) throw new Error('Linear gave no page for it.');
    } catch (e) {
      void vscode.window.showErrorMessage(`Could not open ${id}: ${errorText(e)}`);
      return;
    }
    await openLink(url);
  }

  /** Start runs the agent Linear delegates the ticket to when this version launches it
   *  ("Claude", "codex1" → Codex), else your default agent. */
  private ticketAgent(t: Pick<Ticket, 'delegate'>): (typeof PICKABLE_AGENTS)[number] & { delegated: boolean } {
    const d = (t.delegate ?? '').toLowerCase().replace(/\[bot\]$/, '').replace(/^app\//, '').replace(/\d+$/, '');
    const hit = d ? PICKABLE_AGENTS.find((a) => a.key === d || a.name.toLowerCase() === d) : undefined;
    return hit ? { ...hit, delegated: true } : { ...this.defaultAgent(), delegated: false };
  }

  private defaultAgent(): (typeof PICKABLE_AGENTS)[number] {
    const title = this.context.globalState.get<string>(DEFAULT_AGENT_KEY, PICKABLE_AGENTS[0].title);
    const agent = PICKABLE_AGENTS.find((a) => a.title === title);
    if (!agent) throw new Error(`The default agent "${title}" is not one this version can launch. Pick one in Settings.`);
    return agent;
  }

  /** Fix a PR from Review: the default agent in a new tab here, through the same launch as
   *  Start on a ticket, told the PR, its branch, what fails or conflicts and where the
   *  repository is checked out. It uses the PR as the list read it; nothing is read again. */
  async fixPr(slug: string, number: number): Promise<void> {
    const p = this.reviewSeen?.done.get(slug)?.open.find((x) => x.number === number);
    if (!p) { void this.view.notice(`#${number} is not in the PR list just read; Review is reading it again.`); void this.view.load('prs', true); return; }
    try {
      const project = await this.project().catch(() => null);
      const checkout = project ? (await readRegistry()).find((x) => x.name === project.name)?.repos?.find((r) => r.slug === slug)?.path || null : null;
      await vscode.commands.executeCommand('agents.spawnWithPrompt', { agent: this.defaultAgent().key, prompt: prFixPrompt(p, slug, checkout) });
    } catch (e) {
      void vscode.window.showErrorMessage(`Could not start an agent on #${number}: ${errorText(e)}`);
      void this.view.load('prs', true);
    }
  }

  /** Start on a ticket from its row: the agent in a new tab here, running where ▾ says
   *  (else the Launch target setting), through the same launch as Agents: Spawn With Prompt. */
  async startOnTicket(id: string, agent?: string, where?: LaunchTarget): Promise<void> {
    const t = this.ticketById(id);
    if (!t) { void this.view.notice(`${id} is not in the ticket list just read; Issues is reading it again.`); void this.view.load('tickets', true); return; }
    const key = agent && PICKABLE_AGENTS.some((a) => a.key === agent) ? agent : this.ticketAgent(t).key;
    try {
      await vscode.commands.executeCommand('agents.spawnWithPrompt', { agent: key, prompt: ticketPrompt(t), where: where ?? resolveLaunchTarget(vscode.workspace.getConfiguration('agents').get<string>('launch.defaultTarget')) });
    } catch (e) {
      void vscode.window.showErrorMessage(`Could not start an agent on ${id}: ${errorText(e)}`);
    }
  }

  settings(devices: DevicesState, preview?: string): string {
    return renderPanelSettings({
      preview,
      settings: getSettings(this.context),
      devices,
      defaultAgentTitle: this.context.globalState.get<string>(DEFAULT_AGENT_KEY, PICKABLE_AGENTS[0].title),
      secondaryAgentTitle: this.context.globalState.get<string>(SECONDARY_AGENT_KEY, PICKABLE_AGENTS[1].title),
      modifier: process.platform === 'darwin' ? '⌘⇧' : 'Ctrl+Shift+',
      leadSpeak: vscode.workspace.getConfiguration('agents').get<boolean>('lead.speak', false),
      linkTabs: vscode.workspace.getConfiguration('agents').get<LinkTabs>('links.tabs', 'beside'),
      list: { view: this.prefs().view, sort: this.prefs().sort, group: this.prefs().group, ended: this.prefs().ended, sections: this.prefs().sections, ordered: this.prefs().order.length > 0 },
    });
  }

  /** Answer an open ask the stream shows; the CLI's words when it was not delivered. */
  async answer(key: string, answer: { choice: string } | { text: string }): Promise<string | null> {
    if (!this.presented().some((r) => r.attention?.key === key && r.attention.state === 'open')) return 'This ask is no longer open.';
    try {
      const { stdout } = await runAgentsArgs(answerArgv(key, answer), { timeout: 60_000 });
      return answerFailure(stdout);
    } catch (e) {
      const out = (e as { stdout?: string }).stdout;
      return (out && answerFailure(out)) || errorText(e).split('\n')[0] || 'agents feed answer failed';
    }
  }

  /** One Settings-tab change, written where that setting already lives. */
  async setSetting(key: string, value: unknown): Promise<void> {
    // Settings > Session list writes the ⇅ menu's own View and Sort for this workspace.
    if (key === 'list.view' || key === 'list.sort' || key === 'list.group' || key === 'list.ended' || key === 'list.sections') { await this.setPref(key.slice(5), value); return; }
    if (key === 'defaultAgent' || key === 'secondaryAgent') {
      if (!PICKABLE_AGENTS.some((a) => a.title === value)) return;
      await vscode.commands.executeCommand(key === 'defaultAgent' ? 'agents.setDefaultAgentTitle' : 'agents.setSecondaryAgentTitle', value);
      return;
    }
    // The Reader commands also sync the editor association and its context keys.
    if (key === 'editor.markdownViewerEnabled' && typeof value === 'boolean') {
      await vscode.commands.executeCommand(value ? 'agents.enableReader' : 'agents.disableReader');
      return;
    }
    if (key === 'lead.speak' && typeof value === 'boolean') {
      await vscode.workspace.getConfiguration('agents').update('lead.speak', value, vscode.ConfigurationTarget.Global);
      return;
    }
    // The page panel's place is the editor's own `agents.links.tabs`, the same one its Settings editor shows.
    if (key === 'links.tabs') {
      if (!PAGE_PLACES.some((p) => p.value === value)) return;
      // Written where the value in effect comes from, so a workspace's own choice is the one changed.
      const config = vscode.workspace.getConfiguration('agents');
      const set = config.inspect('links.tabs');
      const target = set?.workspaceFolderValue !== undefined ? vscode.ConfigurationTarget.WorkspaceFolder : set?.workspaceValue !== undefined ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global;
      await config.update('links.tabs', value, target);
      return;
    }
    const previous = getSettings(this.context);
    const next = applyPanelSetting(previous, key, value);
    if (!next) return;
    await saveSettings(this.context, next);
    if (key.startsWith('display.')) await maybeUpdateTerminalTitles(previous, next);
    if (key.startsWith('pages.')) await vscode.commands.executeCommand('agents.pages.refresh');
    if (key.startsWith('home.')) void this.board.redrawSessions();
    // The overview is its own page, always shown: a card setting redraws it now, not at the next stream fact.
    if (key.startsWith('cards.')) { syncOverviewPlace(this.context); void this.redrawSessions(); }
  }

  /** The project's sessions: the CLI's own project, plus (until agents-cli maps a
   *  project's old names) a session whose checkout is one of its repositories, plus
   *  every session with a tab in this window, or sent to the background from one and not yet back, whatever its project.
   *  `window` (the sidebar's list, its count, Settings' preview, Next That Needs You) keeps only the last. */
  projectRows(p: ProjectRef | null, scope: 'project' | 'window' = 'project'): SessionLike[] {
    const ours = this.heldByThisWindow();
    // No project for this folder: the overview still shows the front tab, from the rows with a tab here.
    if (!p || scope === 'window') return projectSessions(preferLive(this.presented()) as unknown as SessionLike[], p?.name ?? '', undefined, ours, 'window');
    const registry = registrySnapshot();
    // The registry answers once; the list redraws then. Until it has, only rows the CLI filed under no project fall back.
    if (!registry) void readRegistry().then(() => this.redrawSessions(), () => undefined);
    return projectSessions(preferLive(this.presented()) as unknown as SessionLike[], p.name, projectFallback(p, registry), ours);
  }

  /** Whether this window holds a session: a tab here, or sent to the background from one and not yet back. */
  private heldByThisWindow(): (r: SessionLike) => boolean {
    const sentHere = new Set(this.context.workspaceState.get<string[]>(SENT_HERE_KEY, []));
    return (r) => heldHere(r, !!terminals.getBySessionId(r.sessionId), sentHere);
  }

  private presented(): RemoteSession[] {
    return sessionPresentationStore.presentedSessions(LOCAL_MACHINE_ID, LOCAL_LABEL);
  }

  private prefs(): SessionListPrefs {
    return readSessionPrefs(this.context.workspaceState.get(SESSION_PREFS_KEY));
  }

  private async savePrefs(prefs: SessionListPrefs): Promise<void> {
    await this.context.workspaceState.update(SESSION_PREFS_KEY, prefs);
    void this.redrawSessions();
    this.view.redrawSettings();
  }

  async setPref(key: string, value: unknown): Promise<void> {
    await this.savePrefs(readSessionPrefs({ ...this.prefs(), [key]: value === 'true' ? true : value === 'false' ? false : value }));
  }

  /** Sessions the viewer starred, by session id, in every window (globalState). */
  favorites(): Set<string> {
    const v = this.context.globalState.get<unknown>(FAVORITES_KEY);
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  }

  /** ☆ adds a session to the bottom of the starred ones; ★ takes it out. */
  async setFavorite(sessionId: string, on: boolean): Promise<void> {
    const favs = this.favorites();
    if (on) favs.add(sessionId); else favs.delete(sessionId);
    await this.context.globalState.update(FAVORITES_KEY, [...favs]);
    void this.redrawSessions();
  }

  /** A starred card dropped before or after another starred one; the stored list is the order every view draws. */
  async moveFavorite(sessionId: string, target: string, after: boolean): Promise<void> {
    await this.context.globalState.update(FAVORITES_KEY, moveFavorite([...this.favorites()], sessionId, target, after));
    void this.redrawSessions();
  }

  /** The pinned card's title: Claude's own /rename, typed into that session's tab here.
   *  The card and the tab change when the stream reports the new title. */
  rename(sessionId: string, name: string): void {
    const entry = terminals.getBySessionId(sessionId);
    const row = this.presented().find((r) => r.sessionId === sessionId);
    if (!entry || row?.agentType !== 'claude') { void this.view.notice('Rename needs this Claude session’s tab here.'); return; }
    const typed = renameSession(entry.terminal, name);
    if (typed) void this.view.notice(`Typed /rename ${typed} into its tab; the title changes when the session reports it.`);
  }

  /** A card dropped on another topic's section: one `agents ps topic`, which stores it on the
   *  machine that owns the session; the card moves when the stream reports the new topic. */
  async setTopic(sessionId: string, topic: string): Promise<{ ok: boolean; error?: string }> {
    const answer = (out: string | undefined): { ok: boolean; error?: string } | null => {
      const line = (out ?? '').trim().split('\n').filter(Boolean).pop();
      if (!line) return null;
      try { const r = JSON.parse(line) as { ok?: boolean; error?: string }; return { ok: r.ok === true, ...(r.error ? { error: r.error } : {}) }; } catch { return null; }
    };
    try {
      const { stdout } = await runAgentsArgs(['ps', 'topic', sessionId, topic, '--json'], { timeout: 30_000 });
      return answer(stdout) ?? { ok: false, error: 'agents ps topic gave no answer' };
    } catch (e) {
      const { stdout, stderr } = e as { stdout?: string; stderr?: string };
      // This CLI, or the one on the machine that owns the session, predates `ps topic`.
      if (/unknown command 'topic'|too many arguments for 'ps'/.test(`${stderr ?? ''}${errorText(e)}`)) return { ok: false, error: 'Moving a session needs a newer agents-cli where it runs. Run `agents upgrade`.' };
      return answer(stdout) ?? { ok: false, error: errorText(e).split('\n')[0] || 'agents ps topic failed' };
    }
  }

  async moveSection(group: string, dir: 'up' | 'down', shown: string[]): Promise<void> {
    await this.savePrefs({ ...this.prefs(), order: moveSection(shown, group, dir) });
  }

  async toggleFold(group: string): Promise<void> {
    const prefs = this.prefs();
    const folded = prefs.folded.includes(group) ? prefs.folded.filter((g) => g !== group) : [...prefs.folded, group];
    await this.savePrefs({ ...prefs, folded });
  }

  /** Hide a session until it moves again, or bring it back. */
  async hide(targets: SessionTarget[], on: boolean): Promise<void> {
    const prefs = this.prefs();
    const hidden = { ...prefs.hidden };
    const rows = new Map(this.presented().map((r) => [r.sessionId, r]));
    for (const { sessionId } of targets) {
      if (on) hidden[sessionId] = rows.get(sessionId)?.lastActivityMs ?? Date.now();
      else delete hidden[sessionId];
    }
    // Ids that left the stream are forgotten so the store does not grow forever.
    for (const id of Object.keys(hidden)) if (!rows.has(id)) delete hidden[id];
    await this.savePrefs({ ...prefs, hidden });
  }

  /** × on a card: close every tab in this window bound to the session. Closing a
   *  tab ends the agent's process there; the session stays resumable (Undo). */
  async closeSessions(targets: SessionTarget[]): Promise<void> {
    for (const { sessionId } of targets) {
      const { live, dead } = await terminals.sessionTabs(sessionId);
      terminals.closeTabs([...(live ? [live] : []), ...dead]);
    }
    void this.redrawSessions();
  }

  /** ⋯ > Send to background or Fork with a recap: the agent tab's own command, run on the card's tab,
   *  which becomes the active terminal first since both commands act on it. */
  async tabAct(sessionId: string, act: string): Promise<void> {
    const command = TAB_ACTS.find((t) => t.act === act)?.command;
    const tab = (await terminals.sessionTabs(sessionId)).live?.terminal;
    if (!command || !tab) return;
    if (vscode.window.activeTerminal !== tab) {
      const active = new Promise<void>((done) => {
        const sub = vscode.window.onDidChangeActiveTerminal((t) => { if (t === tab) { sub.dispose(); done(); } });
        setTimeout(() => { sub.dispose(); done(); }, 1000);
      });
      tab.show(false);
      await active;
    }
    // Both commands act on the active terminal: if this tab never became it, act on nothing rather than another agent.
    if (vscode.window.activeTerminal !== tab) { void this.view.notice('That agent\'s tab did not come to the front, so nothing was done'); return; }
    await vscode.commands.executeCommand(command);
  }

  async reopen(targets: SessionTarget[]): Promise<void> {
    for (const t of targets) await this.goToSession(t.sessionId, t.host);
  }

  /** "Close all" on Tabs with no agent: the shells whose agent already exited. */
  async closeLeftoverTabs(): Promise<void> {
    const project = await this.project();
    if (!project) return;
    let closed = 0;
    // Only sessions the CLI says ended: a live agent whose process probe missed keeps its tab.
    for (const r of this.projectRows(project)) {
      if (sessionStateOf(r) !== 'ended') continue;
      const { live, dead } = await terminals.sessionTabs(r.sessionId);
      if (!live && dead.length) { terminals.closeTabs(dead); closed += dead.length; }
    }
    void this.view.notice(closed ? `Closed ${closed} tab${closed === 1 ? '' : 's'} whose agent was not running` : 'No tab here was left without its agent');
    void this.redrawSessions();
  }

  /** Everything a session made, as its card's Made row lists it (shares, PRs, pages, files), each
   *  opening as its chip does: a link as one clicked in the agent's tab, a file through the row. */
  madeOf(sessionId: string): MadeEntry[] {
    const { rows, opts } = this.listOptions(null, 'window');
    const row = rows.find((r) => r.sessionId === sessionId);
    if (!row) return [];
    return madeGroups(opts.madeFor?.(row)?.items ?? []).flatMap((g) => g.items.map((item) => {
      const url = item.share ?? item.url;
      return {
        app: g.app,
        label: item.name ?? item.label,
        detail: [item.word, url ? url.replace(/^https?:\/\//i, '') : item.path].filter(Boolean).join(' · '),
        url,
        open: async (owner: PageOwner) => {
          // As a link clicked in the agent's tab: the page shows and the agent keeps the focus.
          if (url) await openLink(url, false, owner, true);
          else if (item.path) await this.openArtifact(sessionId, row.host, item.path);
          else return false;
          return true;
        },
      };
    }));
  }

  async openArtifact(sessionId: string, host: string | undefined, filePath: string): Promise<void> {
    await openListedArtifact(sessionId, host, filePath, this.presented());
  }

  private here(webview?: vscode.Webview): SessionHere {
    const app = vscode.env.appName;
    const editor: SessionHere['editor'] = /codium/i.test(app) ? 'vscodium' : /cursor/i.test(app) ? 'cursor' : 'vscode';
    const asset = (...p: string[]) => webview ? webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'assets', ...p)).toString() : '';
    return {
      device: normalizeHost(os.hostname()),
      localHost: LOCAL_LABEL,
      workspace: (vscode.workspace.name ?? 'this window').replace(/ \(Workspace\)$/, ''),
      folders: (vscode.workspace.workspaceFolders ?? []).map((f) => path.basename(f.uri.fsPath)),
      roots: (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath),
      editor,
      editorName: editor === 'vscodium' ? 'VSCodium' : editor === 'cursor' ? 'Cursor' : 'VS Code',
      icons: { vscodium: asset('apps', 'vscodium.png'), vscode: asset('apps', 'vscode.png'), cursor: asset('cursor.png'), ghostty: asset('apps', 'ghostty.png') },
      mac: process.platform === 'darwin',
    };
  }

  /** The project's rows with this window's tabs on them, and what the list reads beside them. */
  private sessionFacts(p: ProjectRef | null, scope: 'project' | 'window') {
    const tabNumbers = terminalTabNumbers();
    const rows = this.projectRows(p, scope)
      .map((r) => {
        const tab = terminals.getBySessionId(r.sessionId);
        const who = sessionPresentationStore.liveSession(r.sessionId);
        return { ...r, tabHere: !!tab, tabIndex: tab ? tabNumbers.get(tab.terminal) : undefined, account: who?.account ?? who?.accountLabel ?? undefined };
      });
    const byId = new Map(this.presented().map((r) => [r.sessionId, r]));
    const front = frontTerminal();
    const frontId = front ? terminals.getByTerminal(front)?.sessionId || null : null;
    // A tab whose session the stream bound after it came forward enters the history here.
    this.history.front(frontId || undefined, Date.now());
    return { rows, byId, frontId, prefs: this.prefs() };
  }

  /** The right sidebar: the front tab's card, or the Sessions tab's card under the pointer. */
  overviewHtml(p: ProjectRef | null, webview: vscode.Webview): string {
    // With the card at the top of the AGI panel, an editor that still shows this view never shows the card twice.
    if (overviewOnTop(this.context)) return '<div class="empty">The Overview is at the top of the AGI panel (Settings › Overview).</div>';
    if (!sessionPresentationStore.hasSeenReset()) return '<div class="empty">Waiting for the session stream…</div>';
    const { rows, opts } = this.listOptions(p, 'project', webview);
    return renderOverview(rows, Date.now(), { ...opts, peek: this.peeked });
  }

  sessions(p: ProjectRef, webview: vscode.Webview, extra: Pick<SessionListOptions, 'board'> = {}): { html: string; count: { shown: number; asks: number } } {
    if (!sessionPresentationStore.hasSeenReset()) return { html: '<div class="empty">Waiting for the session stream…</div>', count: { shown: 0, asks: 0 } };
    const { rows, opts } = this.listOptions(p, extra.board ? 'project' : 'window', webview);
    Object.assign(opts, extra, extra.board ? {
      openPages: openBrowserPages(webview), pinnedPages: this.pages.pins(), recentPages: this.pages.recent(), homePanels: getSettings(this.context).home,
      review: this.prsSettled.size ? prFacts([...this.prsSettled.values()]) : null,
      recentNote: this.pages.recentNote(),
      issues: p.linearId && this.ticketsRead === p.name ? this.ticketsSeen : null,
    } : {});
    const count = sessionCount(rows, opts.here, opts.prefs, opts.frontId);
    return { html: renderSessions(rows, Date.now(), { ...opts, peek: extra.board ? undefined : this.peeked }), count: { shown: count.shown, asks: count.asks } };
  }

  /** Settings' card preview: the project's own sessions drawn as the list draws them. */
  cardPreview(p: ProjectRef | null, webview: vscode.Webview | undefined): string | undefined {
    if (!p || !webview || !sessionPresentationStore.hasSeenReset()) return undefined;
    const { rows, opts } = this.listOptions(p, 'window', webview);
    return renderCardPreview(rows, Date.now(), opts);
  }

  /** What the Sessions list and Settings' preview draw from: the rows, and how to draw each one. */
  private listOptions(p: ProjectRef | null, scope: 'project' | 'window', webview?: vscode.Webview): { rows: SessionLike[]; opts: SessionListOptions } {
    const { rows, byId, frontId, prefs } = this.sessionFacts(p, scope);
    const previewUri = (f: string) => (webview ? webview.asWebviewUri(vscode.Uri.file(f)) : vscode.Uri.file(f)).toString();
    const thumbsFor = (s: SessionLike) => {
      const live = byId.get(s.sessionId);
      return live ? requestImageThumbs(live, { home: os.homedir(), remoteDevice: remoteDeviceArg(live.host), exists: (f) => fs.existsSync(f), previewUri }) : [];
    };
    const fieldsFor = (s: SessionLike) => {
      const live = byId.get(s.sessionId);
      if (!live) return null;
      const remoteDevice = remoteDeviceArg(live.host);
      return { live, card: sessionCardFields(live, { sessionId: live.sessionId, home: os.homedir(), remoteDevice, previewUri: remoteDevice ? undefined : previewUri }) };
    };
    const facts = this.prIndex();
    const known = [...facts.values()];
    const opened = this.openedMap();
    const openedAt = (key: string) => opened[key];
    const since = this.context.globalState.get<number>(MADE_SINCE_KEY) ?? Date.now();
    const madeFor = (s: SessionLike) => {
      const f = fieldsFor(s);
      if (!f) return null;
      const made = sessionMade(f.card);
      // Every page it made, its plan included, and every picture, video and PDF it produced (Files).
      const plan = f.card.plan && !f.card.artifacts.some((a) => a.path === f.card.plan!.path) ? [{ path: f.card.plan.path, basename: path.basename(f.card.plan.path), title: undefined, editedAtMs: undefined, uri: undefined }] : [];
      const files = [...f.card.artifacts, ...plan].map((a) => ({ path: a.path, name: a.basename, title: a.title, editedAtMs: a.editedAtMs, uri: a.uri }));
      const steps = s.timeline?.steps ?? [];
      const said = [s.lastResponse, steps[steps.length - 1]?.text ?? '', s.recap?.text ?? ''].join('\n');
      made.items = madeItems({ prs: f.card.pullRequests ?? [], facts: f.live.prFacts ?? [], touched: f.live.touchedPrs ?? [], files, said, shared: f.live.sharedLinks ?? [], fact: (k) => facts.get(k), known, opened: openedAt, since });
      return made;
    };
    const cards = cardSettings(getSettings(this.context).cards);
    // The overview's Made shelf, with no Share, drawn as one row of chips unless Settings asks for previews.
    const shelfFor = (s: SessionLike) => { const f = fieldsFor(s); return f ? { ...madeShelf(f.live, f.card), sessionLocal: false, chips: cards.made === 'chips' } : null; };
    const here = this.here(webview);
    const subject = currentSubject();
    // A screenshot your message names, looked up by file name where the CLI saved your pastes,
    // as a request's are (Cmd+V's `zion:/…/attachments/x.png`, wherever the agent runs).
    const pastedImage = (f: string) => {
      const file = path.join(os.homedir(), '.agents', '.history', 'attachments', path.basename(f));
      return fs.existsSync(file) ? { path: file, label: path.basename(file), uri: previewUri(file) } : undefined;
    };
    return { rows, opts: { selectedId: subject?.sessionId ?? null, frontId, here, prefs, thumbsFor, pastedImage, madeFor, shelfFor, todayId: this.todayId, project: p?.name, linearName: p?.linearName ?? undefined, cards, memory: this.history, favorites: this.favorites(), mergeWith: validMergeMethod(getSettings(this.context).mergeMethod) ?? 'squash',
      youAvatar: (owner: string) => (owner.includes('@') ? this.avatarUri(gravatarUrl(owner), webview) : null) } };
  }

  /** Agents: Next Agent That Needs You: fronts the session tab › fronts in
   *  Next-that-needs-you (an ask, then a turn that finished since you looked, then the
   *  other idle tabs), from any tab or editor in front. */
  async nextNeedsYou(): Promise<void> {
    const p = await this.project().catch(() => null);
    const next = p && sessionPresentationStore.hasSeenReset() ? (() => {
      const { rows, frontId, prefs } = this.sessionFacts(p, 'window');
      return nextThatNeedsYou(rows, { selectedId: null, frontId, here: this.here(), prefs, todayId: this.todayId, memory: this.history });
    })() : undefined;
    if (!next) { vscode.window.setStatusBarMessage(p ? 'Nothing needs you: every other agent is working' : 'No project in this window', 4000); return; }
    this.select(next.row.sessionId, next.row.host, 'always');
  }

  /** A swipe back over the pinned card: the session tab that was in front before this one
   *  comes forward, one further back on each swipe (`FrontHistory.back`). */
  previousFront(): void {
    const id = this.history.back((s) => !!terminals.getBySessionId(s));
    if (!id) { vscode.window.setStatusBarMessage('No earlier agent tab in this window', 4000); return; }
    this.select(id, this.presented().find((r) => r.sessionId === id)?.host, 'always');
  }

  /** Show the session in the sidebar; its tab in this window comes forward, wherever its
   *  agent runs (s1, m1…). A card asks through Settings > Card click; ⌘K and an answer
   *  always front it. Nothing is resumed or spawned. */
  select(sessionId: string, host: string | undefined, front: 'card' | 'always' | 'no' = 'no'): void {
    setSubjectFromProject(sessionId, host);
    void this.redrawSessions();
    if (front === 'no' || (front === 'card' && cardSettings(getSettings(this.context).cards).click !== 'front')) return;
    terminals.getBySessionId(sessionId)?.terminal.show(false);
  }

  /** ⌘K's rows: every session the store holds (live and ended, any project), with its
   *  tab here, what it made and the images you attached (`renderPalette`), each marked this
   *  window's or another's by the window's folders (`inThisWindow`). Nothing is read. */
  palette(webview: vscode.Webview): string {
    const tabNumbers = terminalTabNumbers();
    const previewUri = (f: string) => webview.asWebviewUri(vscode.Uri.file(f)).toString();
    const entries = preferLive(this.presented()).map((r) => {
      const tab = terminals.getBySessionId(r.sessionId);
      const row = { ...(r as unknown as SessionLike), tabHere: !!tab, tabIndex: tab ? tabNumbers.get(tab.terminal) : undefined };
      const remoteDevice = remoteDeviceArg(r.host);
      const card = sessionCardFields(r, { sessionId: r.sessionId, home: os.homedir(), remoteDevice, previewUri: remoteDevice ? undefined : previewUri });
      return { row, made: sessionMade(card), images: requestImageThumbs(r, { home: os.homedir(), remoteDevice, exists: (f) => fs.existsSync(f), previewUri }) };
    });
    return renderPalette(entries, Date.now(), this.favorites(), this.here(webview), (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath));
  }

  /** Enter in ⌘K (the approved prototype's kpick): a tab here comes forward as a card click
   *  does; a live session elsewhere becomes the Overview's subject and comes forward where it
   *  runs, as its ↗ does (the sidebar lists only this window's); an ended one resumes, as its ▶
   *  does, unless the CLI says it cannot. */
  paletteGo(sessionId: string, host: string | undefined, here: boolean): Promise<void> | void {
    if (here) { this.select(sessionId, host, 'always'); this.view.reveal(sessionId); return; }
    const row = preferLive(this.presented().filter((r) => r.sessionId === sessionId))[0];
    this.select(sessionId, host, 'no');
    if (row && sessionStateOf(row as unknown as SessionLike) === 'ended' && row.resumable === false) return;
    return this.goToSession(sessionId, host);
  }

  /** The Lead's open: a tab here comes forward; any other session is previewed in the Overview, its card
   *  and reply box, and nothing is started (its ↗ there joins it where it runs). */
  async show(sessionId: string, host: string | undefined): Promise<void> {
    this.unpeek('lead');
    const { live } = await terminals.sessionTabs(sessionId);
    if (live) { live.terminal.show(); return; }
    const row = preferLive(this.presented().filter((r) => r.sessionId === sessionId && (!host || r.host === host)))[0];
    if (!row) { void vscode.window.showWarningMessage(`Session ${sessionId.slice(0, 8)} is not in this project's list, so there is nothing to show.`); return; }
    // The sidebar lists only this window's agents, so with the overview on top the card is found on Home.
    if (overviewOnTop(this.context)) { this.openBoard(); this.select(sessionId, row.host); this.board.reveal(sessionId); return; }
    this.peek({ sessionId, host: row.host }, 'lead');
    await vscode.commands.executeCommand('agentsPanel.terminal.focus');
  }

  /** The focus and resume icons: its tab comes to the front, else the live agent
   *  opens in the window that owns its project (resumeAndNotify, the one path). */
  async goToSession(sessionId: string, host: string | undefined): Promise<void> {
    const row = preferLive(this.presented().filter((r) => r.sessionId === sessionId))[0];
    const { resumeAndNotify } = await import('./resumeSession.vscode');
    await resumeAndNotify({ sessionId, host: row?.host ?? host ?? '', title: row?.title || row?.label || row?.topic || '' });
  }

  async openImage(filePath: string): Promise<void> {
    // Only a file a card offered: a pasted image in this machine's stores.
    let real: string;
    try { real = await fs.promises.realpath(path.resolve(filePath)); } catch { return; }
    if (!IMAGE_DIRS().some((dir) => real.startsWith(dir + path.sep))) return;
    await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(real), { preview: true });
  }

  /** The pointer rests on a Sessions tab card, or left them: the overview follows it and
   *  nothing else changes, no tab comes forward (owner, 2026-11-27 9:46 AM). */
  peek(target: { sessionId: string; host: string } | undefined, from?: string): void {
    this.peekedFrom = target ? from : undefined;
    if (target?.sessionId === this.peeked?.sessionId && target?.host === this.peeked?.host) return;
    this.peeked = target;
    void (overviewOnTop(this.context) ? this.view.redrawSessions() : this.overview.redrawSessions());
  }

  /** Ends the peek `from` set (its page hid, or a tab came forward over a sidebar peek) and tells that page. */
  unpeek(from: string): void {
    if (!this.peeked || this.peekedFrom !== from) return;
    this.peek(undefined);
    (from === 'board' ? this.board : this.view).unpeeked();
  }

  redrawSessions(): Promise<void> {
    void this.noticeOwnerAsks();
    return Promise.all([this.view.redrawSessions(), this.board.redrawSessions(), this.overview.redrawSessions()]).then(() => undefined);
  }

  private readonly askNotices = new OwnerAskNotices();
  private noticeRetry: NodeJS.Timeout | undefined;
  private leadNoticeSub: vscode.Disposable | undefined;

  /** In Auto, an ask that became the owner's is one notification, never two for the same key in any
   *  window (owner, 2026-12-30). It reads the project's Lead only once that Lead has run here, and
   *  keeps the session stream running while Auto is on, so it tells with the panel closed too. */
  async noticeOwnerAsks(): Promise<void> {
    const lead = leadPanel();
    if (!lead) return;
    if (!this.leadNoticeSub) {
      this.leadNoticeSub = lead.onChange(() => { void this.noticeOwnerAsks(); });
      this.context.subscriptions.push(this.leadNoticeSub);
    }
    let p: ProjectRef | null;
    try { p = await this.project(); } catch {
      // A read that failed says nothing about Auto: keep the demand as it is and look again shortly,
      // since with the panel closed no redraw would bring this back.
      if (!this.noticeRetry) { this.noticeRetry = setTimeout(() => { this.noticeRetry = undefined; void this.noticeOwnerAsks(); }, NOTICE_RETRY_MS); this.noticeRetry.unref?.(); }
      return;
    }
    // No Lead to be in Auto here (no project, Linear-only, or a Lead that never ran): stop demanding the stream for it.
    if (!p || this.ticketsOnly(p) || !leadRan(p.name)) { sessionStreamDemand.setLeadAuto(false); return; }
    void lead.load(p.name, false);
    const m = lead.model(p.name);
    const now = Date.now();
    if (m.mode !== undefined) sessionStreamDemand.setLeadAuto(m.mode === 'auto');
    const move = leadMove(this.projectRows(p), { now, since: now, priorityOf: (id) => ticketFace(id).priority, ...(m.auto ? { auto: m.auto } : {}) });
    const told = path.join(this.context.globalStorageUri.fsPath, 'lead-told');
    const tell = this.askNotices.next(m.mode, ownerAsks(move, m.turns, now), now, (key) => claimOnce(told, key));
    for (const a of tell) {
      void vscode.window.showInformationMessage(ownerAskText(a), 'Open').then((c) => { if (c) void vscode.commands.executeCommand('agents.lead.open'); });
    }
  }

  /** Agents: Home (⌘⇧K): every session in this project as the sidebar's own cards, in a grid,
   *  in an editor tab, beside your pages, artifacts, PRs and tickets (owner video, 2026-11-26
   *  1:19; owner, 2026-12-04: "one page that shows the things"). One tab per window; pressing
   *  it again brings it forward. */
  openBoard(): void {
    if (this.boardTab) { this.boardTab.reveal(); return; }
    this.adoptBoard(vscode.window.createWebviewPanel(BOARD_VIEW, 'Home', vscode.ViewColumn.Active, { enableScripts: true, retainContextWhenHidden: true }));
  }

  /** Home's Review or Issues All: the panel opens on that tab. */
  async showPanelTab(tab: 'prs' | 'tickets'): Promise<void> {
    await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    await this.view.showTab(tab);
  }

  adoptBoard(tab: vscode.WebviewPanel): void {
    const previous = this.boardTab;
    this.boardTab = tab;
    previous?.dispose();
    tab.title = 'Home';
    tab.iconPath = { light: vscode.Uri.joinPath(this.context.extensionUri, 'assets', 'sessions-light.svg'), dark: vscode.Uri.joinPath(this.context.extensionUri, 'assets', 'sessions-dark.svg') };
    const drawing = this.board.attach(tabHost(tab, 'Home'));
    tab.onDidDispose(() => { drawing.dispose(); if (this.boardTab === tab) this.boardTab = undefined; });
  }

  /** When this viewer opened each PR and page from a Made row, by its key (C5). */
  private openedMap(): Record<string, number> {
    return this.context.globalState.get<Record<string, number>>(MADE_OPENED_KEY) ?? {};
  }

  /** A PR or page opened from a Made row: its dot and bold go, on every card that shows it. */
  async markOpened(key: string): Promise<void> {
    const all = { ...this.openedMap(), [key.toLowerCase().startsWith('https://') ? key.toLowerCase() : key]: Date.now() };
    const keys = Object.keys(all);
    // The newest MADE_OPENED_MAX; the oldest go first.
    if (keys.length > MADE_OPENED_MAX) for (const k of keys.sort((a, b) => all[a]! - all[b]!).slice(0, keys.length - MADE_OPENED_MAX)) delete all[k];
    await this.context.globalState.update(MADE_OPENED_KEY, all);
    void this.redrawSessions();
  }

  private prsAt = 0;
  private prsFor: string | undefined;
  private prsReading: Promise<void> | undefined;

  /** Review's PR lists, read when Sessions shows too (at most once per FRESH_MS), so a card's
   *  PR chips carry their word and a ready one its merge ring; never throws. */
  warmPrs(p: ProjectRef, force = false): Promise<void> {
    if (this.prsReading) return force ? this.prsReading.then(() => this.warmPrs(p, true)) : this.prsReading;
    if (!force && this.prsFor === p.name && Date.now() - this.prsAt < FRESH_MS) return Promise.resolve();
    this.prsFor = p.name;
    // The minute runs from when the read ends, failed or not: the redraw after it never reads again at once.
    const reading = this.reviewByRepo(p, false, () => undefined)
      .then(() => undefined, () => undefined)
      .finally(() => { this.prsAt = Date.now(); this.prsReading = undefined; void this.redrawSessions(); });
    this.prsReading = reading;
    return reading;
  }

  /** After a merge: the lists again, so the chip that was Ready says Merged. */
  async prsChanged(): Promise<void> {
    const p = await this.project().catch(() => null);
    if (p) await this.warmPrs(p, true);
  }

  /** Every PR Review's last read holds, by its URL. */
  private prIndex(): Map<string, PrFact> {
    return new Map(prFacts([...this.prsSettled.values()]).map((f) => [f.url.toLowerCase(), f]));
  }

  /** The command palette's project menu: the same rows as the panel's. */
  async pick(): Promise<void> {
    const { rows, picked, linearError } = await this.menu();
    const items = rows.map((r) => ({ label: `${r.current ? '$(check) ' : ''}${r.label}`, description: r.found ? `${r.detail} · found from this folder` : r.detail, pick: r.pick }));
    if (picked) items.push({ label: 'Use detection again', description: 'the project found from this folder', pick: '' });
    const choice = await vscode.window.showQuickPick(items, { placeHolder: linearError ? `Linear projects could not be read: ${linearError}` : 'Show which project in the Project sidebar?' });
    if (choice) await this.pickByName(choice.pick);
  }

  refresh(projectChanged = false): void {
    this.tickets = undefined;
    this.detected = undefined;
    // Tickets and pull requests read are the shown project's; a switch must not keep the last one's.
    if (projectChanged) { this.ticketsSeen = []; this.ticketsRead = undefined; this.prsEpoch++; this.reviewSeen = undefined; this.prsFor = undefined; this.prsSettled.clear(); }
    this.prsAt = 0;
    this.view.refresh();
    this.board.refresh();
    this.overview.refresh();
  }
}

let activeController: ProjectPanelController | undefined;

/** Send to background closes the tab, and a tab was what kept a session of another project (or of none) in
 *  this window's list (owner, 2026-12-14: "it doesn't show up on the side"). The window remembers it instead.
 *  @public loaded with require('./projectPanel.vscode') in extension.ts, which knip cannot see */
export async function rememberSentHere(context: vscode.ExtensionContext, sessionId: string): Promise<void> {
  const ids = context.workspaceState.get<string[]>(SENT_HERE_KEY, []).filter((id) => id !== sessionId);
  await context.workspaceState.update(SENT_HERE_KEY, [...ids, sessionId].slice(-200));
}

/** Show a session the way ⌘K's Enter does: its card selected in the sidebar, and its tab forward where one can be. */
export function showSession(sessionId: string, host: string | undefined): Promise<void> | void {
  if (!activeController) { void vscode.window.showWarningMessage('Open the AGI panel to see sessions the Lead opens.'); return; }
  return activeController.show(sessionId, host);
}

/** Called by extension.ts when a session-stream fact changed the store; the
 *  Sessions tab redraws from memory (no subprocess).
 *  @public loaded with require('./projectPanel.vscode') in extension.ts, which knip cannot see */
export function notifyProjectPanelSessionUpdate(): void {
  const controller = activeController;
  if (!controller) return;
  void controller.redrawSessions();
}

/** @public loaded with require('./projectPanel.vscode') in extension.ts, which knip cannot see */
export function registerProjectPanel(context: vscode.ExtensionContext): void {
  const controller = new ProjectPanelController(context);
  activeController = controller;
  syncOverviewPlace(context);
  context.subscriptions.push({ dispose: () => { if (activeController === controller) activeController = undefined; } });
  // A recording still running when the window goes away ends without being transcribed.
  context.subscriptions.push({ dispose: () => dictation.cancel() });
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(VIEW_ID, controller.view, {
    webviewOptions: { retainContextWhenHidden: true },
  }));
  controller.view.dock.register(context);
  // The right sidebar's view (formerly Active Terminal): its id keeps where you put it.
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(OVERVIEW_VIEW_ID, controller.overview, {
    webviewOptions: { retainContextWhenHidden: true },
  }));
  controller.overview.dock.register(context);
  // Auto's notifications need the Lead's mode before any panel shows; the Lead registers after this.
  setTimeout(() => { void controller.noticeOwnerAsks(); }, 0);
  const atStart = frontTerminal();
  controller.history.front(atStart ? terminals.getByTerminal(atStart)?.sessionId || undefined : undefined, Date.now());
  context.subscriptions.push(
    vscode.commands.registerCommand('agents.project.refresh', () => controller.refresh()),
    vscode.commands.registerCommand('agents.sessions.open', () => controller.openBoard()),
    // A Sessions tab open when the window closed comes back with it.
    vscode.window.registerWebviewPanelSerializer(BOARD_VIEW, { deserializeWebviewPanel: async (tab) => controller.adoptBoard(tab) }),
    vscode.commands.registerCommand('agents.project.settings', () => controller.view.open('settings')),
    vscode.commands.registerCommand('agents.project.tab', (tab: unknown) => (TABS as readonly unknown[]).includes(tab) ? controller.view.open(tab as TabId) : undefined),
    // VS Code's row: one button per tab, drawn pressed (.on) or with an ask (.asks) by its
    // context keys, since an extension's button cannot toggle (HEADER_TAB_COMMANDS).
    ...HEADER_TAB_COMMANDS.map(([id, tab]) => vscode.commands.registerCommand(id, () => controller.view.open(tab))),
    vscode.commands.registerCommand('agents.project.search', () => controller.view.page('find')),
    vscode.commands.registerCommand('agents.project.sortMenu', () => controller.view.page('menu')),
    vscode.commands.registerCommand('agents.project.pick', () => controller.pick().catch((e) => {
      void vscode.window.showErrorMessage(`Could not list projects: ${errorText(e)}`);
    })),
    // Internal: the session panel's ticket tile opens the ticket here.
    vscode.commands.registerCommand('agents.searchSessions', () => controller.view.openPalette()),
    vscode.commands.registerCommand('agents.nextNeedsYou', () => controller.nextNeedsYou()),
    // ⌘S over a browser tab (src/core/pageFocus.ts); the keybindings pick the bar.
    vscode.commands.registerCommand('agents.project.hideForPage', async (bar: unknown) => {
      if (!isPanelBar(bar)) return;
      await vscode.commands.executeCommand('setContext', HIDDEN_FOR_KEY, bar);
      await vscode.commands.executeCommand(hideCommand(bar));
    }),
    // ⌘D shows the Overview without taking focus from the agent; closing it is the bar's own command (package.json).
    vscode.commands.registerCommand('agents.overview.show', async () => {
      const top = overviewOnTop(context);
      if ((top ? controller.view : controller.overview).dock.revealSidebar()) return;
      await vscode.commands.executeCommand(overviewContainer(top));
      await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
    }),
    vscode.commands.registerCommand('agents.project.showForPage', async (bar: unknown) => {
      if (!isPanelBar(bar)) return;
      await vscode.commands.executeCommand('setContext', HIDDEN_FOR_KEY, undefined);
      for (const id of showCommands(bar)) await vscode.commands.executeCommand(id);
    }),
    // The list follows the tab in front: switching tabs moves its selection (owner video,
    // 2026-10-12), on either tab event, never with a flash (PHNX-4387).
    // A tab with no session yet (a new agent, a shell) still moves THIS TAB and the sidebar.
    onDidChangeFrontTab((t) => {
      const id = t ? terminals.getByTerminal(t)?.sessionId : undefined;
      // A tab coming forward ends a sidebar list peek: the Overview shows that tab.
      controller.unpeek('panel');
      controller.unpeek('lead');
      controller.history.front(id || undefined, Date.now());
      followFrontTerminal();
      void controller.redrawSessions().then(() => { if (id) controller.view.reveal(id, false); });
    }),
    onDidChangePagePanel((url) => controller.overview.beside(url)),
    vscode.commands.registerCommand('agents.project.openTicket', (id: unknown) => typeof id === 'string' && id ? controller.view.openTicketTab(id) : undefined),
    // Internal: the Lead talks to the project this panel shows (src/vscode/lead.vscode.ts).
    vscode.commands.registerCommand('agents.project.current', async () => (await controller.project())?.name),
  );
}

/** The panel's webview document; exported for the script syntax test. */
/** Home's name, where the Sessions | Artifacts switch was: one page (owner, 2026-12-04). */
const BOARD_TITLE = '<span class="htitle"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 7.5 8 3l5.5 4.5V13a.5.5 0 0 1-.5.5H9.5V10h-3v3.5H3a.5.5 0 0 1-.5-.5z"/></svg>Home</span>';
/** Grid or Columns, and the keyboard sheet. */
const BOARD_TOOLS = '<span class="bview" role="group" aria-label="Layout">'
  + '<button data-layout="grid" aria-pressed="true" title="Grid" aria-label="Grid"><svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg></button>'
  + '<button data-layout="cols" aria-pressed="false" title="Columns" aria-label="Columns"><svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="3.2" height="11" rx="1"/><rect x="6.9" y="2.5" width="3.2" height="7.5" rx="1"/><rect x="11.3" y="2.5" width="2.2" height="5" rx="1"/></svg></button></span>'
  + '<button class="bkeys" data-keys title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">?</button>';
/** What the keys do on the Sessions tab, in the sheet ? opens. */
const BOARD_KEYS: [string, string][] = [['J K', 'Next or previous session'], ['N', 'Next one that needs you'], ['Space', 'Peek at it'], ['Enter', 'Go to it'], ['R', 'Reply'], ['1 to 9', 'Pick one of its answers'], ['/ or ⌘F', 'Filter'], ['Esc', 'Close the peek, clear the filter'], ['?', 'This sheet']];
const BOARD_OVERLAYS = '<aside class="bpeek" aria-label="Session details" aria-hidden="true"></aside>'
  + '<div class="bkeysheet" hidden><div class="mb" role="dialog" aria-label="Keyboard shortcuts"><h3>Keyboard</h3><table>'
  + BOARD_KEYS.map(([k, what]) => `<tr><td>${k.split(' ').map((w) => (w === 'to' || w === 'or' ? w : `<kbd>${w}</kbd>`)).join(' ')}</td><td>${what}</td></tr>`).join('')
  + '</table></div></div>';

export function shell(cspSource: string, logoCss = '', kind: 'panel' | 'board' | 'overview' = 'panel'): string {
  const board = kind === 'board';
  const n = getNonce();
  return /* html */ `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy"
  content="default-src 'none'; img-src ${cspSource} data:; media-src ${cspSource}; connect-src ${cspSource}; style-src ${cspSource} 'unsafe-inline'; script-src 'nonce-${n}';" />
<style>
${RUSH_THEME_CSS}  :root { --slot-star: 22px; --slot-age: 24px; --slot-dot: 11px; }
  body { margin: 0; font-family: var(--vscode-font-family); font-size: 12px; color: var(--r-text);
    background: var(--vscode-sideBar-background); background-image: radial-gradient(130% 55% at 72% 0%, var(--r-sky), transparent 70%); }
  body.loading main { opacity: 0.55; }
  section { padding: 8px 0; border-bottom: 1px solid var(--r-edge); }
  section:last-child { border-bottom: none; }
  ul { list-style: none; margin: 0; padding: 0; }
  a { color: inherit; text-decoration: none; }
  .head { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .title { font-weight: 600; font-size: 15px; flex: 1; }
  .label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.18em; color: var(--r-caption); flex: 1; }
  .t { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--r-text); }
  .n { color: var(--r-faint); font-variant-numeric: tabular-nums; font-family: var(--vscode-editor-font-family); font-size: 11px; }
  .sub { color: var(--r-caption); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ms { margin-top: 8px; } .ms .t { flex: 1; }
  .ic { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .srow { display: grid; grid-template-columns: minmax(0,1fr) 18px; gap: 2px 8px; width: 100%; text-align: left; padding: 7px 6px; margin: 1px 0; border: none; border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; }
  .srow:hover { background: var(--r-glass-hover); } .srow.sel { background: var(--r-glass-hover); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-gold-line) 55%, transparent); }
  .srow:focus-visible, a:focus-visible, summary:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .mark { grid-column: 2; grid-row: 1 / span 2; width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid currentColor; display: grid; place-items: center; font-size: 10px; font-weight: 700; margin-top: 1px; color: var(--r-faint); }
  @keyframes spin { to { transform: rotate(360deg); } }
  .quiet summary, details summary { cursor: pointer; padding: 6px 2px 2px; color: var(--r-caption); font-size: 11.5px; }
  details > summary { list-style: revert; }
  .pri { display: inline-flex; align-items: flex-end; gap: 1.5px; width: 12px; height: 11px; flex: none; margin-top: 3px; }
  .pri i { display: block; width: 2.5px; border-radius: 1px; background: var(--r-edge); }
  .pri i.on { background: var(--r-faint); }
  .pri.p1 i.on { background: var(--r-bad); } .pri.p2 i.on { background: var(--r-warn); } .pri.p3 i.on { background: var(--r-caption); }
  .trow, .prow { display: grid; grid-template-columns: auto minmax(0,1fr) auto; gap: 8px; padding: 5px 4px; border-radius: 6px; }
  .prli { display: flex; align-items: center; gap: 4px; }
  /* People: GitHub avatars on PRs, colored initials (or the agent's logo) on issues. */
  .pav { width: 18px; height: 18px; border-radius: 50%; flex: none; align-self: center; }
  .trow, .prow { align-items: center; }
  .who { display: inline-flex; align-items: center; gap: 2px; margin-left: auto; flex: none; }
  .iav { width: 18px; height: 18px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 8.5px; font-weight: 700; color: var(--r-on-av); flex: none; box-sizing: border-box; }
  body.vscode-high-contrast .iav, body.vscode-high-contrast-light .iav { border: 1px solid var(--r-edge); }
  .iav.av0 { background: var(--r-av0); } .iav.av1 { background: var(--r-av1); } .iav.av2 { background: var(--r-av2); }
  .iav.av3 { background: var(--r-av3); } .iav.av4 { background: var(--r-av4); } .iav.av5 { background: var(--r-av5); }
  .iav.agent { background: var(--r-glass); border: 1px solid var(--r-edge); }
  .iav.agent .hx { width: 12px; height: 12px; }
  .prli { gap: 6px; padding-left: 2px; }
  .prli .prow { flex: 1; min-width: 0; display: block; padding: 5px 2px; }
  /* The row's ↗: shown on hover, opens the PR as a tab. */
  .pro { flex: none; display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 6px; color: var(--r-caption); opacity: 0; }
  .prli:hover .pro, .pro:focus-visible { opacity: 1; }
  .pro:hover { background: var(--r-glass-hover); color: var(--r-text); }
  .pro svg { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  /* A PR row ends in one ring, as in the AGI Menu (owner, 2026-10-27 12:07 PM): the verdict is a mark,
     its word sits on the meta line, and only a ready PR's ring is a button. */
  .pring { flex: none; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: none; display: inline-flex; align-items: center; justify-content: center; font: inherit; }
  .pring svg { width: 20px; height: 20px; display: block; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }
  .pring .trk { stroke: var(--r-edge); } .pring .arc { stroke: currentColor; stroke-dasharray: 53.4 53.4; transform: rotate(-90deg); transform-origin: 10px 10px; }
  .pring .mk { stroke: currentColor; } .pring .dot { fill: currentColor; stroke: none; } .pring .mrg, .pring .und { display: none; } .pring .mrg circle { fill: none; }
  button.pring:not(.v-bad) :is(.bang, .dot) { display: none; } button.pring.v-bad .chk { display: none; }
  .v-ok { color: var(--r-ok); } .v-bad { color: var(--r-bad); } .v-run { color: var(--r-warn); } .v-quiet { color: var(--r-faint); } .v-merged { color: var(--r-merged); }
  .pring.v-run .arc { stroke-dasharray: 14 40; animation: spin 1s linear infinite; } .pring.v-quiet .arc { stroke: none; }
  button.pring { cursor: pointer; } button.pring:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
  button.pring.v-ok:is(:hover, :focus-visible):not(.armed):not(.merging) { background: var(--r-ok); color: var(--r-on-av); }
  button.pring.v-ok:is(:hover, :focus-visible):not(.armed):not(.merging) .chk { display: none; } button.pring.v-ok:is(:hover, :focus-visible):not(.armed):not(.merging) .mrg { display: inline; }
  button.pring:is(:hover, :focus-visible):not(.armed):not(.merging) .trk, button.pring:is(:hover, :focus-visible):not(.armed):not(.merging) .arc { stroke: none; }
  /* Undo: the ring drains for 5 s; under the pointer its center is ✕, and a click stops the merge. */
  .pring.armed:is(:hover, :focus-visible) .chk { display: none; } .pring.armed:is(:hover, :focus-visible) .und { display: inline; }
  .pring.merging { pointer-events: none; } .pring.merging .chk { display: none; } .pring.merging .arc { stroke-dasharray: 14 40; animation: spin .7s linear infinite; }
  .pring.v-merged { background: var(--r-merged); color: var(--r-on-av); animation: pop .35s ease-out; } .pring.v-merged .trk, .pring.v-merged .arc { stroke: none; }
  @keyframes pop { 0% { transform: scale(.7); } 60% { transform: scale(1.15); } 100% { transform: scale(1); } }
  /* Fix: the agent's logo beside a red ring, on the row's hover; one click starts it on the PR. */
  .prfix { flex: none; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: none; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; }
  .prli:hover .prfix, .prfix:focus-visible, .prfix[disabled] { opacity: 1; } .prfix:hover { background: var(--r-glass-hover); } .prfix .hx { width: 15px; height: 15px; } .prfix[disabled] { animation: breathe 1.2s ease-in-out infinite; cursor: default; }
  .rgrp .head { margin-bottom: 2px; } .rgrp.g-ready .label { color: var(--r-ok); } .rgrp.g-fail .label { color: var(--r-bad); }
  .trow:hover, .prow:hover { background: var(--r-glass-hover); }
  .tm { display: grid; min-width: 0; gap: 1px; }
  .ring { width: 14px; height: 14px; flex: none; margin-top: 1px; display: inline-block; }
  .ring svg { width: 14px; height: 14px; display: block; fill: none; stroke-width: 2; }
  .ring .trk { stroke: var(--r-edge); }
  .ring .arc { stroke: var(--r-warn); stroke-dasharray: 14 40; transform-origin: 9px 9px; stroke-linecap: round; animation: spin 1s linear infinite; }
  .r-ok .arc { stroke: var(--r-ok); stroke-dasharray: 50 0; animation: none; } .r-ok .chk { stroke: var(--r-ok); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .r-bad .arc { stroke: var(--r-bad); stroke-dasharray: 50 0; animation: none; }
  .r-draft .arc { stroke: var(--r-faint); stroke-dasharray: 3 3; animation: none; }
  .r-none .arc { stroke: transparent; animation: none; }
  .rmeta { display: inline-flex; align-items: center; gap: 4px; color: var(--r-caption); font-size: 11px; font-family: var(--vscode-editor-font-family); }
  .warn { color: var(--r-warn); padding: 6px 0; }
  .err { color: var(--r-bad); white-space: pre-wrap; overflow-wrap: anywhere; padding: 8px 0; }
  .empty { color: var(--r-caption); padding: 8px 0; }
  .empty a { color: var(--vscode-textLink-foreground); }
  html, body { height: 100%; }
  body { display: flex; flex-direction: column; padding: 0; }
  /* VS Code's row carries the tabs, ⚙ and ⋯ (owner, 2026-11-05 2:21 AM); the page's only header is
     the filter field, while Review or Issues is filtered (⌘K or 🔍), and nothing otherwise. */
  .frow { display: flex; align-items: center; padding: 4px 8px 4px 10px; border-bottom: 1px solid var(--r-edge); flex: none; min-width: 0; } .frow[hidden] { display: none; }
  .tday { margin-left: 4px; font-size: 10.5px; flex: none; }
  .reading, .quiet { font-size: 11.5px; color: var(--r-caption); padding: 6px 2px; }
  /* One header row: the goal, then the tabs as icons and their controls (owner video,
     2026-10-18 8:59 PM); the project's name is the view's title. */
  .gmenu-pop { position: fixed; left: 8px; right: auto; top: 34px; min-width: 250px; max-width: calc(100vw - 16px); }
  .menu .mn { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .menu .mm { flex: none; font-family: var(--r-mono); font-size: 10px; color: var(--r-faint); } .menu .hx { width: 14px; height: 14px; flex: none; }
  .tpick { position: relative; display: inline-flex; } .tcar { opacity: 0; width: 14px; height: 22px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--r-caption); font-size: 9px; cursor: pointer; margin: 0 2px 0 -2px; }
  .tli:hover .tcar, .tcar[aria-expanded="true"] { opacity: 1; } .tcar:hover { background: var(--r-glass-hover); color: var(--r-text); }
  main { padding: 2px 8px 12px; overflow: auto; flex: 1; min-height: 0; }
  /* Sessions: outlined cards, compact until hovered or selected (AGENTS.md Design). */
  .shead { display: flex; align-items: center; gap: 8px; margin: 8px 2px 4px; position: relative; }
  .hfind { flex: 1; min-width: 0; position: relative; display: flex; align-items: center; }
  .hfind svg { position: absolute; left: 7px; width: 12px; height: 12px; fill: none; stroke: var(--r-faint); stroke-width: 1.5; pointer-events: none; }
  .hfind input { width: 100%; box-sizing: border-box; height: 24px; padding: 0 9px 0 24px; border-radius: 7px; border: 1px solid var(--r-edge); background: var(--r-glass); color: var(--r-text); font: inherit; font-size: 12px; outline: none; }
  .hfind input:focus { border-color: var(--vscode-focusBorder); }
  .nofind { margin: 10px 6px; color: var(--r-faint); font-size: 11.5px; }
  .more-drafts { display: block; margin: 6px 4px; padding: 2px 6px; border: 0; border-radius: 5px; background: none; color: var(--r-faint); font: inherit; font-size: 11.5px; cursor: pointer; } .more-drafts:hover { color: var(--r-text); background: var(--r-glass-hover); }
  .icon { width: 24px; height: 22px; display: grid; place-items: center; border-radius: 5px; border: 1px solid transparent; background: none; color: var(--r-caption); cursor: pointer; padding: 0; flex: none; }
  .icon[disabled] { opacity: .3; cursor: default; pointer-events: none; }
  .icon:hover, .icon[aria-expanded="true"] { background: var(--r-glass-hover); border-color: var(--r-edge); color: var(--r-text); }
  .icon .ic { width: 14px; height: 14px; }
  .lbar { display: flex; align-items: center; gap: 6px; margin: 4px 2px 6px; font-size: 11.5px; color: var(--r-caption); }
  .lbar .vq { display: inline-flex; border: 1px solid var(--r-edge); border-radius: 7px; overflow: hidden; flex: none; }
  .lbar .vq button { display: inline-flex; align-items: center; justify-content: center; color: var(--r-caption); background: none; border: 0; padding: 4px 6px; cursor: pointer; line-height: 0; }
  .lbar .vq button + button { border-left: 1px solid var(--r-edge); }
  .lbar svg { width: 14px; height: 12px; display: block; }
  .lbar .vq button[aria-pressed="true"] { background: var(--r-glass-hover); color: var(--r-text); }
  .lbar .vq button:hover, .lbar .lsb:hover { color: var(--r-text); }
  .lbar .vw { color: var(--r-text-2); white-space: nowrap; }
  .lbar .lsort { position: relative; margin-left: auto; }
  .lbar .lsb { display: inline-flex; align-items: center; gap: 3px; font: inherit; color: var(--r-caption); background: none; border: 0; padding: 3px 4px; border-radius: 5px; cursor: pointer; white-space: nowrap; }
  .lbar .lsb .car { font-size: 9px; } .lbar .menu { min-width: 130px; }
  .menu { position: absolute; right: 0; top: 26px; z-index: 5; min-width: 176px; padding: 5px; border-radius: 9px; border: 1px solid var(--r-edge); background: var(--vscode-menu-background, var(--vscode-sideBar-background)); box-shadow: 0 10px 28px rgba(0,0,0,.28); }
  .menu .sec { font-size: 11px; color: var(--r-faint); padding: 6px 8px 2px; }
  .menu button { display: flex; gap: 8px; align-items: center; width: 100%; border: 0; background: none; color: var(--r-text); font: inherit; font-size: 12px; padding: 4px 8px; border-radius: 5px; cursor: pointer; text-align: left; }
  .menu button:hover { background: var(--r-glass-hover); }
  .menu .ck { width: 12px; } .menu .mi { width: 13px; height: 13px; fill: none; stroke: var(--r-caption); stroke-width: 1.4; }
  .menu hr { border: 0; border-top: 1px solid var(--r-edge); margin: 4px 2px; }
  .pinned { margin: 6px 0 10px; padding: 2px 5px 6px; border-radius: 9px; background: var(--r-warn-tint); }
  .pinned .ph { font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; color: var(--r-warn); padding: 5px 4px 4px; }
  .pinned.now { background: var(--r-bad-tint); } .pinned.now .ph { color: var(--r-bad); }
  .grp { margin-top: 8px; padding-bottom: 12px; }
  /* A divider sits 12px from the card above and 12px from the next header's icon (4px inside its box); none after the last group shown (owner, 2026-12-11). */
  .grp:not([hidden]) ~ .grp { margin-top: 0; } .grp.closed { padding-bottom: 4px; }
  .grp:not(:has(~ .grp:not([hidden]))) { border-bottom: none; } .grp[hidden] { display: none !important; }
  .gh { display: flex; align-items: center; gap: 7px; padding: 2px 4px; border-radius: 6px; cursor: pointer; user-select: none; position: relative; }
  .gh .menu { top: 24px; cursor: default; }
  .gh:hover { background: var(--r-glass-hover); }
  .gh .gmv { margin-left: auto; display: flex; gap: 2px; opacity: 0; }
  .gh:is(:hover, :focus-within) .gmv { opacity: 1; }
  .grp:first-of-type .gh [data-move="up"], .grp:last-of-type .gh [data-move="down"] { visibility: hidden; }
  .gh .car { width: 10px; color: var(--r-faint); font-size: 10px; transition: transform .15s; } .grp.closed .car { transform: rotate(-90deg); }
  .gi-box { width: 20px; height: 20px; display: grid; place-items: center; flex: none; }
  .gi-topic { width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; font: 700 9px/1 var(--vscode-font-family); color: #fff; }
  .gi-topic.tp0 { background: #8a5a14; } .gi-topic.tp1 { background: #2f6f8f; } .gi-topic.tp2 { background: #6a4c9c; }
  .gi-topic.tp3 { background: #2f7d4f; } .gi-topic.tp4 { background: #a3402e; } .gi-topic.tp5 { background: #4f5b66; }
  .appic { width: 20px; height: 20px; display: block; }
  .gi { width: 14px; height: 14px; fill: none; stroke: var(--r-caption); stroke-width: 1.4; }
  .gname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; } .gname b { font-weight: 600; } .gs { color: var(--r-faint); font-size: 11px; }
  .gact { margin-left: auto; font: inherit; font-size: 10.5px; border: 1px solid var(--r-edge); background: none; color: var(--r-caption); border-radius: 5px; padding: 0 7px; cursor: pointer; }
  .gact:hover { color: var(--r-text); border-color: var(--r-faint); }
  .items, .flat { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; margin-top: 2px; } .pinned .card + .card { margin-top: 4px; }
  .card { display: block; min-width: 0; color: inherit; cursor: pointer; transition: background .12s, border-color .12s; }
  .card:hover, .card:focus-visible { background: var(--r-glass-hover); border-color: var(--r-faint); outline: none; }
  /* Selected is its own look, not hover's: a gold rail inside the left edge. */
  /* Selected: the hover's tone with a faint gold outline all the way round, no side rail (owner, 2026-12-12 1:57 AM). */
  .card.sel { background: var(--r-glass-hover); border-color: color-mix(in srgb, var(--r-gold-line) 55%, transparent); }
  /* The overview: the front tab's card at the right sidebar's full height (owner, 2026-12-11 4:30 AM).
     Title row, its ask, then recap and steps scrolling inside, what it made in one row that
     scrolls sideways, and the reply box at the bottom. Settings' preview draws it 340 px tall. */
  body.overview .frow, body.overview .sctl { display: none !important; }
  body.overview main { padding: 6px 8px 8px; display: flex; flex-direction: column; }
  .front-pin { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  /* The Overview's row above its card (overviewNav): ‹ back, Next naming where it goes, how many need you. */
  .ov-nav { display: flex; align-items: center; gap: 4px; flex: none; margin: 4px 0 6px; min-width: 0; }
  .ov-nav button { font: inherit; color: var(--r-text); background: none; border: 1px solid var(--r-edge); border-radius: 7px; cursor: pointer; height: 24px; }
  .ov-nav button:hover:not(:disabled) { background: var(--r-glass-hover); }
  .ov-back { width: 24px; padding: 0; flex: none; font-size: 15px; line-height: 1; color: var(--r-caption); }
  .ov-peek .ov-k { color: var(--r-caption); padding: 0 4px; }
  .ov-unpeek { flex: 1; min-width: 0; padding: 0 8px; text-align: left; color: var(--r-caption); }
  .ov-next { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0 8px; text-align: left; }
  .ov-next:disabled { color: var(--r-caption); cursor: default; justify-content: center; }
  .ov-next .ov-k { color: var(--r-caption); flex: none; } .ov-next .hx { width: 14px; height: 14px; flex: none; border-radius: 3px; }
  .ov-next .ov-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ov-next .ov-why { flex: none; color: var(--r-caption); font-size: 11px; }
  .ov-nav button:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
  .ov-next[data-move="1"] .ov-why { color: var(--vscode-errorForeground, #f14c4c); }
  .ov-next .ov-ar { flex: none; color: var(--r-caption); font-size: 15px; line-height: 1; }
  .ov-n { flex: none; font-size: 11px; color: var(--r-caption); padding: 0 2px; white-space: nowrap; }
  .card.front { cursor: default; height: 340px; box-sizing: border-box; display: flex; flex-direction: column; }
  .front-pin .card.front { flex: 1; height: auto; min-height: 240px; margin: 0; }
  /* At the top of the AGI panel (Settings › Overview): the card hugs what it shows, its scrolling part capped, the list under it. */
  .front-pin.top { flex: none; margin-bottom: 6px; } .front-pin.top .card.front { flex: none; min-height: 0; }
  .front-pin.top .fc-scroll { flex: none; max-height: 38vh; }
  /* Dragged to a height (data-fch), the card keeps it for every session and its history fills what is left, scrolling. */
  html[data-fch] .front-pin.top .card.front { height: var(--fc-h); max-height: max(220px, calc(100vh - 80px)); } html[data-fch] .front-pin.top .fc-scroll { flex: 1; max-height: none; }
  .fc-grip { height: 10px; margin: 1px 0 0; display: grid; place-items: center; cursor: ns-resize; touch-action: none; }
  .fc-grip::before { content: ''; width: 32px; height: 3px; border-radius: 3px; background: var(--r-edge); }
  .fc-grip:hover::before { background: var(--r-gold-line); }
  .card.front.st-asks:hover, .card.front.st-stuck:hover, .card.front.st-blocked:hover, .card.front.st-working:hover, .card.front.st-waiting:hover, .card.front.st-idle:hover, .card.front.st-review:hover { filter: none; }
  .card.front > .top { height: auto; min-height: 20px; align-items: flex-start; flex: none; }
  .card.front > .top .hx { margin-top: 1px; }
  /* Everything after the title centres on its first 17 px line, so the dot, ☆, the age and the icons line up (owner, 2026-12-09 4:01 PM). */
  .card.front > .top > :is(.rt, .cpw) { height: 17px; margin-top: 0; align-items: center; } .card.front > .top .age { line-height: 17px; } .card.front > .top :is(.rt, .cpw) .act { width: 22px; height: 22px; margin-block: -2.5px; }
  .card.front > .top .ttl { line-height: 17px; white-space: normal; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .card.front .ttl.cp { cursor: copy; border-radius: 4px; } .card.front .ttl.cp:hover { background: var(--r-glass-hover); }
  /* A renamable title hugs its words, so the rest of the row still selects the card. */
  .card .top .ttl.rn { flex: 0 1 auto; margin-right: auto; cursor: text; border-radius: 4px; } .card .ttl.rn:hover { background: var(--r-glass-hover); }
  .card .top .ttl.rn:has(input) { flex: 1; }
  /* A dragged card, and the topic section it would land in (owner video, 2026-11-24 5:00 PM). */
  .card.dragging { opacity: .4; }
  .grp.drop { outline: 1px dashed var(--r-gold-line); outline-offset: 2px; border-radius: 8px; }
  .grp.drop > .gh::after { content: 'Move here'; margin-left: auto; font-size: 10.5px; font-weight: 500; color: var(--r-gold-line); }
  .gneed { margin-left: 6px; font-size: 10.5px; font-weight: 500; color: var(--r-warn); }
  .card.front .fc-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  /* The ask and the prompt give way before the timeline's floor does, so nothing spills over Made or the reply box. */
  .fc-lead { flex: 0 1 auto; min-height: 0; max-height: 60%; overflow-y: auto; scrollbar-width: thin; }
  /* The recap or what you asked, and your pictures, stay put; what the card's height leaves scrolls: the timeline. */
  .card.front .fc-body > .fc-latest { flex: 0 1 auto; min-height: 0; max-height: 30%; overflow-y: auto; scrollbar-width: thin; }
  /* At the top of the AGI panel the card hugs its content, so a percentage cap has nothing to measure against: cap by the viewport (after the rules above, which it overrides). */
  .front-pin.top .fc-body > .fc-lead, .front-pin.top .fc-body > .fc-latest { max-height: 24vh; }
  /* The timeline keeps a few lines however long the ask and recap above it are. */
  .card.front .fc-body > .fc-scroll { min-height: 64px; }
  .fc-scroll { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: thin; display: flex; flex-direction: column; }
  .card.front .fc-act { flex: none; }
  .card.front .fc-made, .card.front .fc-reply { flex: none; }
  .card.front .fc-bar { flex: none; } .fc-bar:empty { display: none; }
  .seek { margin: 6px 0 8px; }
  .seek-bars { display: flex; align-items: flex-end; gap: 2px; height: 34px; border-bottom: 1px solid var(--r-edge); }
  .seek-bar { flex: 1; height: 100%; display: flex; align-items: flex-end; min-width: 3px; }
  .seek-bar i { display: block; width: 100%; background: var(--r-bar); border-radius: 1.5px 1.5px 0 0; }
  .seek-bar.bad i { box-shadow: inset 0 -3px 0 var(--r-bad); }
  .seek-bar:hover i { background: var(--r-bar-hi); }
  .seek-gap { flex: 3; align-self: stretch; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 8.5px; line-height: 1.1; color: var(--r-caption); border-left: 1px dashed var(--r-edge); border-right: 1px dashed var(--r-edge); }
  .seek-marks { position: relative; height: 27px; }
  .seek-mk { position: absolute; top: 2px; transform: translateX(-50%); box-sizing: border-box; width: 12px; height: 12px; border-radius: 50%; font-family: var(--r-mono); font-size: 7.5px; font-weight: 700; line-height: 10px; text-align: center; color: var(--r-text); background: var(--r-mark); border: 1px solid var(--r-text-2); }
  .seek-mk.low { top: 15px; }
  .seek-mk.sub { border-color: var(--r-caption); color: var(--r-text-2); border-radius: 2px; }
  .seek-mk.ask { border-color: var(--r-warn); color: var(--r-warn); }
  .seek-axis { display: flex; justify-content: space-between; font-family: var(--r-mono); font-size: 9.5px; color: var(--r-caption); }
  .seek-hint { font-family: var(--r-sans); color: var(--r-faint); }
  /* The title row says the state in words (approved prototype, 2026-12-07): a breathing dot while it works, Asks, ✓ Done. */
  .card.front.st-asks:not(.u-high):not(.u-urgent) > .top .age.wait { color: var(--r-warn); }
  .fc-doing i { animation: heartbeat 1.4s ease-in-out infinite; }
  /* What it does now and the tool it runs, or its latest words, under the timeline. */
  .fc-doing { margin-top: 6px; display: flex; align-items: baseline; gap: 6px; font-size: 12.5px; color: var(--r-text); }
  .fc-doing i { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--r-ok); transform: translateY(-1px); }
  .fc-doing span { min-width: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .fc-tool { margin-top: 1px; padding-left: 12px; font-family: var(--vscode-editor-font-family); font-size: 10.5px; color: var(--r-caption); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* The recap: two lines, no label, its age on hover. */
  .fc-recap { margin-top: 6px; font-size: 12px; line-height: 1.4; color: var(--r-text-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .fc-recap.stale { color: var(--r-faint); }
  .fc-goal { margin-top: 5px; display: flex; gap: 4px; min-width: 0; font-size: 11px; color: var(--r-caption); cursor: default; white-space: nowrap; }
  .fc-goal .next { min-width: 0; overflow: hidden; text-overflow: ellipsis; } .fc-goal .left { flex: none; } .fc-goal .gm { color: var(--r-ok); }
  .card.front .ask, .card.front .line.said { margin-top: 6px; }
  .fc-made, .fc-act { margin-top: 7px; }
  /* Settings › Hover a card › Grow: a listed card's newest lines and chips, shown in place at once
     while the pointer rests on it, pushing the cards below down; no animation either way. */
  main .card > .gx { display: none; } main .card.gopen > .gx { display: block; }
  .card > .gx > .fc-act { margin-top: 5px; } .card > .gx > .cstrip { margin-top: 6px; }
  .fc-made.fc-strip { display: flex; align-items: center; gap: 8px; min-width: 0; } .fc-made.fc-strip:empty { display: none; }
  .card .fc-strip > .cstrip { flex: 1; min-width: 0; margin-top: 0; }
  .card .fc-made .cstrip, .card .fc-made .thumbs { margin-top: 0; } .fc-made .thumbs { margin-top: 4px; }
  .fc-act ol, .bsteps { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; }
  .bsteps { margin-top: 6px; }
  :is(.fc-act, .bsteps) li { display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 6px; font-size: 11.5px; line-height: 1.35; color: var(--r-text-2); }
  /* The pinned card's timeline: a mark (› yours, ★ important, ? an ask, · the rest), its words, and
     its age at the right edge, seen on hover in a slot that is always there; a hairline above, no heading. */
  .fc-act { padding-top: 6px; border-top: 1px solid var(--r-edge); }
  .fc-act li { grid-template-columns: 12px minmax(0, 1fr) 22px; gap: 4px; border-radius: 4px; }
  .fc-act li .ag { padding-top: 1px; text-align: right; font-family: var(--vscode-editor-font-family); font-size: 10px; color: var(--r-faint); white-space: nowrap; visibility: hidden; }
  .fc-act li:hover .ag { visibility: visible; } .fc-act li:hover { background: var(--r-glass-hover); }
  .fc-act li .w { font-size: 10px; text-align: center; color: var(--r-faint); }
  .fc-act li.you .fc-at { color: var(--r-text); } .fc-act li.you .w { color: var(--r-info); }
  .fc-act li.imp .fc-at { font-weight: 600; color: var(--r-text); } .fc-act li.imp .w { color: var(--r-need); }
  .fc-act li.ask .fc-at { color: var(--r-text); } .fc-act li.ask .w { color: var(--r-warn); font-weight: 700; }
  .fc-act li.asked .fc-at { color: var(--r-faint); } .fc-act li.asked s { text-decoration-color: var(--r-edge-hi, var(--r-edge)); }
  :is(.fc-act, .bsteps) li time { padding-top: 1px; font-family: var(--vscode-editor-font-family); font-size: 10px; color: var(--r-faint); white-space: nowrap; }
  :is(.fc-act, .bsteps) li .fc-at { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .bsteps li .fc-at { -webkit-line-clamp: 1; }
  .bsteps li.user .fc-at { font-style: italic; color: var(--r-caption); }
  .bsteps li .fc-you { font-style: normal; font-weight: 600; color: var(--r-text); }
  .bsteps li.live .fc-at { display: block; color: var(--r-text); }
  .fc-act li.whole .fc-at { display: block; } .fc-act li.more { cursor: pointer; }
  /* The subagents of this turn under the step it is on now: the cards' dot in the history's mark
     column, its description and its age, read as the history's next rows; a click opens what it
     said (.fc-sah, rows like the history's), a second folds it (approved prototype, 2026-12-12). */
  .fc-subs { display: grid; gap: 3px; margin-top: 3px; } .fc-subs:empty { display: none; }
  .fc-sal { display: grid; grid-template-columns: 12px minmax(0, 1fr) 22px; gap: 4px; align-items: center; font-size: 11.5px; line-height: 1.35; border-radius: 4px; color: var(--r-text); }
  .fc-sal[role=button] { cursor: pointer; } .fc-sal:hover, .fc-sa[data-sa-open] > .fc-sal { background: var(--r-glass-hover); }
  .fc-sal .pill.solo { padding: 0; justify-self: center; } .fc-sal .pill i { width: 7px; height: 7px; }
  .fc-sal .pill i::after { display: none; }
  .fc-sal .d { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fc-sal .ag { text-align: right; font-family: var(--vscode-editor-font-family); font-size: 10px; color: var(--r-faint); white-space: nowrap; }
  .fc-sah { display: none; list-style: none; margin: 2px 0 3px; padding: 0 0 0 16px; gap: 3px; } .fc-sa[data-sa-open] > .fc-sah { display: grid; }
  .fc-sah li { display: grid; grid-template-columns: 12px minmax(0, 1fr) 22px; gap: 4px; border-radius: 4px; font-size: 11.5px; line-height: 1.35; color: var(--r-text-2); }
  .fc-sah li .fc-at { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .fc-sah li.whole .fc-at { display: block; } .fc-sah li.more { cursor: pointer; } .fc-sah li:hover { background: var(--r-glass-hover); }
  .fc-sah li .w { font-size: 10px; text-align: center; color: var(--r-faint); }
  .fc-sah li .ag { padding-top: 1px; text-align: right; font-family: var(--vscode-editor-font-family); font-size: 10px; color: var(--r-faint); white-space: nowrap; visibility: hidden; } .fc-sah li:hover .ag { visibility: visible; }
  .fc-sah li.report .fc-at { color: var(--r-text); } .fc-sah li.report b { font-weight: 600; }
  .fc-sah li.did .fc-at, .fc-sah li.asked-it .fc-at { color: var(--r-faint); } .fc-sah li.asked-it .w { color: var(--r-info); }
  .fc-now { display: block; margin-top: 1px; font-size: 11px; color: var(--r-ok); }
  .fc-reply { margin-top: 8px; cursor: auto; }
  .fc-reply .reply-box textarea { resize: none; min-height: 32px; border-radius: 8px; }
  .fc-reply .reply-box .reply-mic { top: 4px; right: 4px; }
  /* A card's Made row: one chip per product on one line, led by what its latest reply names, then
     the newest; each chip's +N ▾ lists the rest of its product. A title stops at 120 px; what you
     have not opened is bold with a dot on its icon. */
  .cstrip > .chip.mi { max-width: none; }
  .cstrip > .chip .mt { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .chip.mi { gap: 4px; padding: 1px 2px 1px 4px; font-family: var(--vscode-font-family); font-size: 11px; color: var(--r-text-2); }
  .chip.mi:hover { border-color: var(--r-caption); }
  /* The page showing beside the agent (src/vscode/pagePanel.vscode.ts): its chip and its +N row. */
  .front-pin .chip.mi.beside { border-color: var(--r-gold-line); background: var(--r-glass-hover); } .front-pin .mrow.beside { box-shadow: inset 2px 0 0 var(--r-gold-line); background: var(--r-glass-hover); }
  .chip.mi .mgo { display: inline-flex; align-items: center; gap: 4px; flex: 0 1 auto; min-width: 0; overflow: hidden; padding: 0 4px 0 0; color: inherit; text-decoration: none; }
  .chip.mi .mn { flex: none; font-family: var(--vscode-editor-font-family); color: var(--r-text); }
  .chip.mi .mt { max-width: 120px; overflow: hidden; text-overflow: ellipsis; color: var(--r-text-2); }
  .chip.mi .mw { flex: none; }
  .mmenu .mw { flex: none; } :is(.chip.mi, .mmenu) .mw { color: var(--r-caption); } :is(.chip.mi, .mmenu) .mw.pr-ok { color: var(--r-ok); } :is(.chip.mi, .mmenu) .mw.pr-bad { color: var(--r-bad); } :is(.chip.mi, .mmenu) .mw.pr-merged { color: var(--r-merged); }
  /* What this session made is bold; what it only touched is muted (no edge, owner 2026-12-07). */
  .mmenu .mrow.mine .mrt { font-weight: 650; color: var(--r-text); }
  .mmenu .mrow.tch .mrt { font-weight: 400; color: var(--r-caption); }
  .mmenu .mnum { font-weight: 500; color: var(--r-caption); font-family: var(--vscode-editor-font-family); }
  .mmenu .mf { flex: none; display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; color: var(--r-faint); white-space: nowrap; }
  .mmenu .msep { opacity: .6; } .mmenu .mact { color: var(--r-faint); }
  :is(.mgo, .mrow):is(.r-new, .r-changed) :is(.mt, .mn, .mrt) { font-weight: 650; color: var(--r-text); }
  .mic { position: relative; display: inline-flex; flex: none; }
  .mic .rd { position: absolute; right: -1px; top: -1px; width: 5px; height: 5px; border-radius: 50%; background: var(--r-gold); box-shadow: 0 0 0 1.5px var(--vscode-sideBar-background, var(--vscode-editor-background)); }
  .chip.mi .pring { width: 18px; height: 18px; } .chip.mi .pring svg { width: 14px; height: 14px; }
  .mmore { flex: none; } .mmore > summary { list-style: none; display: inline-flex; align-items: center; gap: 2px; height: 14px; padding: 0 3px 0 5px; border-left: 1px solid var(--r-edge); color: var(--r-caption); font-size: 10.5px; cursor: pointer; }
  .mmore > summary::-webkit-details-marker { display: none; } .mmore > summary:hover, .mmore[open] > summary { color: var(--r-text); }
  .mmore .car { width: 9px; height: 9px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; }
  .mmenu { position: fixed; z-index: 1000; width: min(420px, calc(100vw - 26px)); padding: 4px; border-radius: 9px; border: 1px solid var(--r-edge); background: var(--vscode-menu-background, var(--vscode-sideBar-background)); box-shadow: var(--r-float); white-space: normal; cursor: default; }
  .mmenu { max-height: min(420px, calc(100vh - 16px)); overflow-y: auto; overscroll-behavior: contain; }
  .mmenu.up:not([hidden]) { display: flex; flex-direction: column-reverse; }
  .mic > .pv, .mrow .mic .th-img, .mrow .mic img[data-thumb] { width: 30px; height: 20px; border-radius: 3px; object-fit: cover; object-position: top; display: block; }
  .mic { position: relative; } .mic > .play { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
  .mic > .play::after { content: ''; border-left: 6px solid #fff; border-top: 4px solid transparent; border-bottom: 4px solid transparent; filter: drop-shadow(0 0 2px #000); }
  .chip .mgo .mic > .pv { width: 16px; height: 12px; }
  .mmenu .mrow { display: flex; align-items: center; gap: 7px; padding: 5px 7px; border-radius: 6px; color: var(--r-text-2); text-decoration: none; font-size: 11.5px; }
  .mmenu .mrow:hover, .mmenu .mrow:focus-visible { background: color-mix(in srgb, var(--r-text) 7%, transparent); outline: none; }
  .mmenu .mrt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mmenu .mra { flex: none; color: var(--r-faint); font-size: 10px; font-family: var(--vscode-editor-font-family); }
  .mmenu .mf .mra { font-size: inherit; font-family: inherit; color: inherit; }
  /* Home (⌘⇧K, the approved prototypes of 2026-12-02 and 2026-12-04): one toolbar (Home, the filter,
     Grid | Columns, ?), a Needs you lane pinned first, then the topics as a grid or packed columns. */
  body.board { background: var(--vscode-editor-background); background-image: radial-gradient(130% 55% at 72% 0%, var(--r-sky), transparent 70%); }
  body.board main { padding: 14px 20px 24px; }
  body.board .sctl { display: none; }
  body.board .frow, body.board .frow[hidden] { display: flex; height: 48px; box-sizing: border-box; padding: 0 20px; gap: 18px; align-items: center; flex-wrap: nowrap; border-bottom: 1px solid color-mix(in srgb, var(--r-text) 8%, transparent); }
  body.board .htitle { display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; color: var(--r-text); }
  body.board .htitle svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.3; stroke-linejoin: round; }
  body.board .hfind { flex: 0 1 230px; margin-left: auto; transition: flex-basis .18s ease; }
  body.board .hfind:focus-within { flex-basis: 340px; }
  body.board .hfind input { height: 28px; padding: 0 44px 0 28px; border-radius: 7px; border: 1px solid transparent; background: color-mix(in srgb, var(--r-text) 5%, transparent); }
  body.board .hfind input:focus { border-color: color-mix(in srgb, var(--r-gold-line) 60%, transparent); }
  body.board .hfind svg { left: 10px; }
  body.board .hfind kbd { position: absolute; right: 7px; font: 10.5px var(--vscode-editor-font-family, monospace); color: var(--r-faint); padding: 1px 5px; border-radius: 4px; border: 1px solid var(--r-edge); pointer-events: none; }
  body.board .hfind:focus-within kbd { display: none; }
  body.board .bview { display: inline-flex; padding: 2px; gap: 2px; border-radius: 8px; background: color-mix(in srgb, var(--r-text) 5%, transparent); }
  body.board .bview button, body.board .bkeys { width: 28px; height: 24px; padding: 0; display: grid; place-items: center; border: 0; border-radius: 6px; background: none; color: var(--r-faint); cursor: pointer; font: inherit; }
  body.board .bview button:hover, body.board .bkeys:hover { color: var(--r-text); }
  body.board .bview button[aria-pressed="true"] { background: color-mix(in srgb, var(--r-text) 11%, transparent); color: var(--r-text); }
  body.board .bview svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.4; }
  body.board .bkeys { width: auto; padding: 0 8px; font: 11px var(--vscode-editor-font-family, monospace); border: 1px solid var(--r-edge); }
  /* Grid: every topic a grid of cards. */
  body.board .grp .items { grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 10px; align-items: stretch; }
  body.board :is(.grp .items, .lane .lw) > .card { display: flex; flex-direction: column; min-height: 132px; box-sizing: border-box; }
  body.board :is(.grp .items, .lane .lw) > .card > .cbot { margin-top: auto; padding-top: 6px; }
  body.board .grp .items > .emptyrow, body.board .grp .items > .empties { grid-column: 1 / -1; }
  body.board .card.sel { box-shadow: none; }
  body.board .card { cursor: pointer; }
  body.board .card:focus-visible { outline: 2px solid color-mix(in srgb, var(--r-gold-line) 85%, transparent); outline-offset: 2px; }
  /* The header's peek and copy are always there, quiet until the card is hovered; the age sits at the bottom. */
  body.board .card .top .acts { display: flex; gap: 0; flex: none; margin-right: -4px; opacity: .5; transition: opacity .12s; }
  body.board .card:is(:hover, :focus-within) .top .acts { opacity: 1; }
  body.board .card .act .ic { fill: none; stroke: currentColor; }
  body.board .card .cbot { align-items: center; }
  body.board .card :is(.cbot, .bsteps li) > .age { flex: none; margin-left: auto; padding-left: 8px; font: 11px var(--vscode-editor-font-family, monospace); color: var(--r-faint); white-space: nowrap; }
  body.board .card .bsteps > li:has(> .age) { grid-template-columns: 52px minmax(0, 1fr) auto; }
  body.board .card :is(.cbot, .bsteps li) > .age.wait { color: var(--r-need); }
  body.board .bsteps li .you-av { width: 14px; height: 14px; border-radius: 50%; vertical-align: -3px; margin-right: 5px; box-shadow: 0 0 0 1px var(--r-edge-hi); }
  body.board .bsteps li.user .fc-at:has(.you-av) { font-style: normal; color: var(--r-text); }
  /* Chips scroll sideways under the wheel; an edge fades where more are hidden (never a "+N"). */
  /* A turn that stopped short reads like an ask: Asks or Unfinished, the agent's sentence, "Not done:" first. */
  .card .ask .slead { font-weight: 600; color: var(--r-need); }
  /* Needs you answers in place: the choices (keys 1–9) and one reply line; once sent, the card says so. */
  body.board .lane .ask .amore { display: block; } body.board .lane .ask .alt { display: none; }
  body.board .card .ask { padding: 0; background: none; }
  body.board .card .ask .aline { padding: 7px 10px; border-radius: 8px; background: var(--r-warn-tint); }
  body.board .card:is(.st-stuck, .st-blocked, .u-high, .u-urgent) .ask .aline { background: color-mix(in srgb, var(--r-bad) 14%, transparent); }
  body.board .card .ask .opts { display: flex; flex-direction: row; flex-wrap: wrap; align-items: flex-start; gap: 5px; margin-top: 7px; }
  body.board .card .ask .opt, .bpeek .opt { border-color: color-mix(in srgb, var(--r-need) 45%, transparent); background: color-mix(in srgb, var(--r-need) 10%, transparent); border-radius: 7px; padding: 3px 9px; }
  body.board .card .ask .opt:hover, .bpeek .opt:hover { background: color-mix(in srgb, var(--r-need) 22%, transparent); }
  .ask .aother.inline { margin-top: 7px; }
  .card .aother.inline .rin input { width: auto; margin: 0; padding: 0; border: 0; background: none; color: var(--r-text); font-size: 12px; }
  .rin { display: flex; align-items: center; gap: 6px; padding: 0 6px 0 9px; height: 28px; border-radius: 8px; background: var(--r-well); box-shadow: inset 0 0 0 1px var(--r-edge); cursor: text; }
  .rin:focus-within { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-need) 70%, transparent); }
  .rin input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--r-text); font: inherit; font-size: 12px; }
  .rin input::placeholder { color: var(--r-faint); }
  .rin kbd { font: 10px var(--vscode-editor-font-family, monospace); color: var(--r-faint); }
  body.board .card .asend.sent b { color: var(--r-ok); font-weight: 600; margin-right: 6px; }
  body.board .card.replied :is(.amore, .aother) { display: none; }
  /* Columns: the lane pinned left, then topics packed top to bottom into columns that scroll sideways. */
  body.board.cols { height: 100vh; overflow: hidden; display: flex; flex-direction: column; }
  body.board.cols main { flex: 1; min-height: 0; display: flex; gap: 14px; align-items: flex-start; overflow-x: auto; overflow-y: hidden; padding: 16px 20px; scroll-snap-type: x proximity; overscroll-behavior-x: contain; scrollbar-width: thin; }
  body.board.cols main > .grp { display: none; }
  body.board.cols .pcol { flex: 0 0 344px; width: 344px; max-height: 100%; min-height: 0; display: flex; flex-direction: column; gap: 14px; scroll-snap-align: start; }
  body.board.cols .pcol > .grp, body.board.cols .pprobe > .grp { display: flex; margin: 0; padding: 0; min-height: 0; flex-direction: column; border: 0; border-radius: 12px; background: color-mix(in srgb, var(--r-text) 3.2%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-text) 5%, transparent); flex: 0 1 auto; }
  body.board.cols .pcol > .grp:only-child { flex: 1 1 auto; max-height: 100%; }
  body.board.cols .grp .gh { padding: 11px 14px 7px; border: 0; gap: 8px; }
  body.board.cols .grp .gh:hover { background: none; }
  body.board.cols .grp .gh :is(.car, .gmv, .gneed) { display: none; }
  body.board.cols .grp .items { display: flex; flex-direction: column; gap: 8px; padding: 2px 8px 8px; overflow-y: auto; min-height: 0; scrollbar-width: thin; }
  body.board.cols :is(.grp .items, .lane .li) .card { flex: 0 0 auto; min-height: 0; min-width: 0; max-width: 100%; }
  body.board.cols .card * { min-width: 0; }
  body.board .pprobe { position: absolute; visibility: hidden; width: 344px; }
  /* Needs you: gold, foldable; in Columns a topic-sized column pinned at the left edge. */
  body.board .lane { margin: 0 0 22px; padding: 0; border: 0; }
  body.board .lane .lbox { border-radius: 12px; padding-bottom: 10px; background: color-mix(in srgb, var(--r-need) 5%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-need) 26%, transparent); }
  body.board .lane .lh { display: flex; align-items: center; gap: 8px; padding: 11px 10px 7px 14px; font-size: 12px; }
  body.board .lane .lh i { width: 7px; height: 7px; border-radius: 50%; background: var(--r-need); flex: none; }
  body.board .lane .lh b { font-weight: 600; } body.board .lane .lh .n { color: var(--r-need); font: 11px var(--vscode-editor-font-family, monospace); }
  body.board .lane .lfold { margin-left: auto; width: 22px; height: 22px; display: grid; place-items: center; border: 0; border-radius: 6px; background: none; color: var(--r-faint); cursor: pointer; transform: rotate(90deg); }
  body.board .lane .lfold:hover { color: var(--r-text); background: color-mix(in srgb, var(--r-text) 8%, transparent); }
  body.board .lane .lfold svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.6; }
  /* Grid: Needs you folds with the same − and + as the right column's boxes; Columns keeps its arrow. */
  body.board:not(.cols) .lane .lfold, body.board.lane-folded:not(.cols) .lane .lfold { transform: none; }
  body.board:not(.cols) .lane .lfold .chev, body.board.cols .lane .lfold .pm { display: none; }
  body.board.lane-folded:not(.cols) .lane .lh { cursor: pointer; }
  body.board .lane .li { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 10px; padding: 2px 10px; }
  body.board .lane .ltopic { display: flex; align-items: center; gap: 6px; margin: 4px 0 4px 6px; font-size: 11px; color: var(--r-faint); }
  body.board .lane .ltopic em { font-style: normal; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  body.board .lane .ltopic :is(.gi-topic, .gi, .appic) { transform: scale(.8); flex: none; }
  body.board .lane .lempty { color: var(--r-faint); font-size: 12px; padding: 0 14px 4px; }
  body.board.lane-folded .lane :is(.li, .lempty) { display: none; }
  body.board.lane-folded .lane .lbox { padding-bottom: 0; } body.board.lane-folded .lane .lfold { transform: rotate(-90deg); }
  body.board.cols .lane { flex: 0 0 auto; align-self: stretch; display: flex; min-height: 0; position: sticky; left: -20px; z-index: 3; margin: -16px 0 -16px -20px; padding: 16px 14px 16px 20px; background: var(--vscode-editor-background); box-shadow: 14px 0 18px -16px rgba(0,0,0,.6); }
  body.board.cols .lane .lbox { width: 344px; display: flex; flex-direction: column; min-height: 0; max-height: 100%; align-self: flex-start; padding-bottom: 0; }
  body.board.cols .lane .lfold { transform: none; }
  body.board.cols .lane .li { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; min-height: 0; padding: 2px 8px 8px; scrollbar-width: thin; }
  body.board.cols.lane-folded .lane .lbox { width: 40px; align-self: stretch; cursor: pointer; }
  body.board.cols.lane-folded .lane .lh { flex-direction: column; padding: 12px 0; gap: 10px; }
  body.board.cols.lane-folded .lane .lh b { writing-mode: vertical-rl; }
  body.board.cols.lane-folded .lane .lfold { margin: 0; order: -1; transform: rotate(180deg); }
  /* Artifacts: everything the agents made, newest first, by kind. */
  .rail .at { display: flex; flex-direction: column; border-radius: 12px; overflow: hidden; color: inherit; background: color-mix(in srgb, var(--r-text) 3.2%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-text) 6%, transparent); transition: box-shadow .12s; }
  .rail .at:hover { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-gold-line) 70%, transparent); }
  .rail .pv { height: 132px; display: grid; place-items: center; background: color-mix(in srgb, var(--r-text) 4%, transparent); border-bottom: 1px solid color-mix(in srgb, var(--r-text) 6%, transparent); overflow: hidden; }
  .rail .pv img { width: 100%; height: 100%; object-fit: cover; }
  .rail .pv.page { display: flex; flex-direction: column; align-items: flex-start; padding: 16px 18px; box-sizing: border-box; background: linear-gradient(160deg, color-mix(in srgb, var(--r-info) 22%, transparent), color-mix(in srgb, var(--r-text) 3%, transparent) 70%); }
  .rail .pv.page .ps { display: flex; align-items: center; gap: 4px; font-size: 10.5px; color: var(--r-caption); } .rail .pv.page .ps .ic { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.3; }
  .rail .pv.page .pt { margin-top: auto; font-size: 15px; line-height: 1.25; font-weight: 600; color: var(--r-text); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .rail .pv.doc { font: 11px var(--vscode-editor-font-family, monospace); color: var(--r-faint); padding: 0 12px; text-align: center; overflow-wrap: anywhere; }
  .rail .ab { padding: 10px 12px 11px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .rail .an { font-size: 12.5px; font-weight: 600; line-height: 1.3; color: var(--r-text); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .rail .am { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--r-faint); min-width: 0; }
  .rail .am .s { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .rail .am .w { margin-left: auto; flex: none; font-family: var(--vscode-editor-font-family, monospace); }
  /* Grid: Needs you on the left, every session in the middle, open pages and the newest artifacts on the right. */
  body.board .rail { display: flex; flex-direction: column; gap: 14px; margin: 0 0 22px; }
  body.board.cols main > .rail { display: none; }
  @media (min-width: 1180px) {
    body.board:not(.cols) main > .lane { float: left; width: 360px; margin: 0 20px 22px 0; }
    body.board:not(.cols) main > .rail { float: right; width: 320px; margin: 0 0 22px 20px; }
    body.board:not(.cols) main > .grp { margin-left: 380px; margin-right: 340px; }
    body.board:not(.cols) main:not(:has(> .rail)) > .grp { margin-right: 0; }
    body.board:not(.cols) main > .lane .li { grid-template-columns: minmax(0, 1fr); }
    /* Each column scrolls on its own (owner, 2026-12-04): Needs you and the rail stay in view, each
       scrolling inside itself to its end without moving the sessions, which scroll the page. */
    body.board:not(.cols) main > :is(.lane, .rail) { position: sticky; top: 0; max-height: calc(100vh - 48px - 14px - 24px); overscroll-behavior: contain; }
    body.board:not(.cols) main > .rail { overflow-y: auto; scrollbar-width: thin; }
    body.board:not(.cols) main > .lane { display: flex; flex-direction: column; }
    body.board:not(.cols) main > .lane .lbox { display: flex; flex-direction: column; min-height: 0; }
    body.board:not(.cols) main > .lane .li { overflow-y: auto; min-height: 0; overscroll-behavior: contain; scrollbar-width: thin; }
    /* Folded, Needs you is its header across the top and the topics take its column. */
    body.board.lane-folded:not(.cols) main > .lane { float: none; width: auto; margin-right: 0; position: static; max-height: none; }
    body.board.lane-folded:not(.cols) main > .grp { margin-left: 0; }
  }
  @media (max-width: 1179px) { body.board .rail { flex-direction: row; flex-wrap: wrap; align-items: flex-start; } body.board .rail .rbox { flex: 1 1 260px; min-width: 0; } }
  .rail .rbox { border-radius: 12px; padding: 2px 8px 10px; background: color-mix(in srgb, var(--r-text) 3.2%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-text) 6%, transparent); }
  .rail .rh { display: flex; align-items: center; gap: 8px; padding: 9px 6px 7px; font-size: 12px; }
  .rail .rh b { font-weight: 600; }
  .rail .rh .n { font: 11px var(--vscode-editor-font-family, monospace); color: var(--r-faint); }
  /* − folds a box to its header line, ⊘ (on the header's hover) hides it from Home (owner, 2026-12-04). */
  .rail .rh .rsum { display: none; gap: 5px; min-width: 0; overflow: hidden; }
  .rail .rbox.folded .rh .rsum { display: inline-flex; }
  .rail .rh :is(.rfold, .rhide) { width: 22px; height: 22px; display: grid; place-items: center; flex: none; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--r-faint); cursor: pointer; }
  .rail .rh :is(.rfold, .rhide):hover { color: var(--r-text); background: color-mix(in srgb, var(--r-text) 8%, transparent); }
  .rail .rh :is(.rfold, .rhide):focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .rail .rh .rhide { margin-left: auto; opacity: 0; }
  .rail .rh:is(:hover, :focus-within) .rhide { opacity: 1; }
  .rail .rh .rall + .rhide { margin-left: 2px; }
  .rail .rh svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; }
  .rail .rh .rhide svg { width: 14px; height: 14px; stroke-width: 1.3; }
  :is(.rfold, .lfold) .pm .pl { display: none; }
  .rail .rbox.folded .rfold .pm .pl, body.board.lane-folded .lane .lfold .pm .pl { display: inline; }
  .rail .rbox.folded { padding-bottom: 2px; }
  .rail:not(.finding) .rbox.folded > :not(.rh), .rail .rbox.folded .rall { display: none; }
  /* The filter looks through a fold: a folded box shows what matches while you type. */
  .rail .rbox.folded .rh { cursor: pointer; }
  .rail .rbox.folded .rh .rhide { margin-left: auto; }
  .rail .rall { margin-left: auto; height: 20px; padding: 0 8px; border: 1px solid var(--r-edge); border-radius: 6px; background: none; font: inherit; font-size: 11px; color: var(--r-faint); cursor: pointer; }
  .rail .rall:hover { color: var(--r-text); }
  .rail .rlist { display: flex; flex-direction: column; gap: 1px; }
  .rail .rsub { padding: 8px 6px 3px; font-size: 10.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--r-faint); }
  .rail .prow .pmain { display: flex; align-items: center; gap: 9px; flex: 1; min-width: 0; color: inherit; text-decoration: none; }
  .rail .pact { flex: none; margin-left: auto; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--r-faint); cursor: pointer; opacity: 0; }
  .rail .prow:hover .pact, .rail .prow:focus-within .pact { opacity: 1; } .rail .pact:hover { color: var(--r-text); background: color-mix(in srgb, var(--r-text) 8%, transparent); }
  .rail .ragrid .at.more { display: none; } .rail:is(.arts-all, .finding) .ragrid .at.more { display: flex; }
  .rail .xrow { display: flex; align-items: center; gap: 8px; padding: 5px 6px; border-radius: 8px; min-width: 0; }
  .rail .xrow:hover { background: color-mix(in srgb, var(--r-text) 6%, transparent); }
  .rail .xb { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1; color: inherit; text-decoration: none; }
  .rail .xb b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rail .xb small { font: 10.5px var(--vscode-editor-font-family, monospace); color: var(--r-faint); }
  .rail .wd { flex: none; font-size: 10.5px; padding: 1px 7px; border-radius: 9px; color: var(--r-text-2); background: color-mix(in srgb, var(--r-text) 7%, transparent); }
  .rail .wd.ok { color: var(--r-ok); background: var(--r-ok-tint); }
  .rail .wd.bad { color: var(--r-bad); background: var(--r-bad-tint); }
  .rail .prow { display: flex; align-items: center; gap: 9px; padding: 6px; border-radius: 8px; color: inherit; text-decoration: none; min-width: 0; }
  .rail .prow:hover { background: color-mix(in srgb, var(--r-text) 6%, transparent); }
  .rail .pic { flex: none; width: 18px; height: 18px; display: grid; place-items: center; border-radius: 4px; overflow: hidden; font-size: 10px; font-weight: 600; color: var(--r-text-2); background: color-mix(in srgb, var(--r-text) 9%, transparent); }
  .rail .pic img { width: 16px; height: 16px; object-fit: contain; }
  .rail .pb { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .rail .pb :is(b, small) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rail .pb b { font-size: 12px; font-weight: 500; color: var(--r-text); }
  .rail .pb small { font-size: 11px; color: var(--r-faint); }
  .rail .pb em { font-style: normal; color: var(--r-text-2); }
  .rail .rempty { padding: 2px 6px 4px; font-size: 12px; color: var(--r-faint); }
  .rail .ragrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 8px; }
  .rail .at { border-radius: 9px; }
  .rail .pv { height: 76px; }
  .rail .pv.page { padding: 8px 10px; }
  .rail .pv.page .pt { font-size: 12px; -webkit-line-clamp: 2; }
  .rail .ab { padding: 6px 8px 7px; gap: 3px; }
  .rail .an { font-size: 11.5px; -webkit-line-clamp: 1; }
  /* Peek: one session in full, from its row, without leaving the board. */
  .bpeek { position: fixed; top: 0; right: 0; bottom: 0; width: min(440px, 100vw); z-index: 800; transform: translateX(105%); transition: transform .18s ease; background: var(--vscode-editorWidget-background, var(--vscode-sideBar-background)); border-left: 1px solid var(--r-edge); box-shadow: -20px 0 40px rgba(0,0,0,.45); display: flex; flex-direction: column; visibility: hidden; }
  .bpeek.on { transform: none; visibility: visible; }
  .bpeek .ph { display: flex; align-items: center; gap: 8px; padding: 14px 14px 10px 18px; border-bottom: 1px solid var(--r-edge); }
  .bpeek .ph h2 { margin: 0; font-size: 15px; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bpeek .ph .x { margin-left: auto; }
  .bpeek .pb { flex: 1; overflow-y: auto; padding: 14px 18px 22px; display: flex; flex-direction: column; gap: 18px; font-size: 12.5px; }
  .bpeek .sub { display: flex; align-items: center; gap: 8px; color: var(--r-faint); font-size: 11.5px; flex-wrap: wrap; }
  .bpeek h4 { margin: 0 0 7px; font-size: 11px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--r-faint); }
  .bpeek .stop { padding: 10px 12px; border-radius: 10px; background: color-mix(in srgb, var(--r-need) 8%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-need) 30%, transparent); line-height: 1.45; }
  .bpeek .said { line-height: 1.45; color: var(--r-text); }
  .bpeek .facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .bpeek .facts div { padding: 8px 10px; border-radius: 9px; background: color-mix(in srgb, var(--r-text) 4%, transparent); }
  .bpeek .facts b { display: block; font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .bpeek .facts span { font-size: 11px; color: var(--r-faint); }
  .bpeek .bsteps { margin: 0; } .bpeek .bsteps li .fc-at { -webkit-line-clamp: 3; }
  .bpeek .preply .opts { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 6px; }
  .bpeek .opt { display: inline-flex; align-items: baseline; gap: 6px; font: inherit; font-size: 11.5px; line-height: 1.35; color: var(--r-text); border-width: 1px; border-style: solid; cursor: pointer; text-align: left; } .bpeek .opt .k { font-size: 10.5px; color: var(--r-faint); }
  .bpeek .preply .asend { margin-top: 6px; font-size: 11.5px; color: var(--r-text-2); }
  .bpeek .pa { display: flex; flex-wrap: wrap; gap: 4px; padding: 10px 14px; border-top: 1px solid var(--r-edge); }
  .bbtn { font: inherit; font-size: 12px; padding: 5px 10px; border-radius: 8px; border: 1px solid var(--r-edge); background: none; color: var(--r-text); cursor: pointer; }
  .bbtn:hover { background: var(--r-glass-hover); }
  .bbtn.primary { background: color-mix(in srgb, var(--r-need) 18%, transparent); border-color: color-mix(in srgb, var(--r-need) 50%, transparent); }
  .bbtn kbd { font: 10px var(--vscode-editor-font-family, monospace); color: var(--r-faint); margin-left: 5px; }
  /* ?: the keys, in a small sheet. */
  .bkeysheet { position: fixed; inset: 0; z-index: 1050; display: grid; place-items: center; background: rgba(0,0,0,.6); padding: 16px; }
  .bkeysheet[hidden] { display: none; }
  .bkeysheet .mb { width: min(440px, 100%); border-radius: 14px; background: var(--vscode-editorWidget-background, var(--vscode-sideBar-background)); border: 1px solid var(--r-edge); padding: 18px 20px; box-shadow: var(--r-float); }
  .bkeysheet h3 { margin: 0 0 10px; font-size: 14px; }
  .bkeysheet table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .bkeysheet td { padding: 5px 0; border-bottom: 1px solid var(--r-edge); } .bkeysheet td:first-child { width: 130px; }
  .bkeysheet kbd { display: inline-block; min-width: 18px; padding: 1px 6px; border-radius: 5px; text-align: center; font: 11px var(--vscode-editor-font-family, monospace); background: var(--r-glass-hover); color: var(--r-text); }
${REPLY_BOX_CSS}
${LEAD_TAB_CSS}
${MADE_CSS}
  .fc-made .made { margin: 7px -11px 0; }
  .fc-made .made.chips { margin: 0; }
  .fc-made button.mk, .fc-made button.mk-open { color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .fc-made button.mk-open { background: transparent; border: 0; }
  .fc-act ol[hidden] { display: none; }
  .fc-scroll:focus-visible, .fc-latest:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .fc-act li.fc-earlier { display: block; font-size: 10.5px; color: var(--r-faint); }
  /* What it is doing now, and at its right "N steps ▾" (Its posts) or "Its posts ▴": one row, never its own. */
  .fc-doingnow { display: flex; align-items: baseline; gap: 8px; min-width: 0; } .fc-doingnow .fc-nl { flex: 1; min-width: 0; }
  .fc-flip:empty { display: none; } .fc-flip { flex: none; margin-left: auto; }
  .fc-flip .fc-more { font-size: 10.5px; color: var(--r-faint); background: none; border: 0; padding: 0; cursor: pointer; } .fc-flip .fc-more:hover { color: var(--r-text); }
  /* The images you sent: your › mark, the newest four, then +N ▾ with every one. */
  .fc-mine { display: flex; align-items: center; gap: 5px; margin-top: 6px; min-width: 0; }
  .fc-mine > .w { width: 12px; flex: none; text-align: center; font-size: 10px; color: var(--r-info); }
  .fc-mine > .th { width: 38px; height: 26px; flex: none; margin: 0; }
  .fc-mine > .chip.mi { flex: none; }
  .card .started { margin-top: 2px; font-size: 10.5px; color: var(--r-faint); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card.multi { border-color: var(--r-gold-line); }
  .card .top { display: flex; align-items: center; gap: 6px; min-width: 0; height: 20px; }
  .card .ttl { flex: 1; min-width: 0; font-weight: 600; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card .age { font-family: var(--vscode-editor-font-family); font-size: 10.5px; color: var(--r-faint); flex: none; }
  .acts { display: none; gap: 2px; flex: none; }
  /* On a card shrunk to its title row ⧉ takes the age's place, top right, on hover (owner video, 2026-11-07 7:05 AM). */
  .card:hover .acts, .card.sel .acts, .card:focus-within .acts { display: flex; }
  /* The last row's icons and its machine and age share one slot, the icons showing in their place on hover, so the Made row is the same width at rest and on hover. */
  .cbot .cmeta { display: grid; flex: none; margin-left: auto; align-items: center; justify-items: end; } .cbot .cmeta > * { grid-area: 1 / 1; }
  .cbot .cwhere { display: flex; gap: 6px; align-items: baseline; white-space: nowrap; }
  .cbot .acts { display: flex; visibility: hidden; } .card:is(:hover, .sel, :focus-within, :has(.cmore[open])) .cbot .acts { visibility: visible; } .card:is(:hover, .sel, :focus-within, :has(.cmore[open])) .cbot .acts + .cwhere { visibility: hidden; }
  .act { width: 22px; height: 20px; display: grid; place-items: center; border: 1px solid transparent; background: none; border-radius: 5px; color: var(--r-caption); cursor: pointer; padding: 0; }
  .act:hover { background: var(--r-glass-hover); border-color: var(--r-edge); color: var(--r-text); }
  .act .ic { width: 13px; height: 13px; stroke-width: 1.6; }
  .pill { display: inline-flex; align-items: center; gap: 4px; flex: none; border: 1px solid var(--r-edge); border-radius: 999px; padding: 0 7px 0 6px; font-size: 10.5px; line-height: 16px; color: var(--r-text-2); }
  .pill i { background: var(--r-faint); } .pill i { width: 6px; height: 6px; border-radius: 50%; display: block; }
  .pill.solo { padding: 0 4px; border: 0; }
  .st-asks.pill { color: var(--r-warn); border-color: var(--r-warn); } .pill.st-asks i { background: var(--r-warn) !important; }
  .st-working.pill { color: var(--r-ok); } .pill.st-working i { background: var(--r-ok) !important; } .st-working.pill i { animation: heartbeat 1.4s ease-in-out infinite; }
  .st-stuck.pill { color: var(--r-bad); border-color: var(--r-bad); } .pill.st-stuck i { background: var(--r-bad) !important; }
  .pill.st-review i { background: var(--r-info) !important; }
  /* A met goal that still asks reads as done: ✓ in the dot's place, no ring (owner, 2026-12-09 12:39 PM). */
  .pill.st-met i { background: var(--r-ok) !important; }
  .chip.mi .pd { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--r-faint); margin-left: 4px; } .chip.mi .pd-merged { background: var(--r-ok); } .chip.mi .pd-fix { background: var(--r-bad); } .chip.mi .pd-run { background: var(--r-ok); animation: heartbeat 1.4s ease-in-out infinite; } .chip.mi .mn.closed { text-decoration: line-through; color: var(--r-faint); } .chip.mi .pd-closed { width: 0; height: 0; margin: 0; }
  /* Waiting on its own work reads Running: green and breathing. */
  .fx { display: inline-flex; gap: 2px; flex: none; } .fx span { font-size: 10.5px; line-height: 1; padding: 2px 3px; border-radius: 4px; background: var(--r-well); }
  .fx .fast { color: var(--r-warn); } .fx .hi { color: var(--r-info); }
  .cbot { display: flex; align-items: center; gap: 6px; margin-top: 4px; min-width: 0; } .card .cbot .cstrip { margin-top: 0; flex: 1; min-width: 0; }
  .cbot .hst { flex: none; font-family: var(--vscode-editor-font-family); font-size: 10.5px; color: var(--r-faint); opacity: .8; }
  /* ↗ or ▶ shows on hover inside the bottom row, over the machine, so a card never grows or shifts under the pointer (owner, 2026-12-03). */
  .cbot .acts { align-self: center; margin-block: -8px; }
  /* ⧉ (and ↗ or ▶ on a card with no last row) keep their slot before the three at rest, unseen, so a hover never changes the title's width (owner video, 2026-12-09 7:59 PM: "why does the size change so weirdly"). */
  .top .cpw { display: flex; flex: none; gap: 0; } .top .cpw > * { visibility: hidden; } .card:is(:hover, :focus-within) .top .cpw > * { visibility: visible; }
  /* Three fixed slots end every title row, the pinned card's and ⌘K's too: ☆ or ★, the age (the pinned card's ⋯ in its place on hover), and the dot at the right edge, so every dot lines up in one column (approved prototype, 2026-12-09). */
  .top .rt { display: grid; grid-template-columns: var(--slot-star) var(--slot-age) var(--slot-dot); align-items: center; justify-items: center; flex: none; margin-right: -4px; }
  .rt .ra { display: grid; justify-items: end; align-items: center; width: 100%; } .rt .ra > * { grid-area: 1 / 1; }
  .rt .ra .cmore { visibility: hidden; } .card:is(:hover, :focus-within, :has(.cmore[open])) .rt .ra .cmore { visibility: visible; } .card:is(:hover, :focus-within, :has(.cmore[open])) .rt .ra:has(.cmore) .age { visibility: hidden; }
  .rt .pill.solo { padding: 0; } .rt .pill i, .kmeta .pill i { width: 7px; height: 7px; }
  /* Glyphs a third smaller than before, each still a 22 px click target (owner video, 2026-12-09 0:30). */
  .rt .act, .top .cpw .act { width: 22px; height: 20px; } .rt .cmore > summary { font-size: 12px; letter-spacing: 1px; } .top .cpw .act .ic { width: 12px; height: 12px; }
  /* ☆ shows on hover in the star's slot, and stays as a gold ★ once starred (owner, 2026-12-09 4:00 PM). */
  .act.fav::before { content: '☆'; font-size: 13px; line-height: 1; color: var(--r-faint); } .act.fav.on::before { content: '★'; color: var(--r-gold-line); }
  .top > .fav:not(.on) { display: none; } .card:is(:hover, :focus-within) .top > .fav { display: grid; }
  .rt .fav:not(.on) { visibility: hidden; } .card:is(:hover, :focus-within) .rt .fav { visibility: visible; }
  /* Sent to the background: ☁ in the star's slot, always in view, as a ★ is (owner, 2026-12-14). */
  .bgm { font-family: var(--vscode-font-family); font-size: 13px; line-height: 1; color: var(--r-caption); cursor: default; }
  /* A starred card in the one list (or Favorites) drags among the starred: its grip shows on hover, and a line marks where it lands. */
  .card[data-reorder] { position: relative; } .card[data-reorder] .grip { position: absolute; left: 0; top: 9px; width: 9px; font-size: 10px; line-height: 12px; letter-spacing: -2px; color: var(--r-faint); cursor: grab; opacity: 0; text-align: center; }
  .card[data-reorder]:hover .grip { opacity: 1; }
  .card.over-before { box-shadow: 0 -2px 0 var(--r-gold-line); } .card.over-after { box-shadow: 0 2px 0 var(--r-gold-line); }
  /* Home's cards keep the age at the end of their last row. */
  .cbot > .age { margin-left: auto; }
  /* This machine's tab onto the session: a turning arc while it reconnects, a crossed-out tab once it is gone. */
  .hst .cn, .glost .cn { width: 10px; height: 10px; vertical-align: -1px; margin-right: 4px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; }
  .hst.conn-dropped { opacity: 1; color: var(--r-caption); }
  .hst .spin { animation: tabspin 2.4s linear infinite; transform-origin: 50% 50%; } @keyframes tabspin { to { transform: rotate(360deg); } }
  .glost { margin-left: 6px; font-size: 10.5px; color: var(--r-caption); }
  .gh .gact.lnk { border: none; padding: 0; color: var(--vscode-textLink-foreground); font-weight: 600; opacity: 0; } .gh:is(:hover, :focus-within) .gact.lnk { opacity: 1; }
  .cbot .hst .repo { margin-right: 6px; } .cbot .hst .repo::after { content: '·'; margin-left: 6px; }
  .cmore { position: relative; } .cmore > summary { list-style: none; font-size: 13px; line-height: 18px; text-align: center; } .cmore > summary::-webkit-details-marker { display: none; }
  .card:has(.cmore[open]) .acts { display: flex; }
  .cmenu { position: absolute; right: 0; top: 22px; z-index: 6; width: 230px; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--r-edge); background: var(--vscode-menu-background, var(--vscode-sideBar-background)); box-shadow: 0 8px 22px rgba(0,0,0,.3); cursor: default; }
  .cmenu { width: 200px; padding: 4px; }
  .cmenu button { display: block; width: 100%; padding: 4px 6px; text-align: left; font: inherit; font-size: 11.5px; border: 0; border-radius: 5px; background: none; color: var(--r-text); cursor: pointer; } .cmenu button:hover { background: var(--r-glass-hover); }
  .cmenu:has(.k) { width: max-content; min-width: 200px; } .cmenu button:has(.k) { display: flex; gap: 18px; white-space: nowrap; } .cmenu button .k { margin-left: auto; color: var(--r-faint); letter-spacing: .04em; }
  .cmenu button.danger { margin-top: 3px; border-top: 1px solid var(--r-edge); border-radius: 0 0 5px 5px; }
  @keyframes breathe { 50% { opacity: .25; } }
  @keyframes heartbeat { 0%, 100% { opacity: .3; transform: scale(.8); } 15% { opacity: 1; transform: scale(1.15); } 30% { opacity: .55; transform: scale(.95); } 45% { opacity: 1; transform: scale(1.1); } 70% { opacity: .3; transform: scale(.8); } }
  /* A card always shows the same preview; hover only reveals its icons, so nothing moves. */
  .card .ask, .card .line.said { margin-top: 5px; }
  .card .cstrip, .card .thumbs { margin-top: 6px; }
  /* A list's row of chips scrolls sideways, never a second row and never a mixed "+N more" (owner
     video, 2026-10-17; again 2026-12-12 10:47 PM). The Overview's wraps: the exception below. */
  .cstrip { display: flex; gap: 4px; align-items: center; flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; scrollbar-width: thin; scrollbar-color: transparent transparent; }
  .cstrip:hover { scrollbar-color: var(--r-edge) transparent; }
  .cstrip::-webkit-scrollbar { height: 3px; } .cstrip::-webkit-scrollbar-thumb { background: transparent; border-radius: 2px; } .cstrip:hover::-webkit-scrollbar-thumb { background: var(--r-edge); }
  .cstrip > * { flex: none; }
  .cbot .cstrip { flex: 1; min-width: 0; }
  /* The right sidebar's Overview wraps its Made row onto lines; every list keeps one that scrolls (owner, 2026-12-19). */
  body.overview .card.front .fc-made .cstrip { flex-wrap: wrap; row-gap: 4px; }
  /* The card's tint is its state: red asks or blocked, green working, yellow idle. */
  .card.st-stuck, .card.st-blocked { background: color-mix(in srgb, var(--r-bad) 14%, transparent); border-color: color-mix(in srgb, var(--r-bad) 45%, transparent); }
  .card.st-asks { background: color-mix(in srgb, var(--r-warn) 12%, transparent); border-color: color-mix(in srgb, var(--r-warn) 45%, transparent); }
  /* An ask the CLI ranks high or urgent (a High ticket, a long wait) is red like a blocked one (owner video, 2026-11-07 6:49 AM). */
  .card.st-asks.u-high, .card.st-asks.u-urgent { background: color-mix(in srgb, var(--r-bad) 14%, transparent); border-color: color-mix(in srgb, var(--r-bad) 45%, transparent); }
  .card.st-working, .card.st-waiting { background: color-mix(in srgb, var(--r-ok) 9%, transparent); border-color: color-mix(in srgb, var(--r-ok) 32%, transparent); }
  /* Amber is only for an ask now, so a finished turn is the plain card (owner video, 2026-10-22 8:50 AM). */
  .card.st-idle, .card.st-review, .card.st-met { background: var(--r-glass); border-color: var(--r-edge); }
  .card.st-asks:hover, .card.st-stuck:hover, .card.st-blocked:hover, .card.st-working:hover, .card.st-waiting:hover, .card.st-idle:hover, .card.st-review:hover, .card.st-met:hover { filter: brightness(1.15); }
  .card:has(.mmore[open]) { filter: none; } /* a filter would make the card the fixed list's frame */
  .card .age.wait { color: var(--r-bad); font-variant-numeric: tabular-nums; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .pill .wait { font-variant-numeric: tabular-nums; font-weight: 600; }
  .pill.st-asks i, .pill.st-stuck i { position: relative; overflow: visible; }
  .pill.st-stuck i::after { content: ''; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid var(--r-bad); opacity: 0; animation: askring 2.4s ease-out infinite; }
  .pill.st-asks i::after { content: ''; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid var(--r-warn); opacity: 0; animation: askring 2.4s ease-out infinite; }
  @keyframes askring { 0% { transform: scale(.4); opacity: .7; } 70%, 100% { transform: scale(1.5); opacity: 0; } }
  /* A question that just arrived: the card glows three times, then rests. */
  .card.fresh { animation: askglow 1.1s ease-in-out 3; }
  @keyframes askglow { 0%, 100% { box-shadow: 0 0 0 0 transparent; } 45% { background: var(--r-warn-tint); box-shadow: 0 0 0 2px var(--r-warn); } }
  .card.flash { animation: flashsel .9s ease-out; }
  @keyframes flashsel { 0% { box-shadow: 0 0 0 2px var(--r-gold-line); } 100% { box-shadow: 0 0 0 0 transparent; } }
  .ic.mark { width: 11px; height: 11px; }
  .card .line { color: var(--r-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .card .line.said { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .card .line.said.one { -webkit-line-clamp: 1; margin-top: 2px; }
  /* The agent's latest update: its title alone, bold when important or blocked, red while blocked (owner, 2026-12-08). */
  .card .line.upd { margin-top: 5px; display: flex; align-items: baseline; gap: 6px; min-width: 0; color: var(--r-text); }
  .card .line.upd b, .card .line.upd .upd-t { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .card .line.upd b { font-weight: 600; }
  .card .line.upd.lv-blocked b { color: var(--r-bad); }
  .card.compact .line.said { -webkit-line-clamp: 1; } .card.compact .ask, .card.compact .line.said { margin-top: 3px; }
  .card .line.live { color: var(--r-caption); margin-top: 3px; } .card .line .cmd { font-family: var(--vscode-editor-font-family); font-size: 11px; } .card .line .tool { font-weight: 600; font-size: 11px; }
  .card .ask { display: block; padding: 6px 8px; border-radius: 6px; background: var(--r-warn-tint); color: var(--r-text); font-size: 12px; line-height: 1.4; cursor: default; }
  /* An ask is one line (two when long): the question, the Lead's ★ draft and ▾; no label, the card's color says it (owner video, 2026-11-07 0:40–1:23). */
  .card .ask .aline { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
  .card .ask .aline .q { flex: 1 1 150px; min-width: 0; }
  .card .ask .rec { flex: 0 1 auto; max-width: 100%; display: inline-flex; align-items: center; gap: 4px; min-width: 0; font: inherit; font-size: 11.5px; font-weight: 600; padding: 2px 8px; border: 1px solid var(--r-gold-line); border-radius: 6px; background: var(--r-glass); color: var(--r-text); cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card .ask .rec .rs { color: var(--r-gold-line); } .card .ask .rec:hover, .card .ask .rec:focus-visible { background: var(--r-glass-hover); outline: none; }
  .card .ask .amore-t { flex: none; border: 0; background: none; color: var(--r-caption); cursor: pointer; font-size: 11px; padding: 2px 4px; border-radius: 4px; } .card .ask .amore-t:hover { background: var(--r-glass-hover); color: var(--r-text); }
  .card:not(.ask-open) .ask.hasrec .amore { display: none; } .card.ask-open .ask .amore-t { transform: rotate(180deg); }
  .card:is(.st-stuck, .st-blocked, .u-high, .u-urgent) .ask { background: color-mix(in srgb, var(--r-bad) 14%, transparent); }
  /* An ended card opens in place: ▶ Resume and how long it ran. Sessions with nothing in them sit behind Show. */
  .ended-x { display: none; align-items: center; gap: 8px; margin-top: 6px; font-size: 11px; color: var(--r-caption); } .card.open .ended-x { display: flex; }
  .ended-x .rsm { display: inline-flex; align-items: center; gap: 4px; font: inherit; font-size: 11.5px; font-weight: 600; padding: 2px 8px; border: 1px solid var(--r-edge); border-radius: 6px; background: var(--r-glass); color: var(--r-text); cursor: pointer; } .ended-x .rsm:hover { background: var(--r-glass-hover); } .ended-x .rsm .ic { width: 10px; height: 10px; }
  .emptyrow { font-size: 11px; color: var(--r-caption); padding: 1px 4px; } .empties { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; } .empties[hidden] { display: none; }
  .card .ask .q { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .card .ask .q[data-expand] { cursor: zoom-in; } body.board .card .ask .q[data-expand] { cursor: pointer; } .card.ask-open .ask .q { display: block; cursor: zoom-out; } .card .ask .q.full { display: block; }
  .card .ask .q.cmdq { font-family: var(--vscode-editor-font-family); font-size: 11px; }
  .card .ask [hidden] { display: none !important; }
  .card .opts, .kask .opts { display: flex; flex-direction: column; gap: 3px; margin-top: 5px; }
  .card .opt, .kask .opt { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 6px; min-width: 0; text-align: left; font: inherit; font-size: 11.5px; line-height: 1.35; padding: 3px 7px; border: 1px solid var(--r-edge); border-radius: 5px; background: var(--r-glass); color: var(--r-text); cursor: pointer; }
  .card .opt:hover, .card .opt:focus-visible, .kask .opt:hover, .kask .opt:focus-visible { background: var(--r-glass-hover); border-color: var(--r-warn); outline: none; }
  .card .opt .k, .kask .opt .k { flex: none; font-size: 10.5px; color: var(--r-faint); font-variant-numeric: tabular-nums; }
  .card .opt .ol, .kask .opt .ol { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card .opt small { flex-basis: 100%; padding-left: 13px; color: var(--r-caption); font-size: 11px; }
  .card .alt { display: flex; gap: 12px; margin-top: 4px; }
  .card .lnk { background: none; border: 0; padding: 0; font: inherit; font-size: 11px; color: var(--vscode-textLink-foreground); cursor: pointer; } .card .lnk:hover { text-decoration: underline; }
  .card .aother input { width: 100%; box-sizing: border-box; margin-top: 5px; font: inherit; font-size: 11.5px; padding: 3px 6px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--r-edge)); border-radius: 4px; }
  .card .asend, .kask .asend { margin-top: 5px; font-size: 11.5px; color: var(--r-text-2); } .card .asend.err { color: var(--r-bad); }
  .chip { display: inline-flex; align-items: center; gap: 3px; max-width: 170px; padding: 1px 6px 1px 4px; border-radius: 5px; border: 1px solid var(--r-edge); color: var(--r-caption); font-family: var(--vscode-editor-font-family); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  a.chip { text-decoration: none; cursor: pointer; } a.chip:hover { border-color: var(--r-caption); color: var(--r-text); }
  .chip.pr-ok { color: var(--r-ok); } .chip.pr-bad { color: var(--r-bad); } .chip.pr-warn { color: var(--r-warn); }
  .thumbs { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; margin-top: 3px; }
  .fc-act .fc-at .th { display: inline-block; vertical-align: middle; width: 46px; height: 29px; margin: 1px 3px; }
  .th { position: relative; height: 40px; border-radius: 4px; overflow: hidden; border: 1px solid var(--r-edge); display: block; flex: none; }
  .th { width: 64px; } .card .th { width: 54px; height: 34px; aspect-ratio: 54 / 34; contain: strict; background: var(--r-well); } .th.in { outline: 1.5px dashed var(--r-faint); outline-offset: 1px; } .th img { width: 100%; height: 100%; object-fit: cover; display: block; } .th:hover { border-color: var(--r-gold-line); }
  .th i { position: absolute; left: 3px; bottom: 3px; font-style: normal; font-size: 9px; background: rgba(0,0,0,.62); color: #fff; border-radius: 3px; padding: 0 3px; }
  .th b { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0,0,0,.45); color: #fff; font-size: 11px; }
  .confirm { margin-top: 8px; padding: 8px; border-radius: 7px; background: var(--r-warn-tint); color: var(--r-text-2); font-size: 11.5px; display: grid; gap: 6px; cursor: default; }
  .confirm .cb { display: flex; gap: 6px; } .confirm button, .bulk button { font: inherit; font-size: 11px; border: 1px solid var(--r-edge); background: none; color: var(--r-text); border-radius: 5px; padding: 2px 9px; cursor: pointer; }
  .confirm .danger { color: var(--r-warn); border-color: var(--r-warn); }
  .bulk { position: sticky; bottom: 6px; display: flex; gap: 8px; align-items: center; margin-top: 8px; padding: 6px 8px; border-radius: 9px; font-size: 11.5px; }
  .bulk { background: var(--vscode-menu-background, var(--vscode-sideBar-background)); border: 1px solid var(--r-faint); box-shadow: 0 8px 22px rgba(0,0,0,.3); }
  .snz { margin: 6px 12px 0; font-size: 11px; color: var(--r-faint); }
  .snz button { font: inherit; color: inherit; background: none; border: 0; padding: 0; text-decoration: underline; cursor: pointer; }
  .bulk span { flex: 1; }
  .bulk[hidden], .menu[hidden] { display: none; }
  .reveal { position: fixed; z-index: 20; pointer-events: none; border-radius: 8px; border: 1px solid var(--r-faint); background: var(--vscode-sideBar-background); padding: 3px; display: none; }
  .reveal img { display: block; max-width: 260px; max-height: 180px; border-radius: 5px; } .reveal span { display: block; font-size: 10.5px; color: var(--r-caption); padding: 3px 2px 0; }
  .card .top .hx { width: 14px; height: 14px; border-radius: 3px; }
  .card .top .fork { flex: none; display: inline-flex; color: var(--r-caption); }
  /* ☆ on hover, ★ kept on a favorite; it always holds its place, so the row never moves. */
  .fav-ic { color: var(--r-gold-line); font-size: 13px; }
  .card .line.said.you b { font-weight: 600; color: var(--r-caption); margin-right: 2px; }
  .ttl-edit { width: 100%; box-sizing: border-box; font: inherit; font-weight: 600; font-size: 12.5px; padding: 0 4px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-focusBorder); border-radius: 4px; outline: none; }
  ${logoCss}
  /* An Undo or a refusal floats at the panel's foot for 6 s, over the list like the reply box. */
  .hnote { position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%); z-index: 30; max-width: calc(100vw - 24px); display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--r-edge); background: var(--vscode-menu-background, var(--vscode-sideBar-background)); box-shadow: 0 6px 18px rgba(0,0,0,.18); font-size: 11.5px; color: var(--r-text-2); white-space: nowrap; }
  .hnote span { overflow: hidden; text-overflow: ellipsis; } .hnote[hidden] { display: none; }
  .hnote button { font: inherit; font-weight: 600; color: var(--r-text); background: none; border: 0; padding: 0; text-decoration: underline; cursor: pointer; }
  [aria-busy="true"] { cursor: progress; }
  .act.copied svg { opacity: 0; } .act.copied { position: relative; } .act.copied::after { content: '✓'; position: absolute; inset: 0; display: grid; place-items: center; color: var(--r-text-2); }
  /* ⇅ lives in VS Code's row (or ⋯); its menu drops from the panel's top-right corner. */
  .sctl { position: fixed; top: 0; right: 8px; height: 0; z-index: 20; } .sctl .shead { margin: 0; } .sctl [data-menu], .sctl .icon[disabled] { visibility: hidden; height: 0; } .sctl .menu { top: 4px; }
  /* Ticket detail and Settings (PHNX-4329). */
  button.primary { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: 0; border-radius: 4px; padding: 5px 9px; cursor: pointer; font: inherit; font-weight: 600; align-self: flex-start; }
  button.primary:hover { background: var(--vscode-button-hoverBackground, var(--vscode-button-background)); }
  /* A ticket row: ▶ shows on hover; its peek unfolds under it, inside the same hover tone. */
  .tli { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; border-radius: 6px; }
  .tli .trow { flex: 1; min-width: 0; grid-template-columns: auto minmax(0,1fr); align-items: center; }
  .tli .sub .pri { display: inline-flex; width: 10px; height: 9px; gap: 1px; margin: 0 5px 0 0; vertical-align: -1px; } .tli .sub .pri i { width: 2px; }
  .iav.nobody { border: 1px dashed var(--r-edge); background: none; }
  /* A title longer than its row scrolls to its end and back while the pointer is on it. */
  .tli.mq .t { text-overflow: clip; } .tli.mq .t > span { display: inline-block; animation: tmq var(--mqs) ease-in-out .5s infinite alternate; }
  @keyframes tmq { to { transform: translateX(var(--mq)); } }
  .tli .who { margin-left: 0; }
  .tag { display: inline-flex; align-items: center; gap: 3px; height: 22px; padding: 0 4px; border: 1px solid transparent; border-radius: 6px; background: none; color: var(--r-caption); cursor: pointer; }
  .tag:hover { border-color: var(--r-edge); background: var(--r-glass-hover); } .tag .hx { width: 14px; height: 14px; }
  .tag i[class^="d-"] { width: 6px; height: 6px; border-radius: 50%; display: block; background: var(--r-faint); } .tag .n { font-size: 10px; color: var(--r-faint); }
  .tag i.d-move { background: var(--r-warn); } .tag i.d-running { background: var(--r-ok); } .tag i.d-review { background: var(--r-info); }
  .tli:hover .pro, .tli.peek .pro { opacity: 1; }
  .tli:hover, .tli.peek { background: var(--r-glass-hover); } .tli .trow:hover { background: none; }
  .tpeek { flex-basis: 100%; padding: 0 8px 8px 24px; display: flex; flex-direction: column; gap: 6px; }
  .tpeek[hidden] { display: none; }
  .tpeek .tbody { font-size: 12px; line-height: 1.45; color: var(--r-text-2); overflow-wrap: anywhere; }
  .tpeek .tbody p { margin: 3px 0; } .tpeek h4 { margin: 6px 0 2px; font-size: 12px; }
  .tpeek ul { list-style: disc; padding-left: 18px; margin: 3px 0; }
  .tpeek code, .tpeek pre { font-family: var(--vscode-editor-font-family); font-size: 11px; }
  .tpeek pre { white-space: pre-wrap; background: var(--r-well); border-radius: 6px; padding: 6px; }
  .tpeek a { color: var(--vscode-textLink-foreground); }
  .tpeek .none { color: var(--r-caption); font-size: 11px; }
  .tpeek .onit { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .tpeek .ons { display: grid; min-width: 0; text-align: left; font: inherit; color: var(--r-text); background: none; border: 1px solid var(--r-edge); border-radius: 7px; padding: 5px 7px; cursor: pointer; }
  .tpeek .ons:hover { background: var(--r-glass-hover); }
  .tpeek .ons b { font-weight: 600; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tpeek .ons small { color: var(--r-caption); font-size: 10.5px; }
  .settings { padding: 4px 2px 16px; }
  .settings .sh { font-size: 10.5px; letter-spacing: .06em; text-transform: uppercase; color: var(--r-faint); margin: 14px 0 4px; }
  .settings .srow { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--r-edge); cursor: pointer; }
  .settings .srow b { display: block; font-weight: 500; } .settings small { display: block; color: var(--r-caption); font-size: 11px; }
  .settings .krow { display: grid; grid-template-columns: 64px minmax(0, 1fr) 96px; align-items: center; gap: 6px; padding: 4px 0; }
  .settings .krow small { display: inline; margin-left: 4px; }
  .settings .kbd { font-family: var(--vscode-editor-font-family); font-size: 10.5px; border: 1px solid var(--r-edge); border-radius: 4px; padding: 1px 4px; text-align: center; background: none; color: inherit; cursor: pointer; }
  .settings .kbd:hover { background: var(--r-glass-hover); }
  .settings kbd { font-family: var(--vscode-editor-font-family); font-size: 10.5px; border: 1px solid var(--r-edge); border-radius: 4px; padding: 1px 4px; text-align: center; }
  .settings select { font: inherit; font-size: 11px; color: var(--vscode-dropdown-foreground, var(--r-text)); border: 1px solid var(--vscode-dropdown-border, var(--r-edge)); border-radius: 4px; background: var(--vscode-dropdown-background, var(--r-glass)); padding: 2px; }
  .settings .auto { font-size: 11px; color: var(--r-caption); padding-left: 3px; }
  .settings .foot { color: var(--r-caption); font-size: 11px; margin-top: 14px; }
  .settings .shsub { text-transform: none; letter-spacing: 0; margin-left: 4px; }
  .settings .sjump { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; gap: 4px; padding: 6px 0 8px; background: var(--vscode-sideBar-background); border-bottom: 1px solid var(--r-edge); }
  .settings .sjump button { font: inherit; font-size: 11px; padding: 2px 8px; border-radius: 10px; border: 1px solid var(--r-edge); background: var(--r-glass); color: var(--r-text-2); cursor: pointer; }
  .settings .sjump button:hover { background: var(--r-glass-hover); color: var(--r-text); }
  .settings .sset { margin-top: 18px; scroll-margin-top: 40px; }
  .settings .st { margin: 0 0 2px; font-size: 13px; font-weight: 600; color: var(--r-text); }
  .settings .st .shsub { font-size: 11px; font-weight: 400; color: var(--r-faint); }
  .settings .sset > .sh:first-of-type, .settings .cardset > .sh:first-child { margin-top: 6px; }
  .cardpv { position: sticky; bottom: 0; z-index: 2; margin: 14px -2px 0; padding: 8px 8px 7px; border: 1px solid var(--r-edge); border-radius: 10px; background: var(--vscode-sideBar-background); box-shadow: 0 -12px 24px -16px rgba(0,0,0,.35); }
  .cpv-head { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; }
  .cpv-head b { font-size: 10.5px; letter-spacing: .06em; text-transform: uppercase; color: var(--r-caption); font-weight: 500; }
  .cpv-seg { display: inline-flex; border: 1px solid var(--r-edge); border-radius: 6px; overflow: hidden; }
  .cpv-seg button { font: inherit; font-size: 11px; padding: 2px 9px; border: 0; background: none; color: var(--r-caption); cursor: pointer; }
  .cpv-seg button + button { border-left: 1px solid var(--r-edge); }
  .cpv-seg button[aria-selected="true"] { background: var(--r-glass-hover); color: var(--r-text); }
  .cpv-nav { margin-left: auto; display: flex; align-items: center; gap: 2px; font-size: 11px; color: var(--r-caption); white-space: nowrap; }
  .cpv-nav button { border: 0; background: none; color: var(--r-text-2); font-size: 14px; width: 20px; height: 20px; border-radius: 5px; cursor: pointer; } .cpv-nav button:hover { background: var(--r-glass-hover); }
  .cpv-pane { max-height: 42vh; overflow-y: auto; }
  .cpv-pane .card { margin: 0; }
  .cpv-cap { min-height: 15px; margin-top: 6px; font-size: 11px; color: var(--r-caption); }
  .cpv-none { margin: 4px 2px; color: var(--r-caption); font-size: 11.5px; }
  .cardpv .cpv-hl, .cardpv .cpv-ring { outline: 1.5px solid var(--r-gold-line); outline-offset: 2px; border-radius: 4px; }
  @keyframes cpvRing { from { box-shadow: 0 0 0 0 var(--r-gold-line); } to { box-shadow: 0 0 0 7px transparent; } }
  .cardpv .cpv-ring { animation: cpvRing .9s ease-out 1; }
  @media (prefers-reduced-motion: reduce) { .cardpv .cpv-ring { animation: none; } }
  .settings .drow { display: grid; grid-template-columns: 16px minmax(0, 1fr) 22px; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--r-edge); }
  .settings .drow input { margin: 0; }
  .settings .dname { min-width: 0; } .settings .dname b { font-weight: 500; margin-right: 6px; }
  .settings .dname small { font-variant-numeric: tabular-nums; }
  .settings .drow.out b, .settings .drow.out small { opacity: .6; }
  .settings .dskip { font-size: 10.5px; color: var(--r-bad); border: 1px solid currentColor; border-radius: 4px; padding: 0 4px; white-space: nowrap; }
  .settings .dskip.quiet { color: var(--r-faint); }
  .settings .dlow { color: var(--r-warn); } .settings .dfull { color: var(--r-bad); }
  .settings .dstar { font: inherit; font-size: 15px; line-height: 1; background: none; border: none; color: var(--r-faint); cursor: pointer; padding: 2px; border-radius: 4px; }
  .settings .dstar[aria-pressed="true"] { color: var(--r-gold-line); } .settings .dstar:hover { background: var(--r-glass-hover); }
  .settings .doff { color: var(--r-faint); font-size: 11px; padding: 6px 0; border-bottom: 1px solid var(--r-edge); }
  .settings .err { color: var(--r-bad); }
  .settings .rbtn { flex: none; font: inherit; font-size: 11.5px; padding: 2px 10px; border-radius: 5px; border: 1px solid var(--r-edge); background: var(--r-glass); color: var(--r-text); cursor: pointer; } .settings .rbtn:hover { background: var(--r-glass-hover); }
  /* ⌘K: the session palette, drawn over the list (owner video, 2026-10-19 1:42 AM). */
  .kscrim { position: fixed; inset: 0; z-index: 30; background: color-mix(in srgb, var(--vscode-sideBar-background) 55%, transparent); display: flex; justify-content: center; align-items: flex-start; padding: 36px 8px 8px; }
  .kscrim[hidden], .kql[hidden] { display: none; }
  .kpal { width: 100%; max-width: 640px; max-height: calc(100vh - 52px); display: flex; flex-direction: column; border: 1px solid var(--r-edge); border-radius: 10px; background: var(--vscode-menu-background, var(--vscode-sideBar-background)); box-shadow: 0 16px 44px rgba(0,0,0,.35); overflow: hidden; }
  .kpal input { flex: none; border: 0; border-bottom: 1px solid var(--r-edge); padding: 10px 12px; font: inherit; font-size: 13px; color: var(--vscode-input-foreground); background: transparent; outline: none; }
  .klist { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; padding: 4px; }
  .krow { display: grid; grid-template-columns: 16px minmax(min(45%, 9em), 1fr) minmax(0, max-content); column-gap: 8px; min-width: 0; row-gap: 5px; align-items: center; padding: 9px 10px; border-radius: 8px; cursor: pointer; }
  .krow + .krow { margin-top: 2px; }
  .krow[hidden] { display: none; }
  .krow:hover { background: var(--r-glass-hover); } .krow[aria-selected="true"] { background: var(--r-selected, var(--r-glass-hover)); box-shadow: inset 2px 0 0 var(--r-gold-line); }
  .krow .hx { width: 14px; height: 14px; border-radius: 3px; grid-row: 1; }
  .krow .kt { grid-column: 2; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; font-size: 13px; }
  .kstar { flex: none; width: 22px; height: 20px; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--r-faint); font-size: 12px; line-height: 20px; cursor: pointer; opacity: 0; }
  .krow:hover .kstar, .krow[aria-selected="true"] .kstar, .kstar:focus-visible, .kstar[aria-pressed="true"] { opacity: 1; }
  .kstar[aria-pressed="true"] { color: var(--r-text-2); } .kstar:hover { background: var(--r-glass-hover); color: var(--r-text); }
  .krow .kapp { grid-column: 1; grid-row: 2; display: grid; place-items: center; width: 16px; height: 16px; }
  .krow .kapp .appic, .krow .kapp .gi { width: 14px; height: 14px; } .krow .kapp.far { opacity: .55; }
  .krow.open { background: var(--r-selected, var(--r-glass-hover)); }
  .krow .kopen { grid-column: 1 / -1; cursor: default; padding: 4px 0 2px 24px; }
  .krow .kopen p { margin: 0 0 6px; font-size: 11.5px; line-height: 1.45; color: var(--r-caption); white-space: normal; }
  .kask { padding: 7px 9px; border-radius: 6px; background: var(--r-warn-tint); font-size: 12px; line-height: 1.4; }
  .kask .q { white-space: pre-wrap; }
  .kask [data-ask-input] { width: 100%; box-sizing: border-box; margin-top: 6px; padding: 4px 7px; border: 1px solid var(--r-edge); border-radius: 5px; background: var(--r-glass); color: var(--r-text); font: inherit; font-size: 11.5px; outline: none; }
  .kask [data-ask-input]:focus { border-color: var(--vscode-focusBorder); }
  .ksep { padding: 10px 10px 4px; font-size: 10.5px; letter-spacing: .04em; color: var(--r-caption); border-top: 1px solid var(--r-edge); margin-top: 4px; }
  /* The same three slots as a card's title row: ☆, the age, the dot at the right edge. */
  .krow .kmeta { grid-column: 3; display: grid; grid-template-columns: var(--slot-star) var(--slot-age) var(--slot-dot); align-items: center; justify-items: center; justify-self: end; white-space: nowrap; font-family: var(--vscode-editor-font-family); font-size: 10.5px; color: var(--r-faint); }
  .krow .kmeta .kw { justify-self: end; }
  /* A row's PRs, pages and images scroll sideways; the edge that hides more fades (owner, 2026-11-11 11:18 PM). */
  .krow .ksub { grid-column: 2 / 4; display: flex; align-items: center; gap: 5px; min-width: 0; overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; scrollbar-width: none; white-space: nowrap; font-size: 11.5px; color: var(--r-caption); }
  .krow .ksub::-webkit-scrollbar { display: none; }
  .krow .ksub.fr { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent); }
  .krow .ksub.fl { -webkit-mask-image: linear-gradient(to left, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(to left, #000 calc(100% - 28px), transparent); }
  .krow .ksub.fl.fr { -webkit-mask-image: linear-gradient(to right, transparent, #000 28px, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(to right, transparent, #000 28px, #000 calc(100% - 28px), transparent); }
  .krow .ksub > * { flex: none; }
    .krow .chip[data-page] { max-width: 220px; } .krow .chip .kc { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .krow .knote { grid-column: 2 / 4; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--r-caption); }
  .krow .knote.kalt:not(.why) { display: none; }
  /* What was typed, marked where the row shows it, as a browser's find marks it (owner, 2026-12-09). */
  .krow mark.khit { background: #ffe14d; color: #1f1c16; border-radius: 2px; padding: 0 1px; }
  .kother { order: 90; display: flex; justify-content: space-between; align-items: center; gap: 8px; margin: 4px; padding: 7px 10px; border: 1px dashed var(--r-edge); border-radius: 8px; background: none; color: var(--r-caption); font: inherit; font-size: 11.5px; text-align: left; cursor: pointer; }
  .kother b { color: var(--r-text); font-weight: 600; } button.kother:hover { background: var(--r-glass-hover); } div.kother { cursor: default; }
  .krow .kmeta .pill { flex: none; }
  /* ⌘K palette rows. */
  .krow.ended { opacity: .55; }
  .kth { display: block; width: 46px; height: 28px; border-radius: 4px; overflow: hidden; border: 1px solid var(--r-edge); outline: 1.5px dashed var(--r-faint); outline-offset: 1px; background: var(--r-well); cursor: zoom-in; }
  .kth img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .kfoot { flex: none; padding: 5px 12px; font-size: 10.5px; color: var(--r-faint); border-top: 1px solid var(--r-edge); }
  .kempty { padding: 10px 8px; color: var(--r-caption); }
  .kql { position: fixed; inset: 0; z-index: 40; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; }
  .kql figure { margin: 0; text-align: center; max-width: 94vw; } .kql img { max-width: 94vw; max-height: 82vh; border-radius: 8px; box-shadow: 0 20px 60px rgba(0,0,0,.5); }
  .kql figcaption { color: #fff; font-size: 11.5px; margin-top: 6px; }
  @media (prefers-reduced-motion: reduce) { .pring.v-run .arc, .pring.merging .arc, .pring.v-merged, .prfix[disabled], .st-working.pill i, .chip.mi .pd-run, .fc-doing i, .ring .arc, .pill.st-asks i::after, .pill.st-stuck i::after, .card.fresh, .card.flash, .tli.mq .t > span, .hst .spin { animation: none; } .gh .car { transition: none; } }
</style>
</head>
<body${kind === 'panel' ? '' : ` class="${kind}"`}>
${SERVICE_SPRITE}
<div class="frow" hidden>
  ${board ? BOARD_TITLE : ''}<label class="hfind"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/></svg><input type="search" data-find placeholder="${board ? 'Filter everything' : 'Filter'}" aria-label="Filter" spellcheck="false" autocomplete="off">${board ? '<kbd>⌘F</kbd>' : ''}</label>${board ? BOARD_TOOLS : ''}
</div>
<div class="sctl">${tabHead(null)}</div>
<span class="hnote" role="status" aria-live="polite" hidden></span>
<main role="tabpanel"><div class="empty">Loading…</div></main>
<div class="kscrim" hidden><div class="kpal" role="dialog" aria-label="Search sessions"><input id="kq" placeholder="Search sessions" autocomplete="off" spellcheck="false" aria-controls="klist"><div class="klist" id="klist" role="listbox"></div><div class="kfoot">This window's sessions · asks first · ↑↓ ↵ · esc</div></div></div>
<div class="kql" hidden><figure><img alt=""><figcaption></figcaption></figure></div>${board ? BOARD_OVERLAYS : ''}
<script nonce="${n}">
  const vscode = acquireVsCodeApi();
  const main = document.querySelector('main');
  // The Sessions tab (⌘⇧K): a card click goes to its session, the pointer on a card shows it in the
  // panel's pinned card; the filter and its views always show.
  const BOARD = ${board};
  const SIDE = ${kind === 'panel'};
  const ctl = document.querySelector('.sctl');
  const EMPTY_HEAD = ${JSON.stringify(tabHead(null))};
${PATCH_SCRIPT}
${THUMB_SCRIPT}
${REPLY_SCRIPT}
  ${relTime}
  ${autoLeft}
${MADE_SCRIPT}
  // The pinned card's Made shelf: drawn from its data-made when that changes; the
  // patch keeps it otherwise (data-keep), so a scrolled shelf stays put.
  function drawFrontMade() {
    const slot = main.querySelector('.front-pin .fc-made[data-made]');
    if (!slot || slot.__made === slot.dataset.made) return;
    slot.__made = slot.dataset.made;
    slot.innerHTML = renderMadeShelf(JSON.parse(slot.dataset.made), null);
    observeThumbs(slot);
  }
  // The page beside the front agent (src/vscode/pagePanel.vscode.ts): its chip or tile on the
  // pinned card is marked, again after every patch, which resets a chip's classes.
  let besideUrl = '';
  function markBeside() {
    for (const el of main.querySelectorAll('.front-pin .beside')) el.classList.remove('beside');
    if (!besideUrl) return;
    for (const el of main.querySelectorAll('.front-pin .fc-made [data-url]')) {
      if (el.dataset.url !== besideUrl) continue;
      el.classList.add('beside');
      const chip = el.closest('.chip.mi');
      if (chip) chip.classList.add('beside');
    }
  }
  // The pinned card's activity box stays at its newest step unless you scrolled up in it.
  // A card click keeps the clicked card where it was on screen: the pinned card above
  // it changes height when its tab comes forward, so each redraw for the next 2 s moves
  // the scroll by as much as the card moved, until the pinned card is the clicked one
  // (owner video, 2026-10-19 1:32 AM: "it just goes to the top").
  let anchor = null;
  // The filter bar over the Sessions list: every word typed must appear in a listed card's
  // title or words; groups with none left fold away. The pinned card always stays.
  // One filter box under the tabs on every tab (owner video, 2026-10-27 1:19 PM): it filters what
  // the tab lists, and each tab keeps its own words.
  const findBox = document.querySelector('.hfind [data-find]');
  const findWords = {};
  const frow = document.querySelector('.frow');
  function syncFind(tab) {
    findBox.value = findWords[tab] || '';
    // A tab with words shows its field; one without shows none. The Sessions tab always shows it.
    frow.hidden = !BOARD && !findBox.value;
  }
  // Every word typed must appear in a card (the Sessions tab also reads the full names its chips
  // carry, a PR's title or a page's path), or in an Artifacts tile's name, path and session.
  // A card's words as you see them: a grown card's hidden lines (Settings › Hover a card) do not match.
  const seenText = (c) => { const g = c.querySelector(':scope > .gx'); return g ? c.textContent.replace(g.textContent, '') : c.textContent; };
  function applyFind() {
    const words = findBox.value.toLowerCase().split(/\\s+/).filter(Boolean);
    findWords[current] = findBox.value;
    const groups = [...main.querySelectorAll(':scope > .grp, :scope > .pcol > .grp, :scope > .rgrp, :scope > details, :scope > .lead')];
    const rows = (g) => g.querySelectorAll('.items .card, li.prli, li.tli, .lt');
    const hit = (c) => words.every((w) => ((c.dataset.title || '') + ' ' + seenText(c) + (BOARD ? ' ' + [...c.querySelectorAll('.chip.mi [data-made-key][title]')].map((t) => t.title).join(' ') : '')).toLowerCase().includes(w));
    let shown = 0;
    for (const grp of groups) {
      let left = 0;
      for (const c of rows(grp)) { const on = hit(c); c.style.display = on ? '' : 'none'; if (on) left++; }
      if (!grp.classList.contains('lead')) grp.hidden = !!words.length && !left && !grp.classList.contains('closed');
      shown += left;
    }
    if (BOARD) shown += boardFind(words, hit);
    const none = main.querySelector('.nofind');
    if (none) none.hidden = !words.length || shown > 0;
  }
  // Home: Needs you counts what the words leave; the rail narrows with it; Columns repacks.
  // Artifacts' All is the page's own state, set again after every patch (a patch redraws the rail as drawn).
  let artsAll = !!(vscode.getState() || {}).artsAll;
  function boardFind(words, hit) {
    let left = 0;
    for (const w of main.querySelectorAll('.lane .lw')) { const c = w.querySelector('.card'); const on = !!c && hit(c); w.style.display = on ? '' : 'none'; if (on) left++; }
    const lane = main.querySelector('.lane');
    if (lane) { lane.querySelector('.lh .n').textContent = String(left); lane.querySelector('.lempty').hidden = left > 0; }
    // The rail narrows with the board: its tiles by the same words, a page by its title, address and session.
    for (const t of main.querySelectorAll('.rail .at')) t.style.display = words.every((w) => t.dataset.hay.includes(w)) ? '' : 'none';
    for (const r of main.querySelectorAll('.rail .prow')) r.style.display = words.every((w) => (r.textContent + ' ' + (r.dataset.page || r.dataset.openPage)).toLowerCase().includes(w)) ? '' : 'none';
    for (const r of main.querySelectorAll('.rail .xrow')) r.style.display = words.every((w) => r.textContent.toLowerCase().includes(w)) ? '' : 'none';
    // While words filter, every artifact the words leave shows, not only the newest six.
    const rail = main.querySelector('.rail');
    if (rail) {
      rail.classList.toggle('finding', words.length > 0);
      rail.classList.toggle('arts-all', artsAll);
      const all = rail.querySelector('[data-rall]');
      if (all) { all.setAttribute('aria-expanded', String(artsAll)); all.textContent = artsAll ? 'Fewer' : 'All'; }
    }
    if (boardLayout === 'cols') packColumns();
    return left;
  }
  findBox.addEventListener('input', applyFind);
  // ⌘K (or 🔍 in VS Code's row) is the one search: the session palette, except on Review and
  // Issues, where it filters the list until Esc (owner, 2026-11-05 2:21 AM: "it doesn't show up
  // unless the user says command K").
  function find() {
    if (BOARD) { findBox.focus(); findBox.select(); return; }
    if (current !== 'prs' && current !== 'tickets') { if (kscrim.hidden) vscode.postMessage({ type: 'search' }); else { kq.focus(); kq.select(); } return; }
    frow.hidden = false; findBox.focus(); findBox.select();
  }
  findBox.addEventListener('blur', () => { if (!findBox.value && !BOARD) frow.hidden = true; });
  findBox.addEventListener('keydown', (e) => { if (e.key === 'Escape') { findBox.value = ''; applyFind(); findBox.blur(); e.stopPropagation(); } });
  // Home: Enter on a typed address opens it in the built-in browser, as the Pages tab's search box did.
  if (BOARD) findBox.addEventListener('keydown', (e) => {
    const typed = findBox.value.trim();
    // A scheme opens as typed; a bare host must not end like a file name (package.json, index.ts).
    const address = /^(https?:[/][/]|file:[/][/])[^\\s]+$/i.test(typed)
      || (/^localhost(:[0-9]+)?([/][^\\s]*)?$|^([a-z0-9-]+[.])+[a-z]{2,24}(:[0-9]+)?([/][^\\s]*)?$/i.test(typed) && !/[.](json|jsonc|ts|tsx|js|jsx|mjs|cjs|md|html?|css|py|sh|txt|ya?ml|toml|lock|log|png|jpe?g|gif|svg|pdf|zip|go|rs|java|rb|swift|kt|c|h|cpp|vsix)$/i.test(typed));
    if (e.key === 'Enter' && address) { e.preventDefault(); vscode.postMessage({ type: 'openPage', url: typed, external: e.metaKey || e.ctrlKey }); }
  });
  // The ⇅ menu sits in the tab row (Review) or on the list's first group header (Sessions).
  function openMenu() { return document.querySelector('.menu:not([hidden])'); }
  // A page can hold more than one menu (⇅ and the list bar's sort): one is open at a time, and a redraw re-opens that one by its trigger's place.
  function closeMenus(keep) { for (const m of document.querySelectorAll('.menu:not([hidden])')) if (m !== keep) { m.hidden = true; m.parentElement.querySelector(':scope > [data-menu]')?.setAttribute('aria-expanded', 'false'); } }
  const menuTriggers = () => [...document.querySelectorAll('[data-menu]')];
  function cardsOf(attr, value) { return [...main.querySelectorAll('.card[data-' + attr + '="' + CSS.escape(value) + '"]')]; }
  // A session can show three times: pinned, in Favorites and in its own group.
  function placeOf(c) { return c.closest('.front-pin') ? 'pin' : c.closest('.grp[data-group="favorites"]') ? 'fav' : 'list'; }
  // On screen: at least a title row's height of it shows.
  // Seen through the page and, in Grid, through Needs you's list or the rail, which scroll on their own when wide.
  function onScreen(el) {
    const r = el.getBoundingClientRect(), boxes = [main, el.closest('.lane .li, main > .rail')].filter(Boolean).map((b) => b.getBoundingClientRect());
    return Math.min(r.bottom, ...boxes.map((b) => b.bottom)) - Math.max(r.top, ...boxes.map((b) => b.top)) >= 24;
  }
  // Scrolling yourself ends it: a later redraw never undoes your scroll.
  for (const ev of ['wheel', 'touchmove', 'keydown']) main.addEventListener(ev, () => { anchor = null; }, { passive: true });
  function holdAnchor() {
    if (!anchor) return;
    if (Date.now() - anchor.at > 2000) { anchor = null; return; }
    const c = cardsOf('key', anchor.key).find((x) => placeOf(x) === anchor.place);
    if (c) main.scrollTop += c.getBoundingClientRect().top - anchor.top;
    if (main.querySelector('.front-pin .card')?.dataset.key === anchor.key) anchor = null;
  }
  // A two-finger sideways swipe over the pinned card moves to another session (owner video,
  // 2026-11-07 5:56 AM, 3:37; again 2026-11-12): forward fronts Next Agent That Needs You, back
  // the tab in front before, and the card follows the front tab as always. Only a swipe more
  // sideways than down counts, never one a row inside that scrolls sideways (the Made shelf,
  // a chip row) can still take, and it is held here so the editor does not go back a page.
  // After a swipe the card ignores the trackpad's momentum, which only slows down (give or take a small jitter), until
  // the wheel is quiet for 300 ms; a finger swiping again speeds up or turns back, so after 200 ms
  // that is the next swipe at once (owner, 2026-11-12: "boom boom boom keep on swiping").
  const SWIPE_PX = 60, SWIPE_MIN_MS = 200, SWIPE_GAP_MS = 300;
  let swipeSum = 0, swipeLast = 0, swipeLocked = 0, swipeAt = 0, swipeDir = 0, swipeAbs = 0, swipeRise = 0, swiped = null;
  function scrollsSideways(el, dx, stop) {
    for (; el && el !== stop; el = el.parentElement) {
      if (el.scrollWidth <= el.clientWidth) continue;
      const ox = window.getComputedStyle(el).overflowX;
      if (ox !== 'auto' && ox !== 'scroll') continue;
      if (dx > 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 0) return true;
    }
    return false;
  }
  main.addEventListener('wheel', (e) => {
    const pin = e.target.closest && e.target.closest('.front-pin');
    if (!pin || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || scrollsSideways(e.target, e.deltaX, pin)) return;
    e.preventDefault();
    const now = Date.now();
    const ax = Math.abs(e.deltaX);
    if (now < swipeLocked) {
      swipeRise = ax > swipeAbs * 1.25 + 2 ? swipeRise + 1 : 0;
      swipeAbs = ax;
      const again = swipeRise >= 2 || (Math.sign(e.deltaX) === -swipeDir && ax > 4);
      if (now - swipeAt < SWIPE_MIN_MS || !again) { swipeLocked = now + SWIPE_GAP_MS; return; }
      swipeLocked = 0; swipeSum = 0;
    }
    if (now - swipeLast > SWIPE_GAP_MS) swipeSum = 0;
    swipeLast = now;
    swipeSum += e.deltaX;
    if (Math.abs(swipeSum) <= SWIPE_PX) return;
    const dir = swipeSum > 0 ? 1 : -1;
    swipeSum = 0; swipeLocked = now + SWIPE_GAP_MS; swipeAt = now; swipeDir = dir; swipeAbs = ax; swipeRise = 0;
    swiped = { dir, from: pin.querySelector('.card')?.dataset.key, at: now };
    vscode.postMessage({ type: 'swipe', dir });
  }, { passive: false });
  // The card the swipe brought slides in from the side it went to, once.
  function slideIn() {
    if (!swiped) return;
    const card = main.querySelector('.front-pin .card');
    if (Date.now() - swiped.at > 2000) { swiped = null; return; }
    if (!card || card.dataset.key === swiped.from) return;
    const dir = swiped.dir; swiped = null;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && card.animate) card.animate([
      { transform: 'translateX(' + (dir * 24) + 'px)', opacity: 0.5 }, { transform: 'none', opacity: 1 },
    ], { duration: 150, easing: 'ease-out' });
  }
  // The card's height at the top of the AGI panel, set by its grip and kept for this window's
  // panel; none until you drag it, and a double-click goes back to fitting what it shows.
  const FC_MIN = 220, FC_MAX = 900;
  function applyFrontHeight() {
    const h = (vscode.getState() || {}).fcH, root = document.documentElement;
    if (h) { root.style.setProperty('--fc-h', h + 'px'); root.dataset.fch = '1'; } else { root.style.removeProperty('--fc-h'); delete root.dataset.fch; }
  }
  applyFrontHeight();
  main.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const grip = e.target.closest && e.target.closest('.fc-grip'); if (!grip) return;
    const card = grip.parentElement.querySelector('.card.front'); if (!card) return;
    e.preventDefault();
    const y0 = e.clientY, h0 = card.getBoundingClientRect().height, root = document.documentElement;
    let h = h0, moved = false;
    grip.setPointerCapture(e.pointerId);
    // A few pixels of jitter in a click is not a drag; the card never grows past the panel's height.
    const move = (ev) => { if (!moved && Math.abs(ev.clientY - y0) < 3) return; moved = true; h = Math.round(Math.max(FC_MIN, Math.min(FC_MAX, innerHeight - 80, h0 + ev.clientY - y0))); root.style.setProperty('--fc-h', h + 'px'); root.dataset.fch = '1'; };
    // A click without a drag sets nothing; a cancelled drag keeps where it got to.
    const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); if (moved) vscode.setState(Object.assign({}, vscode.getState() || {}, { fcH: h })); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  });
  main.addEventListener('dblclick', (e) => {
    if (!(e.target.closest && e.target.closest('.fc-grip'))) return;
    const st = Object.assign({}, vscode.getState() || {}); delete st.fcH; vscode.setState(st); applyFrontHeight();
  });
  function activityBox() { return main.querySelector('.front-pin .fc-scroll'); }
  // The timeline is newest first: every row keeps two lines and opens whole on a click, a second
  // click folds it (owner, 2026-12-12 1:03 AM: long posts show "only when I click on them"); rows
  // opened stay open through a redraw, keyed by their words. It stays on the newest through a
  // redraw or a change of size (the grip, the sidebar, the panel shown again after a redraw while
  // hidden) until you scroll down; scrolled down, a new row arriving on top leaves what you are
  // reading where it was.
  let actStick = true;
  const actOpen = new Set();
  main.addEventListener('scroll', (e) => { if (e.target === activityBox()) actStick = e.target.scrollTop < 6; }, true);
  function fitActivity() {
    const box = activityBox(); if (!box) return;
    const steps = [...box.querySelectorAll('li:not(.fc-earlier):not(.fc-day)')];
    if (!steps.length) return;
    const back = box.scrollHeight - box.scrollTop;
    for (const li of steps) {
      const at = li.querySelector('.fc-at');
      li.classList.toggle('whole', !!at && actOpen.has(at.textContent));
      const more = !!at && (li.classList.contains('whole') || at.scrollHeight > at.clientHeight + 1);
      li.classList.toggle('more', more);
      if (more) { li.tabIndex = 0; li.setAttribute('aria-expanded', String(li.classList.contains('whole'))); } else { li.removeAttribute('tabindex'); li.removeAttribute('aria-expanded'); }
    }
    box.scrollTop = actStick ? 0 : box.scrollHeight - back;
  }
  // Rows with the same words open and fold together; finishing a text selection on a row toggles nothing.
  function toggleStep(li) {
    const words = li.querySelector('.fc-at').textContent;
    if (actOpen.has(words)) actOpen.delete(words); else actOpen.add(words);
    // The row you clicked stays where it is: fitActivity's keep-the-bottom is for rows arriving on top.
    const box = activityBox(), top = box ? box.scrollTop : 0;
    fitActivity();
    if (box) box.scrollTop = top;
  }
  // A subagent line opens what it said in place and a second click folds it; which ones are open is
  // the page's, keyed by the subagent's id, marked data-sa-open (which nodeSig ignores, so a redraw
  // keeps the node and its focus) and put back after every redraw, whose patch drops the mark.
  const subOpen = new Set();
  function syncSubagents() {
    for (const sa of main.querySelectorAll('.front-pin .fc-sa')) {
      const on = subOpen.has(sa.dataset.sa);
      sa.toggleAttribute('data-sa-open', on);
      if (sa.firstElementChild?.hasAttribute('role')) sa.firstElementChild.setAttribute('aria-expanded', String(on));
    }
  }
  function toggleSubagent(sa) {
    if (subOpen.has(sa.dataset.sa)) subOpen.delete(sa.dataset.sa); else subOpen.add(sa.dataset.sa);
    const box = activityBox(), top = box ? box.scrollTop : 0;
    syncSubagents();
    fitActivity();
    if (box) box.scrollTop = top;
  }
  const actSize = typeof ResizeObserver === 'function' ? new ResizeObserver(fitActivity) : null;
  // The front card's reply box: its session's draft, bound once per node, the mic as
  // it stands (a new box asks the host), and the caret back where it was if a move
  // between groups rebuilt the box of the session you were typing to, while this page
  // has the focus.
  function syncFrontReply(typing) {
    const box = main.querySelector('.card.front .reply-box');
    if (!box) return;
    const id = box.closest('.card').dataset.session;
    if (showReplyDraft(box, id)) showReplyError(box, '');
    drawDictation(box);
    if (!box.__asked) { box.__asked = true; vscode.postMessage({ type: 'dictationState' }); }
    bindReplyBox(box, (text) => vscode.postMessage({ type: 'reply', sessionId: box.closest('.card').dataset.session, text }));
    const input = box.querySelector('textarea');
    if (typing && typing.id === id && document.hasFocus() && document.activeElement !== input) { input.focus(); input.setSelectionRange(typing.at[0], typing.at[1]); }
  }
  // Questions the viewer opened, and Merge clicks still in their Undo window; both
  // survive a redraw of the list.
  const opened = new Set();
  const pendingMerge = new Map();
  const mergeTimers = new Map();
  // Answers from a card, by attention key: held 5 s with Undo, then sent once; what
  // the CLI said stays on the card. Asks whose Other… box is open.
  const pendingAnswer = new Map();
  const otherOpen = new Set();
  // Ended cards opened in place (▶ Resume, how long it ran), and whether empty sessions show.
  const endedOpen = new Set();
  let showEmpty = false;
  // Drag a listed card onto another topic's section: one setTopic, and the card moves when the
  // stream reports the new topic (PHNX-4676). Only sections named by a topic take a drop.
  // A starred card (data-reorder) drags among the starred cards beside it instead: one
  // moveFavorite, and the card moves at once (owner, 2026-12-09: "drag a starred card").
  let dragged = null;
  const dropOn = (e) => { const g = e.target.closest && e.target.closest('section.grp[data-topic]'); return dragged && !dragged.reorder && g && g.dataset.topic !== dragged.from ? g : null; };
  const clearDrop = () => { main.querySelectorAll('section.grp.drop').forEach((g) => g.classList.remove('drop')); main.querySelectorAll('.over-before, .over-after').forEach((c) => c.classList.remove('over-before', 'over-after')); };
  const reorderOn = (e) => {
    const c = dragged && dragged.reorder && e.target.closest && e.target.closest('.card[data-reorder]');
    if (!c || c === dragged.card || c.parentElement !== dragged.card.parentElement) return null;
    const r = c.getBoundingClientRect();
    return { card: c, after: e.clientY > r.top + r.height / 2 };
  };
  main.addEventListener('dragstart', (e) => {
    const card = e.target.closest && e.target.closest('.card[draggable="true"]'); if (!card) return;
    const from = card.closest('section.grp');
    dragged = { card, sessionId: card.dataset.session, from: (from && from.dataset.topic) || '', reorder: card.dataset.reorder === '1' };
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', card.dataset.title || '');
  });
  main.addEventListener('dragover', (e) => {
    const spot = reorderOn(e);
    if (spot) {
      e.preventDefault(); e.dataTransfer.dropEffect = 'move';
      const cls = spot.after ? 'over-after' : 'over-before';
      if (!spot.card.classList.contains(cls)) { clearDrop(); spot.card.classList.add(cls); }
      return;
    }
    const g = dropOn(e); if (!g) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    if (!g.classList.contains('drop')) { clearDrop(); g.classList.add('drop'); }
  });
  main.addEventListener('dragleave', (e) => { const g = e.target.closest && e.target.closest('section.grp.drop'); if (g && !g.contains(e.relatedTarget)) g.classList.remove('drop'); });
  main.addEventListener('drop', (e) => {
    const spot = reorderOn(e);
    if (spot) {
      e.preventDefault(); clearDrop();
      spot.card.parentElement.insertBefore(dragged.card, spot.after ? spot.card.nextSibling : spot.card);
      vscode.postMessage({ type: 'moveFavorite', sessionId: dragged.sessionId, target: spot.card.dataset.session, after: spot.after });
      return;
    }
    const g = dropOn(e); if (!g) return;
    e.preventDefault(); clearDrop();
    vscode.postMessage({ type: 'setTopic', sessionId: dragged.sessionId, topic: g.dataset.topic, from: dragged.from });
  });
  main.addEventListener('dragend', () => { if (dragged) dragged.card.classList.remove('dragging'); dragged = null; clearDrop(); });
  let shownProject;
  ${agoWords}
  // The wait on a question ticks every second; only these numbers change.
  function tickWaits() { main.querySelectorAll('[data-since]').forEach((el) => { const t = Number(el.dataset.since); if (t) el.textContent = agoWords(Date.now() - t); }); }
  setInterval(tickWaits, 1000);
  // The one ticket whose peek is open in Issues; it survives redraws of the list.
  let peeked = null;
  // A tile's peek scrolls into view once its row is drawn, which may be after the message.
  let scrollToPeek = false;
  // When ▶ last started each ticket: a redraw replaces the button, so the guard lives here.
  const startedAt = new Map();
  // A ticket title wider than its row scrolls to its end under the pointer, at a reading pace.
  main.addEventListener('mouseover', (e) => {
    const li = e.target.closest && e.target.closest('.tli');
    if (!li || li.classList.contains('mq')) return;
    const t = li.querySelector('.t');
    const over = t ? t.scrollWidth - t.clientWidth : 0;
    if (over <= 4) return;
    li.style.setProperty('--mq', -over + 'px'); li.style.setProperty('--mqs', Math.max(1.5, over / 40) + 's');
    li.classList.add('mq');
  });
  main.addEventListener('mouseout', (e) => {
    const li = e.target.closest && e.target.closest('.tli');
    if (li && !li.contains(e.relatedTarget)) li.classList.remove('mq');
  });
  // Home and the sidebar list: the card the pointer rests on shows in the Overview, and no tab comes
  // forward. Off Home the Overview follows the front tab again; off the sidebar it keeps the card, so
  // the pointer can cross to the Overview and reply (owner, 2026-12-19). In the sidebar, Settings ›
  // Hover a card decides: Auto previews in the Overview wherever you can see it (the right sidebar
  // or the top of this panel) and otherwise grows the card in place; Hover speed is Instant or 0.3 s
  // (owner, 2026-12-24: "extremely snappy"; the same option shows the Overview the same way). At the
  // top of the panel the Overview keeps its height while it previews, so the list never moves, and
  // a card crossed on the way up to it does not take its place.
  if (BOARD || SIDE) {
    let peekKey = '', peekTimer = 0, closeTimer = 0, overviewOn = false;
    // The held height: held while the top Overview keeps its size; shown once the host drew the preview.
    let held = false, shown = false, frontKey = '', pinKey = '';
    // The grown card, by key and place (a starred card is listed twice), and where the pointer was when it grew.
    let open = null, gx = -1, gy = -1;
    // Where the pointer was when it asked for the preview shown now: a card above that is on the way up to the Overview.
    let peekY = -1;
    // A preview this panel asked for is showing, and the timer that hands the top Overview back to the open tab.
    // sentIdle: the reply box was just sent from and is empty again, so its focus no longer holds the preview.
    let peeking = false, backTimer = 0, outside = false, sentIdle = false;
    const root = document.documentElement;
    const bar = () => main.querySelector('.lbar');
    const mode = () => (BOARD ? 'overview' : (bar() && bar().dataset.hover) || 'auto');
    const wait = () => (BOARD ? 150 : Number(bar() && bar().dataset.hoverWait) || 0);
    const topPin = () => main.querySelector('.front-pin.top');
    const canSee = () => (topPin() ? onScreen(topPin()) : overviewOn);
    const doPeek = () => mode() === 'overview' || (mode() === 'auto' && canSee());
    const doGrow = () => SIDE && (mode() === 'grow' || (mode() === 'auto' && !canSee()));
    const hold = (card) => {
      const pin = topPin(), c = pin && pin.querySelector('.card.front');
      if (!c) return;
      // The front tab's own card, or the one already previewed, draws nothing new.
      if (card.dataset.key === frontKey || card.dataset.key === pinKey) { shown = true; return; }
      shown = false;
      if (root.dataset.fch) return;
      root.style.setProperty('--fc-h', c.getBoundingClientRect().height + 'px'); root.dataset.fch = '1'; held = true;
    };
    const release = () => { if (held) { held = false; applyFrontHeight(); } };
    const send = (card, y) => {
      peekY = card ? y : -1;
      peeking = !!card;
      if (card && SIDE) hold(card);
      vscode.postMessage(card ? { type: 'peek', sessionId: card.dataset.session, host: card.dataset.host } : { type: 'peek' });
    };
    const find = (o) => (o ? [...main.querySelectorAll('.card[data-key]')].find((c) => c.dataset.key === o.key && !c.closest('.front-pin') && placeOf(c) === o.place) : null);
    const grow = (card, x, y) => {
      if (card ? open && open.key === card.dataset.key && open.place === placeOf(card) : !open) return;
      const before = card ? card.getBoundingClientRect().top : 0;
      const was = find(open); if (was) was.classList.remove('gopen');
      open = card ? { key: card.dataset.key, place: placeOf(card) } : null;
      gx = x; gy = y;
      if (!card) return;
      card.classList.add('gopen');
      const shift = card.getBoundingClientRect().top - before;
      if (shift) main.scrollTop += shift;
    };
    const rest = (card, x, y) => {
      const up = peekY >= 0 && y < peekY;
      const key = card ? card.dataset.key + '|' + placeOf(card) : '';
      if (key === peekKey) return;
      peekKey = key; clearTimeout(peekTimer);
      const go = () => {
        if (doGrow()) grow(card, x, y); else grow(null, x, y);
        if (card && doPeek()) send(card, y);
        else if (!card && BOARD) send(null, -1);
      };
      // Moving up toward the Overview above the list crosses other cards: each waits a beat, so the one you left stays shown.
      const w = card ? Math.max(wait(), up && doPeek() && topPin() ? 160 : 0) : 0;
      if (w) peekTimer = setTimeout(go, w); else go();
    };
    const listCard = (el) => el && el.closest && !el.closest('.front-pin') ? el.closest('.card[data-session]') : null;
    main.addEventListener('mouseover', (e) => {
      const c = listCard(e.target); if (!c) return;
      clearTimeout(closeTimer);
      // A card that slid under a still pointer, because the one grown above it shrank, does not grow.
      if (open && Math.abs(e.clientX - gx) + Math.abs(e.clientY - gy) <= 2) return;
      rest(c, e.clientX, e.clientY);
    });
    // Passing over a card on the way out of the sidebar does not peek it; a grown card shrinks back at once.
    if (SIDE) main.addEventListener('mouseout', (e) => {
      if (!listCard(e.target) || listCard(e.relatedTarget)) return;
      clearTimeout(peekTimer); peekKey = '';
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => { const c = find(open); if (!(c && c.contains(document.activeElement) && document.activeElement.matches('input, textarea'))) grow(null, -1, -1); }, 40);
    });
    if (SIDE) document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) grow(null, -1, -1); });
    // With the Overview atop this list, a preview ends when the pointer leaves the panel or rests on neither a card nor
    // the Overview for 400 ms (owner, 2026-12-30: "it should get in sync with the actual tab"). Crossing from a card up to
    // the Overview takes less. It is kept while you use it: dictating into it, a reply with text in it focused, or a
    // control in it reached by keyboard; once that ends with the pointer outside (focus leaves it, a reply is sent,
    // dictation stops), it ends too. With the Overview in the right sidebar it is kept, since the pointer must leave
    // this panel to reach it.
    const inUse = () => {
      const pin = topPin();
      if (!pin) return false;
      if (pin.querySelector('.listening, .transcribing')) return true;
      const a = document.activeElement;
      if (!document.hasFocus() || !a || !a.closest || !a.closest('.front-pin')) return false;
      return a.matches('input, textarea') ? !(sentIdle && a.value.trim() === '') : a.matches(':focus-visible');
    };
    const back = () => {
      clearTimeout(backTimer);
      if (!peeking || !topPin() || inUse()) return;
      // A preview the host never drew leaves no redraw to let go of the height held for it.
      if (!shown) release();
      peekKey = ''; send(null, -1);
    };
    if (SIDE) document.addEventListener('mouseover', (e) => {
      outside = false;
      clearTimeout(backTimer);
      const t = e.target;
      if (!peeking || !topPin() || listCard(t) || (t && t.closest && t.closest('.front-pin'))) return;
      backTimer = setTimeout(back, 400);
    });
    // Checked again when it runs: the pointer may have come back in since.
    const backIfOutside = () => { if (outside) back(); };
    if (SIDE) document.addEventListener('focusout', (e) => { if (outside && e.target && e.target.closest && e.target.closest('.front-pin')) setTimeout(backIfOutside, 0); });
    if (SIDE) window.addEventListener('blur', () => { if (outside) back(); });
    const inPinBox = (t) => !!(t && t.closest && t.closest('.front-pin') && t.matches && t.matches('input, textarea'));
    if (SIDE) document.addEventListener('input', (e) => { if (inPinBox(e.target)) sentIdle = false; });
    if (SIDE) document.addEventListener('focusin', (e) => { if (inPinBox(e.target)) sentIdle = false; });
    if (SIDE) document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.shiftKey || !inPinBox(e.target)) return;
      setTimeout(() => { if (inPinBox(document.activeElement) && document.activeElement.value.trim() === '') { sentIdle = true; backIfOutside(); } }, 0);
    });
    if (SIDE) window.addEventListener('message', (e) => { const m = e.data || {}; if (m.type === 'dictation' && m.state === 'idle' && outside) setTimeout(backIfOutside, 0); });
    if (BOARD) document.documentElement.addEventListener('mouseleave', () => rest(null, -1, -1));
    // The host drops a sidebar peek when a tab comes forward, so a card peeks again once the pointer returns.
    else document.documentElement.addEventListener('mouseleave', () => { clearTimeout(peekTimer); peekKey = ''; outside = true; back(); peekY = -1; });
    // The host forgets the peek when the tab hides (a click went to the session), so the same card peeks again on return.
    const forget = () => { peekKey = ''; clearTimeout(peekTimer); };
    window.addEventListener('blur', forget);
    document.addEventListener('visibilitychange', () => { if (document.hidden) forget(); });
    window.addEventListener('message', (e) => {
      const m = e.data || {};
      if (m.type === 'unpeeked') { forget(); release(); peekY = -1; peeking = false; clearTimeout(backTimer); }
      else if (m.type === 'overviewShown') overviewOn = !!m.on;
      // After a redraw: the grown card stays grown, and the top Overview lets go of its height once the
      // host has drawn the preview and then drawn the front tab again (a redraw already on its way when
      // the pointer asked for the preview changes nothing).
      else if (m.type === 'html' && SIDE) setTimeout(() => {
        const c = find(open); if (c) c.classList.add('gopen'); else open = null;
        const pin = topPin(), previewing = !!(pin && pin.querySelector('.ov-peek'));
        const f = pin && pin.querySelector('.card.front');
        if (previewing) pinKey = f ? f.dataset.key : ''; else { pinKey = ''; if (pin) frontKey = f ? f.dataset.key : ''; }
        if (previewing) shown = true;
        else if (held && shown) release();
        if (!pin) release();
      }, 0);
    });
  }
  // Home's own page state, kept in the webview's state across reloads: Grid or Columns, Needs you folded.
  let boardLayout = 'grid';
  function boardSave(patch) { vscode.setState(Object.assign({}, vscode.getState() || {}, patch)); }
  function setLayout(v) {
    boardLayout = v === 'cols' ? 'cols' : 'grid';
    document.body.classList.toggle('cols', boardLayout === 'cols');
    for (const b of document.querySelectorAll('[data-layout]')) b.setAttribute('aria-pressed', String(b.dataset.layout === boardLayout));
    boardSave({ boardLayout });
    if (boardLayout === 'cols') packColumns(); else unpackColumns();
  }
  function setLaneFolded(on) {
    document.body.classList.toggle('lane-folded', on); boardSave({ laneFolded: on }); if (boardLayout === 'cols') packColumns();
    laneFoldLabel();
  }
  function laneFoldLabel() {
    const b = main.querySelector('.lane .lfold'), on = document.body.classList.contains('lane-folded');
    if (b) { b.title = (on ? 'Show' : 'Fold') + ' Needs you'; b.setAttribute('aria-label', b.title); }
  }
  // A box in the right column folds to its header line; which ones is this tab's own, kept across
  // redraws (a patch rewrites the box's class, so it is put back after every one).
  let railFolded = new Set();
  function applyRailFold() {
    for (const box of main.querySelectorAll('.rail .rbox[data-box]')) {
      const on = railFolded.has(box.dataset.box), b = box.querySelector('[data-rfold]'), name = box.querySelector('.rh b').textContent;
      box.classList.toggle('folded', on);
      if (b) { b.title = (on ? 'Show ' : 'Fold ') + name; b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', String(!on)); }
    }
  }
  function toggleRailFold(key) {
    railFolded.has(key) ? railFolded.delete(key) : railFolded.add(key);
    boardSave({ railFolded: [...railFolded] }); applyRailFold();
  }
  // Columns: topics fill a column top to bottom, then the next; a topic taller than the room gets
  // its own, which scrolls. The page's own order comes back before every patch (unpackColumns).
  function unpackColumns() {
    const cols = main.querySelectorAll(':scope > .pcol');
    if (!cols.length) return;
    // The lane never moves (moving it would blur a reply being typed there); only the columns' topics go back, in the page's order.
    const kids = [...main.children].flatMap((c) => (c.classList.contains('pcol') ? [...c.children] : c.classList.contains('lane') ? [] : [c]));
    kids.sort((a, b) => (a.__i ?? 0) - (b.__i ?? 0));
    for (const c of cols) c.remove();
    for (const k of kids) main.appendChild(k);
  }
  function packColumns() {
    unpackColumns();
    if (boardLayout !== 'cols') return;
    [...main.children].forEach((c, i) => { c.__i = i; });
    const cs = getComputedStyle(main);
    const room = main.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0) - 2;
    const shown = [...main.querySelectorAll(':scope > .grp')].filter((g) => !g.hidden && g.querySelector('.items > .card'));
    const probe = document.createElement('div'); probe.className = 'pprobe'; main.append(probe);
    const heights = shown.map((g) => { const at = g.nextSibling; probe.append(g); const h = g.getBoundingClientRect().height + 14; main.insertBefore(g, at); return h; });
    probe.remove();
    let col = null, used = 0, at = main.querySelector(':scope > .lane');
    shown.forEach((g, i) => {
      if (!col || used + heights[i] > room) { col = document.createElement('div'); col.className = 'pcol'; if (at) at.after(col); else main.prepend(col); at = col; used = 0; }
      col.append(g); used += heights[i];
    });
  }
  window.addEventListener('resize', () => { if (BOARD && boardLayout === 'cols') packColumns(); });
  // A redraw puts the topics back in place to patch them, then packs them again: where the viewer
  // scrolled (along the columns and inside each topic) and the reply they were typing come back.
  function boardHold() {
    const a = document.activeElement;
    const input = a && a.matches && a.matches('main .card input') ? a : null;
    const card = input && input.closest('.card[data-key]');
    return {
      x: main.scrollLeft,
      tops: [...main.querySelectorAll('.grp[data-group] .items')].map((it) => [it.closest('.grp').dataset.group, it.scrollTop]),
      input: card ? { el: input, key: card.dataset.key, lane: !!card.closest('.lane'), attr: [...input.attributes].find((x) => x.name.startsWith('data-'))?.name, value: input.value, at: [input.selectionStart, input.selectionEnd] } : null,
    };
  }
  function boardRestore(h) {
    if (!h) return;
    main.scrollLeft = h.x;
    for (const [g, top] of h.tops) { const it = main.querySelector('.grp[data-group="' + CSS.escape(g) + '"] .items'); if (it) it.scrollTop = top; }
    const t = h.input;
    if (!t || document.activeElement === t.el) return;
    const el = t.el.isConnected ? t.el : [...main.querySelectorAll('.card[data-key="' + CSS.escape(t.key) + '"]')].filter((c) => !!c.closest('.lane') === t.lane).map((c) => t.attr ? c.querySelector('input[' + t.attr + ']') : null).find(Boolean);
    if (!el) return;
    if (!el.value) el.value = t.value;
    el.focus({ preventScroll: true });
    try { el.setSelectionRange(t.at[0], t.at[1]); } catch {}
  }
  function boardAfterPatch() {
    applyRailFold(); laneFoldLabel();
    if (bpeekKey) { const c = cardByKey(bpeekKey); if (c) fillPeek(c); else closePeek(); }
    for (const [id] of pendingReply) drawReply(id);
  }
  // Peek: everything about one session the row carries, beside the board; one click on the
  // card itself still goes to the session.
  const bpeek = document.querySelector('.bpeek');
  const keysheet = document.querySelector('.bkeysheet');
  let bpeekKey = '';
  function cardByKey(key) { return [...main.querySelectorAll('.card[data-key="' + CSS.escape(key) + '"]')].sort((a, b) => Number(!!b.closest('.lane')) - Number(!!a.closest('.lane')))[0] || null; }
  const tokWords = (n) => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? Math.round(n / 1e6) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n);
  const spanWords = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? m + 'm' : m < 1440 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : Math.floor(m / 1440) + 'd ' + Math.round((m % 1440) / 60) + 'h'; };
  function fillPeek(c) {
    let f = {}; try { f = JSON.parse(c.dataset.peek || '{}'); } catch { f = {}; }
    const q = c.querySelector('.ask .q');
    const pill = c.querySelector('.top .pill');
    const where = c.closest('.lw') ? c.closest('.lw').querySelector('.ltopic em') : c.closest('.grp') ? c.closest('.grp').querySelector('.gname b') : null;
    const answers = c.querySelector('.ask[data-ask]') || c.querySelector('.ask[data-reply]') || (c.dataset.here === '1' ? c : null);
    const facts = [];
    if (f.last) facts.push([new Date(f.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), 'last active, ' + new Date(f.last).toLocaleDateString([], { month: 'short', day: 'numeric' })]);
    if (f.tokens != null) facts.push([tokWords(f.tokens), 'tokens used']);
    if (f.ran != null) facts.push([spanWords(f.ran), 'running']);
    if (f.tools != null) facts.push([Number(f.tools).toLocaleString(), 'tool calls']);
    if (f.subagents != null) facts.push([String(f.subagents), 'subagents']);
    if (f.files != null) facts.push([String(f.files), 'files changed']);
    const steps = c.querySelector('.bsteps');
    const hide = c.dataset.tab !== '1';
    const short = !!c.querySelector('.ask.short .slead');
    const was = bpeek.querySelector('[data-peek-input]');
    const typed = was ? { value: was.value, focused: document.activeElement === was, at: [was.selectionStart, was.selectionEnd] } : null;
    bpeek.innerHTML = '<div class="ph">' + (c.querySelector('.top .hx')?.outerHTML || '') + '<h2></h2>' + (pill ? pill.outerHTML : '') + '<button class="act x" data-peek-close title="Close (Esc)" aria-label="Close">✕</button></div>'
      + '<div class="pb"><div class="sub">' + (where ? '<span>' + esc(where.textContent) + '</span>' : '') + (f.machine ? '<span>·</span><span>' + esc(f.machine) + '</span>' : '') + '</div>'
      + (q ? '<div><h4>' + (short ? 'Where it stopped' : 'It is asking') + '</h4><div class="stop">' + q.innerHTML + '</div></div>' : '')
      + (answers ? '<div class="preply">' + (q ? '' : '<h4>Reply</h4>') + '<div class="opts"></div><label class="rin"><input data-peek-input aria-label="Reply" placeholder="Reply to ' + esc(c.dataset.title) + '" spellcheck="false" autocomplete="off"><kbd aria-hidden="true">↵</kbd></label><div class="asend" hidden></div></div>' : '')
      + (f.said ? '<div><h4>Its last word</h4><div class="said"></div></div>' : '')
      + (facts.length ? '<div class="facts">' + facts.map((x) => '<div><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>').join('') + '</div>' : '')
      + (steps ? '<div><h4>Last steps</h4>' + steps.outerHTML + '</div>' : '')
      + '</div><div class="pa"><button class="bbtn primary" data-peek-open>Open<kbd>↵</kbd></button>' + (hide ? '<button class="bbtn" data-peek-hide>Hide</button>' : '') + '</div>';
    bpeek.querySelector('h2').textContent = c.dataset.title;
    bpeek.querySelector('.bsteps .age')?.remove();
    if (f.said) bpeek.querySelector('.said').textContent = f.said;
    const opts = bpeek.querySelector('.preply .opts');
    if (opts) for (const o of c.querySelectorAll('.ask .opts .opt')) opts.append(o.cloneNode(true));
    const sent = c.querySelector('.ask .asend:not([hidden])');
    const box = bpeek.querySelector('.preply .asend');
    if (box && sent) { box.hidden = false; box.innerHTML = sent.innerHTML; }
    const input = bpeek.querySelector('[data-peek-input]');
    if (input && typed) { input.value = typed.value; if (typed.focused) { input.focus({ preventScroll: true }); try { input.setSelectionRange(typed.at[0], typed.at[1]); } catch {} } }
  }
  function openPeek(c) {
    if (!c) return;
    bpeekKey = c.dataset.key; fillPeek(c);
    bpeek.classList.add('on'); bpeek.setAttribute('aria-hidden', 'false');
    c.focus({ preventScroll: true });
  }
  function closePeek() { if (!bpeek) return; bpeekKey = ''; bpeek.classList.remove('on'); bpeek.setAttribute('aria-hidden', 'true'); }
  // A reply to a card with no open ask (a turn that stopped short): typed into its tab here,
  // the reply box's one rail (deliverReply); the card says Sending, then Sent or why not.
  const pendingReply = new Map();
  function replyTo(card, text) {
    const id = card.dataset.session, held = pendingReply.get(id);
    if (!text.trim() || (held && held.state === 'sending')) return;
    pendingReply.set(id, { state: 'sending', text, label: text.length > 40 ? text.slice(0, 40) + '…' : text });
    drawReply(id);
    vscode.postMessage({ type: 'reply', sessionId: id, text });
  }
  function drawReply(id) {
    const p = pendingReply.get(id);
    const asks = [...main.querySelectorAll('.card[data-session="' + CSS.escape(id) + '"] .ask[data-reply]')];
    if (!asks.length) { pendingReply.delete(id); return; }
    for (const el of asks) {
      const send = el.querySelector('.asend');
      send.hidden = !p; if (!p) continue;
      send.className = 'asend' + (p.state === 'error' ? ' err' : p.state === 'sent' ? ' sent' : '');
      const q = '“' + p.label + '”';
      if (p.state === 'sent') { send.innerHTML = '<b>Sent</b><span></span>'; send.lastChild.textContent = q; markReplied(el.closest('.card')); }
      else send.textContent = p.state === 'sending' ? 'Sending ' + q + '…' : 'Not sent: ' + p.error;
      const line = el.querySelector('[data-reply-input]');
      if (p.state === 'error' && line && !line.value && !p.refilled) line.value = p.text;
    }
    if (p && p.state === 'error') p.refilled = true;
    syncPeekSend();
  }
  // Sent: until the stream says otherwise, the card reads Working (its next draw shows the truth).
  function markReplied(card) {
    if (!BOARD || !card || card.classList.contains('replied')) return;
    card.classList.add('replied'); card.removeAttribute('data-h');
    const pill = card.querySelector('.top .pill');
    if (pill) { pill.className = 'pill st-working solo'; pill.title = 'Working'; pill.setAttribute('aria-label', 'Working'); }
  }
  function syncPeekSend() {
    if (!bpeekKey) return;
    const c = cardByKey(bpeekKey), box = bpeek.querySelector('.preply .asend');
    const sent = c && c.querySelector('.ask .asend:not([hidden])');
    if (box) { box.hidden = !sent; box.innerHTML = sent ? sent.innerHTML : ''; }
  }
  // The peek's answers go out exactly as the card's own would.
  function peekSend(c, opt, text) {
    const ask = c.querySelector('.ask[data-ask]');
    if (ask) { if (opt) answerAsk(ask.dataset.ask, opt.dataset.label, opt.dataset.choice ? { choice: opt.dataset.choice } : { text: opt.dataset.askText }); else answerAsk(ask.dataset.ask, text.length > 40 ? text.slice(0, 40) + '…' : text, { text }); }
    else replyTo(c, opt ? opt.dataset.replyText : text);
    syncPeekSend();
  }
  if (BOARD) {
    const st = vscode.getState() || {};
    setLayout(st.boardLayout); document.body.classList.toggle('lane-folded', !!st.laneFolded);
    railFolded = new Set(Array.isArray(st.railFolded) ? st.railFolded : []);
    document.addEventListener('click', (e) => {
      // Artifacts' All shows every tile in place; Review's and Issues' All open the panel's tab.
      const all = e.target.closest && e.target.closest('[data-rall]');
      if (all) { artsAll = !artsAll; boardSave({ artsAll }); applyFind(); return; }
      // ⊘ hides a box from Home until Settings shows it again; Undo brings it straight back.
      const hide = e.target.closest && e.target.closest('[data-rhide]');
      if (hide) {
        const key = hide.dataset.rhide, name = hide.closest('.rh').querySelector('b').textContent;
        vscode.postMessage({ type: 'setting', key: 'home.' + key, value: false });
        note(name + ' is hidden. Settings shows it again', () => vscode.postMessage({ type: 'setting', key: 'home.' + key, value: true }));
        return;
      }
      // − folds a box to its header line; a folded one opens from anywhere on that line.
      const fold = e.target.closest && (e.target.closest('[data-rfold]') || e.target.closest('.rbox.folded .rh'));
      if (fold) { e.preventDefault(); toggleRailFold(fold.closest('.rbox').dataset.box); return; }
      const ptab = e.target.closest && e.target.closest('[data-panel-tab]');
      if (ptab) { vscode.postMessage({ type: 'panelTab', tab: ptab.dataset.panelTab }); return; }
      const pin = e.target.closest && e.target.closest('[data-pin], [data-unpin]');
      if (pin) { e.preventDefault(); e.stopPropagation(); const row = pin.closest('[data-open-page]'); vscode.postMessage(pin.dataset.pin ? { type: 'pinPage', url: pin.dataset.pin, title: row ? row.dataset.title : '' } : { type: 'unpinPage', url: pin.dataset.unpin }); return; }
      const saved = e.target.closest && e.target.closest('[data-open-page]');
      if (saved) { e.preventDefault(); opening(saved); vscode.postMessage({ type: 'openPage', url: saved.dataset.openPage, external: e.metaKey || e.ctrlKey }); return; }
      const l = e.target.closest && e.target.closest('[data-layout]');
      if (l) { setLayout(l.dataset.layout); return; }
      if (e.target.closest && e.target.closest('[data-keys]')) { keysheet.hidden = !keysheet.hidden; return; }
      if (e.target === keysheet) keysheet.hidden = true;
    });
    // Needs you folds from its header (in Columns, the folded rail opens it again).
    main.addEventListener('click', (e) => {
      const lane = e.target.closest('.lane');
      if (!lane || !(e.target.closest('.lfold') || (document.body.classList.contains('lane-folded') && !e.target.closest('.card')))) return;
      e.stopPropagation(); setLaneFolded(!document.body.classList.contains('lane-folded'));
    }, true);
    bpeek.addEventListener('click', (e) => {
      const c = bpeekKey ? cardByKey(bpeekKey) : null;
      if (e.target.closest('[data-peek-close]') || !c) { closePeek(); return; }
      if (e.target.closest('[data-peek-open]')) { opening(c); vscode.postMessage({ type: 'focus', sessionId: c.dataset.session, host: c.dataset.host }); return; }
      if (e.target.closest('[data-peek-hide]')) { closePeek(); closeCards([c]); return; }
      const opt = e.target.closest('.opts .opt');
      if (opt) peekSend(c, opt, '');
    });
    bpeek.addEventListener('keydown', (e) => {
      const input = e.target.closest('[data-peek-input]');
      if (!input) return;
      e.stopPropagation();
      const c = bpeekKey ? cardByKey(bpeekKey) : null;
      if (e.key === 'Enter' && !e.isComposing && input.value.trim() && c) { e.preventDefault(); const text = input.value.trim(); input.value = ''; peekSend(c, null, text); }
      else if (e.key === 'Escape') input.blur();
    });
    // ⋯ opens beside its button at page level, so a column's scroll never clips it.
    document.addEventListener('toggle', (e) => {
      const d = e.target;
      if (!d.classList || !d.classList.contains('cmore') || !d.open) return;
      for (const o of document.querySelectorAll('.cmore[open]')) if (o !== d) o.open = false;
      const m = d.querySelector('.cmenu'), r = d.querySelector('summary').getBoundingClientRect();
      const w = 240, h = m.offsetHeight;
      m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
      m.style.top = (r.bottom + 4 + h > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
    }, true);
    document.addEventListener('scroll', (e) => {
      for (const d of document.querySelectorAll('.cmore[open]')) d.open = false;
    }, true);
    main.addEventListener('wheel', (e) => {
      // Columns: the wheel over a header or a column that cannot scroll moves along the columns.
      const items = e.target.closest && e.target.closest('.pcol .items');
      if (boardLayout !== 'cols' || !(e.target.closest && e.target.closest('.pcol')) || (items && items.scrollHeight > items.clientHeight) || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault(); main.scrollLeft += e.deltaY;
    }, { passive: false });
  }
  // The board's keys, when you are not typing: j/k move, n jumps to what needs you, Space peeks,
  // Enter goes, r replies, / or ⌘F filters, ? shows them, Esc closes the peek.
  function shownCards() {
    const seen = new Set();
    // The lane comes first on the page, so a session that also shows in its topic or Favorites is visited there.
    return [...main.querySelectorAll('.card[data-session]')].filter((c) => {
      if (seen.has(c.dataset.key)) return false;
      for (let el = c; el && el !== main; el = el.parentElement) if (el.style.display === 'none' || el.hidden) return false;
      const on = !c.closest('.grp.closed') && !(c.closest('.lane') && document.body.classList.contains('lane-folded')) && !c.closest('.empties[hidden]');
      if (on) seen.add(c.dataset.key);
      return on;
    });
  }
  let boardCur = '';
  function curCard() {
    const a = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.card[data-session]') : null;
    const key = a ? a.dataset.key : boardCur;
    return key ? (shownCards().find((c) => c.dataset.key === key) || null) : null;
  }
  function focusCard(c) {
    if (!c) return;
    boardCur = c.dataset.key; c.focus();
    c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (bpeekKey) openPeek(c);
  }
  function boardKey(e) {
    if (e.metaKey || e.ctrlKey) { if (e.key.toLowerCase() === 'f') { e.preventDefault(); findBox.focus(); findBox.select(); return true; } return false; }
    if (e.altKey) return false;
    if (!keysheet.hidden) { if (e.key === 'Escape' || e.key === '?') { keysheet.hidden = true; return true; } return false; }
    if (e.key === 'Escape' && bpeekKey) { closePeek(); return true; }
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return false;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('button, a, summary, [role="button"], [role="tab"], [role="menuitem"]')) return false;
    if (e.key === '?') { keysheet.hidden = false; return true; }
    if (e.key === '/') { e.preventDefault(); findBox.focus(); findBox.select(); return true; }
    const cards = shownCards(), cur = curCard(), i = cur ? cards.indexOf(cur) : -1;
    if (e.key === 'j' || e.key === 'k') { e.preventDefault(); if (cards.length) focusCard(cards[i < 0 ? 0 : (i + (e.key === 'j' ? 1 : -1) + cards.length) % cards.length]); return true; }
    if (e.key === 'n') { const need = cards.filter((c) => c.closest('.lane')); if (need.length) focusCard(need[(need.indexOf(cur) + 1) % need.length]); else note('Nothing needs you.'); return true; }
    if (!cur) return false;
    if (e.key === ' ') { e.preventDefault(); if (bpeekKey === cur.dataset.key) closePeek(); else openPeek(cur); return true; }
    if (e.key === 'Enter') { e.preventDefault(); opening(cur); vscode.postMessage({ type: 'focus', sessionId: cur.dataset.session, host: cur.dataset.host }); return true; }
    if (e.key === 'r') {
      e.preventDefault();
      const input = cur.querySelector('.rin input');
      if (input) { input.focus(); return true; }
      openPeek(cur); bpeek.querySelector('[data-peek-input]')?.focus();
      return true;
    }
    return false;
  }
  function drawPeek() {
    main.querySelectorAll('.tli').forEach((li) => {
      const on = li.querySelector('.trow').dataset.ticket === peeked;
      li.classList.toggle('peek', on);
      li.querySelector('.trow').setAttribute('aria-expanded', String(on));
      const box = li.querySelector('.tpeek'); if (box) box.hidden = !on;
    });
    const row = scrollToPeek && main.querySelector('.tli.peek');
    if (row) { row.scrollIntoView({ block: 'nearest' }); scrollToPeek = false; }
  }
  function restoreLocal() {
    drawPeek();
    main.querySelectorAll('.card.st-ended').forEach((c) => c.classList.toggle('open', endedOpen.has(c.dataset.key)));
    main.querySelectorAll('.empties').forEach((box) => { box.hidden = !showEmpty; const b = box.previousElementSibling && box.previousElementSibling.querySelector('[data-show-empty]'); if (b) b.textContent = showEmpty ? 'Hide' : 'Show'; });
    // On the keyed card, not the .ask: a patch keeps a keyed card's node whatever its classes,
    // so an open ask and what is typed in its Other… box survive every redraw.
    main.querySelectorAll('.card[data-session]').forEach((c) => c.classList.toggle('ask-open', !!c.querySelector('.ask') && opened.has(c.dataset.session)));
    for (const [key, left] of pendingMerge) drawUndo(key, left);
    for (const key of mergingNow) drawMerging(key);
    // An ask that left the list takes its answer along: a sent one is forgotten, and
    // one still counting down is stopped, since its Undo is no longer on screen.
    let dropped = 0;
    for (const [key, p] of pendingAnswer) {
      if (askEl(key)) { drawAsk(key); continue; }
      if (p.state === 'wait') { clearInterval(p.timer); dropped++; }
      if (p.state === 'wait' || p.state === 'sent') pendingAnswer.delete(key);
    }
    if (dropped) note('Answer not sent: its card left the list before it went.');
    for (const key of otherOpen) { if (askEl(key)) drawAsk(key); else otherOpen.delete(key); }
    tickWaits();
  }
  function askEl(key) { return main.querySelector('.ask[data-ask="' + CSS.escape(key) + '"]'); }
  function drawAsk(key) {
    const el = askEl(key); if (!el) return;
    const p = pendingAnswer.get(key);
    const busy = !!p && p.state !== 'error';
    const other = el.querySelector('.aother');
    other.hidden = busy || !(otherOpen.has(key) || other.classList.contains('inline'));
    el.querySelectorAll('.opts, .alt, .rec, .amore-t').forEach((x) => { x.hidden = busy; });
    const send = el.querySelector('.asend');
    send.hidden = !p;
    if (!p) return;
    send.className = 'asend' + (p.state === 'error' ? ' err' : '');
    const q = '\u201c' + p.label + '\u201d';
    const words = document.createElement('span');
    words.textContent = p.state === 'wait' ? 'Sending ' + q + ' in ' + p.left + 's'
      : p.state === 'sending' ? 'Sending ' + q + '\u2026' : p.state === 'sent' ? 'Sent ' + q : 'Not sent: ' + p.error;
    send.replaceChildren(words);
    if (p.state === 'sent' && BOARD) { send.classList.add('sent'); words.innerHTML = '<b>Sent</b>'; words.append(q); markReplied(el.closest('.card')); }
    if (BOARD) syncPeekSend();
    if (p.state === 'wait') { const b = document.createElement('button'); b.className = 'lnk'; b.setAttribute('data-ask-undo', ''); b.textContent = 'Undo'; send.append(' \u00b7 ', b); }
  }
  // One answer per ask: a click (or key 1-9) posts once, at once or after the 5 s Undo
  // Settings asks for, and brings that agent's tab forward through the card's own select.
  function answerAsk(key, label, payload) {
    const held = pendingAnswer.get(key);
    if (held && held.state !== 'error') return;
    otherOpen.delete(key);
    const el = askEl(key);
    const card = el && el.closest('.card[data-session]');
    // From the pinned card the tab is already in front; from the list the answer goes without
    // changing the tab you are looking at (owner video, 2026-11-07 0:04).
    if (card) vscode.postMessage({ type: 'select', sessionId: card.dataset.session, host: card.dataset.host, focus: card.dataset.here === '1' && !!card.closest('.front-pin'), answer: true });
    const wait = Number(el && el.dataset.undo) || 0;
    const p = Object.assign({ left: wait, label, state: wait ? 'wait' : 'sending' }, payload);
    pendingAnswer.set(key, p); drawAsk(key);
    if (!wait) { vscode.postMessage({ type: 'answer', key, choice: p.choice, text: p.text }); return; }
    p.timer = setInterval(() => {
      if (pendingAnswer.get(key) !== p) { clearInterval(p.timer); return; }
      p.left -= 1;
      if (p.left > 0) { drawAsk(key); return; }
      clearInterval(p.timer); p.state = 'sending'; drawAsk(key);
      vscode.postMessage({ type: 'answer', key, choice: p.choice, text: p.text });
    }, 1000);
  }
  // Leaving Sessions stops an answer still counting down: its Undo would be off screen.
  function cancelAnswers() {
    let n = 0;
    for (const [key, p] of pendingAnswer) if (p.state === 'wait') { clearInterval(p.timer); pendingAnswer.delete(key); n++; }
    return n;
  }
  // A PR's ring can show more than once (Review, a card, its Favorites copy, another session
  // that names it): every copy shows the same countdown and result.
  function mergeBtns(key) { const [repo, num] = key.split('#'); return [...main.querySelectorAll('[data-merge-repo="' + CSS.escape(repo) + '"][data-merge-number="' + CSS.escape(num) + '"]')]; }
  // Undo: the ready ring drains one fifth a second (in steps under reduced motion); under the pointer its center is ✕.
  function drawUndo(key, left) {
    for (const b of mergeBtns(key)) drawUndoOn(b, left);
  }
  function drawUndoOn(b, left) {
    b.classList.remove('v-bad'); b.classList.add('v-ok', 'armed'); b.title = 'Merging in ' + left + ' s. Click to stop'; b.setAttribute('aria-label', b.title);
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const arc = b.querySelector('.arc'); if (arc) { arc.style.transition = still ? '' : 'stroke-dashoffset 1s linear'; arc.style.strokeDashoffset = String(53.4 * (6 - left) / 5); }
  }
  // Back to a ready ring: a stopped Undo, or a countdown the tab left behind.
  function disarm(b) {
    if (!b) return;
    b.classList.remove('armed'); const arc = b.querySelector('.arc'); if (arc) { arc.style.transition = ''; arc.style.strokeDashoffset = ''; }
    b.title = 'Ready to merge. Click to merge #' + b.dataset.mergeNumber; b.setAttribute('aria-label', 'Merge #' + b.dataset.mergeNumber);
  }
  // Rings sent to the host and not answered yet: a redraw keeps them spinning.
  const mergingNow = new Set();
  function drawMerging(key) {
    for (const b of mergeBtns(key)) drawMergingOn(b);
  }
  function drawMergingOn(b) {
    // Off for every input, keyboard included, until the host answers: one merge per ring.
    b.classList.remove('armed'); b.classList.add('merging'); b.disabled = true; b.setAttribute('aria-busy', 'true');
    b.title = 'Merging #' + b.dataset.mergeNumber + '…'; b.setAttribute('aria-label', b.title);
  }
  // What the host says when a merge finished: violet, or red with the reason in its tooltip.
  function drawMerged(key, error, merged) {
    mergingNow.delete(key);
    for (const b of mergeBtns(key)) drawMergedOn(b, error, merged);
  }
  function drawMergedOn(b, error, merged) {
    // Turned down here with its own warning: back to a ready ring until Review rereads.
    b.removeAttribute('aria-busy');
    if (!merged && !error) { b.classList.remove('merging'); b.disabled = false; disarm(b); return; }
    b.classList.remove('armed', 'merging', 'v-ok'); b.classList.add(error ? 'v-bad' : 'v-merged'); b.disabled = !error;
    b.title = error ? 'Not merged: ' + error.replace(/[.\s]+$/, '') + '. Click to try again' : 'Merged'; b.setAttribute('aria-label', b.title);
    const arc = b.querySelector('.arc'); if (arc) { arc.style.transition = ''; arc.style.strokeDashoffset = ''; }
  }
  // The Lead tab's box is data-keep (what you type survives a redraw); its mic and busy
  // state arrive as attributes on .lead-ask and are copied onto the box here.
  function syncLeadBox() {
    const ask = main.querySelector('.lead-ask'); if (!ask) return;
    const box = ask.querySelector('.reply-box'); const mic = ask.dataset.mic || 'idle';
    box.classList.toggle('listening', mic === 'listening'); box.classList.toggle('transcribing', mic === 'transcribing');
    const d = box.querySelector('.dictation'); if (d) d.hidden = mic === 'idle';
    const t = box.querySelector('.dict-t'); if (t) t.textContent = mic === 'transcribing' ? 'transcribing…' : '';
    const b = box.querySelector('#lead-mic'); if (b) b.setAttribute('aria-pressed', String(mic === 'listening'));
    const input = box.querySelector('#lead-input'); if (input) input.placeholder = ask.dataset.busy === 'true' ? 'The Lead is working…' : 'Ask the Lead… (Enter asks)';
  }
  function leadEditing(from, on) {
    const sw = from.closest('.sw'); if (!sw) return;
    sw.classList.toggle('editing', on);
    const ta = sw.querySelector('.lt-edit-input');
    if (!ta) return;
    if (on) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } else ta.value = ta.defaultValue;
  }
  function leadSendEdit(from) {
    const card = from.closest('.lt-card'); const ta = card && card.querySelector('.lt-edit-input');
    const text = ta ? ta.value.replace(/\\s*[\\r\\n]+\\s*/g, ' ').trim() : '';
    if (!text) { ta && ta.focus(); return; }
    vscode.postMessage({ type: 'leadConfirm', key: card.dataset.token, text });
  }
  // Start reviewer's progress on a review ask, by attention key, until the ask closes; and the
  // Undo or mode change still in flight, so a redraw before the host answers never arms them again.
  const lmReview = new Map(); const laUndoing = new Set(); let laMode = false;
  function laSync() {
    for (const b of main.querySelectorAll('[data-lead-undo]')) if (laUndoing.has(b.dataset.leadUndo)) { b.disabled = true; b.textContent = 'Undoing…'; }
    if (laMode) for (const b of main.querySelectorAll('[data-lead-mode]')) b.disabled = true;
  }
  // Lead is handling: each countdown and bar ticks here once a second, so the host never redraws for it.
  let laTimer = null;
  function laTick() {
    const now = Date.now(); let any = false;
    for (const t of main.querySelectorAll('.la-left[data-run-at]')) { any = true; t.textContent = autoLeft(t.dataset.action, Number(t.dataset.runAt) - now); }
    for (const b of main.querySelectorAll('.la-bar i[data-run-at]')) b.style.width = Math.max(0, Math.min(100, ((Number(b.dataset.runAt) - now) / Number(b.dataset.span)) * 100)) + '%';
    if (any && !laTimer) laTimer = setInterval(laTick, 1000);
    else if (!any && laTimer) { clearInterval(laTimer); laTimer = null; }
  }
  // Your move lives in the page between redraws, by attention key: what the owner took out of
  // Send N drafts (×), the words they put in place of a draft (✎, kept once Enter commits them,
  // and while still being typed), words typed into an owner call's box, which questions are
  // open, and each answer's progress.
  const lmSkip = new Set(); const lmEdit = new Map(); const lmTyping = new Map(); const lmReply = new Map(); const lmOpen = new Set(); const lmSent = new Map();
  // Answers waiting out Settings > Undo: one queue, one timer and one Undo for all of them. Each
  // entry is the exact answer the owner saw when they clicked, with the draft line's id then; a
  // row whose draft changed or whose ask closed is dropped and named, never sent.
  const lmQueue = new Map(); let lmTimer = null; let lmFocus = null; const lmDropped = { left: 0, changed: 0 };
  const lmRow = (key) => main.querySelector('.lm-row[data-ask="' + CSS.escape(key) + '"]');
  const lmBusy = (key) => lmQueue.has(key) || ((lmSent.get(key)?.state ?? 'error') !== 'error');
  // A row whose ✎ box is open (emptied included) waits for Enter: Send never sends words the
  // owner has not committed, nor the Lead's words in place of theirs.
  const lmDrafts = () => [...main.querySelectorAll('.lm-row.drafted[data-ask]')].filter((r) => !lmSkip.has(r.dataset.ask) && !lmBusy(r.dataset.ask));
  const lmBatch = () => lmDrafts().filter((r) => !lmTyping.has(r.dataset.ask));
  const lmDraftSig = (r) => r?.querySelector('.dr')?.id ?? '';
  // Why a queued answer can no longer go as the owner saw it: its ask closed, or its draft changed.
  function lmStale(key, entry) {
    const r = lmRow(key);
    if (!r) return 'left';
    return entry.sig && entry.sig !== lmDraftSig(r) ? 'changed' : '';
  }
  const lmDropWords = (left, changed) => [changed ? changed + ' changed, not sent' : '', left ? left + (left === 1 ? ' answer' : ' answers') + ' not sent: its ask left the list' : ''].filter(Boolean).join('. ');
  function lmNote(extra) {
    const n = lmQueue.size;
    if (n) note('Sending ' + n + (n === 1 ? ' answer' : ' answers') + ' in 5 s' + (extra ? '. ' + extra : ''), lmUndo);
    else if (extra) note(extra.charAt(0).toUpperCase() + extra.slice(1) + '.');
    else hideNote();
  }
  // Each redraw checks the queue: a row that closed or whose draft changed leaves it at once, said at the foot.
  function lmPrune() {
    let left = 0, changed = 0;
    for (const [key, entry] of lmQueue) {
      const why = lmStale(key, entry);
      if (!why) continue;
      lmQueue.delete(key); if (why === 'left') left++; else changed++;
    }
    if (!left && !changed) return;
    lmDropped.left += left; lmDropped.changed += changed;
    if (!lmQueue.size) { clearTimeout(lmTimer); lmTimer = null; lmDropped.left = lmDropped.changed = 0; }
    lmNote(lmDropWords(left, changed));
  }
  function syncLeadMove() {
    if (current === 'lead') lmPrune();
    for (const r of main.querySelectorAll('.lm-row[data-ask]')) {
      const key = r.dataset.ask; const sent = lmSent.get(key); const edit = lmEdit.get(key);
      r.classList.toggle('skip', lmSkip.has(key)); r.classList.toggle('edited', edit !== undefined); r.classList.toggle('open', lmOpen.has(key));
      r.classList.toggle('sent', !!sent && sent.state === 'sent'); r.classList.toggle('failed', !!sent && sent.state === 'error');
      const st = r.querySelector('.st');
      if (st) st.textContent = lmQueue.has(key) ? 'Sending in 5 s…' : !sent ? '' : sent.state === 'sending' ? 'Sending…' : sent.state === 'sent' ? 'Sent' : 'Not sent: ' + sent.error;
      const dr = r.querySelector('.dr');
      // Words typed into an owner call's box become the edit of the draft the Lead then writes for it.
      if (dr && lmReply.get(key)?.trim() && !lmTyping.has(key) && edit === undefined) { lmTyping.set(key, lmReply.get(key)); lmReply.delete(key); }
      const box = r.querySelector('[data-lm-reply]');
      if (box && !box.value && lmReply.has(key)) box.value = lmReply.get(key);
      if (dr) {
        const dt = dr.querySelector('.dt'); let ta = dr.querySelector('textarea');
        dt.textContent = edit ?? dr.dataset.label;
        if (lmTyping.has(key)) {
          // The line is kept across redraws, so its box and caret stay; only a rewritten draft draws it anew.
          if (!ta) {
            ta = document.createElement('textarea'); ta.rows = 2; ta.setAttribute('aria-label', 'Your answer to ' + r.dataset.n); ta.value = lmTyping.get(key); dt.after(ta);
            if (lmFocus === key && (!document.activeElement || document.activeElement === document.body)) ta.focus();
          }
          dt.hidden = true;
        } else { if (ta) ta.remove(); dt.hidden = false; }
      }
      for (const b of r.querySelectorAll('.lm-opt, [data-lm-reply]')) b.disabled = lmBusy(key);
    }
    for (const r of main.querySelectorAll('.lm-row.review[data-ask]')) {
      const rv = lmReview.get(r.dataset.ask); const st = r.querySelector('.st'); const b = r.querySelector('[data-lead-review]');
      if (st) st.textContent = !rv ? '' : rv.state === 'starting' ? 'Starting a reviewer…' : rv.state === 'started' ? 'Reviewer started' : rv.state === 'running' ? 'A reviewer is already running' : 'Not started: ' + rv.error;
      if (b) b.disabled = !!rv && rv.state !== 'error';
    }
    laTick(); laSync();
    const all = main.querySelector('[data-lm-send-all]');
    if (all) { const n = lmBatch().length; all.textContent = 'Send ' + n + ' draft' + (n === 1 ? '' : 's'); all.disabled = !n; }
    const editing = main.querySelector('.lm-ed');
    if (editing) { const n = lmDrafts().length - lmBatch().length; editing.textContent = n ? n + ' being edited' : ''; }
  }
  // What a drafted row says now: the owner's words, else the Lead's choice or words.
  function lmDraftOf(r) {
    const key = r.dataset.ask; const dr = r.querySelector('.dr');
    const edit = lmEdit.get(key);
    if (edit !== undefined) return { text: edit };
    return dr.dataset.choice ? { choice: dr.dataset.choice } : { text: dr.dataset.text };
  }
  function lmPost(key, payload) {
    lmSent.set(key, { state: 'sending' }); lmReply.delete(key);
    vscode.postMessage({ type: 'answer', key, choice: payload.choice, text: payload.text });
  }
  function lmFire() {
    lmTimer = null;
    // What was dropped during the wait is said again with what went, so the count stays honest.
    let { left, changed } = lmDropped; let went = 0;
    for (const [key, entry] of lmQueue) {
      const why = lmSkip.has(key) ? 'skip' : lmStale(key, entry);
      if (!why) { lmPost(key, entry.payload); went++; }
      else if (why === 'left') left++;
      else if (why === 'changed') changed++;
    }
    lmQueue.clear(); lmDropped.left = lmDropped.changed = 0;
    const dropped = lmDropWords(left, changed);
    lmNote(dropped ? 'sent ' + went + '. ' + dropped : '');
    syncLeadMove();
  }
  function lmUndo() { clearTimeout(lmTimer); lmTimer = null; lmQueue.clear(); lmDropped.left = lmDropped.changed = 0; hideNote(); syncLeadMove(); }
  // Each answer is the one \`agents feed answer\` a card's ★ or choice sends. With Settings > Undo,
  // a send joins the queue and the wait starts again, so one Undo always takes back all of it.
  function lmSend(entries) {
    entries = entries.filter(([key]) => lmRow(key));
    if (!entries.length) return;
    const wait = Number(main.querySelector('.lm')?.dataset.undo) || 0;
    if (!wait) { for (const [key, entry] of entries) lmPost(key, entry.payload); syncLeadMove(); return; }
    for (const [key, entry] of entries) lmQueue.set(key, entry);
    clearTimeout(lmTimer); lmTimer = setTimeout(lmFire, wait * 1000);
    lmNote(); syncLeadMove();
  }
  // What the owner sees on a drafted row, fixed at the click, with the line it came from.
  const lmDrafted = (r) => [r.dataset.ask, { payload: lmDraftOf(r), sig: lmDraftSig(r) }];
  // × or ✎ on a row waiting to go takes it out of the wait.
  function lmUnqueue(key) {
    if (!lmQueue.delete(key)) return;
    if (lmQueue.size) lmNote(); else lmUndo();
  }
  // Leaving the tab, a project change or the panel hiding cancels what is still waiting: its Undo would be off screen.
  function cancelLeadAnswers(why) {
    const n = lmQueue.size; if (!n) return 0;
    lmUndo(); note((n === 1 ? 'Answer' : n + ' answers') + ' not sent: ' + why + ' before ' + (n === 1 ? 'it' : 'they') + ' went.');
    return n;
  }
  function lmEditing(r, on) {
    const key = r.dataset.ask; const dr = r.querySelector('.dr'); if (!dr) return;
    if (on) { lmUnqueue(key); lmTyping.set(key, lmEdit.get(key) ?? dr.dataset.editFrom ?? ''); lmFocus = key; }
    else { lmTyping.delete(key); if (lmFocus === key) lmFocus = null; }
    syncLeadMove();
    const ta = dr.querySelector('textarea');
    if (on && ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  }
  // Words left as the Lead wrote them are no edit: a choice draft still answers with its choice.
  // An emptied box takes the row out of the batch.
  function lmCommit(r, text) {
    const key = r.dataset.ask; const from = r.querySelector('.dr')?.dataset.editFrom;
    if (!text) { lmSkip.add(key); lmEdit.delete(key); }
    else if (text === from) lmEdit.delete(key); else lmEdit.set(key, text);
    lmEditing(r, false);
  }
  const scroll = {};
  const TAB_NAMES = { lead: 'Lead', sessions: 'Sessions', prs: 'Review', tickets: 'Issues', settings: 'Settings' };
  let current = 'sessions';
  function select(tab) {
    main.setAttribute('aria-label', TAB_NAMES[tab] || tab);
    syncFind(tab);
  }
  // Leaving Review cancels a Merge still counting down: its Undo would no longer be on screen.
  function cancelMerges() {
    for (const t of mergeTimers.values()) clearInterval(t);
    for (const key of pendingMerge.keys()) mergeBtns(key).forEach(disarm);
    const n = pendingMerge.size; mergeTimers.clear(); pendingMerge.clear();
    return n;
  }
  // Settings > In the header hides a tab's button, never the tab: ⌃1–⌃4, a ticket tile and a
  // Lead ask still open it.
  function choose(tab) {
    if (tab === current) return;
    if (current === 'prs' && cancelMerges()) note('Merge cancelled: you left Review before it started.');
    if (current === 'sessions' && cancelAnswers()) note('Answer not sent: you left Sessions before it went.');
    if (current === 'lead') cancelLeadAnswers('you left the Lead');
    scroll[current] = main.scrollTop;
    current = tab;
    select(tab);
    vscode.postMessage({ type: 'tab', tab });
  }
  window.addEventListener('message', (e) => {
    const m = e.data;
    if (m.type === 'tab') { if (current === 'lead' && m.tab !== 'lead') cancelLeadAnswers('the tab changed'); current = m.tab; select(m.tab); }
    else if (m.type === 'hidden') cancelLeadAnswers('the panel was hidden');
    else if (m.type === 'choose') choose(m.tab);
    else if (m.type === 'find') find();
    else if (m.type === 'menu') { const b = ctl.querySelector('[data-menu]'); if (b) b.click(); else note('Nothing to sort on this tab.'); }
    else if (m.type === 'merged' && typeof m.repo === 'string') drawMerged(m.repo + '#' + m.number, typeof m.error === 'string' ? m.error : '', m.merged !== false);
    else if (m.type === 'html' && m.tab === current) {
      // A redraw of the same tab keeps what the viewer opened and where they scrolled.
      const same = main.dataset.tab === m.tab;
      // A card's ⋯ menu and a Made chip's +N list keep their own open state through the patch;
      // only folds are matched by their summary (every "+2" would match every other).
      const folds = () => [...main.querySelectorAll('details:not(.cmore):not(.mmore)')];
      const open = new Set(same ? folds().filter((d) => d.open).map((d, i) => d.querySelector('summary')?.textContent || i) : []);
      const y = same ? main.scrollTop : (scroll[m.tab] || 0);
      // Focus comes back to the same card in the same place (pinned or listed), without scrolling to it.
      const focusEl = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.key ? document.activeElement : null;
      const focused = focusEl ? { key: focusEl.dataset.key, place: placeOf(focusEl) } : null;
      const typingIn = same && document.hasFocus() && document.activeElement && document.activeElement.id === 'reply-input' ? document.activeElement : null;
      const typing = typingIn ? { id: typingIn.closest('.card').dataset.session, at: [typingIn.selectionStart, typingIn.selectionEnd] } : null;
      const actBox = activityBox();
      // Measured before the patch: a new turn makes the page taller, so after it the viewer no longer looks at the end.
      const leadEnd = m.tab === 'lead' && same && main.scrollHeight - main.scrollTop - main.clientHeight < 80;
      // A stream tick must not take away a pending "close anyway?" or the open menu.
      const keepConfirm = same ? [...main.querySelectorAll('.confirm')].map((c) => { const card = c.closest('.card'); return [card.dataset.key, placeOf(card), c]; }) : [];
      const openAt = same && openMenu() ? menuTriggers().indexOf(openMenu().parentElement.querySelector(':scope > [data-menu]')) : -1;
      // The tab's heading row (☀, search, ⇅ and its menu) goes into the tab row; the rest into main.
      const page = document.createElement('template'); page.innerHTML = m.html;
      const head = [...page.content.children].find((c) => c.classList.contains('shead')); if (head) head.remove();
      patchChildren(ctl, head ? head.outerHTML : EMPTY_HEAD);
      const boardHeld = BOARD && same ? boardHold() : null;
      if (BOARD) unpackColumns();
      if (same) patchChildren(main, page.innerHTML); else main.innerHTML = page.innerHTML;
      for (const [key, place, box] of keepConfirm) cardsOf('key', key).find((c) => placeOf(c) === place)?.appendChild(box);
      if (openAt >= 0) { const b = menuTriggers()[openAt]; const mm = b?.parentElement.querySelector(':scope > .menu'); if (mm) { mm.hidden = false; b.setAttribute('aria-expanded', 'true'); } }
      main.dataset.tab = m.tab;
      if (same) folds().forEach((d, i) => { const k = d.querySelector('summary')?.textContent || i; if (open.has(k)) d.open = true; });
      // A patch rewrites an open list's style, so it goes back under its chip.
      for (const d of main.querySelectorAll('.mmore[open]')) placeMade(d);
      observeThumbs(main);
      applyFind();
      main.scrollTop = y;
      boardRestore(boardHeld);
      holdAnchor();
      if (focused) { const el = cardsOf('key', focused.key).find((c) => placeOf(c) === focused.place); if (el) el.focus({ preventScroll: true }); }
      // Your move leads the tab, so it opens at the top; a viewer reading the newest reply stays with it.
      if (m.tab === 'lead') { syncLeadBox(); syncLeadMove(); if (same && leadEnd) main.scrollTop = main.scrollHeight; }
      if (m.tab === 'sessions') {
        syncBulk(); syncFrontReply(typing); drawFrontMade(); markBeside(); syncTitles(); slideIn();
        // A patch mid-drag rewrites the card's classes; keep it dimmed, or end the drag if the card is gone.
        if (dragged) { if (dragged.card.isConnected) dragged.card.classList.add('dragging'); else { dragged = null; clearDrop(); } }
        const box = activityBox();
        if (box !== actBox) { actStick = true; if (actSize) { actSize.disconnect(); if (box) actSize.observe(box); } }
        syncSubagents();
        fitActivity();
      }
      if (m.tab === 'settings') syncPreview();
      restoreLocal();
      if (BOARD) boardAfterPatch();
      document.body.classList.remove('loading');
    }
    else if (m.type === 'project') {
      // Only a different project cancels a merge still counting down; every load re-sends the name.
      if (shownProject !== undefined && m.name !== shownProject && cancelMerges()) note('Merge cancelled: the project changed before it started.');
      if (shownProject !== undefined && m.name !== shownProject) { peeked = null; cancelLeadAnswers('the project changed'); }
      shownProject = m.name;
    }
    else if (m.type === 'beside') { besideUrl = typeof m.url === 'string' ? m.url : ''; markBeside(); }
    else if (m.type === 'loading') document.body.classList.add('loading');
    else if (m.type === 'idle') document.body.classList.remove('loading');
    else if (m.type === 'peek') { peeked = m.id; scrollToPeek = true; drawPeek(); }
    else if (m.type === 'notice') note(m.text);
    else if (m.type === 'topicSet') {
      if (!m.ok) note(m.error || 'Could not move the session.');
      else note('Moved to ' + m.topic, m.from ? () => { vscode.postMessage({ type: 'setTopic', sessionId: m.sessionId, topic: m.from }); hideNote(); } : undefined);
    }
    else if (m.type === 'opened') { for (const b of document.querySelectorAll('[aria-busy="true"]')) b.removeAttribute('aria-busy'); }
    else if (m.type === 'replyResult' && pendingReply.has(m.sessionId)) { const p = pendingReply.get(m.sessionId); p.state = m.ok ? 'sent' : 'error'; p.error = m.error || 'Reply failed'; drawReply(m.sessionId); }
    else if (m.type === 'replyResult') showReplyError(main.querySelector('.card.front .reply-box'), m.ok ? '' : (m.error || 'Reply failed'));
    else if (m.type === 'dictation') {
      const box = main.querySelector('.card.front .reply-box');
      setDictation(box, m.state, m.text);
      if (m.error) showReplyError(box, m.error);
    }
    else if (m.type === 'leadReviewed' && typeof m.key === 'string') { lmReview.set(m.key, m.error ? { state: 'error', error: m.error } : { state: m.running ? 'running' : 'started' }); syncLeadMove(); }
    else if (m.type === 'leadActed') {
      // The host answered (a failed change included): the switch and any Undo still drawn work again.
      laUndoing.clear(); laMode = false;
      for (const b of main.querySelectorAll('[data-lead-mode]')) b.disabled = false;
      for (const b of main.querySelectorAll('[data-lead-undo]')) { b.disabled = false; b.textContent = 'Undo'; }
    }
    else if (m.type === 'answered') {
      const kAsk = klist.querySelector('.kask[data-ask="' + CSS.escape(m.key) + '"]');
      if (kAsk) { const send = kAsk.querySelector('.asend'); send.textContent = m.error ? 'Not sent: ' + m.error : 'Sent. The agent picks it up in its terminal.'; if (m.error) for (const b of kAsk.querySelectorAll('.opt, [data-ask-input]')) b.disabled = false; }
      if (lmSent.has(m.key)) { lmSent.set(m.key, m.error ? { state: 'error', error: m.error } : { state: 'sent' }); syncLeadMove(); }
      const p = pendingAnswer.get(m.key); if (!p) return;
      if (m.error) { p.state = 'error'; p.error = m.error; } else p.state = 'sent';
      drawAsk(m.key);
    }
    else if (m.type === 'reveal') {
      // The list stays where it is while any card of the session shows (the pinned one
      // included); only one off screen scrolls its listed card to the nearest edge.
      const all = cardsOf('session', m.sessionId);
      if (!all.length) return;
      const c = all.find((x) => placeOf(x) === 'list') || all[0];
      if (!all.some(onScreen)) c.scrollIntoView({ block: 'nearest' });
      if (m.flash) { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
    }
  });
  // Sessions: a click selects; icons focus, resume, close or hide. Closing a tab
  // whose agent is working or waiting asks first; everything else offers Undo.
  const multi = new Set();
  let bulkSure = false;
  let noteTimer = 0;
  let undo = null;
  const target = (card) => ({ sessionId: card.dataset.session, host: card.dataset.host });
  // No toast (owner, 2026-11-04 9:42 PM): what the page must still say, an Undo or a refusal,
  // floats at the panel's foot for 6 s and moves nothing.
  const hnote = document.querySelector('.hnote');
  function note(text, onUndo) {
    hnote.innerHTML = '<span></span>' + (onUndo ? '<button data-undo>Undo</button>' : '');
    hnote.firstChild.textContent = text; hnote.title = text; hnote.hidden = false; undo = onUndo || null;
    clearTimeout(noteTimer); noteTimer = setTimeout(hideNote, 6000);
  }
  function hideNote() { hnote.hidden = true; undo = null; }
  // A click that opens something rings the thing clicked and stays busy until the host's
  // 'opened', so nothing silently waits (owner video, 2026-10-19 12:58 AM); no words.
  // The ring is a Web Animation, not a class: the redraw a click causes rewrites the card's
  // classes, and an animation on the node outlives that.
  // The session a link belongs to: its card, a ⌘K row or a Home artifact tile. The host opens
  // the link with that session's agent, in the page panel when Settings puts pages there.
  function linkSession(el) {
    const owner = el.closest('[data-session], [data-art-session]');
    return owner ? owner.dataset.session || owner.dataset.artSession : undefined;
  }
  function opening(el) {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && el.animate) el.animate([
      { boxShadow: '0 0 0 0 color-mix(in srgb, var(--r-gold-line) 70%, transparent)' },
      { boxShadow: '0 0 0 4px color-mix(in srgb, var(--r-gold-line) 30%, transparent)', offset: 0.4 },
      { boxShadow: '0 0 0 0 transparent' },
    ], { duration: 900, easing: 'ease-out' });
    el.setAttribute('aria-busy', 'true');
    setTimeout(() => el.removeAttribute('aria-busy'), 30000);
  }
  // A card's title renames a Claude session with a tab here: Enter types /rename into its tab,
  // Esc or leaving the box cancels. The title is data-keep, so a stream update never takes the
  // box away; otherwise it always draws the stream's title (data-ttl), so a new name shows
  // only once the session reports it.
  function syncTitles() {
    for (const t of main.querySelectorAll('.ttl[data-ttl]')) {
      if (!t.querySelector('input') && t.textContent !== t.dataset.ttl) t.textContent = t.dataset.ttl;
    }
  }
  function editTitle(t) {
    if (t.querySelector('input')) return;
    const input = document.createElement('input');
    input.className = 'ttl-edit'; input.value = t.textContent; input.setAttribute('aria-label', 'Rename this session');
    t.replaceChildren(input); input.focus(); input.select();
    let done = false;
    const end = (save) => {
      if (done) return; done = true;
      const card = t.closest('.card'); const name = input.value.trim();
      if (save && card && name && name !== t.dataset.ttl) vscode.postMessage({ type: 'rename', sessionId: card.dataset.session, name });
      t.replaceChildren(); syncTitles();
    };
    input.addEventListener('keydown', (k) => { if (k.metaKey || k.ctrlKey) return; k.stopPropagation(); if (k.key === 'Enter' && !k.isComposing) { k.preventDefault(); end(true); } else if (k.key === 'Escape') { k.preventDefault(); end(false); } });
    input.addEventListener('blur', () => end(false));
  }
  function syncBulk() {
    main.querySelectorAll('.card').forEach((c) => c.classList.toggle('multi', multi.has(c.dataset.session)));
    const bar = main.querySelector('.bulk'); if (!bar) return;
    if (!multi.size) { bar.hidden = true; bulkSure = false; return; }
    const cards = [...multi].map((id) => main.querySelector('.card[data-session="' + CSS.escape(id) + '"]')).filter(Boolean);
    const tabs = cards.filter((c) => c.dataset.tab === '1').length;
    const hide = cards.length - tabs;
    const words = [tabs ? 'Close ' + tabs + ' tab' + (tabs === 1 ? '' : 's') : '', hide ? (tabs ? 'snooze ' : 'Snooze ') + hide : ''].filter(Boolean).join(', ');
    const busy = cards.filter((c) => c.dataset.tab === '1' && c.dataset.busy === '1').length;
    bar.innerHTML = '<span>' + multi.size + ' selected</span><button data-bulk="close">' + (bulkSure && busy ? busy + ' still running · close anyway' : words) + '</button><button data-bulk="clear">Clear</button>';
    bar.hidden = false;
  }
  function toggleMulti(card) { const id = card.dataset.session; if (multi.has(id)) multi.delete(id); else multi.add(id); syncBulk(); }
  function closeCards(cards) {
    const tabs = cards.filter((c) => c.dataset.tab === '1').map(target);
    const hide = cards.filter((c) => c.dataset.tab !== '1').map(target);
    if (tabs.length) vscode.postMessage({ type: 'close', targets: tabs });
    if (hide.length) vscode.postMessage({ type: 'hide', targets: hide });
    multi.clear(); syncBulk();
    const words = [tabs.length ? 'Closed ' + tabs.length + ' tab' + (tabs.length === 1 ? '' : 's') : '', hide.length ? 'snoozed ' + hide.length : ''].filter(Boolean).join(', ');
    note(words, () => {
      if (tabs.length) vscode.postMessage({ type: 'reopen', targets: tabs });
      if (hide.length) vscode.postMessage({ type: 'unhide', targets: hide });
    });
  }
  function askClose(card) {
    if (card.querySelector('.confirm')) return;
    const box = document.createElement('div');
    box.className = 'confirm';
    box.innerHTML = '<div></div><div class="cb"><button class="danger" data-confirm="yes">Close tab</button><button data-confirm="no">Keep</button></div>';
    box.firstChild.textContent = 'The agent is ' + (card.classList.contains('st-working') ? 'working' : card.classList.contains('st-waiting') ? 'waiting on its own background work' : 'waiting on you') + '. Closing the tab ends its process; the session stays resumable.';
    card.appendChild(box);
  }
  document.addEventListener('click', (e) => {
    if (current === 'lead' && e.target.closest) {
      const ref = e.target.closest('[data-lead-ref]');
      if (ref) { e.preventDefault(); vscode.postMessage({ type: 'leadRef', ref: JSON.parse(ref.dataset.leadRef), external: e.metaKey || e.ctrlKey || e.altKey }); return; }
      // A held reply's Send, Edit, Skip and the edit box's own Send and Cancel live in a data-keep
      // block (an edit survives a redraw), so they are never disabled: the host ignores a stale click.
      const edit = e.target.closest('[data-lead-edit]');
      if (edit) { leadEditing(edit, true); return; }
      const cancel = e.target.closest('[data-lead-edit-cancel]');
      if (cancel) { leadEditing(cancel, false); return; }
      const sendEdit = e.target.closest('[data-lead-send-edit]');
      if (sendEdit) { leadSendEdit(sendEdit); return; }
      const skip = e.target.closest('[data-lead-skip]');
      if (skip) { vscode.postMessage({ type: 'leadConfirm', key: skip.dataset.leadSkip, skip: true }); return; }
      const one = e.target.closest('[data-lead-confirm]');
      if (one && !one.disabled) { if (!one.closest('.ed')) one.disabled = true; vscode.postMessage({ type: 'leadConfirm', key: one.dataset.leadConfirm }); return; }
      const all = e.target.closest('[data-lead-confirm-all]');
      if (all && !all.disabled) {
        // A reply being edited is not sent as the Lead wrote it.
        const editing = new Set([...main.querySelectorAll('.lt-card .sw.editing')].map((s) => s.closest('.lt-card').dataset.token));
        const tokens = all.dataset.leadConfirmAll.split(' ').filter((t) => t && !editing.has(t));
        if (tokens.length) { all.disabled = true; vscode.postMessage({ type: 'leadConfirmAll', tokens: tokens.join(' ') }); }
        return;
      }
      const mode = e.target.closest('[data-lead-mode]');
      if (mode) {
        if (mode.getAttribute('aria-pressed') === 'true' || mode.disabled) return;
        laMode = true; laSync();
        vscode.postMessage({ type: 'leadMode', value: mode.dataset.leadMode });
        return;
      }
      const undo = e.target.closest('[data-lead-undo]');
      if (undo) { if (!undo.disabled) { laUndoing.add(undo.dataset.leadUndo); laSync(); vscode.postMessage({ type: 'leadUndo', key: undo.dataset.leadUndo }); } return; }
      const lm = e.target.closest('.lm-row');
      if (lm && lm.dataset.ask && e.target.closest('[data-lead-review]')) {
        const b = e.target.closest('[data-lead-review]');
        if (!b.disabled) { lmReview.set(lm.dataset.ask, { state: 'starting' }); syncLeadMove(); vscode.postMessage({ type: 'leadReview', key: lm.dataset.ask }); }
        return;
      }
      if (lm && lm.dataset.ask) {
        const key = lm.dataset.ask;
        if (e.target.closest('[data-lm-skip]')) { if (lmSkip.has(key)) lmSkip.delete(key); else { lmSkip.add(key); lmUnqueue(key); } syncLeadMove(); return; }
        if (e.target.closest('[data-lm-edit]')) { lmSkip.delete(key); lmEditing(lm, true); return; }
        const opt = e.target.closest('.lm-opt');
        if (opt && !opt.disabled) { lmSend([[key, { payload: { choice: opt.dataset.choice, text: opt.dataset.text }, sig: '' }]]); return; }
        if (e.target.closest('[data-lm-expand]')) { if (lmOpen.has(key)) lmOpen.delete(key); else lmOpen.add(key); syncLeadMove(); return; }
      }
      if (lm && e.target.closest('[data-lm-expand]')) { lm.classList.toggle('open'); return; }
      const sendAll = e.target.closest('[data-lm-send-all]');
      if (sendAll && !sendAll.disabled) {
        // A draft still being changed goes as the words in its box.
        // An open ✎ box is not in the batch until Enter commits it.
        lmSend(lmBatch().map(lmDrafted));
        return;
      }
      const again = e.target.closest('[data-lead-again]');
      if (again && !again.disabled) { again.disabled = true; vscode.postMessage({ type: 'leadAsk', text: again.dataset.leadAgain }); return; }
      if (e.target.closest('#lead-mic')) { vscode.postMessage({ type: 'leadTalk' }); return; }
    }
    // A card's ⋯ menu: its summary toggles it; a click anywhere else closes it.
    main.querySelectorAll('.cmore[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
    // A Made chip's +N ▾ toggles its list and does nothing else; any other click closes it, a row's
    // too, which then opens below as the chip does.
    const madeMore = e.target.closest('.mmore > summary');
    // Inside a chip, a click that misses its links (the list's header or padding, the chip's
    // border) does nothing: it never reaches the card behind it.
    const madeChipMiss = !!e.target.closest('.chip.mi') && !e.target.closest('a, summary, button');
    main.querySelectorAll('.mmore[open]').forEach((d) => { if (madeMore ? madeMore.parentElement !== d : !(madeChipMiss && d.contains(e.target))) d.open = false; });
    if (madeMore || madeChipMiss) return;
    // ☆/★: a favorite is this viewer's own; every copy of the card turns at once.
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.preventDefault(); e.stopPropagation();
      toggleFavorite(fav);
      return;
    }
    // ☆ stars the session; every copy of its card turns at once.
    const favLogo = e.target.closest('[data-favlogo]');
    if (favLogo) {
      e.preventDefault(); e.stopPropagation();
      const id = favLogo.dataset.favlogo, on = favLogo.getAttribute('aria-pressed') !== 'true';
      const words = on ? 'Remove from Favorites' : 'Add to Favorites';
      document.querySelectorAll('[data-favlogo="' + CSS.escape(id) + '"]').forEach((b) => { b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); b.title = words; b.setAttribute('aria-label', words); });
      vscode.postMessage({ type: 'favorite', sessionId: id, value: on });
      return;
    }
    if (e.target.closest('.ttl-edit')) return;
    // A title it can rename edits in place, and the click selects nothing (owner video, 2026-11-24 5:56 PM).
    const ttlRename = !(e.metaKey || e.ctrlKey || e.shiftKey) && e.target.closest('.card .ttl[data-rename="1"]');
    if (ttlRename) { e.preventDefault(); e.stopPropagation(); editTitle(ttlRename); return; }
    // The pinned card's other titles copy the session, as its ⧉ does (owner video, 2026-11-07 7:19 AM).
    const ttlCopy = e.target.closest('.front-pin .ttl.cp');
    if (ttlCopy) { e.preventDefault(); const b = ttlCopy.closest('.card').querySelector('.cpy'); if (b) b.click(); return; }
    if (e.target.closest('[data-show-empty]')) { showEmpty = !showEmpty; restoreLocal(); return; }
    // A PR or page opened from a Made row is no longer new to you; it still opens below.
    const madeKey = e.target.closest('[data-made-key]');
    if (madeKey) vscode.postMessage({ type: 'seen', key: madeKey.dataset.madeKey });
    // Copy: the text goes to the clipboard through the host.
    const copy = e.target.closest('[data-copy]');
    if (copy) { e.stopPropagation(); vscode.postMessage({ type: 'copy', text: copy.dataset.copy }); copy.classList.add('copied'); setTimeout(() => copy.classList.remove('copied'), 1200); return; }
    const more = e.target.closest('.cmore');
    if (more) {
      // Close and Hide live in ⋯; they run below, as the card's own [data-act].
      if (!e.target.closest('.cmenu [data-act]')) return;
      more.open = false;
    }
    // The pinned card's Made shelf: a PR opens on GitHub, a ticket in Issues; files open below.
    const shelfLink = e.target.closest('.fc-made [data-url], .fc-made [data-ticket]');
    if (shelfLink) { e.preventDefault(); e.stopPropagation(); opening(shelfLink); if (shelfLink.dataset.url) vscode.postMessage({ type: 'open', url: shelfLink.dataset.url, external: e.metaKey || e.ctrlKey || e.altKey, sessionId: linkSession(shelfLink) }); else vscode.postMessage({ type: 'ticketTab', id: shelfLink.dataset.ticket }); return; }
    const tab = e.target.closest('.tab');
    if (tab) { choose(tab.dataset.tab); return; }
    // The project button: its menu lists every Linear project (read when it opens).
    // A ticket tile or chip peeks at its row in Issues and opens its Linear page.
    const tk = e.target.closest('[data-open-ticket]');
    if (tk) { e.preventDefault(); e.stopPropagation(); opening(tk); vscode.postMessage({ type: 'ticketTab', id: tk.dataset.openTicket }); return; }
    const merge = e.target.closest('[data-merge-repo]');
    if (merge) {
      e.preventDefault(); e.stopPropagation();
      const key = merge.dataset.mergeRepo + '#' + merge.dataset.mergeNumber;
      if (mergingNow.has(key)) return;
      // A second click inside the window is Undo: nothing was sent yet.
      if (pendingMerge.has(key)) { clearInterval(mergeTimers.get(key)); mergeTimers.delete(key); pendingMerge.delete(key); mergeBtns(key).forEach(disarm); note('Stopped. #' + merge.dataset.mergeNumber + ' was not merged.'); return; }
      let left = 5; pendingMerge.set(key, left); drawUndo(key, left);
      const timer = setInterval(() => {
        left -= 1;
        if (!pendingMerge.has(key)) { clearInterval(timer); return; }
        if (left > 0) { pendingMerge.set(key, left); drawUndo(key, left); return; }
        clearInterval(timer); pendingMerge.delete(key); mergeTimers.delete(key);
        mergingNow.add(key); drawMerging(key);
        vscode.postMessage({ type: 'merge', repo: merge.dataset.mergeRepo, number: Number(merge.dataset.mergeNumber), sha: merge.dataset.mergeSha });
      }, 1000);
      mergeTimers.set(key, timer);
      return;
    }
    const fix = e.target.closest('[data-fix-repo]');
    // One agent per click: the button stays off until Review redraws.
    if (fix) { e.preventDefault(); e.stopPropagation(); if (fix.disabled) return; fix.disabled = true; fix.title = 'Starting…'; vscode.postMessage({ type: 'fixPr', repo: fix.dataset.fixRepo, number: Number(fix.dataset.fixNumber) }); return; }
    const rpref = e.target.closest('[data-rpref]');
    if (rpref) { vscode.postMessage({ type: 'reviewPrefs', key: rpref.dataset.rpref, value: rpref.dataset.value }); return; }
    if (e.target.closest('[data-refresh]')) { vscode.postMessage({ type: 'refresh' }); return; }
    const keys = e.target.closest('[data-keys]');
    if (keys) { vscode.postMessage({ type: 'keys', id: keys.dataset.keys }); return; }
    const jump = e.target.closest('[data-jump]');
    if (jump) { document.getElementById(jump.dataset.jump)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (e.target.closest('[data-reset-order]')) { vscode.postMessage({ type: 'prefs', key: 'order', value: [] }); return; }
    const os = e.target.closest('[data-open-session]');
    if (os) { vscode.postMessage({ type: 'openSession', sessionId: os.dataset.openSession, host: os.dataset.host }); return; }
    // A turn that stopped short answers through its tab here: each answer is the words it sends.
    const replyBox = e.target.closest('.card .ask[data-reply]');
    if (replyBox) {
      const opt = e.target.closest('[data-reply-text]');
      if (opt) { e.stopPropagation(); replyTo(replyBox.closest('.card'), opt.dataset.replyText); return; }
      if (e.target.closest('.aother, .asend')) return;
    }
    // An ask on a card: each answer button carries what it sends (a choice id or words).
    const askBox = e.target.closest('.card .ask[data-ask]');
    if (askBox) {
      const key = askBox.dataset.ask;
      const opt = e.target.closest('[data-choice], [data-ask-text]');
      if (opt) { e.stopPropagation(); answerAsk(key, opt.dataset.label, opt.dataset.choice ? { choice: opt.dataset.choice } : { text: opt.dataset.askText }); return; }
      if (e.target.closest('[data-ask-other]')) { otherOpen.add(key); drawAsk(key); askBox.querySelector('[data-ask-input]').focus(); return; }
      const draftEdit = e.target.closest('[data-ask-edit]');
      if (draftEdit) { e.stopPropagation(); otherOpen.add(key); drawAsk(key); const input = askBox.querySelector('[data-ask-input]'); input.value = draftEdit.dataset.askEdit; input.focus(); return; }
      if (e.target.closest('[data-ask-undo]')) { const p = pendingAnswer.get(key); if (p) clearInterval(p.timer); pendingAnswer.delete(key); drawAsk(key); return; }
      if (e.target.closest('.aother, .asend')) return;
    }
    // On the board the question is part of the card's one click to the session; the peek shows it whole.
    const ask = !BOARD && e.target.closest('.card .ask [data-expand]');
    if (ask) { const id = ask.closest('.card').dataset.session; if (opened.has(id)) opened.delete(id); else opened.add(id); restoreLocal(); return; }
    // A link inside a menu (Issues' ⇅: Open goals in Linear) closes it.
    const goal = e.target.closest('.menu [data-url]');
    if (goal) { e.preventDefault(); const gm = goal.closest('.menu'); if (gm) gm.hidden = true; vscode.postMessage({ type: 'open', url: goal.dataset.url, external: e.metaKey || e.ctrlKey || e.altKey }); return; }
    const menuBtn = e.target.closest('[data-menu]');
    const menu = menuBtn ? menuBtn.parentElement.querySelector(':scope > .menu') : openMenu();
    if (menuBtn && menu) { const open = menu.hidden; closeMenus(menu); menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); return; }
    const pref = e.target.closest('[data-pref]');
    if (pref) { vscode.postMessage({ type: 'prefs', key: pref.dataset.pref, value: pref.dataset.value }); return; }
    const closeMenu = (m) => { m.hidden = true; m.parentElement.querySelector('[data-menu]')?.setAttribute('aria-expanded', 'false'); };
    // The header's milestone menu: the pick is the host's to remember and draw.
    const ms = e.target.closest('.menu [data-milestone]');
    if (ms) { closeMenu(ms.closest('.menu')); vscode.postMessage({ type: 'milestone', name: ms.dataset.milestone }); return; }
    // A ticket's ▾: Where is a choice inside the menu; an agent starts with it.
    const where = e.target.closest('.menu [data-where]');
    if (where) {
      where.closest('.menu').querySelectorAll('[data-where]').forEach((b) => { const on = b === where; b.setAttribute('aria-checked', String(on)); b.querySelector('.ck').textContent = on ? '✓' : ''; });
      return;
    }
    const pickAgent = e.target.closest('.menu [data-start-ticket][data-agent]');
    if (pickAgent) {
      const m = pickAgent.closest('.menu'); closeMenu(m);
      const id = pickAgent.dataset.startTicket;
      if (Date.now() - (startedAt.get(id) || 0) < 5000) return;
      startedAt.set(id, Date.now());
      vscode.postMessage({ type: 'startTicket', id, agent: pickAgent.dataset.agent, where: m.querySelector('[data-where][aria-checked="true"]')?.dataset.where });
      return;
    }
    if (menu && !menu.hidden && !e.target.closest('.menu')) { menu.hidden = true; menu.parentElement.querySelector('[data-menu]')?.setAttribute('aria-expanded', 'false'); }
    if (e.target.closest('.menu')) return;
    // The front card's reply box handles its own keys and mic; a click there selects nothing.
    if (e.target.closest('.fc-reply')) return;
    if (e.target.closest('button[data-undo]')) { const u = undo; undo = null; hideNote(); if (u) u(); return; }
    // The Overview's ‹ and Next: the same move as a sideways swipe over the card.
    const step = e.target.closest('button[data-step]');
    if (step) { vscode.postMessage({ type: 'swipe', dir: Number(step.dataset.step) }); return; }
    // The Overview's preview row: show the tab in front again.
    if (e.target.closest('button[data-unpeek]')) { vscode.postMessage({ type: 'peek' }); return; }
    const unhide = e.target.closest('button[data-unhide]');
    if (unhide) { vscode.postMessage({ type: 'unhide', targets: JSON.parse(unhide.dataset.unhide) }); return; }
    const bulk = e.target.closest('[data-bulk]');
    if (bulk) {
      if (bulk.dataset.bulk === 'clear') { multi.clear(); syncBulk(); return; }
      const cards = [...multi].map((id) => main.querySelector('.card[data-session="' + CSS.escape(id) + '"]')).filter(Boolean);
      const busy = cards.filter((c) => c.dataset.tab === '1' && c.dataset.busy === '1').length;
      if (busy && !bulkSure) { bulkSure = true; syncBulk(); return; }
      bulkSure = false;
      closeCards(cards); return;
    }
    if (e.target.closest('[data-act="close-all"]')) { e.stopPropagation(); vscode.postMessage({ type: 'closeAll' }); return; }
    // Reopen all: every card in the section whose tab here is gone joins its running agent again.
    const all = e.target.closest('[data-act="reopen-all"]');
    if (all) { e.stopPropagation(); const gone = [...all.closest('section.grp').querySelectorAll('.card[data-gone="1"]')]; gone.forEach(opening); vscode.postMessage({ type: 'reopen', targets: gone.map(target) }); return; }
    const mv = e.target.closest('.gh [data-move]');
    if (mv) {
      const shown = [...main.querySelectorAll(':scope section.grp[data-group]')].map((g) => g.dataset.group);
      vscode.postMessage({ type: 'moveSection', group: mv.closest('section.grp').dataset.group, dir: mv.dataset.move, shown });
      return;
    }
    const gh = e.target.closest('.gh');
    if (gh) { vscode.postMessage({ type: 'fold', group: gh.parentElement.dataset.group }); return; }
    const card = e.target.closest('.card[data-session]');
    const confirm = e.target.closest('[data-confirm]');
    if (confirm && card) { const yes = confirm.dataset.confirm === 'yes'; card.querySelector('.confirm')?.remove(); if (yes) closeCards([card]); return; }
    const act = e.target.closest('[data-act]');
    if (act && card) {
      const kind = act.dataset.act;
      if (kind === 'peek') { e.stopPropagation(); openPeek(card); }
      else if (kind === 'focus' || kind === 'resume') { opening(card); vscode.postMessage({ type: kind, sessionId: card.dataset.session, host: card.dataset.host }); }
      else if (kind === 'detach' || kind === 'fork') { act.closest('details')?.removeAttribute('open'); vscode.postMessage({ type: 'tabAct', sessionId: card.dataset.session, act: kind }); }
      else if (kind === 'close') { if (card.dataset.busy === '1') askClose(card); else closeCards([card]); }
      else if (kind === 'hide') closeCards([card]);
      return;
    }
    const flip = e.target.closest('[data-history]');
    if (flip) { e.preventDefault(); vscode.postMessage({ type: 'setting', key: 'cards.history', value: flip.dataset.history }); return; }
    const th = e.target.closest('.th[data-path], .mrow[data-path]');
    if (th) { const d = th.closest('.mmore'); if (d) d.open = false; e.preventDefault(); opening(th); vscode.postMessage({ type: 'image', path: th.dataset.path }); return; }
    // Tickets: a row unfolds its peek and a second click folds it; ↗ opens its Linear page.
    // The agent's logo starts that agent on it, once per click.
    const trow = e.target.closest('.trow[data-ticket]');
    if (trow) {
      e.preventDefault();
      const id = trow.dataset.ticket;
      peeked = peeked === id ? null : id;
      drawPeek();
      return;
    }
    const go = e.target.closest('[data-start-ticket]');
    if (go) {
      e.preventDefault(); e.stopPropagation();
      // One agent per click: a second click on the ticket within 5 s starts nothing.
      const id = go.dataset.startTicket;
      if (Date.now() - (startedAt.get(id) || 0) < 5000) return;
      startedAt.set(id, Date.now());
      vscode.postMessage({ type: 'startTicket', id });
      return;
    }
    const art = e.target.closest('[data-artifact]');
    // An Artifacts tile opens as its session's chip does.
    const artOwner = card || (art && art.closest('[data-art-session]'));
    if (art && artOwner) { e.preventDefault(); opening(art); vscode.postMessage({ type: 'artifact', sessionId: artOwner.dataset.session || artOwner.dataset.artSession, host: artOwner.dataset.host, path: art.dataset.artifact }); return; }
    const page = e.target.closest('[data-page]');
    if (page) { e.preventDefault(); opening(page); vscode.postMessage({ type: 'page', url: page.dataset.page }); return; }
    const a = e.target.closest('a');
    if (a && a.dataset.url) { e.preventDefault(); opening(a); vscode.postMessage({ type: 'open', url: a.dataset.url, external: e.metaKey || e.ctrlKey || e.altKey, sessionId: linkSession(a) }); return; }
    const row = e.target.closest('.front-pin :is(.fc-act, .fc-sah) li.more');
    if (row) { if (!String(window.getSelection?.() ?? '')) toggleStep(row); return; }
    const subLine = e.target.closest('.front-pin .fc-sal[role=button]');
    if (subLine) { if (!String(window.getSelection?.() ?? '')) toggleSubagent(subLine.parentElement); return; }
    // The Sessions tab: one click goes to a live session, its tab here forward or the agent where it
    // runs, as ↗ does (owner, 2026-11-27 9:46 AM: "I have to click twice"); an ended one opens in place.
    // A card whose tab here is gone, anywhere, or one you sent to the background (☁) reopens it the same way: the tab joins the agent still running.
    if (card && !(e.metaKey || e.ctrlKey || e.shiftKey) && (card.dataset.rejoin === '1' || ((BOARD || card.dataset.gone === '1') && !card.classList.contains('st-ended')))) {
      opening(card);
      vscode.postMessage({ type: 'focus', sessionId: card.dataset.session, host: card.dataset.host });
      return;
    }
    if (card) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) { toggleMulti(card); return; }
      // An ended card opens in place with ▶ Resume and how long it ran; a second click folds it.
      if (card.classList.contains('st-ended') && !card.closest('.front-pin')) { if (endedOpen.has(card.dataset.key)) endedOpen.delete(card.dataset.key); else endedOpen.add(card.dataset.key); card.classList.toggle('open', endedOpen.has(card.dataset.key)); }
      if (!card.closest('.front-pin')) anchor = { key: card.dataset.key, place: placeOf(card), top: card.getBoundingClientRect().top, at: Date.now() };
      if (!card.closest('.front-pin')) opening(card);
      // The rail moves on the click. A card changed here loses its hash, so the host's next draw always patches it back to what the host holds.
      // The pinned copy loses it too, so 1-9 never answers the session clicked away from.
      const rail = (c, on) => { if (c.classList.contains('sel') === on) return; c.classList.toggle('sel', on); c.removeAttribute('data-h'); };
      for (const c of main.querySelectorAll('.card.sel')) rail(c, false);
      for (const c of cardsOf('session', card.dataset.session)) rail(c, true);
      vscode.postMessage({ type: 'select', sessionId: card.dataset.session, host: card.dataset.host, focus: card.dataset.here === '1' });
      return;
    }
    if (!a) return;
    e.preventDefault();
    if (a.hasAttribute('data-pick')) vscode.postMessage({ type: 'pick' });
  });
  // Settings' card preview (owner, 2026-11-04 6:01 PM): which card shows, which session and what
  // a setting row points at live in the page, so each redraw after a check keeps them; a part
  // just turned on rings once where it appeared.
  const PIN_ONLY = new Set(['activity']);
  const ASK_PARTS = new Set(['asks', 'options', 'question', 'answerUndo']);
  const PART_SEL = { update: '.line.upd', description: '.said, .line:not(.live):not(.upd), .started, .fc-recap', command: '.line.live', chips: '.cstrip', previews: '.thumbs', hoverPreview: '.thumbs, .fc-mine', machine: '.hst', age: '.age', state: '.pill', verdict: '.vchip, .fc-goal', firstMessage: '.started', activity: '.fc-act', made: '.cstrip, .fc-made', asks: '.ask', options: '.ask .opts', question: '.ask .q' };
  const cpv = { mode: 'list', i: 0, hl: null, rang: null };
  function partOf(el) { const k = el && el.dataset && el.dataset.setting; return k && k.startsWith('cards.') ? k.slice(6) : null; }
  function cpvPane(box) { return box.querySelector('[data-cpv-pane="' + cpv.mode + '"]'); }
  function cpvShown(box, part) {
    const pane = cpvPane(box), sel = PART_SEL[part];
    if (!pane || !sel) return [];
    const scope = cpv.mode === 'list' ? pane.querySelector('.cpv-s:not([hidden])') : pane;
    return scope ? [...scope.querySelectorAll(sel)] : [];
  }
  function markPart(box) {
    for (const el of box.querySelectorAll('.cpv-hl')) el.classList.remove('cpv-hl');
    if (cpv.hl) for (const el of cpvShown(box, cpv.hl)) el.classList.add('cpv-hl');
  }
  function syncPreview() {
    const box = main.querySelector('.cardpv'); if (!box) return;
    const n = Number(box.dataset.n) || 0;
    if (cpv.i >= n) cpv.i = 0;
    for (const b of box.querySelectorAll('[data-cpv-mode]')) b.setAttribute('aria-selected', String(b.dataset.cpvMode === cpv.mode));
    for (const p of box.querySelectorAll('[data-cpv-pane]')) p.hidden = p.dataset.cpvPane !== cpv.mode;
    let what = '';
    for (const c of box.querySelectorAll('.cpv-s')) { const on = Number(c.dataset.i) === cpv.i; c.hidden = !on; if (on) what = c.dataset.what; }
    const nav = box.querySelector('.cpv-nav'); if (nav) nav.style.visibility = cpv.mode === 'list' && n > 1 ? '' : 'hidden';
    const num = box.querySelector('.cpv-n'); if (num) num.textContent = (cpv.i + 1) + '/' + n;
    const shownCard = cpvPane(box)?.querySelector(cpv.mode === 'list' ? '.cpv-s:not([hidden]) .card' : '.card');
    const whose = shownCard ? (cpv.mode === 'list' ? what + ': ' : 'Front tab: ') + shownCard.dataset.title : '';
    observeThumbs(box);
    markPart(box);
    const cap = box.querySelector('.cpv-cap');
    const r = cpv.rang;
    if (r && cap) {
      const found = cpvShown(box, r.part);
      if (r.fresh) { r.fresh = false; for (const el of found) { el.classList.remove('cpv-ring'); void el.offsetWidth; el.classList.add('cpv-ring'); setTimeout(() => el.classList.remove('cpv-ring'), 1200); } }
      cap.textContent = r.label + (r.on === false ? ' off: hidden on every card' : r.on === true ? (found.length ? ' on' : ' on: this session has none to show, so try \u2039 \u203a for another') : ': ' + r.on) + (PIN_ONLY.has(r.part) && cpv.mode === 'pin' ? ' \u00b7 the preview shows the pinned card' : '');
    } else if (cap) cap.textContent = whose || 'Check or uncheck a part above; the card redraws as you do.';
  }
  main.addEventListener('click', (e) => {
    const mode = e.target.closest && e.target.closest('[data-cpv-mode]');
    if (mode) { cpv.mode = mode.dataset.cpvMode; syncPreview(); return; }
    const step = e.target.closest && e.target.closest('[data-cpv-step]');
    if (step) { const n = Number(main.querySelector('.cardpv')?.dataset.n) || 1; cpv.i = (cpv.i + Number(step.dataset.cpvStep) + n) % n; syncPreview(); }
  });
  // Pointing at a part's row outlines that part in the preview.
  const pointAt = (e) => {
    const row = e.target.closest && e.target.closest('.settings .srow');
    const part = row ? partOf(row.querySelector('[data-setting]')) : null;
    if (part === cpv.hl) return;
    cpv.hl = part; const box = main.querySelector('.cardpv'); if (box) markPart(box);
  };
  main.addEventListener('mouseover', pointAt); main.addEventListener('focusin', pointAt);
  main.addEventListener('mouseleave', () => { cpv.hl = null; const box = main.querySelector('.cardpv'); if (box) markPart(box); });
  // Settings: each control writes its one key as it changes.
  document.addEventListener('change', (e) => {
    const el = e.target.closest && e.target.closest('[data-setting]');
    const part = partOf(el);
    if (part) {
      const label = el.closest('.srow')?.querySelector('b')?.textContent || part;
      cpv.rang = { part, label, fresh: el.type !== 'checkbox' || el.checked, on: el.type === 'checkbox' ? el.checked : el.selectedOptions[0]?.textContent };
      // The preview follows the change: a pinned-card part shows the pinned card, an ask setting a session that asks.
      if (PIN_ONLY.has(part)) cpv.mode = 'pin';
      else if (ASK_PARTS.has(part)) { const s = main.querySelector('.cpv-s[data-what="Asks you"]'); if (s) { cpv.mode = 'list'; cpv.i = Number(s.dataset.i); } }
      else if (cpv.mode === 'pin' && !main.querySelector('[data-cpv-pane="pin"] ' + (PART_SEL[part] || 'x-none'))) cpv.mode = 'list';
    }
    if (el) vscode.postMessage({ type: 'setting', key: el.dataset.setting, value: el.type === 'checkbox' ? el.checked : el.value });
    const dev = e.target.closest && e.target.closest('[data-device]');
    if (dev) vscode.postMessage({ type: 'device', name: dev.dataset.device, field: 'enabled', value: dev.checked });
  });
  document.addEventListener('click', (e) => {
    const star = e.target.closest && e.target.closest('[data-star]');
    if (!star) return;
    const on = star.getAttribute('aria-pressed') !== 'true';
    star.setAttribute('aria-pressed', String(on)); star.textContent = on ? '★' : '☆';
    vscode.postMessage({ type: 'device', name: star.dataset.star, field: 'preferred', value: on });
  });
  // Hovering a small image floats a larger one, saying whose it is, on a card whose Settings >
  // A card shows › Larger picture on hover is on (.zoom); off by default (owner, 2026-12-12 1:58 AM).
  const reveal = document.createElement('div');
  reveal.className = 'reveal'; reveal.innerHTML = '<img alt=""><span></span>';
  document.body.appendChild(reveal);
  document.addEventListener('mouseover', (e) => {
    const img = e.target.closest && e.target.closest('.tiny, .th img');
    if (!img || !img.closest('.zoom')) { reveal.style.display = 'none'; return; }
    reveal.querySelector('img').src = img.src;
    reveal.querySelector('span').textContent = img.classList.contains('in') || img.closest('.th.in') ? 'Attached by you' : 'Made by the agent';
    reveal.style.display = 'block';
  });
  // A Made chip's list opens under its chip at page level, so neither the row nor a column clips it.
  function placeMade(d) {
    const m = d.querySelector('.mmenu'), r = d.closest('.chip').getBoundingClientRect();
    const w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    const up = r.bottom + 4 + h > innerHeight;
    m.style.top = (up ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
    // The newest row sits next to the chip: at the bottom of a list that opens upward (owner, 2026-12-12 2:52 AM).
    m.classList.toggle('up', up);
  }
  document.addEventListener('toggle', (e) => {
    const d = e.target;
    if (d.classList && d.classList.contains('mmore') && d.open) placeMade(d);
  }, true);
  // A wheel over a Made row that runs past its card scrolls the row sideways, until it reaches an end.
  // An open list inside the row scrolls itself, and a pinch (ctrl + wheel) stays a zoom.
  main.addEventListener('wheel', (e) => {
    const strip = e.target.closest && !e.target.closest('.mmenu') && e.target.closest('.cstrip');
    if (!strip || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const to = Math.max(0, Math.min(strip.scrollWidth - strip.clientWidth, strip.scrollLeft + e.deltaY));
    if (to === strip.scrollLeft) return;
    strip.scrollLeft = to; e.preventDefault(); e.stopPropagation();
  }, { passive: false, capture: true });
  // Only a scroll that moves the chip closes its list. The activity box keeping its newest step in
  // view, or the list's own scroll, leaves it open (owner video, 2026-12-12 2:52 AM: "it closes automatically").
  document.addEventListener('scroll', (e) => {
    const t = e.target;
    for (const d of main.querySelectorAll('.mmore[open]')) if (t === document || (t.contains && t.contains(d))) d.open = false;
  }, true);
  document.addEventListener('mousemove', (e) => {
    if (reveal.style.display !== 'block') return;
    reveal.style.left = Math.min(e.clientX + 12, innerWidth - 272) + 'px';
    reveal.style.top = Math.min(e.clientY + 12, innerHeight - 200) + 'px';
  });
  document.addEventListener('keydown', (e) => {
    // While ⌘K is open no key reaches the list behind it; Esc closes it.
    if (!kscrim.hidden) { if (e.key === 'Escape') kclose(); return; }
    // Esc closes a Made chip's open list before anything else.
    const madeOpen = e.key === 'Escape' ? main.querySelector('.mmore[open]') : null;
    if (madeOpen) { madeOpen.open = false; e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.target && e.target.closest && e.target.closest('.lm-row') && (e.target.matches('[data-lm-reply]') || e.target.matches('.dr textarea'))) {
      const r = e.target.closest('.lm-row');
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        const text = e.target.value.replace(/\\s*[\\r\\n]+\\s*/g, ' ').trim();
        if (!text && e.target.matches('[data-lm-reply]')) return;
        if (e.target.matches('[data-lm-reply]')) lmSend([[r.dataset.ask, { payload: { text }, sig: '' }]]);
        else lmCommit(r, text);
      } else if (e.key === 'Escape') { e.preventDefault(); if (e.target.matches('.dr textarea')) lmEditing(r, false); else { e.target.value = ''; lmReply.delete(r.dataset.ask); } }
      return;
    }
    if (e.target && e.target.classList && e.target.classList.contains('lt-edit-input')) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); leadSendEdit(e.target); }
      else if (e.key === 'Escape') { e.preventDefault(); leadEditing(e.target, false); }
      return;
    }
    if (e.target && e.target.id === 'lead-input') {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        const text = e.target.value.trim();
        if (text && main.querySelector('.lead-ask')?.dataset.busy !== 'true') { e.target.value = ''; vscode.postMessage({ type: 'leadAsk', text }); }
      }
      return;
    }
    // A long timeline row opens and folds with Enter or Space, as a click does.
    const stepRow = e.target.closest && e.target.closest('.front-pin :is(.fc-act, .fc-sah) li.more');
    if (stepRow && e.target === stepRow && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleStep(stepRow); return; }
    const subKey = e.target.closest && e.target.closest('.front-pin .fc-sal[role=button]');
    if (subKey && e.target === subKey && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleSubagent(subKey.parentElement); return; }
    // The reply box and the filter bar take their own keys; the card's body scrolls with the arrow keys.
    if (e.target.closest && e.target.closest('.fc-reply, .fc-scroll, .fc-latest, .hfind')) return;
    // Other…: Enter sends what was typed (with the same Undo setting), Escape closes the box.
    const input = e.target.closest && e.target.closest('[data-ask-input]');
    if (input) {
      const key = input.closest('.ask').dataset.ask;
      if (e.key === 'Enter' && !e.isComposing && input.value.trim()) { e.preventDefault(); const text = input.value.trim(); input.value = ''; answerAsk(key, text.length > 40 ? text.slice(0, 40) + '\u2026' : text, { text }); }
      else if (e.key === 'Escape') { otherOpen.delete(key); drawAsk(key); input.blur(); }
      return;
    }
    const rInput = e.target.closest && e.target.closest('[data-reply-input]');
    if (rInput) {
      if (e.key === 'Enter' && !e.isComposing && rInput.value.trim()) { e.preventDefault(); const text = rInput.value.trim(); rInput.value = ''; replyTo(rInput.closest('.card'), text); }
      else if (e.key === 'Escape') rInput.blur();
      return;
    }
    if (BOARD && boardKey(e)) return;
    // 1-9 answer the selected card's ask with that option.
    if (current === 'sessions' && /^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target.closest && e.target.closest('input, textarea, select'))) {
      const held = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.card[data-session]') : null;
      // A focused or selected card answers its session's ask through whichever of its cards
      // carries the answers: the pinned one, or its own when a Favorites copy shows the question.
      const opts = (c) => c && (c.classList.contains('ask-open') || !c.querySelector('.ask.hasrec') || c.closest('.lane')) ? c.querySelector('.ask:is([data-ask], [data-reply]) .opts:not([hidden])') : null;
      const answers = (c) => opts(c) || (c ? cardsOf('key', c.dataset.key).map(opts).find(Boolean) : null);
      const ask = held ? answers(held) : [...main.querySelectorAll('.card.sel')].map(answers).find(Boolean);
      const opt = ask ? ask.querySelectorAll('.opt')[Number(e.key) - 1] : null;
      if (opt) { e.preventDefault(); opt.click(); return; }
    }
    const tab = e.target.closest && e.target.closest('.tab');
    if (tab && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const next = tabs[(tabs.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      next.focus(); choose(next.dataset.tab); return;
    }
    if (e.key === 'Escape') { closeMenus(); multi.clear(); syncBulk(); return; }
    if (e.target.closest && e.target.closest('a, button, summary')) return;
    const gh = e.target.closest && e.target.closest('.gh');
    if (gh && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); gh.click(); return; }
    const card = e.target.closest && e.target.closest('.card[data-session]');
    // Shift+Enter or Shift+Space selects it for the close-or-hide bar, as ⌘- or Shift-click does.
    if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (e.shiftKey) toggleMulti(card); else card.click(); }
  });
  // ⌘K: the host sends the rows (\`renderPalette\`) when it opens and as the stream moves;
  // the page filters them as you type and keeps what you typed and selected.
  ${paletteWords}
  ${paletteMatch}
  ${saidSnippet}
  const kscrim = document.querySelector('.kscrim'), kq = document.getElementById('kq'), klist = document.getElementById('klist'), kql = document.querySelector('.kql');
  let kpicked = null;
  function krows() { return [...klist.querySelectorAll('.krow:not([hidden])')].sort((a, b) => (Number(a.style.order) || 0) - (Number(b.style.order) || 0)); }
  function kmark() {
    const rows = krows();
    if (!rows.some((r) => r.dataset.session === kpicked)) kpicked = rows[0] ? rows[0].dataset.session : null;
    for (const r of klist.querySelectorAll('.krow')) r.setAttribute('aria-selected', String(r.dataset.session === kpicked));
  }
  // Rows rank by how well they match (paletteMatch), then keep the host's order, so a live
  // session leads an ended one that matches as well; the best 60 show, and the footer says how
  // many more the words would need to narrow. Only this window's sessions list; another
  // window's matches wait behind one line that opens them (owner, 2026-12-09: "this search is
  // showing me sessions from the other workspace window"), and list under it on their own when
  // nothing here matches (owner, 2026-12-14).
  let kother = false;
  function kfilter() {
    const ranked = [...klist.querySelectorAll('.krow')].map((r, i) => ({ r, i, other: r.dataset.scope === 'other', t: paletteMatch({ ids: r.dataset.ids, title: r.dataset.title, text: r.dataset.text, said: r.dataset.said, refs: r.dataset.refs, state: r.dataset.state, pages: r.dataset.pages, prs: r.dataset.prs, agent: r.dataset.agent }, kq.value) }));
    const hits = ranked.filter((x) => x.t !== null && !x.other).sort((a, b) => a.t - b.t || a.i - b.i);
    const typed = !!kq.value.trim();
    const away = typed ? ranked.filter((x) => x.t !== null && x.other).sort((a, b) => a.t - b.t || a.i - b.i) : [];
    // Opened on its own only for a direct match: a typo-only one stays behind Show, as it is no answer.
    const awayAuto = typed && !hits.length && away.some((x) => x.t < ${PALETTE_FUZZY});
    const awayOpen = kother || awayAuto;
    const shownSet = new Set([...hits.slice(0, 60), ...(awayOpen ? away.slice(0, 60) : [])].map((x) => x.r));
    for (const x of ranked) { x.r.hidden = !shownSet.has(x.r); x.r.style.order = String(x.other ? 91 + (x.t ?? 0) : x.t ?? 0); khighlight(x.r, x.r.hidden ? null : x.t, kq.value); }
    for (const el of klist.querySelectorAll('.kempty:not(.kwait), .kmore, .ksep, .kother')) el.remove();
    // Rows found only by a typo-tolerant match come after every direct one, under their own heading.
    const fuzzy = hits.slice(0, 60).filter((x) => x.t === ${PALETTE_FUZZY}).length;
    if (fuzzy) { const d = document.createElement('div'); d.className = 'ksep'; d.style.order = '${PALETTE_FUZZY}'; d.textContent = (fuzzy === hits.slice(0, 60).length ? 'No exact match · close matches for “' : 'Close matches for “') + kq.value.trim() + '”'; klist.prepend(d); }
    if (!hits.length && !away.length && !klist.dataset.waiting) { const d = document.createElement('div'); d.className = 'kempty'; d.textContent = typed ? 'Nothing matches “' + kq.value.trim() + '”' : 'No sessions in this window yet'; klist.append(d); }
    if (hits.length > 60) { const d = document.createElement('div'); d.className = 'kempty kmore'; d.style.order = '89'; d.textContent = (hits.length - 60) + ' more · type to narrow'; klist.append(d); }
    if (away.length) {
      // Opened on its own, the line only heads them; there is nothing to hide them behind.
      const b = document.createElement(awayAuto ? 'div' : 'button'); b.className = 'kother'; b.style.order = '90';
      const n = document.createElement('span'); const strong = document.createElement('b');
      strong.textContent = away.length + (away.length === 1 ? ' match' : ' matches'); n.append(strong, ' in other windows');
      b.append(n);
      if (!awayAuto) { b.setAttribute('aria-expanded', String(kother)); const act = document.createElement('span'); act.textContent = kother ? 'Hide ↑' : 'Show ↓'; b.append(act); }
      klist.append(b);
    }
    for (const strip of klist.querySelectorAll('.krow:not([hidden]) .ksub')) kfade(strip);
    kmark();
  }
  klist.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button.kother')) { kother = !kother; kfilter(); kq.focus(); } });
  // What was typed is marked where the row shows it, as a browser's find does: the title, a PR's
  // or page's chip (scrolled into view), the line under it. A row matched only by what was said
  // in it shows that snippet on its second line, marked the same way; nothing says why in words.
  function kmarkText(el, words) {
    if (el.dataset.plain === undefined) el.dataset.plain = el.textContent;
    const text = el.dataset.plain;
    const lower = text.toLowerCase();
    const spans = [];
    for (const w of words) {
      for (const cand of /^[0-9]+$/.test(w) ? ['#' + w, w] : [w]) {
        let at = lower.indexOf(cand), found = false;
        while (at >= 0) { spans.push([at, at + cand.length]); found = true; at = lower.indexOf(cand, at + cand.length); }
        if (found) break;
      }
    }
    if (!spans.length) { if (el.textContent !== text || el.children.length) el.textContent = text; return false; }
    spans.sort((a, b) => a[0] - b[0]);
    const parts = []; let pos = 0;
    for (const [a, b] of spans) {
      if (b <= pos) continue;
      const from = Math.max(a, pos);
      if (from > pos) parts.push(text.slice(pos, from));
      const m = document.createElement('mark'); m.className = 'khit'; m.textContent = text.slice(from, b); parts.push(m);
      pos = b;
    }
    parts.push(text.slice(pos));
    el.replaceChildren(...parts);
    return true;
  }
  function khighlight(r, t, q) {
    const words = t === null ? [] : paletteWords(q).filter((w) => w.length > 1 || /[0-9]/.test(w));
    let n = r.querySelector('.knote');
    if (n && n.dataset.was !== undefined) {
      n.dataset.plain = n.dataset.was; delete n.dataset.was; n.classList.remove('why');
      if (!n.dataset.plain) { n.remove(); n = null; }
    }
    let shown = false, recap = null;
    for (const el of r.querySelectorAll('.kt, .chip .mn, .chip .kc, .knote')) {
      const hit = kmarkText(el, words);
      // A row with chips hides its recap (.kalt) unless only the recap holds the match (below).
      if (el.classList.contains('kalt')) { el.classList.remove('why'); if (hit) recap = el; continue; }
      const chip = el.closest('.chip');
      // A page or PR match shows only on its chip: a title sharing a word does not explain it.
      shown = shown || (hit && (!!chip || t > 4));
      if (chip && hit) { const strip = chip.parentElement; strip.scrollLeft = Math.max(0, chip.offsetLeft - strip.offsetLeft - 24); kfade(strip); }
    }
    // Matched in text the row does not show (what was said, a branch, a path): that piece is its
    // second line, marked the same way; nothing says why in words.
    if (shown || !words.length || t === null || t < 3 || t > 6) return;
    if (recap) { recap.classList.add('why'); return; }
    const typed = words.join(' ');
    // A PR's title, a page's path, what was said: the piece the match is in, the tier's first.
    const from = t === 3 ? ['pages', 'prs', 'said', 'text'] : t === 4 ? ['prs', 'pages', 'said', 'text'] : ['said', 'prs', 'pages', 'text'];
    let cut = null;
    for (const k of from) { cut = saidSnippet(r.dataset[k] || '', typed); if (cut) break; }
    if (!cut) return;
    if (!n) { n = document.createElement('span'); n.className = 'knote'; r.insertBefore(n, r.querySelector('.kopen')); }
    n.dataset.was = n.dataset.plain ?? n.textContent;
    n.classList.add('why');
    n.dataset.plain = cut.before + cut.hit + cut.after;
    kmarkText(n, words);
  }
  // The strip's fades say which side holds more.
  function kfade(strip) {
    strip.classList.toggle('fl', strip.scrollLeft > 2);
    strip.classList.toggle('fr', strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 2);
  }
  klist.addEventListener('scroll', (e) => { if (e.target.classList && e.target.classList.contains('ksub')) kfade(e.target); }, true);
  window.addEventListener('resize', () => { for (const strip of klist.querySelectorAll('.krow:not([hidden]) .ksub')) kfade(strip); });
  // One ☆ click, on a card or a ⌘K row: every ☆ for that session turns at once.
  function toggleFavorite(btn) {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    const words = on ? 'Remove from Favorites' : 'Add to Favorites';
    document.querySelectorAll('[data-fav="' + CSS.escape(btn.dataset.fav) + '"]').forEach((b) => { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '\u2605' : '\u2606'; b.title = words; b.setAttribute('aria-label', words); });
    vscode.postMessage({ type: 'favorite', sessionId: btn.dataset.fav, value: on });
  }
  function kexpand(row, open) {
    const box = row.querySelector('.kopen');
    const show = open === undefined ? box.hidden : open;
    for (const o of klist.querySelectorAll('.krow.open')) if (o !== row) { o.classList.remove('open'); o.querySelector('.kopen').hidden = true; }
    box.hidden = !show; row.classList.toggle('open', show);
    if (show) { const first = box.querySelector('.opt, [data-ask-input]'); if (first) first.focus(); row.scrollIntoView({ block: 'nearest' }); } else kq.focus();
  }
  function kanswer(box, payload, label) {
    const send = box.querySelector('.asend');
    send.hidden = false; send.textContent = 'Sending \u201c' + label + '\u201d\u2026';
    for (const b of box.querySelectorAll('.opt, [data-ask-input]')) b.disabled = true;
    vscode.postMessage(Object.assign({ type: 'answer', key: box.dataset.ask }, payload));
  }
  function kclose() { if (kscrim.hidden) return; kscrim.hidden = true; kql.hidden = true; vscode.postMessage({ type: 'paletteClosed' }); }
  function kpick(row) {
    if (!row) return;
    // An agent alive where nothing here can bring it forward opens in place: where it runs,
    // and its question to answer. Enter never resumes it (owner video, 2026-11-04 5:57 PM).
    if (row.dataset.reach === 'none' && row.querySelector('.kopen')) { kexpand(row); return; }
    opening(row);
    kclose();
    vscode.postMessage({ type: 'paletteGo', sessionId: row.dataset.session, host: row.dataset.host, here: row.dataset.here === '1' });
  }
  function kshow(html, waiting) {
    const was = kscrim.hidden;
    klist.dataset.waiting = waiting ? '1' : '';
    // A row opened in place keeps its node across a stream tick: what you type into its
    // answer box, and its Sending… or Sent, are never erased by a redraw.
    const open = was ? null : klist.querySelector('.krow.open');
    const typing = open && open.contains(document.activeElement) ? document.activeElement : null;
    klist.innerHTML = waiting ? '<div class="kempty kwait">Waiting for the session stream\u2026</div>' : html;
    if (open) { const fresh = klist.querySelector('.krow[data-session="' + CSS.escape(open.dataset.session) + '"]'); if (fresh) { fresh.replaceWith(open); if (typing) typing.focus(); } }
    observeThumbs(klist);
    // Reopened, ⌘K keeps what you last typed, selected, so it never vanishes and typing replaces it.
    if (was) { kscrim.hidden = false; kpicked = null; kother = false; }
    kfilter();
    if (was) { kq.focus(); kq.select(); }
    const sel = klist.querySelector('.krow[aria-selected="true"]');
    if (sel && was) sel.scrollIntoView({ block: 'nearest' });
  }
  window.addEventListener('message', (e) => { if (e.data && e.data.type === 'palette') kshow(e.data.html, e.data.waiting); });
  // ⌘K (Ctrl+K) inside the panel opens it here: the editor's own binding did not reach a
  // focused webview (it waited for a chord instead), so the page takes the key first.
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault(); e.stopPropagation();
      // Open already: ⌘K closes it, as Esc does.
      if (!kscrim.hidden) kclose(); else find();
    }
  }, true);
  // Focus left the panel. The host closes ⌘K when it went to a terminal or a tab in this
  // window, and leaves it open when the whole app lost focus (switching to another app).
  window.addEventListener('blur', () => { if (!kscrim.hidden) vscode.postMessage({ type: 'paletteBlur' }); });
  window.addEventListener('message', (e) => { if (e.data && e.data.type === 'paletteClose' && !document.hasFocus()) kclose(); });
  kq.addEventListener('input', () => { kpicked = null; kfilter(); klist.scrollTop = 0; });
  kq.addEventListener('keydown', (e) => {
    // ⌘/Ctrl keys go on to the webview host, which runs copy, paste and cut for the page.
    if (e.metaKey || e.ctrlKey) return;
    e.stopPropagation();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const rows = krows(); const i = rows.findIndex((r) => r.dataset.session === kpicked);
      const next = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
      if (next) { kpicked = next.dataset.session; kmark(); next.scrollIntoView({ block: 'nearest' }); }
    } else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); kpick(klist.querySelector('.krow[aria-selected="true"]')); }
    else if (e.key === 'Escape') { e.preventDefault(); const o = klist.querySelector('.krow.open'); if (o) kexpand(o, false); else kclose(); }
  });
  // In a row opened in place: Esc closes it, Enter in the reply box sends what was typed.
  klist.addEventListener('keydown', (e) => {
    const row = e.target.closest && e.target.closest('.krow.open');
    if (!row) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); kexpand(row, false); return; }
    const input = e.target.closest('[data-ask-input]');
    if (input && e.key === 'Enter' && input.value.trim()) { e.preventDefault(); kanswer(input.closest('.kask'), { text: input.value.trim() }, input.value.trim()); }
  });
  // A thumbnail opens a quick look; space or esc (or a click) closes it.
  // A draft being changed keeps its words through a redraw, and its focus.
  document.addEventListener('input', (e) => {
    const ta = e.target && e.target.closest && e.target.closest('.lm-row .dr textarea');
    if (ta) { lmTyping.set(ta.closest('.lm-row').dataset.ask, ta.value); syncLeadMove(); }
    const box = e.target && e.target.closest && e.target.closest('.lm-row [data-lm-reply]');
    if (box) lmReply.set(box.closest('.lm-row').dataset.ask, box.value);
  });
  document.addEventListener('focusin', (e) => {
    const ta = e.target && e.target.closest && e.target.closest('.lm-row .dr textarea');
    lmFocus = ta ? ta.closest('.lm-row').dataset.ask : null;
  });
  document.addEventListener('keydown', (e) => {
    if (!kql.hidden && (e.key === 'Escape' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); kql.hidden = true; kq.focus(); }
  }, true);
  kql.addEventListener('click', () => { kql.hidden = true; kq.focus(); });
  kscrim.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target === kscrim) { kclose(); return; }
    const row = e.target.closest('.krow');
    const star = e.target.closest('.kstar[data-fav]');
    if (star) { e.preventDefault(); toggleFavorite(star); return; }
    const opt = e.target.closest('.kask .opt');
    if (opt) { e.preventDefault(); kanswer(opt.closest('.kask'), opt.dataset.choice ? { choice: opt.dataset.choice } : { text: opt.dataset.askText }, opt.dataset.label); return; }
    if (e.target.closest('.kopen')) return;
    const ql = e.target.closest('[data-ql]');
    if (ql) { e.preventDefault(); kql.querySelector('img').src = ql.dataset.ql; kql.querySelector('figcaption').textContent = ql.dataset.name + ' \u00b7 attached by you \u00b7 space or esc closes'; kql.hidden = false; return; }
    const url = e.target.closest('[data-url]');
    if (url) { e.preventDefault(); opening(url); kclose(); vscode.postMessage({ type: 'open', url: url.dataset.url, external: e.metaKey || e.ctrlKey || e.altKey, sessionId: linkSession(url) }); return; }
    const art = e.target.closest('[data-artifact]');
    if (art && row) { e.preventDefault(); opening(art); kclose(); vscode.postMessage({ type: 'artifact', sessionId: row.dataset.session, host: row.dataset.host, path: art.dataset.artifact }); return; }
    if (row) kpick(row);
  });
  vscode.postMessage({ type: 'ready' });
</script>
</body>
</html>`;
}
