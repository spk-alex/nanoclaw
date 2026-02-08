/**
 * Coder Tools — Filesystem and execution tools via Dagger containers.
 *
 * shell_exec: Run commands inside the container
 * file_write: Create/overwrite files via withNewFile
 * file_read: Read files via cat
 * git_diff: Show git diff output
 */

import type { Container } from '@dagger.io/dagger';
import type { ToolDefinition } from '../../types.js';
import type { ToolHandler } from './registry.js';

export const CODER_TOOLS: ToolDefinition[] = [
  {
    name: 'shell_exec',
    description: 'Execute a shell command inside the sandboxed container.',
    input_schema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Shell command to execute',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'file_write',
    description: 'Create or overwrite a file in the container workspace.',
    input_schema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'File path (relative to workspace root)',
        },
        content: {
          type: 'string',
          description: 'File content to write',
        },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'file_read',
    description: 'Read a file from the container workspace.',
    input_schema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'File path (relative to workspace root)',
        },
      },
      required: ['path'],
    },
  },
  {
    name: 'git_diff',
    description: 'Show git diff of current changes in the workspace.',
    input_schema: {
      type: 'object',
      properties: {
        args: {
          type: 'string',
          description: 'Additional git diff arguments (e.g. "--staged", "HEAD~1")',
        },
      },
      required: [],
    },
  },
];

/** shell_exec — runs command inside container */
const handleShellExec: ToolHandler = async (input, container) => {
  const command = String(input.command ?? '');
  if (!command) {
    return { result: 'Error: command is required', container, isError: true };
  }
  try {
    const executed = container.withExec(['sh', '-c', command]);
    const stdout = await executed.stdout();
    const stderr = await executed.stderr();
    const output = [stdout, stderr].filter(Boolean).join('\n');
    return { result: output || '(no output)', container: executed };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Command failed: ${msg}`, container, isError: true };
  }
};

/** file_write — creates/overwrites file via withNewFile */
const handleFileWrite: ToolHandler = async (input, container) => {
  const filePath = String(input.path ?? '');
  const content = String(input.content ?? '');
  if (!filePath) {
    return { result: 'Error: path is required', container, isError: true };
  }
  try {
    const updated = container.withNewFile(filePath, content);
    return { result: `File written: ${filePath}`, container: updated };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Error writing file: ${msg}`, container, isError: true };
  }
};

/** file_read — reads file via cat */
const handleFileRead: ToolHandler = async (input, container) => {
  const filePath = String(input.path ?? '');
  if (!filePath) {
    return { result: 'Error: path is required', container, isError: true };
  }
  try {
    const content = await container.withExec(['cat', filePath]).stdout();
    return { result: content, container };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Error reading file: ${msg}`, container, isError: true };
  }
};

/** git_diff — shows git diff output */
const handleGitDiff: ToolHandler = async (input, container) => {
  const args = String(input.args ?? '');
  const cmd = args ? `git diff ${args}` : 'git diff';
  try {
    const output = await container.withExec(['sh', '-c', cmd]).stdout();
    return { result: output || '(no changes)', container };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Error running git diff: ${msg}`, container, isError: true };
  }
};

export const CODER_HANDLERS: Record<string, ToolHandler> = {
  shell_exec: handleShellExec,
  file_write: handleFileWrite,
  file_read: handleFileRead,
  git_diff: handleGitDiff,
};
