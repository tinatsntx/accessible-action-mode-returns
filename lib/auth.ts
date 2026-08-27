import type { Principal } from './contracts';

export class AuthenticationError extends Error {
  readonly status = 401;
  readonly code = 'missing_authenticated_identity';

  constructor() {
    super('A signed-in ChatGPT identity is required for this workspace.');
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
  const localId = allowLocalIdentity ? request.headers.get('x-intake-rescue-local-user-id') : null;
  const id = platformId || localId || (allowLocalIdentity ? 'local-demo-user' : null);

  if (!id || id.length > 200 || /[\u0000-\u001f\u007f]/.test(id)) {
    throw new AuthenticationError();
  }

  const email = request.headers.get('oai-authenticated-user-email');
  const displayName = decodeDisplayName(request.headers) || email || (allowLocalIdentity ? `Local demo · ${id}` : 'Signed-in staff');

  return { id, email, displayName, localDevelopment: !platformId && allowLocalIdentity };
}
