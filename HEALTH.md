---
kind: report
title: Component Health
updated: 2026-12-06
---

# AGI EXT health

## Summary

The extension is in better shape than in October: agent tabs have one opener (there were eleven), each readiness probe has one copy, and the transcript reader and `sql.js` are gone. Its remaining problem is **leftover features**: code from the old monorepo that still runs at startup or sits behind settings nothing writes any more. Six files hold 42% of the production code.

| | 2026-10-17 | 2026-12-06, before this cleanup | After |
|---|---|---|---|
| Production lines | 35,477 | 37,783 | 37,527 |
| Test and fixture lines | 17,521 | 23,950 | 22,393 |

Largest files: `extension.ts` 4,487 · `projectPanel.vscode.ts` 3,827 · `core/projectPanel.ts` 2,140 · `agentPanel.vscode.ts` 2,046 · `sessionCards.ts` 1,826 · `remoteSessions.ts` 1,417.

## What a test is for here

Keep a test that checks behavior a person or another program relies on: a CLI argv, a stream row, a file format, two parts working together, or a past incident. Delete one that restates a constant, repeats another test's failure, exercises a copy of the code written inside the test, or passes when the thing it checks is missing. A new test should fail on the code it was written against.

## Open bugs

Found by reading the code on 2026-12-06. "Ran" means it was reproduced with the real functions or CLI.

| Bug | Where |
|---|---|
| Review and the cards say "Ready to merge" on a PR with changes requested or a blocked merge; the sidebar says "Changes requested". The merge itself re-checks (ran) | `prState`, `src/core/projectPanel.ts` |
| Resume (Pick Host) on a running tab focuses that tab and says it is resuming on the picked device | `openAgentSessionTerminal`, `src/vscode/extension.ts` |
| An OpenCode tab with no session of its own after 3 s can take the newest existing session's id, and closing the tab then stops that session | `src/vscode/extension.ts`, `src/core/prewarm.simple.ts` |
| Agents: Prompts refuses a tab that has a session name, because it reads the harness from the name (ran, parser only) | `src/vscode/extension.ts` |
| Resume in Best Profile does nothing for Grok, Kimi, Droid and Antigravity | `supportsPrewarming`, `src/core/prewarm.ts` |
| Handoff attaches the newest file in `~/.claude/plans`, whichever session wrote it | `src/core/handoff.ts` |
| The user config path is the directory `~/.agents`, so user config never loads and every CLI write there re-triggers the watcher | `src/core/swarmifyConfig.ts`, `src/vscode/swarmifyConfig.vscode.ts` |

## Cleanup left, by payoff

| Work | Lines | Kind |
|---|---|---|
| Remove Swarm setup and the CLAUDE.md injection (`swarm*.ts`, `claudemd*.ts`, two commands, first-run setup) | ~330 | Product decision |
| Remove the auto-label poller; stream events already push what it polls for. Move its host stamp first | ~250 | Behavior |
| Remove settings nothing writes: `custom`, `aliases`, `login`, `instances`, `defaultModel` | ~250 | Product decision |
| Remove the tuple-snapshot broadcast, which has no production listener (`follower.ts`, `host.ts`, `protocol.ts`) | ~130 | Mechanical |
| Merge the four launch functions in `extension.ts`; two skip `wrapNativeAgentCommand`, so those tabs get no "Lost the connection" line | ~120 | Behavior |
| Derive the prefix and icon tables in `utils.ts` from `PRESENTED_AGENTS` | ~90 | Mechanical |
| Remove unread sidebar parts, fork fields and parameters | ~185 | Mechanical |
| One exec path for `runAgents`, `deviceHealth.vscode.ts` and detach | ~50 | Mechanical |

Tests still to rewrite: `agentPanel.render.test.ts` evaluates functions cut out of the source text instead of running the sidebar's real page, and `scripts/*.test.sh` run only by hand.

## Evidence

- Production is `git ls-files src ui scripts | grep -vE '\.test\.|/testdata/|\.md$|bun\.lock' | xargs cat | wc -l`; tests use `grep -E '\.test\.|/testdata/'`.
- Three independent read-only reviews covered every test file and the production code. Line estimates for work left are readings, not measurements.
