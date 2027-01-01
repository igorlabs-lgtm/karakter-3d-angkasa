extends RefCounted
## Efek visual ringan berbasis tween (tanpa aset): cincin AoE, percikan, angka damage,
## dan proyektil. Semua node di-parent ke dunia lalu dibersihkan otomatis.

static func _glow_mat(color: Color, alpha := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(color.r, color.g, color.b, alpha)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.emission_enabled = true
	m.emission = color
	m.emission_energy_multiplier = 1.6
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

static func ring(parent: Node3D, pos: Vector3, color: Color, radius: float, dur := 0.45) -> void:
	var mesh := CylinderMesh.new()
	mesh.top_radius = 1.0
	mesh.bottom_radius = 1.0
	mesh.height = 0.06
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := _glow_mat(color, 0.85)
	mi.material_override = mat
	mi.position = pos + Vector3(0, 0.12, 0)
	mi.scale = Vector3(0.2, 1, 0.2)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	var tw := parent.create_tween()
	tw.set_parallel(true)
	tw.tween_property(mi, "scale", Vector3(radius, 1, radius), dur).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(mat, "albedo_color:a", 0.0, dur)
	tw.chain().tween_callback(mi.queue_free)

static func burst(parent: Node3D, pos: Vector3, color: Color, count := 10, speed := 5.0) -> void:
	for i in count:
		var mesh := SphereMesh.new()
		mesh.radius = 0.09
		mesh.height = 0.18
		var mi := MeshInstance3D.new()
		mi.mesh = mesh
		var mat := _glow_mat(color, 1.0)
		mi.material_override = mat
		mi.position = pos + Vector3(0, 0.8, 0)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		parent.add_child(mi)
		var a := randf() * TAU
		var up := 0.4 + randf() * 0.8
		var dir := Vector3(cos(a), up, sin(a)).normalized() * speed * (0.6 + randf() * 0.7)
		var tw := parent.create_tween()
		tw.set_parallel(true)
		tw.tween_property(mi, "position", mi.position + dir * 0.5 + Vector3(0, -0.6, 0), 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		tw.tween_property(mi, "scale", Vector3(0.05, 0.05, 0.05), 0.5)
		tw.tween_property(mat, "albedo_color:a", 0.0, 0.5)
		tw.chain().tween_callback(mi.queue_free)

static func damage(parent: Node3D, pos: Vector3, amount: int, color := Color(1, 0.9, 0.4)) -> void:
	var l := Label3D.new()
	l.text = str(amount)
	l.font_size = 64
	l.pixel_size = 0.012
	l.modulate = color
	l.outline_size = 12
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.position = pos + Vector3(randf_range(-0.4, 0.4), 2.2, randf_range(-0.4, 0.4))
	parent.add_child(l)
	var tw := parent.create_tween()
	tw.set_parallel(true)
	tw.tween_property(l, "position:y", l.position.y + 1.4, 0.8).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "modulate:a", 0.0, 0.8).set_delay(0.25)
	tw.chain().tween_callback(l.queue_free)

static func projectile(parent: Node3D, from: Vector3, to: Vector3, color: Color, dur := 0.4, on_hit := Callable()) -> void:
	var mesh := SphereMesh.new()
	mesh.radius = 0.16
	mesh.height = 0.32
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _glow_mat(color, 1.0)
	mi.position = from + Vector3(0, 1.2, 0)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	var tw := parent.create_tween()
	tw.tween_property(mi, "position", to + Vector3(0, 1.0, 0), dur).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_callback(_proj_hit.bind(parent, to, color, on_hit, mi))

static func _proj_hit(parent: Node3D, to: Vector3, color: Color, on_hit: Callable, mi: MeshInstance3D) -> void:
	burst(parent, to, color, 6, 3.0)
	if on_hit.is_valid():
		on_hit.call()
	mi.queue_free