class_name AngkasaRig
extends Node3D

## 3D Anime Cel-Shaded Character Rig for INGGI (Ref: Gemini_Generated_Image_c940063375cab341.jpeg)
## - Sky Blue head & crest (#5CB8E4), Leaf Green layered wings (#63B85B), Orange overalls/beak/feet (#F6922B),
##   Red explorer backpack & chest heart emblem (#DF423B), Navy scarf & shorts (#254572), Cream bib (#FFF7EC)
## - Toon-style diffuse shading + playful childlike animations + real-time FFT lip-sync!

enum AIState {
	SLEEPING,
	IDLE,
	LISTENING,
	THINKING,
	SPEAKING,
}

var mat_blue: StandardMaterial3D
var mat_green: StandardMaterial3D
var mat_green_dark: StandardMaterial3D
var mat_orange: StandardMaterial3D
var mat_orange_dark: StandardMaterial3D
var mat_red: StandardMaterial3D
var mat_red_dark: StandardMaterial3D
var mat_navy: StandardMaterial3D
var mat_cream: StandardMaterial3D
var mat_blush: StandardMaterial3D
var mat_mouth_in: StandardMaterial3D
var mat_tongue: StandardMaterial3D
var mat_eye_iris: StandardMaterial3D
var mat_eye_pupil: StandardMaterial3D
var mat_sclera: StandardMaterial3D
var mat_silver: StandardMaterial3D
var mat_ring: StandardMaterial3D

var body_root: Node3D
var torso_pivot: Node3D
var head_pivot: Node3D
var upper_beak_pivot: Node3D
var lower_beak_pivot: Node3D
var left_shoulder: Node3D
var left_elbow: Node3D
var right_shoulder: Node3D
var right_elbow: Node3D
var left_pupil: Node3D
var right_pupil: Node3D
var left_lid_top: MeshInstance3D
var right_lid_top: MeshInstance3D
var left_leg: Node3D
var right_leg: Node3D
var halo_ring: MeshInstance3D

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
var fft_threshold: float = 0.10
var _syllable_phase: float = 0.0
var _prev_fft_raw: float = 0.0
var _t: float = 0.0
var _blink_timer: float = 2.2
var _blink_phase: float = 0.0
var pos_x: float = 0.0
var pos_z: float = 0.0
var target_x: float = 0.0
var target_z: float = 0.0
var walk_cycle: float = 0.0
var walk_turn_yaw: float = 0.0
var spin_remaining: float = 0.0
var auto_walk_enabled: bool = true
var _auto_walk_timer: float = 3.2
var _auto_expr_timer: float = 3.5
var _eye_glance_x: float = 0.0
var _eye_glance_y: float = 0.0
var _eye_glance_timer: float = 1.6


func _ready() -> void:
	_init_materials()
	_build_inggi()
	set_ai_state(AIState.SLEEPING)


func _init_materials() -> void:
	mat_blue = _make_toon(Color("#5CB8E4"))
	mat_green = _make_toon(Color("#63B85B"))
	mat_green_dark = _make_toon(Color("#4A9B44"))
	mat_orange = _make_toon(Color("#F6922B"))
	mat_orange_dark = _make_toon(Color("#D97316"))
	mat_red = _make_toon(Color("#DF423B"))
	mat_red_dark = _make_toon(Color("#B82E28"))
	mat_navy = _make_toon(Color("#254572"))
	mat_cream = _make_toon(Color("#FFF7EC"))
	mat_blush = _make_toon(Color("#FF7A9C"))
	mat_mouth_in = _make_toon(Color("#6B1B1B"))
	mat_tongue = _make_toon(Color("#F47280"))
	mat_eye_iris = _make_toon(Color("#3E9CD6"))
	mat_eye_pupil = _make_toon(Color("#0D1320"))
	mat_sclera = _make_toon(Color("#FFFFFF"))
	mat_silver = _make_toon(Color("#DBE4EE"))

	mat_ring = StandardMaterial3D.new()
	mat_ring.albedo_color = Color(0.36, 0.72, 0.89, 0.72)
	mat_ring.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_ring.emission_enabled = true
	mat_ring.emission = Color(0.36, 0.72, 0.89)
	mat_ring.emission_energy_multiplier = 1.6


func _make_toon(col: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	m.specular_mode = BaseMaterial3D.SPECULAR_TOON
	m.roughness = 0.55
	m.rim_enabled = true
	m.rim = 0.35
	m.rim_tint = 0.25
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


func _build_inggi() -> void:
	var torus := TorusMesh.new()
	torus.inner_radius = 0.56
	torus.outer_radius = 0.61
	halo_ring = _add_mesh(self, torus, mat_ring, Vector3(0, 0.02, 0))

	body_root = Node3D.new()
	add_child(body_root)

	# Legs & Orange Feet with Navy Shorts Cuffs
	for sx in [-0.18, 0.18]:
		var leg := Node3D.new()
		leg.position = Vector3(sx, 0.44, 0)
		body_root.add_child(leg)
		var cuff := CylinderMesh.new()
		cuff.top_radius = 0.11; cuff.bottom_radius = 0.105; cuff.height = 0.14
		_add_mesh(leg, cuff, mat_navy, Vector3(0, -0.06, 0))
		var shin := CylinderMesh.new()
		shin.top_radius = 0.062; shin.bottom_radius = 0.056; shin.height = 0.24
		_add_mesh(leg, shin, mat_orange, Vector3(0, -0.24, 0))
		if sx < 0.0:
			left_leg = leg
		else:
			right_leg = leg
		for ang in [-28.0, 0.0, 28.0]:
			var toe := CapsuleMesh.new()
			toe.radius = 0.042; toe.height = 0.19
			var r := deg_to_rad(ang)
			_add_mesh(leg, toe, mat_orange, Vector3(sin(r) * 0.085, -0.39, cos(r) * 0.105), Vector3(90, ang, 0), Vector3(1, 1, 0.78))

	# Torso: Orange Overalls + Cream Bib + Red Heart Emblem + Navy Scarf + Red Backpack
	torso_pivot = Node3D.new()
	torso_pivot.position = Vector3(0, 0.56, 0)
	body_root.add_child(torso_pivot)

	var belly := SphereMesh.new()
	belly.radius = 0.41; belly.height = 0.78
	_add_mesh(torso_pivot, belly, mat_orange, Vector3(0, 0.18, 0), Vector3.ZERO, Vector3(1.02, 0.96, 0.92))

	var pocket := BoxMesh.new()
	pocket.size = Vector3(0.32, 0.20, 0.05)
	_add_mesh(torso_pivot, pocket, mat_orange_dark, Vector3(0, 0.12, 0.36), Vector3(4, 0, 0))

	var bib := SphereMesh.new()
	bib.radius = 0.33; bib.height = 0.58
	_add_mesh(torso_pivot, bib, mat_cream, Vector3(0, 0.44, 0.06), Vector3.ZERO, Vector3(0.95, 0.88, 0.88))

	# Red Heart Emblem on Chest (sculpted 3D heart)
	var hl := SphereMesh.new(); hl.radius = 0.062; hl.height = 0.124
	_add_mesh(torso_pivot, hl, mat_red, Vector3(-0.045, 0.43, 0.35), Vector3.ZERO, Vector3(1, 1, 0.55))
	_add_mesh(torso_pivot, hl, mat_red, Vector3(0.045, 0.43, 0.35), Vector3.ZERO, Vector3(1, 1, 0.55))
	var htip := CylinderMesh.new(); htip.top_radius = 0.088; htip.bottom_radius = 0.006; htip.height = 0.13
	_add_mesh(torso_pivot, htip, mat_red, Vector3(0, 0.36, 0.35), Vector3.ZERO, Vector3(1.05, 1.0, 0.45))

	# Orange Overall Straps
	var strap := BoxMesh.new(); strap.size = Vector3(0.075, 0.42, 0.05)
	_add_mesh(torso_pivot, strap, mat_orange, Vector3(-0.21, 0.45, 0.24), Vector3(-10, 0, -6))
	_add_mesh(torso_pivot, strap, mat_orange, Vector3(0.21, 0.45, 0.24), Vector3(-10, 0, 6))

	# Navy Explorer Scarf
	var scarf := TorusMesh.new(); scarf.inner_radius = 0.22; scarf.outer_radius = 0.32
	_add_mesh(torso_pivot, scarf, mat_navy, Vector3(0, 0.68, 0), Vector3(8, 0, 0), Vector3(1.05, 1.0, 0.92))
	var kerchief := CylinderMesh.new(); kerchief.top_radius = 0.18; kerchief.bottom_radius = 0.015; kerchief.height = 0.24
	_add_mesh(torso_pivot, kerchief, mat_navy, Vector3(0, 0.56, 0.27), Vector3(-12, 0, 0), Vector3(1.05, 1.0, 0.40))

	# Red Explorer Backpack on Back
	var pack := SphereMesh.new(); pack.radius = 0.30; pack.height = 0.68
	_add_mesh(torso_pivot, pack, mat_red, Vector3(0, 0.38, -0.42), Vector3.ZERO, Vector3(0.98, 1.0, 0.68))
	var pouch := BoxMesh.new(); pouch.size = Vector3(0.38, 0.24, 0.12)
	_add_mesh(torso_pivot, pouch, mat_red_dark, Vector3(0, 0.28, -0.58))
	var zip := BoxMesh.new(); zip.size = Vector3(0.32, 0.024, 0.03)
	_add_mesh(torso_pivot, zip, mat_silver, Vector3(0, 0.36, -0.64))

	# Layered Green Feathered Arms
	_build_green_arm(-1.0)
	_build_green_arm(1.0)

	# Sky-Blue Head + Crest + Anime Eyes + Rosy Blush + Smiling Orange Beak
	head_pivot = Node3D.new()
	head_pivot.position = Vector3(0, 0.74, 0.02)
	torso_pivot.add_child(head_pivot)

	var hd := SphereMesh.new(); hd.radius = 0.41; hd.height = 0.80
	_add_mesh(head_pivot, hd, mat_blue, Vector3(0, 0.36, 0), Vector3.ZERO, Vector3(1.04, 0.98, 0.98))

	# Head crest tufts
	var crest1 := CylinderMesh.new(); crest1.top_radius = 0.008; crest1.bottom_radius = 0.08; crest1.height = 0.24
	_add_mesh(head_pivot, crest1, mat_blue, Vector3(-0.05, 0.76, -0.03), Vector3(-18, 0, 20))
	_add_mesh(head_pivot, crest1, mat_blue, Vector3(0.06, 0.74, -0.06), Vector3(-22, 0, -14), Vector3(0.85, 0.85, 0.85))

	# Eyes & Rosy Cheeks
	for side in [-1.0, 1.0]:
		var ep := Node3D.new()
		ep.position = Vector3(side * 0.175, 0.40, 0.345)
		head_pivot.add_child(ep)
		var sc := SphereMesh.new(); sc.radius = 0.11; sc.height = 0.23
		_add_mesh(ep, sc, mat_sclera, Vector3.ZERO, Vector3.ZERO, Vector3(0.95, 1.08, 0.55))
		var pup := Node3D.new(); pup.position = Vector3(0, 0, 0.048); ep.add_child(pup)
		var ir := SphereMesh.new(); ir.radius = 0.075; ir.height = 0.16
		_add_mesh(pup, ir, mat_eye_iris, Vector3.ZERO, Vector3.ZERO, Vector3(0.95, 1.08, 0.42))
		var co := SphereMesh.new(); co.radius = 0.048; co.height = 0.10
		_add_mesh(pup, co, mat_eye_pupil, Vector3(0, 0, 0.012), Vector3.ZERO, Vector3(0.95, 1.08, 0.42))
		var ca := SphereMesh.new(); ca.radius = 0.022; ca.height = 0.044
		_add_mesh(pup, ca, mat_sclera, Vector3(0.024, 0.028, 0.026))
		var lid_m := SphereMesh.new(); lid_m.radius = 0.118; lid_m.height = 0.24
		var lid := _add_mesh(ep, lid_m, mat_blue, Vector3(0, 0.095, 0.015), Vector3.ZERO, Vector3(1.04, 0.10, 0.62))
		if side < 0:
			left_pupil = pup; left_lid_top = lid
		else:
			right_pupil = pup; right_lid_top = lid

		# Rosy blush
		var bl := SphereMesh.new(); bl.radius = 0.068; bl.height = 0.07
		_add_mesh(head_pivot, bl, mat_blush, Vector3(side * 0.25, 0.26, 0.34), Vector3.ZERO, Vector3(1.15, 0.55, 0.45))

	# Smiling Orange Beak + Tongue
	upper_beak_pivot = Node3D.new()
	upper_beak_pivot.position = Vector3(0, 0.31, 0.38)
	head_pivot.add_child(upper_beak_pivot)
	var ub := SphereMesh.new(); ub.radius = 0.13; ub.height = 0.18
	_add_mesh(upper_beak_pivot, ub, mat_orange, Vector3(0, 0.02, 0.06), Vector3(10, 0, 0), Vector3(1.05, 0.72, 1.28))

	var cav := SphereMesh.new(); cav.radius = 0.09; cav.height = 0.12
	_add_mesh(head_pivot, cav, mat_mouth_in, Vector3(0, 0.255, 0.39))

	lower_beak_pivot = Node3D.new()
	lower_beak_pivot.position = Vector3(0, 0.245, 0.36)
	head_pivot.add_child(lower_beak_pivot)
	var lb := SphereMesh.new(); lb.radius = 0.105; lb.height = 0.13
	_add_mesh(lower_beak_pivot, lb, mat_orange_dark, Vector3(0, -0.02, 0.08), Vector3.ZERO, Vector3(1.05, 0.58, 1.32))
	var tg := SphereMesh.new(); tg.radius = 0.058; tg.height = 0.07
	_add_mesh(lower_beak_pivot, tg, mat_tongue, Vector3(0, 0.018, 0.085))


func _build_green_arm(side: float) -> void:
	var sh := Node3D.new()
	sh.position = Vector3(side * 0.38, 0.56, 0)
	torso_pivot.add_child(sh)
	var up := SphereMesh.new(); up.radius = 0.14; up.height = 0.34
	_add_mesh(sh, up, mat_green, Vector3(side * 0.10, -0.10, 0), Vector3(0, 0, side * -18), Vector3(0.85, 1.15, 0.85))
	var el := Node3D.new()
	el.position = Vector3(side * 0.16, -0.26, 0.02)
	sh.add_child(el)
	var fa := CapsuleMesh.new(); fa.radius = 0.09; fa.height = 0.28
	_add_mesh(el, fa, mat_green, Vector3(0, -0.12, 0.02))
	for f in range(4):
		var fn := CapsuleMesh.new(); fn.radius = 0.032; fn.height = 0.16
		_add_mesh(el, fn, mat_green_dark if f >= 2 else mat_green, Vector3(side * (f - 1.5) * 0.038, -0.32, 0.03), Vector3(-8, 0, side * (f - 1.5) * -10))
	if side < 0:
		left_shoulder = sh; left_elbow = el
	else:
		right_shoulder = sh; right_elbow = el


func set_ai_state(state: AIState) -> void:
	ai_state = state
	match state:
		AIState.SLEEPING:
			expression = "sleepy"
			_set_ring_color(Color(0.35, 0.52, 0.88, 0.45), 0.8)
		AIState.LISTENING:
			expression = "happy"
			_set_ring_color(Color(0.36, 0.72, 0.89, 0.85), 1.8)
		AIState.THINKING:
			expression = "thinking"
			_set_ring_color(Color(0.95, 0.45, 0.72, 0.80), 1.7)
		AIState.SPEAKING:
			if expression == "sleepy":
				expression = "happy"
			_set_ring_color(Color(0.96, 0.57, 0.17, 0.90), 2.0)


func set_expression(expr: String) -> void:
	if not expr.is_empty():
		expression = expr.to_lower()


func trigger_gesture(gest: String, duration: float = 2.2) -> void:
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


func apply_costume_colors(_colors: Dictionary) -> void:
	pass


func _set_ring_color(col: Color, energy: float) -> void:
	if mat_ring:
		mat_ring.albedo_color = col
		mat_ring.emission = Color(col.r, col.g, col.b)
		mat_ring.emission_energy_multiplier = energy


func move_step(dir: String) -> void:
	match dir:
		"forward":
			target_z = clampf(target_z + 0.36, -0.55, 0.55)
		"backward":
			target_z = clampf(target_z - 0.36, -0.55, 0.55)
		"left":
			target_x = clampf(target_x - 0.38, -0.85, 0.85)
		"right":
			target_x = clampf(target_x + 0.38, -0.85, 0.85)
		"center":
			target_x = 0.0
			target_z = 0.0
			rotation.y = 0.0
	_auto_walk_timer = 5.5


func trigger_spin() -> void:
	spin_remaining += TAU
	_auto_walk_timer = 5.0


func _process(delta: float) -> void:
	_t += delta
	smoothed_amp = lerpf(smoothed_amp, speech_amp, clampf(delta * 18.0, 0.0, 1.0))
	var fk := clampf(delta * 20.0, 0.0, 1.0)
	_sm_low = lerpf(_sm_low, fft_low, fk)
	_sm_mid = lerpf(_sm_mid, fft_mid, fk)
	_sm_high = lerpf(_sm_high, fft_high, fk)

	if gesture_timer > 0.0:
		gesture_timer = maxf(0.0, gesture_timer - delta)
		if gesture_timer == 0.0:
			gesture = "none"

	# Autonomous non-monotonous expression variety + 4-way stage walking & spin
	if ai_state != AIState.SLEEPING:
		_eye_glance_timer -= delta
		if _eye_glance_timer <= 0.0:
			_eye_glance_timer = randf_range(1.3, 3.2)
			if randf() < 0.45:
				_eye_glance_x = 0.0; _eye_glance_y = 0.0
			else:
				_eye_glance_x = randf_range(-0.04, 0.04)
				_eye_glance_y = randf_range(-0.025, 0.025)

		_auto_expr_timer -= delta
		if _auto_expr_timer <= 0.0:
			_auto_expr_timer = randf_range(2.4, 4.6) if ai_state == AIState.SPEAKING else randf_range(3.5, 6.2)
			var pool := ["happy", "excited", "wink", "laughing", "surprised", "curious"]
			expression = pool[randi() % pool.size()]

		if auto_walk_enabled:
			_auto_walk_timer -= delta
			if _auto_walk_timer <= 0.0:
				_auto_walk_timer = randf_range(3.8, 7.2)
				var roll := randf()
				if roll < 0.18:
					spin_remaining += TAU
				elif roll < 0.40:
					target_z = clampf(pos_z + 0.34, -0.55, 0.55)
					target_x = randf_range(-0.2, 0.2)
				elif roll < 0.62:
					target_z = clampf(pos_z - 0.34, -0.55, 0.55)
					target_x = randf_range(-0.2, 0.2)
				elif roll < 0.88:
					target_x = (-1.0 if randf() < 0.5 else 1.0) * randf_range(0.32, 0.72)
					target_z = randf_range(-0.2, 0.2)
				else:
					target_x = 0.0
					target_z = 0.0

	var dx := target_x - pos_x
	var dz := target_z - pos_z
	var dist := sqrt(dx * dx + dz * dz)
	var move_factor := 0.0
	if dist > 0.015:
		var step_spd := minf(dist, delta * 0.92)
		pos_x += (dx / dist) * step_spd
		pos_z += (dz / dist) * step_spd
		move_factor = minf(1.0, dist * 3.5)
		walk_cycle += delta * (9.5 + move_factor * 3.5)
		walk_turn_yaw = lerpf(walk_turn_yaw, clampf(atan2(dx, dz) * 0.42, -0.68, 0.68), clampf(delta * 7.0, 0.0, 1.0))
	else:
		walk_turn_yaw = lerpf(walk_turn_yaw, 0.0, clampf(delta * 6.0, 0.0, 1.0))

	var is_spinning := false
	if spin_remaining > 0.001:
		is_spinning = true
		var spin_step := minf(spin_remaining, delta * 6.8)
		rotation.y += spin_step
		spin_remaining -= spin_step
		walk_cycle += delta * 11.0
		move_factor = maxf(move_factor, 0.75)

	position.x = pos_x
	position.z = pos_z
	body_root.rotation.y = lerpf(body_root.rotation.y, walk_turn_yaw, clampf(delta * 8.0, 0.0, 1.0))

	var vocal := maxf(_sm_low * 0.8 + _sm_mid * 0.4, smoothed_amp)
	var breath := sin(_t * (1.4 if ai_state == AIState.SLEEPING else 2.8))
	var body_y := breath * 0.022
	var t_pitch := 0.0
	var t_roll := sin(_t * 1.8) * 0.045
	var ls_x := -0.05; var ls_z := -0.18; var le_x := -0.22
	var rs_x := -0.05; var rs_z := 0.18; var re_x := -0.22

	if ai_state == AIState.SLEEPING:
		body_y = -0.04 + breath * 0.014; t_pitch = 0.18
	elif ai_state == AIState.SPEAKING:
		body_y = 0.02 + absf(sin(_t * 5.2)) * (0.04 + vocal * 0.08)
		t_roll = sin(_t * 3.8) * (0.07 + vocal * 0.09)
		ls_x = -0.35 - vocal * 0.25; ls_z = -0.45 - absf(sin(_t * 7.5)) * 0.45; le_x = -0.48
		rs_x = -0.35 - vocal * 0.25; rs_z = 0.45 + absf(cos(_t * 7.0)) * 0.45; re_x = -0.48

	var w_sin := sin(walk_cycle)
	if move_factor > 0.02:
		body_y += absf(w_sin) * 0.075 * move_factor
		t_pitch += (0.08 if dz > 0.0 else (-0.06 if dz < 0.0 else 0.03)) * move_factor
		t_roll += w_sin * 0.09 * move_factor
		ls_x += w_sin * 0.55 * move_factor
		rs_x -= w_sin * 0.55 * move_factor
		if is_spinning:
			ls_z = -1.35; rs_z = 1.35
			body_y += 0.12

	var leg_k := clampf(delta * 16.0, 0.0, 1.0)
	if left_leg and right_leg:
		left_leg.rotation.x = lerpf(left_leg.rotation.x, w_sin * 0.62 * move_factor, leg_k)
		right_leg.rotation.x = lerpf(right_leg.rotation.x, -w_sin * 0.62 * move_factor, leg_k)
		left_leg.position.y = lerpf(left_leg.position.y, 0.44 + maxf(0.0, w_sin) * 0.09 * move_factor, leg_k)
		right_leg.position.y = lerpf(right_leg.position.y, 0.44 + maxf(0.0, -w_sin) * 0.09 * move_factor, leg_k)

	match gesture:
		"welcome", "wave":
			ls_z = -1.45 + sin(_t * 10.0) * 0.18; rs_z = 1.45 + sin(_t * 12.0) * 0.26
		"pointing":
			ls_x = -0.78; ls_z = -1.55
		"jumping", "celebrate":
			body_y += absf(sin(_t * 9.0)) * 0.22; ls_z = -1.65; rs_z = 1.65
		"thinking":
			rs_x = -0.75; re_x = -1.25
		"thumbs_up":
			rs_x = -0.95; re_x = -0.68

	var k := clampf(delta * 10.0, 0.0, 1.0)
	body_root.position.y = lerpf(body_root.position.y, body_y, k)
	var stretch := 1.0 + vocal * 0.065 + (absf(w_sin) * 0.04 if move_factor > 0.1 else 0.0)
	var squash := 1.0 / sqrt(stretch)
	body_root.scale = body_root.scale.lerp(Vector3(squash, stretch, squash), k)
	torso_pivot.rotation.x = lerpf(torso_pivot.rotation.x, t_pitch, k)
	torso_pivot.rotation.z = lerpf(torso_pivot.rotation.z, t_roll, k)
	left_shoulder.rotation.x = lerpf(left_shoulder.rotation.x, ls_x, k)
	left_shoulder.rotation.z = lerpf(left_shoulder.rotation.z, ls_z, k)
	left_elbow.rotation.x = lerpf(left_elbow.rotation.x, le_x, k)
	right_shoulder.rotation.x = lerpf(right_shoulder.rotation.x, rs_x, k)
	right_shoulder.rotation.z = lerpf(right_shoulder.rotation.z, rs_z, k)
	right_elbow.rotation.x = lerpf(right_elbow.rotation.x, re_x, k)

	# Head & Thresholded FFT Active Up-Down Syllabic Beak Lip-Sync
	var raw_voice := maxf(_sm_low * 0.80 + _sm_mid * 0.45, smoothed_amp)
	var gated := clampf((raw_voice - fft_threshold) / maxf(0.08, 1.0 - fft_threshold), 0.0, 1.0) if raw_voice > fft_threshold else 0.0
	var spike := maxf(0.0, raw_voice - _prev_fft_raw) * 4.5
	_prev_fft_raw = lerpf(_prev_fft_raw, raw_voice, clampf(delta * 14.0, 0.0, 1.0))
	if gated > 0.02:
		_syllable_phase += delta * (15.5 + gated * 9.0 + spike * 6.0)
	var syll_wave := 0.35 + 0.65 * pow(0.5 + 0.5 * sin(_syllable_phase), 1.35)
	var active_mouth := clampf(gated * (0.55 + syll_wave * 0.65) + minf(0.35, spike), 0.0, 1.0) if (ai_state == AIState.SPEAKING and gated > 0.01) else 0.0

	var expr_tilt := 0.20 if expression == "curious" else (-0.22 if expression == "thinking" else (0.15 if expression == "wink" else sin(_t * 2.4) * (0.10 + gated * 0.08)))
	head_pivot.rotation.y = lerpf(head_pivot.rotation.y, 0.0 if ai_state == AIState.SLEEPING else sin(_t * 1.6) * 0.18 + _eye_glance_x * 2.5, k)
	head_pivot.rotation.z = lerpf(head_pivot.rotation.z, 0.16 if ai_state == AIState.SLEEPING else expr_tilt, k)
	if left_pupil and right_pupil:
		left_pupil.position.x = lerpf(left_pupil.position.x, _eye_glance_x, k)
		right_pupil.position.x = lerpf(right_pupil.position.x, _eye_glance_x, k)
		left_pupil.position.y = lerpf(left_pupil.position.y, _eye_glance_y, k)
		right_pupil.position.y = lerpf(right_pupil.position.y, _eye_glance_y, k)

	var mouth_open := active_mouth if ai_state == AIState.SPEAKING else (0.24 if expression == "excited" or expression == "laughing" or expression == "surprised" else 0.0)
	lower_beak_pivot.rotation.x = lerpf(lower_beak_pivot.rotation.x, mouth_open * 0.74, clampf(delta * 28.0, 0.0, 1.0))
	upper_beak_pivot.rotation.x = lerpf(upper_beak_pivot.rotation.x, -(mouth_open * 0.15 + (_sm_high * 0.08 if gated > 0.02 else 0.0)), clampf(delta * 28.0, 0.0, 1.0))

	# Blink, Wink & Happy Squint
	_blink_timer -= delta
	if _blink_timer <= 0.0:
		_blink_phase = 1.0; _blink_timer = randf_range(1.9, 4.2)
	if _blink_phase > 0.0:
		_blink_phase = maxf(0.0, _blink_phase - delta * 8.0)
	var blink := sin(_blink_phase * PI) * 0.92
	var squint := 0.42 if expression == "laughing" else 0.0
	var lid_l := 0.92 if ai_state == AIState.SLEEPING or expression == "wink" else maxf(blink, squint)
	var lid_r := 0.92 if ai_state == AIState.SLEEPING else maxf(blink, squint)
	left_lid_top.scale.y = lerpf(left_lid_top.scale.y, lerpf(0.10, 0.96, lid_l), clampf(delta * 20.0, 0.0, 1.0))
	right_lid_top.scale.y = lerpf(right_lid_top.scale.y, lerpf(0.10, 0.96, lid_r), clampf(delta * 20.0, 0.0, 1.0))
	if halo_ring and halo_ring.visible:
		halo_ring.rotation.y += delta * (1.2 if ai_state == AIState.SPEAKING or is_spinning else 0.35)
