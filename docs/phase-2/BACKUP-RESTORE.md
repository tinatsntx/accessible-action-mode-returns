# Synthetic Backup And Restore Drill

## Purpose

`npm run backup:drill` proves a logical backup round-trip against two isolated, in-memory Miniflare D1 databases. It never connects to the deployed Site or hosted D1 binding.

## What is backed up

The drill applies the committed migrations, populates fictional tenant, membership, queue, batch, action, audit, and inbound records, and serializes every durable table. Short-lived mutation guards are deliberately excluded because they coordinate an in-flight transaction rather than represent durable product state.

The snapshot records:

- format and format version;
- ordered migration filenames;
- schema digest;
- ordered columns and rows for each durable table.

## Restore proof

The drill creates a separate D1 database, applies the same migrations, reads the materialized JSON backup, inserts tables in dependency order, and compares the complete canonical digest. It also verifies that the two synthetic clinic row counts remain isolated and runs D1-compatible orphan-reference and audit-sequence checks. D1 does not expose `PRAGMA integrity_check` through its public API, so the drill does not claim that unsupported check.

As a negative control, the drill changes one restored status and requires the digest to diverge. A false negative fails the command.

## Artifacts

The command writes the serialized backup and machine-readable report under ignored `outputs/`. The repository verification record captures only non-sensitive digests, counts, durations, and pass/fail evidence.

## Claims deliberately not made

This drill does not configure a hosted backup, access the live D1 database, establish a production RPO or RTO, prove encryption or deletion behavior, or authorize real data. A future real-data pilot would require an owner-approved platform backup mechanism and an isolated restore drill using that exact mechanism.
