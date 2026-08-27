import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';

const projectRoot = resolve(import.meta.dirname, '..');
const migrationDirectory = join(projectRoot, 'drizzle');
const tablePlan = [
  { name: 'clinics', orderBy: 'id' },
  { name: 'clinic_memberships', orderBy: 'clinic_id, actor_id' },
  { name: 'audit_sequences', orderBy: 'workspace_id' },
  { name: 'intake_requests', orderBy: 'workspace_id, id' },
  { name: 'recovery_batches', orderBy: 'workspace_id, id' },
  { name: 'recovery_actions', orderBy: 'workspace_id, id' },
  { name: 'audit_events', orderBy: 'workspace_id, sequence, id' },
  { name: 'inbound_events', orderBy: 'workspace_id, id' },
];

function argument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function digest(value) {
  return createHash('sha256').update(stableJson(value)).digest('hex');
}

async function writeJson(path, value) {
  const target = resolve(projectRoot, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  return target;
}

async function migrationFiles() {
  return (await readdir(migrationDirectory))
    .filter((name) => /^\d{4}_.+\.sql$/.test(name))
    .sort();
}

async function applyMigrations(db, files) {
  for (const file of files) {
    const sql = await readFile(join(migrationDirectory, file), 'utf8');
    const statements = sql.split('--> statement-breakpoint').map((statement) => statement.trim()).filter(Boolean);
    for (const statement of statements) await db.prepare(statement).run();
  }
}

async function seedSource(db) {
  const statements = [
    db.prepare(`INSERT INTO clinics (id, name, data_mode, retention_days, created_by, created_at)
      VALUES (?, ?, 'synthetic_only', 30, ?, ?)`).bind('clinic-alpha', 'Synthetic Alpha Clinic', 'owner-alpha', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO clinics (id, name, data_mode, retention_days, created_by, created_at)
      VALUES (?, ?, 'synthetic_only', 30, ?, ?)`).bind('clinic-beta', 'Synthetic Beta Clinic', 'owner-beta', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO clinic_memberships (clinic_id, actor_id, role, is_default, created_at)
      VALUES (?, ?, ?, 1, ?)`).bind('clinic-alpha', 'owner-alpha', 'owner', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO clinic_memberships (clinic_id, actor_id, role, is_default, created_at)
      VALUES (?, ?, ?, 1, ?)`).bind('clinic-alpha', 'auditor-alpha', 'auditor', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO clinic_memberships (clinic_id, actor_id, role, is_default, created_at)
      VALUES (?, ?, ?, 1, ?)`).bind('clinic-beta', 'owner-beta', 'owner', '2026-08-27T18:00:00.000Z'),
    db.prepare('INSERT INTO audit_sequences (workspace_id, last_sequence) VALUES (?, ?)').bind('clinic-alpha', 2),
    db.prepare('INSERT INTO audit_sequences (workspace_id, last_sequence) VALUES (?, ?)').bind('clinic-beta', 1),
    db.prepare(`INSERT INTO intake_requests
      (workspace_id, id, status, missing_step, stalled_since, last_outreach_at, outreach_count, version, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, NULL, 0, 1, ?, ?)`).bind('clinic-alpha', 'IR-BACKUP-1', 'stalled', 'Registration form', '2026-08-25T12:00:00.000Z', '2026-08-25T12:00:00.000Z', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO intake_requests
      (workspace_id, id, status, missing_step, stalled_since, last_outreach_at, outreach_count, version, created_at, updated_at)
      VALUES (?, ?, ?, NULL, NULL, ?, 1, 2, ?, ?)`).bind('clinic-alpha', 'IR-BACKUP-2', 'ready_for_staff_review', '2026-08-27T16:00:00.000Z', '2026-08-26T12:00:00.000Z', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO intake_requests
      (workspace_id, id, status, missing_step, stalled_since, last_outreach_at, outreach_count, version, created_at, updated_at)
      VALUES (?, ?, ?, ?, NULL, NULL, 0, 1, ?, ?)`).bind('clinic-beta', 'IR-BACKUP-3', 'waiting_on_staff', 'Coverage exception', '2026-08-27T12:00:00.000Z', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO recovery_batches
      (workspace_id, id, status, queue_revision, version, policy_version, stage_idempotency_key, applied_idempotency_key, created_by, approved_by, rejected_by, rejection_reason, created_at, approved_at, rejected_at, applied_at)
      VALUES (?, ?, 'applied', ?, 3, 'intake-recovery-v1', ?, ?, ?, ?, NULL, NULL, ?, ?, NULL, ?)`)
      .bind('clinic-alpha', 'RB-BACKUP-1', 'q1-backup', 'stage-backup-1', 'apply-backup-1', 'owner-alpha', 'owner-alpha', '2026-08-27T17:00:00.000Z', '2026-08-27T17:05:00.000Z', '2026-08-27T17:10:00.000Z'),
    db.prepare(`INSERT INTO recovery_actions
      (workspace_id, id, batch_id, request_id, request_version, policy_version, rule_id, action_type, rationale, blocked_reason, preview, status, idempotency_key, created_at, applied_at)
      VALUES (?, ?, ?, ?, 1, 'intake-recovery-v1', 'IR-POL-001', 'registration_reminder', ?, NULL, ?, 'applied', ?, ?, ?)`)
      .bind('clinic-alpha', 'RA-BACKUP-1', 'RB-BACKUP-1', 'IR-BACKUP-1', 'Synthetic threshold and cooldown allow one simulated reminder.', 'Record one simulated registration reminder.', 'action-backup-1', '2026-08-27T17:00:00.000Z', '2026-08-27T17:10:00.000Z'),
    db.prepare(`INSERT INTO recovery_actions
      (workspace_id, id, batch_id, request_id, request_version, policy_version, rule_id, action_type, rationale, blocked_reason, preview, status, idempotency_key, created_at, applied_at)
      VALUES (?, ?, ?, ?, 1, 'intake-recovery-v1', 'IR-POL-004', NULL, ?, ?, NULL, 'blocked', ?, ?, NULL)`)
      .bind('clinic-alpha', 'RA-BACKUP-2', 'RB-BACKUP-1', 'IR-BACKUP-2', 'Request is already ready.', 'No recovery action is allowed.', 'action-backup-2', '2026-08-27T17:00:00.000Z'),
    db.prepare(`INSERT INTO audit_events
      (workspace_id, id, sequence, event_type, actor_id, tool_name, entity_type, entity_id, details_json, created_at)
      VALUES (?, ?, 1, 'workspace_seeded', ?, NULL, 'workspace', NULL, '{}', ?)`)
      .bind('clinic-alpha', 'AE-BACKUP-1', 'owner-alpha', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO audit_events
      (workspace_id, id, sequence, event_type, actor_id, tool_name, entity_type, entity_id, details_json, created_at)
      VALUES (?, ?, 2, 'recovery_batch_applied', ?, 'apply_approved_recovery_batch', 'batch', ?, '{}', ?)`)
      .bind('clinic-alpha', 'AE-BACKUP-2', 'owner-alpha', 'RB-BACKUP-1', '2026-08-27T18:10:00.000Z'),
    db.prepare(`INSERT INTO audit_events
      (workspace_id, id, sequence, event_type, actor_id, tool_name, entity_type, entity_id, details_json, created_at)
      VALUES (?, ?, 1, 'workspace_seeded', ?, NULL, 'workspace', NULL, '{}', ?)`)
      .bind('clinic-beta', 'AE-BACKUP-3', 'owner-beta', '2026-08-27T18:00:00.000Z'),
    db.prepare(`INSERT INTO inbound_events
      (workspace_id, id, event_key, request_id, event_type, payload_json, created_at)
      VALUES (?, ?, ?, ?, 'intake_completed', '{"synthetic":true}', ?)`)
      .bind('clinic-alpha', 'IE-BACKUP-1', 'inbound-backup-1', 'IR-BACKUP-2', '2026-08-27T18:15:00.000Z'),
  ];
  await db.batch(statements);
}

async function rows(db, table, orderBy) {
  const result = await db.prepare(`SELECT * FROM ${table} ORDER BY ${orderBy}`).all();
  return result.results;
}

async function schemaObjects(db) {
  const result = await db.prepare(`SELECT type, name, tbl_name, sql
    FROM sqlite_schema
    WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_mf_%'
    ORDER BY type, name`).all();
  return result.results;
}

async function snapshot(db, migrationNames) {
  const tables = [];
  for (const plan of tablePlan) {
    const info = await db.prepare(`PRAGMA table_info(${plan.name})`).all();
    tables.push({
      name: plan.name,
      columns: info.results.map((column) => column.name),
      rows: await rows(db, plan.name, plan.orderBy),
    });
  }
  const schema = await schemaObjects(db);
  return {
    format: 'intake-rescue-synthetic-logical-backup',
    formatVersion: 1,
    migrationFiles: migrationNames,
    schemaDigest: digest(schema),
    tables,
  };
}

async function restore(db, backup) {
  for (const table of backup.tables) {
    if (!table.rows.length) continue;
    const columns = table.columns.join(', ');
    const placeholders = table.columns.map(() => '?').join(', ');
    await db.batch(table.rows.map((row) => db
      .prepare(`INSERT INTO ${table.name} (${columns}) VALUES (${placeholders})`)
      .bind(...table.columns.map((column) => row[column]))));
  }
}

async function logicalIntegrity(db) {
  const checks = {
    requestClinicOrphans: `SELECT COUNT(*) AS count FROM intake_requests r
      LEFT JOIN clinics c ON c.id = r.workspace_id WHERE c.id IS NULL`,
    batchClinicOrphans: `SELECT COUNT(*) AS count FROM recovery_batches b
      LEFT JOIN clinics c ON c.id = b.workspace_id WHERE c.id IS NULL`,
    actionBatchOrphans: `SELECT COUNT(*) AS count FROM recovery_actions a
      LEFT JOIN recovery_batches b ON b.workspace_id = a.workspace_id AND b.id = a.batch_id
      WHERE b.id IS NULL`,
    actionRequestOrphans: `SELECT COUNT(*) AS count FROM recovery_actions a
      LEFT JOIN intake_requests r ON r.workspace_id = a.workspace_id AND r.id = a.request_id
      WHERE r.id IS NULL`,
    inboundRequestOrphans: `SELECT COUNT(*) AS count FROM inbound_events i
      LEFT JOIN intake_requests r ON r.workspace_id = i.workspace_id AND r.id = i.request_id
      WHERE r.id IS NULL`,
    auditSequenceRegressions: `SELECT COUNT(*) AS count FROM audit_sequences s
      WHERE s.last_sequence < COALESCE((SELECT MAX(e.sequence) FROM audit_events e WHERE e.workspace_id = s.workspace_id), 0)`,
  };
  const results = {};
  for (const [name, sql] of Object.entries(checks)) {
    const result = await db.prepare(sql).first();
    results[name] = result?.count ?? -1;
  }
  return { passed: Object.values(results).every((count) => count === 0), checks: results };
}

const backupArgument = argument('--backup');
const reportArgument = argument('--report');
const miniflare = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  compatibilityDate: '2026-05-22',
  d1Databases: {
    SOURCE: 'intake-rescue-backup-source',
    RESTORE: 'intake-rescue-backup-restore',
  },
}));

try {
  const source = await miniflare.getD1Database('SOURCE');
  const restored = await miniflare.getD1Database('RESTORE');
  const migrations = await migrationFiles();
  await applyMigrations(source, migrations);
  await applyMigrations(restored, migrations);
  await seedSource(source);

  const exportStarted = performance.now();
  const sourceSnapshot = await snapshot(source, migrations);
  const sourceDigest = digest(sourceSnapshot);
  const serialized = `${JSON.stringify(sourceSnapshot, null, 2)}\n`;
  let backupPath = null;
  let restoreInput = JSON.parse(serialized);
  if (backupArgument) {
    backupPath = await writeJson(backupArgument, sourceSnapshot);
    restoreInput = JSON.parse(await readFile(backupPath, 'utf8'));
  }
  const exportDurationMs = Math.round((performance.now() - exportStarted) * 100) / 100;

  const restoreStarted = performance.now();
  await restore(restored, restoreInput);
  const restoredSnapshot = await snapshot(restored, migrations);
  const restoredDigest = digest(restoredSnapshot);
  const restoreDurationMs = Math.round((performance.now() - restoreStarted) * 100) / 100;

  const sourceIntegrity = await logicalIntegrity(source);
  const restoredIntegrity = await logicalIntegrity(restored);
  const exactMatch = sourceDigest === restoredDigest;
  const clinicCounts = Object.fromEntries(await Promise.all(['clinic-alpha', 'clinic-beta'].map(async (clinicId) => {
    const result = await restored.prepare('SELECT COUNT(*) AS count FROM intake_requests WHERE workspace_id = ?').bind(clinicId).first();
    return [clinicId, result?.count ?? 0];
  })));

  await restored.prepare("UPDATE intake_requests SET status = 'tampered' WHERE workspace_id = 'clinic-alpha' AND id = 'IR-BACKUP-1'").run();
  const tamperedDigest = digest(await snapshot(restored, migrations));
  const tamperDetected = tamperedDigest !== sourceDigest;
  const rowCounts = Object.fromEntries(sourceSnapshot.tables.map((table) => [table.name, table.rows.length]));
  const passed = sourceIntegrity.passed && restoredIntegrity.passed && exactMatch && tamperDetected
    && clinicCounts['clinic-alpha'] === 2 && clinicCounts['clinic-beta'] === 1;

  const report = {
    drill: 'Intake Rescue isolated synthetic D1 logical backup and restore',
    generatedAt: new Date().toISOString(),
    passed,
    scope: 'Local Miniflare D1 only; no hosted Sites database was read or changed.',
    backup: {
      format: sourceSnapshot.format,
      formatVersion: sourceSnapshot.formatVersion,
      bytes: Buffer.byteLength(serialized),
      digest: sourceDigest,
      migrationFiles: migrations,
      schemaDigest: sourceSnapshot.schemaDigest,
      rowCounts,
      exportDurationMs,
      materializedPath: backupPath,
    },
    restore: {
      digest: restoredDigest,
      exactMatch,
      sourceLogicalIntegrity: sourceIntegrity,
      restoredLogicalIntegrity: restoredIntegrity,
      restoreDurationMs,
      clinicRequestCounts: clinicCounts,
      tenantIsolationPreserved: clinicCounts['clinic-alpha'] === 2 && clinicCounts['clinic-beta'] === 1,
    },
    negativeControl: {
      tamperDetected,
      tamperedDigest,
    },
    productionClaims: {
      rpoEstablished: false,
      rtoEstablished: false,
      remoteBackupConfigured: false,
    },
  };

  if (reportArgument) await writeJson(reportArgument, report);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!passed) process.exitCode = 1;
} finally {
  await miniflare.dispose();
}
