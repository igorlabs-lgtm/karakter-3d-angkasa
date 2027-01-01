extends Node3D
## Petualangan Pertama Avessia (episode 1) — orkestrator dunia, combat, alur misi,
## kartu edukatif, dan percakapan suara Gemini 4 Live yang membaca seluruh data sistem.

const EPISODE_PATH := "res://data/avessia_episode1.json"
const CONTEXT_PATH := "res://data/angkasa_context.json"

var _world: Node3D
var _player: Node3D
var _hud: CanvasLayer
var _ai: Node
var _episode: Dictionary
var _context: Dictionary
var _enemies: Array = []
var _boss: Node = null
var _stage := 0
var _poachers_dead := 0
var _rescue_step := 0
var _pending_talk := false
var _talking := false
var _landmark_seen := {}
var _ended := false

func _ready() -> void:
	_episode = _load_json(EPISODE_PATH)
	_context = _load_json(CONTEXT_PATH)
	_build_env()
	_world = preload("res://scripts/adventure_world.gd").new()
	add_child(_world)
	_player = preload("res://scripts/adventure_player.gd").new()
	_player.position = Vector3(0, 0, 10)
	add_child(_player)
	_player.setup(_world)
	_player.skill_used.connect(_on_skill)
	_player.hp_changed.connect(_on_hp)
	_hud = preload("res://scripts/adventure_hud.gd").new()
	add_child(_hud)
	_hud.skill_pressed.connect(func(id): _player.try_skill(id))
	_hud.ai_talk_pressed.connect(_toggle_talk)
	_hud.ai_key_saved.connect(_on_key)
	_hud.ai_text_submitted.connect(_on_ai_text)
	_hud.restart_pressed.connect(func(): get_tree().reload_current_scene())
	_ai = preload("res://scripts/adventure_ai.gd").new()
	add_child(_ai)
	_ai.transcript.connect(_on_transcript)
	_ai.state_changed.connect(_on_ai_state)
	_ai.talking_changed.connect(_on_talking)
	_spawn_poachers()
	_refresh_context()
	_enter_stage(0)
	_hud.show_card(_episode["title"], _episode["intro"] + "\n\nKontrol: WASD gerak, Shift lari, Space lompat/glide, drag mouse orbit, 1/2/3 skill, E interaksi, T bicara AI.")

func _load_json(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var p = JSON.parse_string(FileAccess.get_file_as_string(path))
	return p if typeof(p) == TYPE_DICTIONARY else {}

func _build_env() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var pm := ProceduralSkyMaterial.new()
	pm.sky_top_color = Color(0.3, 0.5, 0.8)
	pm.sky_horizon_color = Color(0.85, 0.87, 0.8)
	pm.ground_horizon_color = Color(0.8, 0.85, 0.75)
	pm.ground_bottom_color = Color(0.15, 0.2, 0.14)
	sky.sky_material = pm
	env.sky = sky
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.glow_enabled = true
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-52, 38, 0)
	sun.light_energy = 1.5
	sun.shadow_enabled = true
	add_child(sun)
	var fill := DirectionalLight3D.new()
	fill.rotation_degrees = Vector3(-16, -128, 0)
	fill.light_energy = 0.4
	add_child(fill)

func _spawn_poachers() -> void:
	var n: int = _episode.get("poachers", 3)
	var spots := [Vector3(-10, 0, 8), Vector3(8, 0, 6), Vector3(-6, 0, -8)]
	for i in n:
		var e := preload("res://scripts/adventure_enemy.gd").new()
		add_child(e)
		e.setup(_player, false, spots[i % spots.size()], _episode.get("poacher_hp", 60))
		e.died.connect(_on_enemy_died)
		e.attacked_player.connect(_on_player_hit)
		_enemies.append(e)

func _spawn_boss() -> void:
	_boss = preload("res://scripts/adventure_enemy.gd").new()
	add_child(_boss)
	_boss.setup(_player, true, _world.cage_pos + Vector3(0, 0, 4), _episode.get("boss_hp", 220))
	_boss.died.connect(_on_enemy_died)
	_boss.attacked_player.connect(_on_player_hit)
	_hud.set_boss(1.0, true)

func _enter_stage(idx: int) -> void:
	_stage = idx
	var stages: Array = _episode.get("stages", [])
	if idx >= stages.size():
		return
	var s: Dictionary = stages[idx]
	_hud.set_objective(s["objective"])
	if s.has("card"):
		_hud.show_card(s["card"]["title"], s["card"]["body"])
	if s["id"] == "defeat_boss" and _boss == null:
		_spawn_boss()
	if s["id"] == "victory":
		_ended = true
		_hud.show_end(true)
	_refresh_context()

func _on_skill(id: String) -> void:
	var origin: Vector3 = _player.position
	match id:
		"gust":
			for e in _all_enemies():
				if e.position.distance_to(origin) < 4.5:
					e.hit(25, 0.6)
			_player.talk(0.4)
		"dive":
			var dir: Vector3 = _player.forward_dir()
			_player.position += dir * 4.0
			for e in _all_enemies():
				var to_e: Vector3 = e.position - _player.position
				to_e.y = 0
				if to_e.length() < 3.0 and to_e.normalized().dot(dir) > 0.3:
					e.hit(45, 0.4)
		"screech":
			for e in _all_enemies():
				if e.position.distance_to(origin) < 9.0:
					e.hit(10, 2.5)
			_player.talk(0.6)
	_refresh_context()

func _all_enemies() -> Array:
	var list := _enemies.duplicate()
	if _boss != null and is_instance_valid(_boss):
		list.append(_boss)
	return list

func _on_enemy_died(enemy: Node) -> void:
	if enemy == _boss:
		_hud.set_boss(0.0, false)
		_enter_stage(2)
	else:
		_poachers_dead += 1
		if _poachers_dead >= int(_episode.get("poachers", 3)) and _stage == 0:
			_enter_stage(1)
	_refresh_context()

func _on_player_hit(dmg: float) -> void:
	if _ended:
		return
	_player.damage(dmg)
	if _player.hp <= 0:
		_ended = true
		_hud.show_end(false)

func _on_hp(hp: float) -> void:
	_hud.set_hp(hp)

func _process(delta: float) -> void:
	if _ended:
		return
	for id in ["gust", "dive", "screech"]:
		_hud.set_cooldown(id, _player.cooldown_frac(id))
	if _boss != null and is_instance_valid(_boss):
		_hud.set_boss(_boss.hp_frac(), true)
	if _stage == 2:
		_check_rescue()
	_check_landmarks()
	if _player.hp < _player.max_hp:
		_player.heal(delta * 1.5)

func _check_rescue() -> void:
	var near_cage: bool = _player.position.distance_to(_world.cage_pos) < 3.5
	var near_egg: bool = _player.position.distance_to(_world.egg_pos) < 2.5
	if _rescue_step == 0 and near_cage and Input.is_key_pressed(KEY_E):
		_rescue_step = 1
		_open_bottle()
	elif _rescue_step == 1 and near_egg and Input.is_key_pressed(KEY_E):
		_rescue_step = 2
		_collect_egg()

func _open_bottle() -> void:
	var tw := create_tween()
	tw.tween_property(_world.bottle_lid, "position:y", 3.4, 0.6)
	tw.parallel().tween_property(_world.bottle_lid, "rotation_degrees:z", 90, 0.6)
	tw.tween_property(_world.cockatoo, "position:y", 4.0, 1.2)
	tw.parallel().tween_property(_world.cockatoo, "scale", Vector3(1, 1, 1), 1.2)
	_hud.set_subtitle("Kakatua bebas! Sekarang ambil telurnya.")
	_player.talk(1.5)

func _collect_egg() -> void:
	var tw := create_tween()
	tw.tween_property(_world.egg, "position:y", 3.0, 0.6)
	tw.parallel().tween_property(_world.egg, "scale", Vector3(0.01, 0.01, 0.01), 0.6)
	tw.tween_callback(func(): _enter_stage(3))

func _check_landmarks() -> void:
	for lm in _episode.get("landmarks", []):
		var pos: Vector3 = _world.crystal_pos if lm["name"] == "Kristal Sanctuary" else Vector3(12, 0, 12)
		if not _landmark_seen.has(lm["name"]) and _player.position.distance_to(pos) < 4.0:
			_landmark_seen[lm["name"]] = true
			_hud.show_card(lm["card"]["title"], lm["card"]["body"])

func _refresh_context() -> void:
	var alive := 0
	for e in _enemies:
		if is_instance_valid(e) and not e.is_dead():
			alive += 1
	var stages: Array = _episode.get("stages", [])
	var stage_id: String = stages[_stage]["id"] if _stage < stages.size() else "victory"
	var state := {
		"episode": _episode.get("episode", 1),
		"region": _episode.get("region", ""),
		"stage": stage_id,
		"objective": stages[_stage]["objective"] if _stage < stages.size() else "",
		"player_hp": int(_player.hp),
		"poachers_alive": alive,
		"boss_alive": _boss != null and is_instance_valid(_boss) and not _boss.is_dead(),
		"rescue_step": _rescue_step,
	}
	var persona := "Kamu adalah Angkasa, sahabat petualangan anak. Jawab suara singkat ceria bahasa Indonesia (maks 2 kalimat). Kamu tahu seluruh data karakter & dunia di bawah, dan alur game saat ini; gunakan untuk menjawab dan menyemangati pemain.\n\nDATA KARAKTER:\n" + JSON.stringify(_context)
	_ai.set_context(persona, JSON.stringify(state) + "\nDATA DUNIA:\n" + JSON.stringify(_episode))

func _toggle_talk() -> void:
	if _talking:
		_ai.stop_mic()
		return
	_hud.toggle_ai_panel(true)
	if _ai.load_key() == "":
		_hud.set_ai_state("tempel API key dulu")
		return
	if _ai.is_live():
		_ai.start_mic()
	else:
		_pending_talk = true
		_ai.connect_live()

func _on_key(key: String) -> void:
	_ai.save_key(key)
	_hud.set_ai_state("key disimpan, menyambung…")
	_ai.connect_live()

func _on_ai_text(text: String) -> void:
	if text.strip_edges() == "":
		return
	_refresh_context()
	if _ai.is_live():
		_ai.send_text_turn(text)
	else:
		_pending_talk = false
		_ai.connect_live()
		_queued_text = text

var _queued_text := ""

func _on_ai_state(state: String) -> void:
	_hud.set_ai_state(state)
	if state == "ready":
		if _queued_text != "":
			var t := _queued_text
			_queued_text = ""
			_ai.send_text_turn(t)
		elif _pending_talk:
			_pending_talk = false
			_ai.start_mic()

func _on_talking(on: bool) -> void:
	_talking = on
	_hud.set_talking(on)

func _on_transcript(text: String) -> void:
	_hud.set_subtitle(text)
	_player.talk(1.2)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed:
		match event.keycode:
			KEY_ESCAPE:
				get_tree().quit()
			KEY_1, KEY_J:
				_player.try_skill("gust")
			KEY_2, KEY_K:
				_player.try_skill("dive")
			KEY_3, KEY_L:
				_player.try_skill("screech")
			KEY_T:
				_toggle_talk()
