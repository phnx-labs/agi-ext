// ⌘S while a browser tab is in front hides the AGI panel and brings it back, as Arc's ⌘S
// does. VS Code clears `activeAuxiliary`/`activeViewlet` once a bar closes, so the bar the
// panel was hidden from is remembered in the `agents.project.hiddenFor` context key; and
// reopening a bar focuses it, so focus goes back to the page.

export type PanelBar = 'auxiliary' | 'primary';

export const HIDDEN_FOR_KEY = 'agents.project.hiddenFor';

export function isPanelBar(v: unknown): v is PanelBar {
  return v === 'auxiliary' || v === 'primary';
}

/** The command that closes the bar holding the panel. */
export function hideCommand(bar: PanelBar): string {
  return bar === 'auxiliary' ? 'workbench.action.closeAuxiliaryBar' : 'workbench.action.closeSidebar';
}

/** Reopen the bar (it shows its last container, the panel), then give focus back to the page. */
export function showCommands(bar: PanelBar): string[] {
  return [
    bar === 'auxiliary' ? 'workbench.action.toggleAuxiliaryBar' : 'workbench.action.toggleSidebarVisibility',
    'workbench.action.focusActiveEditorGroup',
  ];
}

/** Where Show the Overview goes: its own view, or the AGI panel when Settings › Overview pins it there (owner, 2026-12-11). */
export function overviewContainer(top: boolean): string {
  return top ? 'workbench.view.extension.agentsProject' : 'workbench.view.extension.agentsPanel';
}
