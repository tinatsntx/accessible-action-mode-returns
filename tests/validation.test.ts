import { describe, expect, it } from 'vitest';
import {
  asObject,
  idempotencyKey,
  itemIds,
  jsonBody,
  orderVersion,
  planVersion,
  requirePageControl,
  resolutionIntents,
  returnMethodPreference,
} from '../lib/validation';

describe('API request boundaries', () => {
  it('accepts JSON content-type parameters and requires an object body', async () => {
    const valid = new Request('https://returns.example/api/resolution', {
      method: 'POST',
      body: '{"operation":"stage"}',
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
    await expect(jsonBody(valid)).resolves.toEqual({ operation: 'stage' });

    const array = new Request('https://returns.example/api/resolution', {
      method: 'POST',
      body: '[]',
      headers: { 'content-type': 'application/json' },
    });
    await expect(jsonBody(array)).rejects.toMatchObject({ code: 'INVALID_INPUT', status: 400 });
  });

  it.each([
    ['text/plain', '{}', 415],
    ['application/json', '{', 400],
    ['application/json', JSON.stringify({ value: 'x'.repeat(16_384) }), 413],
  ])('rejects invalid JSON transport (%s)', async (contentType, body, status) => {
    const request = new Request('https://returns.example/api/resolution', {
      method: 'POST',
      body,
      headers: { 'content-type': contentType },
    });
    await expect(jsonBody(request)).rejects.toMatchObject({ code: 'INVALID_INPUT', status });
  });

  it('rejects an oversized declared content length before reading', async () => {
    const request = new Request('https://returns.example/api/resolution', {
      method: 'POST',
      body: '{}',
      headers: { 'content-type': 'application/json', 'content-length': '16385' },
    });
    await expect(jsonBody(request)).rejects.toMatchObject({ code: 'INVALID_INPUT', status: 413 });
  });

  it('parses frozen version, money, item, method, and idempotency contracts', () => {
    expect(orderVersion('order-v12')).toBe(12);
    expect(planVersion('plan-v4')).toBe(4);
    expect(idempotencyKey('apply:PLAN_123')).toBe('apply:PLAN_123');
    expect(itemIds(['ITEM-A', 'ITEM-B'])).toEqual(['ITEM-A', 'ITEM-B']);
    expect(returnMethodPreference(undefined)).toBe('any_free_method');
    expect(resolutionIntents([
      {
        itemId: 'ITEM-SHOES',
        preferredOutcome: 'exchange',
        exchangeVariantId: 'SHOES-SIZE-9',
        fallbackOutcome: 'refund',
        maximumAdditionalCost: '0.00',
      },
    ])).toHaveLength(1);
  });

  it('rejects unsafe order and plan version numbers', () => {
    expect(() => orderVersion('order-v9007199254740992')).toThrowError(
      expect.objectContaining({ code: 'INVALID_INPUT', status: 400 }),
    );
    expect(() => planVersion('plan-v9007199254740992')).toThrowError(
      expect.objectContaining({ code: 'INVALID_INPUT', status: 400 }),
    );
  });

  it.each([
    () => orderVersion('1'),
    () => planVersion('plan-v0'),
    () => idempotencyKey('short'),
    () => idempotencyKey('invalid key spaces'),
    () => itemIds(['ITEM-A', 'ITEM-A']),
    () => resolutionIntents([{ itemId: 'ITEM-A', preferredOutcome: 'refund', maximumAdditionalCost: '0.00' }]),
    () => resolutionIntents([{ itemId: 'ITEM-A', preferredOutcome: 'exchange' }]),
    () => resolutionIntents([{ itemId: 'ITEM-A', preferredOutcome: 'keep', surprise: true }]),
    () => returnMethodPreference('teleport'),
    () => asObject([]),
  ])('rejects malformed structured values', (parse) => {
    expect(parse).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT', status: 400 }));
  });

  it('requires both the ordinary-page marker and exact same origin', () => {
    const missingOrigin = new Request('https://returns.example/api/demo', {
      method: 'POST',
      headers: { 'x-accessible-action-ui-action': 'page-control' },
    });
    const wrongOrigin = new Request('https://returns.example/api/demo', {
      method: 'POST',
      headers: {
        origin: 'https://attacker.example',
        'x-accessible-action-ui-action': 'page-control',
      },
    });
    expect(() => requirePageControl(missingOrigin)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 403 }));
    expect(() => requirePageControl(wrongOrigin)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 403 }));

    const sameOrigin = new Request('https://returns.example/api/demo', {
      method: 'POST',
      headers: {
        origin: 'https://returns.example',
        'x-accessible-action-ui-action': 'page-control',
      },
    });
    expect(() => requirePageControl(sameOrigin)).not.toThrow();
  });
});
