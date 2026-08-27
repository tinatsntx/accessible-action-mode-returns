CREATE TABLE `audit_sequences` (
	`workspace_id` text PRIMARY KEY NOT NULL,
	`last_sequence` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `workflow_mutation_guards` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`passed` integer NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "workflow_mutation_guards_passed_check" CHECK("workflow_mutation_guards"."passed" = 1)
);
