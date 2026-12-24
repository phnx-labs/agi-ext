import { describe, expect, test } from 'bun:test';
import { PagePanelState } from './pagePanel';

const PLAN = 'https://share.getrush.ai/muqsit/plan';
const PR = 'https://github.com/me/agi-ext/pull/257';
const TICKET = 'https://linear.app/phnx/issue/PHNX-4714';

describe('the page panel keeps each tab its own pages', () => {
  test('a new page is added last and shown; an open one comes back without a duplicate', () => {
    const s = new PagePanelState();
    s.show('a', PLAN);
    s.show('a', PR);
    expect([s.current('a'), s.count('a')]).toEqual([PR, 2]);
    s.show('a', PLAN);
    expect([s.current('a'), s.count('a')]).toEqual([PLAN, 2]);
    expect(s.current('b')).toBeUndefined();
  });

  test('flipping wraps around in both directions; a tab with nothing flips to nothing', () => {
    const s = new PagePanelState();
    for (const u of [PLAN, PR, TICKET]) s.show('a', u);
    expect(s.flip('a', 1)).toBe(PLAN);
    expect(s.flip('a', -1)).toBe(TICKET);
    expect(s.flip('a', -1)).toBe(PR);
    expect(s.flip('b', 1)).toBeUndefined();
  });

  test('following a link inside the panel replaces the current page and merges a duplicate', () => {
    const s = new PagePanelState();
    for (const u of [PLAN, PR, TICKET]) s.show('a', u);
    s.navigated('a', `${TICKET}#comment`);
    expect(s.current('a')).toBe(`${TICKET}#comment`);
    s.navigated('a', PLAN);
    expect([s.current('a'), s.count('a')]).toEqual([PLAN, 2]);
    expect(s.flip('a', 1)).toBe(PR);
  });

  test('a session that gets a tab hands it its pages, the one it showed staying current', () => {
    const s = new PagePanelState();
    s.show('session:x', PLAN);
    s.show('session:x', PR);
    s.show('session:x', PLAN);
    s.show('tab', TICKET);
    s.adopt('session:x', 'tab');
    expect(s.pages('tab')).toEqual([TICKET, PLAN, PR]);
    expect(s.current('tab')).toBe(PLAN);
    expect(s.count('session:x')).toBe(0);
  });

  test('tabs never share pages, and a closed tab is forgotten', () => {
    const s = new PagePanelState();
    s.show('a', PLAN);
    s.show('b', PR);
    expect([s.current('a'), s.current('b')]).toEqual([PLAN, PR]);
    s.forget('a');
    expect(s.count('a')).toBe(0);
  });
});
