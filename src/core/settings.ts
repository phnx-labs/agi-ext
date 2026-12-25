// Settings types and pure functions (no VS Code dependencies - testable)

import type { PagesClick } from './pages';

// Per-agent configuration for built-in agents
interface BuiltInAgentConfig {
  login: boolean;
  instances: number;
  defaultModel?: string;
}

// Custom agent configuration
interface CustomAgentConfig {
  name: string;
  command: string;
  login: boolean;
  instances: number;
}

// Command alias for built-in agents with custom flags
// e.g., "Fast" alias for Claude with "--model claude-haiku-4-5-20251001"
interface CommandAlias {
  name: string;           // Display name (e.g., "Fast", "Max Context")
  agent: string;          // Built-in agent key: "claude" | "codex" | etc.
  flags: string;          // Additional CLI flags (e.g., "--model claude-haiku-4-5-20251001")
}

// Quick launch slot for keyboard shortcuts (Cmd+Shift+0..9). A slot is an agent and
// where it runs; the agent picks its own model (owner, 2026-12-14).
export interface QuickLaunchSlot {
  agent: string;          // Built-in agent key: "claude" | "codex" | etc.
  // Where ⌘⇧<n> spawns this agent. Omitted or 'local' = this machine (today's
  // behavior). A registered device name = offload onto that host over SSH via
  // `agents run --device`. 'balanced' = pick the least-busy online device at
  // launch time (see balancePool).
  runOn?: string;
  // When runOn === 'balanced', restrict the candidate pool to these device
  // names. Empty/undefined = all online devices (minus the local machine).
  balancePool?: string[];
}

// Quick launch slots configuration. New shape uses `slots` keyed by digit "0".."9".
// `slot1/slot2/slot3` are legacy fields kept for backwards compat with persisted state.
export interface QuickLaunchConfig {
  slots?: Record<string, QuickLaunchSlot>;
  slot1?: QuickLaunchSlot;
  slot2?: QuickLaunchSlot;
  slot3?: QuickLaunchSlot;
}

export const QUICK_LAUNCH_SLOT_KEYS = ['0','1','2','3','4','5','6','7','8','9'] as const;
export type QuickLaunchSlotKey = typeof QUICK_LAUNCH_SLOT_KEYS[number];

export function getQuickLaunchSlot(config: QuickLaunchConfig | undefined, key: QuickLaunchSlotKey): QuickLaunchSlot | undefined {
  if (!config) return undefined;
  const direct = config.slots?.[key];
  if (direct) return direct;
  // Legacy fallback for slot1/slot2/slot3 only.
  if (key === '1') return config.slot1;
  if (key === '2') return config.slot2;
  if (key === '3') return config.slot3;
  return undefined;
}

// One-shot migration: fold legacy slot1/slot2/slot3 into the `slots` map.
export function migrateLegacyQuickLaunchSlots(config: QuickLaunchConfig): boolean {
  let changed = false;
  if (!config.slots) {
    config.slots = {};
  }
  if (config.slot1 && !config.slots['1']) { config.slots['1'] = config.slot1; changed = true; }
  if (config.slot2 && !config.slots['2']) { config.slots['2'] = config.slot2; changed = true; }
  if (config.slot3 && !config.slots['3']) { config.slots['3'] = config.slot3; changed = true; }
  if (config.slot1 || config.slot2 || config.slot3) {
    delete config.slot1;
    delete config.slot2;
    delete config.slot3;
    changed = true;
  }
  return changed;
}

// Prompt entry for saving reusable prompts
export interface PromptEntry {
  id: string;
  title: string;
  content: string;
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
  accessedAt: number;  // Last time prompt was used (for sorting by recency)
}

// Full agent settings structure
export interface AgentSettings {
  builtIn: {
    claude: BuiltInAgentConfig;
    codex: BuiltInAgentConfig;
    opencode: BuiltInAgentConfig;
    cursor: BuiltInAgentConfig;
    shell: BuiltInAgentConfig;
    antigravity: BuiltInAgentConfig;
    grok: BuiltInAgentConfig;
    kimi: BuiltInAgentConfig;
    droid: BuiltInAgentConfig;
  };
  custom: CustomAgentConfig[];
  aliases: CommandAlias[];
  quickLaunch?: QuickLaunchConfig;  // Quick launch slots for Cmd+Shift+0..9
  prompts: PromptEntry[];
  editor: EditorPreferences;
  display: DisplayPreferences;
  /** How Sessions cards show an open ask; the defaults when unset. */
  cards?: CardSettings;
  /** How every Merge button merges (Review rows, the session sidebar); squash when unset. */
  mergeMethod?: MergeMethod;
  /** Which icons VS Code's row above the Project panel shows (`panelHeader`). */
  header?: Partial<PanelHeader>;
  /** Home's pinned and recent pages: what a plain click does; the same browser tab when unset. */
  pages?: { click: PagesClick };
  /** Which boxes Home's right column shows (`homePanels`); every one when unset. */
  home?: Partial<HomePanels>;
}

/** The boxes in Home's right column. One hidden from its header comes back from Settings >
 *  Pull requests, pages and more (owner, 2026-12-04: "an icon to hide them ... you have to go to
 *  settings ... to enable them"). */
export interface HomePanels {
  pages: boolean;
  arts: boolean;
  review: boolean;
  issues: boolean;
}

export const HOME_PANELS = ['pages', 'arts', 'review', 'issues'] as const;

export function homePanels(v: Partial<HomePanels> | undefined): HomePanels {
  return { pages: v?.pages !== false, arts: v?.arts !== false, review: v?.review !== false, issues: v?.issues !== false };
}

/** What VS Code's row above the Project panel shows besides Sessions, ⚙ and ⋯ (owner, 2026-11-05
 *  2:21 AM: "like the macOS menu bar … turn on or off these icons"). Off by default except
 *  Review: search is ⌘K, and sort and Switch Project are in ⋯. A tab turned off is gone. */
export interface PanelHeader {
  lead: boolean;
  prs: boolean;
  tickets: boolean;
  search: boolean;
  sort: boolean;
  pick: boolean;
}

export const PANEL_HEADER = ['lead', 'prs', 'tickets', 'search', 'sort', 'pick'] as const;

export function panelHeader(v: Partial<PanelHeader> | undefined): PanelHeader {
  return { lead: v?.lead !== false, prs: v?.prs === true, tickets: v?.tickets === true, search: v?.search === true, sort: v?.sort === true, pick: v?.pick === true };
}

export type MergeMethod = 'squash' | 'rebase' | 'merge';
export const MERGE_METHODS: readonly MergeMethod[] = ['squash', 'rebase', 'merge'];

/** The stored method when it is one of the three; a hand-edited value reads as unset. */
export function validMergeMethod(v: unknown): MergeMethod | undefined {
  return (MERGE_METHODS as readonly unknown[]).includes(v) ? (v as MergeMethod) : undefined;
}

interface EditorPreferences {
  markdownViewerEnabled: boolean;
}

// Display preferences for terminal titles. A tab is named by its session alone; the
// logo says which harness (owner, 2026-10-19).
export interface DisplayPreferences {
  autoLabelInTabTitles: boolean;  // true = the tab takes the CLI's title once the stream has one
  showSessionIdInTitles: boolean;
}

/** Session cards in the Project panel: whether an ask shows its answers, how much
 *  of each option and of the question, what a click does, whether an answer waits
 *  for an Undo, and which parts each card shows (all of them down to logo and title). */
export interface CardSettings {
  asks: 'answers' | 'question' | 'off';
  options: 'titles' | 'details';
  question: 'two' | 'full';
  click: 'front' | 'show';
  answerUndo: 'off' | 'five';
  /** What the pinned card's Made row draws: one row of chips, or preview tiles. */
  made: 'chips' | 'previews';
  /** What the overview's history lists: the agent's posts for you (every step when it has none), or every step. */
  history: 'posts' | 'all';
  /** Where the overview draws: its own view in the right sidebar, or on top of the session list. */
  overview: 'right' | 'top';
  /** What resting the pointer on a listed card does: preview it in the Overview, grow the card in place,
   *  nothing, or auto (the Overview when it can be seen, else the card grows). A grown card follows History. */
  hover: 'auto' | 'overview' | 'grow' | 'off';
  /** Hover responds at once; slower waits 0.3 s so passing the pointer over the list changes nothing. */
  hoverSpeed: 'instant' | 'slower';
  description: boolean;
  chips: boolean;
  /** Images you attached and images the agent made, three at most. */
  previews: boolean;
  /** Pointing at a small picture floats a larger copy; off by default (owner, 2026-12-12 1:58 AM). */
  hoverPreview: boolean;
  machine: boolean;
  age: boolean;
  /** ⌘K's state pill on the title row: Asks and Blocked ring, Running breathes (owner, 2026-10-22 12:30 PM). */
  state: boolean;
  verdict: boolean;
  /** The agent's newest update for you (`agents feed post`), one line above its latest words. */
  update: boolean;
  /** What the session was started with, under the title; off by default (owner video, 2026-10-19 1:32 AM). */
  firstMessage: boolean;
  /** The shell command a working agent runs, under its words; off by default (owner video, 2026-10-22 6:42 AM). */
  command: boolean;
  /** The overview's Activity box. */
  activity: boolean;
  /** The overview's activity bar: tool calls over time, your messages numbered under it; off by default (owner, 2026-12-11 4:30 AM). */
  activityBar: boolean;
  /** Starred sessions repeated in a Favorites group on top of the list (owner video, 2026-10-19 1:42 AM). */
  favorites: boolean;
  /** Sessions you sent to the background repeated in a Background group under Favorites; off by
   *  default, their cards stay in place marked ☁ (owner, 2026-12-14). */
  background: boolean;
  /** Ready for review and Idle sessions with no tab here in groups of their own; off lists
   *  them in their place, after what asks and before what works (owner video, 2026-10-22 6:42 AM). */
  finishedGroups: boolean;
}

/** The parts a card can leave out, as Settings lists them. */
export const CARD_PARTS = ['update', 'description', 'command', 'chips', 'previews', 'hoverPreview', 'machine', 'age', 'state', 'verdict', 'firstMessage', 'activity', 'activityBar'] as const;

/** What Sessions lists, as Settings > Session list toggles it. */
export const LIST_PARTS = ['favorites', 'background', 'finishedGroups'] as const;

export const DEFAULT_CARD_SETTINGS: CardSettings = {
  asks: 'question', options: 'titles', question: 'two', click: 'front', answerUndo: 'off', made: 'chips', history: 'posts', overview: 'right', hover: 'auto', hoverSpeed: 'instant',
  description: true, chips: true, previews: true, hoverPreview: false, machine: true, age: true, state: true, verdict: true, update: true, firstMessage: false,
  command: false, activity: true, activityBar: false, favorites: true, background: false, finishedGroups: false,
};

/** The stored card settings with any value this version does not know read as its default. */
export function cardSettings(v: Partial<CardSettings> | undefined): CardSettings {
  const d = DEFAULT_CARD_SETTINGS;
  const part = (k: (typeof CARD_PARTS)[number] | (typeof LIST_PARTS)[number]) => (typeof v?.[k] === 'boolean' ? v[k] as boolean : d[k]);
  return {
    asks: v?.asks === 'answers' || v?.asks === 'question' || v?.asks === 'off' ? v.asks : d.asks,
    options: v?.options === 'details' ? 'details' : d.options,
    question: v?.question === 'full' ? 'full' : d.question,
    click: v?.click === 'show' ? 'show' : d.click,
    answerUndo: v?.answerUndo === 'five' ? 'five' : d.answerUndo,
    made: v?.made === 'previews' ? 'previews' : d.made,
    history: v?.history === 'all' ? 'all' : d.history,
    overview: v?.overview === 'top' ? 'top' : d.overview,
    hover: v?.hover === 'overview' || v?.hover === 'grow' || v?.hover === 'off' ? v.hover : d.hover,
    hoverSpeed: v?.hoverSpeed === 'slower' ? 'slower' : d.hoverSpeed,
    description: part('description'), chips: part('chips'), previews: part('previews'), hoverPreview: part('hoverPreview'), machine: part('machine'), age: part('age'), state: part('state'), verdict: part('verdict'), update: part('update'), firstMessage: part('firstMessage'),
    command: part('command'), activity: part('activity'), activityBar: part('activityBar'),
    favorites: part('favorites'), background: part('background'), finishedGroups: part('finishedGroups'),
  };
}

export const DEFAULT_DISPLAY_PREFERENCES: DisplayPreferences = {
  autoLabelInTabTitles: true,
  showSessionIdInTitles: false,
};

// ⌘⇧1..8 open each agent in the order the pickers list them, with its own default model.
export const DEFAULT_QUICK_LAUNCH_AGENTS = ['claude', 'codex', 'opencode', 'cursor', 'antigravity', 'grok', 'kimi', 'droid'] as const;

export function defaultQuickLaunch(): QuickLaunchConfig {
  return { slots: Object.fromEntries(DEFAULT_QUICK_LAUNCH_AGENTS.map((agent, i) => [String(i + 1), { agent }])) };
}

// Slots saved before 0.9.518 carried a model, mode, label or flags. Each slot drops them once and
// keeps its agent and machine; a slot that was a shipped default (⌘⇧1 Claude Opus, ⌘⇧2 Claude
// Haiku) or names an agent AGI cannot launch takes its digit's new default.
const LEGACY_SLOT_FIELDS = ['model', 'modelAlias', 'mode', 'version', 'extraFlags', 'label'];
const OLD_DEFAULT_ALIAS: Record<string, string> = { '1': 'opus', '2': 'haiku' };

export function migrateModelQuickLaunch(config: QuickLaunchConfig): boolean {
  const slots = config.slots ?? {};
  const defaults = defaultQuickLaunch().slots ?? {};
  let changed = false;
  for (const [digit, raw] of Object.entries(slots)) {
    const s = raw as unknown as Record<string, unknown> | null;
    if (!s || typeof s !== 'object') { delete slots[digit]; changed = true; continue; }
    if (!LEGACY_SLOT_FIELDS.some((f) => f in s)) continue;
    changed = true;
    const wasDefault = s.agent === 'claude' && s.modelAlias === OLD_DEFAULT_ALIAS[digit] && !s.runOn;
    const known = (DEFAULT_QUICK_LAUNCH_AGENTS as readonly unknown[]).includes(s.agent);
    if ((wasDefault || !known) && defaults[digit]) { slots[digit] = { ...defaults[digit]! }; continue; }
    if (!known) { delete slots[digit]; continue; }
    const kept: QuickLaunchSlot = { agent: s.agent as string };
    if (typeof s.runOn === 'string') kept.runOn = s.runOn;
    if (Array.isArray(s.balancePool)) kept.balancePool = s.balancePool as string[];
    slots[digit] = kept;
  }
  return changed;
}

// Default settings (pure function)
export function getDefaultSettings(): AgentSettings {
  return {
    builtIn: {
      claude: { login: false, instances: 2 },
      codex: { login: false, instances: 2 },
      opencode: { login: false, instances: 2 },
      cursor: { login: false, instances: 2 },
      shell: { login: false, instances: 1 },
      antigravity: { login: false, instances: 2 },
      grok: { login: false, instances: 2 },
      kimi: { login: false, instances: 2 },
      droid: { login: false, instances: 2 }
    },
    custom: [],
    aliases: [],
    quickLaunch: defaultQuickLaunch(),
    prompts: [],
    editor: { markdownViewerEnabled: true },
    display: { ...DEFAULT_DISPLAY_PREFERENCES }
  };
}

// Check if any agents have login enabled (pure function)
export function hasLoginEnabled(settings: AgentSettings): boolean {
  return (
    Object.values(settings.builtIn).some(a => a.login) ||
    settings.custom.some(a => a.login)
  );
}
