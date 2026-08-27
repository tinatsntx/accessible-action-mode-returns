CREATE TABLE `audit_events` (
	`workspace_id` text NOT NULL,
	`id` text NOT NULL,
	`sequence` integer NOT NULL,
	`event_type` text NOT NULL,
	`actor_id` text NOT NULL,
	`tool_name` text,
	`entity_type` text NOT NULL,
	`entity_id` text,
	`details_json` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_audit_events_created` ON `audit_events` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_audit_events_sequence` ON `audit_events` (`workspace_id`,`sequence`);--> statement-breakpoint
CREATE TABLE `inbound_events` (
	`workspace_id` text NOT NULL,
	`id` text NOT NULL,
	`event_key` text NOT NULL,
	`request_id` text NOT NULL,
	`event_type` text NOT NULL,
	`payload_json` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_inbound_events_key` ON `inbound_events` (`workspace_id`,`event_key`);--> statement-breakpoint
CREATE TABLE `intake_requests` (
	`workspace_id` text NOT NULL,
	`id` text NOT NULL,
	`status` text NOT NULL,
	`missing_step` text,
	`stalled_since` text,
	`last_outreach_at` text,
	`outreach_count` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_intake_requests_queue` ON `intake_requests` (`workspace_id`,`status`,`stalled_since`);--> statement-breakpoint
CREATE TABLE `recovery_actions` (
	`workspace_id` text NOT NULL,
	`id` text NOT NULL,
	`batch_id` text NOT NULL,
	`request_id` text NOT NULL,
	`request_version` integer NOT NULL,
	`policy_version` text NOT NULL,
	`rule_id` text NOT NULL,
	`action_type` text,
	`rationale` text NOT NULL,
	`blocked_reason` text,
	`preview` text,
	`status` text NOT NULL,
	`idempotency_key` text NOT NULL,
	`created_at` text NOT NULL,
	`applied_at` text,
	PRIMARY KEY(`workspace_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_recovery_actions_batch` ON `recovery_actions` (`workspace_id`,`batch_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_recovery_actions_idempotency` ON `recovery_actions` (`workspace_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `recovery_batches` (
	`workspace_id` text NOT NULL,
	`id` text NOT NULL,
	`status` text NOT NULL,
	`queue_revision` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`policy_version` text NOT NULL,
	`stage_idempotency_key` text NOT NULL,
	`applied_idempotency_key` text,
	`created_by` text NOT NULL,
	`approved_by` text,
	`rejected_by` text,
	`rejection_reason` text,
	`created_at` text NOT NULL,
	`approved_at` text,
	`rejected_at` text,
	`applied_at` text,
	PRIMARY KEY(`workspace_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_recovery_batches_status` ON `recovery_batches` (`workspace_id`,`status`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_recovery_batches_stage_key` ON `recovery_batches` (`workspace_id`,`stage_idempotency_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_recovery_batches_apply_key` ON `recovery_batches` (`workspace_id`,`applied_idempotency_key`);
--> statement-breakpoint
PRAGMA optimize;
