declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    AAM_COMMERCE_SOURCE?: string;
    SHOPIFY_SHOP?: string;
    SHOPIFY_CLIENT_ID?: string;
    SHOPIFY_CLIENT_SECRET?: string;
    SHOPIFY_ORDER_ID?: string;
  }
}
