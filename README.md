# Karakter 3D Angkasa — Interactive Character Design Bible & Physics Studio

**ANGKASA: Guardians of the Lost World** · *GDD v1.1 — The Little Eagle Explorer*

Aplikasi web interaktif **Character Design Bible & Physics-Driven 3D Rig Viewer** untuk karakter utama **Angkasa**, dibangun dengan **Three.js (MIT)** + **Vite** + **Vanilla JS/CSS** (100% gratis dan ringan).

---

## Fitur Utama

1. **`3D Rig Prototype` (Realistic Avian Biomechanics V2)**
   - Model 3D prosedural dengan **topi aviator terbuka**, **alis cokelat gelap**, **paruh lengkung *vertex-sculpted***, **kerah hoodie V-neck lipat**, **suspender olive depan & silang X belakang**, **sayap 3 lapis bulu *teardrop***, dan **celana pendek khaki lipat**.
   - **Sendi Kaki Bertingkat (`Hip → Knee → Ankle → Toes`)** dengan siklus langkah **4-Phase Stride** (*Contact → Down → Pass → Push-Off*).
   - **Figure-8 Aerodynamic Wingbeat** lengkap dengan tekukan *upstroke* dan kelenturan ujung 5 bulu primer (*feather-tip lag*).
   - **Damped Secondary Springs (`Spring1D`)** pada *ear-flaps* topi aviator, 5 bulu ekor, tudung hoodie, dan syal *Sky Pilot*, ditambah **Avian Head Stabilization** & **Eye Saccades**.
   - **Kontrol Live Biomechanics**: `0.25× Slow-Mo` sampai `1.5×`, serta intensitas pegas `0% Kaku` vs `100% Natural Avian` vs `150% Stylized Bounce`.
   - **Bicara (Lip-Sinkron)**: timeline silabe bahasa Indonesia dari `speechSynthesis`, dengan *re-anchor* ke event `onstart`/`onboundary` sehingga paruh, rahang atas, lidah, dan bentuk vokal mengikuti suara asli.
   - **Gesture Sayap & Mata Sinkron Kata**: kata tertentu memicu frasa gerakan (aku → tangan ke dada, kamu → mengulur, halo → tangan terbuka, tidak → mengangkat bahu), sementara alis, kedip, dan tatapan mengikuti irama kalimat.
   - **Gerakan Humanis**: napas asimetris, kontrapposta berat badan, kepala mengikuti kamera, dan bulu yang menyusul — bisa diatur 0%–150%.

2. **`Import .GLB` & `Export .GLB`**
   - Mendukung *upload* / *drag & drop* file `.glb`/`.gltf` hasil *sculpting* dari **Blender 4.x**, **Hunyuan3D-2**, **Tripo3D**, atau **Meshy** langsung ke panggung PBR.
   - Otomatis diskalakan ke `2.40 HU`, dipusatkan di atas turntable, dan mendukung `AnimationMixer`.

3. **`Layar Lebar` (Kiosk Tanpa Teks)**
   - Tombol ikon di header → fullscreen, seluruh panel/label UI hilang, hanya karakter di satu layar penuh.
   - Interaksi murni gestur: **drag** orbit, **scroll** zoom, **ketuk** karakter → dia bicara, sayap & tangan bergerak, mata berubah. Kursor dan tombol keluar otomatis tenggelam setelah 2,6 detik; `Esc` untuk keluar.

4. **`Otak AI` (Google AI Studio · Gemini)**
   - Kolom **API key** di tab Animasi & Skill. Key disimpan di `localStorage` browser — tidak pernah masuk repo, commit, atau file.
   - Angkasa menjawab dengan karakternya (maks 2 kalimat + token emosi), lalu mengucapkannya lewat lip-sync, gesture kata, dan ekspresi mata yang sudah ada. Tanpa key, aplikasi tetap jalan penuh dengan `speechSynthesis`.

5. **`Cloud Supabase` (opsional)**
   - Preset look-dev, kalimat bicara buatan sendiri, statistik layar-lebar, dan file `.GLB` tersimpan di Supabase + Storage bucket `rig-exports`.
   - Akses lewat `fetch` polos (tanpa SDK), hanya memakai anon key publik, semua baris tersekat RLS pada owner `studio-local`. Tanpa `.env.local`, aplikasi tetap 100% lokal.


---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Opsional (cloud & AI):

```bash
cp .env.example .env.local   # isi VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
```

API key Google AI Studio tidak lewat env — tempel langsung di kolom **Otak AI** pada tab
Animasi & Skill, tersimpan hanya di browser.

Build produksi:

```bash
npm run build
npm run preview
```

---

## Dokumentasi Terkait

- [`docs/GDD_v1.1_Character_Bible.md`](docs/GDD_v1.1_Character_Bible.md) — Dokumen resmi GDD v1.1 (Identitas, Palet Hex, Proporsi, 16 Ekspresi, Kostum, 10 Aturan Desain).
- [`docs/ANIMATION_RIGGING_SPEC.md`](docs/ANIMATION_RIGGING_SPEC.md) — Blueprint Biomekanika Avian, Standar Tulang Blender 4.x/glTF, Workflow Cascadeur, & Panduan **Godot Engine 4.x** (`AnimationTree`, `IK`, `SpringBoneSimulator3D`).
- [`docs/GODOT_IMPORT_GUIDE.md`](docs/GODOT_IMPORT_GUIDE.md) — Alur ekspor `.GLB` → proyek `godot/`, daftar nama sendi, setup kiosk, SpringBone3D, IK, dan export Windows/Android.
- [`supabase/README.md`](supabase/README.md) — Membuat project Supabase (login GitHub), menerapkan migrasi + bucket, dan menyambungkan `.env.local`.

---

## Struktur Direktori

```text
├── docs/
│   ├── ANIMATION_RIGGING_SPEC.md
│   ├── GODOT_IMPORT_GUIDE.md
│   └── GDD_v1.1_Character_Bible.md
├── godot/
│   ├── project.godot
│   ├── scenes/showcase.tscn
│   ├── scripts/showcase.gd
│   └── data/kiosk_lines.json
├── public/reference/
│   └── Lembar_Model_Karakter_Burung_Angkasa.png
├── scripts/
│   └── extract_sprites.py
├── src/
│   ├── ai/gemini.js               # Google AI Studio (key di localStorage)
│   ├── assets/sprites/            # 20 sprite alpha-matted + model_sheet.webp
│   ├── cloud/supabase.js          # fetch client Supabase (REST + Storage)
│   ├── data/                      # gddData.js & spriteAssets.js
│   ├── styles/index.css
│   ├── three/                     # materials.js, angkasaModel.js, animations.js, lipSync.js, speechGestures.js, secondaryMotion.js, overlays.js, viewer.js
│   ├── ui/                        # appUI.js
│   └── main.js
├── supabase/
│   ├── migrations/0001_angkasa_studio.sql
│   └── README.md
├── index.html
├── package.json
└── vite.config.js
```

---

## Rekomendasi Stack Produksi Game (100% Gratis)

**Blender 4.x (Sculpt & Rig)** → **Cascadeur Free Indie (AutoPhysics)** → **`.GLB`** → **Godot Engine 4.x (PC Windows & Android, Lisensi MIT 0% Royalti)**.

**ANGKASA – LITTLE WINGS, BIG ADVENTURES.**
