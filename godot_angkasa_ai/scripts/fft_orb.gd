class_name FftOrbVisualizer
extends Node3D

## Holographic FFT Audio Orb (Alternative mode when 3D character is turned OFF)
## Displays a glowing energy core surrounded by 16 radial FFT spectrum bars
## that react smoothly to Gemini 4 Live audio & microphone input.

var core_mesh: MeshInstance3D
var outer_ring: MeshInstance3D
var bars: Array[MeshInstance3D] = []
var mat_core: StandardMaterial3D
var mat_bar: StandardMaterial3D

var _spectrum: PackedFloat32Array = PackedFloat32Array([0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])
var _mic_level: float = 0.0
var _t: float = 0.0


func _ready() -> void:
	mat_core = StandardMaterial3D.new()
	mat_core.albedo_color = Color(0.20, 0.82, 1.0, 0.88)
	mat_core.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_core.emission_enabled = true
	mat_core.emission = Color(0.20, 0.85, 1.0)
	mat_core.emission_energy_multiplier = 2.0
	mat_core.roughness = 0.12

	mat_bar = StandardMaterial3D.new()
	mat_bar.albedo_color = Color(1.0, 0.78, 0.22, 0.90)
	mat_bar.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_bar.emission_enabled = true
	mat_bar.emission = Color(1.0, 0.80, 0.28)
	mat_bar.emission_energy_multiplier = 1.8

	var sphere := SphereMesh.new()
	sphere.radius = 0.36
	sphere.height = 0.72
	core_mesh = MeshInstance3D.new()
	core_mesh.mesh = sphere
	core_mesh.material_override = mat_core
	core_mesh.position = Vector3(0, 1.15, 0)
	add_child(core_mesh)

	var torus := TorusMesh.new()
	torus.inner_radius = 0.52
	torus.outer_radius = 0.56
	outer_ring = MeshInstance3D.new()
	outer_ring.mesh = torus
	outer_ring.material_override = mat_core
	outer_ring.position = Vector3(0, 1.15, 0)
	outer_ring.rotation_degrees = Vector3(90, 0, 0)
	add_child(outer_ring)

	# 16 radial FFT bars around the orb
	for i in range(16):
		var angle := float(i) / 16.0 * TAU
		var box := BoxMesh.new()
		box.size = Vector3(0.055, 0.26, 0.055)
		var bar := MeshInstance3D.new()
		bar.mesh = box
		bar.material_override = mat_bar
		bar.position = Vector3(cos(angle) * 0.68, 1.15 + sin(angle) * 0.68, 0)
		bar.rotation.z = angle - PI * 0.5
		add_child(bar)
		bars.append(bar)


func set_fft_spectrum(spec: PackedFloat32Array) -> void:
	if spec.size() >= 8:
		_spectrum = spec


func set_mic_level(lvl: float) -> void:
	_mic_level = clampf(lvl, 0.0, 1.0)


func set_state_color(col: Color) -> void:
	if mat_core:
		mat_core.albedo_color = Color(col.r, col.g, col.b, 0.88)
		mat_core.emission = Color(col.r, col.g, col.b)


func _process(delta: float) -> void:
	if not visible:
		return
	_t += delta
	var energy: float = _mic_level * 0.5
	for i in range(mini(8, _spectrum.size())):
		energy = maxf(energy, _spectrum[i])

	var core_s := 1.0 + sin(_t * 2.8) * 0.05 + energy * 0.32
	if core_mesh:
		core_mesh.scale = core_mesh.scale.lerp(Vector3(core_s, core_s, core_s), clampf(delta * 14.0, 0.0, 1.0))
	if outer_ring:
		outer_ring.rotation.z += delta * (0.6 + energy * 2.0)

	for i in range(bars.size()):
		var band_idx := i % 8
		var v := _spectrum[band_idx] if band_idx < _spectrum.size() else 0.0
		var target_h := 0.35 + maxf(v, _mic_level * 0.45) * 2.4
		bars[i].scale.y = lerpf(bars[i].scale.y, target_h, clampf(delta * 18.0, 0.0, 1.0))
