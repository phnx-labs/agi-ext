import { test, expect } from 'bun:test'
import manifest from '../../package.json'
import { hideCommand, overviewContainer, showCommands } from './pageFocus'

type Binding = { command: string; key?: string; mac?: string; when?: string; args?: unknown }
const bindings = manifest.contributes.keybindings as Binding[]

test('⌘S hides and restores the AGI panel only over a browser tab; ⌘⇧S is Save As again and ⌘⇧D forks an agent tab (owner, 2026-12-14: S reads as save)', () => {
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
  expect(bindings.filter((k) => k.mac === 'cmd+shift+d').map((k) => `${k.command} ${k.key} ${k.when}`)).toEqual(['agents.forkCurrentSession ctrl+shift+d terminalFocus && agents.activeIsAgent'])
})

test('hiding closes the bar that holds the panel; restoring reopens it and gives focus back to the page', () => {
  expect(hideCommand('auxiliary')).toBe('workbench.action.closeAuxiliaryBar')
  expect(hideCommand('primary')).toBe('workbench.action.closeSidebar')
  expect(showCommands('auxiliary')).toEqual(['workbench.action.toggleAuxiliaryBar', 'workbench.action.focusActiveEditorGroup'])
  expect(showCommands('primary')).toEqual(['workbench.action.toggleSidebarVisibility', 'workbench.action.focusActiveEditorGroup'])
})

test('⌘D shows and hides the Overview on the right; with the Overview at the top of the AGI panel it shows and hides whatever panel is on the right, never the AGI panel (owner, 2026-12-14 2:25 AM: "when I do command d it should still hide the side panel on the right"); ⌘; is the page beside the agent', () => {
  const cmdD = bindings.filter((k) => k.mac === 'cmd+d')
  // A later binding wins when two match, so "show" comes first and each bar's close after it.
  expect(cmdD.map((k) => k.command)).toEqual(['agents.overview.show', 'workbench.action.closeSidebar', 'workbench.action.closeAuxiliaryBar', 'workbench.action.toggleSidebarVisibility', 'workbench.action.toggleAuxiliaryBar'])
  // A text editor keeps ⌘D as "add the next match".
  for (const k of cmdD) expect(k.when).toStartWith('!editorTextFocus')
  expect(cmdD[0]!.when).toBe('!editorTextFocus && !agents.overviewTop')
  const closes = cmdD.slice(1, 3)
  expect(closes.every((k) => k.when!.includes('!agents.overviewTop') && k.when!.endsWith("== 'workbench.view.extension.agentsPanel'"))).toBe(true)
  expect(closes.map((k) => k.when!.match(/(sideBarVisible && activeViewlet|auxiliaryBarVisible && activeAuxiliary)/)![1])).toEqual(['sideBarVisible && activeViewlet', 'auxiliaryBarVisible && activeAuxiliary'])
  // At the top: the bar on the window's right is the side bar when it sits right, else the secondary bar.
  expect(cmdD.slice(3).map((k) => k.when)).toEqual([
    "!editorTextFocus && agents.overviewTop && config.workbench.sideBar.location == 'right'",
    "!editorTextFocus && agents.overviewTop && config.workbench.sideBar.location != 'right'",
  ])
  expect(overviewContainer(false)).toBe('workbench.view.extension.agentsPanel')
  expect(overviewContainer(true)).toBe('workbench.view.extension.agentsProject')
  // The page moved off ⌘D to ⌘;, in an agent tab and on the page; ⌘L stays the page's address bar.
  expect(bindings.filter((k) => k.mac === 'cmd+;').map((k) => `${k.command} ${k.args ?? ''}`.trim())).toEqual(['agents.pagePanel.toggle terminal', 'agents.pagePanel.toggle'])
  expect(bindings.filter((k) => k.mac === 'cmd+l')).toEqual([])
  // Every view id a ⌘D binding names is one this extension contributes.
  const containers = Object.values(manifest.contributes.viewsContainers).flat().map((c) => `workbench.view.extension.${(c as { id: string }).id}`)
  for (const k of closes) expect(containers).toContain(k.when!.split("== '")[1]!.slice(0, -1))
})

test('a terminal hands ⌘D and ⌘; to the editor: every command on them skips the shell (Ctrl+Alt+D off a Mac would otherwise reach the agent)', () => {
  const skip = manifest.contributes.configurationDefaults['terminal.integrated.commandsToSkipShell'] as string[]
  for (const k of bindings.filter((b) => b.mac === 'cmd+d' || b.mac === 'cmd+;')) expect(skip).toContain(k.command)
})
