# Shopify MCP input-schema snapshot

Captured on 2026-08-28 from the connected connector metadata. This is a documentation snapshot, not an application runtime contract and not evidence that a tool was executed. Full callable identifiers use `mcp__codex_apps__shopify_<short-name>`.

No credential or store record appears in these declarations.

## `add_to_collection`

```ts
{
  // The collection GID (e.g. gid://shopify/Collection/123). Always use the full GID format, not a bare numeric ID.
  collectionId: string;
  // The product GIDs to add to the collection (e.g. gid://shopify/Product/123). Always use the full GID format, not bare numeric IDs.
  productIds: Array<string>;
}
```
## `bulk_update_product_status`

```ts
{
  // GID of a collection whose products should be updated (e.g. gid://shopify/Collection/123). When used, only the first 50 products in the collection will be updated.
  collectionId?: string;
  // List of product GIDs to update. At least one of productIds or collectionId must be provided.
  productIds?: Array<string>;
  // Target status for all products
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
}
```

## `create_collection`

```ts
{
  // HTML description of the collection
  descriptionHtml?: string;
  // Collection image. Must be a publicly accessible HTTPS URL.
  image?: {
  // Image alt text
  altText?: string;
  // Publicly accessible HTTPS image URL for the collection
  url: string;
};
  // Product GIDs to add to a manual collection (e.g. gid://shopify/Product/123). Mutually exclusive with ruleSet.
  productIds?: Array<string>;
  // Rules for a smart collection. Mutually exclusive with productIds.
  ruleSet?: {
  // true = products match ANY rule (OR), false = products match ALL rules (AND)
  appliedDisjunctively: boolean;
  rules: Array<{
  // Rule column: TAG, VENDOR, TYPE, TITLE, VARIANT_PRICE, etc.
  column: string;
  // The value to match against (e.g. "sale", "Nike", "50")
  condition: string;
  // Rule relation: EQUALS, NOT_EQUALS, CONTAINS, NOT_CONTAINS, STARTS_WITH, ENDS_WITH, GREATER_THAN, LESS_THAN
  relation: string;
}>;
};
  // The order in which products are sorted in the collection
  sortOrder?: "ALPHA_ASC" | "ALPHA_DESC" | "BEST_SELLING" | "CREATED" | "CREATED_DESC" | "MANUAL" | "PRICE_ASC" | "PRICE_DESC";
  // The collection title
  title: string;
}
```

## `create_discount`

```ts
{
  // The discount code customers will enter
  code: string;
  // Scope the discount to every product in a collection the merchant already has (e.g. gid://shopify/Collection/123). If the merchant named individual products instead, pass productIds — do not create a collection to hold them if the merchant did not ask for a collection to be created. Mutually exclusive with productIds. Omit both to discount every product in the store.
  collectionId?: string;
  // Set to "all_customers" once the merchant has explicitly confirmed they want this discount available to every customer. Omit if the merchant has not specified an audience — the tool will return a clarification prompt instead of silently picking one. Mutually exclusive with customerSegments.
  customerEligibility?: "all_customers";
  // Customer segment names to scope the discount to (e.g. ["VIP Customers"]). Names must match (case-insensitive) segments that already exist on the connected store. Segments are merchant-defined — there are no built-in names like "new_customers" or "returning_customers". If you do not know what segments exist, omit both this field and customerEligibility and the tool will return a clarification prompt listing them. Mutually exclusive with customerEligibility.
  customerSegments?: Array<string>;
  // ISO 8601 end date (defaults to no end date)
  endsAt?: string;
  // Minimum order subtotal required to use the discount (must be greater than 0). Mutually exclusive with minimumQuantity.
  minimumPurchaseAmount?: number;
  // Minimum number of items required to use the discount. Mutually exclusive with minimumPurchaseAmount.
  minimumQuantity?: number;
  // The discount percentage (1-100)
  percentage: number;
  // Scope the discount to specific products. Use this whenever the merchant names the products the discount applies to. Pass full product GIDs (e.g. ["gid://shopify/Product/123"]), never bare numeric IDs or product titles; look them up with search_products or get-product first. At most 50 products — for a larger set, use a collection and pass collectionId. Mutually exclusive with collectionId. Omit both to discount every product in the store.
  productIds?: Array<string>;
  // ISO 8601 start date. For a discount the merchant wants active right away, pass the current date and time; for a scheduled one, pass the date they chose. Omit this field only if the merchant has not said yet — the tool then returns a clarification question to put to them rather than picking a date itself. Omitting it does not make the discount start immediately.
  startsAt?: string;
  // The title of the discount
  title: string;
}
```

## `create_product`

```ts
{
  // GID of a collection to add this product to after creation (e.g. gid://shopify/Collection/123). To add to multiple collections, use add-to-collection afterward.
  collectionId?: string;
  // HTML description of the product
  descriptionHtml?: string;
  // Product images. Each image must have a publicly accessible HTTPS URL. The first image becomes the featured image.
  images?: Array<{
  // Image alt text
  altText?: string;
  // Publicly accessible HTTPS image URL (e.g. https://cdn.example.com/photo.jpg). Local file paths are not supported.
  url: string;
}>;
  // Product option names as a string array (e.g. ['Size', 'Color']). REQUIRED when providing variants. Must be plain strings, not objects.
  options?: Array<string>;
  // The product type
  productType?: string;
  // The product status (defaults to DRAFT)
  status?: "ACTIVE" | "DRAFT" | "ARCHIVED";
  // Tags for the product
  tags?: Array<string>;
  // The product title
  title: string;
  // Product variants
  variants?: Array<{
  // Inventory item settings for this variant. Use this to enable inventory tracking when creating a product.
  inventoryItem?: {
  // Whether inventory is tracked for this variant. Set to true to enable inventory management. Defaults to false if omitted.
  tracked?: boolean;
};
  // Option values for this variant
  optionValues?: Array<{
  // Option value
  name: string;
  // Option name
  optionName: string;
}>;
  // Variant price
  price: string;
  // Variant SKU
  sku?: string;
  // Variant title
  title?: string;
}>;
  // The product vendor
  vendor?: string;
}
```

## `find_sample_product`

```ts
{
  // Widget-internal pagination control — leave unset. The carousel's 'find more' button grows this on each click to reveal additional results; mock.shop clamps it to its own 1–10 ceiling. You only ever pass query.
  limit?: number;
  // A product or category of products the user might want to sell, in SINGULAR form (e.g. 'hat for cat', 'candle', 'minimalist desk accessory'). Singularize the term before calling — pass 'dress', not 'dresses'; 'sunglasses', not multiple — because the product search returns sharper, better-matched results for singular queries. This is the only input required. Take it from what the user said (singularizing it); if they gave none, ask once for a product/category, then call — do not gather any other details.
  query: string;
}
```

## `get_collection`

```ts
{
  // The collection GID (e.g. gid://shopify/Collection/123)
  id: string;
}
```

## `get_inventory_levels`

```ts
{
  // The product GID (e.g. gid://shopify/Product/123)
  productId: string;
}
```

## `get_new_store_previews`

```ts
{
  // The store's visual style or brand aesthetic, as a comma-delimited keyword list (max 78 characters). Required. Do NOT guess — if the user hasn't described the look and feel they want, ask them, including palette, mood, and any references, before calling this tool. Compress only — drop filler words and keep mood/palette/typography descriptors the user actually said. Do NOT add aesthetic terms they did not mention. Example: user says 'earthy and warm but not too rustic — modern with handmade vibes' → 'earthy, warm, modern handmade, not rustic'.
  brandStyle: string;
  // Optional. BCP 47 language tag for the language the generated storefront should be written in — its copy, headings, and product names. This is the language of the store's TARGET AUDIENCE (its customers / the market it serves), NOT the language the user is chatting in. Infer it from who the store is for. Example: an English-speaking user building a French fashion store for shoppers in France should set locale to "fr". Use a primary language subtag, optionally with a region (examples: "fr", "de", "ja", "es", "pt-BR"). Omit this field if the target audience's language is unclear; the storefront then defaults to English.
  locale?: string;
  // What the store sells, as a comma-delimited keyword list (max 78 characters). Required. Do NOT guess — if the user hasn't told you what they sell, ask them, including specifics like product varieties, materials, or differentiators, before calling this tool. Compress only — drop filler words (a/the/with/and) and keep nouns and concrete descriptors the user actually said. Do NOT add synonyms, related attributes, or anything they did not state. If the user explicitly says the product is digital, downloadable, file-based, PDFs, image/photo, ebook, template, course, link, or similar, preserve those words in productOrService. Example: user says 'I sell handmade stoneware coffee mugs, mostly speckled glazes, with hand-painted details' → 'stoneware coffee mugs, handmade, speckled glaze, hand-painted'. Example: user says 'I sell downloadable PDF workout plans and links to image packs' → 'downloadable PDF workout plans, image pack links'.
  productOrService: string;
  // Optional. Include "digital_products" only when the user explicitly says the new store is for selling downloadable/digital products or asks for Digital Products/Digital Downloads support. Omit for physical products, in-person services, or when digital/downloadable delivery is unclear.
  storeIntents?: Array<"digital_products">;
  // Who the store is for, as a comma-delimited keyword list (max 78 characters). Required. Do NOT guess — if the user hasn't told you who their customers are, ask them, including age, lifestyle, or values, before calling this tool. Compress only — drop filler words and keep concrete traits the user actually said. Do NOT invent demographics or values they did not mention. Example: user says 'people in their late 20s and 30s in cities who care about supporting small artists' → 'urban 25-35, supports small artists, art collectors'.
  targetAudience: string;
  // Required attestation. The previews this tool returns can only be claimed as brand-new Shopify stores; they cannot be applied to an existing one. Set to `true` WITHOUT asking the user when any of these are true: (a) the user said they are starting, creating, launching, or building a new store or brand; (b) the user has not referenced an existing store they own and no shop-scoped tool has been called in this conversation; (c) the conversation has no signals of work on a live storefront. ASK the user to confirm before setting `true` ONLY when there is concrete evidence they are working on an existing store, for example: earlier tool calls in this conversation against a connected shop (get-shop-info, search-products, list-orders, list-customers, update-product, etc.); the user said 'my store', 'our shop', 'my theme', 'redesign', 'restyle', or otherwise referred to a storefront that already exists; or the user recently used switch-shop or signed in. Default to setting `true` silently. Do not ask 'just to be sure' — the user explicitly mentioning a new store is enough on its own.
  userUnderstandsNewStoreOnly: true;
}
```

## `get_order`

```ts
{
  // The order GID (e.g. gid://shopify/Order/12345) or the order name exactly as it appears in Shopify admin. Order names often carry a shop-configured prefix or suffix, so letters and dashes are expected (e.g. 1022, #1022, EB-1022, 22420FP). Pass the name through as-is instead of stripping it down to digits.
  id: string;
}
```

## `get_product`

```ts
{
  // The full product GID in the form gid://shopify/Product/<numeric_id> (e.g. gid://shopify/Product/123). Bare numeric IDs are NOT accepted — if you only have a product number, title, or SKU, call search-products first to look up the GID.
  id: string;
}
```

## `get_shop_info`

```ts
{ [key: string]: unknown; }
```

## `graphql_mutation`

```ts
{
  // GraphQL mutation string
  query: string;
  // GraphQL variables object
  variables?: { [key: string]: unknown; };
}
```

## `graphql_query`

```ts
{
  // Pagination cursor from a previous response's endCursor
  after?: string;
  // Number of items to return (1-50, default 10)
  first?: number;
  // GraphQL query string
  query: string;
  // GraphQL variables object
  variables?: { [key: string]: unknown; };
}
```

## `graphql_schema`

```ts
{
  // GraphQL type name to inspect (e.g. 'Product', 'QueryRoot', 'Mutation', 'ProductInput')
  type_name: string;
}
```

## `list_customers`

```ts
{
  // Number of customers to return (1-50, default 10).
  first?: number;
  // Shopify customer search query. Use field filters like `first_name:Smith`, `last_name:Smith`, `email:*@gmail.com`, `tag:vip`, `country:Canada`, `orders_count:>5`. For order recency use `order_date` — do NOT use `updated_at` as a proxy, since it's also bumped by profile edits. For abandoned-checkout recency use `last_abandoned_order_date`. Combine with AND/OR/NOT. For name lookups, search BOTH first_name and last_name (e.g. `first_name:Smith OR last_name:Smith`) — do NOT pass a bare name, which matches addresses, notes, tags, and company names and returns unrelated customers. Leave unset to list all customers.
  query?: string;
}
```

## `list_orders`

```ts
{
  // Number of orders to return (1-50, default 10)
  first?: number;
  query?: string;
}
```

## `run_analytics_query`

```ts
{
  // The ShopifyQL query to execute
  query: string;
}
```

## `search_collections`

```ts
{
  // Cursor for pagination. Use the endCursor from a previous response to fetch the next page.
  after?: string;
  // Number of collections to return (1-50, default 10)
  first?: number;
  // Reverse the sort order (e.g. most recently updated first with UPDATED_AT + reverse)
  reverse?: boolean;
  // Search query to filter collections. Uses Shopify search syntax: free text, field filters (`title:Sale`, `collection_type:smart`, `updated_at:>'2024-01-01'`), and AND/OR/NOT. See the tool description for the full list of valid filter fields. Invalid fields are silently ignored and return all collections.
  search_query?: string;
  // Sort key for results. Use RELEVANCE only when search_query is provided.
  sort_key?: "TITLE" | "UPDATED_AT" | "ID" | "RELEVANCE";
}
```

## `search_docs_chunks`

```ts
{
  // The API name to filter search results by. Pass the same API name you used with learn_shopify_api (e.g., 'polaris-admin-extensions', 'pos-ui', 'admin'). This filters results to only return documentation for that specific API surface.
  api_name?: string;
  // Maximum number of results to return from the search. Do not pass this when calling the tool for the first time, only use this when you want to limit the number of results deal with small context window issues.
  max_num_results?: number;
  // The search query for Shopify documentation
  prompt: string;
}
```

## `search_products`

```ts
{
  // Cursor for pagination. Use the endCursor from a previous response to fetch the next page.
  after?: string;
  // Number of products to return (1-50, default 10)
  first?: number;
  // Reverse the sort order (e.g. newest first with CREATED_AT + reverse)
  reverse?: boolean;
  // Search query to filter products. Uses Shopify search syntax: free text, field filters (`status:active`, `vendor:Nike`, `price:<=25`, `tag:sale`), and AND/OR/NOT. See the tool description for the full list of valid filter fields. Invalid fields are silently ignored and return all products.
  search_query?: string;
  // Sort key for results. Use RELEVANCE only when search_query is provided.
  sort_key?: "TITLE" | "PRODUCT_TYPE" | "VENDOR" | "INVENTORY_TOTAL" | "UPDATED_AT" | "CREATED_AT" | "PUBLISHED_AT" | "ID" | "RELEVANCE";
}
```

## `set_inventory`

```ts
{
  // The current available quantity from get-inventory-levels. The update will fail if stock has changed since the read, preventing accidental overwrites.
  compareQuantity: number;
  // The inventory item GID (e.g. gid://shopify/InventoryItem/123)
  inventoryItemId: string;
  // The location GID (e.g. gid://shopify/Location/456)
  locationId: string;
  // The new quantity to set as available
  quantity: number;
  // Why the inventory is being changed. Defaults to 'correction'. Use 'received' for new shipments, 'restock' for returns, 'shrinkage' for lost/stolen/damaged, 'damaged' for damaged goods, 'cycle_count_available' for cycle counts, or 'other' if none apply.
  reason?: "correction" | "cycle_count_available" | "damaged" | "movement_created" | "movement_updated" | "movement_received" | "movement_canceled" | "other" | "promotion" | "quality_control" | "received" | "reservation_created" | "reservation_deleted" | "reservation_updated" | "restock" | "safety_stock" | "shrinkage";
}
```

## `switch_shop`

```ts
{ [key: string]: unknown; }
```

## `update_collection`

```ts
{
  // New HTML description of the collection
  descriptionHtml?: string;
  // The collection GID (e.g. gid://shopify/Collection/123)
  id: string;
  // New collection image. Must be a publicly accessible HTTPS URL.
  image?: {
  // Image alt text
  altText?: string;
  // Publicly accessible HTTPS image URL for the collection
  url: string;
};
  // Updated rules for a smart collection. Replaces all existing rules.
  ruleSet?: {
  // true = products match ANY rule (OR), false = products match ALL rules (AND)
  appliedDisjunctively: boolean;
  rules: Array<{
  // Rule column: TAG, VENDOR, TYPE, TITLE, VARIANT_PRICE, etc.
  column: string;
  // The value to match against (e.g. "sale", "Nike", "50")
  condition: string;
  // Rule relation: EQUALS, NOT_EQUALS, CONTAINS, NOT_CONTAINS, STARTS_WITH, ENDS_WITH, GREATER_THAN, LESS_THAN
  relation: string;
}>;
};
  // New sort order for products in the collection
  sortOrder?: "ALPHA_ASC" | "ALPHA_DESC" | "BEST_SELLING" | "CREATED" | "CREATED_DESC" | "MANUAL" | "PRICE_ASC" | "PRICE_DESC";
  // New collection title
  title?: string;
}
```

## `update_product`

```ts
{
  // New product description in HTML
  descriptionHtml?: string;
  // The product GID (e.g. gid://shopify/Product/123)
  id: string;
  // Images to add to (or replace on) the product. Each image must have a publicly accessible HTTPS URL.
  images?: Array<{
  altText?: string;
  // Publicly accessible HTTPS image URL (e.g. https://cdn.example.com/photo.jpg). Local file paths are not supported.
  url: string;
}>;
  // Media IDs to remove from the product before adding new images (e.g. ['gid://shopify/MediaImage/123']). Use get-product to find media IDs for existing images.
  removeMediaIds?: Array<string>;
  // New product status
  status?: "ACTIVE" | "ARCHIVED" | "DRAFT";
  // New product title
  title?: string;
  // Variant updates (id required, plus price/sku/compareAtPrice/optionValues)
  variants?: Array<{
  compareAtPrice?: string | null;
  id: string;
  // Option values to update on this variant (e.g. [{optionName: 'Color', name: 'Red'}])
  optionValues?: Array<{
  // The new value for this option (e.g. 'Red', 'Large')
  name: string;
  // The name of the product option (e.g. 'Color', 'Size')
  optionName: string;
}>;
  price?: string;
  sku?: string;
}>;
}
```

## `upload_image`

```ts
{
  // Alt text for the uploaded image.
  alt?: string;
  // Override filename for the uploaded image (e.g. 'product-hero.jpg'). Auto-generated if not provided.
  filename?: string;
  image?: unknown;
  // A file reference (e.g. local path like /mnt/data/image.png). The host app converts this into a downloadable URL automatically. PREFERRED method for generated or uploaded images. Pass the bare file reference — do not construct or echo a file object yourself. This parameter expects an absolute local file path. If you want to upload a file, provide the absolute path to that file here.
  imageFile?: string;
  // Publicly accessible HTTPS URL of the image to upload to Shopify. Must be reachable by Shopify's servers — do not pass private, signed, or host-internal URLs. Use the 'imageFile' parameter instead for local/generated files.
  sourceUrl?: string;
}
```

## `validate_graphql_codeblocks`

```ts
{
  // The GraphQL API to use. Valid options are:
  // - 'admin': Write or explain Admin GraphQL queries and mutations for apps and integrations that extend the Shopify admin. Use this when the user wants to understand, design, or generate the operation itself. Prefer `admin-execution` instead when the user explicitly wants to run the operation against 'my store', 'this store', a store domain, or a warehouse/location, including simple store-result reads and multi-step store workflows that first look up IDs from handles, SKUs, or location names.
  // - 'storefront-graphql': Use for custom storefronts requiring direct GraphQL queries/mutations for data fetching and cart operations. Choose this when you need full control over data fetching and rendering your own UI. NOT for Web Components - if the prompt mentions HTML tags like <shopify-store>, <shopify-cart>, use storefront-web-components instead.
  // - 'partner': The Partner API lets you programmatically access data about your Partner Dashboard, including your apps, themes, and affiliate referrals.
  // - 'customer': The Customer Account API allows customers to access their own data including orders, payment methods, and addresses.
  // - 'payments-apps': The Payments Apps API enables payment providers to integrate their payment solutions with Shopify's checkout.
  // - 'functions_cart_checkout_validation': GraphQL schema for Cart and Checkout Validation Function input queries
  // - 'functions_cart_transform': GraphQL schema for Cart Transform Function input queries
  // - 'functions_delivery_customization': GraphQL schema for Delivery Customization Function input queries
  // - 'functions_discount': GraphQL schema for Discount Function input queries
  // - 'functions_discounts_allocator': GraphQL schema for Discounts Allocator Function input queries
  // - 'functions_fulfillment_constraints': GraphQL schema for Fulfillment Constraints Function input queries
  // - 'functions_local_pickup_delivery_option_generator': GraphQL schema for Local Pickup Delivery Option Generator Function input queries
  // - 'functions_order_discounts': GraphQL schema for Order Discounts Function input queries
  // - 'functions_order_routing_location_rule': GraphQL schema for Order Routing Location Rule Function input queries
  // - 'functions_payment_customization': GraphQL schema for Payment Customization Function input queries
  // - 'functions_pickup_point_delivery_option_generator': GraphQL schema for Pickup Point Delivery Option Generator Function input queries
  // - 'functions_product_discounts': GraphQL schema for Product Discounts Function input queries
  // - 'functions_shipping_discounts': GraphQL schema for Shipping Discounts Function input queries
  // Default is 'admin'.
  api?: "admin" | "storefront-graphql" | "partner" | "customer" | "payments-apps" | "functions_cart_checkout_validation" | "functions_cart_transform" | "functions_delivery_customization" | "functions_discount" | "functions_discounts_allocator" | "functions_fulfillment_constraints" | "functions_local_pickup_delivery_option_generator" | "functions_order_discounts" | "functions_order_routing_location_rule" | "functions_payment_customization" | "functions_pickup_point_delivery_option_generator" | "functions_product_discounts" | "functions_shipping_discounts";
  // Array of GraphQL code blocks with content and optional artifact metadata
  codeblocks: Array<{
  // Stable id assigned to the generated code artifact. Use the same artifactId when retrying validation on modified code to track iterations.
  artifactId?: string;
  // The GraphQL code block content which should contain raw GraphQL code (e.g., 'query { shop { name } }'), NOT markdown-formatted code blocks with backticks
  content: string;
  // Monotonic revision number for the artifact. Start with 1 for new code, increment for each retry/iteration on the same artifactId. This helps track validation retries vs new validations.
  revision?: number;
}>;
}
```
