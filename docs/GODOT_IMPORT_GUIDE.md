# Mengimpor Rig Angkasa ke Godot 4.x

Folder [`godot/`](../godot) berisi proyek Godot 4 siap pakai untuk **mode Layar Lebar**
(kiosk tanpa teks). Proyek ini **tidak** membawa model — modelnya diekspor dari web studio,
jadi satu sumber kebenaran tetap rig prosedural di `src/three/`.

> Catatan jujur: file ini ditulis tanpa menjalankan Godot di mesin ini (engine-nya tidak
> terpasang). Struktur scene & skrip mengikuti API Godot 4.3; kalau editor-mu menolak satu
> properti, koreksinya biasanya satu baris dan editor akan langsung memperbaikinya.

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

## 7. Export ke Windows & Android

**Project → Export → Add → Windows Desktop** dan **Android**. Untuk Android:
*Gradle Build* opsional, centang `Use Gradle Build` hanya kalau butuh TTS Java; arsitektur
`arm64-v8a`; orientasi *sensor landscape*; fullscreen immersi aktif. Ukuran build kecil karena
tidak ada asset besar selain satu `.glb`.
