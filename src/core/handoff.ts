import * as fs from 'fs/promises';
import * as path from 'path';
import { homedir } from 'os';
import { runCliArgs } from './agentsBin';

export interface HandoffMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface HandoffContext {
  fromAgent: string;
  messages: HandoffMessage[];
  planContent?: string;
  planPath?: string;
}

const CLAUDE_PLANS_DIR = path.join(homedir(), '.claude', 'plans');

async function safeReaddir(dir: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries
      .filter(e => e.isFile() && e.name.endsWith('.md'))
      .map(e => path.join(dir, e.name));
  } catch {
    return [];
  }
}

async function getFileStats(filePath: string): Promise<{ path: string; mtime: Date } | null> {
  try {
    const stats = await fs.stat(filePath);
    return { path: filePath, mtime: stats.mtime };
  } catch {
    return null;
  }
}

export async function findRecentClaudePlan(): Promise<{ path: string; content: string } | null> {
  const files = await safeReaddir(CLAUDE_PLANS_DIR);
  if (files.length === 0) return null;

  const stats = await Promise.all(files.map(getFileStats));
  const validStats = stats.filter((s): s is { path: string; mtime: Date } => s !== null);

  if (validStats.length === 0) return null;

  validStats.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
  const mostRecent = validStats[0];

  try {
    const content = await fs.readFile(mostRecent.path, 'utf-8');
    return { path: mostRecent.path, content };
  } catch {
    return null;
  }
}

interface AgentsCliSessionEvent {
  type: string;
  role?: string;
  content?: string;
  text?: string;
}

// Bound every one-shot `sessions` spawn. Without a deadline a wedged CLI child —
// exactly what a sleep/wake transition or a stuck FS/network read can produce —
// is never killed: it orphans (untracked, reparented) and, because callers
// coalesce onto one subprocess (`toolStatsInFlight`), it also leaves the
// in-flight guard latched forever so that session's stats never recover
// (PHNX-3467). Node's `execFile` timeout SIGTERMs the child on expiry. Exported
// (with an injectable timeout) so a regression test can prove a hung child is
// killed without waiting the full production budget.
const SESSIONS_CLI_TIMEOUT_MS = 15_000;

/** One transcript read through the standalone `sessions` CLI, resolved like `agents`. */
export async function runSessionsCli(
  args: string[],
  cwd?: string,
  timeoutMs: number = SESSIONS_CLI_TIMEOUT_MS,
): Promise<string> {
  const { stdout } = await runCliArgs('sessions', args, { cwd, maxBuffer: 8 * 1024 * 1024, timeout: timeoutMs });
  return stdout;
}

export async function getSessionSummaryViaAgentsCli(
  sessionId: string,
  cwd?: string
): Promise<string | null> {
  try {
    const stdout = await runSessionsCli([sessionId], cwd);
    const text = stdout.trim();
    return text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

export async function getSessionMessagesViaAgentsCli(
  sessionId: string,
  maxMessages: number = 10,
  cwd?: string
): Promise<HandoffMessage[]> {
  try {
    const turns = Math.max(1, Math.ceil(maxMessages / 2));
    const stdout = await runSessionsCli(
      [sessionId, '--json', '--last', String(turns), '--include', 'user,assistant'],
      cwd
    );
    // A role-filtered `sessions <id> --json` is { session, events }; a bare array is a pre-1.20.51 CLI.
    const parsed = JSON.parse(stdout);
    const events: AgentsCliSessionEvent[] = Array.isArray(parsed) ? parsed : (parsed.events ?? []);
    const messages: HandoffMessage[] = [];
    for (const ev of events) {
      if (ev.type !== 'message') continue;
      if (ev.role !== 'user' && ev.role !== 'assistant') continue;
      const content = typeof ev.content === 'string' ? ev.content : ev.text;
      if (!content || !content.trim()) continue;
      messages.push({ role: ev.role, content });
    }
    return messages.slice(-maxMessages);
  } catch {
    return [];
  }
}

export function formatHandoffPrompt(context: HandoffContext): string {
  const parts: string[] = [];

  parts.push(`Please take over this task from ${context.fromAgent}.`);

  if (context.messages.length > 0) {
    parts.push('\n\n<recent_messages>');
    for (const msg of context.messages) {
      const roleName = msg.role === 'user' ? 'User' : 'Assistant';
      const truncated = msg.content.length > 500 ? msg.content.slice(0, 500) + '...' : msg.content;
      parts.push(`${roleName}: ${truncated}`);
    }
    parts.push('</recent_messages>');
  }

  if (context.planContent) {
    parts.push('\n\n<current_plan>');
    parts.push(context.planContent);
    parts.push('</current_plan>');
  }

  return parts.join('\n');
}
