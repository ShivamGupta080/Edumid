-- 0086_teacher_seed_real_data.sql
-- Seed REQUIRED real rows so the teacher screens show REAL data instead of
-- empty states (owner ask: "where is data not available, add required data
-- (dummy) from principal and sub-vendor as required").
--
-- Touches ONLY the demo school (client 33ab380a-...): every school-scoped
-- INSERT JOINs `clients` on that id, so a fresh / production DB (which has no
-- such client) is a no-op there. The `products` catalogue is GLOBAL (published
-- by the Super Admin / Main Vendor — teacher_app_hermes.html T_screenProducts
-- banner), so it is created in any DB; it is real catalogue data, not demo.
--
-- Tables created:
--   products     — the published EdumID product catalogue (T21/T22)
--   social_cards — school recognition / achievement cards (T23)
--
-- Rows seeded:
--   products        — Laminated ID Card, Smart NFC ID Card, Photo Card
--   social_cards    — 3 recognition cards for the demo teacher (Mr. Rajesh Kumar)
--   reprint_requests— 2 pending reprints for real 6-A students (T11)
--   proofs          — 2 in-flight ('sent') proofs for the Journey Project (T9)
--   notifications   — 2 unread in-app notifications for the demo teacher (T18)
--   correction_requests — 1 pending correction for a real 6-B student (T12)
--
-- Idempotent: CREATE TABLE IF NOT EXISTS + NOT EXISTS guards make a re-run
-- insert nothing new.
--
-- Rollback:
--   DELETE FROM correction_requests WHERE client_id='33ab380a-ee95-4d08-9049-e66ea1a5cb20' AND student_id='8151d202-001d-479b-97bd-ce60a2eb916f' AND status='pending';
--   DELETE FROM notifications WHERE user_id='3f765d12-5f96-4295-b80f-09e97699e338' AND client_id='33ab380a-ee95-4d08-9049-e66ea1a5cb20';
--   DELETE FROM proofs WHERE project_id='d68d8a99-b2ac-4124-9f91-681a3732ea44' AND status='sent';
--   DELETE FROM reprint_requests WHERE project_id='d68d8a99-b2ac-4124-9f91-681a3732ea44' AND status='pending' AND requester_role='teacher';
--   DELETE FROM social_cards WHERE client_id='33ab380a-ee95-4d08-9049-e66ea1a5cb20' AND user_id='3f765d12-5f96-4295-b80f-09e97699e338';
--   DROP TABLE IF EXISTS social_cards;
--   DROP TABLE IF EXISTS products;

-- ==========================================================================
-- 1. products — the global EdumID catalogue (published by Super Admin).
-- ==========================================================================
CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  price       TEXT NOT NULL,                    -- display string, e.g. '₹80 / card'
  description TEXT,
  features    JSONB NOT NULL DEFAULT '[]'::jsonb,
  emoji       TEXT NOT NULL DEFAULT '🪪',
  is_new      BOOLEAN NOT NULL DEFAULT FALSE,
  expiry      DATE,
  published   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO products (name, price, description, features, emoji, is_new, expiry)
SELECT v.name, v.price, v.description, v.features::jsonb, v.emoji, v.is_new::boolean,
       NULLIF(v.expiry, '')::date
FROM (VALUES
  ('Laminated ID Card', '₹80 / card',
   'Standard laminated school ID card with photo, name and QR. Durable PVC laminate, single-sided print.',
   '["Laminated","QR verify","Durable"]', '🪪', 'false', ''),
  ('Smart NFC ID Card', '₹120 / card',
   'Tap-to-verify NFC ID card. Instant attendance + identity check with a single tap on any NFC phone.',
   '["NFC chip","Tap to verify","Tamper-proof"]', '💳', 'true', ''),
  ('Photo Card', '₹95 / card',
   'Premium ID card with the student photo printed on the front and a QR back to the school profile.',
   '["Photo printed","Premium finish","QR back"]', '📇', 'false', '')
) AS v(name, price, description, features, emoji, is_new, expiry)
WHERE NOT EXISTS (SELECT 1 FROM products WHERE name = v.name);

-- ==========================================================================
-- 2. social_cards — school recognition / achievement cards (client-scoped).
-- ==========================================================================
CREATE TABLE IF NOT EXISTS social_cards (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id  UUID REFERENCES clients(id),
  user_id    UUID REFERENCES users(id),          -- the teacher the card is about
  card_type  VARCHAR(20) NOT NULL DEFAULT 'achievement',
  title      TEXT NOT NULL,
  who        TEXT NOT NULL,                      -- person's name on the card
  sub        TEXT,
  emoji      TEXT NOT NULL DEFAULT '🏅',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (card_type IN ('achievement','recognition'))
);

INSERT INTO social_cards (client_id, user_id, card_type, title, who, sub, emoji)
SELECT cl.id, v.user_id, v.card_type, v.title, v.who, v.sub, v.emoji
FROM (VALUES
  ('3f765d12-5f96-4295-b80f-09e97699e338'::uuid, 'achievement',
   'Subject Topper', 'Mr. Rajesh Kumar', 'Mathematics · Class 6', '📘'),
  ('3f765d12-5f96-4295-b80f-09e97699e338'::uuid, 'achievement',
   '100% Class Result', 'Mr. Rajesh Kumar', 'Class 6-A · Full attendance', '🎯'),
  ('3f765d12-5f96-4295-b80f-09e97699e338'::uuid, 'recognition',
   'Best Teacher Award', 'Mr. Rajesh Kumar', 'Academic Year 2026-27', '⭐')
) AS v(user_id, card_type, title, who, sub, emoji)
JOIN clients cl ON cl.id = '33ab380a-ee95-4d08-9049-e66ea1a5cb20'
WHERE NOT EXISTS (
  SELECT 1 FROM social_cards sc
  WHERE sc.client_id = cl.id AND sc.title = v.title AND sc.who = v.who
);

-- ==========================================================================
-- 3. reprint_requests — 2 pending reprints for real 6-A students (T11).
--    order_id is NULL by design (migration 0075 made it nullable); status stays
--    'pending' so the teacher's reprint-queue shows them as pending decisions.
-- ==========================================================================
INSERT INTO reprint_requests
  (order_id, project_id, original_student_id, reason, quantity, requester_id,
   status, request_channel, requester_role)
SELECT NULL::uuid, v.project_id, v.student_id, v.reason, v.qty, v.requester_id,
       'pending', 'app', 'teacher'
FROM (VALUES
  ('d68d8a99-b2ac-4124-9f91-681a3732ea44'::uuid,
   '8abcc1fe-27f4-4fe7-a512-1c579bff104d'::uuid, 'lost_damaged', 1,
   '3f765d12-5f96-4295-b80f-09e97699e338'::uuid),   -- AFJAL KHAN, Class 6-A
  ('d68d8a99-b2ac-4124-9f91-681a3732ea44'::uuid,
   '5491bd4b-e1ae-46a0-bf8b-51d0aaa1da38'::uuid, 'changed_photo', 1,
   '3f765d12-5f96-4295-b80f-09e97699e338'::uuid)    -- VISHNU SHUKLA, Class 6-A
) AS v(project_id, student_id, reason, qty, requester_id)
JOIN clients cl ON cl.id = '33ab380a-ee95-4d08-9049-e66ea1a5cb20'
JOIN projects pr ON pr.id = v.project_id AND pr.client_id = cl.id
WHERE NOT EXISTS (
  SELECT 1 FROM reprint_requests rr
  WHERE rr.original_student_id = v.student_id
    AND rr.reason = v.reason AND rr.status = 'pending'
);

-- ==========================================================================
-- 4. proofs — 2 in-flight ('sent') proofs for the Journey Project (T9).
--    proofs is PROJECT-level (no student column); these show in the teacher
--    proof-queue because the project carries the teacher's classes (6-A/6-B).
-- ==========================================================================
INSERT INTO proofs (project_id, version, status, watermarked_pdf_url)
SELECT v.project_id, v.version, 'sent', NULL
FROM (VALUES
  ('d68d8a99-b2ac-4124-9f91-681a3732ea44'::uuid, 1),
  ('d68d8a99-b2ac-4124-9f91-681a3732ea44'::uuid, 2)
) AS v(project_id, version)
JOIN clients cl ON cl.id = '33ab380a-ee95-4d08-9049-e66ea1a5cb20'
JOIN projects pr ON pr.id = v.project_id AND pr.client_id = cl.id
WHERE NOT EXISTS (
  SELECT 1 FROM proofs p
  WHERE p.project_id = v.project_id AND p.version = v.version AND p.status = 'sent'
);

-- ==========================================================================
-- 5. notifications — 2 unread in-app notifications for the demo teacher (T18).
--    channel 'in_app', status 'sent', read_at NULL → unread > 0.
-- ==========================================================================
INSERT INTO notifications (user_id, client_id, event_key, title, body, channel, status, attempts, max_attempts)
SELECT v.user_id, cl.id, v.event_key, v.title, v.body, 'in_app', 'sent', 1, 3
FROM (VALUES
  ('3f765d12-5f96-4295-b80f-09e97699e338'::uuid, 'proof.submitted',
   'Proof submitted for review',
   'A new class proof is ready for your review. Check the Proof queue for Class 6-A and 6-B.'),
  ('3f765d12-5f96-4295-b80f-09e97699e338'::uuid, 'reprint.requested',
   'New reprint request',
   'A student in your class has requested an ID card reprint. Review it in the Reprint queue.')
) AS v(user_id, event_key, title, body)
JOIN clients cl ON cl.id = '33ab380a-ee95-4d08-9049-e66ea1a5cb20'
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n
  WHERE n.user_id = v.user_id AND n.event_key = v.event_key AND n.title = v.title
);

-- ==========================================================================
-- 6. correction_requests — 1 pending correction for a real 6-B student (T12).
-- ==========================================================================
INSERT INTO correction_requests
  (student_id, class_id, project_id, client_id, field, old_value, new_value,
   raised_by, raised_by_role, status)
SELECT v.student_id, v.class_id, v.project_id, cl.id, v.field, v.old_value,
       v.new_value, v.raised_by, 'teacher', 'pending'
FROM (VALUES
  ('8151d202-001d-479b-97bd-ce60a2eb916f'::uuid,        -- SURYANSH CHAUHAN, Class 6-B
   '7b38376c-47fe-42e8-9918-5bfa5d5a8a28'::uuid,
   'd68d8a99-b2ac-4124-9f91-681a3732ea44'::uuid,
   'full_name', 'SURYANSH CHAUHAN', 'SURYANSH CHAUHAN',
   '3f765d12-5f96-4295-b80f-09e97699e338'::uuid)
) AS v(student_id, class_id, project_id, field, old_value, new_value, raised_by)
JOIN clients cl ON cl.id = '33ab380a-ee95-4d08-9049-e66ea1a5cb20'
WHERE NOT EXISTS (
  SELECT 1 FROM correction_requests cr
  WHERE cr.student_id = v.student_id AND cr.field = v.field AND cr.status = 'pending'
);
