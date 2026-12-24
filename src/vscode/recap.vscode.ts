import * as fs from 'fs/promises';
import * as path from 'path';
import { spawn } from 'child_process';
import { resolveAgentsBin, bootstrapPath, runCliArgs } from '../core/agentsBin';

export type RecapAgentType = 'claude' | 'codex' | 'cursor' | 'copilot';

const SUPPORTED: ReadonlySet<RecapAgentType> = new Set(['claude', 'codex', 'cursor', 'copilot']);

export function isRecapSupported(agentType: string | undefined): agentType is RecapAgentType {
  return !!agentType && SUPPORTED.has(agentType as RecapAgentType);
}

export interface RunRecapArgs {
  sessionId: string;
  agentType: RecapAgentType;
  version?: string;
  workspacePath: string;
}

export function recapSidecarPath(transcriptPath: string): string {
  const ext = path.extname(transcriptPath);
  return ext
    ? transcriptPath.slice(0, -ext.length) + '.recap.md'
    : transcriptPath + '.recap.md';
}

export function buildRecapPrompt(transcriptPath: string): string {
  return [
    `Read the session transcript at this path: ${transcriptPath}`,
    '',
    'Write a short recap for someone who did not follow the session:',
    '- what was asked',
    '- what was done, with the files, PRs and commands that show it',
    '- what is unfinished or unverified, and the next step',
    '',
    'Output only the recap markdown. No preamble. No commentary about the task itself.',
  ].join('\n');
}

export function buildRecapArgv(
  agentType: RecapAgentType,
  version: string | undefined,
  workspacePath: string,
  prompt: string,
): string[] {
  const agentSpec = version ? `${agentType}@${version}` : agentType;
  return [
    'run',
    agentSpec,
    '--mode', 'plan',
    '--headless',
    '--quiet',
    '--cwd', workspacePath,
    prompt,
  ];
}

/** The transcript file `sessions <id> --json` records for exactly this session. */
export function transcriptPathOf(sessionsJson: string, sessionId: string): string | undefined {
  const rows = JSON.parse(sessionsJson) as Array<{ id?: unknown; filePath?: unknown }>;
  const row = rows.find((r) => r.id === sessionId);
  return typeof row?.filePath === 'string' && row.filePath ? row.filePath : undefined;
}

export async function runRecapHeadless(args: RunRecapArgs): Promise<string | null> {
  // The CLI's session index, not the stream: recap must work while no view demands it.
  const { stdout } = await runCliArgs('sessions', [args.sessionId, '--json'], { timeout: 10_000 });
  const transcriptPath = transcriptPathOf(stdout, args.sessionId);
  if (!transcriptPath) {
    console.warn(`[recap] no transcript for session ${args.sessionId} (${args.agentType})`);
    return null;
  }

  const sidecar = recapSidecarPath(transcriptPath);
  const prompt = buildRecapPrompt(transcriptPath);
  const bin = await resolveAgentsBin();
  const augmented = bootstrapPath(bin);
  const argv = buildRecapArgv(args.agentType, args.version, args.workspacePath, prompt);

  const fh = await fs.open(sidecar, 'w');
  try {
    const child = spawn(bin, argv, {
      detached: true,
      stdio: ['ignore', fh.fd, 'ignore'],
      env: { ...process.env, PATH: `${augmented}:${process.env.PATH ?? ''}` },
    });
    child.unref();
  } finally {
    await fh.close();
  }

  console.log(`[recap] dispatched ${args.agentType}${args.version ? '@' + args.version : ''} -> ${sidecar}`);
  return sidecar;
}
