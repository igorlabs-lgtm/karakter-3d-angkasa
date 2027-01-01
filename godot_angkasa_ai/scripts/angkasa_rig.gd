class_name AngkasaRig
extends Node3D

## Expressive 3D Rig for ANGKASA (The Little Eagle Explorer — GDD v1.1)
## Optimized for transparent / hologram projection with real-time lip-sync,
## avian biomechanics, damped spring ear-flaps & tail, eye saccades, and 8 emotions.

enum AIState {
	SLEEPING,
	IDLE,
	LISTENING,
	THINKING,
	SPEAKING,
}

# Materials kept as references for live Supabase costume sync & state glow
var mat_cream: StandardMaterial3D
var mat_chest: StandardMaterial3D
var mat_wing: StandardMaterial3D
var mat_wing_tip: StandardMaterial3D
var mat_beak: StandardMaterial3D
var mat_beak_tip: StandardMaterial3D
var mat_hoodie: StandardMaterial3D
var mat_hat: StandardMaterial3D
var mat_shorts: StandardMaterial3D
var mat_leather: StandardMaterial3D
var mat_suspender: StandardMaterial3D
var mat_goggles_lens: StandardMaterial3D
var mat_brass: StandardMaterial3D
var mat_eye: StandardMaterial3D
var mat_sclera: StandardMaterial3D
var mat_eyelid: StandardMaterial3D
var mat_brow: StandardMaterial3D
var mat_ring: StandardMaterial3D

# Articulated pivots
var body_root: Node3D
var torso_pivot: Node3D
var head_pivot: Node3D
var upper_beak_pivot: Node3D
var lower_beak_pivot: Node3D
var left_wing_pivot: Node3D
var right_wing_pivot: Node3D
var left_wing_tip: Node3D
var right_wing_tip: Node3D
var left_ear_flap: Node3D
var right_ear_flap: Node3D
var tail_pivot: Node3D
var left_eye_pivot: Node3D
var right_eye_pivot: Node3D
var left_pupil: Node3D
var right_pupil: Node3D
var left_lid_top: MeshInstance3D
var right_lid_top: MeshInstance3D
var left_brow: MeshInstance3D
var right_brow: MeshInstance3D
var halo_ring: MeshInstance3D

# Live animation state
var ai_state: AIState = AIState.SLEEPING
var expression: String = "sleepy"
var gesture: String = "none"
var gesture_timer: float = 0.0
var speech_amp: float = 0.0
var smoothed_amp: float = 0.0
var fft_low: float = 0.0
var fft_mid: float = 0.0
var fft_high: float = 0.0
var _sm_low: float = 0.0
var _sm_mid: float = 0.0
var _sm_high: float = 0.0

# Time & secondary spring state
var _t: float = 0.0
var _blink_timer: float = 2.4
var _blink_phase: float = 0.0
var _saccade_timer: float = 1.6
var _saccade_target: Vector2 = Vector2.ZERO
var _saccade_current: Vector2 = Vector2.ZERO
var _ear_vel_l: float = 0.0
var _ear_pos_l: float = 0.0
var _ear_vel_r: float = 0.0
var _ear_pos_r: float = 0.0
var _tail_vel: float = 0.0
var _tail_pos: float = 0.0
var _prev_head_yaw: float = 0.0
var _prev_body_y: float = 0.0


func _ready() -> void:
	_init_materials()
	_build_character()
	set_ai_state(AIState.SLEEPING)


func _init_materials() -> void:
	mat_cream = _make_pbr(Color("#F7EDE3"), 0.62, 0.0, 0.48)
	mat_chest = _make_pbr(Color("#FDF3E7"), 0.64, 0.0, 0.45)
	mat_wing = _make_pbr(Color("#884519"), 0.56, 0.0, 0.52)
	mat_wing_tip = _make_pbr(Color("#69310E"), 0.52, 0.0, 0.48)
	mat_beak = _make_pbr(Color("#FD9705"), 0.34, 0.05, 0.40)
	mat_beak_tip = _make_pbr(Color("#C95804"), 0.30, 0.06, 0.35)
	mat_hoodie = _make_pbr(Color("#71812F"), 0.72, 0.0, 0.42)
	mat_hat = _make_pbr(Color("#77672C"), 0.65, 0.02, 0.46)
	mat_shorts = _make_pbr(Color("#BD9660"), 0.74, 0.0, 0.38)
	mat_leather = _make_pbr(Color("#48260D"), 0.46, 0.08, 0.35)
	mat_suspender = _make_pbr(Color("#466124"), 0.68, 0.0, 0.38)
	mat_goggles_lens = _make_pbr(Color("#38414E"), 0.14, 0.55, 0.75)
	mat_goggles_lens.emission_enabled = true
	mat_goggles_lens.emission = Color("#4888B8")
	mat_goggles_lens.emission_energy_multiplier = 0.25
	mat_brass = _make_pbr(Color("#E5B54F"), 0.24, 0.78, 0.40)
	mat_eye = _make_pbr(Color("#1A1512"), 0.08, 0.12, 0.20)
	mat_sclera = _make_pbr(Color("#FFFFFF"), 0.20, 0.0, 0.25)
	mat_eyelid = _make_pbr(Color("#EFE2D4"), 0.62, 0.0, 0.40)
	mat_brow = _make_pbr(Color("#4B2A14"), 0.60, 0.0, 0.30)

	mat_ring = StandardMaterial3D.new()
	mat_ring.albedo_color = Color(0.18, 0.75, 0.95, 0.65)
	mat_ring.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_ring.emission_enabled = true
	mat_ring.emission = Color(0.20, 0.80, 1.0)
	mat_ring.emission_energy_multiplier = 1.6
	mat_ring.roughness = 0.2


func _make_pbr(color: Color, rough: float, metal: float, rim: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	m.metallic = metal
	# Subtle rim lighting makes the 3D character pop like a real hologram on projectors
	m.rim_enabled = true
	m.rim = rim
	m.rim_tint = 0.32
	return m


func _add_mesh(parent: Node3D, mesh: Mesh, mat: Material, pos: Vector3, rot_deg: Vector3 = Vector3.ZERO, scl: Vector3 = Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.scale = scl
	parent.add_child(mi)
	return mi


func _build_character() -> void:
	# Subtle holographic energy ring under Angkasa's feet (toggleable for pure air projection)
	var torus := TorusMesh.new()
	torus.inner_radius = 0.56
	torus.outer_radius = 0.62
	torus.rings = 48
	torus.ring_segments = 16
	halo_ring = _add_mesh(self, torus, mat_ring, Vector3(0, 0.02, 0))

	body_root = Node3D.new()
	body_root.name = "BodyRoot"
	add_child(body_root)

	# --- LEGS & EAGLE FEET ---
	_build_leg(-0.20, "LeftLeg")
	_build_leg(0.20, "RightLeg")

	# --- TORSO (Hoodie + Shorts + Belt + Suspenders + Tail) ---
	torso_pivot = Node3D.new()
	torso_pivot.name = "TorsoPivot"
	torso_pivot.position = Vector3(0, 0.58, 0)
	body_root.add_child(torso_pivot)

	# Khaki Shorts base
	var shorts_mesh := CylinderMesh.new()
	shorts_mesh.top_radius = 0.34
	shorts_mesh.bottom_radius = 0.37
	shorts_mesh.height = 0.28
	_add_mesh(torso_pivot, shorts_mesh, mat_shorts, Vector3(0, -0.08, 0), Vector3.ZERO, Vector3(1.0, 1.0, 0.90))

	# Explorer Hoodie torso (rounded stylized silhouette)
	var hoodie_mesh := SphereMesh.new()
	hoodie_mesh.radius = 0.42
	hoodie_mesh.height = 0.80
	_add_mesh(torso_pivot, hoodie_mesh, mat_hoodie, Vector3(0, 0.32, 0), Vector3.ZERO, Vector3(1.02, 1.05, 0.88))

	# Warm White V-neck chest feathers
	var chest_mesh := SphereMesh.new()
	chest_mesh.radius = 0.24
	chest_mesh.height = 0.42
	_add_mesh(torso_pivot, chest_mesh, mat_chest, Vector3(0, 0.50, 0.24), Vector3(10, 0, 0), Vector3(0.85, 0.92, 0.55))

	# Folded hoodie collar & back hood
	var collar_mesh := TorusMesh.new()
	collar_mesh.inner_radius = 0.24
	collar_mesh.outer_radius = 0.34
	_add_mesh(torso_pivot, collar_mesh, mat_hoodie, Vector3(0, 0.66, -0.02), Vector3(12, 0, 0), Vector3(1.05, 0.85, 1.0))

	var hood_back := SphereMesh.new()
	hood_back.radius = 0.24
	hood_back.height = 0.32
	_add_mesh(torso_pivot, hood_back, mat_hoodie, Vector3(0, 0.56, -0.34), Vector3(-20, 0, 0), Vector3(1.15, 0.85, 0.72))

	# Leather Belt & Brass Buckle
	var belt_mesh := TorusMesh.new()
	belt_mesh.inner_radius = 0.31
	belt_mesh.outer_radius = 0.37
	_add_mesh(torso_pivot, belt_mesh, mat_leather, Vector3(0, 0.04, 0), Vector3.ZERO, Vector3(1.03, 1.25, 0.92))

	var buckle_mesh := BoxMesh.new()
	buckle_mesh.size = Vector3(0.14, 0.11, 0.06)
	_add_mesh(torso_pivot, buckle_mesh, mat_brass, Vector3(0, 0.04, 0.35))

	# Olive Suspenders (Front straps)
	var strap_mesh := BoxMesh.new()
	strap_mesh.size = Vector3(0.065, 0.54, 0.05)
	_add_mesh(torso_pivot, strap_mesh, mat_suspender, Vector3(-0.19, 0.34, 0.30), Vector3(-10, 0, -6))
	_add_mesh(torso_pivot, strap_mesh, mat_suspender, Vector3(0.19, 0.34, 0.30), Vector3(-10, 0, 6))

	# 5 Layered Warm White Tail Feathers
	tail_pivot = Node3D.new()
	tail_pivot.name = "TailPivot"
	tail_pivot.position = Vector3(0, 0.06, -0.34)
	torso_pivot.add_child(tail_pivot)
	for i in range(-2, 3):
		var f_mesh := CapsuleMesh.new()
		f_mesh.radius = 0.055
		f_mesh.height = 0.34 - abs(i) * 0.03
		_add_mesh(
			tail_pivot,
			f_mesh,
			mat_chest,
			Vector3(i * 0.07, -0.02, -0.14),
			Vector3(-68, i * 16, 0),
			Vector3(0.9, 1.0, 0.35)
		)

	# --- 3-LAYER CHESTNUT WINGS ---
	left_wing_pivot = _build_wing(-1.0, "LeftWing")
	right_wing_pivot = _build_wing(1.0, "RightWing")

	# --- HEAD (1.0 HU — Iconic Stylized Mascot Head) ---
	head_pivot = Node3D.new()
	head_pivot.name = "HeadPivot"
	head_pivot.position = Vector3(0, 0.72, 0.02)
	torso_pivot.add_child(head_pivot)

	# Cream White Head Sphere + Fluffy Cheek Tufts
	var head_mesh := SphereMesh.new()
	head_mesh.radius = 0.46
	head_mesh.height = 0.88
	_add_mesh(head_pivot, head_mesh, mat_cream, Vector3(0, 0.38, 0), Vector3.ZERO, Vector3(1.06, 0.96, 0.98))

	var cheek_mesh := SphereMesh.new()
	cheek_mesh.radius = 0.16
	cheek_mesh.height = 0.24
	_add_mesh(head_pivot, cheek_mesh, mat_cream, Vector3(-0.36, 0.26, 0.14), Vector3(0, 0, 18), Vector3(1.1, 0.85, 0.9))
	_add_mesh(head_pivot, cheek_mesh, mat_cream, Vector3(0.36, 0.26, 0.14), Vector3(0, 0, -18), Vector3(1.1, 0.85, 0.9))

	# --- EXPRESSIVE EYES (With Pupils, Catchlights, Eyelids & Eyebrows) ---
	_build_eye(-1.0)
	_build_eye(1.0)

	# --- ARTICULATED EAGLE BEAK (Upper + Lower Jaw for Real-Time Lip-Sync) ---
	upper_beak_pivot = Node3D.new()
	upper_beak_pivot.name = "UpperBeak"
	upper_beak_pivot.position = Vector3(0, 0.30, 0.41)
	head_pivot.add_child(upper_beak_pivot)

	var u_beak := PrismMesh.new()
	u_beak.size = Vector3(0.24, 0.16, 0.26)
	_add_mesh(upper_beak_pivot, u_beak, mat_beak, Vector3(0, 0.02, 0.08), Vector3(14, 0, 0), Vector3(0.95, 0.85, 1.0))

	var beak_hook := CylinderMesh.new()
	beak_hook.top_radius = 0.008
	beak_hook.bottom_radius = 0.075
	beak_hook.height = 0.14
	_add_mesh(upper_beak_pivot, beak_hook, mat_beak_tip, Vector3(0, -0.02, 0.21), Vector3(135, 0, 0))

	# Dark inner mouth cavity so beak opening is clearly readable on projectors
	var mouth_cav := SphereMesh.new()
	mouth_cav.radius = 0.085
	mouth_cav.height = 0.12
	_add_mesh(head_pivot, mouth_cav, mat_leather, Vector3(0, 0.255, 0.43), Vector3.ZERO, Vector3(1.0, 0.72, 0.85))

	lower_beak_pivot = Node3D.new()
	lower_beak_pivot.name = "LowerBeak"
	lower_beak_pivot.position = Vector3(0, 0.24, 0.38)
	head_pivot.add_child(lower_beak_pivot)

	var l_beak := SphereMesh.new()
	l_beak.radius = 0.105
	l_beak.height = 0.14
	_add_mesh(lower_beak_pivot, l_beak, mat_beak, Vector3(0, -0.02, 0.10), Vector3.ZERO, Vector3(1.05, 0.62, 1.40))

	# --- AVIATOR HAT + BRASS GOGGLES + SPRING EAR-FLAPS ---
	var hat_dome := SphereMesh.new()
	hat_dome.radius = 0.485
	hat_dome.height = 0.60
	_add_mesh(head_pivot, hat_dome, mat_hat, Vector3(0, 0.56, -0.02), Vector3(-12, 0, 0), Vector3(1.07, 0.82, 1.04))

	# Leather hat trim band
	var hat_band := TorusMesh.new()
	hat_band.inner_radius = 0.41
	hat_band.outer_radius = 0.48
	_add_mesh(head_pivot, hat_band, mat_leather, Vector3(0, 0.54, 0.02), Vector3(-14, 0, 0), Vector3(1.04, 0.72, 1.02))

	# Aviator Goggles (Left & Right)
	for side in [-1.0, 1.0]:
		var frame := TorusMesh.new()
		frame.inner_radius = 0.095
		frame.outer_radius = 0.135
		_add_mesh(head_pivot, frame, mat_leather, Vector3(side * 0.16, 0.62, 0.42), Vector3(72, side * -16, 0))

		var brass_rim := TorusMesh.new()
		brass_rim.inner_radius = 0.088
		brass_rim.outer_radius = 0.108
		_add_mesh(head_pivot, brass_rim, mat_brass, Vector3(side * 0.16, 0.62, 0.435), Vector3(72, side * -16, 0))

		var lens := CylinderMesh.new()
		lens.top_radius = 0.092
		lens.bottom_radius = 0.092
		lens.height = 0.03
		_add_mesh(head_pivot, lens, mat_goggles_lens, Vector3(side * 0.16, 0.62, 0.43), Vector3(72, side * -16, 0))

	# Ear-flaps with damped spring secondary physics
	left_ear_flap = Node3D.new()
	left_ear_flap.position = Vector3(-0.46, 0.48, -0.02)
	head_pivot.add_child(left_ear_flap)
	var flap_mesh := CapsuleMesh.new()
	flap_mesh.radius = 0.075
	flap_mesh.height = 0.30
	_add_mesh(left_ear_flap, flap_mesh, mat_hat, Vector3(-0.02, -0.14, 0), Vector3(0, 0, -14), Vector3(0.55, 1.0, 1.05))

	right_ear_flap = Node3D.new()
	right_ear_flap.position = Vector3(0.46, 0.48, -0.02)
	head_pivot.add_child(right_ear_flap)
	_add_mesh(right_ear_flap, flap_mesh, mat_hat, Vector3(0.02, -0.14, 0), Vector3(0, 0, 14), Vector3(0.55, 1.0, 1.05))


func _build_leg(x_offset: float, leg_name: String) -> void:
	var leg_pivot := Node3D.new()
	leg_pivot.name = leg_name
	leg_pivot.position = Vector3(x_offset, 0.42, 0)
	body_root.add_child(leg_pivot)

	var shin := CylinderMesh.new()
	shin.top_radius = 0.068
	shin.bottom_radius = 0.055
	shin.height = 0.36
	_add_mesh(leg_pivot, shin, mat_beak, Vector3(0, -0.18, 0))

	# 3 front eagle toes + 1 rear talon
	for angle in [-24.0, 0.0, 24.0]:
		var toe := CapsuleMesh.new()
		toe.radius = 0.042
		toe.height = 0.20
		var rad := deg_to_rad(angle)
		_add_mesh(
			leg_pivot,
			toe,
			mat_beak,
			Vector3(sin(rad) * 0.09, -0.37, cos(rad) * 0.11),
			Vector3(90, angle, 0)
		)
		var claw := CylinderMesh.new()
		claw.top_radius = 0.005
		claw.bottom_radius = 0.026
		claw.height = 0.07
		_add_mesh(
			leg_pivot,
			claw,
			mat_leather,
			Vector3(sin(rad) * 0.14, -0.38, cos(rad) * 0.20),
			Vector3(105, angle, 0)
		)


func _build_wing(side: float, wing_name: String) -> Node3D:
	var wing := Node3D.new()
	wing.name = wing_name
	wing.position = Vector3(side * 0.41, 0.50, -0.04)
	torso_pivot.add_child(wing)

	# Upper covert wing body
	var upper := SphereMesh.new()
	upper.radius = 0.18
	upper.height = 0.52
	_add_mesh(wing, upper, mat_wing, Vector3(side * 0.16, -0.16, -0.02), Vector3(0, 0, side * -18), Vector3(0.65, 1.0, 0.92))

	# Articulated feather tip group
	var tip := Node3D.new()
	tip.position = Vector3(side * 0.24, -0.34, -0.03)
	wing.add_child(tip)
	if side < 0:
		left_wing_tip = tip
	else:
		right_wing_tip = tip

	# 4 layered primary feathers
	for i in range(4):
		var feather := CapsuleMesh.new()
		feather.radius = 0.048
		feather.height = 0.34 - i * 0.03
		_add_mesh(
			tip,
			feather,
			mat_wing if i < 2 else mat_wing_tip,
			Vector3(side * (0.04 + i * 0.03), -0.10 - i * 0.03, -0.04 + i * 0.045),
			Vector3(8 - i * 6, 0, side * (-14 - i * 9)),
			Vector3(0.55, 1.0, 0.9)
		)

	return wing


func _build_eye(side: float) -> void:
	var pivot := Node3D.new()
	pivot.position = Vector3(side * 0.19, 0.40, 0.38)
	head_pivot.add_child(pivot)

	# White sclera
	var sclera := SphereMesh.new()
	sclera.radius = 0.098
	sclera.height = 0.21
	_add_mesh(pivot, sclera, mat_sclera, Vector3.ZERO, Vector3.ZERO, Vector3(0.95, 1.08, 0.65))

	# Pupil + bright anime catchlight
	var pupil := Node3D.new()
	pupil.position = Vector3(0, 0, 0.052)
	pivot.add_child(pupil)

	var iris := SphereMesh.new()
	iris.radius = 0.064
	iris.height = 0.14
	_add_mesh(pupil, iris, mat_eye, Vector3.ZERO, Vector3.ZERO, Vector3(0.95, 1.08, 0.45))

	var catchlight := SphereMesh.new()
	catchlight.radius = 0.022
	catchlight.height = 0.044
	_add_mesh(pupil, catchlight, mat_sclera, Vector3(0.022, 0.026, 0.026))

	# Upper eyelid (scales Y to blink or squint)
	var lid_mesh := SphereMesh.new()
	lid_mesh.radius = 0.106
	lid_mesh.height = 0.22
	var lid := _add_mesh(pivot, lid_mesh, mat_eyelid, Vector3(0, 0.085, 0.015), Vector3.ZERO, Vector3(1.04, 0.12, 0.78))

	# Expressive eyebrow
	var brow_mesh := CapsuleMesh.new()
	brow_mesh.radius = 0.024
	brow_mesh.height = 0.16
	var brow := _add_mesh(head_pivot, brow_mesh, mat_brow, Vector3(side * 0.19, 0.53, 0.41), Vector3(0, 0, 90 + side * -8))

	if side < 0:
		left_eye_pivot = pivot
		left_pupil = pupil
		left_lid_top = lid
		left_brow = brow
	else:
		right_eye_pivot = pivot
		right_pupil = pupil
		right_lid_top = lid
		right_brow = brow


func set_ai_state(state: AIState) -> void:
	ai_state = state
	match state:
		AIState.SLEEPING:
			expression = "sleepy"
			_set_ring_color(Color(0.25, 0.35, 0.65, 0.35), 0.7)
		AIState.IDLE:
			expression = "happy"
			_set_ring_color(Color(0.45, 0.85, 0.35, 0.55), 1.2)
		AIState.LISTENING:
			expression = "curious"
			_set_ring_color(Color(0.15, 0.82, 1.0, 0.78), 1.9)
		AIState.THINKING:
			expression = "thinking"
			_set_ring_color(Color(0.68, 0.45, 1.0, 0.72), 1.7)
		AIState.SPEAKING:
			if expression == "sleepy":
				expression = "happy"
			_set_ring_color(Color(1.0, 0.76, 0.18, 0.85), 2.1)


func set_expression(expr: String) -> void:
	if expr.is_empty():
		return
	expression = expr.to_lower()


func trigger_gesture(gest: String, duration: float = 1.6) -> void:
	gesture = gest.to_lower()
	gesture_timer = duration


func set_speech_amplitude(amp: float) -> void:
	speech_amp = clampf(amp, 0.0, 1.0)


func set_fft_bands(low: float, mid: float, high: float) -> void:
	fft_low = clampf(low, 0.0, 1.0)
	fft_mid = clampf(mid, 0.0, 1.0)
	fft_high = clampf(high, 0.0, 1.0)


func set_pedestal_visible(v: bool) -> void:
	if halo_ring:
		halo_ring.visible = v


func apply_costume_colors(colors: Dictionary) -> void:
	if colors.has("hoodie") and mat_hoodie:
		mat_hoodie.albedo_color = Color(str(colors["hoodie"]))
	if colors.has("hat") and mat_hat:
		mat_hat.albedo_color = Color(str(colors["hat"]))
	if colors.has("shorts") and mat_shorts:
		mat_shorts.albedo_color = Color(str(colors["shorts"]))
	if colors.has("gogglesLens") and mat_goggles_lens:
		mat_goggles_lens.albedo_color = Color(str(colors["gogglesLens"]))
	if colors.has("belt") and mat_leather:
		mat_leather.albedo_color = Color(str(colors["belt"]))
	if colors.has("suspender") and mat_suspender:
		mat_suspender.albedo_color = Color(str(colors["suspender"]))


func _set_ring_color(col: Color, energy: float) -> void:
	if mat_ring:
		mat_ring.albedo_color = col
		mat_ring.emission = Color(col.r, col.g, col.b)
		mat_ring.emission_energy_multiplier = energy


func _process(delta: float) -> void:
	_t += delta
	smoothed_amp = lerpf(smoothed_amp, speech_amp, clampf(delta * 18.0, 0.0, 1.0))

	if gesture_timer > 0.0:
		gesture_timer = maxf(0.0, gesture_timer - delta)
		if gesture_timer == 0.0:
			gesture = "none"

	_animate_body_and_wings(delta)
	_animate_head_and_face(delta)
	_animate_springs(delta)

	if halo_ring and halo_ring.visible:
		halo_ring.rotation.y += delta * (0.9 if ai_state == AIState.SPEAKING else 0.35)
		var pulse := 1.0 + sin(_t * 3.0) * 0.03 + smoothed_amp * 0.09
		halo_ring.scale = Vector3(pulse, 1.0, pulse)


func _animate_body_and_wings(delta: float) -> void:
	var breath := sin(_t * (1.3 if ai_state == AIState.SLEEPING else 2.4))
	var target_y := 0.0
	var target_pitch := 0.0
	var target_roll := 0.0
	var l_wing_z := -0.10
	var r_wing_z := 0.10
	var l_wing_x := 0.0
	var r_wing_x := 0.0

	match ai_state:
		AIState.SLEEPING:
			target_y = -0.04 + breath * 0.015
			target_pitch = 0.14
			l_wing_z = 0.08
			r_wing_z = -0.08
		AIState.IDLE:
			target_y = breath * 0.025
			target_roll = sin(_t * 0.9) * 0.03
			l_wing_z = -0.12 - breath * 0.04
			r_wing_z = 0.12 + breath * 0.04
		AIState.LISTENING:
			target_y = 0.02 + breath * 0.022
			target_pitch = -0.06
			target_roll = sin(_t * 1.4) * 0.05
			l_wing_z = -0.22 - breath * 0.05
			r_wing_z = 0.22 + breath * 0.05
		AIState.THINKING:
			target_y = 0.03 + sin(_t * 2.0) * 0.025
			target_roll = 0.07
			l_wing_z = -0.15
			r_wing_z = 0.52
			r_wing_x = -0.45
		AIState.SPEAKING:
			target_y = 0.03 + breath * 0.025 + smoothed_amp * 0.10
			target_pitch = -0.06 - smoothed_amp * 0.10
			target_roll = sin(_t * 3.2) * (0.06 + smoothed_amp * 0.10)
			var flap := sin(_t * 8.5) * smoothed_amp * 0.58
			l_wing_z = -0.34 - smoothed_amp * 0.42 + flap
			r_wing_z = 0.34 + smoothed_amp * 0.42 - flap * 0.85
			l_wing_x = -0.10 - smoothed_amp * 0.38
			r_wing_x = -0.10 - smoothed_amp * 0.38

	# Gesture overrides
	match gesture:
		"wave":
			r_wing_z = 1.45 + sin(_t * 12.0) * 0.28
			r_wing_x = -0.35
		"flap", "celebrate":
			var f := sin(_t * 14.0) * 0.55
			l_wing_z = -0.85 - f
			r_wing_z = 0.85 + f
			target_y += absf(f) * 0.14
		"bow":
			target_pitch = 0.34
			l_wing_z = -0.35
			r_wing_z = 0.35

	var k := clampf(delta * 10.0, 0.0, 1.0)
	body_root.position.y = lerpf(body_root.position.y, target_y, k)
	# Expressive squash-and-stretch while talking or celebrating
	var stretch := 1.0 + smoothed_amp * 0.065
	var squash := 1.0 / sqrt(stretch)
	body_root.scale = body_root.scale.lerp(Vector3(squash, stretch, squash), k)

	torso_pivot.rotation.x = lerpf(torso_pivot.rotation.x, target_pitch, k)
	torso_pivot.rotation.z = lerpf(torso_pivot.rotation.z, target_roll, k)
	left_wing_pivot.rotation.z = lerpf(left_wing_pivot.rotation.z, l_wing_z, k)
	right_wing_pivot.rotation.z = lerpf(right_wing_pivot.rotation.z, r_wing_z, k)
	left_wing_pivot.rotation.x = lerpf(left_wing_pivot.rotation.x, l_wing_x, k)
	right_wing_pivot.rotation.x = lerpf(right_wing_pivot.rotation.x, r_wing_x, k)

	# Feather tip secondary flex
	if left_wing_tip and right_wing_tip:
		left_wing_tip.rotation.z = lerpf(left_wing_tip.rotation.z, -l_wing_z * 0.32, k)
		right_wing_tip.rotation.z = lerpf(right_wing_tip.rotation.z, -r_wing_z * 0.32, k)


func _animate_head_and_face(delta: float) -> void:
	var target_yaw := sin(_t * 0.7) * 0.12
	var target_pitch := 0.0
	var target_roll := 0.0

	match ai_state:
		AIState.SLEEPING:
			target_yaw = 0.0
			target_pitch = 0.26 + sin(_t * 1.3) * 0.04
			target_roll = 0.12
		AIState.LISTENING:
			target_yaw = sin(_t * 0.9) * 0.10
			target_pitch = -0.06
			target_roll = 0.16
		AIState.THINKING:
			target_yaw = -0.20
			target_pitch = -0.18
			target_roll = -0.14
		AIState.SPEAKING:
			target_yaw = sin(_t * 2.2) * (0.18 + smoothed_amp * 0.10)
			target_pitch = -0.04 + sin(_t * 6.5) * smoothed_amp * 0.13
			target_roll = sin(_t * 1.8) * (0.12 + smoothed_amp * 0.08)

	if gesture == "nod":
		target_pitch += sin(_t * 12.0) * 0.22
	elif gesture == "tilt_head":
		target_roll = 0.28

	var k := clampf(delta * 10.0, 0.0, 1.0)
	head_pivot.rotation.y = lerpf(head_pivot.rotation.y, target_yaw, k)
	head_pivot.rotation.x = lerpf(head_pivot.rotation.x, target_pitch, k)
	head_pivot.rotation.z = lerpf(head_pivot.rotation.z, target_roll, k)

	# Smooth FFT-Driven Lip-Sync (Low=jaw drop, Mid=mouth width, High=sibilant upper lift)
	var fk := clampf(delta * 20.0, 0.0, 1.0)
	_sm_low = lerpf(_sm_low, fft_low, fk)
	_sm_mid = lerpf(_sm_mid, fft_mid, fk)
	_sm_high = lerpf(_sm_high, fft_high, fk)

	var mouth_open := 0.0
	var mouth_wide := 1.0
	if ai_state == AIState.SPEAKING:
		var fft_drive := _sm_low * 0.72 + _sm_mid * 0.42
		mouth_open = clampf(maxf(fft_drive * 1.15, smoothed_amp * 1.45), 0.0, 1.0)
		mouth_wide = 1.0 + _sm_mid * 0.24
	elif expression == "surprised" or expression == "laughing":
		mouth_open = 0.45
	lower_beak_pivot.rotation.x = lerpf(lower_beak_pivot.rotation.x, mouth_open * 0.80, clampf(delta * 22.0, 0.0, 1.0))
	lower_beak_pivot.scale.x = lerpf(lower_beak_pivot.scale.x, mouth_wide, clampf(delta * 18.0, 0.0, 1.0))
	upper_beak_pivot.rotation.x = lerpf(upper_beak_pivot.rotation.x, -(mouth_open * 0.14 + _sm_high * 0.10), clampf(delta * 22.0, 0.0, 1.0))

	# Natural Blinking & Sleepy Eyelids
	_blink_timer -= delta
	if _blink_timer <= 0.0:
		_blink_phase = 1.0
		_blink_timer = randf_range(2.2, 4.8)
	if _blink_phase > 0.0:
		_blink_phase = maxf(0.0, _blink_phase - delta * 7.0)

	var lid_close := sin(_blink_phase * PI) * 0.85
	if ai_state == AIState.SLEEPING or expression == "sleepy":
		lid_close = 0.88
	elif expression == "happy" or expression == "laughing":
		lid_close = maxf(lid_close, 0.22)

	var lid_scale_y := lerpf(0.12, 0.96, lid_close)
	var lid_pos_y := lerpf(0.085, 0.005, lid_close)
	left_lid_top.scale.y = lerpf(left_lid_top.scale.y, lid_scale_y, clampf(delta * 18.0, 0.0, 1.0))
	right_lid_top.scale.y = lerpf(right_lid_top.scale.y, lid_scale_y, clampf(delta * 18.0, 0.0, 1.0))
	left_lid_top.position.y = lerpf(left_lid_top.position.y, lid_pos_y, clampf(delta * 18.0, 0.0, 1.0))
	right_lid_top.position.y = lerpf(right_lid_top.position.y, lid_pos_y, clampf(delta * 18.0, 0.0, 1.0))

	# Eye Micro-Saccades (makes the AI feel genuinely alive and looking at you)
	_saccade_timer -= delta
	if _saccade_timer <= 0.0:
		_saccade_timer = randf_range(0.9, 2.6)
		if ai_state == AIState.THINKING:
			_saccade_target = Vector2(randf_range(-0.022, 0.022), 0.026)
		elif ai_state == AIState.SLEEPING:
			_saccade_target = Vector2(0.0, -0.02)
		else:
			_saccade_target = Vector2(randf_range(-0.018, 0.018), randf_range(-0.012, 0.015))
	_saccade_current = _saccade_current.lerp(_saccade_target, clampf(delta * 12.0, 0.0, 1.0))
	left_pupil.position.x = _saccade_current.x
	left_pupil.position.y = _saccade_current.y
	right_pupil.position.x = _saccade_current.x
	right_pupil.position.y = _saccade_current.y

	# Expressive Eyebrows
	var brow_y := 0.53
	var brow_tilt := 8.0
	match expression:
		"excited", "surprised":
			brow_y = 0.565
			brow_tilt = 14.0
		"thinking", "curious":
			brow_y = 0.545
			brow_tilt = 2.0
		"angry":
			brow_y = 0.505
			brow_tilt = -18.0
		"sleepy":
			brow_y = 0.515
			brow_tilt = -6.0
	left_brow.position.y = lerpf(left_brow.position.y, brow_y, k)
	right_brow.position.y = lerpf(right_brow.position.y, brow_y, k)
	left_brow.rotation_degrees.z = lerpf(left_brow.rotation_degrees.z, 90.0 + brow_tilt, k)
	right_brow.rotation_degrees.z = lerpf(right_brow.rotation_degrees.z, 90.0 - brow_tilt, k)


func _animate_springs(delta: float) -> void:
	var dt := minf(delta, 0.05)
	var head_yaw_vel := (head_pivot.rotation.y - _prev_head_yaw) / maxf(dt, 0.001)
	var body_y_vel := (body_root.position.y - _prev_body_y) / maxf(dt, 0.001)
	_prev_head_yaw = head_pivot.rotation.y
	_prev_body_y = body_root.position.y

	# Damped Spring1D for Aviator Ear-Flaps & Tail Feathers
	var stiffness := 38.0
	var damping := 6.5

	var target_ear := clampf(-head_yaw_vel * 0.08 - body_y_vel * 0.35, -0.45, 0.45)
	_ear_vel_l += ((target_ear - _ear_pos_l) * stiffness - _ear_vel_l * damping) * dt
	_ear_pos_l += _ear_vel_l * dt
	_ear_vel_r += ((-target_ear - _ear_pos_r) * stiffness - _ear_vel_r * damping) * dt
	_ear_pos_r += _ear_vel_r * dt

	left_ear_flap.rotation.z = _ear_pos_l
	right_ear_flap.rotation.z = _ear_pos_r

	var target_tail := clampf(body_y_vel * 0.55 + smoothed_amp * 0.18, -0.35, 0.35)
	_tail_vel += ((target_tail - _tail_pos) * 32.0 - _tail_vel * 5.8) * dt
	_tail_pos += _tail_vel * dt
	tail_pivot.rotation.x = _tail_pos
