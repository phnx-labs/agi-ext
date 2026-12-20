import { test, expect } from 'bun:test'
import manifest from '../../package.json'
import { readFileSync } from 'fs'
import { join } from 'path'
import { applyPanelSetting, deviceSettingArgv, parseSettingsDevices, renderPanelSettings } from './panelSettings'
import { DEFAULT_CARD_SETTINGS, getDefaultSettings, panelHeader } from './settings'

const LIST = { view: 'default', sort: 'tab', group: 'topic', ended: 'off', ordered: false }

test('each Settings control writes its own key and nothing else', () => {
  const base = getDefaultSettings()
  base.quickLaunch = { slots: { '1': { agent: 'claude', runOn: 'balanced' } } }
  expect(applyPanelSetting(base, 'display.showSessionIdInTitles', false)?.display).toEqual({ ...base.display, showSessionIdInTitles: false })
  // A slot keeps its machine while its agent is unchanged, starts fresh for a new agent, and clears to none.
  expect(applyPanelSetting(base, 'quickLaunch.1', 'claude')?.quickLaunch?.slots?.['1']).toEqual({ agent: 'claude', runOn: 'balanced' })
  expect(applyPanelSetting(base, 'quickLaunch.1', 'codex')?.quickLaunch?.slots?.['1']).toEqual({ agent: 'codex' })
  expect(applyPanelSetting(base, 'quickLaunch.1', '')?.quickLaunch?.slots).toEqual({})
  expect(applyPanelSetting(base, 'display.prompts', true)).toBeNull()
  // A box hidden from Home's header is one key under home; Settings > Home shows brings it back.
  expect(applyPanelSetting(base, 'home.review', false)?.home).toEqual({ pages: true, arts: true, review: false, issues: true })
  expect(applyPanelSetting(base, 'home.lane', false)).toBeNull()
  expect(applyPanelSetting(base, 'home.pages', 'no')).toBeNull()
  const hidden = renderPanelSettings({ settings: { ...base, home: { review: false } }, devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, list: LIST })
  expect(hidden).toMatch(/data-setting="home\.review"(?![^>]*checked)/)
  expect(hidden).toMatch(/data-setting="home\.pages"[^>]*checked/)
  expect(applyPanelSetting(base, 'quickLaunch.1', 'gemini')).toBeNull()
  const html = renderPanelSettings({ settings: base, devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, list: LIST })
  expect(manifest.contributes.commands.some((c) => c.command === 'agents.newSecondaryAgent')).toBe(true)
  expect(manifest.contributes.keybindings.some((k) => k.command === 'agents.newSecondaryAgent')).toBe(false)
  // ⌘⇧K is Home, which holds your pages; ⌘⇧B opens Pages, your pinned and recent pages (owner, 2026-12-07: "where did that go"); splits are gone and ⌘⇧V with them (owner, 2026-12-14: "we don't really need splitting").
  const on = (key: string) => manifest.contributes.keybindings.filter((k) => k.key === `ctrl+${key}` || k.mac === `cmd+${key}`).map((k) => `${k.command} ${k.key} ${k.mac}`)
  expect(on('shift+b')).toEqual(['agents.pages.open ctrl+shift+b cmd+shift+b'])
  expect(on('shift+k')).toEqual(['agents.sessions.open ctrl+shift+k cmd+shift+k'])
  expect(on('shift+v')).toEqual([])
  expect(manifest.contributes.commands.some((c) => /Split/.test(c.command))).toBe(false)
  expect(html).toMatch(/data-setting="secondaryAgent"[^>]*>(<option[^>]*>[^<]*<\/option>)*<option value="CX" selected>Codex/)
})

test('In the header: Lead on right after Sessions, Review and Issues off until checked (owner, 2026-12-19); the list\'s View and Sort sit below; Made is chips unless Settings asks for previews', () => {
  const base = getDefaultSettings()
  expect(panelHeader(base.header)).toEqual({ lead: true, prs: false, tickets: false, search: false, sort: false, pick: false })
  expect(applyPanelSetting(base, 'header.tickets', true)?.header).toEqual({ lead: true, prs: false, tickets: true, search: false, sort: false, pick: false })
  expect(applyPanelSetting(base, 'header.sessions', false)).toBeNull()
  expect(applyPanelSetting(base, 'header.prs', 'off')).toBeNull()
  expect(DEFAULT_CARD_SETTINGS.made).toBe('chips')
  expect(applyPanelSetting(base, 'cards.made', 'previews')?.cards?.made).toBe('previews')
  expect(applyPanelSetting(base, 'cards.made', 'tiles')).toBeNull()
  const html = renderPanelSettings({ settings: { ...base, header: { lead: false, search: true } }, devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, list: { view: 'compact', sort: 'name', group: 'off', ended: '25', sections: 'order', ordered: true } })
  expect(html).toContain('<input type="checkbox" data-setting="header.prs">')
  expect(html).toContain('<input type="checkbox" data-setting="header.search" checked>')
  for (const k of ['lead', 'tickets', 'sort', 'pick']) expect(html).toContain(`<input type="checkbox" data-setting="header.${k}">`)
  expect(html).toContain('<option value="compact" selected>Compact</option>')
  expect(html).toContain('<option value="name" selected>Name</option>')
  expect(html).toContain('data-setting="list.view"')
  expect(html).toContain('data-setting="list.group"')
  expect(html).toContain('<option value="off" selected>Off</option>')
  // Ended is a Settings choice (owner, 2026-11-16 2:44 AM), and a moved order can be reset.
  expect(html).toMatch(/data-setting="list\.ended"[^>]*>.*<option value="25" selected>Last 25<\/option>/)
  expect(html).toContain('<button class="rbtn" data-reset-order>Reset</button>')
  expect(html).toContain('data-setting="cards.made"')
})

test('Session cards: pickers and part toggles write cards.*; banners are the AGI Menu\'s, so there is no alert setting', () => {
  const base = getDefaultSettings()
  expect(applyPanelSetting(base, 'cards.asks', 'off')?.cards).toEqual({ ...DEFAULT_CARD_SETTINGS, asks: 'off' })
  // A click fronts the tab and an answer goes at once unless Settings says otherwise (owner video, 2026-10-17).
  expect(DEFAULT_CARD_SETTINGS.click).toBe('front')
  expect(DEFAULT_CARD_SETTINGS.answerUndo).toBe('off')
  expect(applyPanelSetting(base, 'cards.click', 'show')?.cards?.click).toBe('show')
  expect(applyPanelSetting(base, 'cards.answerUndo', 'five')?.cards?.answerUndo).toBe('five')
  // Each part of a card turns off on its own; a part takes only a boolean.
  expect(applyPanelSetting(base, 'cards.description', false)?.cards?.description).toBe(false)
  expect(applyPanelSetting(base, 'cards.state', false)?.cards?.state).toBe(false)
  expect(applyPanelSetting(base, 'cards.description', 'no')).toBeNull()
  expect(applyPanelSetting(base, 'cards.title', false)).toBeNull()
  expect(applyPanelSetting(base, 'cards.options', 'details')?.cards?.options).toBe('details')
  expect(applyPanelSetting(base, 'cards.question', 'full')?.cards?.question).toBe('full')
  expect(applyPanelSetting(base, 'cards.asks', 'loud')).toBeNull()
  expect(applyPanelSetting(base, 'notifications.enabled', true)).toBeNull()
  const html = renderPanelSettings({ devices: null, settings: { ...base, cards: { ...DEFAULT_CARD_SETTINGS, asks: 'question', chips: false } }, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, list: LIST })
  expect(html).toContain('<h3 class="st">Cards</h3>')
  expect(html).toMatch(/data-setting="cards\.asks"[^>]*><option value="answers">With answers<\/option><option value="question" selected>Question only<\/option><option value="off">Off<\/option>/)
  expect(html).toContain('<option value="titles" selected>Titles only</option>')
  expect(html).toContain('<option value="two" selected>Two lines</option>')
  expect(html).toContain('<input type="checkbox" data-setting="cards.chips">')
  expect(html).toContain('<input type="checkbox" data-setting="cards.description" checked>')
  expect(html).toContain('data-refresh')
  expect(html).not.toContain('Approval alerts')
  expect(html).not.toContain('notifications.')
})

const fleet = readFileSync(join(import.meta.dir, 'testdata', 'devices-list.json'), 'utf8')

test('Devices: draws the CLI\'s placement verdict per device and keeps every other setting', () => {
  const rows = parseSettingsDevices(fleet)
  const byName = Object.fromEntries(rows.map((d) => [d.name, d]))
  expect(byName['yosemite-s1']).toMatchObject({ enabled: true, preferred: true, autoSkip: null })
  expect(byName['yosemite-m5'].autoSkip).toBe('disk-low')
  expect(byName['mark-1']).toMatchObject({ enabled: false, autoSkip: 'off' })
  const html = renderPanelSettings({ settings: getDefaultSettings(), devices: { rows }, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, list: LIST })
  // One page in six sections, each holding only its own settings (owner, 2026-11-16 2:44 AM:
  // "make sure the whole settings page is also well organized"), a jump to each at the top.
  const order = ['Sessions', 'Cards', 'Header', 'Shortcuts', 'Pull requests, pages and more', 'Devices'].map((h) => html.indexOf(`<h3 class="st">${h}`))
  expect(html.indexOf('data-jump="set-devices"')).toBeLessThan(order[0])
  expect(html.match(/<h3 class="st">/g)?.length).toBe(6)
  expect(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1]))).toBe(true)
  expect(html).toContain('data-setting="display.autoLabelInTabTitles"')
  // A tab is named by its session; no setting puts harness text back.
  for (const gone of ['showLabelsInTitles', 'labelReplacesTitle', 'showLabelOnlyOnFocus', 'showFullAgentNames']) {
    expect(html).not.toContain(`data-setting="display.${gone}"`)
  }
  expect(html).toContain('data-setting="editor.markdownViewerEnabled"')
  // Preferred, eligible boxes lead; the CLI's reasons are drawn as words.
  expect(html.indexOf('<b>yosemite-s0</b>')).toBeLessThan(html.indexOf('<b>yosemite-m1</b>'))
  expect(html).toMatch(/<b>yosemite-m5<\/b><span class="dskip">disk low<\/span>/)
  expect(html).toMatch(/data-star="yosemite-s1" aria-pressed="true"/)
  // Boxes no checkbox can bring into the pool are one line each, not rows.
  expect(html).not.toContain('data-device="zion"')
  expect(html).toContain('<div class="doff">Personal, never auto: zion</div>')
  expect(html).toMatch(/<div class="doff">Not workers: [^<]*win-mini/)
  expect(html).toContain('<div class="doff">Offline: yosemite-m0, yosemite-m3, yosemite-m4</div>')
})

test('Devices: an older CLI is an upgrade message, a failed read says so', () => {
  expect(() => parseSettingsDevices('[{"name":"a"}]')).toThrow('agents upgrade')
  const html = renderPanelSettings({ settings: getDefaultSettings(), devices: { error: 'Devices could not be read: boom' }, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, list: LIST })
  expect(html).toContain('Devices could not be read: boom')
})

test('Devices: each control is one agents devices verb', () => {
  expect(deviceSettingArgv('yosemite-m1', 'enabled', false)).toEqual(['devices', 'disable', 'yosemite-m1'])
  expect(deviceSettingArgv('yosemite-m1', 'enabled', true)).toEqual(['devices', 'enable', 'yosemite-m1'])
  expect(deviceSettingArgv('yosemite-s0', 'preferred', true)).toEqual(['devices', 'config', 'yosemite-s0', 'auto-launch.preferred', 'on'])
  expect(deviceSettingArgv('yosemite-s0', 'preferred', false)).toEqual(['devices', 'config', 'yosemite-s0', 'auto-launch.preferred', '--unset'])
})

test('Lead: read answers aloud is a Settings switch for agents.lead.speak, not a speaker on the tab row', () => {
  const on = renderPanelSettings({ settings: getDefaultSettings(), devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: true, list: LIST })
  expect(on).toMatch(/<b>Lead reads answers aloud<\/b>.*<input type="checkbox" data-setting="lead.speak" checked>/)
})

test('Settings > Pages: a click opens the same tab until it is set to a new one; nothing else is accepted', () => {
  const base = getDefaultSettings()
  expect(applyPanelSetting(base, 'pages.click', 'new')?.pages).toEqual({ click: 'new' })
  expect(applyPanelSetting(base, 'pages.click', 'sideways')).toBeNull()
  const html = renderPanelSettings({ settings: base, devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', list: LIST })
  expect(html).toContain('A pinned or recent page in Pages (<kbd>⌘⇧B</kbd>) or on Home (<kbd>⌘⇧K</kbd>)')
  expect(html).toContain('<option value="same" selected>This tab</option>')
  expect(html).toContain('⌘-click does the other')
  const set = renderPanelSettings({ settings: { ...base, pages: { click: 'new' } }, devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: 'Ctrl+Shift+', list: LIST })
  expect(set).toContain('<option value="new" selected>A new tab</option>')
  expect(set).toContain('Ctrl-click does the other')
})

test('A page from an agent opens: the page panel right of, below or floating over the agent, or a browser tab, as agents.links.tabs', () => {
  const render = (linkTabs?: 'below' | 'beside' | 'floating' | 'reuse' | 'single' | 'new') => renderPanelSettings({ settings: getDefaultSettings(), devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, linkTabs, list: LIST })
  const chosen = (html: string) => html.match(/data-setting="links\.tabs"[\s\S]*?<option value="(\w+)" selected/)?.[1]
  const html = render()
  // It sits with the other page rows, under Pull requests, pages and more.
  expect(html.indexOf('A page from an agent opens')).toBeGreaterThan(html.indexOf('A page opens in'))
  expect(html.indexOf('A page from an agent opens')).toBeLessThan(html.indexOf('id="set-devices"'))
  // Right of the agent is the default (owner, 2026-12-08: a page below "is very hard to read").
  expect(chosen(html)).toBe('beside')
  expect(chosen(render('below'))).toBe('below')
  expect(chosen(render('floating'))).toBe('floating')
  // single and new are browser tabs too; the row never invents another choice for them.
  expect(chosen(render('single'))).toBe('reuse')
  expect(chosen(render('new'))).toBe('reuse')
  // Every choice is a value the setting accepts.
  const accepted = manifest.contributes.configuration.properties['agents.links.tabs'].enum
  for (const v of ['below', 'beside', 'floating', 'reuse']) expect(html).toContain(`<option value="${v}"`)
  for (const v of ['below', 'beside', 'floating', 'reuse']) expect(accepted).toContain(v)
})

// Owner, 2026-12-10: Settings shows the core keys, and a click on one changes it in Keyboard Shortcuts.
// Every key the page names is the command's real default in package.json, so the page cannot drift from it.
test('Shortcuts names each command with its real default key, and a click changes it in Keyboard Shortcuts', () => {
  const html = renderPanelSettings({ settings: getDefaultSettings(), devices: null, defaultAgentTitle: 'CC', secondaryAgentTitle: 'CX', modifier: '⌘⇧', leadSpeak: false, list: LIST })
  const keys = [...html.matchAll(/data-keys="([^"]+)"[^>]*>([^<]+)</g)].map((m) => ({ command: m[1], words: m[2] }))
  expect(keys.slice(0, 5).map((k) => `${k.words} ${k.command}`)).toEqual([
    '⌘B agents.detach', '⌘W workbench.action.closeActiveEditor', 'None agents.forkCurrentSession', '⌘⇧T agents.reopenLastSession', '⌘K agents.searchSessions',
  ])
  expect(keys.at(-1)).toEqual({ command: 'agents.lead.talk', words: 'None' })
  const mac = (words: string) => words.replace('⌘', 'cmd+').replace('⇧', 'shift+').toLowerCase()
  const bindings = manifest.contributes.keybindings as { command: string; mac?: string }[]
  for (const k of keys.filter((k) => k.command.startsWith('agents.') && k.words !== 'None')) {
    expect(bindings.some((b) => b.command === k.command && b.mac === mac(k.words))).toBe(true)
  }
  expect(bindings.filter((b) => b.command === 'agents.lead.talk')).toEqual([])
})
