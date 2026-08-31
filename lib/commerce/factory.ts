import type { CommerceSource } from './source';
import { CommerceSourceError } from './source';
import { createSyntheticCommerceSource } from './synthetic';
import {
  SHOPIFY_FIXTURE_ORDER_ID,
  ShopifyDevelopmentCommerceSource,
} from './shopify-development';

/** Synthetic data is the safe default when no source is explicitly selected. */
export const DEFAULT_COMMERCE_SOURCE_MODE = 'synthetic' as const;

export type CommerceEnvironment = Readonly<Record<string, string | undefined>>;

function runtimeEnvironment(): CommerceEnvironment {
  if (typeof process !== 'undefined' && process.env) return process.env;
  return {};
}

function requiredEnvironment(environment: CommerceEnvironment, key: string) {
  const value = environment[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new CommerceSourceError('SHOPIFY_CONFIGURATION_MISSING', `The ${key} server setting is required.`);
  }
  return value;
}

function fixedOrderOptions(environment: CommerceEnvironment) {
  const value = environment.SHOPIFY_ORDER_ID?.trim();
  if (!value) return {};
  if (/^gid:\/\/shopify\/Order\/[1-9]\d*$/.test(value)) return { expectedOrderGid: value };
  // The adapter validates this display name against the fixed AAM-2048 fixture.
  return { expectedOrderName: value };
}

/**
 * Create the configured read-only source. The function accepts an environment
 * object to keep tests deterministic; production callers should use the
 * default, which reads server-side process.env only.
 */
export function createCommerceSource(environment: CommerceEnvironment = runtimeEnvironment()): CommerceSource {
  const configuredMode = environment.AAM_COMMERCE_SOURCE;
  const mode = configuredMode === undefined
    ? DEFAULT_COMMERCE_SOURCE_MODE
    : configuredMode.trim().toLowerCase();

  if (mode === DEFAULT_COMMERCE_SOURCE_MODE) return createSyntheticCommerceSource();
  if (mode !== 'shopify_development') {
    throw new CommerceSourceError('COMMERCE_SOURCE_INVALID', 'The configured commerce source is not supported.');
  }
  if (typeof window !== 'undefined') {
    throw new CommerceSourceError('SHOPIFY_SERVER_ONLY', 'The Shopify connector is available only on the server.');
  }

  return new ShopifyDevelopmentCommerceSource({
    storeDomain: requiredEnvironment(environment, 'SHOPIFY_SHOP'),
    clientId: requiredEnvironment(environment, 'SHOPIFY_CLIENT_ID'),
    clientSecret: requiredEnvironment(environment, 'SHOPIFY_CLIENT_SECRET'),
    ...fixedOrderOptions(environment),
  });
}

export { SHOPIFY_FIXTURE_ORDER_ID };
