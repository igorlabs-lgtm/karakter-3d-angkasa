extends Node3D
## Pemburu jahat (dan Kepala Pemburu sebagai boss). AI sederhana: patrol -> chase ->
## attack -> stunned -> die. Damage ke pemain dikirim lewat signal agar diatur pusat.

signal died(enemy: Node)
signal attacked_player(damage: float)

var is_boss := false
var ranged := false
var taunts: Array = []
var hp := 60.0
var max_hp := 60.0
var speed := 3.4
var aggro := 11.0
var attack_range := 2.0
var attack_damage := 8.0
var _spawn := Vector3.ZERO
var _state := "patrol"
var _stun := 0.0
var _atk_cd := 0.0
var _patrol_target := Vector3.ZERO
var _patrol_t := 0.0
var _dead := false
var _flash := 0.0
var _body_mat: StandardMaterial3D
var _root: Node3D
var _player: Node3D

func setup(player: Node3D, boss: bool, spawn: Vector3, cfg_hp: float, is_ranged := false) -> void:
	_player = player
	is_boss = boss
	ranged = is_ranged
	_spawn = spawn
	position = spawn
	hp = cfg_hp
	max_hp = cfg_hp
	if boss:
		speed = 2.6
		aggro = 16.0
		attack_range = 2.6
		attack_damage = 16.0
		taunts = ["Heh! Burung kecil berani melawan Kepala Pemburu? Sarangmu akan kujual!", "Kakatua ini akan kubawa ke pasar gelap. Mundur atau kau ikut masuk kandang!", "Alam tidak butuh penjaga sepertimu. Uang lebih penting dari burung bodoh itu!"]
	elif ranged:
		speed = 2.8
		aggro = 13.0
		attack_range = 8.0
		attack_damage = 7.0
		taunts = ["Diam di tempat! Jaringku tidak pernah meleset!", "Burung kecil kok cari gara-gara? Pergi sebelum kupanah!", "Kau pikir bisa selamat dari ketapelku? Coba saja!"]
	else:
		taunts = ["Jangan dekat-dekat! Sanctuary ini sekarang milik kami!", "Kami hanya mencari makan, tapi kakatua itu lebih mahal!", "Mundur, unggas! Penjara botol sudah menunggu temanmu!"]
	_build()
	_patrol_target = spawn

func _mat(c: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = 0.8
	return m

func _base_color() -> Color:
	if is_boss:
		return Color(0.35, 0.2, 0.16)
	if ranged:
		return Color(0.28, 0.4, 0.24)
	return Color(0.4, 0.32, 0.22)

func _build() -> void:
	_root = Node3D.new()
	add_child(_root)
	var s := 1.6 if is_boss else 1.0
	_root.scale = Vector3(s, s, s)
	_body_mat = _mat(_base_color())
	var body := CylinderMesh.new()
	body.top_radius = 0.4
	body.bottom_radius = 0.5
	body.height = 1.3
	var bmi := MeshInstance3D.new()
	bmi.mesh = body
	bmi.material_override = _body_mat
	bmi.position = Vector3(0, 0.9, 0)
	_root.add_child(bmi)
	var head := SphereMesh.new()
	head.radius = 0.32
	head.height = 0.6
	var hmi := MeshInstance3D.new()
	hmi.mesh = head
	hmi.material_override = _mat(Color(0.7, 0.55, 0.4))
	hmi.position = Vector3(0, 1.8, 0)
	_root.add_child(hmi)
	var hat := CylinderMesh.new()
	hat.top_radius = 0.0
	hat.bottom_radius = 0.45
	hat.height = 0.4
	var hatmi := MeshInstance3D.new()
	hatmi.mesh = hat
	hatmi.material_override = _mat(Color(0.2, 0.15, 0.1))
	hatmi.position = Vector3(0, 2.1, 0)
	_root.add_child(hatmi)
	for side in [-1, 1]:
		var arm := CylinderMesh.new()
		arm.top_radius = 0.1
		arm.bottom_radius = 0.12
		arm.height = 0.9
		var ami := MeshInstance3D.new()
		ami.mesh = arm
		ami.material_override = _body_mat
		ami.position = Vector3(0.5 * side, 1.1, 0)
		ami.rotation_degrees = Vector3(0, 0, 20 * side)
		_root.add_child(ami)
	# Jaring pemburu di punggung.
	var net := SphereMesh.new()
	net.radius = 0.4
	net.height = 0.5
	var nmi := MeshInstance3D.new()
	nmi.mesh = net
	nmi.material_override = _mat(Color(0.5, 0.45, 0.3))
	nmi.position = Vector3(0, 1.2, -0.5)
	nmi.scale = Vector3(1, 1, 0.4)
	_root.add_child(nmi)
	if ranged:
		var sling := CylinderMesh.new()
		sling.top_radius = 0.05
		sling.bottom_radius = 0.06
		sling.height = 1.0
		var smi := MeshInstance3D.new()
		smi.mesh = sling
		smi.material_override = _mat(Color(0.3, 0.22, 0.12))
		smi.position = Vector3(0.55, 1.3, 0.3)
		smi.rotation_degrees = Vector3(20, 0, -15)
		_root.add_child(smi)

func taunt() -> String:
	return str(taunts[randi() % taunts.size()])

func push(dir: Vector3, dist: float) -> void:
	if _dead:
		return
	position += dir * dist

func hit(dmg: float, stun: float) -> void:
	if _dead:
		return
	hp = maxf(0.0, hp - dmg)
	_stun = maxf(_stun, stun)
	_flash = 0.15
	if hp <= 0.0:
		_die()

func _die() -> void:
	_dead = true
	_state = "dead"
	died.emit(self)
	var tw := create_tween()
	tw.tween_property(_root, "scale", Vector3(0.01, 0.01, 0.01), 0.5)
	tw.tween_callback(queue_free)

func hp_frac() -> float:
	return hp / max_hp

func is_dead() -> bool:
	return _dead

func _physics_process(delta: float) -> void:
	if _dead or _player == null:
		return
	_atk_cd = maxf(0.0, _atk_cd - delta)
	_flash = maxf(0.0, _flash - delta)
	_body_mat.albedo_color = Color(1, 0.4, 0.4) if _flash > 0 else _base_color()
	if _stun > 0.0:
		_stun -= delta
		_state = "stunned"
		return
	var to_player := _player.position - position
	to_player.y = 0
	var dist := to_player.length()
	if dist < aggro:
		_state = "chase"
		_face(to_player)
		if ranged:
			if dist > attack_range:
				position += to_player.normalized() * speed * delta
			elif dist < attack_range * 0.5:
				position -= to_player.normalized() * speed * 0.7 * delta
			elif _atk_cd <= 0.0:
				_atk_cd = 1.6
				_state = "attack"
				var V := preload("res://scripts/adventure_vfx.gd")
				V.projectile(get_parent(), position, _player.position, Color(0.85, 0.95, 0.35), 0.4, func(): attacked_player.emit(attack_damage))
		else:
			if dist > attack_range:
				position += to_player.normalized() * speed * delta
			elif _atk_cd <= 0.0:
				_atk_cd = 1.3
				_state = "attack"
				attacked_player.emit(attack_damage)
	else:
		_state = "patrol"
		_patrol_t -= delta
		if _patrol_t <= 0.0:
			_patrol_t = 3.0
			var a := randf() * TAU
			_patrol_target = _spawn + Vector3(cos(a) * 4, 0, sin(a) * 4)
		var to_t := _patrol_target - position
		to_t.y = 0
		if to_t.length() > 0.4:
			position += to_t.normalized() * speed * 0.5 * delta
			_face(to_t)
	position.y = 0.0
	_root.position.y = absf(sin(Time.get_ticks_msec() / 1000.0 * 6)) * 0.06

func _face(dir: Vector3) -> void:
	if dir.length() > 0.01:
		_root.rotation.y = atan2(dir.x, dir.z)
