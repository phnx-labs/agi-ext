// Home's Pages: the pages the owner pinned and the built-in browser's history.
// A click opens the page in VSCodium's own browser. Pure: no vscode import.

/** A page the owner pinned: their own name for it, and the icon saved when it was pinned. */
export interface PagePin {
  url: string;
  /** The owner's name; the page's title until they rename it. */
  name: string;
  /** The page's own title, which comes back when the name is cleared. */
  title: string;
  /** A data: URI, saved with the pin so it never goes blank; the view draws a letter without one. */
  icon?: string;
  /** Starred with the built-in browser's own ☆; never stored, set as Pages draws it. */
  starred?: true;
}

/** A tab open in the built-in browser, as Home's rail lists it; `icon` is a source the webview may load. */
export interface OpenPage {
  url: string;
  title: string;
  icon?: string;
}

/** A page from the built-in browser's history. */
export interface RecentPage {
  url: string;
  title: string;
  icon?: string;
  time: number;
}

/** What a plain click does; ⌘-click does the other. */
export type PagesClick = 'same' | 'new';

export const PAGES_CLICK_DEFAULT: PagesClick = 'same';

/** A URL the owner typed: a bare host gets https://; anything that is not a web or file URL is not a page. */
export function normalizePageUrl(input: string): string | null {
  const v = input.trim();
  if (!v || /\s/.test(v)) return null;
  const withScheme = /^[a-z][\w+.-]*:\/\//i.test(v) ? v : /^[\w-]+(\.[\w-]+)+(:\d+)?(\/|$)|^localhost(:\d+)?(\/|$)/i.test(v) ? `https://${v}` : null;
  if (!withScheme) return null;
  try {
    const u = new URL(withScheme);
    return ['http:', 'https:', 'file:'].includes(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

export function pinPage(pins: PagePin[], page: { url: string; title: string; icon?: string }): PagePin[] {
  if (pins.some((p) => p.url === page.url)) return pins;
  const title = page.title.trim() || hostOf(page.url);
  return [...pins, { url: page.url, name: title, title, ...(page.icon ? { icon: page.icon } : {}) }];
}

export function unpinPage(pins: PagePin[], url: string): PagePin[] {
  return pins.filter((p) => p.url !== url);
}

/** An empty name gives the page its own title back. */
export function renamePin(pins: PagePin[], url: string, name: string): PagePin[] {
  return pins.map((p) => (p.url === url ? { ...p, name: name.trim() || p.title } : p));
}

/**
 * Moves a pin to just before `before`, or to the end when `before` is null or not pinned.
 * The same array comes back when nothing would move, so a caller can skip saving it.
 */
export function movePin(pins: PagePin[], url: string, before: string | null): PagePin[] {
  const from = pins.findIndex((p) => p.url === url);
  if (from < 0 || url === before) return pins;
  const rest = pins.filter((_, i) => i !== from);
  const found = before === null ? -1 : rest.findIndex((p) => p.url === before);
  const to = found < 0 ? rest.length : found;
  return to === from ? pins : [...rest.slice(0, to), pins[from], ...rest.slice(to)];
}

/** Pins of one site, drawn as one tile; `site` is empty for a pin that stacks with nothing. */
export interface PageStack {
  site: string;
  pins: PagePin[];
}

/**
 * Your pages as Pages draws them: the pins of one site (its domain, so publish.buffer.com and
 * buffer.com are one) form a stack where that site's first pin is, its pins in your order. A file,
 * localhost or an IP address stacks with nothing. Self-contained: the webview runs its source.
 */
export function stackPins(pins: PagePin[]): PageStack[] {
  const siteOf = (url: string): string => {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return '';
    }
    const h = u.hostname.replace(/^www\./, '');
    if (!/^https?:$/.test(u.protocol) || !h.includes('.') || /^[\d.]+$|^\[/.test(h)) return '';
    const p = h.split('.'), two = p.slice(-2).join('.');
    // A country's second level (co.uk, com.au) is part of the suffix, and so is a host where each
    // subdomain is someone else's site (alice.github.io, an app on vercel.app).
    const suffix = /^(co|com|net|org|gov|edu|ac)\.[a-z]{2}$/.test(two) || /^(github\.io|gitlab\.io|vercel\.app|netlify\.app|pages\.dev|workers\.dev|web\.app|firebaseapp\.com|herokuapp\.com|fly\.dev|onrender\.com)$/.test(two);
    return p.slice(suffix ? -3 : -2).join('.');
  };
  const out: PageStack[] = [];
  const bySite = new Map<string, PageStack>();
  for (const pin of pins) {
    const site = siteOf(pin.url);
    const stack = site ? bySite.get(site) : undefined;
    if (stack) {
      stack.pins.push(pin);
      continue;
    }
    const fresh = { site, pins: [pin] };
    if (site) bySite.set(site, fresh);
    out.push(fresh);
  }
  return out;
}

export function setPinIcon(pins: PagePin[], url: string, icon: string): PagePin[] {
  return pins.map((p) => (p.url === url ? { ...p, icon } : p));
}

/** The built-in browser's own favorites (its address bar's ☆): `workbench.browser.favorites`, a list of URLs in the window's workspace storage (VSCodium 1.143). */
export function parseBrowserFavorites(json: string | null): string[] {
  try {
    const list: unknown = json ? JSON.parse(json) : [];
    return Array.isArray(list) ? list.flatMap((u) => (typeof u === 'string' && normalizePageUrl(u) ? [normalizePageUrl(u) as string] : [])) : [];
  } catch {
    return [];
  }
}

/**
 * Your pages as Pages shows them: your pins, then each page starred in the browser that you have
 * not pinned, named and drawn from its history entry and marked `starred`: its ✕ is left out, since
 * the browser's ☆ is what removes it.
 */
export function withBrowserFavorites(pins: PagePin[], favorites: string[], recent: RecentPage[]): PagePin[] {
  const starred = new Set(favorites);
  const pinned = new Set(pins.map((p) => p.url));
  const extra = [...starred].filter((url) => !pinned.has(url)).map((url): PagePin => {
    const seen = recent.find((r) => r.url === url);
    const title = seen?.title ?? hostOf(url);
    return { url, name: title, title, ...(seen?.icon ? { icon: seen.icon } : {}), starred: true };
  });
  return [...pins, ...extra];
}

/**
 * The pins to store so a rename or move keeps what Pages showed: the shown pages that are pins,
 * then the starred ones in their shown order up to `through` (all of them when null), so nothing
 * drawn before a page that becomes a pin moves behind it.
 */
export function pinStarred(shown: PagePin[], through: string | null): PagePin[] {
  const last = through === null ? shown.length - 1 : shown.findIndex((p) => p.url === through);
  return shown.flatMap((p, i) => (!p.starred ? [p] : i <= last ? [{ url: p.url, name: p.name, title: p.title, ...(p.icon ? { icon: p.icon } : {}) }] : []));
}

/** Pins as stored in globalState; anything malformed is dropped rather than drawn. */
export function readPins(stored: unknown): PagePin[] {
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((p) => {
    if (!p || typeof p !== 'object' || typeof p.url !== 'string' || typeof p.name !== 'string') return [];
    const title = typeof p.title === 'string' && p.title ? p.title : p.name;
    return [{ url: p.url, name: p.name, title, ...(typeof p.icon === 'string' && p.icon.startsWith('data:') ? { icon: p.icon } : {}) }];
  });
}

function hostOf(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol === 'file:' ? 'local file' : u.host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * The built-in browser's history, from VSCodium's own storage: `browser.history.entries.global`
 * holds `{ <scope>: [{ url, title, time, icon }] }` and `browser.history.favicons.global` holds
 * `{ map: { <icon id>: data URI } }` (VSCodium 1.117). Newest visit of each page first; sign-in
 * pages and anything that is not http(s) or file are left out. All of it: VSCodium bounds the
 * list itself, and the view shows 30 at a time.
 */
export function parseBrowserHistory(entriesJson: string | null, faviconsJson: string | null): RecentPage[] {
  let entries: unknown;
  let icons: Record<string, string> = {};
  try {
    entries = entriesJson ? JSON.parse(entriesJson) : null;
    const map = faviconsJson ? JSON.parse(faviconsJson)?.map : null;
    if (map && typeof map === 'object') icons = map as Record<string, string>;
  } catch {
    return [];
  }
  const lists = Array.isArray(entries) ? [entries] : entries && typeof entries === 'object' ? Object.values(entries) : [];
  const newest = new Map<string, RecentPage>();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const e of list) {
      if (!e || typeof e.url !== 'string' || typeof e.time !== 'number') continue;
      if (!/^(https?|file):/i.test(e.url) || /^https:\/\/accounts\.google\.com\//.test(e.url)) continue;
      const url = e.url.split('#')[0];
      const prev = newest.get(url);
      if (prev && prev.time >= e.time) continue;
      const icon = typeof e.icon === 'string' && typeof icons[e.icon] === 'string' && icons[e.icon].startsWith('data:') ? icons[e.icon] : undefined;
      newest.set(url, { url, title: typeof e.title === 'string' && e.title.trim() ? e.title.trim() : hostOf(url), time: e.time, ...(icon ? { icon } : {}) });
    }
  }
  return [...newest.values()].sort((a, b) => b.time - a.time);
}

/**
 * Recent for the webview, each icon sent once: a page carries its icon's place in `icons`. The
 * history repeats a site's icon on every visit (133 pages, 33 icons: 747 KB sent whole).
 */
export function shareIcons(recent: RecentPage[]): { recent: (Omit<RecentPage, 'icon'> & { icon?: number })[]; icons: string[] } {
  const icons: string[] = [];
  const at = new Map<string, number>();
  return {
    icons,
    recent: recent.map(({ icon, ...p }) => {
      if (!icon) return p;
      if (!at.has(icon)) { at.set(icon, icons.length); icons.push(icon); }
      return { ...p, icon: at.get(icon) };
    }),
  };
}

/**
 * Arguments for `workbench.action.browser.open` (VSCodium 1.117). "Same tab" passes the URL
 * Home last opened as `reuseUrlFilter`, which navigates the browser tab still showing it;
 * when no tab shows it any more the browser opens a new one.
 */
export function browserOpenArgs(url: string, newTab: boolean, lastUrl: string | null): { url: string; reuseUrlFilter?: string } {
  return !newTab && lastUrl ? { url, reuseUrlFilter: lastUrl } : { url };
}

/** The icon a page's HTML declares, as an absolute URL; the site's /favicon.ico when it declares none. */
export function findIconHref(html: string, pageUrl: string): string | null {
  let base: URL;
  try {
    base = new URL(pageUrl);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(base.protocol)) return null;
  const links = html.match(/<link\b[^>]*>/gi) ?? [];
  const rank = (rel: string) => (/(^|\s)icon(\s|$)/i.test(rel) ? 0 : /shortcut icon/i.test(rel) ? 1 : /apple-touch-icon/i.test(rel) ? 2 : -1);
  const found = links
    .map((tag) => ({ rel: /\brel\s*=\s*["']?([^"'>]+)/i.exec(tag)?.[1] ?? '', href: /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ?? '' }))
    .filter((l) => l.href && rank(l.rel) >= 0)
    .sort((a, b) => rank(a.rel) - rank(b.rel));
  try {
    return new URL(found[0]?.href ?? '/favicon.ico', base).toString();
  } catch {
    return null;
  }
}
