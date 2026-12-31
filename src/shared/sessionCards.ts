// What the Project panel's webview shares with its host: the one escaper, the service marks,
// the Rush theme tokens, and the plain webview scripts it inlines into its nonce'd <script>
// (the Made shelf, image thumbnails, the in-place patcher). The scripts are strings written
// as they run: a regex backslash is doubled, because the template literal collapses `\\` to
// `\`; the only interpolations are functions shared with the host.


/** HTML-escape any value; the host's renderers and both sidebars' scripts (as
 *  `esc`, from THUMB_SCRIPT) use this one. */
export function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

const SERVICE_MARK = {
  github: '<path fill="currentColor" stroke="none" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>',
  linear: '<circle cx="8" cy="8" r="8" fill="#5E6AD2" stroke="none"/><path d="M2.2 9.6l4.2 4.2M2.9 6.8l6.3 6.3M4.4 4.4l7.2 7.2M6.8 2.9l6.3 6.3" stroke="#fff" stroke-width="1.1"/>',
  // Raster marks draw from SERVICE_SPRITE, which the page holds once.
  rush: '<use href="#svc-rush"/>',
  claude: '<use href="#svc-claude"/>',
};

/** getrush.ai's own 32 px favicon and assets/claude.png at 32 px, inline once per page (the CSP allows
 *  data: images), so every Rush and Claude mark is a `<use>` of a few bytes. */
export const SERVICE_SPRITE = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="svc-rush" viewBox="0 0 16 16"><image width="16" height="16" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAEjElEQVRYw92Xe0yVZRzHOVwEFJKFFAmiAgojGATCBgfQMkVR4iZXOTI9cREEBRShk6Ag4AEEDmLeQ+VOEhe5aIqM1GVOpMyEXOJl5bQ/avVP/9Q+vSKHjXLJ2Yu1+cdvz/u+ZzvP5/n+ro+WlpYW/7O9ZAB6ujookldg8Zrx6LtEIhLglRkGzJk1c1KbS8bWqnQ/kkJcRp+1JRJxAG52lnyUHqmRCjtiF1Gc4IO5qRGG+nriAHxdrLnRXoDd/Nn/Kqn69IYGOnSqIjl/IIHtG5YRvMRRHEBsgDvD7QqqMt/jDbOnftV6BoRaajdHS/64V8unNR9QsNmf4lQ/cQB7twUxcrGQ/v0yApfYj6nwT7+qlVHlRsOfn/Ph1giuNGdSlR0kDqDr0EYeXa3gqrDGhUifnlZ7IoDO2PtKT1t+HSqnuzEDVU4MPGxl07ql4gCu9eRz/1wBX9dlkZ8cxHQDvQknVsO42JnTlLOK3mMylJkr+H24msudSsqzw8UBPBzYz62ePIZ7CrjWuB1Xe8txn6s3d7SZhSLCmfxwB1Tvu3G2dA2XatKpK91A35E4cQCPBg8z2JXH3f4Sbnbk8PYi69Hvujrao6uHkxXNu4MpjX2LWG9LNiyeS2W8J5VpfnzXsQ15iIc4gHtXDvDNmUK+fWKnc/F1sxn/bZmHNfUFoTzoyuBI6mKivawoWudO/lpXUkKcSF8nRX+ayDpwrbuE272lDH1WxG3BFbVlcoyNDAle6kRNTiBDp7Zwt2UzdRnvcixJSvUmHxJXLqRkoydboj3F94J9u+Tc6a/gQk0m93uLqK+II8DXnlZlOIPHE3hwOovzJTGcEtKtfVcoJ7P8BXuH3XIXZpvOEA/gbD+Hxzc+pkkVz9G8KK63ZHFiZzAXD8p5eCaLISHlzitjuFoVT19VHNcbUijb5I2+7hR2w325MobOFlBTJONmSyZHFasZ6crkcW8OAye30FUoo22XjDNlcVSmLMXMxGCyjWhyAGGBi7nXt5eGPdHU5gbRX7WWnweU/NCWxnBTOjdqM+ivTGR3wjKhARlOtg1PHsBkpjFHd0STGuhEo2Il58rC6KuIokcZSlqYG/5eC7C1NBVmAW1NN38+gLru+7ouYODQer46uJa+MiHYslcQILWdILXkRU1E6g1SIqX89mUhP/YqGOlI46RShtF0/fFT/71HTOlIpoZYLaTgicJgLh2P46dL+bSrNuLv64yB/rRxFabUBc9quTo6EqTOFtTnh3Lx8HouH0ukrTweeZivMAHpauoOzSTTljwFePIcvfxNLh+JoU+Ije87FQwJKdotFCq7ueaaQGgeONpjSjjMN2WwMZ6R05t5dGUPnUJFvNO0jQulCbw603iyEJoDqP/UxEif8hQfdsa60K2KoTlvDTkR7nyyNQBXG4upmYqfZ6Vyb7IjHVHEulGc6EOUtzXKKA+szU2m5l7wvPrgZW9BzHIHvmhI4lbbVla5W5Hs7zw+L7zQm5E676WuC+GXVtqrU9ETAtRgmu5/czVTx8K8Oa9TV53FPCszTZrQS3o51dT+AsYLUdnb/YVtAAAAAElFTkSuQmCC"/></symbol><symbol id="svc-claude" viewBox="0 0 16 16"><image width="16" height="16" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAABAAAAAQBPJcTWAAAK0klEQVR4nJVXaVBb1xU+WrAzmcx0ps00mWQyTZsf7aTJpJlMm/xo02WaNpPUawzGbAaDATvsSEggLIEN2AKbfTHG2BgbJyw2MWDMZguwgdisAiHp6b0nsdpsQphFElre7ZWwCQQ7y49v7rtvuee753zn3PMAIQTfgXk+GIaFAZvf34BnPmOec/87/ODDDWCvj5gI8+zn3J+41vMI2MFunwObfRYYZgbPpzH7aedoYxbAtPjYxWg2bfqYWQMmhcCyagWbzQbIbl/bNWMDu2kJmOXFn0rAgjGI0Y8xDHZE4pHkIDQGj9oKfZQ8d62iMLlwybQKJouVZbVYAVmsTs8s9N9/R1l0JmjFvLq+nnVlCgx1WSzLuYw1jzFPQ/w9AgyzdjE7a4Xde3Xwj08mIcT3BpQmCFn50UI4H3uMqxQFPNTy9yFN1BdI23Tj44lhOegedHCI1tsssqMNSGloryZ8J9JVXfhktL4axhprOSa9lm2oOQOWXOnGEG4lYLevXYyN4Qms4dO361n3Th1mN5UWs+9UlED/ieAmmu/GkDw3RpkacW2ioxaGq0tciuL4UCbmv0HEepkpgbtdkSP5eCAnER7evb2NsRtAX5vxovF85svLllVYfLzEWlpcgqWlZbxpZiuB8XEEL75gcRBg7fqgATrTQ0BeX+HS1XsL7rdc/YgSedmpGHekifWyTuRl/376fBG0J8VAR1L0O2Ssp+O+ub86+zWlrNS5nnmceItO9CM1Yv+54a62dzQ6EgjNMJuk1WC1WreGYPIhgjfeRCzOSwg8/n57W1fml69rKytgrn+QjRaXYSJHco6I3I20mETPqdD82gw+dCaHQl9K2N9ogTtSS/zVXflJLtOEEqzzs69Q8X5jGp4b0kTsQYaKc7FIMwD2wU4uo+zG2lndIMInBMwrZpBVtLNayjtBnppYSwrdlumshLTR261gbL0OFlXVK+TxQD2Fw6DiuxtnOr56S1mTDl3SI3tHBAfQA+HB6x2lGcBYTVzqZGi/JmoPomM9LZTIfSXx6M7fhvl+DhjsiIBdYNDPrmURDsW6Mi0mIwzWlbMG6sqBSApWa6P2IiL6CzSSGSsjGm+9vmwkYfZ2Ll8dhhcW7EcKKf/CYHE2UFJeKMV3RQPHDounh5UwVZFfqQ79H6JF3mY60g31lRd61TSfhWu1adyGmgRob0wDI07Pp4XqmQVnvLf2bUWcp5zmuSJN5B6kSwp+2Jcu+TdRmgOjKaEEibNBiXd3N1PyK+JUuEQTtgMNfJ390WRTeSDhMB7vbSbDv0Dqy6Js9cR1mBip5ipv18OdolR4rFGAxf6cSmicGodVs5W9NPMAKgrjOD358QW6GE9E8fYhdeRepMw7GTV5vfRzjcDNrI12RYozMWmK1Ig8HGu74mKWPxXnZSEF7lY6xg0Nif2+vZXqARUnd7C7SxJdNMWZ3KZCMWeyv51jsTGbCTCO6oVHouIiqzgyEMbvlnGvno+H+4Pt0F0U/5lG7EdT2CCNXU2l8xrJBP9RCntHfcx3RHX88H1K6GGnRD4mEguUFroz6hjv5Zl++Zsz99qgO18K/ReyYLikCJouJMOUqhcsNvRsAmR1GaTu/Re0nxFAY0IA535J2vaWKwmwQjf8gr4Uf14Vvg+ROCQkFh0lPOAcSaEHwjUAX7s7rm1UjCvTmypxq0/PgQfZyS/35Ce/P5Qr8STS41IUSUF1o5XnYy1Wm8MeawsBuqYccg7uZrUXHAdZnC+0JAZBVWkMKOrFILuSCT2X8j8cSw3tI2P2OwlQgg1wzt0REee92HciIGNA4i+jxX7zOnyfxiHUYWgjdiNlmqDebLWv6+2pK1g2uw3o7PhmRcz+eU1igEYZ79M9nBDQ2CcNujqY4lfQlxic0pMtdhs6m+KjFPuO0djdT0mseWINFCanw6Gio7EOePstfQKPgcEE/9I7SWGhjRn8v4h3fshVEpTTph1vfI2A3e5kM9VS5TEYeaC2O97vbl+c95BC5K1TCr2mh4U+j4k4D7ManwcqoecMrnpLT3dOboDDA8p4P7on8eip+2ci/yPPk7zadooHddII+CZDDM0Xz8C9a2UwP29gb6gD6yFg6eWd0B5yGApFoVB8LBgqhQegKM4HCmKOuLRJj8BA9Tmgy7I/1oh8Jmm+IwxYfOvGnSOjFPmM4/I7qTsRQD1KDqS0kgDlQPyhTrkk4OZQGj/XOD39yloDY2dv0YC+t43THnSQkxd+kH1JGMBqzYnh9l9IAKK0AHqT4389djkjS4cNEwJ3s1pyaNKRCU+EyDiMU4L99sETobnXor1cZbx9lUOCg1oCh2UEe2YUh2YsajdSSAJVjkPJseHvewBmu+9AV+RRkH/byqIvF3OX5HdgqfXC9tmSdCEhOLCgxQWn93hw50Bp1lHqmM8ULs2PyFgvE4lj7iSByWnjvJEsYKfXwNk0qJeehEZe0Jt3RIf2tB4LyOrie91qK0zzWjEaNxN42rfZzSvAmM3O9JhurIeH1ws/o5KC1BROPTXfDXUmhwuGe2QvjaRGKFShexa7kyJCKZH3KnEi5FuH+EiRt5FKDpZrcW+gL8s7Oa/uh97idCgP94ScWH/IDQuA2qqrYHzSuHxHwGEct1NLMzOsxdkZWBgb4Y4WncrV4LQhcQVUJYe0V4hi/kQM9cB0cWINHbkLtRyL3tEnCPJU4/Oi92LWH3XJX9JE2E7bZFlWmu5SxhmF/3/Rw8r0ggWlHObOZbErM0Tb0n1d2d+UnuOsmMxbCVhNJiAaatiqhhpQVZW+i5sPpBL5LIwUJUfLq65AzfgjIJsqTzyK2oVqIg6WJfkeglFpZLECe6c9Mxkmb1S4E84i5WWZHpS9N1aVEjYc/CnSno6tRI3VgMxGkN+Tsbtam8G0urq5Em6FhfWgJOq9uuwTr0111OGwmECv7NlF4p0PxPqpLkSHbb8hDYJhse+AWuhlqIzlbVf01YHuLL+eOLID6U4f1syM3wN1cfpuUrCfGT0V1mGZGNuGzBZgFh6znmrumQTWWu5VkF0Ogvqsk8Do58A8Rv8Gi9CgDttlSQsJej89UQREfcEvCaGHWSnxV9xIjYQ59Q0wT3e/gVNwgQjZiSauXcpeMUzBfMetPyiTAzunO9vffawhYUGtZjMbO6J14zgeNrxTq4Plih40HXmchXE1MItzLvTx4GFtvAeyVV/aM/HBn2Gk+gqQN7/6QIP1oUkJaVKVZMJ4U912B/mJm1d9iZDPEB3niVokfr+jrufC/fpMMC4Zf7gtt2MN6JubQd/YCHMNDbBwp4W9IGuBiZqyt8alRyYuiyMCDvj6wTcFp1/ovXYO+rLjAnU8V/vQySMXW3N40JUXw13sbuAsDXWAJk9cPCjwptXNVa+O9jVA+zUpxzi/sCnlf0QDzkrlaNdYRvMkPNK0uBwNDMYNK7Dv5iZx5WV5MCyNKNCG7EDdiV5Zt3P9oDl1H3dU3uZMYVnV15AfHsq1LDvVzmqvwR7QGzal/I8SYJ60ag4C01QrhPj7s/39/ddOMdzRGFS9f9WmRfTcKzv/z4K005CfnMS5WX7VaVBWUcY6y4sCs2GB5Wi7Om7mgnH+ZxJYJ+L4xbKaWfN6PRgMhvXT0xFvi822Pt/4jdm4AssGw7razY5ftO+5/icT2EqI2WjUYYRtx0e5o5A9z8gP4WcZZn7kV3tjRm1+9/nf/R9Z1lvANoUt6AAAAABJRU5ErkJggg=="/></symbol></svg>';

/** A service's own mark, for whatever points there; `cls` sizes it for the surface. */
export function serviceMark(service: keyof typeof SERVICE_MARK, cls: string): string {
  return `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true">${SERVICE_MARK[service]}</svg>`;
}

/** A shared page's mark by its host: Rush for share.getrush.ai, Claude for a Claude artifact, else a link. */
export function siteMark(url: string, cls: string): string {
  const host = /^https?:\/\/([^/?#]+)/i.exec(url)?.[1]?.toLowerCase() ?? '';
  if (host === 'share.getrush.ai') return serviceMark('rush', cls);
  if (/(^|\.)claude\.(ai|site)$/.test(host)) return serviceMark('claude', cls);
  return LINK_ICON.replace('class="ic"', `class="${cls}"`);
}

/** A shared page's mark: the Made row's chips, Home's tiles and the Made shelf. */
export const LINK_ICON = '<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.2-2.2a2.6 2.6 0 0 0-3.7-3.7l-.9.9"/><path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.3 9a2.6 2.6 0 0 0 3.7 3.7l.9-.9"/></svg>';

// The Made shelf as both panels draw it (the Active Session sidebar under its card,
// the Project panel inside the pinned front card) from one MadeShelf
// (src/core/sessionCardFields.ts). Plain webview JavaScript; it needs esc and
// thumbImg (THUMB_SCRIPT) and relTime.
export const MADE_SCRIPT = `
function inRange(range, ms) {
  return !range || (Number.isFinite(ms) && ms >= range.startMs && ms < range.endMs);
}

// ── Artifacts ───────────────────────────────────────────────────────────────
// Everything the session produced for a person, as the row carries it: the CLI's
// artifact files grouped into folders, its PRs and its ticket. The Made shelf in
// the sidebar draws them; these are the shared pieces (icons, kinds, thumbnails).
const APP_ICON = ${JSON.stringify({ github: serviceMark('github', 'art-icon'), linear: serviceMark('linear', 'art-icon') })};
const LINK_MARK = ${JSON.stringify(LINK_ICON.replace('class="ic"', 'class="art-icon art-link"'))};
function artifactItems(s) {
  const files = (s.artifacts || []).slice();
  if (s.plan && !files.some((a) => a.path === s.plan.path)) {
    files.push({ path: s.plan.path, display: s.plan.display, basename: s.plan.display.split('/').pop(), bucket: 'plans' });
  }
  const folders = new Map();
  for (const f of files) {
    const dir = f.path.slice(0, f.path.lastIndexOf('/')) || '/';
    let folder = folders.get(dir);
    if (!folder) {
      const cut = f.display.lastIndexOf('/');
      const shown = cut < 0 ? '' : f.display.slice(0, cut);
      folder = { app: 'finder', key: dir, name: dir.split('/').pop() || dir, display: shown, files: [], editedAtMs: 0 };
      folders.set(dir, folder);
    }
    folder.files.push(Object.assign({ name: f.title || f.basename }, f));
    folder.editedAtMs = Math.max(folder.editedAtMs, f.editedAtMs || 0);
  }
  return Array.from(folders.values());
}

const FILE_GLYPH = { md: '¶', markdown: '¶', txt: '¶', html: '‹/›', htm: '‹/›', json: '{ }', csv: '▦', pdf: '▤' };

function artifactKind(f) {
  const base = f.path.split('/').pop() || '';
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : 'file';
}

// Wires the timeline and artifact cards rendered into root: their thumbnails,
// filters, phases, seek bar, step folds and links. Reads the surface's own
// root, viewState, vscode, lastSnapshot and render.
// Drag across the strip's bars to choose a range; a click without a drag still
// jumps to that moment. The range is remembered per session.
const PR_SEGMENT_ORDER = { passed: 0, running: 1, failed: 2, skipped: 3 };

// One bar segment per check the row lists, greens first so the bar fills like
// progress; a row with only the rolled-up verdict draws one segment for it.
// passed/counted leave skipped checks out of the fraction.
function prCheckSegments(pr) {
  const items = pr.checkItems || [];
  if (!items.length) {
    const state = pr.checks === 'passing' ? 'passed' : pr.checks === 'failing' ? 'failed' : pr.checks === 'pending' ? 'running' : '';
    return { segments: state ? [{ state: state, name: 'checks ' + pr.checks }] : [], passed: 0, running: 0, failed: 0, counted: 0 };
  }
  const segments = items.map((c, i) => ({ state: c.state, name: c.name, i: i }))
    .sort((a, b) => (PR_SEGMENT_ORDER[a.state] - PR_SEGMENT_ORDER[b.state]) || (a.i - b.i))
    .map((c) => ({ state: c.state, name: c.name }));
  const count = (state) => items.filter((c) => c.state === state).length;
  return { segments: segments, passed: count('passed'), running: count('running'), failed: count('failed'), counted: items.filter((c) => c.state !== 'skipped').length };
}

// ── Made ────────────────────────────────────────────────────────────────────
// What the session made, as one row of previews you scroll sideways (owner,
// 2026-10-12: "artifacts are important; a PR is an artifact, and so is the
// ticket"). The PR tile carries its checks as a bar and a count, and opens the PR
// on GitHub; merging lives in the ⋯ menu (owner video, 2026-10-12: "show how many
// pass here; clicking it takes us to the link"). The ticket is a tile that opens
// the ticket to read. Then every artifact file, newest first; an image previews,
// a page or doc shows its type, and a click opens it in the editor. A chosen
// timeline range dims files changed outside it, without moving anything. Pages,
// docs and images on this machine carry Share.
const SHARE_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10V2.5M5 5.5l3-3 3 3M3.5 8.5v4.5h9V8.5"/></svg>';
const SHAREABLE = /^(html?|md|markdown|pdf|png|jpe?g|gif|webp|svg)$/;
const busyArtifacts = new Set();

function prChecksBar(pr) {
  const bar = prCheckSegments(pr);
  const words = bar.counted
    ? bar.passed + ' of ' + bar.counted + ' checks passed' + (bar.running ? ', ' + bar.running + ' running' : '') + (bar.failed ? ', ' + bar.failed + ' failed' : '')
    : pr.checks ? (pr.checks === 'passing' ? 'Checks passed' : pr.checks === 'failing' ? 'A check failed' : 'Checks running') : 'No checks reported';
  const segs = bar.segments.map((c) => '<i class="seg ' + esc(c.state) + '"></i>').join('');
  return '<span class="mk-checks" role="img" title="' + esc(words) + '" aria-label="' + esc(words) + '">' +
    '<span class="pr-bar">' + (segs || '<i class="seg none"></i>') + '</span>' +
    (bar.counted ? '<span class="pr-frac pr-tone-' + (bar.failed ? 'bad' : bar.passed === bar.counted ? 'ok' : 'warn') + '">' + bar.passed + '/' + bar.counted + '</span>' : '') +
  '</span>';
}

// The same as one row of chips that scrolls sideways (owner video, 2026-10-18 8:59 PM: the
// tiles are too big): PRs it opened, tickets it is on or made, its files, then what it touched.
function madeChips(s, pr, others, tickets, files, touched) {
  const chip = (attrs, icon, label, title, tone) => '<button type="button" class="mk-chip' + (tone ? ' ' + tone : '') + '" ' + attrs + ' title="' + esc(title) + '">' + icon + '<span>' + esc(label) + '</span></button>';
  const out = [];
  for (const l of s.shared || []) out.push(chip('data-url="' + esc(l.url) + '"', LINK_MARK, l.label, 'Open ' + l.url + ' · shared ' + relTime(l.atMs), 'mk-link'));
  if (pr) out.push(chip('data-url="' + esc(pr.url) + '"', APP_ICON.github, '#' + pr.number + ' ' + s.prVerdict.word, 'Open #' + pr.number + (pr.title ? ' ' + pr.title : '') + ' on GitHub', 'pr-tone-' + s.prVerdict.tone));
  for (const p of others) out.push(chip('data-url="' + esc(p.url) + '"', APP_ICON.github, p.ownerRepo.split('/').pop() + ' #' + p.number, 'Open ' + p.url));
  for (const t of tickets) out.push(chip('data-ticket="' + esc(t.id) + '"', APP_ICON.linear, t.id, 'Read ' + t.id + (t.title ? ' ' + t.title : '')));
  for (const f of files) {
    const kind = artifactKind(f);
    out.push(chip('data-artifact="' + esc(f.path) + '"', '<span class="mk-cg" aria-hidden="true">' + esc(FILE_GLYPH[kind] || '▢') + '</span>', f.name, 'Open ' + f.path + (f.renderedFrom ? ' (from ' + f.renderedFrom + ')' : ''), 'artifact-open'));
  }
  for (const t of touched) out.push('<button type="button" class="mk-chip mk-tch"' + (t.url ? ' data-url="' + esc(t.url) + '"' : ' data-ticket="' + esc(t.ticket) + '"') + ' title="' + esc(t.title) + '">' + t.icon + '<span>' + esc(t.label) + '</span></button>');
  return '<div class="made chips"><div class="made-l">Made <span>' + (out.length - touched.length) + '</span></div><div class="mk-row" data-strip="made">' + out.join('') + '</div></div>';
}

function renderMadeShelf(s, range) {
  const pr = s.prStatus;
  const others = (s.pullRequests || []).filter((p) => !pr || p.url !== pr.url);
  const files = [];
  for (const it of artifactItems(s)) if (it.files) for (const f of it.files) files.push(f);
  files.sort((a, b) => (b.editedAtMs || 0) - (a.editedAtMs || 0));
  const tk = s.ticket;
  const created = (s.createdTickets || []).filter((t) => !tk || t.id !== tk.id);
  const touched = (s.touchedPrs || []).map((p) => ({ url: p.url, label: (p.action || 'touched') + ' #' + p.number, title: (p.action || 'Touched') + ' ' + (p.repo ? p.repo + '#' : '#') + p.number, icon: APP_ICON.github }))
    .concat((s.touchedTickets || []).map((t) => ({ ticket: t.id, label: (t.action || 'touched') + ' ' + t.id, title: (t.action || 'Touched') + ' ' + t.id, icon: APP_ICON.linear })));
  const shared = s.shared || [];
  if (!shared.length && !pr && !others.length && !tk && !created.length && !files.length && !touched.length) return '';
  if (s.chips) return madeChips(s, pr, others, tk ? [tk].concat(created) : created, files, touched);
  const tiles = [];
  // Shared pages first, newest first, as the row carries them (owner, 2026-12-04).
  for (const l of shared) {
    let host = l.url;
    try { host = new URL(l.url).host; } catch (e) {}
    tiles.push('<button type="button" class="mk mk-pr mk-link" data-url="' + esc(l.url) + '" title="' + esc('Open ' + l.url) + '">' +
      '<span class="mk-h">' + LINK_MARK + '<b>' + esc(host) + '</b></span><span class="mk-t">' + esc(l.label) + '</span>' +
      '<span class="mk-f"><span class="mk-read">shared ' + esc(relTime(l.atMs)) + '</span><span class="mk-go" aria-hidden="true">↗</span></span></button>');
  }
  if (pr) {
    const v = s.prVerdict;
    tiles.push('<button type="button" class="mk mk-pr" data-url="' + esc(pr.url) + '" title="' + esc('Open #' + pr.number + (pr.title ? ' ' + pr.title : '') + ' on GitHub') + '">' +
      '<span class="mk-h">' + APP_ICON.github + '<b>#' + esc(pr.number) + '</b><span class="mk-st pr-tone-' + v.tone + '">' + esc(v.word) + '</span></span>' +
      '<span class="mk-t">' + esc(pr.title || s.prRepo || '') + '</span>' +
      '<span class="mk-f">' + prChecksBar(pr) + '<span class="mk-go" aria-hidden="true">↗</span></span></button>');
  }
  for (const p of others) {
    tiles.push('<button type="button" class="mk mk-pr" data-url="' + esc(p.url) + '" title="' + esc('Open ' + p.url) + '">' +
      '<span class="mk-h">' + APP_ICON.github + '<b>#' + esc(p.number) + '</b></span><span class="mk-t">' + esc(p.ownerRepo) + '</span>' +
      '<span class="mk-f"><span class="mk-go" aria-hidden="true">↗</span></span></button>');
  }
  for (const t of tk ? [tk].concat(created) : created) {
    tiles.push('<button type="button" class="mk mk-pr mk-tk" data-ticket="' + esc(t.id) + '" title="' + esc('Read ' + t.id + (t.title ? ' ' + t.title : '')) + '">' +
      '<span class="mk-h">' + APP_ICON.linear + '<b>' + esc(t.id) + '</b>' + (t.state ? '<span class="mk-st tk-st">' + esc(t.state) + '</span>' : '') + '</span>' +
      '<span class="mk-t">' + esc(t.title || 'Linear ticket') + '</span>' +
      '<span class="mk-f"><span class="mk-read">Read ›</span></span></button>');
  }
  for (const f of files) {
    const kind = artifactKind(f);
    const out = range && f.editedAtMs && !inRange(range, f.editedAtMs) ? ' out' : '';
    const busy = busyArtifacts.has(f.path) ? ' busy' : '';
    const face = f.uri ? '<span class="mk-img">' + thumbImg(f) + '</span>' : '<span class="mk-doc" aria-hidden="true">' + esc(FILE_GLYPH[kind] || kind.slice(0, 4).toUpperCase()) + '</span>';
    const share = s.sessionLocal && SHAREABLE.test(kind)
      ? '<button type="button" class="mk-share" data-share="' + esc(f.path) + '" title="Share as a Rush artifact" aria-label="' + esc('Share ' + f.name) + '">' + SHARE_ICON + '</button>'
      : '';
    tiles.push('<div class="mk mk-file' + out + busy + '"><button type="button" class="mk-open artifact-open" data-artifact="' + esc(f.path) + '" title="' + esc('Open ' + f.path) + '">' + face +
      '<span class="mk-n">' + esc(f.name) + '</span><span class="mk-m">' + esc(busy ? 'opening…' : kind + (f.renderedFrom ? ' · from ' + f.renderedFrom : '') + (f.editedAtMs ? ' · ' + relTime(f.editedAtMs) : '')) + '</span></button>' + share + '</div>');
  }
  // What it acted on without opening it (merged, reviewed, commented, updated): one
  // compact chip each, after what it made.
  const acted = touched.map((t) => '<button type="button" class="mk-touch"' + (t.url ? ' data-url="' + esc(t.url) + '"' : ' data-ticket="' + esc(t.ticket) + '"') + ' title="' + esc(t.title) + '">' + t.icon + esc(t.label) + '</button>').join('');
  return '<div class="made"><div class="made-l">Made <span>' + tiles.length + '</span></div>' +
    '<div class="made-strip" data-strip="made">' + tiles.join('') + (acted ? '<div class="mk-touched"><span class="made-l">Touched</span>' + acted + '</div>' : '') + '</div></div>';
}

`;

/** The Rush register both sidebars read: the theme tokens, the one outlined card,
 *  and the slow breath of a Waiting dot. The Active Session sidebar's stylesheet
 *  opens with it and the Project panel's inlines it, so a color is set in one place. */
export const RUSH_THEME_CSS = `  /* ── Rush register tokens (rush/DESIGN.md, Day and Altitude) ─────────────
     The ONLY block allowed to hold a color literal; every rule below reads these.
     Dark editor = Altitude (white glass, zinc type), light editor = Day (ivory
     glass, ink type). High-contrast themes keep VS Code's own colors. Gold is the
     one accent: the primary action (--r-gold) and the selected card's rail
     (--r-gold-line). Status stays small: dots, badges, text. */
  body {
    --r-display: 'Jost', Futura, 'Century Gothic', var(--vscode-font-family), sans-serif;
    --r-sans: 'Inter', var(--vscode-font-family), system-ui, sans-serif;
    --r-mono: var(--vscode-editor-font-family, ui-monospace), ui-monospace, monospace;
    --r-text: #FAFAFA;
    --r-text-2: #D4D4D8;
    --r-caption: #A1A1AA;
    --r-faint: #71717A;
    --r-link: #FAFAFA;
    --r-glass: rgba(255, 255, 255, 0.05);
    --r-glass-hover: rgba(255, 255, 255, 0.09);
    --r-glass-strong: rgba(17, 17, 20, 0.94);
    --r-well: rgba(0, 0, 0, 0.35);
    --r-edge: rgba(255, 255, 255, 0.12);
    --r-edge-hi: rgba(255, 255, 255, 0.24);
    --r-sheen: rgba(255, 255, 255, 0.07);
    --r-sky: rgba(86, 104, 150, 0.16);
    --r-horizon: rgba(201, 169, 98, 0.07);
    --r-selected: rgba(250, 250, 250, 0.10);
    --r-selected-edge: rgba(250, 250, 250, 0.55);
    --r-mark: #141418;
    --r-gold: linear-gradient(135deg, #E8CE8C, #D4B872 35%, #C9A962 55%, #A8884A);
    --r-gold-hover: linear-gradient(135deg, #F0D99E, #DCC384 35%, #D4B872 55%, #B39354);
    --r-on-gold: #09090B;
    --r-ok: #86efac;
    --r-wait: #93c5fd;
    --r-wait-tint: rgba(59, 130, 246, 0.16);
    --r-ok-tint: rgba(34, 197, 94, 0.16);
    --r-warn: #fcd34d;
    --r-idle: #facc15;
    --r-warn-tint: rgba(245, 158, 11, 0.14);
    --r-bad: #fca5a5;
    --r-bad-tint: rgba(239, 68, 68, 0.12);
    --r-bar: rgba(255, 255, 255, 0.30);
    --r-bar-hi: rgba(255, 255, 255, 0.62);
    --r-focus: rgba(255, 255, 255, 0.45);
    --r-float: 0 10px 26px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.3);
    --r-gold-line: #D4B872;
    --r-need: #E8C25A;
    --r-info: #a5b4fc;
    --r-merged: #a371f7;
    /* The Lead's highlights (==what to know== yellow, !!what is broken!! red): deep enough under white type. */
    --r-hl-y: rgba(226, 176, 20, 0.45);
    --r-hl-r: rgba(232, 72, 52, 0.45);
    --r-av0: #7c3aed; --r-av1: #0891b2; --r-av2: #c2410c; --r-av3: #15803d; --r-av4: #be185d; --r-av5: #4338ca; --r-on-av: #FFFFFF;
  }
  body.vscode-light {
    --r-text: #141829;
    --r-text-2: #4B4A55;
    --r-caption: #665E52;
    --r-faint: #8A8174;
    --r-link: #141829;
    --r-glass: rgba(251, 248, 242, 0.70);
    --r-glass-hover: rgba(255, 255, 255, 0.92);
    --r-glass-strong: rgba(251, 248, 242, 0.97);
    --r-well: rgba(20, 24, 41, 0.06);
    --r-edge: #DCD2C3;
    --r-edge-hi: #C9BEAD;
    --r-sheen: rgba(255, 255, 255, 0.9);
    --r-sky: rgba(184, 204, 220, 0.30);
    --r-horizon: rgba(232, 206, 140, 0.30);
    --r-selected: rgba(20, 24, 41, 0.07);
    --r-selected-edge: rgba(20, 24, 41, 0.45);
    --r-mark: #FBF8F2;
    --r-on-gold: #141829;
    --r-ok: #15803d;
    --r-wait: #1D5FA8;
    --r-wait-tint: rgba(29, 95, 168, 0.10);
    --r-ok-tint: rgba(22, 163, 74, 0.12);
    --r-warn: #b45309;
    --r-idle: #ca8a04;
    --r-warn-tint: rgba(217, 119, 6, 0.12);
    --r-bad: #b91c1c;
    --r-bad-tint: rgba(220, 38, 38, 0.08);
    --r-bar: rgba(20, 24, 41, 0.24);
    --r-bar-hi: rgba(20, 24, 41, 0.55);
    --r-focus: rgba(20, 24, 41, 0.45);
    --r-float: 0 10px 24px rgba(20, 24, 41, 0.18), 0 2px 6px rgba(20, 24, 41, 0.12);
    --r-gold-line: #A8884A;
    --r-need: #9A7414;
    --r-info: #4f46e5;
    --r-merged: #8250df;
    --r-hl-y: rgba(245, 207, 63, 0.70);
    --r-hl-r: rgba(240, 122, 90, 0.60);
    --r-av0: #7c3aed; --r-av1: #0e7490; --r-av2: #c2410c; --r-av3: #15803d; --r-av4: #be185d; --r-av5: #4338ca; --r-on-av: #FFFFFF;
  }
  body.vscode-high-contrast, body.vscode-high-contrast-light {
    --r-text: var(--vscode-foreground);
    --r-text-2: var(--vscode-foreground);
    --r-caption: var(--vscode-descriptionForeground);
    --r-faint: var(--vscode-descriptionForeground);
    --r-link: var(--vscode-textLink-foreground);
    --r-glass: transparent;
    --r-glass-hover: var(--vscode-list-hoverBackground);
    --r-glass-strong: var(--vscode-sideBar-background);
    --r-well: var(--vscode-editor-background);
    --r-edge: var(--vscode-contrastBorder, var(--vscode-widget-border));
    --r-edge-hi: var(--vscode-contrastActiveBorder, var(--vscode-focusBorder));
    --r-sheen: transparent;
    --r-sky: transparent;
    --r-horizon: transparent;
    --r-selected: var(--vscode-list-activeSelectionBackground);
    --r-selected-edge: var(--vscode-contrastActiveBorder, var(--vscode-focusBorder));
    --r-mark: var(--vscode-sideBar-background);
    --r-gold: var(--vscode-button-background);
    --r-gold-hover: var(--vscode-button-hoverBackground, var(--vscode-button-background));
    --r-on-gold: var(--vscode-button-foreground);
    --r-ok: var(--vscode-charts-green);
    --r-wait: var(--vscode-charts-blue);
    --r-wait-tint: transparent;
    --r-ok-tint: transparent;
    --r-warn: var(--vscode-charts-yellow);
    --r-idle: var(--vscode-charts-yellow);
    --r-warn-tint: transparent;
    --r-bad: var(--vscode-errorForeground);
    --r-bad-tint: transparent;
    --r-bar: var(--vscode-charts-blue);
    --r-bar-hi: var(--vscode-foreground);
    --r-focus: var(--vscode-focusBorder);
    --r-float: none;
    --r-gold-line: var(--vscode-focusBorder);
    --r-need: var(--vscode-editorWarning-foreground);
    --r-info: var(--vscode-textLink-foreground);
    --r-merged: var(--vscode-charts-purple);
    --r-av0: transparent; --r-av1: transparent; --r-av2: transparent; --r-av3: transparent; --r-av4: transparent; --r-av5: transparent; --r-on-av: var(--vscode-foreground);
  }
  .card {
    border: 1px solid var(--r-edge);
    border-radius: 10px;
    padding: 6px 9px;
    background: var(--r-glass);
    box-shadow: inset 0 1px 0 var(--r-sheen);
  }
  /* The done verdict on an idle card's title row (verdictChipHtml): ok, bad, or caption tone. */
  .vchip { display: inline-flex; align-items: center; flex: none; font-size: 10px; font-weight: 600; line-height: 16px; padding: 0 6px; border-radius: 9px; border: 1px solid var(--r-edge-hi); color: var(--r-caption); white-space: nowrap; }
  .vchip.v-ok { color: var(--r-ok); border-color: var(--r-ok); background: var(--r-ok-tint); }
  .vchip.v-bad { color: var(--r-bad); border-color: var(--r-bad); background: var(--r-bad-tint); }
  .vchip.v-warn { color: var(--r-warn); border-color: var(--r-warn); background: var(--r-warn-tint); }
  /* A harness logo: its .hx-<key> class (harnessLogoCss) sets the image. */
  .hx { display: inline-block; flex: none; background-position: center; background-size: contain; background-repeat: no-repeat; }
`;

/** The session panel stylesheet: Rush register tokens, cards, timeline, gallery.
 *  Tokens hang off `body` and its VS Code theme class, so a surface that hosts the
 *  cards in a shadow root gives them a `body` element carrying that class. */
/** What a session made (the Made shelf) and the PR checks bar, as both panels draw them. */
export const MADE_CSS = `
  .art-icon { width: 14px; height: 14px; flex: none; }
  .art-link { fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
  /* Made: one row of previews, scrolled sideways. */
  .made { margin: 9px -11px 0; }
  .made-l { padding: 0 11px; font-family: var(--r-display); font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--r-caption); }
  .made-l span { letter-spacing: 0; color: var(--r-faint); }
  .made-strip { display: flex; gap: 6px; overflow-x: auto; padding: 5px 11px 6px; scroll-snap-type: x proximity; scrollbar-width: thin;
    -webkit-mask-image: linear-gradient(90deg, var(--r-text) calc(100% - 20px), transparent); mask-image: linear-gradient(90deg, var(--r-text) calc(100% - 20px), transparent); }
  .mk { flex: none; width: 116px; height: 88px; border: 1px solid var(--r-edge); border-radius: 9px; background: var(--r-well); scroll-snap-align: start; position: relative; overflow: hidden; display: flex; flex-direction: column; text-align: left; }
  .mk:hover { border-color: var(--r-edge-hi); }
  .mk.on { border-color: var(--r-selected-edge); }
  .mk.out { opacity: 0.32; }
  .mk-pr { width: 148px; padding: 7px 8px; gap: 4px; }
  .mk-h { display: flex; align-items: center; gap: 5px; font-size: 11px; min-width: 0; }
  .mk-h b { font-family: var(--r-mono); font-size: 11px; white-space: nowrap; }
  .mk-st { margin-left: auto; font-size: 10px; white-space: nowrap; }
  .mk-t { font-size: 11.5px; color: var(--r-text-2); line-height: 1.3; max-height: 2.6em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; flex: none; text-align: left; }
  .mk-f { display: flex; gap: 6px; align-items: center; margin-top: auto; }
  .mk-open { display: flex; flex-direction: column; width: 100%; height: 100%; padding: 0; }
  .mk-img, .mk-doc { display: block; height: 54px; flex: none; border-bottom: 1px solid var(--r-edge); overflow: hidden; }
  .mk-img img { width: 100%; height: 100%; object-fit: cover; }
  .mk-doc { display: grid; place-items: center; font-family: var(--r-mono); font-size: 14px; color: var(--r-caption); }
  .mk-n { display: block; padding: 4px 7px 0; font-size: 11.5px; color: var(--r-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mk-m { display: block; padding: 0 7px; font-size: 10px; color: var(--r-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mk-share { position: absolute; top: 4px; right: 4px; width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; background: var(--r-glass-strong); border: 1px solid var(--r-edge-hi); color: var(--r-text); opacity: 0; cursor: pointer; padding: 0; }
  .mk-share svg { width: 12px; height: 12px; stroke: currentColor; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .mk-file:hover .mk-share, .mk-file:focus-within .mk-share { opacity: 1; }
  .mk-checks { flex: 1; min-width: 0; display: flex; align-items: center; gap: 5px; }
  .mk-go, .mk-read { margin-left: auto; flex: none; font-size: 10.5px; color: var(--r-faint); }
  .mk:hover .mk-go, .mk:hover .mk-read { color: var(--r-text); }
  .tk-st { color: var(--r-caption); }
  .mk-file.busy .mk-doc, .mk-file.busy .mk-img { animation: mk-busy 1s ease-in-out infinite alternate; }
  @keyframes mk-busy { to { opacity: 0.35; } }
  .pr-tone-ok { color: var(--r-ok); }
  .pr-tone-warn { color: var(--r-warn); }
  .pr-tone-bad { color: var(--r-bad); }
  .pr-bar { flex: 1; min-width: 0; display: flex; gap: 2px; height: 5px; border-radius: 3px; overflow: hidden; }
  .pr-bar .seg { flex: 1; min-width: 2px; background: var(--r-edge-hi); }
  .pr-bar .seg.passed { background: var(--r-ok); }
  .pr-bar .seg.running { background: var(--r-warn); }
  .pr-bar .seg.failed { background: var(--r-bad); }
  .pr-bar .seg.skipped { background: var(--r-edge); }
  .pr-frac { flex: none; font-family: var(--r-mono); font-size: 10px; font-weight: 600; color: var(--r-caption); }
  .mk-touched { flex: none; display: flex; align-items: center; gap: 4px; padding-left: 4px; }
  .mk-touched .made-l { padding: 0 2px 0 0; }
  .mk-touch { flex: none; display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px; border: 1px solid var(--r-edge); border-radius: 999px; background: transparent; color: var(--r-text-2); font: inherit; font-size: 10.5px; white-space: nowrap; cursor: pointer; }
  .mk-touch:hover { border-color: var(--r-edge-hi); color: var(--r-text); }
  .mk-touch .art-icon { width: 11px; height: 11px; }
  /* Made as chips (Settings › What it made): one row, the cards' chip shape, scrolled sideways. */
  .made.chips { display: flex; align-items: center; gap: 6px; margin: 9px 0 0; min-width: 0; }
  .made.chips .made-l { padding: 0; flex: none; }
  .mk-row { flex: 1; min-width: 0; display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; }
  .mk-row::-webkit-scrollbar { display: none; }
  .mk-chip { flex: none; display: inline-flex; align-items: center; gap: 4px; height: 20px; max-width: 180px; padding: 0 6px 0 5px; border: 1px solid var(--r-edge); border-radius: 5px; background: transparent; color: var(--r-text-2); font-family: var(--r-mono); font-size: 10.5px; white-space: nowrap; cursor: pointer; }
  .mk-chip:hover { border-color: var(--r-edge-hi); color: var(--r-text); }
  .mk-chip span { overflow: hidden; text-overflow: ellipsis; }
  .mk-chip .art-icon { width: 11px; height: 11px; }
  .mk-cg { font-size: 9.5px; color: var(--r-faint); flex: none; }
  .mk-tch { border-style: dashed; }
  @media (prefers-reduced-motion: reduce) { .mk-file.busy .mk-doc, .mk-file.busy .mk-img { animation: none; } }`;

// The thumbnail cache both sidebars use (the timeline's artifact tiles and the
// Project panel's card previews). Plain webview JavaScript, no backticks; it reads
// only the document. An <img data-thumb="uri"> gets a 480 px WebP copy once.
// It carries the one escaper, `esc`, for both pages' scripts.
export const THUMB_SCRIPT = `
const esc = ${escapeHtml};
// An agent's renders are often 4000+ px; an <img> keeps the full decode (60+ MB)
// alive for a sidebar preview. Each image is instead fetched once when it scrolls
// near view, downscaled to a WebP wide enough for the full-width hero, and cached for the webview's life.
// Decodes run one at a time so a folder of renders never spikes the machine.
const THUMB_WIDTH = 480;
const THUMB_RETRY_MS = 30000;
const THUMB_CACHE_MAX = 120;
const thumbCache = new Map();
const thumbFailedAt = new Map();
let thumbQueue = Promise.resolve();
const thumbObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    thumbObserver.unobserve(entry.target);
    queueThumb(entry.target.getAttribute('data-thumb'));
  }
}, { rootMargin: '200px' });

function thumbImg(f) {
  if (f.path.toLowerCase().endsWith('.svg')) return '<img src="' + esc(f.uri) + '" alt="">';
  // No src until the small copy exists: src="" would draw a broken-image icon.
  const ready = thumbCache.get(f.uri);
  return '<img data-thumb="' + esc(f.uri) + '"' + (ready ? ' src="' + esc(ready) + '"' : '') + ' alt="">';
}

function queueThumb(uri) {
  thumbQueue = thumbQueue.then(async () => {
    // A render still being written fails to decode; try again later, not every render.
    if (Date.now() - (thumbFailedAt.get(uri) || 0) < THUMB_RETRY_MS) return;
    if (!thumbCache.has(uri)) {
      try {
        const bitmap = await createImageBitmap(await (await fetch(uri)).blob(), { resizeWidth: THUMB_WIDTH, resizeQuality: 'medium' });
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        bitmap.close();
        // WebP keeps transparency; JPEG would turn a cutout or logo black.
        thumbCache.set(uri, canvas.toDataURL('image/webp', 0.8));
        // A long session can name hundreds of images; keep the newest copies only.
        while (thumbCache.size > THUMB_CACHE_MAX) thumbCache.delete(thumbCache.keys().next().value);
      } catch {
        thumbFailedAt.set(uri, Date.now());
        return;
      }
    }
    const url = thumbCache.get(uri);
    for (const img of document.querySelectorAll('img[data-thumb]')) if (img.getAttribute('data-thumb') === uri) img.src = url;
  });
}

// After a redraw: an image whose small copy is cached shows it at once; the rest
// load as they scroll near view. A reused <img> keeps the src it already has.
function observeThumbs(scope) {
  thumbObserver.disconnect();
  for (const img of scope.querySelectorAll('img[data-thumb]')) {
    if (img.hasAttribute('src')) continue;
    const ready = thumbCache.get(img.getAttribute('data-thumb'));
    if (ready) img.src = ready; else thumbObserver.observe(img);
  }
}
`;

// The in-place patch both sidebars use (the Active Session card and the Project
// panel's lists). Plain webview JavaScript inlined into each nonce'd <script>;
// written as it would be inside that template literal (no backticks).
export const PATCH_SCRIPT = `
// Stream updates arrive several times a minute on a busy session. Replacing the
// card's HTML on each one tore down every node: the panel jittered, hover ended
// and a scrolled strip snapped back (owner video, 2026-10-12). patchChildren
// turns the live children into the new markup in place: an unchanged node stays
// the same node. A node is reused only when its tag, id, class and data-*
// attribute names match, so a reused node keeps the handler it was bound with;
// every handler reads its data-* values when clicked. Children pair by position,
// so a fold is keyed by its summary: a fold the viewer opened keeps its open
// state, and rows inserted above it never hand that state to another row. A
// thumbnail keeps the src the observer filled only while it shows the same image.
// A node with data-key moves to its new position instead of being rewritten, and
// one whose data-h (a hash of its markup) is unchanged is not touched at all.
// One marked data-keep keeps its children as the page made them.
function nodeSig(n) {
  if (n.nodeType !== 1) return String(n.nodeType);
  const names = [];
  for (const a of n.attributes) {
    if (a.name === 'class' || a.name === 'id') names.push(a.name + '=' + a.value);
    // data-sa-open (a subagent line is open) is the page's own mark; the markup never has it, so
    // counting it would rebuild its node, dropping the keyboard's focus, on every redraw.
    else if (a.name.indexOf('data-') === 0 && a.name !== 'data-sa-open') names.push(a.name);
  }
  const summary = n.nodeName === 'DETAILS' && n.firstElementChild && n.firstElementChild.nodeName === 'SUMMARY' ? '|' + n.firstElementChild.textContent : '';
  return n.nodeName + '|' + names.sort().join(',') + summary;
}

function patchAttrs(live, next) {
  const sameImage = live.hasAttribute('data-thumb') && live.getAttribute('data-thumb') === next.getAttribute('data-thumb');
  const kept = (name) => (name === 'open' && live.nodeName === 'DETAILS') || (name === 'src' && sameImage);
  for (const a of Array.from(live.attributes)) if (!next.hasAttribute(a.name) && !kept(a.name)) live.removeAttribute(a.name);
  for (const a of Array.from(next.attributes)) if (!kept(a.name) && live.getAttribute(a.name) !== a.value) live.setAttribute(a.name, a.value);
}

// Once clicked, a checkbox ignores its checked attribute, and isEqualNode compares
// attributes only, so a redraw sets each one to the value it draws.
function syncChecks(live, next) {
  const mine = live.nodeName === 'INPUT' ? [live] : Array.from(live.querySelectorAll('input[type=checkbox]'));
  const drawn = next.nodeName === 'INPUT' ? [next] : Array.from(next.querySelectorAll('input[type=checkbox]'));
  mine.forEach((el, i) => { if (el.type === 'checkbox' && drawn[i]) el.checked = drawn[i].hasAttribute('checked'); });
}

function patchNode(live, next) {
  const now = Array.from(next.childNodes);
  for (let i = 0; i < now.length; i++) {
    const y = now[i];
    let x = live.childNodes[i];
    // A keyed node (a session card) pairs with its own live node even when cards
    // above it were added or removed, so its images are never handed to another card.
    const key = y.nodeType === 1 ? y.getAttribute('data-key') : null;
    if (key && x && !(x.nodeType === 1 && x.getAttribute('data-key') === key)) {
      let found = null;
      for (let j = i + 1; j < live.childNodes.length; j++) {
        const c = live.childNodes[j];
        if (c.nodeType === 1 && c.getAttribute('data-key') === key) { found = c; break; }
      }
      if (found) { live.insertBefore(found, x); x = found; }
      // A new card never takes over another card's node: it goes in before it.
      else if (x.nodeType === 1 && x.hasAttribute('data-key')) { live.insertBefore(y, x); continue; }
    }
    if (!x) { live.appendChild(y); continue; }
    // A node marked data-keep keeps what the page drew inside it (the pinned card's
    // reply box, its Made shelf): a patch updates its attributes only, so a draft,
    // the caret, the mic's state and a scrolled shelf stay.
    if (y.nodeType === 1 && x.nodeType === 1 && x.hasAttribute('data-keep') && nodeSig(x) === nodeSig(y)) { patchAttrs(x, y); continue; }
    // A card whose fields hash is unchanged is left exactly as it is, classes the
    // page added (selection, a flash) included.
    const h = y.nodeType === 1 ? y.getAttribute('data-h') : null;
    if (h && x.nodeType === 1 && x.nodeName === y.nodeName && x.getAttribute('data-h') === h) continue;
    // The same keyed card is patched in place even when the page changed its classes.
    const sameKey = key && x.nodeType === 1 && x.nodeName === y.nodeName && x.getAttribute('data-key') === key;
    if (!sameKey && nodeSig(x) !== nodeSig(y)) { live.replaceChild(y, x); continue; }
    if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
    if (x.isEqualNode(y)) { syncChecks(x, y); continue; }
    patchAttrs(x, y);
    if (x.nodeName === 'INPUT') syncChecks(x, y);
    patchNode(x, y);
  }
  while (live.childNodes.length > now.length) live.removeChild(live.lastChild);
}

function patchChildren(live, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  patchNode(live, t.content);
}

// A patched node keeps its listeners, so each binding runs once per node.
function bindOnce(el, key) {
  const mark = '__bound_' + key;
  if (el[mark]) return false;
  el[mark] = true;
  return true;
}
`;
