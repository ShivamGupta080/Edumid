#!/usr/bin/env node
/**
 * Demo-school FORM SETTINGS seed (default DEMO100).
 *
 * The demo school's `form_settings` row was saved by the app with only two
 * student fields (`admno`, `name`), so every surface that reads the school's
 * Form Settings — View settings, Edit/Add form, the ID-card designer, the
 * production/print payload and `GET /school/students/:id/card-payload` — saw
 * a two-field student card. Teachers (17) and staff (16) were already complete.
 *
 * This script completes the document WITHOUT inventing a second field list:
 * the canonical keys come from the compiled
 * `src/modules/forms/form-settings.constants.ts` (`DEFAULT_FIELDS`), i.e. the
 * exact keys `FormSettingsService.buildStudentCardPayload` maps. One source of
 * truth — nothing is duplicated here.
 *
 * Idempotent MERGE (never a blind overwrite):
 *   - a canonical field is added only when the school's saved doc lacks that key
 *     (a second run adds nothing, so no duplicates and no updated_at bump);
 *   - a stored row keeps its own label / show / required flags — a school that
 *     switched a field off or renamed it stays as saved;
 *   - a locked canonical field is always kept present AND shown (the same rule
 *     `validateEntityDocWrite` enforces with 409 FIELD_LOCKED);
 *   - custom fields, `admn` mode and the other entities are preserved untouched.
 *
 * Usage (from 03_SOURCE_CODE/backend, after `npm run build` so dist exists):
 *   node scripts/seed-demo-forms.js [DATABASE_URL] [--dry-run]
 *   SEED_SCHOOL_CODE=DEMO100 node scripts/seed-demo-forms.js
 * (DATABASE_URL defaults to process.env.DATABASE_URL)
 */
const path = require('path');
const { Client } = require('pg');

const SCHOOL_CODE = process.env.SEED_SCHOOL_CODE || 'DEMO100';
const ENTITY_TAB = { students: 'student', teachers: 'teacher', staff: 'staff' };

function canonicalFields() {
  const p = path.join(__dirname, '..', 'dist', 'src', 'modules', 'forms', 'form-settings.constants.js');
  let mod;
  try {
    mod = require(p);
  } catch (e) {
    console.error('SEED FAILED: compiled form-settings constants not found — run `npm run build` first.');
    console.error(String(e && e.message));
    process.exit(1);
  }
  if (!mod.DEFAULT_FIELDS) {
    console.error('SEED FAILED: dist constants do not export DEFAULT_FIELDS.');
    process.exit(1);
  }
  return mod.DEFAULT_FIELDS;
}

/**
 * Merge the canonical list into one stored entity list.
 * Returns the next list plus what was added / repaired (for the report).
 */
function mergeEntity(stored, defaults) {
  const rows = Array.isArray(stored) ? stored.map((r) => ({ ...r })) : [];
  const index = new Map();
  rows.forEach((r, i) => {
    const k = String((r && (r.k ?? r.key)) ?? '').trim();
    if (k) index.set(k, i);
  });
  const added = [];
  const repaired = [];
  for (const d of defaults) {
    const i = index.get(d.key);
    if (i === undefined) {
      rows.push({
        k: d.key,
        label: d.label,
        on: d.show,
        req: d.required,
        lock: d.locked,
        type: d.type,
        options: [...(d.options || [])],
      });
      added.push(d.key);
      continue;
    }
    const r = rows[i];
    let touched = false;
    if (!r.label) { r.label = d.label; touched = true; }
    if (r.type === undefined && r.t === undefined) { r.type = d.type; touched = true; }
    if (!Array.isArray(r.options)) { r.options = [...(d.options || [])]; touched = true; }
    if (d.locked && (r.on !== true || r.lock !== true)) {
      r.on = true;
      r.lock = true;
      touched = true;
      repaired.push(`${d.key}(locked→shown)`);
    }
    if (touched && !repaired.includes(`${d.key}(locked→shown)`)) repaired.push(d.key);
  }
  return { rows, added, repaired };
}

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== '--dry-run');
  const dryRun = process.argv.slice(2).includes('--dry-run');
  const url = args[0] || process.env.DATABASE_URL;
  if (!url) {
    console.error('SEED FAILED: no DATABASE_URL (pass as arg or env)');
    process.exit(1);
  }
  const defaults = canonicalFields();
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    const cl = await c.query(
      `SELECT id, school_code, name FROM clients WHERE school_code = $1 AND deleted_at IS NULL`,
      [SCHOOL_CODE],
    );
    if (!cl.rows.length) {
      console.error(`SEED FAILED: no active client with school_code=${SCHOOL_CODE}`);
      process.exit(1);
    }
    const client = cl.rows[0];
    console.log(`School: ${client.school_code} (${client.id}) ${client.name}`);

    const cur = await c.query('SELECT settings FROM form_settings WHERE client_id = $1 LIMIT 1', [client.id]);
    const settings = cur.rows.length && cur.rows[0].settings && typeof cur.rows[0].settings === 'object'
      ? cur.rows[0].settings
      : {};
    const next = {
      ...settings,
      fields: { ...(settings.fields ?? {}) },
      custom: { ...(settings.custom ?? {}) },
    };

    let changed = false;
    for (const entity of Object.keys(ENTITY_TAB)) {
      const tab = ENTITY_TAB[entity];
      const before = Array.isArray(next.fields[tab]) ? next.fields[tab].length : 0;
      const { rows, added, repaired } = mergeEntity(next.fields[tab], defaults[entity]);
      next.fields[tab] = rows;
      if (added.length || repaired.length) changed = true;
      console.log(
        `  ${entity.padEnd(8)} tab=${tab.padEnd(7)} fields ${before} → ${rows.length}` +
          (added.length ? `  +${added.length}: ${added.join(',')}` : '  (no missing canonical field)') +
          (repaired.length ? `  repaired: ${repaired.join(',')}` : ''),
      );
    }
    if (next.admn === undefined) { next.admn = 'auto'; changed = true; }

    if (!changed) {
      console.log('No change — the school document is already complete (idempotent no-op, updated_at untouched).');
      return;
    }
    if (dryRun) {
      console.log('--dry-run: nothing written.');
      return;
    }
    const r = await c.query(
      `INSERT INTO form_settings (client_id, settings, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (client_id) DO UPDATE SET settings = EXCLUDED.settings, updated_at = now()
       RETURNING updated_at`,
      [client.id, JSON.stringify(next)],
    );
    console.log(`Wrote form_settings for ${client.school_code} at ${r.rows[0].updated_at}`);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e && e.message ? e.message : e);
  process.exit(1);
});
