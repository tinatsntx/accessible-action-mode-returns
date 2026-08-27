import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPrincipal } from '../lib/auth';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('authenticated identity boundary', () => {
  it('disables the localhost fallback in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const request = new Request('http://localhost:3000/api/workspace', {
      headers: { 'x-intake-rescue-local-user-id': 'local-attacker' },
    });
    expect(() => getPrincipal(request)).toThrowError(
      expect.objectContaining({ code: 'missing_authenticated_identity', status: 401 }),
    );
  });

  it('rejects oversized platform identity values', () => {
    const request = new Request('https://intake-rescue.example/api/workspace', {
      headers: { 'oai-authenticated-user-id': 'x'.repeat(201) },
    });
    expect(() => getPrincipal(request)).toThrowError(
      expect.objectContaining({ code: 'missing_authenticated_identity', status: 401 }),
    );
  });
});
