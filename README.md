# Karakter 3D Angkasa — Interactive Character Design Bible & Physics Studio

**ANGKASA: Guardians of the Lost World** · *GDD v1.1 — The Little Eagle Explorer*

Aplikasi web interaktif **Character Design Bible, 1:1 Studio Turntable, & Physics-Driven 3D Rig Viewer** untuk karakter utama **Angkasa**, dibangun dengan **Three.js (MIT)** + **Vite** + **Vanilla JS/CSS** (100% gratis dan ringan).

---

## Fitur Utama

1. **Mode 1 — `✦ Karakter Asli (1:1 Sheet)`**
   - 20 potongan karakter resmi berlatar transparan diekstrak dari [Lembar_Model_Karakter_Burung_Angkasa.png](public/reference/Lembar_Model_Karakter_Burung_Angkasa.png).
   - **Turntable 360° interaktif (8 sudut)** dengan *grounded 24-strip breathing* (kaki terkunci rapat ke lantai) dan *damped spring cushion* saat memutar sudut.
   - **Recolor kostum real-time (HSV)** untuk 9 kostum (*Default* + 8 *unlockable*) tanpa merusak *shading*, lipatan kain, bulu sayap, paruh, maupun kaki asli.
   - **Pose aksi**, **kartu PiP ekspresi resmi**, **`2.4 HU` Proportion Guide**, **`Silhouette` test**, dan **VFX 5 kemampuan khusus**.

2. **Mode 2 — `3D Rig Prototype` (Realistic Avian Biomechanics V2)**
   - Model 3D prosedural dengan **topi aviator terbuka**, **alis cokelat gelap**, **paruh lengkung *vertex-sculpted***, **kerah hoodie V-neck lipat**, **suspender olive depan & silang X belakang**, **sayap 3 lapis bulu *teardrop***, dan **celana pendek khaki lipat**.
   - **Sendi Kaki Bertingkat (`Hip → Knee → Ankle → Toes`)** dengan siklus langkah **4-Phase Stride** (*Contact → Down → Pass → Push-Off*).
   - **Figure-8 Aerodynamic Wingbeat** lengkap dengan tekukan *upstroke* dan kelenturan ujung 5 bulu primer (*feather-tip lag*).
   - **Damped Secondary Springs (`Spring1D`)** pada *ear-flaps* topi aviator, 5 bulu ekor, tudung hoodie, dan syal *Sky Pilot*, ditambah **Avian Head Stabilization** & **Eye Saccades**.
   - **Kontrol Live Biomechanics**: `0.25× Slow-Mo` sampai `1.5×`, serta intensitas pegas `0% Kaku` vs `100% Natural Avian` vs `150% Stylized Bounce`.

3. **Mode 3 — `Import .GLB` & `Export .GLB`**
   - Mendukung *upload* / *drag & drop* file `.glb`/`.gltf` hasil *sculpting* dari **Blender 4.x**, **Hunyuan3D-2**, **Tripo3D**, atau **Meshy** langsung ke panggung PBR.
   - Otomatis diskalakan ke `2.40 HU`, dipusatkan di atas turntable, dan mendukung `AnimationMixer`.

---

## Menjalankan Secara Lokal

```bash
cp .env.example .env.local
# Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY dari proyek Supabase (angkasa-studio)
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```

### Integrasi Supabase (`angkasa-studio`)

**Sumber kebenaran konfigurasi** — pakai nilai ini, jangan salin dari screenshot atau laporan percakapan:

| | |
|---|---|
| Project name | `angkasa-studio` |
| Project ref | `pbwrofsbzkwtfttdrurn` |
| Project URL | `https://pbwrofsbzkwtfttdrurn.supabase.co` |
| Region | `ap-southeast-1` (Singapura) |

> Project ref pernah tersebar dalam bentuk salah ketik (`...sbzwkf...`, bukan `...sbzkwt...`).
> Hostname salah itu **tidak terdaftar sama sekali** di DNS, jadi akan gagal dengan
> `Could not resolve host`, bukan error yang jelas. Verifikasi ref dari
> Dashboard → Project Settings → General, bukan dari salinan teks.

- Koneksi client ada di [`src/lib/supabase.js`](src/lib/supabase.js) menggunakan `@supabase/supabase-js` dan **publishable key**.
- Publishable key = role **`anon`**. Ini bukan `postgres`/service role, jadi izin bacanya
  harus eksplisit. Lihat syarat di bawah.
- Mendukung simpan/muat/hapus preset karakter secara cloud ke tabel `public.rig_presets` (melalui tab **Kustomisasi → Preset Cloud**) serta pencatatan sesi ke `public.showcase_sessions`.

#### Tabel `public` yang dipakai web

Semua difilter pada kolom `owner` (nilai bawaan `studio-local`, lihat `DEFAULT_OWNER`
di `src/lib/supabase.js`). Baris dengan `owner` lain tidak akan muncul di aplikasi
meskipun tabelnya terbaca.

| Tabel | Isi |
|---|---|
| `presentation_images` | Gambar materi presentasi (slide proyektor) |
| `knowledge_documents` | Dokumen materi yang dibaca AI + pencocokan gambar otomatis |
| `stage_backgrounds` | Galeri background panggung (`.JPG`/`.PNG` & 3D `.GLB`) |
| `visitor_memories` | Nama pengunjung, topik favorit, skor kuis |
| `rig_presets` | Preset karakter cloud |
| `showcase_sessions` | Log sesi peraga |

#### Syarat akses — ini yang paling sering terlewat

Tabel **ada** dan **berisi** tidak cukup. Web app hanya bisa membacanya kalau role
`anon` sudah diberi `GRANT`. Tanpa itu responsnya HTTP 401 dengan kode Postgres
`42501 (insufficient_privilege)`, dan aplikasi jatuh diam-diam ke `localStorage`.

```sql
grant usage on schema public to anon;
grant select, insert, update, delete on
  public.presentation_images, public.knowledge_documents,
  public.stage_backgrounds,    public.visitor_memories,
  public.rig_presets,          public.showcase_sessions
to anon;
```

Skrip lengkap (diagnosa RLS, policy, verifikasi ulang): [`supabase/fix_anon_access.sql`](supabase/fix_anon_access.sql).

Cara cek cepat tanpa membuka dashboard — ganti `<key>` dengan publishable key:

```bash
curl -s -o /dev/null -w "%{http_code}\n" \
  -H "apikey: <key>" -H "Authorization: Bearer <key>" \
  "https://pbwrofsbzkwtfttdrurn.supabase.co/rest/v1/stage_backgrounds?select=id&limit=1"
```

`200`/`206` = terhubung. `401` = `GRANT` belum dijalankan, bukan koneksi mati.

**Penting saat mendiagnosis:** angka baris yang dilihat dari Dashboard memakai role
`postgres`, sementara browser memakai role `anon`. Dashboard yang menunjukkan
"6 gambar, 8 dokumen" **bukan** bukti web app bisa membacanya.

#### CI

`VITE_SUPABASE_URL` di-hardcode di [`.github/workflows/deploy-web-pages.yml`](.github/workflows/deploy-web-pages.yml).
Yang disimpan sebagai Actions secret hanya `SUPABASE_PUBLISHABLE_KEY` dan `GEMINI_API_KEY`.

---

## Dua Karakter 3D (jangan tertukar)

Repo ini punya **dua** model karakter berbeda dan keduanya sengaja:

| Karakter | File | Muncul di | Palet |
|---|---|---|---|
| **Angkasa** (kanon) | `src/three/angkasaModel.js` + `src/three/materials.js` | halaman utama & Studio | krem/chestnut/olive — terikat 10 aturan GDD §8 |
| **Inggi** (varian kiosk) | `src/projector/inggi3d.js` | `projector/index.html` (layar kiosk/proyektor) | biru/hijau/oranye — **non-kanon**, dikecualikan dari §8 |

Inggi adalah *projected hologram*: ia punya materialize beam, scanline, dan FFT
orb. Paletnya tidak diseragamkan ke Angkasa karena akan merusak fungsi display.
Detail & aturannya ada di `docs/GDD_v1.1_Character_Bible.md` §9–§10.

Semua hex karakter Inggi dibaca dari satu sumber: `INGGI_KIOSK_PALETTE` di
`src/data/gddData.js`. Jangan tulis hex karakter langsung di file render.
Warna aset dunia (batu, daun, air, langit) sengaja tetap di `inggi3d.js` —
itu properti scene, bukan identitas karakter.

### Knob kualitas render kiosk

Halaman `projector/` menerima parameter URL untuk tuning tanpa rebuild:

| Param | Nilai | Default |
|---|---|---|
| `?shadow=` | `soft` \| `pcf` \| `basic` | `soft` (PCFSoftShadowMap) |
| `?shadowmap=` | 512–8192 (px) | `4096` |

- GPU diskrit (RTX class): biarkan default.
- iGPU / Android low-end: `?shadow=pcf&shadowmap=1024`.
- Mesin tanpa GPU (renderer software SwiftShader menolak sampler PCF):
  `?shadow=basic&shadowmap=1024` — khusus pengujian headless, bukan produksi.

---

## Dokumentasi Terkait


- [`docs/GDD_v1.1_Character_Bible.md`](docs/GDD_v1.1_Character_Bible.md) — Dokumen resmi GDD v1.1 (Identitas, Palet Hex, Proporsi, 16 Ekspresi, Kostum, 10 Aturan Desain).
- [`docs/ANIMATION_RIGGING_SPEC.md`](docs/ANIMATION_RIGGING_SPEC.md) — Blueprint Biomekanika Avian, Standar Tulang Blender 4.x/glTF, Workflow Cascadeur, & Panduan **Godot Engine 4.x** (`AnimationTree`, `IK`, `SpringBoneSimulator3D`).

---

## Struktur Direktori

```text
├── docs/
│   ├── ANIMATION_RIGGING_SPEC.md
│   └── GDD_v1.1_Character_Bible.md
├── public/reference/
│   └── Lembar_Model_Karakter_Burung_Angkasa.png
├── scripts/
│   └── extract_sprites.py
├── src/
│   ├── assets/sprites/          # 20 sprite alpha-matted + model_sheet.webp
│   ├── data/                    # gddData.js & spriteAssets.js
│   ├── styles/index.css
│   ├── three/                   # materials.js, angkasaModel.js, animations.js, overlays.js, viewer.js
│   ├── projector/               # inggi3d.js (karakter kiosk), projectorApp.js, hologramFx.js
│   ├── ui/                      # appUI.js & authenticStage.js
│   └── main.js
├── index.html
├── package.json
└── vite.config.js
```

---

## Rekomendasi Stack Produksi Game (100% Gratis)

**Blender 4.x (Sculpt & Rig)** → **Cascadeur Free Indie (AutoPhysics)** → **`.GLB`** → **Godot Engine 4.x (PC Windows & Android, Lisensi MIT 0% Royalti)**.

**ANGKASA – LITTLE WINGS, BIG ADVENTURES.**
