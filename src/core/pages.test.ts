import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import { browserOpenArgs, findIconHref, movePin, normalizePageUrl, parseBrowserFavorites, parseBrowserHistory, pinPage, readPins, renamePin, pinStarred, shareIcons, stackPins, unpinPage, withBrowserFavorites } from './pages';

const fixture = (name: string) => readFileSync(join(__dirname, 'testdata', 'pages', name), 'utf8');

describe('normalizePageUrl', () => {
  test('a bare host becomes https; web and file URLs pass; anything else is not a page', () => {
    expect(normalizePageUrl('github.com/acme')).toBe('https://github.com/acme');
    expect(normalizePageUrl('  localhost:3000/x ')).toBe('https://localhost:3000/x');
    expect(normalizePageUrl('http://example.com')).toBe('http://example.com/');
    expect(normalizePageUrl('file:///Users/me/plan.html')).toBe('file:///Users/me/plan.html');
    expect(normalizePageUrl('vscode://settings')).toBeNull();
    expect(normalizePageUrl('pull requests')).toBeNull();
    expect(normalizePageUrl('')).toBeNull();
  });
});

describe('pins', () => {
  const pins = pinPage([], { url: 'https://github.com/acme/app', title: 'acme/app', icon: 'data:image/png;base64,AA' });
  test('a pin starts named by the page title, and pinning twice keeps one', () => {
    expect(pins).toEqual([{ url: 'https://github.com/acme/app', name: 'acme/app', title: 'acme/app', icon: 'data:image/png;base64,AA' }]);
    expect(pinPage(pins, { url: 'https://github.com/acme/app', title: 'again' })).toBe(pins);
  });
  test('unpin removes only that page', () => {
    const two = pinPage(pins, { url: 'https://x.com/', title: '' });
    expect(two[1].name).toBe('x.com');
    expect(unpinPage(two, 'https://github.com/acme/app').map((p) => p.url)).toEqual(['https://x.com/']);
  });
  test("the owner's name replaces the title; an empty name brings the title back", () => {
    const renamed = renamePin(pins, 'https://github.com/acme/app', ' RUSH ');
    expect(renamed[0].name).toBe('RUSH');
    expect(renamePin(renamed, 'https://github.com/acme/app', '   ')[0].name).toBe('acme/app');
  });
  test('a pin moves before another, or to the end; an unknown pin or a move onto itself changes nothing', () => {
    const three = ['https://a.com/', 'https://b.com/', 'https://c.com/'].reduce((ps, url) => pinPage(ps, { url, title: url }), [] as ReturnType<typeof pinPage>);
    const order = (ps: typeof three) => ps.map((p) => p.url[8]);
    expect(order(movePin(three, 'https://c.com/', 'https://a.com/'))).toEqual(['c', 'a', 'b']);
    expect(order(movePin(three, 'https://a.com/', null))).toEqual(['b', 'c', 'a']);
    expect(order(movePin(three, 'https://a.com/', 'https://c.com/'))).toEqual(['b', 'a', 'c']);
    expect(movePin(three, 'https://x.com/', null)).toBe(three);
    expect(movePin(three, 'https://b.com/', 'https://b.com/')).toBe(three);
    expect(movePin(three, 'https://a.com/', 'https://b.com/')).toBe(three);
    expect(movePin(three, 'https://c.com/', null)).toBe(three);
  });
  test('stored pins drop malformed entries and icons that are not data URIs', () => {
    expect(readPins([{ url: 'https://a.com/', name: 'A', icon: 'https://a.com/i.png' }, { name: 'no url' }, 'x'])).toEqual([{ url: 'https://a.com/', name: 'A', title: 'A' }]);
    expect(readPins(undefined)).toEqual([]);
  });
});

describe('parseBrowserHistory', () => {
  const recent = parseBrowserHistory(fixture('history-entries.json'), fixture('history-favicons.json'));
  test('newest visit of each page first; sign-in pages and non-web URLs are left out', () => {
    expect(recent.map((r) => r.url)).toEqual(['https://github.com/acme/app/pulls', 'https://console.example.com/', 'file:///Users/me/plan.html']);
    expect(recent[0].time).toBe(1792500000000);
  });
  test('an icon comes from the stored favicons by id; a missing one or a non-data URI is left out', () => {
    expect(recent[0].icon?.startsWith('data:image/png;base64,')).toBe(true);
    expect(recent[1].icon).toBeUndefined();
    expect(recent[1].title).toBe('console.example.com');
  });
  test('all of it, not the newest 30: the view pages through it', () => {
    const entries = JSON.stringify({ items: Array.from({ length: 45 }, (_, i) => ({ url: `https://r${i}.example/`, title: `R${i}`, time: 1792500000000 - i })) });
    expect(parseBrowserHistory(entries, null).length).toBe(45);
  });
  test('missing or broken storage reads as no history', () => {
    expect(parseBrowserHistory(null, null)).toEqual([]);
    expect(parseBrowserHistory('{not json', null)).toEqual([]);
  });
});


test('browserOpenArgs: same tab reuses the last URL Home opened; a new tab or a first open passes only the URL', () => {
  expect(browserOpenArgs('https://b.com/', false, 'https://a.com/')).toEqual({ url: 'https://b.com/', reuseUrlFilter: 'https://a.com/' });
  expect(browserOpenArgs('https://b.com/', true, 'https://a.com/')).toEqual({ url: 'https://b.com/' });
  expect(browserOpenArgs('https://b.com/', false, null)).toEqual({ url: 'https://b.com/' });
});

test('findIconHref: the declared icon resolved against the page, else /favicon.ico; none for a local file', () => {
  const html = '<head><link rel="apple-touch-icon" href="/apple.png"><link rel="stylesheet" href="/a.css"><link href="img/fav.svg" rel="icon"></head>';
  expect(findIconHref(html, 'https://site.com/app/page')).toBe('https://site.com/app/img/fav.svg');
  expect(findIconHref('<link rel="apple-touch-icon" href="/apple.png">', 'https://site.com/')).toBe('https://site.com/apple.png');
  expect(findIconHref('', 'https://site.com/deep/x')).toBe('https://site.com/favicon.ico');
  expect(findIconHref('<link rel="icon" href="/i.png">', 'file:///Users/me/plan.html')).toBeNull();
});

test('shareIcons sends each icon once; a page names its place', () => {
  const a = 'data:image/png;base64,AA', b = 'data:image/png;base64,BB';
  const out = shareIcons([{ url: 'https://x/1', title: '1', time: 3, icon: a }, { url: 'https://x/2', title: '2', time: 2 }, { url: 'https://y/', title: '3', time: 1, icon: b }, { url: 'https://x/3', title: '4', time: 0, icon: a }]);
  expect(out.icons).toEqual([a, b]);
  expect(out.recent.map((p) => p.icon)).toEqual([0, undefined, 1, 0]);
});

describe('stackPins', () => {
  const pin = (url: string) => ({ url, name: url, title: url });
  test("one site's pins stack where its first pin is, in your order; hosted sites (github.io) stay apart; files, localhost and IPs stand alone", () => {
    const pins = ['https://publish.buffer.com/channels/a/schedule', 'https://github.com/acme/app', 'file:///Users/me/plan.html', 'https://buffer.com/', 'https://www.publish.buffer.com/channels/b',
      'http://localhost:3000/', 'http://localhost:5173/', 'http://10.0.0.2/', 'https://news.bbc.co.uk/', 'https://www.bbc.co.uk/sport', 'https://x.com/', 'https://api.x.ai/', 'https://console.x.ai/', 'https://alice.github.io/a', 'https://bob.github.io/', 'https://alice.github.io/b'].map(pin);
    expect(stackPins(pins).map((s) => [s.site, s.pins.map((p) => p.url)])).toEqual([
      ['buffer.com', ['https://publish.buffer.com/channels/a/schedule', 'https://buffer.com/', 'https://www.publish.buffer.com/channels/b']],
      ['github.com', ['https://github.com/acme/app']],
      ['', ['file:///Users/me/plan.html']],
      ['', ['http://localhost:3000/']],
      ['', ['http://localhost:5173/']],
      ['', ['http://10.0.0.2/']],
      ['bbc.co.uk', ['https://news.bbc.co.uk/', 'https://www.bbc.co.uk/sport']],
      ['x.com', ['https://x.com/']],
      ['x.ai', ['https://api.x.ai/', 'https://console.x.ai/']],
      ['alice.github.io', ['https://alice.github.io/a', 'https://alice.github.io/b']],
      ['bob.github.io', ['https://bob.github.io/']],
    ]);
  });
});

describe("the browser's own favorites", () => {
  test('are read as web and file URLs; anything else, or a broken list, is none', () => {
    expect(parseBrowserFavorites('["https://publish.buffer.com/home","vscode://x",3,"file:///a.html","https://publish.buffer.com"]')).toEqual(['https://publish.buffer.com/home', 'file:///a.html', 'https://publish.buffer.com/']);
    expect(parseBrowserFavorites('{"a":1}')).toEqual([]);
    expect(parseBrowserFavorites('not json')).toEqual([]);
    expect(parseBrowserFavorites(null)).toEqual([]);
  });
  test('join your pins after them, named and drawn from the history; a pinned one stays a plain pin', () => {
    const pins = [{ url: 'https://publish.buffer.com/home', name: 'Buffer - Home', title: 'Buffer - Home' }, { url: 'https://github.com/acme/app', name: 'RUSH', title: 'acme/app' }];
    const recent = [{ url: 'https://publish.buffer.com/channels/b/schedule', title: 'Buffer - Phoenix - Publish', time: 1, icon: 'data:image/png;base64,QQ==' }];
    expect(withBrowserFavorites(pins, ['https://publish.buffer.com/home', 'https://publish.buffer.com/channels/b/schedule', 'https://unseen.example/'], recent)).toEqual([
      pins[0],
      pins[1],
      { url: 'https://publish.buffer.com/channels/b/schedule', name: 'Buffer - Phoenix - Publish', title: 'Buffer - Phoenix - Publish', icon: 'data:image/png;base64,QQ==', starred: true },
      { url: 'https://unseen.example/', name: 'unseen.example', title: 'unseen.example', starred: true },
    ]);
  });
});

describe('pinStarred', () => {
  // Shown: two pins, then three pages starred in the browser.
  const p = (u: string, starred = false) => ({ url: u, name: u, title: u, ...(starred ? { starred: true as const } : {}) });
  const shown = [p('P1'), p('P2'), p('A', true), p('B', true), p('C', true)];
  const urls = (pins: { url: string }[]) => pins.map((x) => x.url);
  test('a move stores every page in its shown order, so the host draws what the webview moved', () => {
    expect(urls(pinStarred(shown, null))).toEqual(['P1', 'P2', 'A', 'B', 'C']);
    expect(pinStarred(shown, null).some((x) => 'starred' in x)).toBe(false);
    // P1 dropped at the end, and before C: the same order movePin gives the webview's list.
    expect(urls(movePin(pinStarred(shown, null), 'P1', null))).toEqual(urls(movePin(shown, 'P1', null)));
    expect(urls(movePin(pinStarred(shown, null), 'P1', 'C'))).toEqual(urls(movePin(shown, 'P1', 'C')));
  });
  test('a rename stores the starred pages up to the renamed one, and none after it', () => {
    expect(urls(pinStarred(shown, 'B'))).toEqual(['P1', 'P2', 'A', 'B']);
    expect(urls(pinStarred(shown, 'P2'))).toEqual(['P1', 'P2']);
  });
});
