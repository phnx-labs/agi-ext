// Pages' host side against real things: VSCodium's own storage as a real SQLite file, and
// favicons from a real local HTTP server.
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { frontOpenPage, onOpenBrowserPagesChange, openBrowserPages, readBrowserHistory, resolvePageIcon } = await import('./pages.vscode');
const vscode = (await import('vscode')) as unknown as { window: Record<string, unknown>; commands: { executeCommand: (...a: unknown[]) => Promise<unknown> } };
const { Database } = await import('bun:sqlite');
// The editor's runtime reads with node:sqlite; an older bun has none and gets the reason instead.
const hasNodeSqlite = await import('node:sqlite').then(() => true, () => false);

const fixture = (name: string) => readFileSync(join(__dirname, '..', 'core', 'testdata', 'pages', name), 'utf8');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

describe("the built-in browser's history", () => {
  const dir = mkdtempSync(join(tmpdir(), 'pages-history-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  test('is read from state.vscdb beside the extension folder, or says the runtime has no SQLite', () => {
    const db = new Database(join(dir, 'state.vscdb'));
    db.exec('CREATE TABLE ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB)');
    const put = db.prepare('INSERT INTO ItemTable (key, value) VALUES (?, ?)');
    put.run('browser.history.entries.global', fixture('history-entries.json'));
    put.run('browser.history.favicons.global', fixture('history-favicons.json'));
    db.close();
    mkdirSync(join(dir, 'swarmify.swarm-ext'));
    const { recent, reason } = readBrowserHistory({ fsPath: join(dir, 'swarmify.swarm-ext') });
    if (!hasNodeSqlite) {
      expect(recent).toEqual([]);
      expect(reason).toContain('Recent needs an editor whose runtime has SQLite');
      return;
    }
    expect(reason).toBeUndefined();
    expect(recent.map((r) => r.url)).toEqual(['https://github.com/acme/app/pulls', 'https://console.example.com/', 'file:///Users/me/plan.html']);
  });
  test('says why when the storage is not there, and lists nothing', () => {
    const { recent, reason } = readBrowserHistory({ fsPath: join(dir, 'nowhere', 'ext') });
    expect(recent).toEqual([]);
    expect(reason).toContain(hasNodeSqlite ? "The built-in browser's history could not be read" : 'Recent needs an editor whose runtime has SQLite');
  });
  test('a remote window says where it runs instead of reading the remote machine', () => {
    const { recent, reason } = readBrowserHistory({ fsPath: join(dir, 'swarmify.swarm-ext') }, 'ssh-remote');
    expect(recent).toEqual([]);
    expect(reason).toBe("Recent shows the built-in browser's history in a local window; this window runs on ssh-remote.");
  });
});

describe('a pinned page gets its icon', () => {
  let server: ReturnType<typeof Bun.serve>;
  let base = '';
  beforeAll(() => {
    server = Bun.serve({
      port: 0,
      fetch(req) {
        const { pathname } = new URL(req.url);
        if (pathname === '/declares') return new Response('<html><head><link rel="icon" href="/assets/mark.png"></head></html>', { headers: { 'content-type': 'text/html' } });
        if (pathname === '/assets/mark.png' || pathname === '/favicon.ico') return new Response(PNG, { headers: { 'content-type': 'image/png' } });
        if (pathname === '/moved') return new Response(null, { status: 302, headers: { location: '/declares' } });
        if (pathname === '/huge') {
          // Headers at once, then far more body than a page may take: never buffered whole.
          const chunk = new TextEncoder().encode('x'.repeat(64 * 1024));
          let sent = 0;
          return new Response(new ReadableStream({ pull(c) { if (sent++ < 64) c.enqueue(chunk); else c.close(); } }), { headers: { 'content-type': 'text/html' } });
        }
        if (pathname === '/plain') return new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
        return new Response('nope', { status: 404, headers: { 'content-type': 'text/plain' } });
      },
    });
    base = `http://localhost:${server.port}`;
  });
  afterAll(() => server.stop(true));
  test('from the icon the page declares', async () => {
    expect(await resolvePageIcon(`${base}/declares`)).toBe(`data:image/png;base64,${PNG.toString('base64')}`);
  });
  test("from the site's /favicon.ico when the page declares none", async () => {
    expect(await resolvePageIcon(`${base}/plain`)).toBe(`data:image/png;base64,${PNG.toString('base64')}`);
  });
  test('a redirect is followed hop by hop to the page and its declared icon', async () => {
    expect(await resolvePageIcon(`${base}/moved`)).toBe(`data:image/png;base64,${PNG.toString('base64')}`);
  });
  test('a page whose body runs past the cap falls back to /favicon.ico', async () => {
    expect(await resolvePageIcon(`${base}/huge`)).toBe(`data:image/png;base64,${PNG.toString('base64')}`);
  });
  test('none for a local file, which the view draws as a letter', async () => {
    expect(await resolvePageIcon('file:///Users/me/plan.html')).toBeUndefined();
  });
});

describe("the built-in browser's open tabs (Home's rail)", () => {
  const webview = { asWebviewUri: (u: { path: string }) => ({ toString: () => `vscode-webview://res${u.path}` }) } as never;
  const uri = (scheme: string, text: string, path = '') => ({ scheme, path, toString: () => text });
  afterAll(() => { for (const k of ['browserTabs', 'onDidOpenBrowserTab', 'onDidCloseBrowserTab', 'onDidChangeBrowserTabState']) delete vscode.window[k]; });

  test('is null where the editor does not let the extension list them, and nothing subscribes', () => {
    expect(openBrowserPages(webview)).toBeNull();
    Object.defineProperty(vscode.window, 'browserTabs', { configurable: true, get: () => { throw new Error('proposal browser not enabled'); } });
    expect(openBrowserPages(webview)).toBeNull();
    expect(() => onOpenBrowserPagesChange(() => undefined).dispose()).not.toThrow();
    delete vscode.window.browserTabs;
  });

  test('lists web and file pages, with an icon only the webview may load', () => {
    vscode.window.browserTabs = [
      { url: 'about:blank', title: '', icon: undefined },
      { url: 'https://github.com/me/x/pull/7', title: 'PR', icon: uri('data', "data:image/svg+xml,%3Csvg fill='%23fff'/%3E") },
      { url: 'http://localhost:5173/', title: 'Dev', icon: uri('https', 'https://localhost:5173/favicon.ico') },
      { url: 'file:///home/me/a.html', title: 'A', icon: uri('file', 'file:///home/me/a.png', '/home/me/a.png') },
    ];
    expect(openBrowserPages(webview)).toEqual([
      { url: 'https://github.com/me/x/pull/7', title: 'PR', icon: "data:image/svg+xml,%3Csvg fill='%23fff'/%3E" },
      { url: 'http://localhost:5173/', title: 'Dev' },
      { url: 'file:///home/me/a.html', title: 'A', icon: 'vscode-webview://res/home/me/a.png' },
    ]);
  });

  test('a click brings forward only a page the browser lists as open', async () => {
    const calls: unknown[][] = [];
    const before = vscode.commands.executeCommand;
    vscode.commands.executeCommand = async (...a: unknown[]) => { calls.push(a); };
    try {
      await frontOpenPage('http://localhost:5173/');
      await frontOpenPage('https://elsewhere.dev/');
    } finally {
      vscode.commands.executeCommand = before;
    }
    expect(calls).toEqual([['workbench.action.browser.open', { url: 'http://localhost:5173/', reuseUrlFilter: 'http://localhost:5173/' }]]);
  });

  test('every open, close and change redraws, and disposing stops it', () => {
    const fired: string[] = [];
    const subs: (() => void)[] = [];
    for (const k of ['onDidOpenBrowserTab', 'onDidCloseBrowserTab', 'onDidChangeBrowserTabState']) {
      vscode.window[k] = (l: () => void) => { subs.push(l); return { dispose: () => subs.splice(subs.indexOf(l), 1) }; };
    }
    const d = onOpenBrowserPagesChange(() => fired.push('redraw'));
    for (const l of [...subs]) l();
    expect(fired).toHaveLength(3);
    d.dispose();
    expect(subs).toHaveLength(0);
  });
});
