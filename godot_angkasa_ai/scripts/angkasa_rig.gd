class_name AngkasaRig
extends Node3D

## Realistic Heroic Adult Eagle Commander 3D Rig (Not Cartoony / Not Chibi)
## - Adult athletic humanoid proportions (broad shoulders, tapered waist, long legs, sharp raptor head)
## - Piercing golden-amber predatory eyes under a fierce brow ridge
## - Sculpted hooked raptor beak with FFT-driven jaw lip-sync
## - Dark bronze/espresso layered plumage + tactical charcoal-leather jacket & titanium goggles
## - Commanding humanoid posture & gestures synced to Gemini 4 Live (Charon)

enum AIState {
	SLEEPING,
	IDLE,
	LISTENING,
	THINKING,
	SPEAKING,
}

# Realistic PBR materials
var mat_head_white: StandardMaterial3D
var mat_neck_silver: StandardMaterial3D
var mat_plumage_dark: StandardMaterial3D
var mat_plumage_bronze: StandardMaterial3D
var mat_beak: StandardMaterial3D
var mat_beak_tip: StandardMaterial3D
var mat_mouth_in: StandardMaterial3D
var mat_jacket: StandardMaterial3D
var mat_armor: StandardMaterial3D
var mat_leather: StandardMaterial3D
var mat_pants: StandardMaterial3D
var mat_metal: StandardMaterial3D
var mat_goggles_lens: StandardMaterial3D
var mat_eye_amber: StandardMaterial3D
var mat_eye_pupil: StandardMaterial3D
var mat_eyelid: StandardMaterial3D
var mat_ring: StandardMaterial3D

# Adult humanoid skeletal hierarchy
var body_root: Node3D
var pelvis_pivot: Node3D
var torso_pivot: Node3D
var neck_pivot: Node3D
var head_pivot: Node3D
var upper_beak_pivot: Node3D
var lower_beak_pivot: Node3D
var left_shoulder: Node3D
var left_elbow: Node3D
var left_hand: Node3D
var right_shoulder: Node3D
var right_elbow: Node3D
var right_hand: Node3D
var left_wing_back: Node3D
var right_wing_back: Node3D
var tail_pivot: Node3D
var left_pupil: Node3D
var right_pupil: Node3D
var left_lid_top: MeshInstance3D
var right_lid_top: MeshInstance3D
var left_brow: MeshInstance3D
var right_brow: MeshInstance3D
var halo_ring: MeshInstance3D

# Live AI & FFT state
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

var _t: float = 0.0
var _blink_timer: float = 3.1
var _blink_phase: float = 0.0
var _saccade_timer: float = 1.9
var _saccade_target: Vector2 = Vector2.ZERO
var _saccade_current: Vector2 = Vector2.ZERO
var _tail_vel: float = 0.0
var _tail_pos: float = 0.0
var _prev_body_y: float = 0.0


func _ready() -> void:
	_init_materials()
	_build_character()
	set_ai_state(AIState.SLEEPING)


func _init_materials() -> void:
	# Realistic dark cinematic palette (Bald Eagle / Golden Eagle Commander)
	mat_head_white = _make_pbr(Color("#EAE6DF"), 0.56, 0.02, 0.52)
	mat_neck_silver = _make_pbr(Color("#CFCAC1"), 0.58, 0.02, 0.45)
	mat_plumage_dark = _make_pbr(Color("#2D1D14"), 0.52, 0.06, 0.55)
	mat_plumage_bronze = _make_pbr(Color("#5C371E"), 0.48, 0.10, 0.58)
	mat_beak = _make_pbr(Color("#D8901E"), 0.28, 0.14, 0.45)
	mat_beak_tip = _make_pbr(Color("#3D2512"), 0.24, 0.18, 0.35)
	mat_mouth_in = _make_pbr(Color("#320B09"), 0.72, 0.0, 0.04)
	mat_jacket = _make_pbr(Color("#1F262C"), 0.62, 0.12, 0.48)
	mat_armor = _make_pbr(Color("#343D46"), 0.32, 0.65, 0.55)
	mat_leather = _make_pbr(Color("#2A1A10"), 0.42, 0.14, 0.38)
	mat_pants = _make_pbr(Color("#24292E"), 0.68, 0.06, 0.36)
	mat_metal = _make_pbr(Color("#C99E4C"), 0.22, 0.88, 0.50)

	mat_goggles_lens = _make_pbr(Color("#0E2233"), 0.08, 0.72, 0.85)
	mat_goggles_lens.emission_enabled = true
	mat_goggles_lens.emission = Color("#1F88C4")
	mat_goggles_lens.emission_energy_multiplier = 0.42

	# Piercing predatory golden-amber eagle eyes
	mat_eye_amber = _make_pbr(Color("#F2A81D"), 0.08, 0.15, 0.35)
	mat_eye_amber.emission_enabled = true
	mat_eye_amber.emission = Color("#E08B12")
	mat_eye_amber.emission_energy_multiplier = 0.38
	mat_eye_pupil = _make_pbr(Color("#070606"), 0.05, 0.10, 0.10)
	mat_eyelid = _make_pbr(Color("#D9D3C9"), 0.58, 0.0, 0.40)

	mat_ring = StandardMaterial3D.new()
	mat_ring.albedo_color = Color(0.15, 0.78, 1.0, 0.60)
	mat_ring.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_ring.emission_enabled = true
	mat_ring.emission = Color(0.18, 0.80, 1.0)
	mat_ring.emission_energy_multiplier = 1.6
	mat_ring.roughness = 0.2


func _make_pbr(color: Color, rough: float, metal: float, rim: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	m.metallic = metal
	m.rim_enabled = true
	m.rim = rim
	m.rim_tint = 0.36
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
	# Sleek holographic projector ring
	var torus := TorusMesh.new()
	torus.inner_radius = 0.62
	torus.outer_radius = 0.66
	torus.rings = 56
	torus.ring_segments = 16
	halo_ring = _add_mesh(self, torus, mat_ring, Vector3(0, 0.02, 0))

	body_root = Node3D.new()
	body_root.name = "BodyRoot"
	add_child(body_root)

	# --- ADULT PELVIS / HIPS (Tall athletic stance: pelvis at y = 0.96) ---
	pelvis_pivot = Node3D.new()
	pelvis_pivot.position = Vector3(0, 0.96, 0)
	body_root.add_child(pelvis_pivot)

	var pelvis_mesh := CylinderMesh.new()
	pelvis_mesh.top_radius = 0.23
	pelvis_mesh.bottom_radius = 0.21
	pelvis_mesh.height = 0.24
	_add_mesh(pelvis_pivot, pelvis_mesh, mat_pants, Vector3(0, -0.04, 0), Vector3.ZERO, Vector3(1.08, 1.0, 0.78))

	# Tactical utility belt + titanium buckle
	var belt := TorusMesh.new()
	belt.inner_radius = 0.21
	belt.outer_radius = 0.26
	_add_mesh(pelvis_pivot, belt, mat_leather, Vector3(0, 0.06, 0), Vector3.ZERO, Vector3(1.08, 1.25, 0.80))
	var buckle := BoxMesh.new()
	buckle.size = Vector3(0.11, 0.08, 0.05)
	_add_mesh(pelvis_pivot, buckle, mat_metal, Vector3(0, 0.06, 0.22))

	# Athletic Legs & Raptor Talons
	_build_leg(-0.15)
	_build_leg(0.15)

	# Sculpted Raptor Tail Feathers (long layered dark bronze fan)
	tail_pivot = Node3D.new()
	tail_pivot.position = Vector3(0, -0.08, -0.22)
	pelvis_pivot.add_child(tail_pivot)
	for i in range(-2, 3):
		var tf := CapsuleMesh.new()
		tf.radius = 0.042
		tf.height = 0.50 - abs(i) * 0.04
		_add_mesh(tail_pivot, tf, mat_plumage_dark if i % 2 == 0 else mat_plumage_bronze, Vector3(i * 0.055, -0.14, -0.12), Vector3(-28, i * 11, 0), Vector3(0.75, 1.0, 0.28))

	# --- HEROIC BROAD TORSO (V-tapered athletic chest + tactical jacket & shoulder plates) ---
	torso_pivot = Node3D.new()
	torso_pivot.position = Vector3(0, 0.08, 0)
	pelvis_pivot.add_child(torso_pivot)

	var waist := CylinderMesh.new()
	waist.top_radius = 0.30
	waist.bottom_radius = 0.22
	waist.height = 0.44
	_add_mesh(torso_pivot, waist, mat_jacket, Vector3(0, 0.22, 0), Vector3.ZERO, Vector3(1.12, 1.0, 0.78))

	var chest := SphereMesh.new()
	chest.radius = 0.34
	chest.height = 0.48
	_add_mesh(torso_pivot, chest, mat_jacket, Vector3(0, 0.48, 0.02), Vector3.ZERO, Vector3(1.18, 0.92, 0.80))

	# Armored tactical chest plates & high collar
	var plate := BoxMesh.new()
	plate.size = Vector3(0.36, 0.24, 0.14)
	_add_mesh(torso_pivot, plate, mat_armor, Vector3(0, 0.48, 0.22), Vector3(-10, 0, 0))
	var collar := CylinderMesh.new()
	collar.top_radius = 0.21
	collar.bottom_radius = 0.25
	collar.height = 0.16
	_add_mesh(torso_pivot, collar, mat_armor, Vector3(0, 0.68, -0.02), Vector3(8, 0, 0))

	# Tactical harness straps
	var strap := BoxMesh.new()
	strap.size = Vector3(0.055, 0.56, 0.04)
	_add_mesh(torso_pivot, strap, mat_leather, Vector3(-0.16, 0.38, 0.26), Vector3(-8, 0, -10))
	_add_mesh(torso_pivot, strap, mat_leather, Vector3(0.16, 0.38, 0.26), Vector3(-8, 0, 10))

	# Swept-back Realistic Eagle Wings (folded dramatically behind shoulders!)
	left_wing_back = _build_back_wing(-1.0)
	right_wing_back = _build_back_wing(1.0)

	# Muscular Humanoid Arms (Shoulder Armor -> Bicep -> Elbow -> Gauntlet Forearm -> Articulated Hand)
	_build_humanoid_arm(-1.0)
	_build_humanoid_arm(1.0)

	# --- STRONG NECK & REALISTIC SHARP EAGLE HEAD (Adult 1:7 proportion — sleek, fierce, NOT oversized!) ---
	neck_pivot = Node3D.new()
	neck_pivot.position = Vector3(0, 0.72, 0.02)
	torso_pivot.add_child(neck_pivot)

	var neck := CylinderMesh.new()
	neck.top_radius = 0.135
	neck.bottom_radius = 0.165
	neck.height = 0.22
	_add_mesh(neck_pivot, neck, mat_neck_silver, Vector3(0, 0.08, 0))

	# Swept-back sharp hackle feathers around neck (realistic eagle mane)
	for i in range(8):
		var a := float(i) / 8.0 * TAU
		var hackle := CylinderMesh.new()
		hackle.top_radius = 0.015
		hackle.bottom_radius = 0.055
		hackle.height = 0.22
		_add_mesh(neck_pivot, hackle, mat_head_white, Vector3(sin(a) * 0.15, 0.04, cos(a) * 0.14), Vector3(cos(a) * 145, rad_to_deg(a), -sin(a) * 145))

	head_pivot = Node3D.new()
	head_pivot.position = Vector3(0, 0.18, 0.03)
	neck_pivot.add_child(head_pivot)

	# Sleek aerodynamic raptor cranium (longer Z, narrower X — NOT a round baby ball!)
	var cranium := SphereMesh.new()
	cranium.radius = 0.20
	cranium.height = 0.36
	_add_mesh(head_pivot, cranium, mat_head_white, Vector3(0, 0.14, 0.0), Vector3(-6, 0, 0), Vector3(0.92, 0.90, 1.24))

	# Swept-back crest plumage
	for k in range(3):
		var crest := CylinderMesh.new()
		crest.top_radius = 0.01
		crest.bottom_radius = 0.055
		crest.height = 0.22
		_add_mesh(head_pivot, crest, mat_head_white, Vector3((k - 1) * 0.06, 0.22, -0.18), Vector3(-68, (k - 1) * 12, 0))

	# Sharp Piercing Raptor Eyes + Heavy Predatory Supraorbital Brow Ridge!
	_build_raptor_eye(-1.0)
	_build_raptor_eye(1.0)

	# Sculpted Hooked Raptor Beak (Sharp, fierce, golden-horn with dark tip + FFT jaw!)
	upper_beak_pivot = Node3D.new()
	upper_beak_pivot.position = Vector3(0, 0.13, 0.20)
	head_pivot.add_child(upper_beak_pivot)

	var cere := BoxMesh.new()
	cere.size = Vector3(0.11, 0.075, 0.10)
	_add_mesh(upper_beak_pivot, cere, mat_beak, Vector3(0, 0.01, 0.03), Vector3(8, 0, 0))

	var beak_bridge := CylinderMesh.new()
	beak_bridge.top_radius = 0.025
	beak_bridge.bottom_radius = 0.065
	beak_bridge.height = 0.17
	_add_mesh(upper_beak_pivot, beak_bridge, mat_beak, Vector3(0, 0.0, 0.11), Vector3(96, 0, 0), Vector3(0.82, 1.0, 0.95))

	var beak_hook := CylinderMesh.new()
	beak_hook.top_radius = 0.005
	beak_hook.bottom_radius = 0.036
	beak_hook.height = 0.11
	_add_mesh(upper_beak_pivot, beak_hook, mat_beak_tip, Vector3(0, -0.045, 0.195), Vector3(154, 0, 0))

	var mouth_cav := SphereMesh.new()
	mouth_cav.radius = 0.055
	mouth_cav.height = 0.08
	_add_mesh(head_pivot, mouth_cav, mat_mouth_in, Vector3(0, 0.09, 0.21), Vector3.ZERO, Vector3(0.90, 0.72, 1.15))

	lower_beak_pivot = Node3D.new()
	lower_beak_pivot.position = Vector3(0, 0.085, 0.18)
	head_pivot.add_child(lower_beak_pivot)

	var l_beak := CylinderMesh.new()
	l_beak.top_radius = 0.018
	l_beak.bottom_radius = 0.048
	l_beak.height = 0.15
	_add_mesh(lower_beak_pivot, l_beak, mat_beak, Vector3(0, -0.015, 0.08), Vector3(88, 0, 0), Vector3(0.78, 1.0, 0.65))

	# Sleek Tactical Titanium Visor / Aviator Goggles resting on brow
	for side in [-1.0, 1.0]:
		var g_frame := TorusMesh.new()
		g_frame.inner_radius = 0.048
		g_frame.outer_radius = 0.068
		_add_mesh(head_pivot, g_frame, mat_armor, Vector3(side * 0.082, 0.275, 0.17), Vector3(72, side * -18, 0))
		var g_lens := CylinderMesh.new()
		g_lens.top_radius = 0.048
		g_lens.bottom_radius = 0.048
		g_lens.height = 0.018
		_add_mesh(head_pivot, g_lens, mat_goggles_lens, Vector3(side * 0.082, 0.275, 0.175), Vector3(72, side * -18, 0))


func _build_back_wing(side: float) -> Node3D:
	var wing := Node3D.new()
	wing.position = Vector3(side * 0.20, 0.56, -0.22)
	torso_pivot.add_child(wing)
	# Swept-back majestic dark eagle primary feathers
	for i in range(6):
		var feather := CylinderMesh.new()
		feather.top_radius = 0.012
		feather.bottom_radius = 0.045
		feather.height = 0.72 - i * 0.06
		_add_mesh(
			wing,
			feather,
			mat_plumage_dark if i % 2 == 0 else mat_plumage_bronze,
			Vector3(side * (0.14 + i * 0.07), 0.16 - i * 0.11, -0.10 - i * 0.025),
			Vector3(16 + i * 4, side * -22, side * (-28 - i * 9)),
			Vector3(0.45, 1.0, 1.15)
		)
	return wing


func _build_humanoid_arm(side: float) -> void:
	var shoulder := Node3D.new()
	shoulder.position = Vector3(side * 0.39, 0.58, 0.0)
	torso_pivot.add_child(shoulder)

	# Armored tactical shoulder pauldron
	var pauldron := SphereMesh.new()
	pauldron.radius = 0.135
	pauldron.height = 0.22
	_add_mesh(shoulder, pauldron, mat_armor, Vector3(side * 0.03, 0.02, 0), Vector3(0, 0, side * -20), Vector3(1.1, 0.85, 1.05))

	# Upper Arm
	var upper := CapsuleMesh.new()
	upper.radius = 0.082
	upper.height = 0.38
	_add_mesh(shoulder, upper, mat_jacket, Vector3(side * 0.05, -0.18, 0), Vector3(0, 0, side * 8))

	# Elbow + Tactical Gauntlet Forearm
	var elbow := Node3D.new()
	elbow.position = Vector3(side * 0.08, -0.35, 0.0)
	shoulder.add_child(elbow)

	var forearm := CapsuleMesh.new()
	forearm.radius = 0.072
	forearm.height = 0.34
	_add_mesh(elbow, forearm, mat_plumage_bronze, Vector3(0, -0.16, 0.02))
	var bracer := CylinderMesh.new()
	bracer.top_radius = 0.078
	bracer.bottom_radius = 0.068
	bracer.height = 0.18
	_add_mesh(elbow, bracer, mat_armor, Vector3(0, -0.18, 0.02))

	# Articulated Taloned Hand
	var hand := Node3D.new()
	hand.position = Vector3(0, -0.34, 0.03)
	elbow.add_child(hand)

	var palm := BoxMesh.new()
	palm.size = Vector3(0.085, 0.11, 0.045)
	_add_mesh(hand, palm, mat_plumage_dark, Vector3(0, -0.04, 0))
	for f_idx in range(4):
		var finger := CapsuleMesh.new()
		finger.radius = 0.015
		finger.height = 0.10
		_add_mesh(hand, finger, mat_plumage_dark, Vector3(side * (f_idx - 1.5) * 0.022, -0.11, 0.01), Vector3(-12, 0, 0))

	if side < 0:
		left_shoulder = shoulder; left_elbow = elbow; left_hand = hand
	else:
		right_shoulder = shoulder; right_elbow = elbow; right_hand = hand


func _build_leg(x_offset: float) -> void:
	var leg := Node3D.new()
	leg.position = Vector3(x_offset, -0.12, 0)
	pelvis_pivot.add_child(leg)

	var thigh := CapsuleMesh.new()
	thigh.radius = 0.105
	thigh.height = 0.44
	_add_mesh(leg, thigh, mat_pants, Vector3(0, -0.22, 0))

	var knee_pad := BoxMesh.new()
	knee_pad.size = Vector3(0.11, 0.11, 0.08)
	_add_mesh(leg, knee_pad, mat_armor, Vector3(0, -0.44, 0.07))

	var shin := CylinderMesh.new()
	shin.top_radius = 0.072
	shin.bottom_radius = 0.058
	shin.height = 0.36
	_add_mesh(leg, shin, mat_beak, Vector3(0, -0.64, 0))

	for angle in [-24.0, 0.0, 24.0]:
		var toe := CapsuleMesh.new()
		toe.radius = 0.036
		toe.height = 0.22
		var rad := deg_to_rad(angle)
		_add_mesh(leg, toe, mat_beak, Vector3(sin(rad) * 0.085, -0.82, cos(rad) * 0.11), Vector3(90, angle, 0))
		var claw := CylinderMesh.new()
		claw.top_radius = 0.004
		claw.bottom_radius = 0.022
		claw.height = 0.075
		_add_mesh(leg, claw, mat_beak_tip, Vector3(sin(rad) * 0.135, -0.83, cos(rad) * 0.21), Vector3(112, angle, 0))


func _build_raptor_eye(side: float) -> void:
	var pivot := Node3D.new()
	pivot.position = Vector3(side * 0.105, 0.165, 0.155)
	pivot.rotation_degrees = Vector3(0, side * 14, 0)
	head_pivot.add_child(pivot)

	# Sharp Golden-Amber Iris + Fierce Pupil (not huge baby anime eyes!)
	var iris := SphereMesh.new()
	iris.radius = 0.036
	iris.height = 0.068
	_add_mesh(pivot, iris, mat_eye_amber, Vector3.ZERO, Vector3.ZERO, Vector3(1.0, 0.88, 0.65))

	var pupil := Node3D.new()
	pupil.position = Vector3(0, 0, 0.020)
	pivot.add_child(pupil)
	var core := SphereMesh.new()
	core.radius = 0.019
	core.height = 0.038
	_add_mesh(pupil, core, mat_eye_pupil, Vector3.ZERO, Vector3.ZERO, Vector3(1.0, 0.92, 0.45))

	# Upper eyelid
	var lid_mesh := SphereMesh.new()
	lid_mesh.radius = 0.042
	lid_mesh.height = 0.078
	var lid := _add_mesh(pivot, lid_mesh, mat_eyelid, Vector3(0, 0.032, 0.005), Vector3.ZERO, Vector3(1.05, 0.16, 0.82))

	# Prominent Fierce Supraorbital Eagle Brow Ridge!
	var brow_mesh := BoxMesh.new()
	brow_mesh.size = Vector3(0.095, 0.026, 0.065)
	var brow := _add_mesh(head_pivot, brow_mesh, mat_head_white, Vector3(side * 0.105, 0.205, 0.175), Vector3(8, side * 12, side * 14))

	if side < 0:
		left_pupil = pupil; left_lid_top = lid; left_brow = brow
	else:
		right_pupil = pupil; right_lid_top = lid; right_brow = brow


func set_ai_state(state: AIState) -> void:
	ai_state = state
	match state:
		AIState.SLEEPING:
			expression = "sleepy"
			_set_ring_color(Color(0.20, 0.35, 0.62, 0.35), 0.7)
		AIState.IDLE:
			expression = "focused"
			_set_ring_color(Color(0.22, 0.75, 0.95, 0.55), 1.2)
		AIState.LISTENING:
			expression = "curious"
			_set_ring_color(Color(0.15, 0.85, 1.0, 0.82), 1.9)
		AIState.THINKING:
			expression = "thinking"
			_set_ring_color(Color(0.62, 0.48, 1.0, 0.75), 1.7)
		AIState.SPEAKING:
			if expression == "sleepy":
				expression = "focused"
			_set_ring_color(Color(0.95, 0.68, 0.18, 0.88), 2.1)


func set_expression(expr: String) -> void:
	if not expr.is_empty():
		expression = expr.to_lower()


func trigger_gesture(gest: String, duration: float = 2.0) -> void:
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
	if colors.has("hoodie") and mat_jacket:
		mat_jacket.albedo_color = Color(str(colors["hoodie"])).darkened(0.45)
	if colors.has("gogglesLens") and mat_goggles_lens:
		mat_goggles_lens.albedo_color = Color(str(colors["gogglesLens"]))


func _set_ring_color(col: Color, energy: float) -> void:
	if mat_ring:
		mat_ring.albedo_color = col
		mat_ring.emission = Color(col.r, col.g, col.b)
		mat_ring.emission_energy_multiplier = energy


func _process(delta: float) -> void:
	_t += delta
	smoothed_amp = lerpf(smoothed_amp, speech_amp, clampf(delta * 16.0, 0.0, 1.0))

	if gesture_timer > 0.0:
		gesture_timer = maxf(0.0, gesture_timer - delta)
		if gesture_timer == 0.0:
			gesture = "none"

	_animate_commanding_body(delta)
	_animate_head_and_beak(delta)
	_animate_secondary(delta)

	if halo_ring and halo_ring.visible:
		halo_ring.rotation.y += delta * (0.7 if ai_state == AIState.SPEAKING else 0.25)


func _animate_commanding_body(delta: float) -> void:
	var breath := sin(_t * (1.1 if ai_state == AIState.SLEEPING else 1.8))
	var vocal := maxf(_sm_low * 0.8 + _sm_mid * 0.4, smoothed_amp)

	# Commanding Adult Heroic Stance (calm, grounded, powerful — no bouncy cartoon squash!)
	var body_y := breath * 0.014
	var pelvis_x := sin(_t * 0.6) * 0.018
	var torso_pitch := 0.0
	var torso_roll := sin(_t * 0.6) * 0.02

	var ls_x := -0.06; var ls_z := -0.14; var le_x := -0.24; var le_z := 0.16
	var rs_x := -0.06; var rs_z := 0.14; var re_x := -0.24; var re_z := -0.16
	var wing_spread := 0.0

	match ai_state:
		AIState.SLEEPING:
			torso_pitch = 0.14
			ls_z = -0.08; rs_z = 0.08
		AIState.LISTENING:
			torso_pitch = -0.03
			# Confident crossed/ready posture
			ls_x = -0.14; ls_z = -0.20; le_x = -0.45; le_z = 0.30
			rs_x = -0.14; rs_z = 0.20; re_x = -0.45; re_z = -0.30
		AIState.THINKING:
			rs_x = -0.78; rs_z = 0.12; re_x = -1.25; re_z = -0.52
			ls_x = -0.38; ls_z = -0.10; le_x = -0.82; le_z = 0.75
		AIState.SPEAKING:
			# Measured, authoritative humanoid hand gestures while speaking
			torso_pitch = -0.03 - vocal * 0.035
			torso_roll = sin(_t * 1.8) * (0.025 + vocal * 0.04)
			var g_l := sin(_t * 2.8) * (0.18 + vocal * 0.32)
			var g_r := cos(_t * 2.4) * (0.20 + vocal * 0.36)
			ls_x = -0.35 - vocal * 0.20 + g_l * 0.35; ls_z = -0.22 - absf(g_l) * 0.22
			le_x = -0.78 - vocal * 0.24; le_z = 0.18
			rs_x = -0.38 - vocal * 0.22 + g_r * 0.35; rs_z = 0.22 + absf(g_r) * 0.22
			re_x = -0.82 - vocal * 0.26; re_z = -0.18
			wing_spread = vocal * 0.18

	match gesture:
		"welcome", "wave":
			ls_x = -0.35; ls_z = -0.85; le_x = -0.35; le_z = 0.0
			rs_x = -0.35; rs_z = 0.85; re_x = -0.35; re_z = 0.0
			wing_spread = 0.35
		"pointing":
			rs_x = -0.95; rs_z = 0.18; re_x = -0.22; re_z = 0.0
			ls_x = -0.12; ls_z = -0.24; le_x = -0.45; le_z = 0.45
		"thinking":
			rs_x = -0.78; rs_z = 0.12; re_x = -1.25; re_z = -0.52
			ls_x = -0.38; ls_z = -0.10; le_x = -0.82; le_z = 0.75
		"thumbs_up":
			rs_x = -0.82; rs_z = 0.16; re_x = -0.65; re_z = -0.10
		"celebrate":
			wing_spread = 0.55
			ls_x = -0.45; ls_z = -1.1; rs_x = -0.45; rs_z = 1.1
		"bow":
			torso_pitch = 0.28

	var k := clampf(delta * 7.5, 0.0, 1.0)
	body_root.position.y = lerpf(body_root.position.y, body_y, k)
	pelvis_pivot.position.x = lerpf(pelvis_pivot.position.x, pelvis_x, k)
	torso_pivot.rotation.x = lerpf(torso_pivot.rotation.x, torso_pitch, k)
	torso_pivot.rotation.z = lerpf(torso_pivot.rotation.z, torso_roll, k)

	left_shoulder.rotation.x = lerpf(left_shoulder.rotation.x, ls_x, k)
	left_shoulder.rotation.z = lerpf(left_shoulder.rotation.z, ls_z, k)
	left_elbow.rotation.x = lerpf(left_elbow.rotation.x, le_x, k)
	left_elbow.rotation.z = lerpf(left_elbow.rotation.z, le_z, k)

	right_shoulder.rotation.x = lerpf(right_shoulder.rotation.x, rs_x, k)
	right_shoulder.rotation.z = lerpf(right_shoulder.rotation.z, rs_z, k)
	right_elbow.rotation.x = lerpf(right_elbow.rotation.x, re_x, k)
	right_elbow.rotation.z = lerpf(right_elbow.rotation.z, re_z, k)

	if left_wing_back and right_wing_back:
		left_wing_back.rotation.z = lerpf(left_wing_back.rotation.z, -wing_spread - breath * 0.03, k)
		right_wing_back.rotation.z = lerpf(right_wing_back.rotation.z, wing_spread + breath * 0.03, k)


func _animate_head_and_beak(delta: float) -> void:
	var target_yaw := sin(_t * 0.55) * 0.12
	var target_pitch := 0.0
	var target_roll := 0.0

	match ai_state:
		AIState.SLEEPING:
			target_yaw = 0.0; target_pitch = 0.24; target_roll = 0.05
		AIState.LISTENING:
			target_yaw = sin(_t * 0.7) * 0.08; target_pitch = -0.04; target_roll = 0.08
		AIState.THINKING:
			target_yaw = -0.16; target_pitch = -0.12; target_roll = -0.10
		AIState.SPEAKING:
			target_yaw = sin(_t * 1.4) * (0.14 + _sm_mid * 0.08)
			target_pitch = -0.02 + sin(_t * 4.2) * _sm_low * 0.08
			target_roll = sin(_t * 1.2) * 0.06

	if gesture == "nod":
		target_pitch += sin(_t * 10.0) * 0.16
	elif gesture == "tilt_head":
		target_roll = 0.18

	var k := clampf(delta * 8.5, 0.0, 1.0)
	head_pivot.rotation.y = lerpf(head_pivot.rotation.y, target_yaw, k)
	head_pivot.rotation.x = lerpf(head_pivot.rotation.x, target_pitch, k)
	head_pivot.rotation.z = lerpf(head_pivot.rotation.z, target_roll, k)

	# Smooth Regular FFT-Driven Raptor Beak Lip-Sync
	var fk := clampf(delta * 20.0, 0.0, 1.0)
	_sm_low = lerpf(_sm_low, fft_low, fk)
	_sm_mid = lerpf(_sm_mid, fft_mid, fk)
	_sm_high = lerpf(_sm_high, fft_high, fk)

	var mouth_open := 0.0
	if ai_state == AIState.SPEAKING:
		mouth_open = clampf(maxf(_sm_low * 0.85 + _sm_mid * 0.42, smoothed_amp * 1.25), 0.0, 1.0)
	lower_beak_pivot.rotation.x = lerpf(lower_beak_pivot.rotation.x, mouth_open * 0.65, clampf(delta * 22.0, 0.0, 1.0))
	upper_beak_pivot.rotation.x = lerpf(upper_beak_pivot.rotation.x, -(mouth_open * 0.10 + _sm_high * 0.07), clampf(delta * 22.0, 0.0, 1.0))

	# Predatory Eyelids & Saccades
	_blink_timer -= delta
	if _blink_timer <= 0.0:
		_blink_phase = 1.0
		_blink_timer = randf_range(2.6, 5.2)
	if _blink_phase > 0.0:
		_blink_phase = maxf(0.0, _blink_phase - delta * 8.0)

	var lid := 0.90 if ai_state == AIState.SLEEPING else sin(_blink_phase * PI) * 0.90
	left_lid_top.scale.y = lerpf(left_lid_top.scale.y, lerpf(0.16, 0.96, lid), clampf(delta * 18.0, 0.0, 1.0))
	right_lid_top.scale.y = lerpf(right_lid_top.scale.y, lerpf(0.16, 0.96, lid), clampf(delta * 18.0, 0.0, 1.0))

	_saccade_timer -= delta
	if _saccade_timer <= 0.0:
		_saccade_timer = randf_range(1.1, 2.8)
		_saccade_target = Vector2(randf_range(-0.008, 0.008), randf_range(-0.005, 0.006))
	_saccade_current = _saccade_current.lerp(_saccade_target, clampf(delta * 14.0, 0.0, 1.0))
	left_pupil.position.x = _saccade_current.x
	left_pupil.position.y = _saccade_current.y
	right_pupil.position.x = _saccade_current.x
	right_pupil.position.y = _saccade_current.y


func _animate_secondary(delta: float) -> void:
	var dt := minf(delta, 0.05)
	var body_y_vel := (body_root.position.y - _prev_body_y) / maxf(dt, 0.001)
	_prev_body_y = body_root.position.y
	var target_tail := clampf(body_y_vel * 0.45 + _sm_low * 0.14, -0.24, 0.24)
	_tail_vel += ((target_tail - _tail_pos) * 28.0 - _tail_vel * 6.0) * dt
	_tail_pos += _tail_vel * dt
	tail_pivot.rotation.x = _tail_pos
