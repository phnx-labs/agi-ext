import { test, expect } from 'bun:test'
import manifest from '../../package.json'
import { hideCommand, showCommands } from './pageFocus'

type Binding = { command: string; key?: string; mac?: string; when?: string; args?: unknown }
const bindings = manifest.contributes.keybindings as Binding[]

test('⌘S hides and restores the AGI panel only over a browser tab; ⌘⇧S stays New Shell (owner, 2026-12-03)', () => {
  const cmdS = bindings.filter((k) => k.mac === 'cmd+s')
  expect(cmdS.map((k) => `${k.command} ${k.args ?? ''}`.trim())).toEqual([
    'agents.project.hideForPage auxiliary',
    'agents.project.hideForPage primary',
    'agents.project.showForPage',
  ])
  // Every ⌘S is scoped to the browser tab, so Save keeps ⌘S in a text editor.
  for (const k of cmdS) expect(k.key).toBe('ctrl+s')
  for (const k of cmdS) for (const part of k.when!.split('||')) expect(part).toContain("activeEditor == 'workbench.editor.browser'")
  // Restore never depends on activeAuxiliary/activeViewlet: VS Code clears them once the bar closes.
  expect(cmdS[2].when).not.toMatch(/activeAuxiliary|activeViewlet/)
  expect(bindings.filter((k) => k.mac === 'cmd+shift+s').map((k) => k.command)).toEqual(['agents.newShell'])
})

test('hiding closes the bar that holds the panel; restoring reopens it and gives focus back to the page', () => {
  expect(hideCommand('auxiliary')).toBe('workbench.action.closeAuxiliaryBar')
  expect(hideCommand('primary')).toBe('workbench.action.closeSidebar')
  expect(showCommands('auxiliary')).toEqual(['workbench.action.toggleAuxiliaryBar', 'workbench.action.focusActiveEditorGroup'])
  expect(showCommands('primary')).toEqual(['workbench.action.toggleSidebarVisibility', 'workbench.action.focusActiveEditorGroup'])
})
