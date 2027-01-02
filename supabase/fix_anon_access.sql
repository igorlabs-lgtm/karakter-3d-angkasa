-- ============================================================================
--  SUPABASE "angkasa-studio" — Perbaikan Akses Role `anon` untuk Web App
--  Project : pbwrofsbzkwtfttdrurn  (https://pbwrofsbzkwtfttdrurn.supabase.co)
--  Tujuan  : Web app (projector/ & talk/) login pakai PUBLISHABLE key = role
--            `anon`. 4 tabel menolak dengan error Postgres 42501
--            (insufficient_privilege) karena GRANT belum pernah diberikan.
--
--  Cara pakai: Supabase Dashboard -> SQL Editor -> New query -> jalankan
--              Bagian A dulu (read-only), lalu Bagian B, lalu Bagian C
--              hanya jika Bagian A menunjukkan rls_aktif = true.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- BAGIAN A — DIAGNOSA (read-only, aman, tidak mengubah apa pun)
-- Jalankan ini lebih dulu dan simpan hasilnya.
-- ---------------------------------------------------------------------------

SELECT
  c.relname                                              AS tabel,
  c.relrowsecurity                                       AS rls_aktif,
  has_table_privilege('anon', c.oid, 'SELECT')           AS anon_select,
  has_table_privilege('anon', c.oid, 'INSERT')           AS anon_insert,
  has_table_privilege('anon', c.oid, 'UPDATE')           AS anon_update,
  has_table_privilege('anon', c.oid, 'DELETE')           AS anon_delete
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'presentation_images', 'knowledge_documents', 'stage_backgrounds',
    'visitor_memories', 'rig_presets', 'showcase_sessions'
  )
ORDER BY c.relname;

-- Policy yang sudah ada per tabel:
SELECT tablename, policyname, permissive, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;


-- ---------------------------------------------------------------------------
-- BAGIAN B — FIX GRANT (ini yang menyelesaikan error 401 / 42501)
-- Idempotent: boleh dijalankan berulang kali.
-- ---------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.presentation_images,
  public.knowledge_documents,
  public.stage_backgrounds,
  public.visitor_memories,
  public.rig_presets,
  public.showcase_sessions
TO anon;

-- Supabase menyimpan default privileges di schema `extensions`/`public` untuk
-- tabel BARU. Baris berikut bikin tabel baru di public otomatis bisa diakses
-- anon lewat PostgREST (opsional, tapi recommended untuk project kiosk).
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon;


-- ---------------------------------------------------------------------------
-- BAGIAN C — RLS POLICY
-- HANYA jalankan jika Bagian A menunjukkan rls_aktif = true untuk tabel
-- bersangkutan. Kalau RLS aktif tanpa policy, query tidak error tapi
-- mengembalikan [] kosong (gejala: "Supabase Aktif · 0 materi").
--
-- Aplikasi ini kiosk publik dengan satu owner tetap ('studio-local'), jadi
-- policy permissive `using (true)` setara dengan perilaku rig_presets dan
-- showcase_sessions yang sudah jalan.
-- ---------------------------------------------------------------------------

-- presentation_images -------------------------------------------------------
DROP POLICY IF EXISTS anon_full_presentation_images ON public.presentation_images;
CREATE POLICY anon_full_presentation_images
  ON public.presentation_images
  FOR ALL TO anon
  USING (true)
  WITH CHECK (true);

-- knowledge_documents -------------------------------------------------------
DROP POLICY IF EXISTS anon_full_knowledge_documents ON public.knowledge_documents;
CREATE POLICY anon_full_knowledge_documents
  ON public.knowledge_documents
  FOR ALL TO anon
  USING (true)
  WITH CHECK (true);

-- stage_backgrounds ---------------------------------------------------------
DROP POLICY IF EXISTS anon_full_stage_backgrounds ON public.stage_backgrounds;
CREATE POLICY anon_full_stage_backgrounds
  ON public.stage_backgrounds
  FOR ALL TO anon
  USING (true)
  WITH CHECK (true);

-- visitor_memories ----------------------------------------------------------
DROP POLICY IF EXISTS anon_full_visitor_memories ON public.visitor_memories;
CREATE POLICY anon_full_visitor_memories
  ON public.visitor_memories
  FOR ALL TO anon
  USING (true)
  WITH CHECK (true);

-- rig_presets (pengaman, tabel ini sudah jalan) -----------------------------
DROP POLICY IF EXISTS anon_full_rig_presets ON public.rig_presets;
CREATE POLICY anon_full_rig_presets
  ON public.rig_presets
  FOR ALL TO anon
  USING (true)
  WITH CHECK (true);

-- showcase_sessions (pengaman, tabel ini sudah jalan) -----------------------
DROP POLICY IF EXISTS anon_full_showcase_sessions ON public.showcase_sessions;
CREATE POLICY anon_full_showcase_sessions
  ON public.showcase_sessions
  FOR ALL TO anon
  USING (true)
  WITH CHECK (true);


-- ---------------------------------------------------------------------------
-- BAGIAN D — VERIFIKASI ULANG (jalankan setelah B dan C)
-- Semua baris harus menunjukkan anon_select = true.
-- ---------------------------------------------------------------------------
SELECT
  c.relname        AS tabel,
  c.relrowsecurity AS rls_aktif,
  has_table_privilege('anon', c.oid, 'SELECT') AS anon_select,
  (SELECT count(*) FROM pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS jumlah_policy
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'presentation_images', 'knowledge_documents', 'stage_backgrounds',
    'visitor_memories', 'rig_presets', 'showcase_sessions'
  )
ORDER BY c.relname;

-- Catatan keamanan:
-- Publishable key memang dirancang publik (ter-bake di bundle GitHub Pages),
-- tapi artinya SIAPA PUN bisa menulis ke 6 tabel ini. Untuk kiosk pameran itu
-- biasanya diterima. Kalau tidak, ganti policy di atas jadi lebih ketat,
-- misalnya hanya SELECT untuk anon dan INSERT/UPDATE/DELETE untuk role
-- `authenticated`, lalu pindahkan upload materi ke akun login.
