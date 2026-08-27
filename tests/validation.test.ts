import { describe, expect, it } from 'vitest';
import { jsonBody, requirePageControl } from '../lib/validation';

describe('API request boundaries', () => {
  it('requires JSON content type', async () => {
    const request = new Request('https://intake-rescue.example/api/recovery', {
      method: 'POST',
      body: '{}',
      headers: { 'content-type': 'text/plain' },
    });
    await expect(jsonBody(request)).rejects.toMatchObject({ code: 'unsupported_media_type', status: 415 });
  });

  it('rejects request bodies larger than 16 KiB', async () => {
    const request = new Request('https://intake-rescue.example/api/recovery', {
      method: 'POST',
      body: JSON.stringify({ value: 'x'.repeat(16_384) }),
      headers: { 'content-type': 'application/json' },
    });
    await expect(jsonBody(request)).rejects.toMatchObject({ code: 'request_too_large', status: 413 });
  });

  it('requires both the page-control marker and exact same origin', () => {
    const missingOrigin = new Request('https://intake-rescue.example/api/demo', {
      method: 'POST',
      headers: { 'x-intake-rescue-ui-action': 'page-control' },
    });
    expect(() => requirePageControl(missingOrigin)).toThrowError(
      expect.objectContaining({ code: 'page_control_required', status: 403 }),
    );

    const sameOrigin = new Request('https://intake-rescue.example/api/demo', {
      method: 'POST',
      headers: {
        origin: 'https://intake-rescue.example',
        'x-intake-rescue-ui-action': 'page-control',
      },
    });
    expect(() => requirePageControl(sameOrigin)).not.toThrow();
  });
});
