// The sidebar lists the agents this window runs, by what binds a session to it (its tab's terminal,
// or ⌘B's record of a session sent to the background from it), never by its folder.
// testdata/session-rows.this-window.json is cut down from zion's `agents ps --json --local` on
// 2026-12-21 (ids, hosts, windows, tab numbers, terminal ids and attribution kept; titles and paths
// neutralized): two Ghostty agents filed under the project in its repository were drawn in the
// VSCodium window's list (owner, 2026-12-21: "only show agents running in this workspace, not agents
// from other software"). Added to it: 4f3fdb7d as ⌘B leaves a tab here (background, no tab), the
// other-window tab from session-rows.window-tabs.json, and a headless run of the project.
import { test, expect } from 'bun:test'
import * as fs from 'fs'
import * as path from 'path'
import { DEFAULT_SESSION_PREFS, heldHere, projectSessions, renderSessions, type SessionHere, type SessionLike } from './projectPanel'

type Row = SessionLike & { cwd?: string; windowId?: string | null; tabIndex?: number | null }
const ROWS: Row[] = JSON.parse(fs.readFileSync(path.join(__dirname, 'testdata', 'session-rows.this-window.json'), 'utf8'))
const THIS_WINDOW = 'someValue.sessionId-42242'
const tab = (r: Row) => r.windowId === THIS_WINDOW && r.tabIndex != null
const NOW = Date.parse('2026-12-21T14:00:00Z')
const HERE: SessionHere = { device: 'zion', localHost: 'codium', workspace: 'agents', editor: 'vscodium', editorName: 'VSCodium', icons: {} }
const prefs = { ...DEFAULT_SESSION_PREFS, group: 'off' as const }
const id = (p: string) => ROWS.find((r) => r.sessionId.startsWith(p))!.sessionId
const [TAB, SENT, GHOSTTY, GHOSTTY2, OTHER_WINDOW, HEADLESS] = ['03c87c4a', '4f3fdb7d', 'f7420d03', '6d564d7d', 'c106a56b', '9a1e0b77'].map(id)
const ids = (rows: Row[]) => rows.map((r) => r.sessionId).sort()
const drawn = (rows: Row[]) => rows.map((r) => ({ ...r, tabHere: tab(r), tabIndex: r.tabIndex ?? undefined }))

test('every row is in the project and its repository, so the folder cannot tell them apart', () => {
  expect(ROWS.every((r) => r.confirmedProject === 'rush' && r.cwd === '/Users/example/src/agents')).toBe(true)
  expect(ids(projectSessions(ROWS, 'rush', undefined, tab))).toEqual([TAB, SENT, GHOSTTY, GHOSTTY2, OTHER_WINDOW, HEADLESS].sort())
})

test('the window scope keeps its tab and what it sent to the background, and nothing running elsewhere', () => {
  const held = (r: Row) => heldHere(r, tab(r), new Set([SENT]))
  const window = projectSessions(ROWS, 'rush', undefined, held, 'window')
  expect(ids(window)).toEqual([TAB, SENT].sort())
  // A background run this window did not send (headless, or ⌘B in another window) stays out.
  expect(ids(projectSessions(ROWS, 'rush', undefined, (r: Row) => heldHere(r, tab(r), new Set()), 'window'))).toEqual([TAB])
  const html = renderSessions(drawn(window), NOW, { selectedId: null, here: HERE, prefs })
  for (const s of [TAB, SENT]) expect(html).toContain(`data-session="${s}"`)
  for (const s of [GHOSTTY, GHOSTTY2, OTHER_WINDOW, HEADLESS]) expect(html).not.toContain(s)
})

test('Home draws the whole project, Ghostty and the other window included', () => {
  const board = renderSessions(drawn(projectSessions(ROWS, 'rush', undefined, tab)), NOW, { selectedId: null, here: HERE, prefs, board: true })
  for (const s of [GHOSTTY, GHOSTTY2, OTHER_WINDOW]) expect(board).toContain(`data-session="${s}"`)
})

test('a window running no agent says so, and where the rest of the project is', () => {
  expect(renderSessions([], NOW, { selectedId: null, here: HERE, prefs })).toContain('No agent in this window right now. The Sessions tab lists the rest of the project.')
  expect(renderSessions([], NOW, { selectedId: null, here: HERE, prefs, board: true })).toContain('No sessions on this project right now.')
})
