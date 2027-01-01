# Supabase untuk Angkasa 3D Rig Studio

Project ini menyimpan preset look-dev, kalimat bicara buatan pengguna, statistik layar-lebar,
dan file `.GLB` hasil ekspor ke Supabase. Semua akses dari browser memakai **anon key publik**
lewat `fetch` (`src/cloud/supabase.js`) — tanpa SDK tambahan.

## 1. Buat project (login pakai GitHub)

1. Buka <https://supabase.com> → **Start your project** → **Sign up with GitHub** (akun `igorlabs-lgtm`).
2. **New project**: nama `angkasa-studio`, region **Southeast Asia (Singapore)**, buat password DB sendiri.
   Password dan service key **jangan** pernah dikirim lewat chat atau masuk ke repo.
3. Tunggu project siap (±2 menit).

## 2. Terapkan schema + bucket

Buka **SQL Editor** → **New query** → tempel seluruh isi
[`migrations/0001_angkasa_studio.sql`](migrations/0001_angkasa_studio.sql) → **Run**.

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

Kredensial ada di **Project Settings → API**. Setelah restart, kartu **Cloud · Supabase**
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
