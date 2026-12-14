import { test, expect } from 'bun:test'
import manifest from '../../package.json'
import { hideCommand, overviewContainer, showCommands } from './pageFocus'

type Binding = { command: string; key?: string; mac?: string; when?: string; args?: unknown }
const bindings = manifest.contributes.keybindings as Binding[]

test('⌘S hides and restores the AGI panel only over a browser tab; ⌘⇧S is Save As again and Fork has no default key (owner, 2026-12-14: S reads as save, D is the right side panel)', () => {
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
  expect(bindings.filter((k) => k.mac === 'cmd+shift+s')).toEqual([])
  expect(bindings.filter((k) => k.command === 'agents.forkCurrentSession')).toEqual([])
})

test('hiding closes the bar that holds the panel; restoring reopens it and gives focus back to the page', () => {
  expect(hideCommand('auxiliary')).toBe('workbench.action.closeAuxiliaryBar')
  expect(hideCommand('primary')).toBe('workbench.action.closeSidebar')
  expect(showCommands('auxiliary')).toEqual(['workbench.action.toggleAuxiliaryBar', 'workbench.action.focusActiveEditorGroup'])
  expect(showCommands('primary')).toEqual(['workbench.action.toggleSidebarVisibility', 'workbench.action.focusActiveEditorGroup'])
})

test('⌘D shows and hides the panel on the window\'s right, wherever the Overview is (owner, 2026-12-14 8:30 AM: "the command d should be the right side panel"); ⌘; is the page beside the agent', () => {
  const cmdD = bindings.filter((k) => k.mac === 'cmd+d')
  expect(cmdD.map((k) => `${k.command} ${k.when}`)).toEqual([
    "workbench.action.toggleSidebarVisibility !editorTextFocus && config.workbench.sideBar.location == 'right'",
    "workbench.action.toggleAuxiliaryBar !editorTextFocus && config.workbench.sideBar.location != 'right'",
  ])
  expect(overviewContainer(false)).toBe('workbench.view.extension.agentsPanel')
  expect(overviewContainer(true)).toBe('workbench.view.extension.agentsProject')
  // The page moved off ⌘D to ⌘;, in an agent tab and on the page; ⌘L stays the page's address bar.
  expect(bindings.filter((k) => k.mac === 'cmd+;').map((k) => `${k.command} ${k.args ?? ''}`.trim())).toEqual(['agents.pagePanel.toggle terminal', 'agents.pagePanel.toggle'])
  expect(bindings.filter((k) => k.mac === 'cmd+l')).toEqual([])
})

test('a terminal hands ⌘D and ⌘; to the editor: every command on them skips the shell (Ctrl+Alt+D off a Mac would otherwise reach the agent)', () => {
  const skip = manifest.contributes.configurationDefaults['terminal.integrated.commandsToSkipShell'] as string[]
  for (const k of bindings.filter((b) => b.mac === 'cmd+d' || b.mac === 'cmd+;')) expect(skip).toContain(k.command)
})
