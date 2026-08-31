CREATE INDEX `idx_demo_events_created` ON `demo_events` (`workspace_id`,`created_at`);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS resolution_audit_events_retention
AFTER INSERT ON resolution_audit_events
BEGIN
  DELETE FROM resolution_audit_events
  WHERE workspace_id = NEW.workspace_id
    AND sequence NOT IN (
      SELECT sequence FROM resolution_audit_events
      WHERE workspace_id = NEW.workspace_id
      ORDER BY sequence DESC
      LIMIT 80
    );
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS demo_events_retention
AFTER INSERT ON demo_events
BEGIN
  DELETE FROM demo_events
  WHERE workspace_id = NEW.workspace_id
    AND event_key NOT IN (
      SELECT event_key FROM demo_events
      WHERE workspace_id = NEW.workspace_id
      ORDER BY created_at DESC, event_key DESC
      LIMIT 32
    );
END;
