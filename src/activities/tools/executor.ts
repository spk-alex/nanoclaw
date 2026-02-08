/**
 * Tool Executor — Dispatches tool calls, threads Dagger containers,
 * captures failure snapshots on fatal errors.
 */

import type { Container } from '@dagger.io/dagger';
import type { ToolResult, FailureSnapshot } from '../../types.js';
import { getHandlerForTool, type ExecutionContext } from './registry.js';
import { captureFailure } from '../../dagger/snapshots.js';

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolExecutionResult {
  results: ToolResult[];
  updatedContainer: Container;
  snapshot?: FailureSnapshot;
}

/**
 * Execute a sequence of tool calls, threading the container through each.
 *
 * Tool calls execute sequentially because each may mutate the container.
 * On a fatal failure (shell_exec error), execution stops and a FailureSnapshot
 * is captured from the pre-failure container.
 *
 * @param toolCalls - Ordered tool calls from the LLM response
 * @param container - Current Dagger container state
 * @param context - Execution context (role, workflowId, etc.)
 * @returns Results, updated container, and optional failure snapshot
 */
export async function executeTools(
  toolCalls: ToolCall[],
  container: Container,
  context: ExecutionContext,
): Promise<ToolExecutionResult> {
  const results: ToolResult[] = [];
  let currentContainer = container;

  for (const call of toolCalls) {
    const handler = getHandlerForTool(context.role, call.name);

    if (!handler) {
      results.push({
        toolUseId: call.id,
        content: `Unknown tool: ${call.name}. Available tools for role '${context.role}': check your tool definitions.`,
        isError: true,
      });
      continue;
    }

    try {
      const preCallContainer = currentContainer;
      const outcome = await handler(call.input, currentContainer, context);
      currentContainer = outcome.container;

      results.push({
        toolUseId: call.id,
        content: outcome.result,
        isError: outcome.isError,
      });

      // Fatal failure on shell_exec: capture snapshot and stop
      if (outcome.isError && call.name === 'shell_exec') {
        let containerId: string;
        try {
          containerId = await preCallContainer.id() as unknown as string;
        } catch {
          containerId = 'unknown';
        }

        const snapshot = captureFailure({
          containerId,
          failedCommand: [String(call.input.command ?? '')],
          exitCode: Number(call.input._exitCode ?? 1),
          stderr: outcome.result,
          stdout: '',
          agentRole: context.role,
          workflowId: context.workflowId,
          turnNumber: context.turnNumber,
          agentHistory: [],
        });

        return { results, updatedContainer: preCallContainer, snapshot };
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Capture snapshot for fatal errors
      let containerId: string;
      try {
        containerId = await currentContainer.id() as unknown as string;
      } catch {
        containerId = 'unknown';
      }

      results.push({
        toolUseId: call.id,
        content: `Tool execution failed: ${errorMessage}`,
        isError: true,
      });

      const snapshot = captureFailure({
        containerId,
        failedCommand: [call.name, JSON.stringify(call.input)],
        exitCode: 1,
        stderr: errorMessage,
        stdout: '',
        agentRole: context.role,
        workflowId: context.workflowId,
        turnNumber: context.turnNumber,
        agentHistory: [],
      });

      return { results, updatedContainer: currentContainer, snapshot };
    }
  }

  return { results, updatedContainer: currentContainer };
}
