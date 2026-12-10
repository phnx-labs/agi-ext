// The Project panel's design rules (AGENTS.md, "Design rules") that live in its CSS: a change
// that breaks one fails here. Change a rule only on the owner's word, and this test with it.
import { expect, mock, test } from 'bun:test';
import { vscodeDouble } from '../testing/vscodeDouble';

mock.module('vscode', () => vscodeDouble());
const { shell } = await import('./projectPanel.vscode');
const css = shell('vscode-webview:').match(/<style[^>]*>([\s\S]*?)<\/style>/)![1]!;
const plainCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (sel: string) => [...plainCss.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => m[1]!.split(',').some((s) => s.trim() === sel)).map((m) => m[2]!).join(';');

test('rule 1: working is a solid green dot that beats like a heart, with no ring; done is the same green, still', () => {
  expect(rule('.st-working.pill i')).toContain('animation: heartbeat');
  for (const sel of ['.st-working.pill i::after', '.pill.st-working i::after']) expect(rule(sel)).toBe('');
  expect(rule('.pill.st-working i') + rule('.st-working.pill i')).not.toContain('box-shadow');
  expect(rule('.pill.st-met i')).toContain('var(--r-ok)');
  expect(rule('.pill.st-met i')).not.toContain('animation');
  expect(css).toMatch(/@keyframes heartbeat\s*\{/);
});

test('rule 4: every motion stops under prefers-reduced-motion', () => {
  const reduced = css.match(/prefers-reduced-motion: reduce\) \{ \.pring[^}]*\}/)![0];
  for (const sel of ['.st-working.pill i', '.chip.mi .pd-run', '.pill.st-asks i::after', '.pill.st-stuck i::after']) expect(reduced).toContain(sel);
});

test('rule 2: hover reveals icons in a slot they always hold, so the title never changes width', () => {
  expect(rule('.top .hov > *')).toContain('visibility: hidden');
  expect(rule('.top .hov > *')).not.toContain('display: none');
  expect(css).not.toMatch(/:hover[^{}]*\.top \.hov[^{}]*\{[^}]*display:/);
});
