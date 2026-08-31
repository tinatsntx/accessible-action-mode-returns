const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const LOOPBACK_URL_MESSAGE =
  'AAM_DEMO_URL must be an http:// or https:// URL for localhost, 127.0.0.1, or ::1.';

export function validateLoopbackDemoUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(LOOPBACK_URL_MESSAGE);
  }

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error(LOOPBACK_URL_MESSAGE);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('AAM_DEMO_URL must use the http or https protocol.');
  }

  if (url.username || url.password) {
    throw new Error('AAM_DEMO_URL must not include username or password credentials.');
  }

  if (!LOOPBACK_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error(LOOPBACK_URL_MESSAGE);
  }

  return url.href;
}
