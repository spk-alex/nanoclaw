/**
 * Universal Tools — Shared across all agent roles.
 *
 * sendMessage: Virtual tool — captures message for orchestrator delivery.
 * readArtifact: Reads a file from the container workspace.
 */

import type { Container } from '@dagger.io/dagger';
import type { ToolDefinition } from '../../types.js';
import type { ToolHandler } from './registry.js';

export const UNIVERSAL_TOOLS: ToolDefinition[] = [
  {
    name: 'sendMessage',
    description:
      'Send a message to the orchestrator or another agent. The message will be delivered after this turn completes.',
    input_schema: {
      type: 'object',
      properties: {
        to: {
          type: 'string',
          description: 'Target agent role or "orchestrator"',
        },
        type: {
          type: 'string',
          enum: ['result', 'question', 'blocker', 'done', 'failed'],
          description: 'Message type',
        },
        content: {
          type: 'string',
          description: 'Message content',
        },
      },
      required: ['to', 'type', 'content'],
    },
  },
  {
    name: 'readArtifact',
    description:
      'Read a file produced by another agent from the workspace.',
    input_schema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the artifact file (relative to workspace root)',
        },
      },
      required: ['path'],
    },
  },
];

/** sendMessage — virtual tool, container passes through unchanged */
const handleSendMessage: ToolHandler = async (input, container) => {
  const to = String(input.to ?? 'orchestrator');
  const type = String(input.type ?? 'result');
  const content = String(input.content ?? '');
  return {
    result: `Message queued for delivery to ${to} (type: ${type}): ${content.slice(0, 100)}${content.length > 100 ? '...' : ''}`,
    container,
  };
};

/** readArtifact — reads a file from the container via cat */
const handleReadArtifact: ToolHandler = async (input, container) => {
  const filePath = String(input.path ?? '');
  if (!filePath) {
    return { result: 'Error: path is required', container, isError: true };
  }
  try {
    const content = await container
      .withExec(['cat', filePath])
      .stdout();
    return { result: content, container };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Error reading artifact: ${msg}`, container, isError: true };
  }
};

export const UNIVERSAL_HANDLERS: Record<string, ToolHandler> = {
  sendMessage: handleSendMessage,
  readArtifact: handleReadArtifact,
};
