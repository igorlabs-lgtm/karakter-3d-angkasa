class_name AngkasaRig
extends Node3D

## Pixar-Stylized Humanoid 3D Rig for ANGKASA (Ref: Lembar_Model_Karakter_Burung_Angkasa.png)
## Full Humanoid Hierarchy:
## - Pelvis/Hips (weight shift) -> Torso/Chest -> Neck -> Head (scalloped ruff, aviator hat, goggles, articulated beak+tongue)
## - Shoulder_L/R (short hoodie sleeve) -> UpperArm_L/R -> Forearm/Elbow_L/R -> Feathered Hand_L/R (thumb + fingers)
## - Hip_L/R -> Shorts Cuff + Feathered Thigh -> Orange Shin -> 3-Toed Eagle Foot with dark claws
## Humanoid Gestures: idle_hips, welcome, pointing, thinking, thumbs_up, talking, celebrate, bow, sleepy
## Driven by real-time Audio FFT (Low/Mid/High) for smooth, regular mouth lip-sync.

enum AIState {
	SLEEPING,
	IDLE,
	LISTENING,
	THINKING,
	SPEAKING,
}

# Pixar-style warm PBR materials
var mat_cream: StandardMaterial3D
var mat_chest: StandardMaterial3D
var mat_feather: StandardMaterial3D
var mat_feather_dark: StandardMaterial3D
var mat_beak: StandardMaterial3D
var mat_beak_tip: StandardMaterial3D
var mat_mouth_in: StandardMaterial3D
var mat_tongue: StandardMaterial3D
var mat_hoodie: StandardMaterial3D
var mat_hat: StandardMaterial3D
var mat_shorts: StandardMaterial3D
var mat_leather: StandardMaterial3D
var mat_suspender: StandardMaterial3D
var mat_goggles_lens: StandardMaterial3D
var mat_brass: StandardMaterial3D
var mat_eye_iris: StandardMaterial3D
var mat_eye_pupil: StandardMaterial3D
var mat_sclera: StandardMaterial3D
var mat_eyelid: StandardMaterial3D
var mat_brow: StandardMaterial3D
var mat_ring: StandardMaterial3D

# Humanoid skeletal pivots
var body_root: Node3D
var pelvis_pivot: Node3D
var torso_pivot: Node3D
var head_pivot: Node3D
var upper_beak_pivot: Node3D
var lower_beak_pivot: Node3D
var left_shoulder: Node3D
var left_elbow: Node3D
var left_hand: Node3D
var right_shoulder: Node3D
var right_elbow: Node3D
var right_hand: Node3D
var left_leg_pivot: Node3D
var right_leg_pivot: Node3D
var left_ear_flap: Node3D
var right_ear_flap: Node3D
var tail_pivot: Node3D
var left_pupil: Node3D
var right_pupil: Node3D
var left_lid_top: MeshInstance3D
var right_lid_top: MeshInstance3D
var left_brow: MeshInstance3D
var right_brow: MeshInstance3D
var halo_ring: MeshInstance3D

# Live animation & FFT state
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

# Secondary spring physics & eye motion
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
	# Sampled directly from Lembar_Model_Karakter_Burung_Angkasa.png
	mat_cream = _make_pbr(Color("#F7EFE6"), 0.58, 0.0, 0.50)
	mat_chest = _make_pbr(Color("#FDF6EE"), 0.60, 0.0, 0.48)
	mat_feather = _make_pbr(Color("#8A461A"), 0.54, 0.0, 0.52)
	mat_feather_dark = _make_pbr(Color("#69320F"), 0.52, 0.0, 0.48)
	mat_beak = _make_pbr(Color("#FF990A"), 0.30, 0.04, 0.42)
	mat_beak_tip = _make_pbr(Color("#D86304"), 0.28, 0.05, 0.36)
	mat_mouth_in = _make_pbr(Color("#4E120C"), 0.70, 0.0, 0.05)
	mat_tongue = _make_pbr(Color("#E85D4A"), 0.42, 0.0, 0.15)
	mat_hoodie = _make_pbr(Color("#84B22C"), 0.70, 0.0, 0.42)
	mat_hat = _make_pbr(Color("#73682E"), 0.62, 0.02, 0.46)
	mat_shorts = _make_pbr(Color("#C9A672"), 0.72, 0.0, 0.36)
	mat_leather = _make_pbr(Color("#4E2A12"), 0.44, 0.08, 0.35)
	mat_suspender = _make_pbr(Color("#3F5A20"), 0.66, 0.0, 0.36)
	mat_goggles_lens = _make_pbr(Color("#363D48"), 0.12, 0.58, 0.78)
	mat_goggles_lens.emission_enabled = true
	mat_goggles_lens.emission = Color("#5898C8")
	mat_goggles_lens.emission_energy_multiplier = 0.22
	mat_brass = _make_pbr(Color("#E6B852"), 0.22, 0.80, 0.40)
	mat_eye_iris = _make_pbr(Color("#4F250D"), 0.10, 0.05, 0.25)
	mat_eye_pupil = _make_pbr(Color("#120D0B"), 0.06, 0.10, 0.15)
	mat_sclera = _make_pbr(Color("#FFFFFF"), 0.18, 0.0, 0.25)
	mat_eyelid = _make_pbr(Color("#EFE3D6"), 0.60, 0.0, 0.42)
	mat_brow = _make_pbr(Color("#4A2913"), 0.58, 0.0, 0.30)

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
	m.rim_enabled = true
	m.rim = rim
	m.rim_tint = 0.34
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
	var torus := TorusMesh.new()
	torus.inner_radius = 0.56
	torus.outer_radius = 0.62
	torus.rings = 48
	torus.ring_segments = 16
	halo_ring = _add_mesh(self, torus, mat_ring, Vector3(0, 0.02, 0))

	body_root = Node3D.new()
	body_root.name = "BodyRoot"
	add_child(body_root)

	# --- PELVIS / HIPS ---
	pelvis_pivot = Node3D.new()
	pelvis_pivot.name = "PelvisPivot"
	pelvis_pivot.position = Vector3(0, 0.58, 0)
	body_root.add_child(pelvis_pivot)

	# Cuffed Khaki Cargo Shorts (matching Front/Back reference)
	var shorts_core := CylinderMesh.new()
	shorts_core.top_radius = 0.33
	shorts_core.bottom_radius = 0.36
	shorts_core.height = 0.26
	_add_mesh(pelvis_pivot, shorts_core, mat_shorts, Vector3(0, -0.05, 0), Vector3.ZERO, Vector3(1.04, 1.0, 0.90))

	# Leather Belt + Belt Loops + Brass Buckle
	var belt := TorusMesh.new()
	belt.inner_radius = 0.30
	belt.outer_radius = 0.36
	_add_mesh(pelvis_pivot, belt, mat_leather, Vector3(0, 0.06, 0), Vector3.ZERO, Vector3(1.06, 1.30, 0.92))
	var buckle := BoxMesh.new()
	buckle.size = Vector3(0.14, 0.11, 0.06)
	_add_mesh(pelvis_pivot, buckle, mat_brass, Vector3(0, 0.06, 0.34))

	# Legs with Shorts Cuffs + Brown Feathered Thighs + Orange Eagle Feet
	left_leg_pivot = _build_leg(-0.18, "LeftLeg")
	right_leg_pivot = _build_leg(0.18, "RightLeg")

	# White Tail Feathers poking out from back of shorts
	tail_pivot = Node3D.new()
	tail_pivot.name = "TailPivot"
	tail_pivot.position = Vector3(0, -0.06, -0.32)
	pelvis_pivot.add_child(tail_pivot)
	for i in range(-2, 3):
		var tf := CapsuleMesh.new()
		tf.radius = 0.055
		tf.height = 0.34 - abs(i) * 0.03
		_add_mesh(tail_pivot, tf, mat_chest, Vector3(i * 0.068, -0.05, -0.10), Vector3(-52, i * 15, 0), Vector3(0.88, 1.0, 0.38))

	# --- TORSO (Bright Lime-Olive Hoodie + V-neck + Back Hood + X-Suspenders) ---
	torso_pivot = Node3D.new()
	torso_pivot.name = "TorsoPivot"
	torso_pivot.position = Vector3(0, 0.08, 0)
	pelvis_pivot.add_child(torso_pivot)

	var hoodie := SphereMesh.new()
	hoodie.radius = 0.40
	hoodie.height = 0.74
	_add_mesh(torso_pivot, hoodie, mat_hoodie, Vector3(0, 0.28, 0), Vector3.ZERO, Vector3(1.04, 1.02, 0.88))

	# V-neck chest opening & folded hood at back
	var vneck := SphereMesh.new()
	vneck.radius = 0.20
	vneck.height = 0.34
	_add_mesh(torso_pivot, vneck, mat_chest, Vector3(0, 0.48, 0.24), Vector3(14, 0, 0), Vector3(0.80, 0.90, 0.50))

	var back_hood := SphereMesh.new()
	back_hood.radius = 0.24
	back_hood.height = 0.30
	_add_mesh(torso_pivot, back_hood, mat_hoodie, Vector3(0, 0.52, -0.32), Vector3(-18, 0, 0), Vector3(1.18, 0.82, 0.68))

	# Dark Olive Suspenders (Vertical front straps + Brass clips + X-Cross back!)
	var strap_f := BoxMesh.new()
	strap_f.size = Vector3(0.062, 0.54, 0.05)
	_add_mesh(torso_pivot, strap_f, mat_suspender, Vector3(-0.18, 0.28, 0.29), Vector3(-8, 0, -4))
	_add_mesh(torso_pivot, strap_f, mat_suspender, Vector3(0.18, 0.28, 0.29), Vector3(-8, 0, 4))
	var clip := BoxMesh.new()
	clip.size = Vector3(0.075, 0.055, 0.06)
	_add_mesh(torso_pivot, clip, mat_brass, Vector3(-0.18, 0.03, 0.32))
	_add_mesh(torso_pivot, clip, mat_brass, Vector3(0.18, 0.03, 0.32))

	# Back X-cross suspenders
	var strap_b := BoxMesh.new()
	strap_b.size = Vector3(0.062, 0.62, 0.05)
	_add_mesh(torso_pivot, strap_b, mat_suspender, Vector3(0, 0.28, -0.30), Vector3(6, 0, 36))
	_add_mesh(torso_pivot, strap_b, mat_suspender, Vector3(0, 0.28, -0.30), Vector3(6, 0, -36))

	# --- HUMANOID FEATHERED ARMS (Short Hoodie Sleeve -> UpperArm -> Elbow -> Feathered Hand!) ---
	_build_humanoid_arm(-1.0)
	_build_humanoid_arm(1.0)

	# --- HEAD (Fluffy Scalloped Neck Ruff + Warm Eagle Head + Aviator Hat + Goggles + Expressive Beak) ---
	head_pivot = Node3D.new()
	head_pivot.name = "HeadPivot"
	head_pivot.position = Vector3(0, 0.66, 0.02)
	torso_pivot.add_child(head_pivot)

	# Iconic Scalloped White Feather Neck Ruff (ring of 10 overlapping fluffy tufts)
	for i in range(10):
		var ang := float(i) / 10.0 * TAU
		var tuft := SphereMesh.new()
		tuft.radius = 0.145
		tuft.height = 0.24
		_add_mesh(
			head_pivot,
			tuft,
			mat_cream,
			Vector3(sin(ang) * 0.29, 0.05, cos(ang) * 0.27),
			Vector3(cos(ang) * 18, rad_to_deg(ang), -sin(ang) * 18),
			Vector3(0.95, 1.12, 0.85)
		)

	# Main Eagle Head + Fluffy Cheeks
	var head_sphere := SphereMesh.new()
	head_sphere.radius = 0.44
	head_sphere.height = 0.84
	_add_mesh(head_pivot, head_sphere, mat_cream, Vector3(0, 0.40, 0), Vector3.ZERO, Vector3(1.05, 0.96, 0.98))

	var cheek := SphereMesh.new()
	cheek.radius = 0.17
	cheek.height = 0.25
	_add_mesh(head_pivot, cheek, mat_cream, Vector3(-0.34, 0.28, 0.16), Vector3(0, 0, 16), Vector3(1.12, 0.86, 0.90))
	_add_mesh(head_pivot, cheek, mat_cream, Vector3(0.34, 0.28, 0.16), Vector3(0, 0, -16), Vector3(1.12, 0.86, 0.90))

	# Expressive Pixar Eyes (Sclera + Warm Brown Iris + Dark Pupil + Double Catchlights + Eyelids + Brows)
	_build_eye(-1.0)
	_build_eye(1.0)

	# Articulated Smiling Eagle Beak (Upper Hooked Beak + Dark Cavity + Tongue + Lower Jaw)
	upper_beak_pivot = Node3D.new()
	upper_beak_pivot.position = Vector3(0, 0.32, 0.40)
	head_pivot.add_child(upper_beak_pivot)

	var u_beak := PrismMesh.new()
	u_beak.size = Vector3(0.26, 0.17, 0.28)
	_add_mesh(upper_beak_pivot, u_beak, mat_beak, Vector3(0, 0.02, 0.08), Vector3(12, 0, 0), Vector3(0.96, 0.86, 1.0))
	var u_hook := CylinderMesh.new()
	u_hook.top_radius = 0.012
	u_hook.bottom_radius = 0.082
	u_hook.height = 0.15
	_add_mesh(upper_beak_pivot, u_hook, mat_beak_tip, Vector3(0, -0.025, 0.21), Vector3(136, 0, 0))

	var mouth_cav := SphereMesh.new()
	mouth_cav.radius = 0.095
	mouth_cav.height = 0.14
	_add_mesh(head_pivot, mouth_cav, mat_mouth_in, Vector3(0, 0.26, 0.42), Vector3.ZERO, Vector3(1.05, 0.78, 0.85))

	lower_beak_pivot = Node3D.new()
	lower_beak_pivot.position = Vector3(0, 0.25, 0.37)
	head_pivot.add_child(lower_beak_pivot)

	var l_beak := SphereMesh.new()
	l_beak.radius = 0.11
	l_beak.height = 0.14
	_add_mesh(lower_beak_pivot, l_beak, mat_beak, Vector3(0, -0.02, 0.10), Vector3.ZERO, Vector3(1.08, 0.60, 1.42))
	var tongue := SphereMesh.new()
	tongue.radius = 0.062
	tongue.height = 0.075
	_add_mesh(lower_beak_pivot, tongue, mat_tongue, Vector3(0, 0.018, 0.095), Vector3.ZERO, Vector3(1.0, 0.6, 1.2))

	# Aviator Helmet + Back Leather Strap + Brass Rivets + Goggles + Ear-Flaps
	var hat_dome := SphereMesh.new()
	hat_dome.radius = 0.47
	hat_dome.height = 0.58
	_add_mesh(head_pivot, hat_dome, mat_hat, Vector3(0, 0.58, -0.02), Vector3(-12, 0, 0), Vector3(1.07, 0.84, 1.04))

	var hat_strap := TorusMesh.new()
	hat_strap.inner_radius = 0.40
	hat_strap.outer_radius = 0.475
	_add_mesh(head_pivot, hat_strap, mat_leather, Vector3(0, 0.56, 0.01), Vector3(-14, 0, 0), Vector3(1.05, 0.75, 1.03))

	# Brass keeper clip at back of hat strap
	var strap_keeper := BoxMesh.new()
	strap_keeper.size = Vector3(0.11, 0.10, 0.06)
	_add_mesh(head_pivot, strap_keeper, mat_brass, Vector3(0, 0.49, -0.45))

	for side in [-1.0, 1.0]:
		var frame := TorusMesh.new()
		frame.inner_radius = 0.098
		frame.outer_radius = 0.140
		_add_mesh(head_pivot, frame, mat_leather, Vector3(side * 0.165, 0.64, 0.41), Vector3(72, side * -16, 0))
		var brass_rim := TorusMesh.new()
		brass_rim.inner_radius = 0.090
		brass_rim.outer_radius = 0.112
		_add_mesh(head_pivot, brass_rim, mat_brass, Vector3(side * 0.165, 0.64, 0.425), Vector3(72, side * -16, 0))
		var lens := CylinderMesh.new()
		lens.top_radius = 0.094
		lens.bottom_radius = 0.094
		lens.height = 0.032
		_add_mesh(head_pivot, lens, mat_goggles_lens, Vector3(side * 0.165, 0.64, 0.42), Vector3(72, side * -16, 0))

	left_ear_flap = Node3D.new()
	left_ear_flap.position = Vector3(-0.45, 0.50, -0.02)
	head_pivot.add_child(left_ear_flap)
	var flap := CapsuleMesh.new()
	flap.radius = 0.075
	flap.height = 0.28
	_add_mesh(left_ear_flap, flap, mat_hat, Vector3(-0.02, -0.12, 0), Vector3(0, 0, -14), Vector3(0.58, 1.0, 1.06))
	var rivet := CylinderMesh.new()
	rivet.top_radius = 0.032
	rivet.bottom_radius = 0.032
	rivet.height = 0.04
	_add_mesh(left_ear_flap, rivet, mat_brass, Vector3(-0.05, -0.02, 0), Vector3(0, 0, 90))

	right_ear_flap = Node3D.new()
	right_ear_flap.position = Vector3(0.45, 0.50, -0.02)
	head_pivot.add_child(right_ear_flap)
	_add_mesh(right_ear_flap, flap, mat_hat, Vector3(0.02, -0.12, 0), Vector3(0, 0, 14), Vector3(0.58, 1.0, 1.06))
	_add_mesh(right_ear_flap, rivet, mat_brass, Vector3(0.05, -0.02, 0), Vector3(0, 0, 90))


func _build_humanoid_arm(side: float) -> void:
	var shoulder := Node3D.new()
	shoulder.name = "LeftShoulder" if side < 0 else "RightShoulder"
	shoulder.position = Vector3(side * 0.38, 0.52, 0.0)
	torso_pivot.add_child(shoulder)

	# Short Green Hoodie Sleeve (matching reference sheet!)
	var sleeve := CylinderMesh.new()
	sleeve.top_radius = 0.145
	sleeve.bottom_radius = 0.165
	sleeve.height = 0.24
	_add_mesh(shoulder, sleeve, mat_hoodie, Vector3(side * 0.10, -0.07, 0), Vector3(0, 0, side * 38))

	# Upper Feathered Arm (layered overlapping feather scales)
	var upper_arm := CapsuleMesh.new()
	upper_arm.radius = 0.115
	upper_arm.height = 0.34
	_add_mesh(shoulder, upper_arm, mat_feather, Vector3(side * 0.18, -0.22, 0), Vector3(0, 0, side * 22))
	for j in range(3):
		var scale_f := SphereMesh.new()
		scale_f.radius = 0.085
		scale_f.height = 0.16
		_add_mesh(shoulder, scale_f, mat_feather if j % 2 == 0 else mat_feather_dark, Vector3(side * (0.21 + j * 0.02), -0.18 - j * 0.06, -0.02 + j * 0.02), Vector3(0, 0, side * 24))

	# Elbow / Forearm Pivot (enables true humanoid bends: hands-on-hips, thinking, thumbs-up, pointing!)
	var elbow := Node3D.new()
	elbow.name = "LeftElbow" if side < 0 else "RightElbow"
	elbow.position = Vector3(side * 0.24, -0.34, 0.02)
	shoulder.add_child(elbow)

	var forearm := CapsuleMesh.new()
	forearm.radius = 0.105
	forearm.height = 0.30
	_add_mesh(elbow, forearm, mat_feather, Vector3(0, -0.13, 0.03), Vector3(-10, 0, 0))

	# Articulated Feathered Humanoid Hand (Palm + 4 Feathered Fingers + Thumb!)
	var hand := Node3D.new()
	hand.name = "LeftHand" if side < 0 else "RightHand"
	hand.position = Vector3(0, -0.26, 0.05)
	elbow.add_child(hand)

	var palm := SphereMesh.new()
	palm.radius = 0.092
	palm.height = 0.16
	_add_mesh(hand, palm, mat_feather, Vector3(0, -0.04, 0.02), Vector3.ZERO, Vector3(0.85, 1.0, 0.65))

	# 4 feathered fingers
	for f_idx in range(4):
		var finger := CapsuleMesh.new()
		finger.radius = 0.030
		finger.height = 0.15 - abs(f_idx - 1.5) * 0.015
		_add_mesh(
			hand,
			finger,
			mat_feather_dark if f_idx >= 2 else mat_feather,
			Vector3(side * (f_idx - 1.5) * 0.038, -0.12, 0.025),
			Vector3(-8, 0, side * (f_idx - 1.5) * -10)
		)
	# Feathered thumb
	var thumb := CapsuleMesh.new()
	thumb.radius = 0.032
	thumb.height = 0.12
	_add_mesh(hand, thumb, mat_feather, Vector3(-side * 0.085, -0.05, 0.04), Vector3(0, 0, side * 42))

	if side < 0:
		left_shoulder = shoulder
		left_elbow = elbow
		left_hand = hand
	else:
		right_shoulder = shoulder
		right_elbow = elbow
		right_hand = hand


func _build_leg(x_offset: float, leg_name: String) -> Node3D:
	var leg := Node3D.new()
	leg.name = leg_name
	leg.position = Vector3(x_offset, -0.16, 0)
	pelvis_pivot.add_child(leg)

	# Rolled Khaki Short Cuff
	var cuff := CylinderMesh.new()
	cuff.top_radius = 0.165
	cuff.bottom_radius = 0.175
	cuff.height = 0.17
	_add_mesh(leg, cuff, mat_shorts, Vector3(0, -0.05, 0))

	# Brown Feathered Thigh peeking under shorts cuff
	var thigh := CylinderMesh.new()
	thigh.top_radius = 0.115
	thigh.bottom_radius = 0.095
	thigh.height = 0.12
	_add_mesh(leg, thigh, mat_feather, Vector3(0, -0.16, 0))

	# Sturdy Orange Ankle & 3-Toed Sculpted Eagle Foot
	var shin := CylinderMesh.new()
	shin.top_radius = 0.072
	shin.bottom_radius = 0.062
	shin.height = 0.22
	_add_mesh(leg, shin, mat_beak, Vector3(0, -0.29, 0))

	for angle in [-26.0, 0.0, 26.0]:
		var toe := CapsuleMesh.new()
		toe.radius = 0.046
		toe.height = 0.21
		var rad := deg_to_rad(angle)
		_add_mesh(leg, toe, mat_beak, Vector3(sin(rad) * 0.095, -0.39, cos(rad) * 0.115), Vector3(90, angle, 0))
		var claw := CylinderMesh.new()
		claw.top_radius = 0.006
		claw.bottom_radius = 0.028
		claw.height = 0.075
		_add_mesh(leg, claw, mat_leather, Vector3(sin(rad) * 0.145, -0.40, cos(rad) * 0.21), Vector3(105, angle, 0))

	return leg


func _build_eye(side: float) -> void:
	var pivot := Node3D.new()
	pivot.position = Vector3(side * 0.185, 0.42, 0.37)
	head_pivot.add_child(pivot)

	var sclera := SphereMesh.new()
	sclera.radius = 0.104
	sclera.height = 0.22
	_add_mesh(pivot, sclera, mat_sclera, Vector3.ZERO, Vector3.ZERO, Vector3(0.95, 1.10, 0.65))

	var pupil := Node3D.new()
	pupil.position = Vector3(0, 0, 0.054)
	pivot.add_child(pupil)

	# Warm brown iris ring + glossy black pupil + double Pixar catchlights
	var iris := SphereMesh.new()
	iris.radius = 0.072
	iris.height = 0.155
	_add_mesh(pupil, iris, mat_eye_iris, Vector3.ZERO, Vector3.ZERO, Vector3(0.95, 1.08, 0.45))

	var core := SphereMesh.new()
	core.radius = 0.050
	core.height = 0.108
	_add_mesh(pupil, core, mat_eye_pupil, Vector3(0, 0, 0.012), Vector3.ZERO, Vector3(0.95, 1.08, 0.42))

	var catch1 := SphereMesh.new()
	catch1.radius = 0.022
	catch1.height = 0.044
	_add_mesh(pupil, catch1, mat_sclera, Vector3(0.022, 0.028, 0.032))

	var catch2 := SphereMesh.new()
	catch2.radius = 0.010
	catch2.height = 0.020
	_add_mesh(pupil, catch2, mat_sclera, Vector3(-0.018, -0.020, 0.030))

	var lid_mesh := SphereMesh.new()
	lid_mesh.radius = 0.112
	lid_mesh.height = 0.23
	var lid := _add_mesh(pivot, lid_mesh, mat_eyelid, Vector3(0, 0.090, 0.015), Vector3.ZERO, Vector3(1.04, 0.12, 0.78))

	var brow_mesh := CapsuleMesh.new()
	brow_mesh.radius = 0.026
	brow_mesh.height = 0.17
	var brow := _add_mesh(head_pivot, brow_mesh, mat_brow, Vector3(side * 0.185, 0.55, 0.40), Vector3(0, 0, 90 + side * -8))

	if side < 0:
		left_pupil = pupil
		left_lid_top = lid
		left_brow = brow
	else:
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

	_animate_humanoid_body_and_arms(delta)
	_animate_head_and_face(delta)
	_animate_springs(delta)

	if halo_ring and halo_ring.visible:
		halo_ring.rotation.y += delta * (0.9 if ai_state == AIState.SPEAKING else 0.35)
		var pulse := 1.0 + sin(_t * 3.0) * 0.03 + maxf(_sm_low, smoothed_amp) * 0.10
		halo_ring.scale = Vector3(pulse, 1.0, pulse)


func _animate_humanoid_body_and_arms(delta: float) -> void:
	var breath := sin(_t * (1.3 if ai_state == AIState.SLEEPING else 2.3))
	var vocal_energy := maxf(_sm_low * 0.8 + _sm_mid * 0.4, smoothed_amp)

	# Default Pixar Reference Pose: Confident Hands-on-Hips with subtle humanoid weight shift!
	var body_y := breath * 0.02
	var pelvis_x := sin(_t * 0.85) * 0.028
	var torso_pitch := 0.0
	var torso_roll := sin(_t * 0.85) * 0.035

	# Arm target rotations (Euler radians: x=forward/back, z=abduction/open)
	var ls_x := -0.10
	var ls_z := -0.32 # elbows slightly out
	var le_x := -0.35
	var le_z := 0.62  # forearms tucked inward to hips!

	var rs_x := -0.10
	var rs_z := 0.32
	var re_x := -0.35
	var re_z := -0.62

	match ai_state:
		AIState.SLEEPING:
			body_y = -0.04 + breath * 0.015
			pelvis_x = 0.0
			torso_pitch = 0.16
			ls_z = -0.08; le_z = 0.15; le_x = -0.20
			rs_z = 0.08; re_z = -0.15; re_x = -0.20
		AIState.LISTENING:
			torso_pitch = -0.04
			# Attentive hands-on-hips slight lean
			ls_z = -0.38; le_z = 0.72
			rs_z = 0.38; re_z = -0.72
		AIState.THINKING:
			# Exact "Thinking" pose from Reference Sheet: right hand to chin, left arm supporting
			torso_roll = 0.06
			rs_x = -0.75; rs_z = 0.15; re_x = -1.25; re_z = -0.55
			ls_x = -0.45; ls_z = -0.10; le_x = -0.85; le_z = 0.85
		AIState.SPEAKING:
			# Natural Humanoid Conversational Gestures synced to voice cadence!
			body_y = 0.02 + breath * 0.02 + vocal_energy * 0.06
			torso_pitch = -0.04 - vocal_energy * 0.06
			torso_roll = sin(_t * 2.4) * (0.045 + vocal_energy * 0.06)
			var beat_l := sin(_t * 4.2) * (0.22 + vocal_energy * 0.42)
			var beat_r := cos(_t * 3.6) * (0.24 + vocal_energy * 0.45)
			ls_x = -0.38 - vocal_energy * 0.25 + beat_l * 0.4
			ls_z = -0.34 - absf(beat_l) * 0.35
			le_x = -0.72 - vocal_energy * 0.30
			le_z = 0.18 + beat_l * 0.25

			rs_x = -0.42 - vocal_energy * 0.28 + beat_r * 0.4
			rs_z = 0.34 + absf(beat_r) * 0.35
			re_x = -0.76 - vocal_energy * 0.32
			re_z = -0.18 + beat_r * 0.25

	# Reference Sheet Signature Humanoid Poses!
	match gesture:
		"welcome", "wave":
			# Open welcoming arms + gentle wave
			ls_x = -0.25; ls_z = -1.35 + sin(_t * 8.0) * 0.16; le_x = -0.20; le_z = -0.15
			rs_x = -0.25; rs_z = 1.35 + sin(_t * 10.0) * 0.24; re_x = -0.20; re_z = 0.15
		"pointing":
			# Right hand on hip, left arm pointing up enthusiastically
			ls_x = -0.85; ls_z = -1.45; le_x = -0.35; le_z = 0.05
			rs_x = -0.10; rs_z = 0.42; re_x = -0.35; re_z = -0.75
		"thinking":
			rs_x = -0.75; rs_z = 0.15; re_x = -1.28; re_z = -0.58
			ls_x = -0.45; ls_z = -0.10; le_x = -0.85; le_z = 0.85
		"thumbs_up":
			# Friendly Thumbs Up forward with right hand, left hand on hip
			rs_x = -0.95; rs_z = 0.22; re_x = -0.70; re_z = -0.12
			ls_x = -0.10; ls_z = -0.40; le_x = -0.35; le_z = 0.72
		"flap", "celebrate":
			var f := sin(_t * 12.0) * 0.42
			ls_x = -0.30; ls_z = -1.45 - f; le_x = -0.25; le_z = 0.0
			rs_x = -0.30; rs_z = 1.45 + f; re_x = -0.25; re_z = 0.0
			body_y += absf(f) * 0.16
		"bow":
			torso_pitch = 0.36
			ls_z = -0.22; rs_z = 0.22

	var k := clampf(delta * 9.5, 0.0, 1.0)
	body_root.position.y = lerpf(body_root.position.y, body_y, k)
	pelvis_pivot.position.x = lerpf(pelvis_pivot.position.x, pelvis_x, k)
	var stretch := 1.0 + vocal_energy * 0.05
	var squash := 1.0 / sqrt(stretch)
	body_root.scale = body_root.scale.lerp(Vector3(squash, stretch, squash), k)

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

	# Subtle hand wrist emphasis during speech
	if left_hand and right_hand:
		left_hand.rotation.x = lerpf(left_hand.rotation.x, -vocal_energy * 0.25, k)
		right_hand.rotation.x = lerpf(right_hand.rotation.x, -vocal_energy * 0.25, k)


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
			target_pitch = -0.05
			target_roll = 0.14
		AIState.THINKING:
			target_yaw = -0.18
			target_pitch = -0.16
			target_roll = -0.14
		AIState.SPEAKING:
			target_yaw = sin(_t * 2.0) * (0.16 + _sm_mid * 0.10)
			target_pitch = -0.03 + sin(_t * 5.8) * _sm_low * 0.12
			target_roll = sin(_t * 1.6) * (0.10 + _sm_mid * 0.08)

	if gesture == "nod":
		target_pitch += sin(_t * 12.0) * 0.22
	elif gesture == "tilt_head":
		target_roll = 0.26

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
	elif expression == "surprised" or expression == "laughing" or expression == "happy" or expression == "excited":
		mouth_open = 0.24 if expression == "happy" else 0.46
	lower_beak_pivot.rotation.x = lerpf(lower_beak_pivot.rotation.x, mouth_open * 0.78, clampf(delta * 22.0, 0.0, 1.0))
	lower_beak_pivot.scale.x = lerpf(lower_beak_pivot.scale.x, mouth_wide, clampf(delta * 18.0, 0.0, 1.0))
	upper_beak_pivot.rotation.x = lerpf(upper_beak_pivot.rotation.x, -(mouth_open * 0.14 + _sm_high * 0.10), clampf(delta * 22.0, 0.0, 1.0))

	# Natural Blinking, Wink & Sleepy Eyelids
	_blink_timer -= delta
	if _blink_timer <= 0.0:
		_blink_phase = 1.0
		_blink_timer = randf_range(2.2, 4.6)
	if _blink_phase > 0.0:
		_blink_phase = maxf(0.0, _blink_phase - delta * 7.0)

	var lid_l := sin(_blink_phase * PI) * 0.88
	var lid_r := lid_l
	if ai_state == AIState.SLEEPING or expression == "sleepy":
		lid_l = 0.90; lid_r = 0.90
	elif expression == "wink" or gesture == "thumbs_up":
		lid_l = 0.90
	elif expression == "laughing":
		lid_l = maxf(lid_l, 0.65); lid_r = maxf(lid_r, 0.65)

	left_lid_top.scale.y = lerpf(left_lid_top.scale.y, lerpf(0.12, 0.96, lid_l), clampf(delta * 18.0, 0.0, 1.0))
	right_lid_top.scale.y = lerpf(right_lid_top.scale.y, lerpf(0.12, 0.96, lid_r), clampf(delta * 18.0, 0.0, 1.0))
	left_lid_top.position.y = lerpf(left_lid_top.position.y, lerpf(0.090, 0.005, lid_l), clampf(delta * 18.0, 0.0, 1.0))
	right_lid_top.position.y = lerpf(right_lid_top.position.y, lerpf(0.090, 0.005, lid_r), clampf(delta * 18.0, 0.0, 1.0))

	# Eye Micro-Saccades
	_saccade_timer -= delta
	if _saccade_timer <= 0.0:
		_saccade_timer = randf_range(0.9, 2.5)
		if ai_state == AIState.THINKING:
			_saccade_target = Vector2(0.018, 0.024)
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
	var brow_y := 0.55
	var brow_tilt := 8.0
	match expression:
		"excited", "surprised":
			brow_y = 0.585; brow_tilt = 14.0
		"thinking", "curious":
			brow_y = 0.565; brow_tilt = 2.0
		"angry":
			brow_y = 0.520; brow_tilt = -20.0
		"sad", "sleepy":
			brow_y = 0.530; brow_tilt = -10.0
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

	var stiffness := 38.0
	var damping := 6.5

	var target_ear := clampf(-head_yaw_vel * 0.08 - body_y_vel * 0.35, -0.42, 0.42)
	_ear_vel_l += ((target_ear - _ear_pos_l) * stiffness - _ear_vel_l * damping) * dt
	_ear_pos_l += _ear_vel_l * dt
	_ear_vel_r += ((-target_ear - _ear_pos_r) * stiffness - _ear_vel_r * damping) * dt
	_ear_pos_r += _ear_vel_r * dt

	left_ear_flap.rotation.z = _ear_pos_l
	right_ear_flap.rotation.z = _ear_pos_r

	var target_tail := clampf(body_y_vel * 0.55 + _sm_low * 0.22, -0.35, 0.35)
	_tail_vel += ((target_tail - _tail_pos) * 32.0 - _tail_vel * 5.8) * dt
	_tail_pos += _tail_vel * dt
	tail_pivot.rotation.x = _tail_pos
