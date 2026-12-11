import { test, expect } from 'bun:test'
import manifest from '../../package.json'
import { hideCommand, showCommands } from './pageFocus'

type Binding = { command: string; key?: string; mac?: string; when?: string; args?: unknown }
const bindings = manifest.contributes.keybindings as Binding[]

test('⌘S hides and restores the AGI panel only over a browser tab; ⌘⇧S forks an agent tab (owner, 2026-12-10)', () => {
  const cmdS = bindings.filter((k) => k.mac === 'cmd+s')
  expect(cmdS.map((k) => `${k.command} ${k.args ?? ''}`.trim())).toEqual([
    'agents.project.hideForPage auxiliary',
    'agents.project.hideForPage primary',
    'agents.project.showForPage auxiliary',
    'agents.project.showForPage primary',
  ])
  // Every ⌘S is scoped to the browser tab, so Save keeps ⌘S in a text editor.
  for (const k of cmdS) expect(k.key).toBe('ctrl+s')
  for (const k of cmdS) expect(k.when).toStartWith("activeEditor == 'workbench.editor.browser' && ")
  for (const k of cmdS) expect(k.when).not.toContain('||')
  // Restore never depends on activeAuxiliary/activeViewlet: VS Code clears them once the bar closes.
  // Each restore carries its bar, so it needs no state the extension host could lose.
  for (const k of cmdS.slice(2)) expect(k.when).not.toMatch(/activeAuxiliary|activeViewlet/)
  expect(bindings.filter((k) => k.mac === 'cmd+shift+s').map((k) => k.command)).toEqual(['agents.forkCurrentSession'])
})

test('hiding closes the bar that holds the panel; restoring reopens it and gives focus back to the page', () => {
  expect(hideCommand('auxiliary')).toBe('workbench.action.closeAuxiliaryBar')
  expect(hideCommand('primary')).toBe('workbench.action.closeSidebar')
  expect(showCommands('auxiliary')).toEqual(['workbench.action.toggleAuxiliaryBar', 'workbench.action.focusActiveEditorGroup'])
  expect(showCommands('primary')).toEqual(['workbench.action.toggleSidebarVisibility', 'workbench.action.focusActiveEditorGroup'])
})
