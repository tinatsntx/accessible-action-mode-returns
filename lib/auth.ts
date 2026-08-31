import type { Principal } from './contracts';

export class AuthenticationError extends Error {
  readonly status = 401;
  readonly code = 'UNAUTHORIZED';
  readonly requiredAction = 'Open this Site while signed in to ChatGPT.';
  readonly retryable = false;

  constructor() {
    super('A signed-in ChatGPT identity is required for this shopper workspace.');
  }
}

function decodeDisplayName(headers: Headers) {
  const encoded = headers.get('oai-authenticated-user-full-name');
  if (!encoded || headers.get('oai-authenticated-user-full-name-encoding') !== 'percent-encoded-utf-8') {
    return null;
  }
  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

export function getPrincipal(request: Request): Principal {
  const url = new URL(request.url);
  const isLocalhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  const allowLocalIdentity = isLocalhost && process.env.NODE_ENV !== 'production';
  const platformId = request.headers.get('oai-authenticated-user-id');
  const localId = allowLocalIdentity ? request.headers.get('x-accessible-action-local-user-id') : null;
  const candidate = platformId || localId || (allowLocalIdentity ? 'local-demo-shopper' : null);
  const id = candidate?.trim() ?? null;
  const reservedPlatformIdentity = Boolean(platformId && /^(?:default|localhost|local(?:-|$))/i.test(id ?? ''));
  const reservedInternalIdentity = /^(?:synthetic|shopify_development):/i.test(id ?? '');

  if (!id || id !== candidate || id.length > 200 || /[\u0000-\u001f\u007f]/.test(id)
    || reservedPlatformIdentity || reservedInternalIdentity) {
    throw new AuthenticationError();
  }

  const email = request.headers.get('oai-authenticated-user-email');
  const displayName = decodeDisplayName(request.headers) || email || (allowLocalIdentity ? 'Local synthetic shopper' : 'Signed-in shopper');
  return { id, email, displayName, localDevelopment: !platformId && allowLocalIdentity };
}
