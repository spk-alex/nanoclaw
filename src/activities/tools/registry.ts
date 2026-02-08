/**
 * Tool Registry — Dagger-aware role-to-tool mapping.
 *
 * Maps agent roles to tool definitions and handlers.
 * Each handler receives a Dagger Container and returns an updated one.
 */

import type { Container } from '@dagger.io/dagger';
import type { ToolDefinition } from '../../types.js';
import { UNIVERSAL_TOOLS, UNIVERSAL_HANDLERS } from './universal.js';
import { CODER_TOOLS, CODER_HANDLERS } from './coder.js';
import { RESEARCHER_TOOLS, RESEARCHER_HANDLERS } from './researcher.js';
import { REVIEWER_TOOLS, REVIEWER_HANDLERS } from './reviewer.js';
import { DEPLOYER_TOOLS, DEPLOYER_HANDLERS } from './deployer.js';

/** Context passed to every tool handler */
export interface ExecutionContext {
  role: string;
  workflowId: string;
  turnNumber: number;
  conversationHistory: { role: string; content: unknown }[];
}

/** Signature for all Dagger-aware tool handlers */
export type ToolHandler = (
  input: Record<string, unknown>,
  container: Container,
  context: ExecutionContext,
) => Promise<{ result: string; container: Container; isError?: boolean }>;

interface RoleToolset {
  definitions: ToolDefinition[];
  handlers: Record<string, ToolHandler>;
}

/** Role-to-toolset mapping */
const ROLE_TOOLSETS: Record<string, RoleToolset> = {
  coder: {
    definitions: [...CODER_TOOLS, ...UNIVERSAL_TOOLS],
    handlers: { ...CODER_HANDLERS, ...UNIVERSAL_HANDLERS },
  },
  fixer: {
    definitions: [...CODER_TOOLS, ...UNIVERSAL_TOOLS],
    handlers: { ...CODER_HANDLERS, ...UNIVERSAL_HANDLERS },
  },
  researcher: {
    definitions: [...RESEARCHER_TOOLS, ...UNIVERSAL_TOOLS],
    handlers: { ...RESEARCHER_HANDLERS, ...UNIVERSAL_HANDLERS },
  },
  reviewer: {
    definitions: [...REVIEWER_TOOLS, ...UNIVERSAL_TOOLS],
    handlers: { ...REVIEWER_HANDLERS, ...UNIVERSAL_HANDLERS },
  },
  deployer: {
    definitions: [...DEPLOYER_TOOLS, ...UNIVERSAL_TOOLS],
    handlers: { ...DEPLOYER_HANDLERS, ...UNIVERSAL_HANDLERS },
  },
};

/**
 * Get Anthropic-compatible tool definitions for a role.
 */
export function getToolsForRole(role: string): ToolDefinition[] {
  return ROLE_TOOLSETS[role]?.definitions ?? [];
}

/**
 * Get the handler function for a specific tool in a role.
 */
export function getHandlerForTool(role: string, toolName: string): ToolHandler | undefined {
  return ROLE_TOOLSETS[role]?.handlers[toolName];
}

/** All registered roles */
export const REGISTERED_ROLES = Object.keys(ROLE_TOOLSETS);
