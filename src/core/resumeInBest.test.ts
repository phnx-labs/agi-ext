import { describe, test, expect } from 'bun:test';
import {
  inlineContinueInstructions,
  buildResumeInput,
} from './resumeInBest';

describe('inlineContinueInstructions', () => {
  const REAL_CONTINUE_MD = `---
description: Resume a previous task - load context via sessions, assess state, then continue working
---

Resume previous work: $ARGUMENTS

You are picking up where a previous session left off.

## Step 1: Load the prior session

Run \`sessions $ARGUMENTS --markdown\` to load the transcript.`;

  test('strips YAML frontmatter', () => {
    const out = inlineContinueInstructions(REAL_CONTINUE_MD, 'abc123');
    expect(out).not.toContain('description:');
    expect(out).not.toMatch(/^---/);
    expect(out.startsWith('Resume previous work:')).toBe(true);
  });

  test('substitutes $ARGUMENTS with session id everywhere', () => {
    const out = inlineContinueInstructions(REAL_CONTINUE_MD, 'abc123');
    expect(out).not.toContain('$ARGUMENTS');
    expect(out).toContain('Resume previous work: abc123');
    expect(out).toContain('sessions abc123 --markdown');
  });

  test('handles body without frontmatter', () => {
    const out = inlineContinueInstructions('Just content with $ARGUMENTS', 'xyz');
    expect(out).toBe('Just content with xyz');
  });
});

describe('buildResumeInput', () => {
  test('inlines continue.md body when slash command is missing', () => {
    const md = `---\ndescription: test\n---\n\nResume work: $ARGUMENTS`;
    const input = buildResumeInput('old-xyz', md);
    expect(input).toContain('Resume work: old-xyz');
    expect(input).not.toContain('$ARGUMENTS');
    expect(input).not.toContain('description:');
  });

  test('falls back to terse instructions when continue.md cannot be read', () => {
    const input = buildResumeInput('old-fallback', null);
    expect(input).toContain('old-fallback');
    expect(input).toContain('sessions old-fallback --markdown');
  });
});
