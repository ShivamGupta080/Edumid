-- 0083_seed_demo_timetable.sql
-- Seed `class_timetable` rows for the DEMO school's classes (C24/T1-09 home
-- timetable DIFF). The demo teacher (Mr. Rajesh Kumar, teacher3231@demo.edumid)
-- is assigned to Class 6-A + 6-B; those rows carry his user_id so his
-- /teacher/timetable and home screen show a real week. Class 7-A rows carry
-- teacher_id NULL (no assigned teacher) — still visible to the student side.
--
-- SAFE SEED (owner rule): only the demo school client_id is touched. A fresh /
-- production DB has no such client, so the JOIN on clients yields 0 rows and
-- this migration is a no-op there — never a fabricated timetable.
--
-- Idempotent: the NOT EXISTS guard (client_id+class_id+day_of_week+period+subject)
-- makes a re-run insert nothing new.
--
-- Rollback: DELETE FROM class_timetable WHERE client_id = '33ab380a-ee95-4d08-9049-e66ea1a5cb20'
--   AND class_id IN ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae',
--                    '7b38376c-47fe-42e8-9918-5bfa5d5a8a28',
--                    'dc49a24b-5a4d-4bce-8c65-17e26d8da92a');

INSERT INTO class_timetable
  (client_id, class_id, day_of_week, period, start_time, end_time, subject, teacher_id, room)
SELECT cl.id, v.class_id::uuid, v.dow, v.period, v.start_time::time, v.end_time::time,
       v.subject, v.teacher_id::uuid, v.room
FROM (VALUES
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 1, 1, '08:30', '09:15', 'Hindi', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 1, 2, '09:20', '10:05', 'Mathematics', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 1, 3, '10:10', '10:55', 'Science', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 2, 1, '08:30', '09:15', 'English', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 2, 2, '09:20', '10:05', 'Social Studies', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 2, 3, '10:10', '10:55', 'Computer Science', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 3, 1, '08:30', '09:15', 'Mathematics', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 3, 2, '09:20', '10:05', 'Hindi', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 3, 3, '10:10', '10:55', 'Physical Education', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 4, 1, '08:30', '09:15', 'Science', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 4, 2, '09:20', '10:05', 'English', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 4, 3, '10:10', '10:55', 'Social Studies', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 5, 1, '08:30', '09:15', 'Hindi', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 5, 2, '09:20', '10:05', 'Mathematics', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7e38fed2-1f01-4bc8-9504-e1adcff9e4ae', 5, 3, '10:10', '10:55', 'Computer Science', '3f765d12-5f96-4295-b80f-09e97699e338', '6-A'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 1, 1, '08:30', '09:15', 'Hindi', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 1, 2, '09:20', '10:05', 'Mathematics', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 1, 3, '10:10', '10:55', 'Science', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 2, 1, '08:30', '09:15', 'English', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 2, 2, '09:20', '10:05', 'Social Studies', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 2, 3, '10:10', '10:55', 'Computer Science', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 3, 1, '08:30', '09:15', 'Mathematics', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 3, 2, '09:20', '10:05', 'Hindi', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 3, 3, '10:10', '10:55', 'Physical Education', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 4, 1, '08:30', '09:15', 'Science', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 4, 2, '09:20', '10:05', 'English', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 4, 3, '10:10', '10:55', 'Social Studies', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 5, 1, '08:30', '09:15', 'Hindi', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 5, 2, '09:20', '10:05', 'Mathematics', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('7b38376c-47fe-42e8-9918-5bfa5d5a8a28', 5, 3, '10:10', '10:55', 'Computer Science', '3f765d12-5f96-4295-b80f-09e97699e338', '6-B'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 1, 1, '08:30', '09:15', 'Hindi', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 1, 2, '09:20', '10:05', 'Mathematics', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 1, 3, '10:10', '10:55', 'Science', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 2, 1, '08:30', '09:15', 'English', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 2, 2, '09:20', '10:05', 'Social Studies', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 2, 3, '10:10', '10:55', 'Computer Science', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 3, 1, '08:30', '09:15', 'Mathematics', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 3, 2, '09:20', '10:05', 'Hindi', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 3, 3, '10:10', '10:55', 'Physical Education', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 4, 1, '08:30', '09:15', 'Science', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 4, 2, '09:20', '10:05', 'English', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 4, 3, '10:10', '10:55', 'Social Studies', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 5, 1, '08:30', '09:15', 'Hindi', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 5, 2, '09:20', '10:05', 'Mathematics', NULL::uuid, '7-A'),
  ('dc49a24b-5a4d-4bce-8c65-17e26d8da92a', 5, 3, '10:10', '10:55', 'Computer Science', NULL::uuid, '7-A')
) AS v(class_id, dow, period, start_time, end_time, subject, teacher_id, room)
JOIN clients cl ON cl.id = '33ab380a-ee95-4d08-9049-e66ea1a5cb20'
WHERE NOT EXISTS (
  SELECT 1 FROM class_timetable ct
  WHERE ct.client_id = cl.id
    AND ct.class_id = v.class_id::uuid
    AND ct.day_of_week = v.dow
    AND ct.subject = v.subject
    AND ct.period IS NOT DISTINCT FROM v.period
);
