import { describe, test, expect } from 'bun:test';
import {
  inTabResumeCommand,
  agentTabShell,
  exitSequenceFor,
  DEFAULT_EXIT_SEQUENCE,
} from './prewarm';

describe('inTabResumeCommand', () => {
  test('runs the CLI recovery command in place, quietly', () => {
    expect(inTabResumeCommand('7b1cf038-8761-4e46-af43-5336e7e5a776')).toBe(
      "agents run auto --resume '7b1cf038-8761-4e46-af43-5336e7e5a776' --interactive --quiet",
    );
  });

  test("the resume command is the tab's own process, run by the login shell, never typed at a prompt", () => {
    expect(agentTabShell("agents run auto --resume 'x' --interactive --quiet", '/bin/bash')).toEqual({
      shellPath: '/bin/bash',
      shellArgs: ['-l', '-i', '-c', "agents run auto --resume 'x' --interactive --quiet"],
    });
    expect(agentTabShell('cmd', undefined).shellPath).toBe('/bin/zsh');
  });

  test('quotes a session selector so it cannot break out of the command', () => {
    expect(inTabResumeCommand("a'; rm -rf /; #")).toBe("agents run auto --resume 'a'\\''; rm -rf /; #' --interactive --quiet");
  });
});

describe('exitSequenceFor', () => {
  test('prewarm agents use their tuned exit sequence', () => {
    // Claude needs a leading Esc; the other four use Ctrl+C twice.
    expect(exitSequenceFor('claude')).toEqual(['\x1b', '\x03', '\x03']);
    expect(exitSequenceFor('codex')).toEqual(['\x03', '\x03']);
    expect(exitSequenceFor('cursor')).toEqual(['\x03', '\x03']);
    expect(exitSequenceFor('opencode')).toEqual(['\x03', '\x03']);
  });

  test('non-prewarm harnesses fall back to Ctrl+C twice (#1747)', () => {
    // grok/kimi/droid/antigravity have no PREWARM_CONFIGS entry but must still
    // be reload-able; the generic exit is the default.
    for (const agent of ['grok', 'kimi', 'droid', 'antigravity']) {
      expect(exitSequenceFor(agent)).toEqual([...DEFAULT_EXIT_SEQUENCE]);
    }
    expect(DEFAULT_EXIT_SEQUENCE).toEqual(['\x03', '\x03']);
  });
});
