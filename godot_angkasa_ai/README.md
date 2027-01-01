# ANGKASA 3D AI — Interactive Hologram & Projector Edition (Godot 4.3)

Karakter 3D **Angkasa** (*The Little Eagle Explorer*) berbasis **Godot Engine 4.3** yang **pintar, ekspresif, dan interaktif** dengan **Gemini 4 Live (`models/gemini-4-live`)** suara **Charon**, dirancang khusus untuk **proyektor / hologram transparan** dan dilengkapi **Auto-Sleep otomatis setiap 3 menit (180 detik)**.

---

## Fitur Utama

1. **Karakter 3D Ekspresif & Real-Time Lip-Sync** ([`scripts/angkasa_rig.gd`](scripts/angkasa_rig.gd))
   - Model 3D Angkasa sesuai palet resmi GDD v1.1 dengan pencahayaan 3-titik + **Rim Glow** agar siluet 3D menonjol seperti hologram nyata saat ditembak proyektor.
   - **Lip-Sync Paruh Real-Time**: bukaan paruh mengikuti energi audio (RMS) dari suara **Charon** secara langsung.
   - **8 Ekspresi & Gestur AI**: `happy`, `excited`, `thinking`, `surprised`, `curious`, `laughing`, `angry`, `sleepy` + gestur sayap (`wave`, `flap`, `celebrate`, `nod`, `tilt_head`, `bow`), kedipan mata alami, *eye micro-saccades*, dan fisika pegas pada telinga topi aviator & ekor.

2. **Gemini 4 Live — Suara `Charon`** ([`scripts/gemini_live_client.gd`](scripts/gemini_live_client.gd))
   - Koneksi WebSocket real-time `BidiGenerateContent` (`v1beta`) ke `models/gemini-4-live`.
   - Mikrofon 16 kHz PCM16 → streaming langsung ke Gemini 4 Live; audio balasan 24 kHz PCM16 (suara **Charon**) diputar langsung + mendukung *barge-in* (bisa disela saat bicara).
   - Mendukung **Function Calling** (`set_angkasa_expression`) sehingga AI secara aktif mengubah ekspresi & gestur 3D Angkasa saat berbicara.

3. **Mode Proyektor & Background Transparan** ([`scripts/main_controller.gd`](scripts/main_controller.gd))
   - **BG: Transparan** *(default)* — viewport alpha transparan (*per-pixel transparency*), cocok untuk overlay desktop, OBS, atau software *projection mapping* (Resolume / MadMapper).
   - **BG: Proyektor Hitam (`#000000`)** — hitam murni = tanpa cahaya pada proyektor fisik (ideal untuk *hologram gauze* / *Pepper's Ghost*).
   - **Kalibrasi Proyektor**: Mirror Flip (`M`), Ring Pedestal ON/OFF (`P`), Skala, Posisi Y, Kecerahan/Exposure, Drag putar 360°, Fullscreen (`F`), dan **Sembunyikan HUD (`H`)** agar 100% layar hanya menampilkan karakter 3D.

4. **Auto-Sleep Setiap 3 Menit (180 Detik)**
   - Sesi AI otomatis berhenti setelah **03:00**, memutus WebSocket & mematikan mikrofon untuk menghemat kuota API, lalu Angkasa masuk ke animasi tidur (`SLEEPING`). Tekan **Bangunkan Angkasa** atau `Space` untuk memulai sesi 3 menit baru.

5. **Sinkronisasi Supabase (`angkasa-studio`)** ([`scripts/supabase_client.gd`](scripts/supabase_client.gd))
   - Memuat warna kostum terbaru dari `public.rig_presets` dan mencatat durasi sesi AI ke `public.showcase_sessions`.

---

## Cara Menjalankan

1. Buka folder `godot_angkasa_ai/` di **Godot Engine 4.3+**.
2. Salin `.env.example` menjadi `.env.local` lalu isi `GEMINI_API_KEY` (atau klik tombol **Settings** di dalam aplikasi—key tersimpan lokal di perangkat dan tidak pernah di-push ke GitHub).
3. Tekan **F5** (Play).
4. Untuk **Android APK** atau **Windows `.exe`**, buka tab **GitHub Actions → Build Godot 4 Angkasa 3D AI** lalu unduh artifact `AngkasaAI-Projector-Android-APK` atau `AngkasaAI-Projector-Windows`.

## Shortcut Keyboard Proyektor
- `Space` — Bangunkan / Matikan sesi AI (3 menit)
- `H` — Sembunyikan / Tampilkan seluruh HUD (untuk proyeksi bersih)
- `B` — Ganti mode background (`Transparan` → `Proyektor Hitam` → `Studio`)
- `M` — Mirror Flip (untuk *rear projection* / kaca *Pepper's Ghost*)
- `P` — Tampilkan / Sembunyikan cincin hologram di kaki
- `F` — Fullscreen
