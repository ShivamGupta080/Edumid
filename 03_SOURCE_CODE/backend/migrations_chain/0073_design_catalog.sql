-- 0073_design_catalog.sql — ID-card DESIGN CATALOG (Design & Proof Studio)
--
-- The prototype (PR_studioInit().designs) offers 5 designs:
--   Doraemon Fun (Cartoon), Classic Blue (Standard), Pink Elegance (Premium),
--   Eco Green (Standard), Royal Gold (Premium).
-- Before this migration the demo tenant had only the auto-created
-- "Default ID Card" template, so GET /school/designs returned 1 row.
--
-- What this does (additive + idempotent, safe to re-run):
--   * templates.catalog BOOLEAN DEFAULT TRUE — FALSE marks legacy/auto-created
--     templates (e.g. "Default ID Card") that are NOT part of the picker.
--   * Seeds the 5 catalog designs for every existing school (clients row):
--     one templates row (client_id = the school) + one template_versions row
--     carrying category/description/background/accent in design_json.
--     Guarded by NOT EXISTS (client_id, name), so re-running never duplicates.
--
-- New schools created after this migration get the same catalog on their first
-- GET /school/designs via SchoolDesignService.ensureCatalog (same constant,
-- src/modules/school/school-design.catalog.ts).

ALTER TABLE templates ADD COLUMN IF NOT EXISTS catalog BOOLEAN NOT NULL DEFAULT TRUE;

-- Legacy templates (auto-created "Default ID Card" etc.) have NO catalog_key in
-- their latest design_json → they are not picker designs. This also runs before
-- the seed below so a re-run on a migrated DB is still idempotent.
UPDATE templates t SET catalog = FALSE
 WHERE t.catalog IS TRUE
   AND NOT EXISTS (
     SELECT 1 FROM template_versions v
      WHERE v.template_id = t.id
        AND v.design_json ? 'catalog_key'
   )
   AND NOT EXISTS (
     SELECT 1 FROM template_versions v2
      WHERE v2.template_id = t.id
        AND v2.design_json->>'catalog_key' IN ('doraemon-fun','classic-blue','pink-elegance','eco-green','royal-gold')
   );

-- ── Seed the 5 designs per existing school ──────────────────────────────────
INSERT INTO templates (client_id, name, product_kind, catalog)
SELECT c.id, d.name, 'student_id', TRUE
  FROM clients c
  CROSS JOIN (VALUES
    ('Doraemon Fun',  'Cartoon',  'Playful illustrated identity for early years', '#4389ed', 'doraemon-fun'),
    ('Classic Blue',  'Standard', 'Clean geometric school identity',              '#315efb', 'classic-blue'),
    ('Pink Elegance', 'Premium',  'Soft pink contemporary layout',                '#df7ca5', 'pink-elegance'),
    ('Eco Green',     'Standard', 'Fresh green identity design',                  '#219b79', 'eco-green'),
    ('Royal Gold',    'Premium',  'Premium gold accent card',                     '#bd8b32', 'royal-gold')
  ) AS d(name, category, description, background, catalog_key)
 WHERE c.deleted_at IS NULL
   AND NOT EXISTS (
     SELECT 1 FROM templates t WHERE t.client_id = c.id AND t.name = d.name
   );

-- ── Point active selections at a picker design ─────────────────────────────
-- The demo had its tenant-wide selection on the legacy "Default ID Card"
-- (catalog = FALSE, not in the picker). Re-point any active selection whose
-- design is not a catalog design to "Classic Blue" (the prototype's standard
-- blue) so the selected chip and the proof PDF always reference a real picker
-- design. UPDATE only — the one-active-per-project partial unique index forbids
-- inserting a second active row. Idempotent (second run matches nothing).
UPDATE design_selections s
   SET design_id = t.id, updated_at = now()
  FROM templates t
 WHERE s.active
   AND t.client_id = s.client_id
   AND t.name = 'Classic Blue'
   AND t.catalog IS TRUE
   AND NOT EXISTS (SELECT 1 FROM templates d WHERE d.id = s.design_id AND d.catalog IS TRUE);

INSERT INTO template_versions (template_id, version, design_json, approved_at)
SELECT t.id, 1,
       jsonb_build_object(
         'category',    d.category,
         'description', d.description,
         'background',  d.background,
         'accent',      '#ffffff',
         'catalog_key', d.catalog_key
       ),
       now()
  FROM templates t
  JOIN clients c ON c.id = t.client_id
  JOIN (VALUES
    ('Doraemon Fun',  'Cartoon',  'Playful illustrated identity for early years', '#4389ed', 'doraemon-fun'),
    ('Classic Blue',  'Standard', 'Clean geometric school identity',              '#315efb', 'classic-blue'),
    ('Pink Elegance', 'Premium',  'Soft pink contemporary layout',                '#df7ca5', 'pink-elegance'),
    ('Eco Green',     'Standard', 'Fresh green identity design',                  '#219b79', 'eco-green'),
    ('Royal Gold',    'Premium',  'Premium gold accent card',                     '#bd8b32', 'royal-gold')
  ) AS d(name, category, description, background, catalog_key) ON d.name = t.name
 WHERE t.catalog IS TRUE
   AND NOT EXISTS (
     SELECT 1 FROM template_versions v WHERE v.template_id = t.id
   );
