// What a click on a session's artifact does on the host.

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { runAgents } from '../core/agentsBin';
import { shellQuote } from '../core/shellQuote';
import { isInside } from '../core/displayPath';
import { sessionCardFields } from '../core/sessionCardFields';
import type { RemoteSession } from '../core/remoteSessions';
import { remoteDeviceArg } from './remoteSessions.vscode';

const REMOTE_ARTIFACT_CACHE_DIR = path.join(os.homedir(), '.agents', '.cache', 'remote-artifacts');

/**
 * A local artifact opens in place. A remote session's artifact is copied once
 * into the local cache with one `agents ssh` call on this click, so it opens
 * in the Reader without a Remote-SSH connection. `named` says the session's row
 * lists this path: a stream value must never choose where we write.
 */
async function localArtifactUri(filePath: string, sessionHost: string | undefined, named: boolean): Promise<vscode.Uri | undefined> {
  const device = remoteDeviceArg(sessionHost);
  if (!device) return vscode.Uri.file(filePath);
  const local = path.join(REMOTE_ARTIFACT_CACHE_DIR, device, filePath);
  if (!named || !path.posix.isAbsolute(filePath) || !/^[\w.-]+$/.test(device) || !isInside(local, path.join(REMOTE_ARTIFACT_CACHE_DIR, device))) {
    void vscode.window.showErrorMessage(`Not opening ${filePath}: it is not an artifact of this session.`);
    return undefined;
  }
  try {
    await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: `Fetching ${path.basename(filePath)} from ${device}` },
      async () => {
        const argv = shellQuote(JSON.stringify(['base64', filePath]));
        const { stdout } = await runAgents(`ssh ${shellQuote(device)} --argv ${argv}`, { timeout: 60_000, maxBuffer: 128 * 1024 * 1024 });
        await fs.promises.mkdir(path.dirname(local), { recursive: true });
        await fs.promises.writeFile(local, Buffer.from(stdout, 'base64'));
      },
    );
    return vscode.Uri.file(local);
  } catch (err) {
    void vscode.window.showErrorMessage(artifactCopyError(filePath, device, err));
    return undefined;
  }
}

/**
 * Why a remote artifact did not copy, in full: the remote command's own last
 * line, not "Command failed". A file that is gone says so, and one that lived in
 * a removed agent worktree names it, since that is where merged work ends up
 * missing (owner video, 2026-10-12: a HEALTH.md written in a since-removed worktree).
 */
export function artifactCopyError(filePath: string, device: string, err: unknown): string {
  const e = err as { stderr?: string; message?: string };
  const lines = (e.stderr ?? '').trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const reason = lines[lines.length - 1] || (e.message ?? String(err)).split('\n')[0];
  if (/No such file or directory/i.test(reason)) {
    const wt = filePath.match(/^(.*)\/\.agents\/worktrees\/([^/]+)\/(.+)$/);
    return wt
      ? `${path.basename(filePath)} is gone from ${device}: it was in the worktree ${wt[2]}, which was removed. If that work merged, the file is in the repo at ${wt[1]}/${wt[3]}.`
      : `${path.basename(filePath)} is no longer on ${device} at ${filePath}.`;
  }
  return `Could not copy ${filePath} from ${device}: ${reason}`;
}

/** A plan or report opens as an editor tab in the Agents Reader; anything else opens normally. */
export async function openSessionArtifact(filePath: string, sessionHost: string | undefined, named: boolean): Promise<void> {
  const uri = await localArtifactUri(filePath, sessionHost, named);
  if (!uri) return;
  const viewType = /\.html?$/i.test(filePath) ? 'agents.htmlReader' : /\.md$/i.test(filePath) ? 'agents.markdownEditor' : undefined;
  if (viewType) await vscode.commands.executeCommand('vscode.openWith', uri, viewType);
  else await vscode.commands.executeCommand('vscode.open', uri);
}

/**
 * Open an artifact of a Project panel session, for the session it names (id AND
 * host: a copied or resumed id can exist on two machines). `named` tells the
 * remote copy whether that row lists the path.
 */
export async function openListedArtifact(
  sessionId: string,
  host: string | undefined,
  filePath: string,
  sessions: readonly RemoteSession[],
  open: typeof openSessionArtifact = openSessionArtifact,
): Promise<void> {
  const live = sessions.find((session) => session.sessionId === sessionId && session.host === host);
  if (!live) {
    void vscode.window.showErrorMessage(`Not opening ${filePath}: the session left the stream.`);
    return;
  }
  const card = sessionCardFields(live, { sessionId, home: os.homedir(), remoteDevice: remoteDeviceArg(live.host) });
  const named = card.artifacts.some((a) => a.path === filePath) || card.plan?.path === filePath;
  await open(filePath, live.host, named);
}
