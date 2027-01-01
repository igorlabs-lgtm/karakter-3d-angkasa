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
- Koneksi client ada di [`src/lib/supabase.js`](src/lib/supabase.js) menggunakan `@supabase/supabase-js` dan **publishable key**.
- Mendukung simpan/muat/hapus preset karakter secara cloud ke tabel `public.rig_presets` (melalui tab **Kustomisasi → Preset Cloud**) serta pencatatan sesi ke `public.showcase_sessions`.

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
