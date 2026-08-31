CREATE TABLE `commerce_source_snapshots` (
	`workspace_id` text PRIMARY KEY NOT NULL,
	`source_mode` text NOT NULL,
	`source_label` text NOT NULL,
	`provider_order_id` text NOT NULL,
	`provider_order_name` text NOT NULL,
	`provider_revision` text NOT NULL,
	`policy_version` text NOT NULL,
	`order_json` text NOT NULL,
	`options_json` text NOT NULL,
	`fixture_verified` integer NOT NULL,
	`deadline_known` integer NOT NULL,
	`synced_at` text NOT NULL,
	CONSTRAINT "commerce_source_snapshots_mode_check" CHECK("commerce_source_snapshots"."source_mode" in ('synthetic', 'shopify_development')),
	CONSTRAINT "commerce_source_snapshots_fixture_check" CHECK("commerce_source_snapshots"."fixture_verified" in (0, 1)),
	CONSTRAINT "commerce_source_snapshots_deadline_check" CHECK("commerce_source_snapshots"."deadline_known" in (0, 1))
);
--> statement-breakpoint
CREATE INDEX `idx_commerce_source_snapshots_provider` ON `commerce_source_snapshots` (`source_mode`,`provider_order_id`,`provider_revision`);