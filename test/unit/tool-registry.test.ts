/**
 * Tool Registry — unit tests (Dagger-aware)
 *
 * Tests the new role→tool mapping with Dagger-aware handlers.
 */

import { describe, it, expect } from 'vitest';
import {
  getToolsForRole,
  getHandlerForTool,
  REGISTERED_ROLES,
} from '../../src/activities/tools/registry.js';

describe('getToolsForRole', () => {
  it('returns coder tools including shell_exec, file_write, file_read, git_diff + universal', () => {
    const tools = getToolsForRole('coder');
    const names = tools.map((t) => t.name);
    expect(names).toContain('shell_exec');
    expect(names).toContain('file_write');
    expect(names).toContain('file_read');
    expect(names).toContain('git_diff');
    expect(names).toContain('sendMessage');
    expect(names).toContain('readArtifact');
  });

  it('returns researcher tools including web_search, fetch_url, read_docs, summarize + universal', () => {
    const tools = getToolsForRole('researcher');
    const names = tools.map((t) => t.name);
    expect(names).toContain('web_search');
    expect(names).toContain('fetch_url');
    expect(names).toContain('read_docs');
    expect(names).toContain('summarize');
    expect(names).toContain('sendMessage');
    expect(names).toContain('readArtifact');
    // Researcher should NOT have write/exec tools
    expect(names).not.toContain('shell_exec');
    expect(names).not.toContain('file_write');
  });

  it('returns reviewer tools including file_read, run_tests, lint, grep + universal', () => {
    const tools = getToolsForRole('reviewer');
    const names = tools.map((t) => t.name);
    expect(names).toContain('file_read');
    expect(names).toContain('run_tests');
    expect(names).toContain('lint');
    expect(names).toContain('grep');
    expect(names).toContain('sendMessage');
    expect(names).toContain('readArtifact');
    // Reviewer should NOT have write tools
    expect(names).not.toContain('file_write');
  });

  it('returns deployer tools including deploy_preview, health_check, rollback + universal', () => {
    const tools = getToolsForRole('deployer');
    const names = tools.map((t) => t.name);
    expect(names).toContain('deploy_preview');
    expect(names).toContain('health_check');
    expect(names).toContain('rollback');
    expect(names).toContain('sendMessage');
    expect(names).toContain('readArtifact');
  });

  it('returns fixer tools (same as coder) + universal', () => {
    const tools = getToolsForRole('fixer');
    const names = tools.map((t) => t.name);
    expect(names).toContain('shell_exec');
    expect(names).toContain('file_write');
    expect(names).toContain('file_read');
    expect(names).toContain('git_diff');
    expect(names).toContain('sendMessage');
    expect(names).toContain('readArtifact');
  });

  it('returns empty array for unknown role', () => {
    expect(getToolsForRole('nonexistent')).toEqual([]);
  });

  it('all roles include universal tools (sendMessage and readArtifact)', () => {
    for (const role of REGISTERED_ROLES) {
      const tools = getToolsForRole(role);
      const names = tools.map((t) => t.name);
      expect(names).toContain('sendMessage');
      expect(names).toContain('readArtifact');
    }
  });

  it('tool definitions have valid input_schema', () => {
    for (const role of REGISTERED_ROLES) {
      const tools = getToolsForRole(role);
      for (const tool of tools) {
        expect(tool.name).toBeDefined();
        expect(tool.description).toBeDefined();
        expect(tool.description.length).toBeGreaterThan(0);
        expect(tool.input_schema).toHaveProperty('type', 'object');
      }
    }
  });
});

describe('getHandlerForTool', () => {
  it('returns a function for valid coder tool', () => {
    const handler = getHandlerForTool('coder', 'shell_exec');
    expect(typeof handler).toBe('function');
  });

  it('returns undefined for tool not assigned to role', () => {
    expect(getHandlerForTool('researcher', 'shell_exec')).toBeUndefined();
  });

  it('returns undefined for unknown role', () => {
    expect(getHandlerForTool('nonexistent', 'shell_exec')).toBeUndefined();
  });

  it('returns handler for each tools definition in each role', () => {
    for (const role of REGISTERED_ROLES) {
      const tools = getToolsForRole(role);
      for (const tool of tools) {
        const handler = getHandlerForTool(role, tool.name);
        expect(handler).toBeDefined();
        expect(typeof handler).toBe('function');
      }
    }
  });
});

describe('REGISTERED_ROLES', () => {
  it('contains all 5 expected roles', () => {
    expect(REGISTERED_ROLES).toContain('coder');
    expect(REGISTERED_ROLES).toContain('researcher');
    expect(REGISTERED_ROLES).toContain('reviewer');
    expect(REGISTERED_ROLES).toContain('deployer');
    expect(REGISTERED_ROLES).toContain('fixer');
    expect(REGISTERED_ROLES).toHaveLength(5);
  });
});
