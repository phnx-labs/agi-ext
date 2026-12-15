// Send to background as the owner approved it (2026-12-14, the "cloud on the card" prototype): a
// session in the background is a normal card with ☁ in the star's slot, its dot read from its
// status and phase, never from `presence` alone; Settings › Background group (off by default)
// repeats them in their own group, as Favorites does. Row shapes follow `agents ps --json`.
import { expect, test } from 'bun:test'
import { DEFAULT_CARD_SETTINGS, cardSettings } from './settings'
import { DEFAULT_SESSION_PREFS, heldHere, projectSessions, renderPalette, renderSessions, sessionPlace, renderSessionCard, sentToBackground, type SessionHere, type SessionLike, type SessionListPrefs } from './projectPanel'
import { applyPanelSetting, renderPanelSettings } from './panelSettings'
import { getDefaultSettings } from './settings'
import { dotLookOf, sessionStateOf } from '../shared/sessionState'

const NOW = Date.parse('2026-12-14T12:00:00Z')
const HERE: SessionHere = { device: 'zion', localHost: 'this-mac', workspace: 'agents', folders: ['agents'], roots: ['/Users/me/src/agents'], editor: 'vscodium', editorName: 'VSCodium', icons: {} }
const row = (o: Partial<SessionLike>): SessionLike => ({
  sessionId: 's', host: 'this-mac', title: 'T', label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: '', activity: '',
  ticket: null, lastActivityMs: NOW - 60_000, confirmedProject: 'agents', agentType: 'claude', cwd: '/Users/me/src/agents', ...o,
})
// The three shapes `presence` takes after ⌘B (agents-cli detach): a live headless run, one parked
// waiting on you, and a background run that has ended.
const working = row({ sessionId: 'working', title: 'Working one', presence: 'background', phase: 'running', liveStatus: 'running', pidAlive: true })
const asks = row({ sessionId: 'asks', title: 'Asks one', presence: 'parked', phase: 'waiting', liveStatus: 'input_required' })
const ended = row({ sessionId: 'ended', title: 'Ended one', presence: 'parked', phase: 'done', liveStatus: 'closed', pidAlive: false })
const tab = row({ sessionId: 'tab', title: 'Tab one', tabHere: true, tabIndex: 1 })
const ROWS = [tab, working, asks, ended]

const prefs = (o: Partial<SessionListPrefs> = {}): SessionListPrefs => ({ ...DEFAULT_SESSION_PREFS, folded: [], ...o })
const draw = (o: { group?: 'topic' | 'off'; background?: boolean; favorites?: string[] } = {}) => renderSessions(ROWS, NOW, {
  selectedId: null, here: HERE, prefs: prefs({ group: o.group ?? 'topic' }), favorites: new Set(o.favorites ?? []), cards: { ...DEFAULT_CARD_SETTINGS, background: !!o.background },
})
const sectionOf = (html: string, key: string) => {
  const at = html.indexOf(`data-group="${key}"`)
  return at < 0 ? '' : html.slice(at, html.indexOf('</section>', at))
}
const ids = (html: string) => [...html.matchAll(/class="card [^"]*"[^>]*data-session="([^"]+)"/g)].map((m) => m[1])
const cardOf = (html: string, id: string) => html.split('<div class="card').find((c) => c.includes(`data-session="${id}"`)) ?? ''
const MARK = '<span class="bgm" title="In the background" aria-label="In the background">'

test('a session in the background carries ☁ in the star\'s slot and nothing else changes; attached, it has none', () => {
  const card = (s: SessionLike, favorite = false) => renderSessionCard(s, sessionPlace(s, HERE), NOW, { selected: false, pinned: false, here: HERE, thumbs: [], made: null, favorite })
  for (const s of [working, asks, ended]) {
    expect(sentToBackground(s)).toBe(true)
    expect(card(s)).toContain(`<span class="rt">${MARK}`)
  }
  // No second cloud before the title, no extra row or label.
  expect(card(working)).not.toContain('class="fork"')
  expect(card(working)).not.toContain('>In the background<')
  // Back in a tab (or never sent), the ☁ is gone and ☆ holds the slot again.
  const attached = { ...working, presence: 'attached' }
  expect(sentToBackground(attached)).toBe(false)
  expect(card(attached)).not.toContain('class="bgm"')
  expect(card(attached)).toContain('<span class="rt"><button class="act fav"')
  expect(sentToBackground({ ...working, tabHere: true })).toBe(false)
  // A favorite's ★ takes the slot.
  expect(card(working, true)).toContain('<span class="rt"><button class="act fav on"')
  expect(card(working, true)).not.toContain('class="bgm"')
  // Its click brings it back in a tab: the page script sends focus for data-rejoin, which rejoins or resumes.
  for (const s of [working, asks, ended]) expect(card(s)).toMatch(/data-rejoin="1"/)
  expect(card(attached)).not.toMatch(/data-rejoin/)
})

// Engine note (2026-12-14): `parked` covers both a session waiting on you and a background run that
// ended; `background` means the headless pid is alive. The dot reads status and phase.
test('the dot is the true state: background runs, parked with a question asks, parked and closed is not running', () => {
  expect(dotLookOf(sessionStateOf(working))).toBe('working')
  expect(dotLookOf(sessionStateOf(asks))).toBe('asks')
  expect(sessionStateOf(ended)).toBe('ended')
  // `presence: background` on a row whose run has closed never reads as running either.
  expect(sessionStateOf({ ...working, phase: 'done', liveStatus: 'closed' })).toBe('ended')
  const html = draw()
  expect(cardOf(html, 'working')).toContain('class="pill st-working solo"')
  expect(cardOf(html, 'asks')).toContain('class="pill st-asks solo"')
  expect(cardOf(html, 'ended')).not.toContain('st-working')
  expect(cardOf(html, 'ended')).not.toContain('class="pill')
})

test('Background group off (the default): cards stay in their project group with just the ☁', () => {
  expect(cardSettings(undefined).background).toBe(false)
  for (const group of ['topic', 'off'] as const) {
    const html = draw({ group })
    expect(html).not.toContain('data-group="sent-to-background"')
    expect(html).not.toContain('<b>Sent to background</b>')
    expect(ids(html).sort()).toEqual(['asks', 'ended', 'tab', 'working'])
  }
  expect(ids(sectionOf(draw(), 'here')).sort()).toEqual(['asks', 'ended', 'tab', 'working'])
})

test('Background group on with Groups: a copy group under Favorites, each card still in its project group', () => {
  const html = draw({ background: true, favorites: ['tab'] })
  const bg = sectionOf(html, 'sent-to-background')
  expect(bg).toContain('<b>Sent to background</b> <span class="n">3</span>')
  expect(ids(bg)).toEqual(expect.arrayContaining(['working', 'asks', 'ended']))
  expect(ids(bg)).not.toContain('tab')
  expect(html.indexOf('data-group="favorites"')).toBeLessThan(html.indexOf('data-group="sent-to-background"'))
  expect(html.indexOf('data-group="sent-to-background"')).toBeLessThan(html.indexOf('data-group="here"'))
  expect(ids(sectionOf(html, 'here')).sort()).toEqual(['asks', 'ended', 'tab', 'working'])
})

test('Background group on with Groups off: starred first, then a Background group, then the rest, each card once', () => {
  const html = draw({ group: 'off', background: true, favorites: ['tab'] })
  expect(ids(sectionOf(html, 'list'))).toEqual(['tab'])
  expect(ids(sectionOf(html, 'sent-to-background'))).toEqual(expect.arrayContaining(['working', 'asks', 'ended']))
  expect(sectionOf(html, 'list-rest')).not.toContain('data-session="working"')
  expect(ids(html).filter((id) => id === 'working')).toHaveLength(1)
  expect(html.indexOf('data-group="list"')).toBeLessThan(html.indexOf('data-group="sent-to-background"'))
  // Off again, the flat list is one section as before.
  expect(draw({ group: 'off' })).not.toContain('data-group="list-rest"')
})

test('Settings › Session list has a Background group toggle after Favorites group, off by default, writing its own key', () => {
  const settings = getDefaultSettings()
  const html = renderPanelSettings({ settings, devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, list: { view: 'default', sort: 'tab', group: 'topic', ended: 'off', ordered: false } })
  const fav = html.indexOf('<b>Favorites group</b>')
  const bg = html.indexOf('<b>Background group</b><small>Sessions you sent to the background, in their own group</small>')
  expect(fav).toBeGreaterThan(-1)
  expect(bg).toBeGreaterThan(fav)
  expect(html.slice(bg, html.indexOf('</div>', bg))).toContain('cards.background')
  expect(applyPanelSetting(settings, 'cards.background', true)?.cards?.background).toBe(true)
})

test('⌘K shows the same ☁ and the true dot, and never says Running for a run that ended', () => {
  const entry = (s: SessionLike) => ({ row: s, made: null, images: [] })
  const html = renderPalette([working, asks, ended].map(entry), NOW, new Set(), HERE, [])
  const rowOf = (id: string) => html.split('<div class="krow').find((r) => r.includes(`data-session="${id}"`)) ?? ''
  for (const id of ['working', 'asks', 'ended']) {
    expect(rowOf(id)).toContain(`<span class="kmeta">${MARK}`)
    // The ☁ says where it is; no second cloud under the logo.
    expect(rowOf(id)).not.toContain('class="kapp')
  }
  expect(rowOf('working')).toContain('class="pill st-working solo"')
  expect(rowOf('asks')).toContain('class="pill st-asks solo"')
  expect(rowOf('ended')).not.toContain('class="pill')
  // Owner, 2026-12-14: a session you sent away is not greyed out like an ended one.
  expect(rowOf('ended').startsWith('"')).toBe(true)
  expect(html).not.toContain('Running in')
  // A favorite keeps ★.
  expect(renderPalette([entry(working)], NOW, new Set(['working']), HERE, [])).toContain('<span class="kmeta"><button class="kstar" data-fav="working" aria-pressed="true"')
  // A headless run with no presence whose agent is gone resumes; one still alive opens in place, its state on the dot.
  const headless = row({ sessionId: 'h', host: 'yosemite-s0', context: 'headless', phase: 'idle', liveStatus: 'idle' })
  expect(renderPalette([entry({ ...headless, pidAlive: false })], NOW, new Set(), HERE, [])).toContain('data-reach="resume"')
  const alive = renderPalette([entry({ ...headless, pidAlive: true })], NOW, new Set(), HERE, [])
  expect(alive).toContain('data-reach="none"')
  expect(alive).toContain('In the background on s0 with no tab here')
  expect(alive).not.toContain('Running in')
})

// testdata/session-row.sent-to-background.json is zion's stream row (2026-12-14 7:58 AM, `agents ps watch
// --json`; title, topic and paths neutralized) for a session the owner sent to the background from a tab in
// the agents window: it runs on another box, in a folder no project owns, filed under no project. With its
// tab closed, the panel's project scope dropped it before any group was chosen (owner: "it doesn't show up
// on the side. Why??").
test('a session sent to the background from this window stays listed whatever its project, until it comes back', () => {
  const real: SessionLike = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'testdata', 'session-row.sent-to-background.json'), 'utf8'))
  const rows = [tab, real]
  const sent = new Set([real.sessionId])
  const scoped = (held: (r: SessionLike) => boolean) => projectSessions(rows, 'agents', undefined, held).map((r) => r.sessionId)
  // The tab rule alone loses it once the tab is gone.
  expect(scoped((r) => heldHere(r, !!r.tabHere, new Set()))).toEqual(['tab'])
  // Remembered as sent from here, it stays, drawn with ☁.
  expect(scoped((r) => heldHere(r, !!r.tabHere, sent))).toContain(real.sessionId)
  const html = renderSessions(projectSessions(rows, 'agents', undefined, (r) => heldHere(r, !!r.tabHere, sent)), NOW, {
    selectedId: null, here: HERE, prefs: prefs(), favorites: new Set(), cards: DEFAULT_CARD_SETTINGS,
  })
  expect(ids(html)).toContain(real.sessionId)
  expect(cardOf(html, real.sessionId)).toContain(MARK)
  // Brought back (no longer parked or running headless), the memory alone no longer lists it.
  expect(heldHere({ ...real, presence: undefined }, false, sent)).toBe(false)
})
