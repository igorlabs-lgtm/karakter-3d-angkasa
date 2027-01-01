# Supabase untuk Angkasa 3D Rig Studio

Project ini menyimpan preset look-dev, kalimat bicara buatan pengguna, statistik layar-lebar,
dan file `.GLB` hasil ekspor ke Supabase. Semua akses dari browser memakai **anon key publik**
lewat `fetch` (`src/cloud/supabase.js`) — tanpa SDK tambahan.

## Status project ini (sudah diterapkan)

| | |
| --- | --- |
| Project | `angkasa-studio` · ref `pbwrofsbzkwtfttdrurn` · region Asia-Pacific (Singapore) |
| URL | `https://pbwrofsbzkwtfttdrurn.supabase.co` |
| Kredensial | `sb_publishable_…` di `.env.local` (gitignored). Password DB dibuat oleh form Supabase dan tidak pernah keluar dari browser; service key tidak pernah dibaca |
| Schema | migrasi `0001_angkasa_studio.sql` sudah dijalankan lewat SQL Editor |

Yang sudah diuji ke server asli: insert `rig_presets` (201), insert `showcase_sessions`
dari mode Layar Lebar (3 detik tercatat), unggah `.GLB` 1,23 MB ke
`rig-exports/studio-local/` lalu terbaca lewat URL publik, dan upload ke folder lain
ditolak policy.

## 1. Buat project (login pakai GitHub) — sudah dilakukan

1. Buka <https://supabase.com> → **Start your project** → **Sign up with GitHub** (akun `igorlabs-lgtm`).
2. **New project**: nama `angkasa-studio`, region **Asia-Pacific** (Singapore), password pakai
   tombol **Generate a password**. Password dan service key **jangan** pernah dikirim lewat
   chat atau masuk ke repo — catat sendiri dari layar.
3. Tunggu project siap (±2 menit).

## 2. Terapkan schema + bucket

Buka **SQL Editor** → **New query** → tempel seluruh isi
[`migrations/0001_angkasa_studio.sql`](migrations/0001_angkasa_studio.sql) → **Run**.
Editor akan bertanya *"Potential issue detected"* karena skrip memakai `drop policy if exists`;
itu normal, klik **Run query**.

Skrip itu membuat:

| Objek | Isi |
| --- | --- |
| `public.rig_presets` | preset kostum/warna/LOD/aksesori/VFX/pose/ekspresi |
| `public.speech_lines` | kalimat uji lip-sync buatan sendiri |
| `public.showcase_sessions` | durasi pakai mode Layar Lebar (kiosk) |
| Storage bucket `rig-exports` | file `.GLB` di bawah prefix `studio-local/` |
| Policy RLS | deny-by-default, semua baris & objek tersekat pada owner `studio-local` |

## 3. Sambungkan ke aplikasi

```bash
cp .env.example .env.local   # lalu isi Project URL + anon public key
npm run dev
```

Kredensial ada di **Project Settings → API Keys**: pakai baris **publishable**
(`sb_publishable_…`, pengganti anon key lama) sebagai `VITE_SUPABASE_ANON_KEY`, dan **jangan**
sentuh baris `sb_secret_…`. Setelah restart, kartu **Cloud · Supabase**
di tab **Kustomisasi** berubah aktif dan punya tiga tombol: *Simpan Preset*,
*Muat Preset Terakhir*, *Unggah .GLB ke Storage*.

## 4. Alternatif lewat CLI

```bash
npx supabase login            # membuka browser; kamu yang authorize sendiri
npx supabase projects create angkasa-studio
npx supabase db push          # memakai koneksi DB lokal/config, atau SQL Editor seperti langkah 2
```

## 5. Verifikasi cepat

- **Storage** → bucket `rig-exports` ada dan public.
- **Table Editor** → tiga tabel di atas ada, kosong, tanpa error RLS.
- Klik *Simpan Preset* → muncul satu baris baru di `rig_presets`.
- Klik *Unggah .GLB ke Storage* → file muncul di `rig-exports/studio-local/`.

## 6. Catatan keamanan

Anon key itu **publik** (terbungkus di bundle browser). Policy `owner = 'studio-local'`
cukup untuk studio pribadi, tapi siapa pun yang tahu URL project bisa menulis baris dengan
owner yang sama. Untuk publik: aktifkan Supabase Auth, ganti `owner = 'studio-local'`
menjadi `owner = auth.uid()::text`, lalu cabut grant `anon` di bagian bawah migrasi.
