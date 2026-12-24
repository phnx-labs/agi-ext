import { expect, test } from 'bun:test'
import { renderActivityBar } from './activityBar'

const START = Date.parse('2026-12-08T17:00:00')
const MIN = 60_000

test('the activity bar folds an idle stretch into one gap, marks failures red, numbers your messages and its subagents', () => {
  // Ten 10-minute buckets: work, four empty (one gap), then work again with a failure.
  const tools = [4, 2, 0, 0, 0, 0, 3, 1, 5, 2]
  const h = {
    startMs: START, endMs: START + 100 * MIN,
    buckets: tools.map((n, i) => ({ tools: n, failed: i === 8 ? 1 : 0, blocked: 0 })),
    userAtMs: [START + 1 * MIN, START + 2 * MIN, START + 85 * MIN],
  }
  const html = renderActivityBar(h, { now: START + 100 * MIN, subagentsAtMs: [START + 65 * MIN] })
  expect(html.match(/class="seek-bar[ "]/g)).toHaveLength(6)
  expect(html.match(/class="seek-gap"/g)).toHaveLength(1)
  expect(html).toContain('40m<br>idle')
  expect(html.match(/class="seek-bar bad"/g)).toHaveLength(1)
  // Two messages in the first bucket share one mark; the third has its own.
  expect(html).toContain('title="Your messages 1, 2"')
  expect(html).toContain('>1+</span>')
  expect(html).toContain('title="Your message 3"')
  expect(html).toContain('class="seek-mk sub low"')
  expect(html).toContain('<span class="seek-hint">17 tools</span>')
  expect(html).not.toContain('drag')
})

test('no histogram, or one with no span, draws nothing', () => {
  expect(renderActivityBar(undefined, { now: START })).toBe('')
  expect(renderActivityBar({ startMs: START, endMs: START, buckets: [{ tools: 1 }] }, { now: START })).toBe('')
})
