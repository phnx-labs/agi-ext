// The sidebar lists the agents this window runs. testdata/session-rows.this-window.json is cut
// down from zion's `agents ps --json --local` on 2026-12-21 (ids, hosts, windows, tab numbers
// and attribution kept; titles and paths neutralized): an agent running in Ghostty in the
// project's repository, filed under the project, was drawn in the VSCodium window's list as if
// it were one of its tabs (owner, 2026-12-21: "only show agents running in this workspace").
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
const GHOSTTY = 'f7420d03-d0d6-4c39-8bc5-a1d01ca8ad72'
const TAB = '03c87c4a-3fad-4a76-a586-e25a12b6776b'

test('the project scope holds the Ghostty agent; the window scope holds only what this window runs', () => {
  const project = projectSessions(ROWS, 'rush', undefined, tab)
  expect(project.map((r) => r.sessionId).sort()).toEqual([TAB, GHOSTTY])
  // What the sidebar reads: the window scope keeps what this window holds (a tab here; none sent to the background).
  const held = (r: Row) => heldHere(r, tab(r), new Set())
  const window = projectSessions(ROWS, 'rush', undefined, held, 'window')
  expect(window.map((r) => r.sessionId)).toEqual([TAB])
  const listed = window.map((r) => ({ ...r, tabHere: tab(r), tabIndex: r.tabIndex ?? undefined }))
  const html = renderSessions(listed, NOW, { selectedId: null, here: HERE, prefs })
  expect(html).toContain(`data-session="${TAB}"`)
  expect(html).not.toContain(GHOSTTY)
  // The Sessions tab still draws the whole project, Ghostty included.
  const board = renderSessions(project.map((r) => ({ ...r, tabHere: tab(r), tabIndex: r.tabIndex ?? undefined })), NOW, { selectedId: null, here: HERE, prefs, board: true })
  expect(board).toContain(`data-session="${GHOSTTY}"`)
})

test('a window running no agent says so, and where the rest of the project is', () => {
  expect(renderSessions([], NOW, { selectedId: null, here: HERE, prefs })).toContain('No agent in this window right now. The Sessions tab lists the rest of the project.')
  expect(renderSessions([], NOW, { selectedId: null, here: HERE, prefs, board: true })).toContain('No sessions on this project right now.')
})
