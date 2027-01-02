extends Node3D
## Dunia prosedural Heart of Avessia untuk episode 1. Semua mesh dibuat dari primitif
## supaya tidak perlu aset eksternal; karakter pemain tetap memakai GLB Angkasa.

var cage: Node3D
var bottle: Node3D
var bottle_lid: Node3D
var cockatoo: Node3D
var egg: Node3D
var crystal: MeshInstance3D
var cage_pos := Vector3(22, 0, -16)
var egg_pos := Vector3(26, 0, -12)
var crystal_pos := Vector3(0, 0, 0)

const ARENA_RADIUS := 46.0

func _ready() -> void:
	_build_ground()
	_build_mountains()
	_build_flora()
	_build_details()
	_build_ruins()
	_build_crystal()
	_build_camp()
	_build_rescue()

func ground_height(_x: float, _z: float) -> float:
	return 0.0

# --- COLLIDER DUNIA ----------------------------------------------------------
# Dunia ini dibuat tanpa node fisika (semua gerak dihitung manual), jadi
# collider berupa lingkaran XZ yang didaftarkan saat objek ditempatkan.
# Berguna supaya pemain tidak menembus pohon dan batu.
var solids: Array[Dictionary] = []

func add_solid(x: float, z: float, r: float) -> void:
	solids.append({"x": x, "z": z, "r": r})

func resolve_ground(x: float, z: float, radius: float = 0.45) -> Vector2:
	var px := x
	var pz := z
	# 2 lintasan: dorongan keluar dari satu objek bisa mendorong ke objek lain.
	for pass_i in 2:
		for s in solids:
			var dx := px - float(s["x"])
			var dz := pz - float(s["z"])
			var mn: float = float(s["r"]) + radius
			var d := sqrt(dx * dx + dz * dz)
			if d >= mn:
				continue
			if d < 0.0001:
				px = float(s["x"]) + mn
				continue
			px = float(s["x"]) + dx / d * mn
			pz = float(s["z"]) + dz / d * mn
	return Vector2(px, pz)

func _mat(color: Color, rough := 0.85, emissive := Color.BLACK, emit_energy := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	if emit_energy > 0.0:
		m.emission_enabled = true
		m.emission = emissive
		m.emission_energy_multiplier = emit_energy
	return m

func _put(mesh: Mesh, mat: Material, pos: Vector3, scl := Vector3.ONE, rot := Vector3.ZERO, parent: Node = null) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.position = pos
	mi.scale = scl
	mi.rotation_degrees = rot
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	(parent if parent else self).add_child(mi)
	return mi

func _build_ground() -> void:
	var disc := CylinderMesh.new()
	disc.top_radius = ARENA_RADIUS + 5
	disc.bottom_radius = ARENA_RADIUS + 8
	disc.height = 1.2
	_put(disc, _mat(Color(0.24, 0.34, 0.22)), Vector3(0, -0.6, 0))
	var ring := CylinderMesh.new()
	ring.top_radius = ARENA_RADIUS + 10
	ring.bottom_radius = ARENA_RADIUS + 16
	ring.height = 0.6
	_put(ring, _mat(Color(0.16, 0.24, 0.16)), Vector3(0, -1.1, 0))

func _build_mountains() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 3
	for i in 10:
		var a := float(i) / 10.0 * TAU + rng.randf_range(-0.25, 0.25)
		var r := ARENA_RADIUS + 30.0 + rng.randf() * 12.0
		var p := Vector3(cos(a) * r, 0, sin(a) * r)
		var h := 26.0 + rng.randf() * 22.0
		var mtn := CylinderMesh.new()
		mtn.top_radius = 2.0
		mtn.bottom_radius = 16.0 + rng.randf() * 10.0
		mtn.height = h
		var shade := 0.22 + rng.randf() * 0.16
		_put(mtn, _mat(Color(shade, shade * 1.25, shade * 0.85)), p + Vector3(0, h * 0.5 - 1.0, 0), Vector3.ONE, Vector3(0, rng.randf() * 360, 0))
		var snow := CylinderMesh.new()
		snow.top_radius = 0.0
		snow.bottom_radius = 4.0
		snow.height = 6.0
		_put(snow, _mat(Color(0.9, 0.93, 0.92)), p + Vector3(0, h - 2.2, 0), Vector3.ONE, Vector3(0, rng.randf() * 360, 0))

func _tree(pos: Vector3, s: float) -> void:
	add_solid(pos.x, pos.z, 0.32 * s)
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.22
	trunk.bottom_radius = 0.32
	trunk.height = 2.4
	_put(trunk, _mat(Color(0.35, 0.24, 0.14)), pos + Vector3(0, 1.2 * s, 0), Vector3(s, s, s))
	var fol := CylinderMesh.new()
	fol.top_radius = 0.0
	fol.bottom_radius = 1.7
	fol.height = 3.4
	_put(fol, _mat(Color(0.18, 0.42, 0.2)), pos + Vector3(0, 3.6 * s, 0), Vector3(s, s, s))
	var fol2 := CylinderMesh.new()
	fol2.top_radius = 0.0
	fol2.bottom_radius = 1.2
	fol2.height = 2.4
	_put(fol2, _mat(Color(0.22, 0.5, 0.24)), pos + Vector3(0, 5.0 * s, 0), Vector3(s, s, s))

func _build_flora() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	_tree(Vector3(12, 0, 12), 3.0)
	for i in 52:
		var a := rng.randf() * TAU
		var r := 14.0 + rng.randf() * 30.0
		var p := Vector3(cos(a) * r, 0, sin(a) * r)
		if p.distance_to(cage_pos) < 7 or p.distance_to(crystal_pos) < 6 or p.distance_to(Vector3(12, 0, 12)) < 8:
			continue
		_tree(p, 0.8 + rng.randf() * 0.7)
	for i in 30:
		var a := rng.randf() * TAU
		var r := 7.0 + rng.randf() * 34.0
		var rock := SphereMesh.new()
		rock.radius = 0.6
		rock.height = 0.9
		var rp := Vector3(cos(a) * r, 0.2, sin(a) * r)
		_put(rock, _mat(Color(0.42, 0.42, 0.4)), rp, Vector3(1, 0.7, 1.2))
		add_solid(rp.x, rp.z, 0.72)

func _build_details() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 21
	var grass_mat := _mat(Color(0.3, 0.5, 0.24), 0.9)
	var grass_mat2 := _mat(Color(0.36, 0.56, 0.28), 0.9)
	for i in 300:
		var a := rng.randf() * TAU
		var r := 3.0 + rng.randf() * 41.0
		var p := Vector3(cos(a) * r, 0, sin(a) * r)
		if p.distance_to(cage_pos) < 5 or p.distance_to(crystal_pos) < 3:
			continue
		var blade := CylinderMesh.new()
		blade.top_radius = 0.0
		blade.bottom_radius = 0.12
		blade.height = 0.5
		var mi := _put(blade, grass_mat if i % 2 else grass_mat2, p + Vector3(0, 0.22, 0), Vector3(1, 0.7 + rng.randf() * 0.8, 1), Vector3(0, rng.randf() * 360, rng.randf_range(-12, 12)))
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var flower_colors := [Color(0.95, 0.5, 0.6), Color(0.98, 0.85, 0.3), Color(0.7, 0.5, 0.95), Color(0.95, 0.95, 0.95)]
	for i in 90:
		var a := rng.randf() * TAU
		var r := 5.0 + rng.randf() * 38.0
		var p := Vector3(cos(a) * r, 0, sin(a) * r)
		if p.distance_to(cage_pos) < 5:
			continue
		var stem := CylinderMesh.new()
		stem.top_radius = 0.02
		stem.bottom_radius = 0.03
		stem.height = 0.4
		_put(stem, _mat(Color(0.25, 0.45, 0.2)), p + Vector3(0, 0.2, 0))
		var bloom := SphereMesh.new()
		bloom.radius = 0.12
		bloom.height = 0.2
		var fm := _put(bloom, _mat(flower_colors[i % flower_colors.size()], 0.6), p + Vector3(0, 0.45, 0))
		fm.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var pond_pos := Vector3(-14, 0, -20)
	var pond := CylinderMesh.new()
	pond.top_radius = 4.6
	pond.bottom_radius = 5.2
	pond.height = 0.2
	_put(pond, _mat(Color(0.2, 0.5, 0.6), 0.1, Color(0.15, 0.5, 0.6), 0.5), pond_pos + Vector3(0, 0.02, 0))
	var pond_light := OmniLight3D.new()
	pond_light.light_color = Color(0.3, 0.7, 0.8)
	pond_light.light_energy = 1.0
	pond_light.omni_range = 9
	pond_light.position = pond_pos + Vector3(0, 0.6, 0)
	add_child(pond_light)
	var stream := BoxMesh.new()
	stream.size = Vector3(1.6, 0.12, 14.0)
	var smi := _put(stream, _mat(Color(0.2, 0.5, 0.6), 0.1, Color(0.15, 0.5, 0.6), 0.5), Vector3(-10, 0.02, -12), Vector3.ONE, Vector3(0, 24, 0))
	smi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for i in 22:
		var a := rng.randf() * TAU
		var r := 10.0 + rng.randf() * 32.0
		var p := Vector3(cos(a) * r, 0, sin(a) * r)
		var stem := CylinderMesh.new()
		stem.top_radius = 0.06
		stem.bottom_radius = 0.08
		stem.height = 0.3
		_put(stem, _mat(Color(0.9, 0.88, 0.8)), p + Vector3(0, 0.15, 0))
		var cap := SphereMesh.new()
		cap.radius = 0.18
		cap.height = 0.2
		_put(cap, _mat(Color(0.85, 0.3, 0.25), 0.5, Color(0.8, 0.3, 0.2), 0.4), p + Vector3(0, 0.32, 0), Vector3(1, 0.6, 1))

func _build_ruins() -> void:
	for i in 10:
		var a := float(i) / 10.0 * TAU
		var p := Vector3(cos(a) * 14.0, 0, sin(a) * 14.0)
		var col := CylinderMesh.new()
		col.top_radius = 0.5
		col.bottom_radius = 0.6
		col.height = 3.2
		_put(col, _mat(Color(0.62, 0.6, 0.52)), p + Vector3(0, 1.6, 0))
		var cap := BoxMesh.new()
		cap.size = Vector3(1.4, 0.3, 1.4)
		_put(cap, _mat(Color(0.68, 0.66, 0.56)), p + Vector3(0, 3.3, 0))

func _build_crystal() -> void:
	var prism := PrismMesh.new()
	prism.size = Vector3(1.4, 3.0, 1.4)
	crystal = _put(prism, _mat(Color(0.4, 0.9, 0.85), 0.2, Color(0.3, 0.95, 0.85), 2.2), crystal_pos + Vector3(0, 1.6, 0), Vector3.ONE, Vector3(0, 30, 0))
	var base := CylinderMesh.new()
	base.top_radius = 1.6
	base.bottom_radius = 2.0
	base.height = 0.5
	_put(base, _mat(Color(0.5, 0.5, 0.46)), crystal_pos + Vector3(0, 0.25, 0))
	var light := OmniLight3D.new()
	light.light_color = Color(0.4, 0.95, 0.85)
	light.light_energy = 2.0
	light.omni_range = 12
	light.position = crystal_pos + Vector3(0, 2.4, 0)
	add_child(light)

func _build_camp() -> void:
	var camp := Vector3(-14, 0, 12)
	for i in 3:
		var tent := PrismMesh.new()
		tent.size = Vector3(2.6, 2.0, 2.6)
		_put(tent, _mat(Color(0.45, 0.3, 0.18)), camp + Vector3(i * 3.2 - 3, 1.0, (i % 2) * 2.4), Vector3.ONE, Vector3(0, 20 * i, 0))
	var fire := OmniLight3D.new()
	fire.light_color = Color(1, 0.55, 0.2)
	fire.light_energy = 1.6
	fire.omni_range = 8
	fire.position = camp + Vector3(0, 0.8, 0)
	add_child(fire)

func _build_rescue() -> void:
	cage = Node3D.new()
	cage.position = cage_pos
	add_child(cage)
	var base := BoxMesh.new()
	base.size = Vector3(3.0, 0.3, 3.0)
	_put(base, _mat(Color(0.3, 0.2, 0.12)), Vector3(0, 0.15, 0), Vector3.ONE, Vector3.ZERO, cage)
	var bar_mat := _mat(Color(0.25, 0.25, 0.28), 0.4)
	for i in 5:
		for side in 4:
			var bar := BoxMesh.new()
			bar.size = Vector3(0.08, 2.6, 0.08)
			var t := float(i) / 4.0 * 2.8 - 1.4
			var p := Vector3.ZERO
			match side:
				0: p = Vector3(t, 1.6, -1.4)
				1: p = Vector3(t, 1.6, 1.4)
				2: p = Vector3(-1.4, 1.6, t)
				3: p = Vector3(1.4, 1.6, t)
			_put(bar, bar_mat, p, Vector3.ONE, Vector3.ZERO, cage)
	var top := BoxMesh.new()
	top.size = Vector3(3.0, 0.15, 3.0)
	_put(top, bar_mat, Vector3(0, 2.95, 0), Vector3.ONE, Vector3.ZERO, cage)

	# Botol kaca berisi kakatua.
	bottle = Node3D.new()
	bottle.position = Vector3(0, 0.3, 0)
	cage.add_child(bottle)
	var glass := StandardMaterial3D.new()
	glass.albedo_color = Color(0.7, 0.85, 0.9, 0.28)
	glass.roughness = 0.1
	glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var body := CylinderMesh.new()
	body.top_radius = 0.7
	body.bottom_radius = 0.8
	body.height = 1.8
	_put(body, glass, Vector3(0, 0.9, 0), Vector3.ONE, Vector3.ZERO, bottle)
	var neck := CylinderMesh.new()
	neck.top_radius = 0.3
	neck.bottom_radius = 0.5
	neck.height = 0.5
	_put(neck, glass, Vector3(0, 2.0, 0), Vector3.ONE, Vector3.ZERO, bottle)
	bottle_lid = _put(CylinderMesh.new(), _mat(Color(0.5, 0.35, 0.2)), Vector3(0, 2.3, 0), Vector3(0.7, 0.2, 0.7), Vector3.ZERO, bottle)

	cockatoo = _build_cockatoo()
	cockatoo.position = Vector3(0, 0.5, 0)
	cockatoo.scale = Vector3(0.5, 0.5, 0.5)
	bottle.add_child(cockatoo)

	# Telur di pedestal terpisah.
	var ped := CylinderMesh.new()
	ped.top_radius = 0.5
	ped.bottom_radius = 0.7
	ped.height = 1.0
	_put(ped, _mat(Color(0.55, 0.53, 0.48)), egg_pos + Vector3(0, 0.5, 0))
	var egg_mesh := SphereMesh.new()
	egg_mesh.radius = 0.35
	egg_mesh.height = 0.5
	egg = _put(egg_mesh, _mat(Color(0.95, 0.92, 0.85), 0.5), egg_pos + Vector3(0, 1.25, 0))

func _build_cockatoo() -> Node3D:
	var bird := Node3D.new()
	var white := _mat(Color(0.96, 0.96, 0.94), 0.6)
	var body := SphereMesh.new()
	body.radius = 0.6
	body.height = 1.0
	_put(body, white, Vector3(0, 0.6, 0), Vector3(1, 1.1, 1.3), Vector3.ZERO, bird)
	var head := SphereMesh.new()
	head.radius = 0.4
	head.height = 0.7
	_put(head, white, Vector3(0, 1.3, 0.4), Vector3.ONE, Vector3.ZERO, bird)
	var crest_mat := _mat(Color(0.98, 0.85, 0.3), 0.6)
	for i in 3:
		var crest := CylinderMesh.new()
		crest.top_radius = 0.0
		crest.bottom_radius = 0.08
		crest.height = 0.5
		_put(crest, crest_mat, Vector3(0, 1.7, 0.3 - i * 0.12), Vector3.ONE, Vector3(-20 + i * 15, 0, 0), bird)
	var beak := CylinderMesh.new()
	beak.top_radius = 0.0
	beak.bottom_radius = 0.14
	beak.height = 0.3
	_put(beak, _mat(Color(0.25, 0.25, 0.28), 0.4), Vector3(0, 1.25, 0.78), Vector3.ONE, Vector3(90, 0, 0), bird)
	for s in [-1, 1]:
		var wing := SphereMesh.new()
		wing.radius = 0.3
		wing.height = 0.8
		_put(wing, white, Vector3(0.55 * s, 0.7, 0), Vector3(0.5, 1, 1.2), Vector3.ZERO, bird)
	return bird
