// This machine's tab onto a session running elsewhere (PHNX-4685): agents-cli puts
// `connection` on the observer entry for this machine while the reconnect loop waits
// for the host, or once the tab died with the agent still running. Rows are three of
// the owner's real sessions on yosemite-s1, from a `feed watch --json` capture on zion.
import { test, expect } from 'bun:test'
import * as fs from 'fs'
import * as path from 'path'
import { DEFAULT_SESSION_PREFS, renderSessions, tabConnectionOf, type SessionHere, type SessionLike } from './projectPanel'

const ROWS: SessionLike[] = JSON.parse(fs.readFileSync(path.join(__dirname, 'testdata', 'session-rows.tab-connection.json'), 'utf8'))
const NOW = Date.parse('2026-12-02T12:45:03Z')
const HERE: SessionHere = { device: 'zion', localHost: 'this-mac', workspace: 'muqsitnawaz', editor: 'vscodium', editorName: 'VSCodium', icons: {} }
const byTitle = (t: string) => ROWS.find((r) => (r as { title?: string }).title?.startsWith(t))!
const withTab = (r: SessionLike, connection?: { state: 'reconnecting' | 'dropped'; sinceMs?: number }, device = 'zion'): SessionLike =>
  ({ ...r, observers: [{ device, viewingIn: '', workspaceDir: '', ...(connection ? { connection } : {}) }] })
const draw = (rows: SessionLike[]) => renderSessions(rows, NOW, { selectedId: null, here: HERE, prefs: { ...DEFAULT_SESSION_PREFS, group: 'none' } })
const cardOf = (html: string, id: string) => { const i = html.indexOf(`data-session="${id}"`); return html.slice(html.lastIndexOf('<div class="card', i), html.indexOf('<div class="card', i + 1) >>> 0) }

test('only this machine\'s own entry counts, and an ended session has no tab state', () => {
  const seo = byTitle('Fix - Google SEO')
  expect(tabConnectionOf(withTab(seo, { state: 'dropped' }), HERE)).toEqual({ state: 'dropped' })
  expect(tabConnectionOf(withTab(seo, { state: 'dropped' }, 'pinnacles'), HERE)).toBeNull()
  expect(tabConnectionOf(withTab(seo), HERE)).toBeNull()
  expect(tabConnectionOf({ ...withTab(seo, { state: 'dropped' }), phase: 'done', liveStatus: 'closed' } as SessionLike, HERE)).toBeNull()
})

test('a reconnecting tab is a turning arc before the machine, how long on its hover; nothing to click', () => {
  const seo = byTitle('Fix - Google SEO')
  const card = cardOf(draw([withTab(seo, { state: 'reconnecting', sinceMs: NOW - 15 * 60_000 })]), seo.sessionId)
  expect(card).toContain('class="hst conn-reconnecting" title="Reconnecting to yosemite-s1 for 15m. The tab reattaches by itself."')
  expect(card).toContain('class="ic cn spin"')
  // The card's one time is its age, at the end of the row (owner video, 2026-12-04 9:25 AM).
  expect(card).not.toContain('class="cw"')
  expect(card).not.toContain('data-gone')
})

test('a gone tab is a crossed-out tab before the machine, and its ▶ reopens it by joining the agent', () => {
  const sec = byTitle('Secrets CLI as macOS app')
  const card = cardOf(draw([withTab(sec, { state: 'dropped', sinceMs: NOW - 24 * 60_000 })]), sec.sessionId)
  expect(card).toContain('data-gone="1"')
  expect(card).toContain('No tab here: it closed 24m ago. The agent is still running on yosemite-s1; click to reopen its tab.')
  expect(card).toContain('data-act="focus" title="Reopen its tab here; it joins the agent still running on yosemite-s1"')
})

test('a section counts the tabs it lost, and offers Reopen all only for more than one', () => {
  const rows = ['Fix - Google SEO', 'Secrets CLI as macOS app', 'Content - Pipelines'].map((t) => withTab(byTitle(t), { state: 'dropped' }))
  const two = draw([rows[0], rows[1], withTab(byTitle('Content - Pipelines'))])
  expect(two).toContain('2 without a tab</span>')
  expect(two).toContain('data-act="reopen-all" title="Reopen all 2 tabs; each joins its running agent">Reopen all</button>')
  const one = draw([rows[0], withTab(byTitle('Secrets CLI as macOS app'))])
  expect(one).toContain('1 without a tab</span>')
  expect(one).not.toContain('reopen-all')
  expect(draw(ROWS)).not.toContain('without a tab')
})

test('a row agents-cli no longer sees running offers no reopen, matching what the click can do', () => {
  const sec = byTitle('Secrets CLI as macOS app')
  expect(tabConnectionOf({ ...withTab(sec, { state: 'dropped' }), pidAlive: false }, HERE)).toBeNull()
  expect(tabConnectionOf(withTab(sec, { state: 'dropped' }, 'Zion.local'), HERE)).toEqual({ state: 'dropped' })
})

test('a folded section still counts its lost tabs but offers no Reopen all, since it draws no cards to reopen', () => {
  const rows = ['Fix - Google SEO', 'Secrets CLI as macOS app'].map((t) => withTab(byTitle(t), { state: 'dropped' }))
  const open = draw(rows)
  const key = open.match(/data-group="([^"]+)"/)![1]
  const folded = renderSessions(rows, NOW, { selectedId: null, here: HERE, prefs: { ...DEFAULT_SESSION_PREFS, group: 'none', folded: [key] } })
  expect(folded).toContain('2 without a tab</span>')
  expect(folded).not.toContain('reopen-all')
})

