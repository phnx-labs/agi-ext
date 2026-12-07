import { describe, expect, test } from 'bun:test';
import {
  AGENTS_FILENAME,
  AGENT_SYMLINK_TARGETS,
  getSymlinkTargetsForFileName,
} from './agentlinks';

describe('agentlinks', () => {
  test('returns symlink targets only for AGENTS.md', () => {
    expect(getSymlinkTargetsForFileName(AGENTS_FILENAME)).toEqual([
      ...AGENT_SYMLINK_TARGETS
    ]);
    expect(getSymlinkTargetsForFileName('README.md')).toEqual([]);
  });
});
