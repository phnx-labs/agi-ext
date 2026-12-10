// The page panel beside the agent: each tab's pages in the order they were opened,
// and the one it shows. Which tab is in front, and whether the panel is hidden, is the
// controller's (`src/vscode/pagePanel.vscode.ts`); this is only the per-tab list.

interface Pages { urls: string[]; at: number }

export class PagePanelState {
  private readonly byTab = new Map<string, Pages>();

  /** Shows `url` for `tab`: an already-listed page becomes current again, a new one is added last. */
  show(tab: string, url: string): void {
    const pages = this.byTab.get(tab) ?? { urls: [], at: 0 };
    const at = pages.urls.indexOf(url);
    if (at >= 0) pages.at = at;
    else pages.at = pages.urls.push(url) - 1;
    this.byTab.set(tab, pages);
  }

  /** The page `tab` shows, if it has any. */
  current(tab: string): string | undefined {
    const pages = this.byTab.get(tab);
    return pages?.urls[pages.at];
  }

  /** Where the page `tab` shows sits in its list, from 0. */
  position(tab: string): number {
    return this.byTab.get(tab)?.at ?? 0;
  }

  /** Every page `tab` has, in the order they were opened. */
  pages(tab: string): readonly string[] {
    return this.byTab.get(tab)?.urls ?? [];
  }

  /** How many pages `tab` has. */
  count(tab: string): number {
    return this.byTab.get(tab)?.urls.length ?? 0;
  }

  /** Moves `tab` to its previous (-1) or next (1) page, wrapping; the page it now shows. */
  flip(tab: string, dir: -1 | 1): string | undefined {
    const pages = this.byTab.get(tab);
    if (!pages || pages.urls.length === 0) return undefined;
    pages.at = (pages.at + dir + pages.urls.length) % pages.urls.length;
    return pages.urls[pages.at];
  }

  /** The current page of `tab` navigated to `url` inside the panel; a page already listed elsewhere is dropped there. */
  navigated(tab: string, url: string): void {
    const pages = this.byTab.get(tab);
    if (!pages || pages.urls[pages.at] === url) return;
    const dup = pages.urls.indexOf(url);
    pages.urls[pages.at] = url;
    if (dup >= 0) {
      pages.urls.splice(dup, 1);
      if (dup < pages.at) pages.at -= 1;
    }
  }

  /** Moves every page of `from` to the end of `to`'s list, the one `from` showed becoming `to`'s
   *  current page; `from` is forgotten. A session whose card opened pages gets a tab here. */
  adopt(from: string, to: string): void {
    const pages = this.byTab.get(from);
    if (!pages) return;
    const current = pages.urls[pages.at];
    for (const url of pages.urls) this.show(to, url);
    if (current) this.show(to, current);
    this.byTab.delete(from);
  }

  /** Forgets a tab that closed. */
  forget(tab: string): void {
    this.byTab.delete(tab);
  }
}
