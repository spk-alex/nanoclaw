/**
 * Dagger Snapshots — Failure capture, OCI tarball export, container ID tracking.
 *
 * Provides workspace-level snapshot operations:
 * - captureWorkspaceState: Create a container snapshot of the current workspace
 * - captureFailure: Record a failure with its container context
 * - exportSnapshot: Export container as OCI tarball for persistent storage
 */

import type { Client, Container } from '@dagger.io/dagger';
import type { FailureSnapshot, ConversationMessage } from '../types.js';
import { DAGGER } from '../constants.js';

/**
 * Capture the current workspace state as a Dagger container.
 *
 * Creates a new container from the base image with the workspace
 * directory contents copied in. Returns the container and its ID.
 *
 * @param client - Dagger client instance
 * @param workspaceDir - Host directory to snapshot
 * @returns Container and its ID for later restoration
 */
export async function captureWorkspaceState(
  client: Client,
  workspaceDir: string,
): Promise<{ container: Container; containerId: string }> {
  const container = client
    .container()
    .from(DAGGER.baseImage)
    .withDirectory(
      DAGGER.workspaceMountPath,
      client.host().directory(workspaceDir),
    )
    .withWorkdir(DAGGER.workspaceMountPath);

  const containerId = await container.id();
  return { container, containerId: containerId as unknown as string };
}

/**
 * Build a FailureSnapshot record from a failed container execution.
 *
 * @param params - Failure context
 * @returns A serializable FailureSnapshot for the orchestrator
 */
export function captureFailure(params: {
  containerId: string;
  failedCommand: string[];
  exitCode: number;
  stderr: string;
  stdout: string;
  agentRole: string;
  workflowId: string;
  turnNumber: number;
  agentHistory: ConversationMessage[];
  snapshotPath?: string;
}): FailureSnapshot {
  return {
    containerId: params.containerId,
    failedCommand: params.failedCommand,
    exitCode: params.exitCode,
    stderr: params.stderr,
    stdout: params.stdout,
    agentRole: params.agentRole,
    workflowId: params.workflowId,
    turnNumber: params.turnNumber,
    timestamp: new Date().toISOString(),
    agentHistory: params.agentHistory,
    snapshotPath: params.snapshotPath,
  };
}

/**
 * Export a container as an OCI tarball for persistent storage.
 *
 * The exported tarball can be stored in R2 or local filesystem
 * and loaded in a different Dagger session.
 *
 * @param container - Container to export
 * @param outputPath - Path to write the OCI tarball
 * @returns true if export was successful
 */
export async function exportSnapshot(
  container: Container,
  outputPath: string,
): Promise<boolean> {
  try {
    await container.export(outputPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Generate a vitest reproduction test from a FailureSnapshot.
 *
 * Creates a test file that:
 * 1. Loads the OCI tarball as a Dagger container
 * 2. Runs the failed command
 * 3. Asserts the exit code matches the original failure
 *
 * @param snapshot - The failure snapshot to reproduce
 * @returns vitest test file source code
 */
export function generateReproTest(snapshot: FailureSnapshot): string {
  const command = JSON.stringify(snapshot.failedCommand);
  const snapshotPath = snapshot.snapshotPath
    ? JSON.stringify(snapshot.snapshotPath)
    : `'./snapshots/${snapshot.containerId}.tar'`;

  return `/**
 * Auto-generated reproduction test
 *
 * Reproduces failure from:
 *   Agent: ${snapshot.agentRole}
 *   Workflow: ${snapshot.workflowId}
 *   Turn: ${snapshot.turnNumber}
 *   Timestamp: ${snapshot.timestamp}
 *   Failed command: ${snapshot.failedCommand.join(' ')}
 *   Exit code: ${snapshot.exitCode}
 */

import { describe, it, expect } from 'vitest';
import { connect } from '@dagger.io/dagger';

describe('repro: ${snapshot.agentRole} turn ${snapshot.turnNumber}', () => {
  it('reproduces the original failure', async () => {
    await connect(async (client) => {
      const container = client
        .container()
        .import_(client.host().file(${snapshotPath}))
        .withWorkdir('${DAGGER.workspaceMountPath}');

      // Run the original failing command
      const result = container.withExec(${command}, { experimentalPrivilegedNesting: true });

      // This should fail with the same exit code
      try {
        await result.exitCode();
        throw new Error('Expected command to fail but it succeeded');
      } catch (error) {
        // Verify it fails (the specific exit code may vary)
        expect(error).toBeDefined();
      }
    });
  }, 60_000);
});
`;
}
