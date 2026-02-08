/**
 * Nanoclaw — Constants and default configuration values
 */

export const MODELS = {
  orchestrator: 'claude-sonnet-4-20250514',
  worker: 'claude-sonnet-4-20250514',
  cheap: 'claude-haiku-4-5-20250929',
} as const;

export const DEFAULTS = {
  taskQueue: 'nanoclaw-agents',
  maxTurnsPerAgent: 20,
  maxFixAttempts: 3,
  orchestratorTimeoutMs: 5 * 60 * 1000,      // 5 min
  agentTurnTimeoutMs: 10 * 60 * 1000,         // 10 min
  workflowTimeoutMs: 2 * 60 * 60 * 1000,      // 2 hours
  signalBatchWaitMs: 500,                       // wait 500ms for signal batching
  maxConversationTokens: 150_000,               // before summarization
  maxTokenBudget: 500_000,                      // per workflow
} as const;

export const DAGGER = {
  baseImage: 'node:22-slim',
  workspaceMountPath: '/workspace',
  snapshotBucket: 'nanoclaw-snapshots',         // R2 bucket for OCI tarballs
  reproTestDir: 'test/repro',                   // where generated repro tests go
} as const;

/** Claude CLI subprocess defaults */
export const CLAUDE_CLI = {
  /** Default binary name (resolved via PATH) */
  binary: 'claude',
  /** Default max turns per CLI invocation */
  defaultMaxTurns: 25,
  /** Default budget cap per CLI invocation in USD */
  defaultMaxBudgetUsd: 5,
  /** Default timeout per CLI invocation in ms (10 min) */
  defaultTimeoutMs: 10 * 60 * 1000,
  /** Default permission mode — bypass for non-interactive subprocess usage */
  defaultPermissionMode: 'bypassPermissions',
  /** Grace period after SIGTERM before SIGKILL (ms) */
  killGracePeriodMs: 5000,
  /** Heartbeat interval for Temporal activity progress (ms) */
  heartbeatIntervalMs: 10_000,
} as const;
