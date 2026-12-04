#!/usr/bin/env node

/**
 * Reconciliation helper: fetches GET /v1/admin/reconcile (with provider
 * cross-check of pending orders) and prints a human-readable summary.
 *
 * Usage:
 *   ADMIN_TOKEN=... RECONCILE_URL=https://pay.example.com node scripts/reconcile.mjs
 */

const base = (process.env.RECONCILE_URL || process.env.PUBLIC_BASE_URL || 'http://localhost:8787').replace(/\/$/, '');
const token = process.env.ADMIN_TOKEN || '';
if (!token) {
  console.error('ADMIN_TOKEN is required.');
  process.exit(1);
}

(async () => {
  const res = await fetch(`${base}/v1/admin/reconcile?verify=true`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    console.error(`Reconcile failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const report = await res.json();
  console.log(`Reconciliation — ${report.generatedAt} provider=${report.provider} testMode=${report.testMode}`);
  console.log(`Orders: ${report.total} ${JSON.stringify(report.counts)}`);
  console.log(`Downloads: ${report.downloads.ok}/${report.downloads.total} successful`);
  for (const v of report.verified) console.log(`  pending ${v.id}: remote=${v.remote}`);
  for (const m of report.mismatches) console.log(`  MISMATCH ${m.id}: ${m.note}`);
  for (const e of report.verifyErrors) console.log(`  VERIFY-ERROR ${e.id}: ${e.error}`);
  const needsEmail = (report.orders || []).filter((o) => o.emailError);
  for (const o of needsEmail) console.log(`  EMAIL-FAILED ${o.id}: ${o.emailError} — POST /v1/admin/resend`);
  if (report.mismatches.length + report.verifyErrors.length + needsEmail.length === 0) {
    console.log('Reconciliation clean.');
  }
})().catch((err) => {
  console.error(`Reconcile error: ${err.message}`);
  process.exit(1);
});
