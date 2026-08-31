CREATE TABLE `demo_control_idempotency` (
	`workspace_id` text NOT NULL,
	`event_key` text NOT NULL,
	`event_type` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`workspace_id`, `event_key`)
);
--> statement-breakpoint
CREATE TABLE `demo_control_saturation` (
	`workspace_id` text PRIMARY KEY NOT NULL,
	`saturated` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT `demo_control_saturation_check` CHECK ("demo_control_saturation"."saturated" = 1)
);
--> statement-breakpoint
INSERT OR IGNORE INTO `demo_control_saturation` (`workspace_id`, `saturated`, `created_at`)
SELECT `workspace_id`, 1, MAX(`created_at`) FROM `demo_events`
GROUP BY `workspace_id`
HAVING COUNT(*) > 256;
--> statement-breakpoint
INSERT OR IGNORE INTO `demo_control_idempotency` (`workspace_id`, `event_key`, `event_type`, `created_at`)
SELECT candidate.`workspace_id`, candidate.`event_key`, candidate.`event_type`, candidate.`created_at`
FROM `demo_events` AS candidate
WHERE candidate.`event_key` IN (
  SELECT retained.`event_key` FROM `demo_events` AS retained
  WHERE retained.`workspace_id` = candidate.`workspace_id`
  ORDER BY retained.`created_at` DESC, retained.`event_key` DESC
  LIMIT 256
)
  AND NOT EXISTS (
    SELECT 1 FROM `demo_control_idempotency` AS known
    WHERE known.`workspace_id` = candidate.`workspace_id` AND known.`event_key` = candidate.`event_key`
  );
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS demo_control_idempotency_capacity
BEFORE INSERT ON demo_control_idempotency
WHEN EXISTS (SELECT 1 FROM demo_control_saturation WHERE workspace_id = NEW.workspace_id)
  OR (SELECT COUNT(*) FROM demo_control_idempotency WHERE workspace_id = NEW.workspace_id) >= 256
BEGIN
  SELECT RAISE(ABORT, 'demo_control_idempotency_limit_reached');
END;
--> statement-breakpoint
DELETE FROM `resolution_audit_events`
WHERE `sequence` NOT IN (
  SELECT retained.`sequence` FROM `resolution_audit_events` AS retained
  WHERE retained.`workspace_id` = `resolution_audit_events`.`workspace_id`
  ORDER BY retained.`sequence` DESC
  LIMIT 80
);
--> statement-breakpoint
DELETE FROM `demo_events`
WHERE `event_key` NOT IN (
  SELECT retained.`event_key` FROM `demo_events` AS retained
  WHERE retained.`workspace_id` = `demo_events`.`workspace_id`
  ORDER BY retained.`created_at` DESC, retained.`event_key` DESC
  LIMIT 32
);
