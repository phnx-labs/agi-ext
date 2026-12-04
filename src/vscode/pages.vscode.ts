// Home's Pages: the built-in browser's open tabs, your pinned pages and its history.
// A click opens the page in VSCodium's own browser, in the same tab or a new one.
import * as path from 'path';
import * as vscode from 'vscode';
import {
  browserOpenArgs, findIconHref, normalizePageUrl, PAGES_CLICK_DEFAULT, parseBrowserHistory, pinPage, readPins,
  setPinIcon, unpinPage, type OpenPage, type PagePin, type PagesClick, type RecentPage,
} from '../core/pages';
import { getSettings } from './agentSettings.vscode';

const PINS_KEY = 'pages.pins';
const ICON_MAX_BYTES = 256 * 1024;
const HISTORY_FRESH_MS = 60_000;

/**
 * The built-in browser's history lives in VSCodium's own storage, beside this extension's
 * global storage folder. Read-only, with the runtime's own SQLite; nothing else reads it.
 */
export function readBrowserHistory(globalStorage: Pick<vscode.Uri, 'fsPath'>, remoteName?: string): { recent: RecentPage[]; reason?: string } {
  // A remote window's extension host runs where the code is; the browser's history stays on this machine.
  if (remoteName) return { recent: [], reason: `Recent shows the built-in browser's history in a local window; this window runs on ${remoteName}.` };
  let sqlite: { DatabaseSync: new (file: string, o: { readOnly: boolean }) => { prepare(sql: string): { get(key: string): { value?: string } | undefined }; close(): void } };
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    sqlite = require('node:sqlite');
  } catch {
    return { recent: [], reason: "Recent needs an editor whose runtime has SQLite (VSCodium or VS Code 1.117 and later)." };
  }
  try {
    const conn = new sqlite.DatabaseSync(path.join(path.dirname(globalStorage.fsPath), 'state.vscdb'), { readOnly: true });
    try {
      const read = (key: string) => conn.prepare('SELECT value FROM ItemTable WHERE key = ?').get(key)?.value ?? null;
      return { recent: parseBrowserHistory(read('browser.history.entries.global'), read('browser.history.favicons.global')) };
    } finally {
      conn.close();
    }
  } catch (err) {
    return { recent: [], reason: `The built-in browser's history could not be read (${(err as Error).message}).` };
  }
}

/**
 * A GET whose headers and body both arrive within `ms` and whose body stays under `maxBytes`;
 * null otherwise. Redirects are followed one hop at a time, and a hop `allow` refuses ends it.
 */
async function fetchCapped(url: string, ms: number, maxBytes: number, allow: (url: string) => boolean): Promise<{ res: Response; url: string; body: Buffer } | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    let at = url;
    for (let hop = 0; hop <= 5; hop++) {
      if (!/^https?:/i.test(at) || !allow(at)) return null;
      const res = await fetch(at, { signal: ctl.signal, redirect: 'manual' });
      const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (next) { at = new URL(next, at).toString(); continue; }
      if (Number(res.headers.get('content-length') ?? 0) > maxBytes || !res.body) return null;
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
        size += chunk.length;
        if (size > maxBytes) { ctl.abort(); return null; }
        chunks.push(chunk);
      }
      return { res, url: at, body: Buffer.concat(chunks) };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Loopback, link-local and private addresses: an icon fetched from a public page never goes there. */
function isPrivateHost(url: string): boolean {
  try {
    const h = new URL(url).hostname.replace(/^\[|\]$/g, '').toLowerCase();
    return h === 'localhost' || h.endsWith('.localhost') || h === '::1' || /^fe80:|^f[cd]/.test(h)
      || /^(127|10|0)\./.test(h) || /^169\.254\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
  } catch {
    return true;
  }
}

async function iconAt(url: string, allow: (url: string) => boolean): Promise<string | undefined> {
  const got = await fetchCapped(url, 5000, ICON_MAX_BYTES, allow);
  if (!got) return undefined;
  const type = (got.res.headers.get('content-type') ?? '').split(';')[0].trim();
  return got.res.ok && type.startsWith('image/') && got.body.length ? `data:${type};base64,${got.body.toString('base64')}` : undefined;
}

/** The icon the page declares, then the site's /favicon.ico; undefined draws a letter. */
export async function resolvePageIcon(pageUrl: string): Promise<string | undefined> {
  if (!/^https?:/i.test(pageUrl)) return undefined;
  // A page you pinned on your own machine may use its own; a public page's icon may not point inward.
  const allowed = (href: string) => isPrivateHost(pageUrl) || !isPrivateHost(href);
  const tries: string[] = [];
  const page = await fetchCapped(pageUrl, 5000, 512 * 1024, allowed);
  if (page?.res.ok) {
    const declared = findIconHref(page.body.toString('utf8'), page.url);
    if (declared && allowed(declared)) tries.push(declared);
  }
  const fallback = findIconHref('', pageUrl);
  if (fallback && !tries.includes(fallback)) tries.push(fallback);
  for (const href of tries) {
    const icon = await iconAt(href, allowed);
    if (icon) return icon;
  }
  return undefined;
}

/** The built-in browser's open tabs, for Home's rail: web and file pages, each
 *  icon only when the webview can load it. Null while the editor does not let the extension
 *  list them (the `browser` API proposal; Agents: Let Agents Use the Built-in Browser). */
export function openBrowserPages(webview: Pick<vscode.Webview, 'asWebviewUri'>): OpenPage[] | null {
  let tabs: readonly vscode.BrowserTab[] | undefined;
  try {
    tabs = vscode.window.browserTabs;
  } catch {
    return null;
  }
  if (!Array.isArray(tabs)) return null;
  const src = (icon: vscode.BrowserTab['icon']): string | undefined => {
    if (!icon || typeof icon !== 'object' || !('scheme' in icon)) return undefined;
    if (icon.scheme === 'data') return icon.toString();
    return icon.scheme === 'file' ? webview.asWebviewUri(icon).toString() : undefined;
  };
  return tabs.filter((t) => /^(https?|file):/i.test(t.url)).map((t) => {
    const icon = src(t.icon);
    return { url: t.url, title: t.title, ...(icon ? { icon } : {}) };
  });
}

/** Fires when a browser tab opens, closes, or changes its page, title or icon; nothing where the tabs cannot be listed. */
export function onOpenBrowserPagesChange(listener: () => void): vscode.Disposable {
  const subs: vscode.Disposable[] = [];
  try {
    subs.push(vscode.window.onDidOpenBrowserTab(listener), vscode.window.onDidCloseBrowserTab(listener), vscode.window.onDidChangeBrowserTabState(listener));
  } catch {
    // The editor does not let the extension list its browser tabs.
  }
  return { dispose: () => { for (const d of subs) d.dispose(); } };
}

/** Brings forward the open browser tab showing `url`; only a page the browser lists as open. */
export async function frontOpenPage(url: string): Promise<void> {
  let open = false;
  try {
    open = vscode.window.browserTabs.some((t) => t.url === url);
  } catch {
    return;
  }
  if (open) await vscode.commands.executeCommand('workbench.action.browser.open', browserOpenArgs(url, false, url));
}

/** Home's pinned and recent pages: pins in `globalState`, the browser's history read at most once
 *  a minute, and every page opened through `workbench.action.browser.open`. */
export class HomePages {
  /** The URL Home last opened; "same tab" navigates the browser tab still showing it. */
  private lastUrl: string | null = null;
  private history: { recent: RecentPage[]; reason?: string; at: number } = { recent: [], at: 0 };

  constructor(private readonly context: vscode.ExtensionContext, private readonly changed: () => void) {}

  pins(): PagePin[] {
    return readPins(this.context.globalState.get(PINS_KEY));
  }

  recent(): RecentPage[] {
    if (Date.now() - this.history.at >= HISTORY_FRESH_MS) this.history = { ...readBrowserHistory(this.context.globalStorageUri, vscode.env.remoteName), at: Date.now() };
    return this.history.recent;
  }

  /** Why Recent is empty, from the last read. */
  recentNote(): string | undefined {
    return this.history.reason;
  }

  /** Settings > A page opens in decides the tab; ⌘- or Ctrl-click does the other. */
  async open(url: string, other: boolean): Promise<void> {
    const page = normalizePageUrl(url);
    if (!page) return;
    const click: PagesClick = getSettings(this.context).pages?.click ?? PAGES_CLICK_DEFAULT;
    await vscode.commands.executeCommand('workbench.action.browser.open', browserOpenArgs(page, (click === 'new') !== other, this.lastUrl));
    this.lastUrl = page;
  }

  /** Pins a page with the icon the history had; without one, the page's own icon is fetched once. */
  async pin(url: string, title: string): Promise<void> {
    const page = normalizePageUrl(url);
    if (!page) return;
    const icon = this.history.recent.find((r) => r.url === url)?.icon;
    await this.context.globalState.update(PINS_KEY, pinPage(this.pins(), { url: page, title, icon }));
    this.changed();
    if (icon) return;
    const fetched = await resolvePageIcon(page);
    if (!fetched) return;
    await this.context.globalState.update(PINS_KEY, setPinIcon(this.pins(), page, fetched));
    this.changed();
  }

  async unpin(url: string): Promise<void> {
    await this.context.globalState.update(PINS_KEY, unpinPage(this.pins(), url));
    this.changed();
  }
}
