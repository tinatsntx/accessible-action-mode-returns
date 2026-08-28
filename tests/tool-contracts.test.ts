import { describe, expect, it } from 'vitest';
import { WEBMCP_TOOL_CONTRACTS } from '../lib/tool-contracts';

function assertStrictObjects(schema: unknown): void {
  if (!schema || typeof schema !== 'object') return;
  const node = schema as Record<string, unknown>;
  if (node.type === 'object') expect(node.additionalProperties).toBe(false);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach(assertStrictObjects);
    else assertStrictObjects(value);
  }
}

describe('WebMCP tool contracts', () => {
  it('exports exactly five stable returns tools and no approval tool', () => {
    expect(WEBMCP_TOOL_CONTRACTS.map((tool) => tool.name)).toEqual([
      'get_order',
      'get_return_exchange_options',
      'stage_resolution_plan',
      'get_resolution_plan',
      'apply_approved_resolution',
    ]);
    expect(WEBMCP_TOOL_CONTRACTS.map((tool) => tool.name)).not.toEqual(expect.arrayContaining([
      'approve_resolution_plan',
      'reject_resolution_plan',
    ]));
  });

  it('uses strict input objects and matches frozen version/idempotency constraints', () => {
    WEBMCP_TOOL_CONTRACTS.forEach((tool) => assertStrictObjects(tool.inputSchema));
    const stage = WEBMCP_TOOL_CONTRACTS.find((tool) => tool.name === 'stage_resolution_plan')!;
    expect(stage.inputSchema.properties.expectedOrderVersion).toMatchObject({ pattern: '^order-v[1-9]\\d*$' });
    expect(stage.inputSchema.properties.intents).toMatchObject({ minItems: 1, maxItems: 20 });
    const apply = WEBMCP_TOOL_CONTRACTS.find((tool) => tool.name === 'apply_approved_resolution')!;
    expect(apply.inputSchema.properties.expectedPlanVersion).toMatchObject({ pattern: '^plan-v[1-9]\\d*$' });
    expect(apply.inputSchema.properties.idempotencyKey).toMatchObject({
      minLength: 8,
      maxLength: 128,
      pattern: '^[A-Za-z0-9:_-]+$',
    });
  });

  it('marks only read tools read-only and describes the ordinary-page approval boundary', () => {
    expect(WEBMCP_TOOL_CONTRACTS.map((tool) => [tool.name, tool.annotations.readOnlyHint])).toEqual([
      ['get_order', true],
      ['get_return_exchange_options', true],
      ['stage_resolution_plan', false],
      ['get_resolution_plan', true],
      ['apply_approved_resolution', false],
    ]);
    expect(WEBMCP_TOOL_CONTRACTS.every((tool) => tool.annotations.untrustedContentHint)).toBe(true);
    const stage = WEBMCP_TOOL_CONTRACTS.find((tool) => tool.name === 'stage_resolution_plan')!;
    const apply = WEBMCP_TOOL_CONTRACTS.find((tool) => tool.name === 'apply_approved_resolution')!;
    expect(stage.description).toMatch(/does not approve|shopper must approve/i);
    expect(apply.description).toMatch(/page-approved|simulated effects only/i);
  });
});
