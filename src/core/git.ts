// Git commit generation - pure functions (testable)

// Parse ignore patterns from comma-separated string
export function parseIgnorePatterns(ignoreFilesRaw: string): string[] {
  if (!ignoreFilesRaw) return [];
  return ignoreFilesRaw.split(',').map(p => p.trim()).filter(Boolean);
}

// Whether a repository-relative path matches an ignore pattern: `*.ext` by suffix, a name or
// path by whole segments (`out` is not `outline.ts`, `.git` is not `.github`).
export function shouldIgnoreFile(filePath: string, ignorePatterns: string[]): boolean {
  return ignorePatterns.some(pattern => pattern.startsWith('*.')
    ? filePath.endsWith(pattern.slice(1))
    : `/${filePath}/`.includes(`/${pattern.replace(/^\/+|\/+$/g, '')}/`));
}

// The VS Code git API's Status values: 0-2 in the index, 5-7 in the working tree.
const CHANGE_WORDS: Record<number, string> = { 0: 'Modified', 1: 'New', 2: 'Deleted', 5: 'Modified', 6: 'Deleted', 7: 'New' };

// Format git status for a change
export function formatChangeStatus(status: number, staged: boolean): string {
  return `${staged ? 'Staged' : 'Unstaged'} ${CHANGE_WORDS[status] ?? 'Changed'}`;
}

// Build the prompt sent to Claude CLI for commit message generation.
// Style rules mirror ~/.agents-system/commands/commit.md.
export function buildCommitPrompt(
  statusChanges: string,
  diffSummary: string,
  commitMessageExamples: string[]
): string {
  const examplesSection = commitMessageExamples.length > 0
    ? `\n\nStyle examples (match the voice):\n${commitMessageExamples.map(ex => `- ${ex}`).join('\n')}`
    : '';

  return `Write ONE conventional-commit message for the staged changes below.

Respond IMMEDIATELY with only the commit message. Do NOT investigate, do NOT read files, do NOT use tools.

Format: <type>: <description>
Types: feat, fix, docs, refactor, test, build, release, chore

Rules:
- Single line, under 72 characters.
- Lowercase. Imperative mood ("add", "fix", "update" — not "added", "fixes").
- No body, no trailers, no Co-Authored-By, no "Generated with" lines.
- No scope prefix like feat(api): — just feat:.
- No emojis. No quotes around the message. No leading/trailing punctuation.

Git status:
${statusChanges}

${diffSummary ? `Diff preview:\n${diffSummary}` : ''}${examplesSection}

Output the commit message and nothing else.`;
}
