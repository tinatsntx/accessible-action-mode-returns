import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPrincipal } from '../lib/auth';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('authenticated shopper boundary', () => {
  it('accepts a valid platform identity without exposing platform identity fields as the display label', () => {
    const request = new Request('https://returns.example/api/workspace', {
      headers: {
        'oai-authenticated-user-id': 'shopper-123',
        'oai-authenticated-user-email': 'shopper@example.test',
        'oai-authenticated-user-full-name': 'Ada%20Lovelace',
        'oai-authenticated-user-full-name-encoding': 'percent-encoded-utf-8',
      },
    });

    expect(getPrincipal(request)).toEqual({
      id: 'shopper-123',
      displayName: 'Signed-in shopper',
      localDevelopment: false,
    });
  });

  it('permits an isolated explicit identity only on non-production localhost', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const local = new Request('http://localhost:3000/api/workspace', {
      headers: { 'x-accessible-action-local-user-id': 'browser-test-actor' },
    });
    expect(getPrincipal(local)).toMatchObject({ id: 'browser-test-actor', localDevelopment: true });

    vi.stubEnv('NODE_ENV', 'production');
    expect(() => getPrincipal(local)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 401 }));
  });

  it.each([
    ['', 'empty'],
    ['x'.repeat(201), 'oversized'],
  ])('rejects an invalid platform identity (%s)', (identity) => {
    const request = new Request('https://returns.example/api/workspace', {
      headers: { 'oai-authenticated-user-id': identity },
    });
    expect(() => getPrincipal(request)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 401 }));
  });

  it('rejects a control character if an upstream runtime exposes one', () => {
    const request = {
      url: 'https://returns.example/api/workspace',
      headers: {
        get(name: string) {
          return name === 'oai-authenticated-user-id' ? 'unsafe\u0000identity' : null;
        },
      },
    } as unknown as Request;
    expect(() => getPrincipal(request)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 401 }));
  });

  it('does not honor localhost identity headers on a non-local origin', () => {
    const request = new Request('https://returns.example/api/workspace', {
      headers: { 'x-accessible-action-local-user-id': 'local-attacker' },
    });
    expect(() => getPrincipal(request)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 401 }));
  });

  it.each(['default', 'localhost', 'local-demo-shopper', '   '])('rejects reserved or blank platform identity %s', (identity) => {
    const request = new Request('https://returns.example/api/workspace', {
      headers: { 'oai-authenticated-user-id': identity },
    });
    expect(() => getPrincipal(request)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 401 }));
  });

  it.each(['synthetic:alice', 'shopify_development:alice'])('rejects internal workspace prefix identity %s', (identity) => {
    const platform = new Request('https://returns.example/api/workspace', {
      headers: { 'oai-authenticated-user-id': identity },
    });
    expect(() => getPrincipal(platform)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 401 }));

    vi.stubEnv('NODE_ENV', 'development');
    const local = new Request('http://localhost:3000/api/workspace', {
      headers: { 'x-accessible-action-local-user-id': identity },
    });
    expect(() => getPrincipal(local)).toThrowError(expect.objectContaining({ code: 'UNAUTHORIZED', status: 401 }));
  });
});
