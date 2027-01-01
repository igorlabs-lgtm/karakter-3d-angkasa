# Angkasa 3D — Animation & Rigging Blueprint (Blender 4.x → Godot 4.x)

Dokumen teknis ini merangkum biomekanika animasi realistis yang diterapkan pada viewer web (`src/three/animations.js`) sekaligus menjadi cetak biru produksi untuk **PC Windows & Android** menggunakan pipeline 100% gratis: **Blender 4.x + Cascadeur (Free Indie) + Godot Engine 4.x**.

---

## 1. Prinsip Biomekanika Avian yang Diterapkan

| Mekanika | Implementasi | Tujuan Visual |
|---|---|---|
| **4-Phase Stride & Multi-Joint Leg** | `Hip → Knee → Ankle → Toes`: *Contact* → *Down* (penyerapan beban lutut) → *Pass* (lutut terangkat, jari melengkung) → *Push-Off* (engkel menolak tanah). | Menghilangkan kesan kaki kaku seperti tongkat/bandul saat berjalan dan berlari. |
| **Figure-8 Aerodynamic Wingbeat** | *Power downstroke* (`u < 0.38`) cepat & lebar ke bawah-depan; *recovery upstroke* melipat `forePivot` mendekati badan; **body lift** tertunda `~90ms` setelah puncak tekanan sayap. | Terbang terasa memiliki hambatan udara dan daya angkat nyata. |
| **Progressive Feather-Tip Lag** | Ke-5 bulu primer sayap (`primaryFeathers[0..4]`) memiliki *phase delay* berurutan (`idx * 0.38 rad`). | Ujung sayap melentur luwes mengikuti arus udara. |
| **Anticipation & Impact Absorption** | `Jump`/`Take Off` diawali jongkok `0.20s` sebelum lepas landas; `Landing` meredam tumbukan ke tekukan lutut/engkel sebelum kembali tegak. | Gerakan terasa berbobot (*weight & momentum*). |
| **Avian Head Stabilization & Eye Saccades** | Kepala meredam `~45%` pantulan vertikal tubuh; bola mata melirik `~85ms` lebih dulu sebelum kepala menyusul berputar. | Ciri biologis burung yang langsung membuat karakter tampak hidup. |
| **Damped Secondary Springs (`Spring1D`)** | Persamaan pegas teredam ($F = -kx - cv$) dengan sub-stepping pada *ear-flaps* topi aviator, 5 bulu ekor, tudung hoodie, dan syal *Sky Pilot*. | *Follow-through & overlapping action* otomatis saat bergerak cepat. |

---

## 2. Standar Penamaan Tulang (Blender 4.x / glTF 2.0)

```text
Angkasa_Root
└── Hips
    ├── Spine_Lower
    │   └── Spine_Upper (Chest)
    │       ├── Hood_Spring_01
    │       ├── Scarf_Spring_01 → Scarf_Spring_02
    │       ├── Neck
    │       │   └── Head
    │       │       ├── EarFlap_L / EarFlap_R      (SpringBone)
    │       │       ├── Eye_L / Eye_R
    │       │       ├── UpperBeak / LowerBeak_Jaw
    │       │       └── Goggles_Root               (Optional rigid attach)
    │       ├── Wing_Shoulder_L / R
    │       │   └── Wing_Fore_L / R
    │       │       └── PrimaryFeather_01..05_L/R
    ├── Tail_Base
    │   └── Tail_Fan_01..05                        (SpringBone)
    └── Leg_Hip_L / R
        └── Leg_Knee_L / R
            └── Leg_Ankle_L / R
                └── Leg_Toes_L / R
```

### 16 Blendshapes (Shape Keys) Wajah Wajib
`expr_happy`, `expr_excited`, `expr_surprised`, `expr_thinking`, `expr_wink_L`, `expr_laughing`, `expr_sad`, `expr_angry`, `expr_sleepy`, `expr_curious`, `expr_scared`, `expr_determined`, `expr_confused`, `expr_proud`, `expr_exhausted`, `expr_victory`, ditambah `blink_L`, `blink_R`, dan `beak_open`.

---

## 3. Target Optimasi LOD (PC Windows & Android)

| Level | Budget Segitiga | Resolusi Tekstur | Penggunaan |
|---|---|---|---|
| **LOD0** | `18,000 – 28,000 tris` | `2048×2048` PBR | Cutscene, menu karakter, jarak dekat PC |
| **LOD1** | `8,000 – 14,000 tris` | `1024×1024` PBR | Gameplay normal third-person PC & Android |
| **LOD2** | `2,500 – 5,000 tris` | `512×512` PBR | Jarak jauh & perangkat Android entry-level |

---

## 4. Workflow Animasi Gratis (Cascadeur AutoPhysics)

1. Ekspor mesh yang sudah di-rig dari **Blender 4.x** sebagai `.FBX` atau `.GLB`.
2. Buka di **Cascadeur (Free Indie Tier)**, buat *key poses* mengacu pada 6 pose dari Model Sheet (*Welcome, Pointing, Jumping, Thinking, Thumbs Up, Running*).
3. Aktifkan **AutoPhysics** agar lintasan pusat massa (CoM), gravitasi lompatan, dan momentum pendaratan dihitung otomatis secara realistis.
4. Polish di **Blender Graph Editor** (*curve handles* asimetris untuk *downstroke/upstroke* sayap) dan ekspor ulang sebagai `.GLB` untuk **Godot 4.x**.

---

## 5. Integrasi Godot Engine 4.x (`AnimationTree` + `IK` + `SpringBone`)

### Rekomendasi Parameter `AnimationTree`
- **Root:** `AnimationNodeStateMachine`
- **Ground BlendSpace1D (`velocity_xz`):** `Idle (0.0)` ↔ `Walk (0.35)` ↔ `Run (0.70)` ↔ `Sprint (1.0)`
- **Air BlendSpace2D (`flap_power`, `bank_angle`):** `Glide`, `Fly`, `Dive`, `AirBrake`
- **Cross-Fade Time:** `0.12s – 0.18s` untuk *locomotion*, `0.08s` untuk `Jump` / `TakeOff`.

### Rekomendasi `SpringBoneSimulator3D` (Godot 4.4+)
| Tulang | Stiffness | Drag / Damping | Gravity |
|---|---|---|---|
| `EarFlap_L / R` | `0.42` | `0.28` | `0.65` |
| `Tail_Fan_01..05` | `0.38` | `0.32` | `0.25` |
| `Hood_Spring_01` | `0.60` | `0.40` | `0.45` |
| `Scarf_Spring_01..02` | `0.24` | `0.18` | `0.30` |

### Contoh GDScript Sinkronisasi Ground & Banking (`angkasa_controller.gd`)
```gdscript
extends CharacterBody3D

@onready var anim_tree: AnimationTree = $AnimationTree
@onready var rig_root: Node3D = $AngkasaModel

func _physics_process(delta: float) -> void:
	var h_speed := Vector2(velocity.x, velocity.z).length()
	var norm_speed := clampf(h_speed / 8.0, 0.0, 1.0)
	anim_tree.set("parameters/Ground/blend_position", norm_speed)

	# Banking tubuh & kemudi ekor saat berbelok di udara
	if not is_on_floor():
		var turn_input := Input.get_axis("move_left", "move_right")
		rig_root.rotation.z = lerpf(rig_root.rotation.z, -turn_input * 0.28, delta * 6.0)
	else:
		rig_root.rotation.z = lerpf(rig_root.rotation.z, 0.0, delta * 8.0)
```
