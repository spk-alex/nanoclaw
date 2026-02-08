/**
 * Nanoclaw — Shared type definitions
 *
 * All interfaces from architecture.md and plan.md.
 * Includes Dagger/snapshot fields for Phase 3+ usage.
 */

export interface TeamTask {
  description: string;
  teamComposition: AgentRole[];
  filePaths?: string[];
  constraints?: TaskConstraints;
  workspaceDir?: string;
}

export interface TaskConstraints {
  timeoutMs?: number;
  maxTokenBudget?: number;
  maxTurnsPerAgent?: number;
  maxFixAttempts?: number;
}

export type AgentRole = 'orchestrator' | 'researcher' | 'coder' | 'reviewer' | 'deployer' | 'fixer';

export interface AgentMessage {
  from: string;
  to: string;
  type: 'result' | 'question' | 'blocker' | 'done' | 'failed';
  content: string;
  artifacts?: string[];
  snapshot?: FailureSnapshot;
  timestamp: number;
}

export interface OrchestratorCommand {
  agentId: string;
  action: 'continue' | 'new_task' | 'review' | 'stop' | 'fix';
  context: string;
  artifacts?: string[];
  snapshot?: FailureSnapshot;
  containerId?: string;
}

export interface AgentTurnInput {
  role: string;
  systemPrompt: string;
  conversationHistory: ConversationMessage[];
  newInstructions: string;
  artifacts: string[];
  tools: ToolDefinition[];
  model?: string;
  maxTokens?: number;
  containerId?: string;
  workflowId: string;
  turnNumber: number;
}

export interface AgentTurnOutput {
  messages: AgentMessage[];
  artifacts: string[];
  status: 'working' | 'done' | 'blocked' | 'failed';
  conversationHistory: ConversationMessage[];
  tokenUsage?: { input: number; output: number };
  containerId?: string;
  snapshot?: FailureSnapshot;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string | ContentBlock[];
}

export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };

export interface OrchestratorTurnInput {
  task: TeamTask;
  agentMessages: AgentMessage[];
  userMessages: string[];
  agentStates: Record<string, AgentState>;
  taskContext: SerializableTaskContext;
  decisionLog: Decision[];
}

export interface OrchestratorTurnOutput {
  commands: OrchestratorCommand[];
  updatedPlan?: string;
  decisions: Decision[];
  tokenUsage?: { input: number; output: number };
}

export interface FailureSnapshot {
  containerId: string;
  failedCommand: string[];
  exitCode: number;
  stderr: string;
  stdout: string;
  agentRole: string;
  workflowId: string;
  turnNumber: number;
  timestamp: string;
  agentHistory: ConversationMessage[];
  snapshotPath?: string;
}

export interface FixResult {
  status: 'fixed' | 'still_failing' | 'fix_causes_regression';
  fixedContent?: string;
  attempt?: { reasoning: string; patch: string };
  error?: unknown;
  containerId?: string;
}

export interface TaskContext {
  task: TeamTask;
  plan: string;
  artifacts: Map<string, Artifact>;
  decisions: Decision[];
  agentStates: Map<string, AgentState>;
  tokenUsage: { total: number; byAgent: Record<string, number> };
  failureSnapshots: FailureSnapshot[];
}

/**
 * Serializable variant of TaskContext for passing to activities.
 * Maps are converted to plain Records for JSON serialization.
 */
export interface SerializableTaskContext {
  task: TeamTask;
  plan: string;
  artifacts: Record<string, Artifact>;
  decisions: Decision[];
  agentStates: Record<string, AgentState>;
  tokenUsage: { total: number; byAgent: Record<string, number> };
  failureSnapshots: FailureSnapshot[];
}

export interface AgentState {
  role: AgentRole;
  status: 'idle' | 'working' | 'done' | 'blocked' | 'failed';
  turns: number;
  lastMessage?: string;
  conversationHistory: ConversationMessage[];
  containerId?: string;
  fixAttempts: number;
}

export interface Artifact {
  path: string;
  producedBy: string;
  version: number;
  description: string;
}

export interface Decision {
  iteration: number;
  reasoning: string;
  commands: OrchestratorCommand[];
  timestamp: number;
}

export interface TeamResult {
  status: 'completed' | 'failed' | 'timeout' | 'cancelled';
  artifacts: Artifact[];
  decisions: Decision[];
  summary: string;
  tokenUsage: { total: number; byAgent: Record<string, number> };
  durationMs: number;
  failureSnapshots: FailureSnapshot[];
  reproTests: string[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface ToolResult {
  toolUseId: string;
  content: string;
  isError?: boolean;
}

// --- Legacy WhatsApp types (kept for backward compatibility) ---

export interface AdditionalMount {
  hostPath: string;
  containerPath: string;
  readonly?: boolean;
}

export interface MountAllowlist {
  allowedRoots: AllowedRoot[];
  blockedPatterns: string[];
  nonMainReadOnly: boolean;
}

export interface AllowedRoot {
  path: string;
  allowReadWrite: boolean;
  description?: string;
}

export interface ContainerConfig {
  additionalMounts?: AdditionalMount[];
  timeout?: number;
}

export interface RegisteredGroup {
  name: string;
  folder: string;
  trigger: string;
  added_at: string;
  containerConfig?: ContainerConfig;
  requiresTrigger?: boolean;
}

export interface NewMessage {
  id: string;
  chat_jid: string;
  sender: string;
  sender_name: string;
  content: string;
  timestamp: string;
}

export interface ScheduledTask {
  id: string;
  group_folder: string;
  chat_jid: string;
  prompt: string;
  schedule_type: 'cron' | 'interval' | 'once';
  schedule_value: string;
  context_mode: 'group' | 'isolated';
  next_run: string | null;
  last_run: string | null;
  last_result: string | null;
  status: 'active' | 'paused' | 'completed';
  created_at: string;
}

export interface TaskRunLog {
  task_id: string;
  run_at: string;
  duration_ms: number;
  status: 'success' | 'error';
  result: string | null;
  error: string | null;
}

/** Options for spawning a Claude CLI subprocess */
export interface ClaudeCliOptions {
  prompt: string;
  systemPrompt?: string;
  model?: string;
  workingDirectory: string;
  sessionId?: string;
  maxTurns?: number;
  maxBudgetUsd?: number;
  allowedTools?: string[];
  disallowedTools?: string[];
  timeoutMs?: number;
  useStreamJson?: boolean;
}

/** Result from a Claude CLI subprocess invocation */
export interface ClaudeCliResult {
  success: boolean;
  output: string;
  sessionId?: string;
  costUsd?: number;
  durationMs: number;
  filesChanged: string[];
  error?: string;
}

export interface TeamStatus {
  phase: string;
  agents: Record<string, {
    status: string;
    lastMessage?: string;
    turnsCompleted: number;
    containerId?: string;
  }>;
  artifactCount: number;
  decisionCount: number;
  tokenUsage: { total: number };
  elapsedMs: number;
  failureCount: number;
  fixAttempts: number;
}
