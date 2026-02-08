/**
 * Deployer Tools — Deployment and health check tools.
 *
 * deploy_preview: Deploy to preview environment (stub)
 * health_check: Check service health (stub)
 * rollback: Rollback deployment (stub)
 */

import type { Container } from '@dagger.io/dagger';
import type { ToolDefinition } from '../../types.js';
import type { ToolHandler } from './registry.js';

export const DEPLOYER_TOOLS: ToolDefinition[] = [
  {
    name: 'deploy_preview',
    description: 'Deploy the current workspace to a preview environment.',
    input_schema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Deployment command to run',
        },
        environment: {
          type: 'string',
          description: 'Target environment (e.g. preview, staging)',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'health_check',
    description: 'Check the health of a deployed service.',
    input_schema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Health check URL',
        },
        expectedStatus: {
          type: 'number',
          description: 'Expected HTTP status code (default: 200)',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'rollback',
    description: 'Rollback a deployment to the previous version.',
    input_schema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Rollback command to run',
        },
      },
      required: ['command'],
    },
  },
];

/** deploy_preview — stub, runs command in container */
const handleDeployPreview: ToolHandler = async (input, container) => {
  const command = String(input.command ?? '');
  if (!command) {
    return { result: 'Error: command is required', container, isError: true };
  }
  // TODO: Full deployment integration
  try {
    const executed = container.withExec(['sh', '-c', command]);
    const output = await executed.stdout();
    return { result: output || 'Deployment command completed', container: executed };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Deployment failed: ${msg}`, container, isError: true };
  }
};

/** health_check — stub implementation */
const handleHealthCheck: ToolHandler = async (input, container) => {
  const url = String(input.url ?? '');
  if (!url) {
    return { result: 'Error: url is required', container, isError: true };
  }
  // TODO: Actual HTTP health check
  return {
    result: `[health_check stub] Would check: ${url} — full integration pending.`,
    container,
  };
};

/** rollback — stub, runs command in container */
const handleRollback: ToolHandler = async (input, container) => {
  const command = String(input.command ?? '');
  if (!command) {
    return { result: 'Error: command is required', container, isError: true };
  }
  try {
    const executed = container.withExec(['sh', '-c', command]);
    const output = await executed.stdout();
    return { result: output || 'Rollback completed', container: executed };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Rollback failed: ${msg}`, container, isError: true };
  }
};

export const DEPLOYER_HANDLERS: Record<string, ToolHandler> = {
  deploy_preview: handleDeployPreview,
  health_check: handleHealthCheck,
  rollback: handleRollback,
};
