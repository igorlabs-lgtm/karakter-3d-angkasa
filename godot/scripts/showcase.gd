extends Node3D
## Layar Lebar (kiosk) untuk rig Angkasa: tanpa HUD, tanpa teks.
##
## Drag = orbit, scroll = zoom, klik/ketuk = Angkasa bicara & sayap bergerak, Esc = keluar.
## Mengharapkan res://assets/angkasa.glb hasil "Export .GLB" dari web studio. Node yang
## dicari memakai nama yang di-export dari three.js: Beak_Lower_Jaw, Head, Wing_Left,
## Wing_Right, Wing_Fore_Left/Right, Wing_Hand_Left/Right.

const GLB_PATH := "res://assets/angkasa.glb"
const LINES_PATH := "res://data/kiosk_lines.json"
const VOWELS := "aeiou"

@export var orbit_distance := 4.35
@export var idle_turn_speed := 0.16
@export var use_tts := true

var _pivot: Node3D
var _yaw := 0.0
var _pitch := -0.05
var _distance := orbit_distance
var _dragging := false
var _press_at := 0.0
var _press_pos := Vector2.ZERO
var _moved := 0.0

var _jaw: Node3D
var _head: Node3D
var _wing_l: Node3D
var _wing_r: Node3D
var _hand_l: Node3D
var _hand_r: Node3D

var _lines: PackedStringArray = PackedStringArray()
var _line_idx := 0
var _speaking := false
var _speak_t := 0.0
var _speak_len := 1.0
var _open := 0.0
var _shape: PackedFloat32Array = PackedFloat32Array()
var _tts_voice := ""


func _ready() -> void:
	_pivot = get_node_or_null("CameraPivot")
	_setup_lights()
	_load_character()
	_load_lines()
	_pick_voice()
	DisplayServer.window_set_mode(
		DisplayServer.WINDOW_MODE_FULLSCREEN, DisplayServer.WINDOW_MODE_WINDOWED
	)


func _setup_lights() -> void:
	var key := get_node_or_null("KeyLight")
	var fill := get_node_or_null("FillLight")
	var rim := get_node_or_null("RimLight")
	if key:
		key.rotation_degrees = Vector3(-52, 38, 0)
	if fill:
		fill.rotation_degrees = Vector3(-16, -128, 0)
	if rim:
		rim.rotation_degrees = Vector3(-24, 168, 0)


func _load_character() -> void:
	if not ResourceLoader.exists(GLB_PATH):
		push_warning("Belum ada %s — jalankan Export .GLB di web studio lalu salin ke godot/assets/." % GLB_PATH)
		return
	var scene := load(GLB_PATH) as PackedScene
	if scene == null:
		push_warning("Gagal memuat %s" % GLB_PATH)
		return
	var model := scene.instantiate()
	add_child(model)
	# The web rig is authored around a 2.4 HU tall character; keep it regardless of exporter scale.
	var box := _world_aabb(model)
	var height := maxf(box.size.y, 0.001)
	model.scale *= 2.4 / height
	box = _world_aabb(model)
	model.position += Vector3(-box.get_center().x, -box.position.y, -box.get_center().z)

	_jaw = _find_named(model, "Beak_Lower_Jaw")
	_head = _find_named(model, "Head")
	_wing_l = _find_named(model, "Wing_Left")
	_wing_r = _find_named(model, "Wing_Right")
	_hand_l = _find_named(model, "Wing_Hand_Left")
	_hand_r = _find_named(model, "Wing_Hand_Right")


func _load_lines() -> void:
	if not FileAccess.file_exists(LINES_PATH):
		_lines = PackedStringArray(["Halo! Aku Angkasa."])
		return
	var text := FileAccess.get_file_as_string(LINES_PATH)
	var parsed = JSON.parse_string(text)
	if typeof(parsed) != TYPE_DICTIONARY or not parsed.has("lines"):
		return
	for line in parsed["lines"]:
		_lines.append(String(line))


func _pick_voice() -> void:
	var voices := DisplayServer.tts_get_voices_for_language("id")
	if voices.is_empty():
		voices = DisplayServer.tts_get_voices_for_language("en")
	if not voices.is_empty():
		_tts_voice = voices[0]


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		get_tree().quit()
		return

	if event is InputEventMouseButton:
		match event.button_index:
			MOUSE_BUTTON_LEFT:
				_dragging = event.pressed
				if event.pressed:
					_press_at = Time.get_ticks_msec() / 1000.0
					_press_pos = event.global_position
					_moved = 0.0
				elif _moved < 14.0 and Time.get_ticks_msec() / 1000.0 - _press_at < 0.4:
					_react()
			MOUSE_BUTTON_WHEEL_UP:
				_distance = clampf(_distance - 0.35, 1.9, 8.5)
			MOUSE_BUTTON_WHEEL_DOWN:
				_distance = clampf(_distance + 0.35, 1.9, 8.5)
	elif event is InputEventMouseMotion and _dragging:
		_yaw -= event.relative.x * 0.0062
		_pitch = clampf(_pitch - event.relative.y * 0.0042, -0.62, 0.48)
		_moved += event.relative.length()


func _process(delta: float) -> void:
	if _pivot == null:
		return
	if not _dragging and not _speaking:
		_yaw += idle_turn_speed * delta
	_pivot.rotation.y = _yaw
	_pivot.rotation.x = _pitch
	var camera := _pivot.get_node_or_null("Camera3D")
	if camera:
		camera.position.z = _distance

	_animate(delta)


func _animate(delta: float) -> void:
	var t := Time.get_ticks_msec() / 1000.0
	var breath := sin(t * 1.35) * 0.5 + 0.5

	if _speaking:
		_speak_t += delta
		if _speak_t >= _speak_len:
			_speaking = false
			_open = 0.0
		else:
			var idx := int(_speak_t / _speak_len * float(_shape.size()))
			var target := 0.0
			if idx >= 0 and idx < _shape.size():
				target = _shape[idx]
			_open = lerp(_open, target, minf(1.0, delta * 22.0))

	if _jaw:
		_jaw.rotation.x = lerpf(_jaw.rotation.x, _open * 0.42, minf(1.0, delta * 18.0))
	if _head:
		var bob := sin(t * 0.9) * 0.05 + (_open * 0.05)
		_head.rotation.x = lerpf(_head.rotation.x, bob, minf(1.0, delta * 6.0))
		_head.rotation.z = lerpf(_head.rotation.z, sin(t * 0.53) * 0.05, minf(1.0, delta * 5.0))

	# Wings breathe when idle and lift into a gesture while talking.
	var lift := breath * 0.06
	if _speaking:
		lift += 0.22 + _open * 0.3
	if _wing_l:
		_wing_l.rotation.z = lerpf(_wing_l.rotation.z, -lift, minf(1.0, delta * 7.0))
	if _wing_r:
		_wing_r.rotation.z = lerpf(_wing_r.rotation.z, lift, minf(1.0, delta * 7.0))
	# The wing-tip hands trail the forearm slightly.
	if _hand_l:
		_hand_l.rotation.z = lerpf(_hand_l.rotation.z, -lift * 0.35, minf(1.0, delta * 4.5))
	if _hand_r:
		_hand_r.rotation.z = lerpf(_hand_r.rotation.z, lift * 0.35, minf(1.0, delta * 4.5))


func _react() -> void:
	if _lines.is_empty():
		return
	_line_idx = (_line_idx + 1) % _lines.size()
	var line: String = _lines[_line_idx]
	_build_shape(line)
	_speak_len = clampf(0.45 + float(line.length()) * 0.055, 0.9, 7.0)
	_speak_t = 0.0
	_speaking = true
	if use_tts and not _tts_voice.is_empty():
		DisplayServer.tts_speak(line, _tts_voice, 90.0, 1.25, 1.05, 1)


func _build_shape(line: String) -> void:
	_shape.resize(0)
	for ch in line.to_lower():
		if ch == " ":
			_shape.append(0.06)
		elif VOWELS.find(ch) >= 0:
			_shape.append(1.0)
		else:
			_shape.append(0.32)
	if _shape.is_empty():
		_shape.append(0.0)


func _find_named(node: Node, wanted: String) -> Node3D:
	if node.name == wanted:
		return node as Node3D
	for child in node.get_children():
		var found := _find_named(child, wanted)
		if found != null:
			return found
	return null


func _world_aabb(node: Node) -> AABB:
	var meshes: Array[MeshInstance3D] = []
	_collect_meshes(node, meshes)
	var acc := AABB()
	for i in meshes.size():
		var aabb: AABB = meshes[i].global_transform * meshes[i].get_aabb()
		acc = aabb if i == 0 else acc.merge(aabb)
	return acc


func _collect_meshes(node: Node, into: Array[MeshInstance3D]) -> void:
	if node is MeshInstance3D:
		into.append(node)
	for child in node.get_children():
		_collect_meshes(child, into)
