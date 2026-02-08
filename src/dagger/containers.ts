/**
 * Dagger Containers — Base container builders per agent role.
 *
 * Creates pre-configured containers with workspace mounting,
 * appropriate base images, and role-specific tool installations.
 */

import type { Client, Container, ContainerID } from '@dagger.io/dagger';
import { DAGGER } from '../constants.js';

/**
 * Create a base container with the workspace directory mounted.
 *
 * @param client - Dagger client instance
 * @param workspaceDir - Host directory to mount as workspace
 * @returns Container with workspace mounted at DAGGER.workspaceMountPath
 */
export function createBaseContainer(client: Client, workspaceDir: string): Container {
  return client
    .container()
    .from(DAGGER.baseImage)
    .withDirectory(
      DAGGER.workspaceMountPath,
      client.host().directory(workspaceDir),
    )
    .withWorkdir(DAGGER.workspaceMountPath);
}

/**
 * Create a container for a specific agent role.
 *
 * Different roles may need different tools installed in the container.
 * Currently all roles use the same base image, but this provides
 * an extension point for role-specific customization.
 *
 * @param client - Dagger client instance
 * @param role - Agent role name
 * @param workspaceDir - Host directory to mount
 * @returns Role-appropriate container
 */
export function createContainerForRole(
  client: Client,
  role: string,
  workspaceDir: string,
): Container {
  const base = createBaseContainer(client, workspaceDir);

  switch (role) {
    case 'coder':
    case 'fixer':
      // Coder and fixer need git for change tracking
      return base
        .withExec(['apt-get', 'update', '-qq'])
        .withExec(['apt-get', 'install', '-y', '-qq', 'git']);

    case 'reviewer':
      // Reviewer needs git for diffing
      return base
        .withExec(['apt-get', 'update', '-qq'])
        .withExec(['apt-get', 'install', '-y', '-qq', 'git']);

    case 'deployer':
      // Deployer may need curl for health checks
      return base
        .withExec(['apt-get', 'update', '-qq'])
        .withExec(['apt-get', 'install', '-y', '-qq', 'curl', 'git']);

    case 'researcher':
    default:
      // Researcher and unknown roles use base image as-is
      return base;
  }
}

/**
 * Create a container from a snapshot (container ID).
 *
 * Loads a previously captured container state for the fixer agent.
 *
 * @param client - Dagger client instance
 * @param containerId - Container ID from a previous snapshot
 * @returns The restored container
 */
export function loadContainerFromId(
  client: Client,
  containerId: string,
): Container {
  return client.loadContainerFromID(containerId as ContainerID);
}
