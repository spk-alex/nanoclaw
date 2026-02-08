/**
 * Tool Executor — unit tests
 *
 * Tests tool dispatch, container threading, error handling, and snapshot capture.
 * Uses mock containers and handlers (no Dagger engine needed).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { executeTools, type ToolCall } from '../../src/activities/tools/executor.js';
import type { ExecutionContext } from '../../src/activities/tools/registry.js';

// --- Mock Container ---

function createMockContainer(idValue = 'mock-container-id') {
  const container = {
    id: vi.fn().mockResolvedValue(idValue),
    withExec: vi.fn().mockReturnThis(),
    withNewFile: vi.fn().mockReturnThis(),
    stdout: vi.fn().mockResolvedValue('mock output'),
    stderr: vi.fn().mockResolvedValue(''),
  };
  return container as unknown as import('@dagger.io/dagger').Container;
}

function createMockContext(overrides?: Partial<ExecutionContext>): ExecutionContext {
  return {
    role: 'coder',
    workflowId: 'test-workflow',
    turnNumber: 1,
    conversationHistory: [],
    ...overrides,
  };
}

// --- Mock Registry ---
// We mock the registry module so we can control which handlers are returned

vi.mock('../../src/activities/tools/registry.js', () => {
  const handlers: Record<string, Record<string, unknown>> = {};
  return {
    getHandlerForTool: vi.fn((role: string, toolName: string) => {
      return handlers[role]?.[toolName];
    }),
    _setHandler: (role: string, toolName: string, handler: unknown) => {
      if (!handlers[role]) handlers[role] = {};
      handlers[role][toolName] = handler;
    },
    _clearHandlers: () => {
      for (const key of Object.keys(handlers)) delete handlers[key];
    },
  };
});

vi.mock('../../src/dagger/snapshots.js', () => ({
  captureFailure: vi.fn((params) => ({
    containerId: params.containerId,
    failedCommand: params.failedCommand,
    exitCode: params.exitCode,
    stderr: params.stderr,
    stdout: params.stdout,
    agentRole: params.agentRole,
    workflowId: params.workflowId,
    turnNumber: params.turnNumber,
    timestamp: '2026-01-01T00:00:00Z',
    agentHistory: params.agentHistory,
  })),
}));

// Import mocked modules
import { _setHandler, _clearHandlers } from '../../src/activities/tools/registry.js';

describe('executeTools', () => {
  const mockSetHandler = _setHandler as unknown as (role: string, name: string, handler: unknown) => void;
  const mockClearHandlers = _clearHandlers as unknown as () => void;

  beforeEach(() => {
    mockClearHandlers();
  });

  it('dispatches to correct handler', async () => {
    const mockContainer = createMockContainer();
    const ctx = createMockContext();
    const handlerFn = vi.fn().mockResolvedValue({
      result: 'file contents here',
      container: mockContainer,
    });
    mockSetHandler('coder', 'file_read', handlerFn);

    const calls: ToolCall[] = [
      { id: 'call-1', name: 'file_read', input: { path: '/workspace/src/main.ts' } },
    ];

    const result = await executeTools(calls, mockContainer, ctx);

    expect(handlerFn).toHaveBeenCalledWith(
      { path: '/workspace/src/main.ts' },
      mockContainer,
      ctx,
    );
    expect(result.results).toHaveLength(1);
    expect(result.results[0].content).toBe('file contents here');
    expect(result.results[0].isError).toBeUndefined();
  });

  it('threads container through sequential calls', async () => {
    const container1 = createMockContainer('container-1');
    const container2 = createMockContainer('container-2');
    const container3 = createMockContainer('container-3');
    const ctx = createMockContext();

    const handler1 = vi.fn().mockResolvedValue({
      result: 'first done',
      container: container2,
    });
    const handler2 = vi.fn().mockResolvedValue({
      result: 'second done',
      container: container3,
    });
    mockSetHandler('coder', 'tool_a', handler1);
    mockSetHandler('coder', 'tool_b', handler2);

    const calls: ToolCall[] = [
      { id: 'call-1', name: 'tool_a', input: {} },
      { id: 'call-2', name: 'tool_b', input: {} },
    ];

    const result = await executeTools(calls, container1, ctx);

    expect(handler1).toHaveBeenCalledWith({}, container1, ctx);
    expect(handler2).toHaveBeenCalledWith({}, container2, ctx);
    expect(result.updatedContainer).toBe(container3);
    expect(result.results).toHaveLength(2);
  });

  it('returns error for unknown tool and continues', async () => {
    const mockContainer = createMockContainer();
    const ctx = createMockContext();

    const calls: ToolCall[] = [
      { id: 'call-1', name: 'nonexistent', input: {} },
    ];

    const result = await executeTools(calls, mockContainer, ctx);

    expect(result.results).toHaveLength(1);
    expect(result.results[0].isError).toBe(true);
    expect(result.results[0].content).toContain('Unknown tool');
    expect(result.updatedContainer).toBe(mockContainer);
    expect(result.snapshot).toBeUndefined();
  });

  it('captures snapshot on shell_exec failure', async () => {
    const mockContainer = createMockContainer('pre-failure-id');
    const ctx = createMockContext();

    const failHandler = vi.fn().mockResolvedValue({
      result: 'command not found: foobar',
      container: mockContainer,
      isError: true,
    });
    mockSetHandler('coder', 'shell_exec', failHandler);

    const calls: ToolCall[] = [
      { id: 'call-1', name: 'shell_exec', input: { command: 'foobar' } },
    ];

    const result = await executeTools(calls, mockContainer, ctx);

    expect(result.snapshot).toBeDefined();
    expect(result.snapshot!.containerId).toBe('pre-failure-id');
    expect(result.snapshot!.agentRole).toBe('coder');
    expect(result.results).toHaveLength(1);
    expect(result.results[0].isError).toBe(true);
  });

  it('stops execution after fatal shell_exec failure', async () => {
    const mockContainer = createMockContainer();
    const ctx = createMockContext();

    const failHandler = vi.fn().mockResolvedValue({
      result: 'build error',
      container: mockContainer,
      isError: true,
    });
    const nextHandler = vi.fn().mockResolvedValue({
      result: 'should not run',
      container: mockContainer,
    });
    mockSetHandler('coder', 'shell_exec', failHandler);
    mockSetHandler('coder', 'file_read', nextHandler);

    const calls: ToolCall[] = [
      { id: 'call-1', name: 'shell_exec', input: { command: 'npm run build' } },
      { id: 'call-2', name: 'file_read', input: { path: 'out.txt' } },
    ];

    const result = await executeTools(calls, mockContainer, ctx);

    expect(result.results).toHaveLength(1);
    expect(nextHandler).not.toHaveBeenCalled();
    expect(result.snapshot).toBeDefined();
  });

  it('soft error continues execution', async () => {
    const mockContainer = createMockContainer();
    const ctx = createMockContext();

    const softFail = vi.fn().mockResolvedValue({
      result: 'file not found',
      container: mockContainer,
      isError: true,
    });
    const nextHandler = vi.fn().mockResolvedValue({
      result: 'second result',
      container: mockContainer,
    });
    mockSetHandler('coder', 'file_read', softFail);
    mockSetHandler('coder', 'tool_b', nextHandler);

    const calls: ToolCall[] = [
      { id: 'call-1', name: 'file_read', input: { path: 'missing.txt' } },
      { id: 'call-2', name: 'tool_b', input: {} },
    ];

    const result = await executeTools(calls, mockContainer, ctx);

    expect(result.results).toHaveLength(2);
    expect(result.results[0].isError).toBe(true);
    expect(result.results[1].isError).toBeUndefined();
    expect(nextHandler).toHaveBeenCalled();
    expect(result.snapshot).toBeUndefined();
  });

  it('sendMessage passes container through unchanged', async () => {
    const mockContainer = createMockContainer();
    const ctx = createMockContext();

    const msgHandler = vi.fn().mockResolvedValue({
      result: 'Message queued',
      container: mockContainer,
    });
    mockSetHandler('coder', 'sendMessage', msgHandler);

    const calls: ToolCall[] = [
      { id: 'call-1', name: 'sendMessage', input: { to: 'orchestrator', type: 'done', content: 'All done' } },
    ];

    const result = await executeTools(calls, mockContainer, ctx);

    expect(result.updatedContainer).toBe(mockContainer);
    expect(result.results[0].content).toBe('Message queued');
    expect(result.snapshot).toBeUndefined();
  });

  it('handles empty tool call list', async () => {
    const mockContainer = createMockContainer();
    const ctx = createMockContext();

    const result = await executeTools([], mockContainer, ctx);

    expect(result.results).toHaveLength(0);
    expect(result.updatedContainer).toBe(mockContainer);
    expect(result.snapshot).toBeUndefined();
  });

  it('passes context to handler', async () => {
    const mockContainer = createMockContainer();
    const ctx = createMockContext({ role: 'reviewer', turnNumber: 5 });

    const handler = vi.fn().mockResolvedValue({
      result: 'ok',
      container: mockContainer,
    });
    mockSetHandler('reviewer', 'some_tool', handler);

    await executeTools(
      [{ id: 'call-1', name: 'some_tool', input: { key: 'val' } }],
      mockContainer,
      ctx,
    );

    expect(handler).toHaveBeenCalledWith(
      { key: 'val' },
      mockContainer,
      expect.objectContaining({ role: 'reviewer', turnNumber: 5 }),
    );
  });

  it('captures snapshot on thrown error', async () => {
    const mockContainer = createMockContainer('err-container');
    const ctx = createMockContext();

    const throwHandler = vi.fn().mockRejectedValue(new Error('unexpected crash'));
    mockSetHandler('coder', 'some_tool', throwHandler);

    const result = await executeTools(
      [{ id: 'call-1', name: 'some_tool', input: {} }],
      mockContainer,
      ctx,
    );

    expect(result.results).toHaveLength(1);
    expect(result.results[0].isError).toBe(true);
    expect(result.results[0].content).toContain('unexpected crash');
    expect(result.snapshot).toBeDefined();
    expect(result.snapshot!.stderr).toContain('unexpected crash');
  });
});
