CREATE TABLE `resolution_audit_events` (
	`workspace_id` text NOT NULL,
	`event_id` text NOT NULL,
	`sequence` integer NOT NULL,
	`event_type` text NOT NULL,
	`tool_name` text,
	`resource_type` text NOT NULL,
	`resource_id` text,
	`resource_version_before` text,
	`resource_version_after` text,
	`actor_id` text NOT NULL,
	`arguments_hash` text,
	`outcome` text NOT NULL,
	`details_json` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `event_id`),
	CONSTRAINT "resolution_audit_events_sequence_check" CHECK("resolution_audit_events"."sequence" >= 1),
	CONSTRAINT "resolution_audit_events_outcome_check" CHECK("resolution_audit_events"."outcome" in ('success', 'rejected'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_resolution_audit_events_sequence` ON `resolution_audit_events` (`workspace_id`,`sequence`);--> statement-breakpoint
CREATE INDEX `idx_resolution_audit_events_created` ON `resolution_audit_events` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `demo_events` (
	`workspace_id` text NOT NULL,
	`event_key` text NOT NULL,
	`event_type` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `event_key`)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`workspace_id` text NOT NULL,
	`order_id` text NOT NULL,
	`item_id` text NOT NULL,
	`title` text NOT NULL,
	`variant_title` text NOT NULL,
	`unit_price_minor` integer NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`fulfillment_status` text NOT NULL,
	`return_deadline` text NOT NULL,
	`return_status` text DEFAULT 'none' NOT NULL,
	`exchange_variant_id` text,
	`item_version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `order_id`, `item_id`),
	CONSTRAINT "order_items_price_check" CHECK("order_items"."unit_price_minor" >= 0),
	CONSTRAINT "order_items_quantity_check" CHECK("order_items"."quantity" >= 1),
	CONSTRAINT "order_items_version_check" CHECK("order_items"."item_version" >= 1),
	CONSTRAINT "order_items_fulfillment_check" CHECK("order_items"."fulfillment_status" in ('delivered', 'in_transit')),
	CONSTRAINT "order_items_return_status_check" CHECK("order_items"."return_status" in ('none', 'refund_pending', 'exchange_reserved'))
);
--> statement-breakpoint
CREATE INDEX `idx_order_items_order` ON `order_items` (`workspace_id`,`order_id`,`item_id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`workspace_id` text NOT NULL,
	`order_id` text NOT NULL,
	`order_version` integer DEFAULT 1 NOT NULL,
	`currency` text DEFAULT 'USD' NOT NULL,
	`masked_refund_destination` text NOT NULL,
	`status` text DEFAULT 'delivered' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `order_id`),
	CONSTRAINT "orders_version_check" CHECK("orders"."order_version" >= 1),
	CONSTRAINT "orders_currency_check" CHECK("orders"."currency" = 'USD'),
	CONSTRAINT "orders_status_check" CHECK("orders"."status" in ('delivered', 'resolution_applied'))
);
--> statement-breakpoint
CREATE INDEX `idx_orders_workspace_status` ON `orders` (`workspace_id`,`status`);--> statement-breakpoint
CREATE TABLE `resolution_actions` (
	`workspace_id` text NOT NULL,
	`action_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`item_id` text NOT NULL,
	`item_version` integer NOT NULL,
	`preferred_outcome` text NOT NULL,
	`resolved_outcome` text NOT NULL,
	`exchange_variant_id` text,
	`exchange_variant_label` text,
	`fallback_outcome` text,
	`refund_minor` integer NOT NULL,
	`additional_cost_minor` integer NOT NULL,
	`fee_minor` integer NOT NULL,
	`policy_rule_ids_json` text NOT NULL,
	`rationale` text NOT NULL,
	`blocked_reason` text,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`applied_at` text,
	PRIMARY KEY(`workspace_id`, `action_id`),
	CONSTRAINT "resolution_actions_version_check" CHECK("resolution_actions"."item_version" >= 1),
	CONSTRAINT "resolution_actions_money_check" CHECK("resolution_actions"."refund_minor" >= 0 and "resolution_actions"."additional_cost_minor" >= 0 and "resolution_actions"."fee_minor" >= 0),
	CONSTRAINT "resolution_actions_outcome_check" CHECK("resolution_actions"."resolved_outcome" in ('refund', 'exchange', 'keep', 'blocked')),
	CONSTRAINT "resolution_actions_status_check" CHECK("resolution_actions"."status" in ('planned', 'blocked', 'applied'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_resolution_actions_plan_item` ON `resolution_actions` (`workspace_id`,`plan_id`,`item_id`);--> statement-breakpoint
CREATE INDEX `idx_resolution_actions_plan` ON `resolution_actions` (`workspace_id`,`plan_id`);--> statement-breakpoint
CREATE TABLE `resolution_executions` (
	`workspace_id` text NOT NULL,
	`execution_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`idempotency_key` text NOT NULL,
	`order_version_before` integer NOT NULL,
	`order_version_after` integer NOT NULL,
	`status` text NOT NULL,
	`result_json` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `execution_id`),
	CONSTRAINT "resolution_executions_version_check" CHECK("resolution_executions"."order_version_before" >= 1 and "resolution_executions"."order_version_after" = "resolution_executions"."order_version_before" + 1),
	CONSTRAINT "resolution_executions_status_check" CHECK("resolution_executions"."status" = 'applied')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_resolution_executions_plan` ON `resolution_executions` (`workspace_id`,`plan_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_resolution_executions_idempotency` ON `resolution_executions` (`workspace_id`,`idempotency_key`);--> statement-breakpoint
CREATE INDEX `idx_resolution_executions_created` ON `resolution_executions` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `resolution_plans` (
	`workspace_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`order_id` text NOT NULL,
	`plan_version` integer DEFAULT 1 NOT NULL,
	`expected_order_version` integer NOT NULL,
	`policy_version` text NOT NULL,
	`item_versions_json` text NOT NULL,
	`intents_json` text NOT NULL,
	`status` text NOT NULL,
	`summary` text NOT NULL,
	`total_refund_minor` integer NOT NULL,
	`total_additional_cost_minor` integer NOT NULL,
	`return_method_json` text,
	`fees_json` text NOT NULL,
	`blocked_items_json` text NOT NULL,
	`exact_diff_json` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_by` text NOT NULL,
	`approved_by` text,
	`approved_plan_version` integer,
	`approved_at` text,
	`rejected_by` text,
	`rejected_at` text,
	`rejection_reason` text,
	`applied_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `plan_id`),
	CONSTRAINT "resolution_plans_version_check" CHECK("resolution_plans"."plan_version" >= 1 and "resolution_plans"."expected_order_version" >= 1),
	CONSTRAINT "resolution_plans_money_check" CHECK("resolution_plans"."total_refund_minor" >= 0 and "resolution_plans"."total_additional_cost_minor" >= 0),
	CONSTRAINT "resolution_plans_status_check" CHECK("resolution_plans"."status" in ('staged', 'approved', 'rejected', 'applied'))
);
--> statement-breakpoint
CREATE INDEX `idx_resolution_plans_status` ON `resolution_plans` (`workspace_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_resolution_plans_order` ON `resolution_plans` (`workspace_id`,`order_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_resolution_plans_expiry` ON `resolution_plans` (`workspace_id`,`expires_at`);--> statement-breakpoint
CREATE TABLE `return_policies` (
	`workspace_id` text NOT NULL,
	`policy_version` text NOT NULL,
	`effective_at` text NOT NULL,
	`rules_json` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `policy_version`)
);
--> statement-breakpoint
CREATE TABLE `shopper_workspaces` (
	`workspace_id` text PRIMARY KEY NOT NULL,
	`authenticated_user_id` text NOT NULL,
	`display_name` text NOT NULL,
	`data_mode` text DEFAULT 'synthetic_only' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "shopper_workspaces_synthetic_check" CHECK("shopper_workspaces"."data_mode" = 'synthetic_only')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_shopper_workspaces_user` ON `shopper_workspaces` (`authenticated_user_id`);
