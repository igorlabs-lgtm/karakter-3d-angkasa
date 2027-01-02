# ANGKASA: Guardians of the Lost World
## Game Design Document — Version 1.1 (Official Character Design Integration)

**Project:** ANGKASA  
**Main Character:** Angkasa – The Little Eagle Explorer  
**Genre:** 3D Open World Adventure / Educational / Action  
**Platform:** PC Windows dan Android  
**Target Audience:** Anak-anak, remaja, keluarga  
**Visual Direction:** Premium Stylized 3D  
**Camera:** Third-Person Perspective  
**Motto:** *ANGKASA – LITTLE WINGS, BIG ADVENTURES.*

---

## 1. Official Character Identity

Angkasa adalah seekor burung elang muda yang memiliki kepribadian ceria, pemberani, cerdas, aktif, dan memiliki rasa ingin tahu yang tinggi.

**Character Personality:** Friendly · Curious · Brave · Adventurous · Intelligent · Playful · Helpful · Optimistic  
**Character Archetype:** The Young Explorer Hero

---

## 2. Official Color Palette (Sampled from Model Sheet + GDD Table 3)

### Master Sheet Swatches
| Nama | Peran | Hex | RGB |
|---|---|---|---|
| Cream White | Bulu Kepala & Dada | `#F7EDE3` | `247, 237, 227` |
| Leaf Olive | Explorer Hoodie | `#71812F` | `113, 129, 47` |
| Olive Moss | Topi & Suspender | `#77672C` | `119, 103, 44` |
| Chestnut Wing | Bulu Sayap | `#884519` | `136, 69, 25` |
| Bright Orange | Paruh & Kaki | `#FD9705` | `253, 151, 5` |
| Dark Leather | Sabuk, Goggles & Cakar | `#48260D` | `72, 38, 13` |

### Official PBR Component Materials
| Komponen | Warna | Hex | Material |
|---|---|---|---|
| Head feathers | Cream White | `#F7EDE3` | Soft Feather Material (`roughness: 0.62`, `sheen: 0.65`) |
| Body & Tail feathers | Warm White | `#FDF3E7` | Soft Feather Material (`roughness: 0.64`, `sheen: 0.60`) |
| Wing feathers | Chestnut Brown | `#884519` | Soft Feather Material (`roughness: 0.58`, `sheen: 0.55`) |
| Beak | Bright Orange | `#FB8502` / tip `#C95804` | Keratin Beak Material (`clearcoat: 0.35`) |
| Feet & Claws | Orange / Dark Brown | `#FD9705` / `#2B1A10` | Avian Skin & Claw Material |
| Hoodie | Leaf Green | `#84AE2B` | Woven Cotton Fleece (`roughness: 0.78`) |
| Hat & Suspenders | Olive Green | `#6E7B32` / `#466124` | Canvas & Webbing (`roughness: 0.75`) |
| Shorts | Sand Khaki | `#BD9660` | Twill Fabric (`roughness: 0.80`) |
| Belt | Dark Brown / Brass | `#48260D` / `#E5B54F` | Leather & Brass |
| Goggles | Brown Leather / Smoked Lens | `#6B3F1D` / `#38414E` | Leather & Clearcoat Glass (`opacity: 0.86`) |

---

## 3. Character Proportions (`2.40 Head Units`)

- **Head & Aviator Cap:** `1.40 – 2.40 HU` (`41.7%`)
- **Torso & Explorer Hoodie:** `0.45 – 1.40 HU` (`39.6%`)
- **Legs & Orange Feet:** `0.00 – 0.45 HU` (`18.7%`)
- **Wingspan (Flight Pose):** `2.80 HU` (`1.17× tinggi badan`)

---

## 4. Character Expressions (16 Total)

- **9 Official Model Sheet:** Happy, Excited, Surprised, Thinking, Wink, Laughing, Sad, Angry, Sleepy
- **7 Gameplay:** Curious, Scared, Determined, Confused, Proud, Exhausted, Victory

---

## 5. Character Animation Library

- **Basic Movement:** Idle, Walk, Run, Sprint, Turn Left, Turn Right, Jump, Double Jump, Landing
- **Personality:** Welcome, Pointing, Thinking, Thumbs Up, Laughing, Celebrating, Waving
- **Adventure & Flight:** Climbing, Take Off, Gliding, Flying, Dive, Air Brake, Feather Attack, Landing From Flight
- **Emotional:** Happy Reaction, Sad Reaction, Angry Reaction, Surprise Reaction, Sleep Animation

---

## 6. Special Gameplay Abilities

1. **Eagle Flight** — mengepak, melayang, menukik, berbelok, mendarat
2. **Eagle Vision** — menyingkap jejak tersembunyi, kristal, artefak kuno, petunjuk puzzle
3. **Feather Dash** — dorongan kecepatan tinggi dengan kepakan sayap
4. **Wind Shield** — pusaran angin pelindung
5. **Explorer Instinct** — kompas naluri pendeteksi objek & petunjuk

---

## 7. Unlockable Costumes (7 Wilayah Aeravia)

1. **Explorer Outfit** *(Default Skin)*
2. **Classic Explorer** *(Aeravia Basecamp)*
3. **Sky Pilot** *(Cloudspire Peaks)*
4. **Jungle Guardian** *(Emerald Canopy)*
5. **Desert Adventurer** *(Sunveil Dunes)*
6. **Arctic Explorer** *(Frostwing Glacier)*
7. **Ocean Explorer** *(Tidecrest Archipelago)*
8. **Golden Eagle** *(Dawncrest Citadel)*
9. **Ancient Guardian** *(Heart of Aeravia)*

---

## 8. 10 Immutable Design Rules (Wajib Tidak Berubah)

1. Bentuk kepala elang muda membulat & ramah
2. Bulu kepala putih krem (`#F7EDE3`)
3. Mata besar ekspresif dengan iris cokelat gelap
4. Paruh oranye cerah dengan ujung lebih gelap
5. Sayap cokelat chestnut berlapis tebal
6. Topi aviator olive green dengan *ear-flaps*
7. Kacamata penerbang (*goggles*) frame kulit cokelat
8. Hoodie explorer hijau daun (*Default Skin*)
9. Celana pendek petualang warna khaki
10. Kaki elang oranye pendek kuat bercakar gelap

> **Ruang lingkup:** aturan 1–10 mengikat karakter **Angkasa** saja
> (`src/three/angkasaModel.js` + `src/three/materials.js`), yaitu model yang
> muncul di halaman utama, Studio, dan semua aset kanon. Lihat §9.

---

## 9. Dua Desain Karakter di Repo Ini (Wajib Dibedakan)

Repo memuat **dua** karakter 3D berbeda. Keduanya sengaja; kesalahan yang
berulang kali terjadi adalah menilai yang satu dengan aturan yang lain.

| | **ANGKASA** (kanon) | **INGGI** (varian kiosk) |
|---|---|---|
| File | `src/three/angkasaModel.js`, `src/three/materials.js` | `src/projector/inggi3d.js` |
| Dipakai oleh | `src/three/viewer.js`, `src/ui/authenticStage.js` (halaman utama + Studio) | `src/projector/projectorApp.js` → `projector/index.html` (layar kiosk/proyektor) |
| Palet | krem `#F7EDE3`, chestnut `#884519`, hoodie `#84AE2B`, khaki `#BD9660` | biru `#56B9E8`, hijau `#5FC058`, oranye `#F6922B`, navy `#254572` |
| Status §8 | **terikat penuh** | **non-kanon, dikecualikan** |
| Sumber hex | `OFFICIAL_COLOR_TABLE` | `INGGI_KIOSK_PALETTE` (keduanya di `src/data/gddData.js`) |

**Kenapa INGGI tidak diseragamkan ke Angkasa:** INGGI adalah *projected
hologram* untuk layar ruang. Palet birunya harus menyala di atas proyeksi, dan
ia membawa materialize beam, scan ring, dan FFT orb yang hilang kalau dipaksa
mengikuti Character Bible. Menyeragamkan palet = merusak fungsi display-nya.

**Aturan baru yang mengikat:**
1. Kalau layar kiosk butuh Angkasa resmi, render `angkasaModel.js` lewat
   `setDisplayMode` — **jangan** edit palet INGGI.
2. Hex karakter tidak boleh ditulis langsung di file render. Tambah/ubah di
   `src/data/gddData.js`, lalu impor.
3. `IMMUTABLE_RULES` dipakai sebagai gerbang QA untuk Angkasa saja; audit visual
   kiosk memakai `INGGI_KIOSK_PALETTE` sebagai referensi benar.
4. Warna aset dunia kiosk (batu, daun, air, langit, kabut) bukan identitas
   karakter dan sengaja tetap berada di `inggi3d.js`.

## 10. Catatan Render

Realisme di tingkat engine, bukan tingkat desain — jadi tidak melanggar §8.
Berlaku untuk kedua karakter:

- `shadowMap` aktif, default **PCFSoftShadowMap 4096 px** + penangkap bayangan.
  Karakter tanpa bayangan kontak terlihat melayang di atas panggung.
- `MeshPhysicalMaterial` dengan `sheen` untuk bulu, `clearcoat` untuk keratin
  paruh/cakar, dan `bumpMap` prosedural (feather / fabric) agar permukaan tidak
  terlihat plastik.
- IBL `RoomEnvironment` via `PMREMGenerator`, intensitas rendah (0.45) supaya
  refleksi lembut dan warna palet tetap jenuh.
- Anatomi avian: tarsus bersisik, 3+1 jari anisodactyl dengan talon, 7 primaries
  + alula, 6 rectrices ekor dengan secondary sway, nares, rictal bristles.
- Knob kualitas lewat URL pada halaman kiosk: `?shadow=soft|pcf|basic` dan
  `?shadowmap=512..8192`. `basic` juga dipakai untuk screenshot headless tanpa
  GPU, bukan untuk produksi.
