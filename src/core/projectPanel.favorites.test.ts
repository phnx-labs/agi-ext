// The Sessions list after the owner's 2026-10-19 videos (12:58 and 1:42 AM): ★ favorites
// on top and still in their own group, a prompt the agent has not answered marked
// "You:", the pinned title renaming only a Claude tab here, and Settings > Show the
// session list off leaving the front tab's card alone.
import { expect, test } from 'bun:test'
import { DEFAULT_CARD_SETTINGS, cardSettings } from './settings'
import { DEFAULT_SESSION_PREFS, readSessionPrefs, renderOverview, renderSessions, type SessionHere, type SessionLike } from './projectPanel'
import { applyPanelSetting, renderPanelSettings } from './panelSettings'
import { getDefaultSettings } from './settings'
import { atRest, bothPanels } from '../testing/panelPages'

const NOW = Date.parse('2026-10-19T02:00:00Z')
const HERE: SessionHere = { device: 'zion', localHost: 'this-mac', workspace: 'agents', editor: 'vscodium', editorName: 'VSCodium', icons: {} }
const row = (o: Partial<SessionLike>): SessionLike => ({
  sessionId: 's', host: 'this-mac', title: 'T', label: '', topic: '', phase: 'idle', liveStatus: 'idle', lastResponse: '', activity: '',
  ticket: null, lastActivityMs: NOW - 60_000, confirmedProject: 'agi', agentType: 'claude', ...o,
})
const ROWS = [
  row({ sessionId: 'front', title: 'Front tab', tabHere: true, tabIndex: 1, lastResponse: 'Merged it.' }),
  row({ sessionId: 'starred', title: 'Starred one', tabHere: true, tabIndex: 2, lastResponse: 'Looking.' }),
  row({ sessionId: 'asker', title: 'Asks you', tabHere: true, tabIndex: 3, phase: 'waiting', liveStatus: 'waiting',
    attention: { key: 'k1', kind: 'question', state: 'open', openedAt: new Date(NOW - 30_000).toISOString(), question: { text: 'Ship it?' }, choices: [{ id: 'y', label: 'Yes' }] } }),
]
const draw = (o: { favorites?: string[]; cards?: Partial<typeof DEFAULT_CARD_SETTINGS> } = {}) => bothPanels(ROWS, NOW, {
  selectedId: 'front', frontId: 'front', here: HERE, prefs: { ...DEFAULT_SESSION_PREFS, view: 'extended' }, favorites: new Set(o.favorites ?? []), cards: { ...DEFAULT_CARD_SETTINGS, ...o.cards },
})
const sectionOf = (html: string, key: string) => html.slice(html.indexOf(`data-group="${key}"`), html.indexOf('</section>', html.indexOf(`data-group="${key}"`)))
const ids = (html: string) => [...html.matchAll(/class="card [^"]*"[^>]*data-session="([^"]+)"/g)].map((m) => m[1])

test('every card stars with one click on ☆ left of its state, shown on hover and kept once starred, and unstars on the next; the logo is only the logo; a favorite leads the list under the pinned card, still in its own group (owner, 2026-12-09 4:00 PM)', () => {
  const plain = draw()
  const listed = sectionOf(plain, 'here')
  expect(listed).toMatch(/<\/button><\/span><span class="rt"><button class="act fav" data-favlogo="starred" aria-pressed="false" title="Add to Favorites" aria-label="Add to Favorites"><\/button><span class="ra">[\s\S]*?<\/span><span class="pill st-idle solo"/)
  // The star is said once: no logo button, no ★ after the title or on the logo, and no ⋯ item, the pinned card included.
  expect(plain).not.toContain('class="lg')
  expect(plain).not.toContain('>Add to Favorites</button>')
  expect(plain.slice(0, plain.indexOf('data-group="here"'))).toMatch(/<span class="sr">Idle<\/span><span class="cpw"><button class="act cpy"[^>]*>[\s\S]*?<\/button><\/span><span class="rt"><button class="act fav" data-favlogo="front" aria-pressed="false"/)
  expect(plain).not.toContain('class="star')
  expect(plain).not.toContain('data-group="favorites"')
  const html = draw({ favorites: ['starred', 'asker'] })
  expect(html).toContain('<button class="act fav on" data-favlogo="starred" aria-pressed="true" title="Remove from Favorites" aria-label="Remove from Favorites"></button>')
  expect(html).not.toContain('class="star')
  // Pinned card, then Favorites, then the grouping.
  expect(html.indexOf('front-pin')).toBeLessThan(html.indexOf('data-group="favorites"'))
  expect(html.indexOf('data-group="favorites"')).toBeLessThan(html.indexOf('data-group="here"'))
  const favs = sectionOf(html, 'favorites')
  expect(favs).toContain('<b>Favorites</b> <span class="n">2</span>')
  // A group header is its icon, name and count; no row of colored dots (owner video, 2026-10-27 9:24 AM).
  expect(html).not.toContain('class="dots"')
  // Favorites keep the order they were starred or dragged into (owner, 2026-12-09); a copy asks with its question only, so its answers exist once.
  expect(ids(favs)).toEqual(['starred', 'asker'])
  expect(favs).toContain('Ship it?')
  expect(favs).not.toContain('data-choice')
  expect(ids(sectionOf(html, 'here'))).toEqual(['asker', 'front', 'starred'])
  // Listed cards show the question only by default; Settings > Asks on listed cards puts the answers back.
  expect(sectionOf(html, 'here')).not.toContain('data-choice="y"')
  expect(sectionOf(draw({ favorites: ['starred', 'asker'], cards: { asks: 'answers' } }), 'here')).toContain('data-choice="y"')
  // Settings > Favorites group off: the stars stay, the group goes.
  const off = draw({ favorites: ['starred'], cards: { favorites: false } })
  expect(off).not.toContain('data-group="favorites"')
  expect(off).toContain('<button class="act fav on" data-favlogo="starred" aria-pressed="true"')
})

test('a card whose agent has not spoken yet marks your prompt "You:", on the list and on the pinned card', () => {
  const quiet = row({ sessionId: 'new', title: 'New one', tabHere: true, tabIndex: 1, phase: 'running', liveStatus: 'running', request: { headline: 'Fix the **login** page' } })
  const html = bothPanels([quiet], NOW, { selectedId: null, frontId: 'new', here: HERE, prefs: DEFAULT_SESSION_PREFS })
  expect(html.match(/<div class="line said you"><b>You:<\/b> Fix the login page<\/div>/g)).toHaveLength(2)
  // Once the agent says something, that is the line, unmarked.
  const spoke = bothPanels([{ ...quiet, lastResponse: 'On it.' }], NOW, { selectedId: null, frontId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS })
  expect(spoke).toContain('<div class="line said">On it.</div>')
  expect(spoke).not.toContain('You:')
})

test('a click on the title renames a Claude session with a tab here, on the pinned card and in the list (owner video, 2026-11-24 5:56 PM); any other pinned title copies the session', () => {
  const pinned = (o: Partial<SessionLike>) => {
    const html = bothPanels([row({ sessionId: 'p', tabHere: true, tabIndex: 1, ...o })], NOW, { selectedId: null, frontId: 'p', here: HERE, prefs: DEFAULT_SESSION_PREFS })
    return html.slice(html.indexOf('front-pin'), html.indexOf('data-group='))
  }
  expect(pinned({})).toContain('<span class="ttl rn" data-keep data-ttl="T" data-rename="1" title="T\nClick to rename">T</span>')
  // ⋯ carries no Rename, since the title renames (owner, 2026-12-11 11:42 PM).
  expect(pinned({})).not.toContain('data-act="rename"')
  expect(pinned({ agentType: 'codex' })).toContain('<span class="ttl cp" data-keep data-ttl="T" data-rename="0" title="T\nClick to copy a handoff: what you asked, where it got to, what it made">T</span>')
  expect(pinned({ agentType: 'codex' })).not.toContain('data-act="rename"')
  // A listed card renames the same way.
  const listed = (o: Partial<SessionLike>) => bothPanels([row({ sessionId: 'p', tabHere: true, tabIndex: 1, ...o })], NOW, { selectedId: null, frontId: null, here: HERE, prefs: DEFAULT_SESSION_PREFS })
  expect(listed({})).toContain('<span class="ttl rn" data-keep data-ttl="T" data-rename="1" title="T\nClick to rename">T</span>')
  expect(listed({})).not.toContain('data-act="rename"')
  // Another harness, or a Claude session with no tab here, keeps a plain title.
  expect(listed({ agentType: 'codex' })).not.toContain('data-rename')
  expect(listed({ tabHere: false, host: 'yosemite-m2', context: 'headless' })).not.toContain('data-rename')
})

test('the overview is the front tab\'s card alone with its answers; the list pins nothing; with no tab in front the overview says how to fill it (owner, 2026-12-11 4:30 AM)', () => {
  const opts = { selectedId: null, frontId: 'asker', here: HERE, prefs: DEFAULT_SESSION_PREFS }
  const overview = renderOverview(ROWS, NOW, opts)
  expect(ids(overview)).toEqual(['asker'])
  expect(overview).toContain('data-choice="y"')
  expect(overview).not.toContain('<section')
  expect(overview).not.toContain('fc-grip')
  const list = renderSessions(ROWS, NOW, opts)
  expect(list).not.toContain('front-pin')
  expect(list).toContain('<section')
  // With no tab in front, Next still leads, above the line that says how to fill it (owner, 2026-12-19).
  expect(renderOverview(ROWS, NOW, { ...opts, frontId: null })).toMatch(/^<nav class="ov-nav"[^]*<\/nav><div class="empty">Bring an agent tab to the front and its overview shows here.<\/div>$/)
  // Settings > Activity bar on the overview: off draws an empty slot, on draws the bar there.
  const busy = ROWS.map((r) => (r.sessionId === 'asker' ? { ...r, activityHistogram: { startMs: NOW - 60_000, endMs: NOW, buckets: [{ tools: 3 }, { tools: 1 }] } } : r))
  expect(renderOverview(busy, NOW, opts)).toContain('<div class="fc-bar"></div>')
  expect(renderOverview(busy, NOW, { ...opts, cards: { ...DEFAULT_CARD_SETTINGS, activityBar: true } })).toContain('<div class="fc-bar"><div class="seek"')
})

test('Settings > Cards: the activity bar on the overview is off by default and a checkbox that writes its own key; the list has no off switch', () => {
  expect(cardSettings(undefined)).toMatchObject({ activityBar: false, favorites: true })
  expect(cardSettings(undefined)).not.toHaveProperty('list')
  const s = getDefaultSettings()
  expect(applyPanelSetting(s, 'cards.activityBar', true)?.cards).toMatchObject({ activityBar: true })
  expect(applyPanelSetting(s, 'cards.list', false)).toBeNull()
  const html = renderPanelSettings({ settings: s, devices: null, defaultAgentTitle: 'Claude', secondaryAgentTitle: 'Codex', modifier: '⌘⇧', leadSpeak: false, list: { view: 'default', sort: 'tab', group: 'topic', ended: 'off', sections: 'needs', ordered: false } })
  expect(html).toContain('<b>Activity bar on the overview</b>')
  expect(html).toMatch(/data-setting="cards.activityBar"(?! checked)/)
  expect(html).not.toContain('Show the session list')
  expect(html).toContain('data-setting="cards.favorites" checked')
})

test('Settings round-trip every Asks choice; previews and the state pill are parts of their own, on by default (owner, 2026-10-22 12:30 PM)', () => {
  expect(cardSettings(undefined)).toMatchObject({ asks: 'question', previews: true, state: true })
  for (const asks of ['answers', 'question', 'off'] as const) expect(cardSettings({ asks }).asks).toBe(asks)
  expect(applyPanelSetting(getDefaultSettings(), 'cards.previews', false)?.cards).toMatchObject({ previews: false })
  expect(applyPanelSetting(getDefaultSettings(), 'cards.state', false)?.cards).toMatchObject({ state: false })
})

test('⇅ > View > Default draws listed cards as the title row, the latest line and what it made; Compact drops the line; Extended keeps the rest (owner, 2026-10-22 1:02 PM; owner video, 2026-12-10 8:32 PM)', () => {
  expect(readSessionPrefs(undefined).view).toBe('default')
  // A Compact saved before v6 was what Default is now, so it keeps its look.
  expect(readSessionPrefs({ view: 'compact', v: 5 }).view).toBe('default')
  expect(readSessionPrefs({ view: 'compact', v: 6 }).view).toBe('compact')
  expect(readSessionPrefs({ view: 'extended', v: 5 }).view).toBe('extended')
  const thumbs = () => [{ uri: 'data:x', path: '/a.png', label: 'a.png' }]
  const at = (view: 'default' | 'compact' | 'extended') => bothPanels(ROWS, NOW, { selectedId: 'front', frontId: 'front', here: HERE, prefs: { ...DEFAULT_SESSION_PREFS, view }, cards: DEFAULT_CARD_SETTINGS, thumbsFor: thumbs })
  const compact = at('default')
  expect(compact).toContain('data-pref="view" data-value="default"><span class="ck">✓</span>Default')
  const listed = compact.slice(compact.indexOf('data-group="here"'))
  expect(listed).toMatch(/class="card st-asks compact/)
  expect(listed).not.toContain('class="thumbs"')
  expect(listed).not.toContain('class="ask')
  expect(listed).toContain('<span class="pill st-asks solo" title="Asks" role="img" aria-label="Asks"><i></i></span>')
  // One line under the title: a listed Default card draws the update alone when there is one (owner, 2026-12-09 6:13 AM).
  const posted = bothPanels([{ ...ROWS[1]!, updates: [{ title: 'Shipped 1.2', detail: '', atMs: NOW - 60_000, level: 'milestone' }] } as never], NOW, { selectedId: null, here: HERE, prefs: { ...DEFAULT_SESSION_PREFS, view: 'default' }, cards: DEFAULT_CARD_SETTINGS })
  expect(posted).toContain('Shipped 1.2')
  // Compact is the title row and what it made: no update line.
  const bare = atRest(bothPanels([{ ...ROWS[1]!, updates: [{ title: 'Shipped 1.2', detail: '', atMs: NOW - 60_000, level: 'milestone' }] } as never], NOW, { selectedId: null, here: HERE, prefs: { ...DEFAULT_SESSION_PREFS, view: 'compact' }, cards: DEFAULT_CARD_SETTINGS }))
  expect(bare).not.toContain('Shipped 1.2')
  expect(posted).not.toContain('class="line said"')
  // The pinned card is never compact and keeps its answers.
  expect(compact.slice(0, compact.indexOf('data-group'))).not.toContain(' compact')
  const full = at('extended')
  expect(full.slice(full.indexOf('data-group="here"'))).toContain('class="thumbs"')
  expect(full).not.toMatch(/class="card [^"]*compact/)
})

test('an ended card is its title, age and words: no pill, no ☆, how long it ran on the age\'s hover, and its icons on the last row (owner, 2026-11-06)', () => {
  const start = NOW - 26 * 3_600_000
  const ended = row({ sessionId: 'gone', title: 'Closing practice', phase: 'done', liveStatus: 'closed', startedAtMs: start, lastActivityMs: NOW - 3 * 3_600_000, lastResponse: 'Opening it.' })
  const card = (favs: string[]) => {
    const html = bothPanels([ended], NOW, { selectedId: null, here: HERE, prefs: { ...DEFAULT_SESSION_PREFS, ended: 'all', folded: [] }, favorites: new Set(favs) })
    return html.slice(html.indexOf('data-session="gone"'))
  }
  const html = card([])
  expect(html).not.toContain('class="pill')
  expect(html).not.toContain('ran 23h')
  expect(html).not.toContain('class="span"')
  expect(html).toContain('<span class="age" title="Ran 23h 0m: ')
  expect(html).not.toContain('data-favlogo="gone"')
  // A click opens it in place: ▶ Resume and how long it ran (owner video, 2026-11-07 3:11 AM).
  expect(html).toContain('<div class="ended-x"><button class="rsm" data-act="resume">')
  // Nothing made and only the machine to say: no last row (the age's hover names the machine), so ▶
  // sits on the title row beside ⧉ (owner, 2026-12-11 8:49 PM: "too much padding"); no ⋯.
  const top = html.slice(html.indexOf('class="top"'), html.indexOf('</div>', html.indexOf('class="top"')))
  expect(top).toContain('data-act="resume"')
  expect(html).not.toContain('class="cbot"')
  expect(html).not.toContain('class="cmore')
  // A favorite that ended keeps ★ so it can be unstarred.
  expect(card(['gone'])).toContain('data-favlogo="gone" aria-pressed="true"')
})

test("the pinned card's ⋯ is the agent tab's own actions with their keys, then Close the tab; no Rename, no favorite (owner, 2026-12-11 11:42 PM)", () => {
  const menu = (o: Partial<SessionLike>, here = HERE) => {
    const html = bothPanels([row({ sessionId: 'p', ...o })], NOW, { selectedId: null, frontId: 'p', here, prefs: DEFAULT_SESSION_PREFS })
    const at = html.indexOf('<div class="cmenu">')
    return at < 0 ? '' : html.slice(at, html.indexOf('</div>', at))
  }
  expect(menu({ tabHere: true, tabIndex: 1 }, { ...HERE, mac: true })).toBe('<div class="cmenu"><button data-act="detach">Send to background<span class="k">⌘B</span></button><button data-act="fork">Fork with a recap</button><button class="danger" data-act="close">Close the tab</button>')
  expect(menu({ tabHere: true, tabIndex: 1 })).toContain('<span class="k">Ctrl+B</span>')
})
