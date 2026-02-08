/**
 * Reviewer Tools — Read-heavy analysis tools.
 *
 * file_read: Read files (imported from coder)
 * run_tests: Execute test suite (soft failure — returns isError, not fatal)
 * lint: Run linter (soft failure)
 * grep: Search files by pattern
 */

import type { Container } from '@dagger.io/dagger';
import type { ToolDefinition } from '../../types.js';
import type { ToolHandler } from './registry.js';
import { CODER_HANDLERS } from './coder.js';

export const REVIEWER_TOOLS: ToolDefinition[] = [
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
    name: 'run_tests',
    description: 'Run the test suite. Returns test output (failures are soft errors, not fatal).',
    input_schema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Test command to run (default: npm test)',
        },
      },
      required: [],
    },
  },
  {
    name: 'lint',
    description: 'Run the linter. Returns lint output (failures are soft errors, not fatal).',
    input_schema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Lint command to run (default: npm run lint)',
        },
      },
      required: [],
    },
  },
  {
    name: 'grep',
    description: 'Search files by pattern using grep.',
    input_schema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'Search pattern (regex)',
        },
        path: {
          type: 'string',
          description: 'Directory or file to search (default: .)',
        },
      },
      required: ['pattern'],
    },
  },
];

/** file_read — reuse the coder's implementation */
const handleFileRead = CODER_HANDLERS.file_read;

/** run_tests — soft failure (returns isError, not fatal) */
const handleRunTests: ToolHandler = async (input, container) => {
  const command = String(input.command ?? 'npm test');
  try {
    const executed = container.withExec(['sh', '-c', command]);
    const stdout = await executed.stdout();
    const stderr = await executed.stderr();
    const output = [stdout, stderr].filter(Boolean).join('\n');
    return { result: output || '(no output)', container: executed };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Test run failed: ${msg}`, container, isError: true };
  }
};

/** lint — soft failure */
const handleLint: ToolHandler = async (input, container) => {
  const command = String(input.command ?? 'npm run lint');
  try {
    const executed = container.withExec(['sh', '-c', command]);
    const stdout = await executed.stdout();
    const stderr = await executed.stderr();
    const output = [stdout, stderr].filter(Boolean).join('\n');
    return { result: output || '(no output)', container: executed };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return { result: `Lint failed: ${msg}`, container, isError: true };
  }
};

/** grep — search files by pattern */
const handleGrep: ToolHandler = async (input, container) => {
  const pattern = String(input.pattern ?? '');
  const searchPath = String(input.path ?? '.');
  if (!pattern) {
    return { result: 'Error: pattern is required', container, isError: true };
  }
  try {
    const output = await container
      .withExec(['grep', '-rn', pattern, searchPath])
      .stdout();
    return { result: output || '(no matches)', container };
  } catch (error: unknown) {
    // grep exits with 1 when no matches found — that's not an error
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('exit code 1')) {
      return { result: '(no matches)', container };
    }
    return { result: `Grep error: ${msg}`, container, isError: true };
  }
};

export const REVIEWER_HANDLERS: Record<string, ToolHandler> = {
  file_read: handleFileRead,
  run_tests: handleRunTests,
  lint: handleLint,
  grep: handleGrep,
};
