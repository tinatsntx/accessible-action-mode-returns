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

  // Keep identity-bearing platform headers server-side. Public workspace
  // snapshots receive only this bounded role label.
  const displayName = !platformId && allowLocalIdentity ? 'Local synthetic shopper' : 'Signed-in shopper';
  return { id, displayName, localDevelopment: !platformId && allowLocalIdentity };
}
