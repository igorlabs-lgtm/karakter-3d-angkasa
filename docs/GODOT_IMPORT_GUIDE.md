# Mengimpor Rig Angkasa ke Godot 4.x

Folder [`godot/`](../godot) berisi proyek Godot 4 siap pakai untuk **mode Layar Lebar**
(kiosk tanpa teks). Proyek ini **tidak** membawa model — modelnya diekspor dari web studio,
jadi satu sumber kebenaran tetap rig prosedural di `src/three/`.

> Sudah diuji di **Godot 4.8-stable (win64, portable)**: GLB terimpor, semua node
> sendi ditemukan, tap/drag/wheel dan animasi paruh-sayap lolos cek headless, dan render
> layar penuh tampil dengan langit + bayangan. Cache `godot/.godot/` di-gitignore.

## 1. Ekspor model dari web studio

1. Jalankan `npm run dev`, buka tab **3D Rig Prototype**.
2. Atur kostum/warna/LOD yang diinginkan (LOD0 paling rapi).
3. Klik **Export .GLB** → dapat `Angkasa_Explorer_LOD0.glb`.

## 2. Salin ke proyek Godot

```bash
mkdir -p godot/assets
cp ~/Downloads/Angkasa_Explorer_LOD0.glb godot/assets/angkasa.glb
```

Nama file harus `angkasa.glb` (dikonfigurasi di `godot/scripts/showcase.gd`, konstanta
`GLB_PATH`). Godot akan mengimpornya otomatis saat folder dibuka pertama kali.

Kalau cloud Supabase sudah disambungkan, file ini bisa langsung diambil dari Storage —
tombol **Unggah .GLB ke Storage** mengirim `studio-local/Angkasa_Explorer_LOD0.glb`:

```bash
curl -o godot/assets/angkasa.glb \
  https://<ref-proyek>.supabase.co/storage/v1/object/public/rig-exports/studio-local/Angkasa_Explorer_LOD0.glb
```

Folder `godot/assets/` di-gitignore: modelnya hidup di Supabase, tidak perlu ikut ke repo.

## 3. Buka proyek

Godot 4.3+ → **Project Manager** → **Import** → pilih `godot/project.godot` → **Run**.
Tanpa file `assets/angkasa.glb` proyek tetap terbuka; console hanya memberi peringatan.

## 4. Nama node yang dipakai skrip

Rig three.js di-export dengan nama node tetap, jadi skrip bisa langsung mencari sendinya:

| Nama node | Fungsi | Dipakai skrip untuk |
| --- | --- | --- |
| `Hips`, `Spine`, `Chest` | rantai badan | referensi tambahan |
| `Neck`, `Head` | kepala | anggukan & napas |
| `Beak_Lower_Jaw` | rahang bawah paruh | **viseme / lip-sync** |
| `Wing_Left`, `Wing_Right` | pangkal sayap | angkat sayap saat bicara |
| `Wing_Fore_Left/Right` | lengan bawah sayap | tekukan |
| `Wing_Hand_Left/Right` | tangan miten di ujung sayap | jari-jari bulu |
| `Leg_Hip/Knee/Ankle/Toes_*` | kaki bertingkat | IK (opsional) |
| `Tail_Pivot`, `EarFlap_*`, `Hood_Pivot`, `Scarf_Tail_Pivot` | secondary | SpringBone3D |

## 5. Kontrol kiosk

| Input | Efek |
| --- | --- |
| Drag kiri | orbit 360° + pitch |
| Scroll | zoom 1.9–8.5 m |
| Klik / ketuk singkat | Angkasa berganti kalimat, paruh bergerak per huruf vokal, sayap terangkat |
| `Esc` | keluar |

Suara memakai TTS sistem (`DisplayServer.tts_*`), mencari voice `id` dulu lalu fallback `en`.
Kalau platform tidak punya voice, animasi paruh tetap jalan dari `data/kiosk_lines.json`.

## 6. Menyempurnakan karakter di Godot

- **SpringBone3D** (butuh addon *SpringBone* / `SpringArm3D` manual): tempel 3 bone chain di
  `Tail_Pivot` (5 bulu ekor), `EarFlap_Left/Right`, dan `Hood_Pivot`. Set stiffness 8–14,
  gravity −9.8, damp 0.35 supaya setara `Spring1D(stiffness≈140, damping≈12)` di web.
- **IK kaki**: `Skeleton3D` + `CCDIK3D` per kaki dengan target di `Leg_Toes_*`; aktifkan hanya
  saat `walk`/`run`, matikan saat `fly`.
- **AnimationTree**: buat `AnimationNodeStateMachine` dengan state `idle, walk, run, fly, talk`
  sesuai `docs/ANIMATION_RIGGING_SPEC.md`; transition 0.18 s `XFade`.
- **Lip-sync level lanjut**: ganti `_build_shape()` dengan viseme dari timeline silabe —
  aturannya identik dengan `src/three/lipSync.js` (a/e/i/o/u + penutup konsonan), tinggal
  dipindah ke GDScript kalau butuh bentuk mulut yang lebih dalam.
- **Ekspresi**: ekspresi di web dibuat lewat rotasi kelopak/alis, bukan blendshape, jadi di
  Godot pun cukup animasikan node kelopak yang sama (atau buat `Animation` di Blender lalu
  ekspor ulang).

## 7. Export ke Windows & Android (keduanya sudah terbukti build)

File `godot/export_presets.cfg` berisi dua preset siap pakai:
**Windows Desktop** → `godot/build/windows/Angkasa_Avessia.exe` (±100 MB, PCK tertanam,
satu file tinggal klik) dan **Android (APK)** → `godot/build/android/Angkasa_Avessia.apk`
(±26 MB, sudah **signed**, package `com.igorlabs.angkasaavessia`, minSdk 24 / targetSdk 36,
arsitektur `arm64-v8a`, izin `INTERNET` + `RECORD_AUDIO` + `ACCESS_NETWORK_STATE` aktif
untuk Gemini Live dan mic). Folder `godot/build/` di-gitignore.

Yang dibutuhkan Godot **4.8** (semuanya bisa portabel, cukup dihapus satu folder setelah selesai):

| Komponen | Versi | Catatan |
| --- | --- | --- |
| Export template | `4.8.stable` | `%APPDATA%/Godot/export_templates/4.8.stable/` (isi folder `templates/` dari `.tpz`, ±1,35 GB unduhan) |
| Android SDK | `build-tools;36.1.0` + `platforms;android-36` + `platform-tools` | versi 34 **ditolak** Godot 4.8 dengan pesan `Unable to find Android SDK package 'build-tools/36.1.0'` |
| JDK | 17 | diset lewat Editor Settings → Export → Android → Java SDK Path |
| Keystore | debug + release | disimpan **di luar repo**; isi kolom `keystore/*` di preset hanya saat build, lalu kosongkan lagi sebelum commit |

Jalankan dari shell (variannya `_console.exe` supaya log terlihat):

```bash
# sekali saja: impor ulang aset setelah mengaktifkan ETC2/ASTC
Godot_v4.8-stable_win64_console.exe --headless --path godot --import

Godot_v4.8-stable_win64_console.exe --headless --path godot \
  --export-release "Windows Desktop" "$PWD/godot/build/windows/Angkasa_Avessia.exe"

JAVA_HOME=/path/jdk-17 Godot_v4.8-stable_win64_console.exe --headless --path godot \
  --export-release "Android (APK)" "$PWD/godot/build/android/Angkasa_Avessia.apk"
```

Dua jebakan yang sudah ditemui:

1. **ETC2/ASTC wajib aktif** untuk export Android — sudah dinyalakan di
   `project.godot` (`textures/vram_compression/import_etc2_astc=true`). Tanpa itu build
   APK berhenti dengan pesan "ETC2/ASTC texture compression is required".
2. Build Android pakai template APK siap pakai (bukan Gradle), jadi tidak perlu Gradle
   wrapper; `apksigner` dari build-tools yang dipakai untuk menandatangani.

Cepat untuk memastikan hasil build hidup: `Angkasa_Avessia.exe --headless --quit-after 40`
(seharusnya keluar tanpa `SCRIPT ERROR`), dan
`aapt dump xmltree Angkasa_Avessia.apk AndroidManifest.xml | grep permission` untuk cek izin.
Peringatan `No project icon specified` hanya berarti ikon launcher masih bawaan Godot.


## 8. Petualangan Avessia — Episode 1 (scene utama)

`res://scenes/adventure.tscn` adalah game petualangan edukatif 3D. Dunia, musuh, boss,
sangkar, botol, kakatua, dan telur dibangun prosedural di `scripts/adventure_world.gd`;
pemain memakai GLB Angkasa. Alur: kalahkan 5 pemburu (2 pelempar jauh) → taklukkan Kepala Pemburu →
buka botol & bebaskan kakatua (E) → ambil telur (E) → menang. Kartu edukatif muncul
tiap tahap dan di landmark.

| Input | Efek |
| --- | --- |
| WASD / panah | gerak relatif kamera |
| Shift | lari |
| Space | lompat; lompat kedua = glide |
| Drag mouse | putar kamera (yaw/pitch); wheel = zoom 6–30 m (default top-down ala MOBA) |
| F | serang dasar (basic attack) |
| 1 / J | Hembusan Sayap (AoE) |
| 2 / K | Tukik Kompa (dash serang) |
| 3 / L | Pekik Elang (stun area) |
| E | interaksi (buka botol / ambil telur) |
| T | bicara: dekat lawan = dialog dengan pemburu; jauh = bicara dengan Angkasa (AI suara) |
| R | main lagi |
| Esc | keluar |

Tidak ada teks di tengah layar: objektif & kartu edukatif tampil kecil di kiri-atas,
subtitle di kanan-bawah. Kamera punya shot sinematik: intro flyover, kemunculan boss,
dan orbit kemenangan saat kakatua terbang bebas.

**AI suara (Gemini 4 Live):** tekan T lalu tempel API key di panel (disimpan di
`user://gemini_key.cfg`, di luar repo — tidak pernah masuk commit). Setelah tersambung,
bicara lewat mic; balasan Angkasa keluar sebagai suara + subtitle. AI membaca seluruh
data karakter (`data/angkasa_context.json`), dunia & alur misi (`data/avessia_episode1.json`),
plus status game live (tahap, HP, musuh tersisa). Tanpa mic, ketik pertanyaan di panel.
Model `gemini-4-live` dipakai lewat WebSocket `BidiGenerateContent` (PCM 16 kHz masuk,
24 kHz keluar).

Kiosk lama tetap tersedia: jalankan `res://scenes/showcase.tscn` bila ingin mode layar
lebar tanpa teks.
