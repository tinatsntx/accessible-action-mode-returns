CREATE TABLE `clinic_memberships` (
	`clinic_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`role` text NOT NULL,
	`is_default` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`clinic_id`, `actor_id`)
);
--> statement-breakpoint
CREATE INDEX `idx_clinic_memberships_actor` ON `clinic_memberships` (`actor_id`,`is_default`,`created_at`);--> statement-breakpoint
CREATE TABLE `clinics` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`data_mode` text DEFAULT 'synthetic_only' NOT NULL,
	`retention_days` integer DEFAULT 30 NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL
);
