extends Node3D
## Pemain Angkasa (GLB) dengan kontrol third-person ala MOBA: WASD relatif kamera,
## Shift lari, Space lompat / lompat-ganda glide, drag orbit, wheel zoom, 1/2/3 skill.

signal skill_used(id: String)
signal basic_attack()
signal hp_changed(hp: float)

const GLB_PATH := "res://assets/angkasa.glb"
const WALK := 6.0
const RUN := 10.5
const GRAVITY := 22.0
const JUMP := 9.5

var hp := 100.0
var max_hp := 100.0
var yaw := 0.0
var pitch := 1.02
var distance := 15.0
var facing := 0.0
var _vel_y := 0.0
var _jumps := 0
var _dragging := false
var _shake := 0.0
var _cine := false
var _basic_cd := 0.0
var _cooldowns := {"gust": 0.0, "dive": 0.0, "screech": 0.0}
var _cd_max := {"gust": 2.5, "dive": 4.0, "screech": 6.0}
var _model: Node3D
var _base_y := 0.0
var _jaw: Node3D
var _head: Node3D
var _wing_l: Node3D
var _wing_r: Node3D
var _camera: Camera3D
var _talk_t := 0.0
var _walk_phase := 0.0
var _moving := false
var _world: Node = null

func setup(world: Node) -> void:
	_world = world
	_camera = Camera3D.new()
	_camera.fov = 55
	add_child(_camera)
	if ResourceLoader.exists(GLB_PATH):
		var scene := load(GLB_PATH) as PackedScene
		if scene:
			_model = scene.instantiate()
			add_child(_model)
			var box := _aabb(_model)
			var h := maxf(box.size.y, 0.001)
			_model.scale *= 2.4 / h
			box = _aabb(_model)
			_model.position += Vector3(-box.get_center().x, -box.position.y, -box.get_center().z)
			_base_y = _model.position.y
			# Rig web menamai node paruhnya "Beak", bukan "Beak_Lower_Jaw".
			# Rig web menamai node paruhnya "Beak", bukan "Beak_Lower_Jaw".
			_jaw = _find(_model, "Beak_Lower_Jaw")
			if _jaw == null:
				_jaw = _find(_model, "Beak")
			_head = _find(_model, "Head")
			_wing_l = _find(_model, "Wing_Left")
			_wing_r = _find(_model, "Wing_Right")
		else:
			_build_fallback_model()


# Cadangan prosedural: godot/assets/angkasa.glb di-gitignore dan selama bucket
# Supabase Storage masih kosong tidak ada yang bisa mengunduhnya. Tanpa ini
# _model tetap null dan pemain berjalan sebagai burung tak terlihat.
func _build_fallback_model() -> void:
	_model = Node3D.new()
	_model.name = "InggiFallback"
	add_child(_model)

	_head = Node3D.new()
	_head.name = "Head"
	_head.position = Vector3(0, 1.62, 0)
	_head.add_child(_mesh(SphereMesh.new(), Vector3(0.62, 0.62, 0.62), Color(0.36, 0.72, 0.89)))

	var body := _mesh(CapsuleMesh.new(), Vector3(0.86, 1.24, 0.78), Color(0.96, 0.57, 0.17))
	body.position = Vector3(0, 0.66, 0)
	_model.add_child(body)

	_jaw = Node3D.new()
	_jaw.name = "Beak_Lower_Jaw"
	_jaw.position = Vector3(0, -0.16, 0.34)
	_head.add_child(_jaw)
	_jaw.add_child(_mesh(PrismMesh.new(), Vector3(0.30, 0.20, 0.42), Color(0.97, 0.61, 0.18)))

	for side in [-1.0, 1.0]:
		var wing := Node3D.new()
		wing.name = "Wing_Left" if side < 0.0 else "Wing_Right"
		wing.position = Vector3(side * 0.46, 0.86, -0.04)
		_model.add_child(wing)
		var feather := _mesh(BoxMesh.new(), Vector3(0.20, 0.78, 0.52), Color(0.39, 0.72, 0.36))
		feather.position = Vector3(side * 0.14, -0.24, 0)
		wing.add_child(feather)
		if side < 0.0:
			_wing_l = wing
		else:
			_wing_r = wing

	for side in [-1.0, 1.0]:
		var leg := _mesh(CylinderMesh.new(), Vector3(0.13, 0.42, 0.13), Color(0.95, 0.60, 0.19))
		leg.position = Vector3(side * 0.20, 0.16, 0.02)
		_model.add_child(leg)

	_base_y = 0.0


func _mesh(mesh: Mesh, size: Vector3, color: Color) -> MeshInstance3D:
	if mesh is SphereMesh:
		mesh.radius = size.x * 0.5
		mesh.height = size.y
	elif mesh is CapsuleMesh:
		mesh.radius = size.x * 0.5
		mesh.height = size.y
	elif mesh is CylinderMesh:
		mesh.top_radius = size.x * 0.5
		mesh.bottom_radius = size.x * 0.55
		mesh.height = size.y
	elif mesh is PrismMesh:
		mesh.left = size.x
		mesh.size = Vector3(size.z, size.y, size.x)
	else:
		mesh.size = size
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = 0.72
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	return mi

func _find(node: Node, wanted: String) -> Node3D:
	if node.name == wanted:
		return node as Node3D
	for c in node.get_children():
		var f := _find(c, wanted)
		if f:
			return f
	return null

func _aabb(node: Node) -> AABB:
	var meshes: Array[MeshInstance3D] = []
	_collect(node, meshes)
	var acc := AABB()
	for i in meshes.size():
		var a: AABB = meshes[i].global_transform * meshes[i].get_aabb()
		acc = a if i == 0 else acc.merge(a)
	return acc

func _collect(node: Node, into: Array[MeshInstance3D]) -> void:
	if node is MeshInstance3D:
		into.append(node)
	for c in node.get_children():
		_collect(c, into)

func cooldown(id: String) -> float:
	return _cooldowns.get(id, 0.0)

func cooldown_frac(id: String) -> float:
	return clampf(_cooldowns.get(id, 0.0) / _cd_max[id], 0.0, 1.0)

func try_skill(id: String) -> bool:
	if _cooldowns.get(id, 0.0) > 0.0:
		return false
	_cooldowns[id] = _cd_max[id]
	skill_used.emit(id)
	return true

func try_basic() -> bool:
	if _basic_cd > 0.0:
		return false
	_basic_cd = 0.55
	basic_attack.emit()
	return true

func add_shake(amount: float) -> void:
	_shake = minf(1.0, _shake + amount)

func cinematic(from: Vector3, to: Vector3, target: Vector3, dur: float, done := Callable()) -> void:
	_cine = true
	_camera.position = from
	_camera.look_at(target, Vector3.UP)
	var tw := create_tween()
	tw.tween_method(_cine_move.bind(target), from, to, dur).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN_OUT)
	tw.tween_callback(func():
		_cine = false
		if done.is_valid():
			done.call())

func _cine_move(p: Vector3, target: Vector3) -> void:
	_camera.position = p
	_camera.look_at(target, Vector3.UP)

func damage(amount: float) -> void:
	hp = maxf(0.0, hp - amount)
	hp_changed.emit(hp)

func heal(amount: float) -> void:
	hp = minf(max_hp, hp + amount)
	hp_changed.emit(hp)

func talk(duration: float) -> void:
	_talk_t = maxf(_talk_t, duration)

func forward_dir() -> Vector3:
	return Vector3(sin(facing), 0, cos(facing))

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		match event.button_index:
			MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT:
				_dragging = event.pressed
			MOUSE_BUTTON_WHEEL_UP:
				distance = clampf(distance - 1.2, 6.0, 45.0)
			MOUSE_BUTTON_WHEEL_DOWN:
				distance = clampf(distance + 1.2, 6.0, 45.0)
	elif event is InputEventMouseMotion and _dragging:
		yaw -= event.relative.x * 0.005
		pitch = clampf(pitch - event.relative.y * 0.004, 0.25, 1.35)

func _physics_process(delta: float) -> void:
	for k in _cooldowns:
		_cooldowns[k] = maxf(0.0, _cooldowns[k] - delta)
	_basic_cd = maxf(0.0, _basic_cd - delta)
	_shake = maxf(0.0, _shake - delta * 2.2)

	var input := Vector2.ZERO
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		input.y -= 1
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		input.y += 1
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		input.x -= 1
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		input.x += 1
	_moving = input.length() > 0.01
	var speed := WALK
	if Input.is_key_pressed(KEY_SHIFT):
		speed = RUN

	if _moving:
		input = input.normalized()
		var sin_y := sin(yaw)
		var cos_y := cos(yaw)
		var dir := Vector3(input.x * cos_y + input.y * sin_y, 0, -input.x * sin_y + input.y * cos_y)
		position += dir * speed * delta
		facing = atan2(dir.x, dir.z)
		_walk_phase += delta * speed * 1.6

	var limit: float = (_world.ARENA_RADIUS - 1.0) if _world != null else 26.0
	var r := Vector2(position.x, position.z).length()
	if r > limit:
		var cl: Vector2 = Vector2(position.x, position.z).normalized() * limit
		position.x = cl.x
		position.z = cl.y

	# Dorong keluar dari pohon & batu supaya tidak menembus objek.
	if _world != null and _world.has_method("resolve_ground"):
		var solved: Vector2 = _world.resolve_ground(position.x, position.z, 0.45)
		position.x = solved.x
		position.z = solved.y

	var ground: float = _world.ground_height(position.x, position.z) if _world else 0.0
	var on_ground := position.y <= ground + 0.01
	if on_ground:
		_vel_y = 0.0
		_jumps = 0
		position.y = ground
	else:
		var g := GRAVITY
		if _jumps >= 2 and _vel_y < 0:
			g = 6.0  # glide
		_vel_y -= g * delta
		position.y += _vel_y * delta
		if position.y < ground:
			position.y = ground
			_vel_y = 0.0

	if Input.is_key_pressed(KEY_SPACE) and _jumps < 2:
		if not _space_held:
			_vel_y = JUMP if _jumps == 0 else JUMP * 0.8
			_jumps += 1
			_space_held = true
	else:
		_space_held = false

	_animate(delta, on_ground)
	_update_camera()

var _space_held := false

func _animate(delta: float, on_ground: bool) -> void:
	if _model == null:
		return
	var t := Time.get_ticks_msec() / 1000.0
	var bob := 0.0
	if _moving and on_ground:
		bob = absf(sin(_walk_phase)) * 0.12
	_model.position.y = _base_y + bob
	_model.rotation.y = facing
	_model.rotation.z = lerpf(_model.rotation.z, -0.06 if _moving else 0.0, delta * 6)
	var flap := 0.0
	if not on_ground:
		flap = 0.5 + sin(t * 14) * 0.35
	elif _moving:
		flap = 0.12 + sin(_walk_phase) * 0.08
	if _wing_l:
		_wing_l.rotation.z = lerpf(_wing_l.rotation.z, -flap, delta * 10)
	if _wing_r:
		_wing_r.rotation.z = lerpf(_wing_r.rotation.z, flap, delta * 10)
	if _talk_t > 0.0:
		_talk_t -= delta
		if _jaw:
			_jaw.rotation.x = lerpf(_jaw.rotation.x, 0.3 + sin(t * 20) * 0.15, delta * 20)
	elif _jaw:
		_jaw.rotation.x = lerpf(_jaw.rotation.x, 0.0, delta * 10)
	if _head:
		_head.rotation.x = lerpf(_head.rotation.x, sin(t * 0.9) * 0.04, delta * 5)

func follow_cam_pos() -> Vector3:
	var target := position + Vector3(0, 1.2, 0)
	var off := Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * distance
	if _shake > 0.0:
		off += Vector3(randf_range(-1, 1), randf_range(-1, 1), randf_range(-1, 1)) * _shake * 0.5
	return target + off

func _update_camera() -> void:
	if _camera == null or _cine:
		return
	_camera.position = follow_cam_pos()
	_camera.look_at(position + Vector3(0, 1.2, 0), Vector3.UP)
