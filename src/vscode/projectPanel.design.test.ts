// The Project panel's design rules (AGENTS.md, "Design rules") that live in its CSS: a change
// that breaks one fails here. Change a rule only on the owner's word, and this test with it.
import { expect, mock, test } from 'bun:test';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const css = shell('vscode-webview:').match(/<style[^>]*>([\s\S]*?)<\/style>/)![1]!;
const plainCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
// A selector list split on its top-level commas, never those inside :is(…).
const split = (list: string) => { const out: string[] = []; let depth = 0, cur = ''; for (const ch of list) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { out.push(cur.trim()); cur = ''; } else cur += ch; } return [...out, cur.trim()]; };
const rules = [...plainCss.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sels: split(m[1]!), body: m[2]! }));
const reduced = [...plainCss.matchAll(/@media \(prefers-reduced-motion: reduce\) \{((?:[^{}]*\{[^}]*\})*)\s*\}/g)].map((m) => m[1]!).join(' ');
const rule = (sel: string) => [...plainCss.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => split(m[1]!).includes(sel)).map((m) => m[2]!).join(';');

test('rule 1: working is a solid green dot that beats like a heart, with no ring; done is the same green, still', () => {
  expect(rule('.st-working.pill i')).toContain('animation: heartbeat');
  // No ring of any shape on the working dot: no ::before/::after on it, no outline, border or shadow.
  const working = rules.filter((r) => r.sels.some((x) => x.includes('st-working') && /\bi(::?(before|after))?$/.test(x)));
  expect(working.length).toBeGreaterThan(0);
  expect(working.flatMap((r) => r.sels).filter((x) => x.includes('st-working') && /i::?(before|after)$/.test(x))).toEqual([]);
  for (const r of working) expect(r.body).not.toMatch(/outline|border|box-shadow/);
  expect(rule('.pill.st-met i')).toContain('var(--r-ok)');
  expect(rule('.pill.st-met i')).not.toContain('animation');
  expect(css).toMatch(/@keyframes heartbeat\s*\{/);
});

test('rule 4: the dots, a new ask\'s glow and the clicked ring all stop under prefers-reduced-motion', () => {
  expect(reduced).not.toBe('');
  for (const sel of ['.st-working.pill i', '.chip.mi .pd-run', '.pill.st-asks i::after', '.pill.st-stuck i::after', '.card.fresh', '.card.flash', '.ring .arc']) expect(reduced).toContain(sel);
});

test('rule 2: hover reveals icons in a slot they always hold, so the title never changes width', () => {
  // ⧉ (and ↗ or ▶ on a title-row-only card) before the three slots, and ☆ in the star's slot.
  for (const sel of ['.top .cpw > *', '.rt .fav:not(.on)']) {
    expect(rule(sel)).toContain('visibility: hidden');
    expect(rule(sel)).not.toContain('display');
  }
  // Nothing on a listed card's title row toggles display on hover.
  const hovered = rules.filter((r) => r.sels.some((x) => /:hover/.test(x) && /\.top \.cpw|\.rt /.test(x)));
  expect(hovered.length).toBeGreaterThan(0);
  for (const r of hovered) expect(r.body).not.toMatch(/display\s*:/);
});

test('the Overview keeps what you asked and your pictures above a timeline that scrolls alone, capped by the card or, at the top of the panel, the viewport (owner, 2026-12-12 12:19 AM)', () => {
  expect(css).toContain('.card.front .fc-body > .fc-latest { flex: 0 1 auto; min-height: 0; max-height: 30%; overflow-y: auto;')
  expect(css).toContain('.fc-lead { flex: 0 1 auto; min-height: 0; max-height: 60%;')
  expect(css).toContain('.card.front .fc-body > .fc-scroll { min-height: 64px; }')
  // At the top the card hugs its content: a percentage has nothing to measure, so the cap is in vh.
  expect(css).toContain('.front-pin.top .fc-body > .fc-lead, .front-pin.top .fc-body > .fc-latest { max-height: 24vh; }')
  // Same specificity as the card's caps, so it must come after them to win.
  const top = css.indexOf('.front-pin.top .fc-body > .fc-lead, .front-pin.top .fc-body > .fc-latest')
  expect(top).toBeGreaterThan(css.indexOf('.card.front .fc-body > .fc-latest {'))
  expect(top).toBeGreaterThan(css.indexOf('.fc-lead { flex: 0 1 auto;'))
})

test('a selected card or settings row is outlined in faint gold all the way round, with no side rail (owner, 2026-12-12 1:57 AM)', () => {
  expect(css).toContain('.card.sel { background: var(--r-glass-hover); border-color: color-mix(in srgb, var(--r-gold-line) 55%, transparent); }')
  expect(css).not.toContain('inset 2px 0 0 var(--r-gold-line); }\n  /* Selected')
  expect(css).toContain('.srow.sel { background: var(--r-glass-hover); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--r-gold-line) 55%, transparent); }')
})

test('a listed card’s Made row is one line that scrolls sideways; the right sidebar’s Overview wraps its onto lines (owner, 2026-12-19, reversing a revert)', () => {
  expect(css).toContain('.cstrip { display: flex; gap: 4px; align-items: center; flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden;')
  // Only the Overview view's body carries .overview, so the card pinned atop the list keeps one line.
  expect(css).toContain('body.overview .card.front .fc-made .cstrip { flex-wrap: wrap; row-gap: 4px; }')
  expect(css.match(/flex-wrap: wrap; row-gap: 4px/g)).toHaveLength(1)
  expect(shell('csp', '', 'overview')).toContain('<body class="overview">')
  expect(shell('csp', '', 'panel')).toContain('<body>')
  expect(css).not.toContain('.mover')
})
