extends Node3D

## Main Controller for INGGI 3D AI Projector Edition (Godot 4.3)
## - Ready-to-use Gemini 4 Live (voice: Leda) with auto-loaded .env.local beside .exe
## - Real-time FFT Lip-Sync with adjustable Threshold (active up-down mouth movement)
## - Separate 3D Character (.GLB) and 3D Background (.GLB) importers + full BG 3D Transform Panel
## - Toggleable Visual Modes: Inggi 3D / Orb FFT (Tanpa 3D) / Custom Karakter .GLB
## - Transparent / Pure-Black Projector rendering, Mirror Flip, Fullscreen, Auto-Hide HUD, 3-Min Auto-Sleep

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var camera: Camera3D = $Camera3D
@onready var stage_pivot: Node3D = $StagePivot
@onready var angkasa_rig: AngkasaRig = $StagePivot/AngkasaRig
@onready var fft_orb: FftOrbVisualizer = $StagePivot/FftOrb
@onready var custom_char_root: Node3D = $StagePivot/CustomCharRoot
@onready var bg_3d_root: Node3D = $Bg3DRoot
@onready var gemini_client: GeminiLiveClient = $GeminiLiveClient
@onready var supabase_client: SupabaseClient = $SupabaseClient

var hud_layer: CanvasLayer
var hud_panel: PanelContainer
var corner_toggle_btn: Button
var status_label: Label
var timer_label: Label
var mic_meter: ProgressBar
var subtitle_label: Label
var speech_bubble_panel: PanelContainer
var speech_bubble_style: StyleBoxFlat
var speech_badge_panel: PanelContainer
var speech_badge_style: StyleBoxFlat
var speech_badge_label: Label
var speech_tail_poly: Polygon2D
var btn_power: Button
var btn_mic: Button
var btn_display_mode: Button
var btn_bg_mode: Button
var btn_mirror: Button
var btn_pedestal: Button
var btn_fullscreen: Button
var btn_persona: Button
var btn_bg3d_panel: Button
var input_text: LineEdit

# File dialogs (separate for Character .GLB vs Background 3D .GLB)
var file_dialog_char: FileDialog
var file_dialog_bg: FileDialog

# Settings & Persona Modal
var settings_panel: PanelContainer
var edit_api_key: LineEdit
var edit_voice: LineEdit
var edit_timeout: SpinBox
var edit_persona_name: LineEdit
var opt_persona_preset: OptionButton
var edit_persona_prompt: TextEdit
var edit_sb_url: LineEdit
var edit_sb_key: LineEdit

# Separate 3D Background (.GLB) Settings Panel
var bg_panel: PanelContainer
var btn_bg3d_vis: Button
var sl_bg_scale: HSlider
var sl_bg_x: HSlider
var sl_bg_y: HSlider
var sl_bg_z: HSlider
var sl_bg_rot: HSlider

# Calibration sliders
var slider_scale: HSlider
var slider_y: HSlider
var slider_fft_th: HSlider

# Database Image Materials (Right-side viewer + Manual Input & Settings panel)
var media_board_panel: PanelContainer
var media_tex_rect: TextureRect
var media_title_lbl: Label
var media_counter_lbl: Label
var media_panel: PanelContainer
var file_dialog_img: FileDialog
var edit_media_title: LineEdit
var edit_media_desc: LineEdit
var edit_media_url: LineEdit
var btn_media_vis: Button
var btn_media_play: Button
var sl_media_interval: HSlider
var sl_media_width: HSlider
var sl_media_x: HSlider
var sl_media_y: HSlider
var _http_img_loader: HTTPRequest
var media_items: Array = []
var media_index: int = 0
var media_visible: bool = false
var media_autoplay: bool = false
var media_interval: float = 5.0
var _media_timer: float = 0.0

var cfg: Dictionary = {}
var hud_visible: bool = true
var has_custom_char: bool = false
var has_bg_glb: bool = false
var bg_visible: bool = true
var session_remaining: float = 180.0
var session_elapsed: float = 0.0
var session_running: bool = false
var _dragging_rotate: bool = false
var _last_mouse_x: float = 0.0
var _subtitle_clear_timer: float = 0.0


func _ready() -> void:
	cfg = ConfigLoader.load_config()
	session_remaining = float(cfg.get("session_timeout_seconds", 180.0))

	_http_img_loader = HTTPRequest.new()
	_http_img_loader.name = "MediaImageLoader"
	add_child(_http_img_loader)
	_http_img_loader.request_completed.connect(_on_media_image_downloaded)

	_build_hud()
	_build_file_dialogs()
	_connect_signals()
	_apply_projector_settings()

	supabase_client.configure(str(cfg.get("supabase_url", "")), str(cfg.get("supabase_key", "")))
	if supabase_client.is_configured():
		supabase_client.fetch_latest_preset()
		supabase_client.fetch_presentation_images()

	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	fft_orb.set_state_color(Color(0.36, 0.72, 0.89))

	var has_key := not str(cfg.get("gemini_api_key", "")).strip_edges().is_empty()
	if has_key:
		_update_status_ui("SIAP (API Key Aktif ✓) · Klik 'Sesi Mic (3:00)' untuk ngobrol dengan Inggi!", Color(0.45, 1.0, 0.72))
	else:
		_update_status_ui("API Key belum diisi · Buka 'Persona & Settings'", Color(1.0, 0.75, 0.35))
	_update_timer_label()


func _connect_signals() -> void:
	gemini_client.connected_to_live.connect(_on_gemini_connected)
	gemini_client.disconnected_from_live.connect(_on_gemini_disconnected)
	gemini_client.connection_error.connect(_on_gemini_error)
	gemini_client.speaking_state_changed.connect(_on_speaking_changed)
	gemini_client.listening_state_changed.connect(_on_listening_changed)
	gemini_client.speech_amplitude_changed.connect(_on_speech_amplitude)
	gemini_client.fft_bands_updated.connect(_on_fft_bands_updated)
	gemini_client.mic_level_changed.connect(_on_mic_level_changed)
	gemini_client.expression_requested.connect(_on_expression_requested)
	gemini_client.ai_transcript_received.connect(_on_ai_transcript)
	gemini_client.user_transcript_received.connect(_on_user_transcript)
	supabase_client.preset_loaded.connect(_on_supabase_preset_loaded)
	supabase_client.presentation_images_loaded.connect(_on_presentation_images_loaded)
	supabase_client.presentation_image_saved.connect(_on_presentation_image_saved)


func _process(delta: float) -> void:
	if session_running:
		session_remaining -= delta
		session_elapsed += delta
		_update_timer_label()
		if session_remaining <= 0.0:
			_shutdown_session("auto_timeout_3min")

	if media_autoplay and media_items.size() > 1:
		_media_timer += delta
		if _media_timer >= media_interval:
			_media_timer = 0.0
			media_index = (media_index + 1) % media_items.size()
			_show_active_media_slide()

	if _subtitle_clear_timer > 0.0:
		_subtitle_clear_timer -= delta
		if _subtitle_clear_timer <= 0.0 and speech_bubble_panel:
			speech_bubble_panel.visible = false


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k := (event as InputEventKey).keycode
		if (input_text and input_text.has_focus()) or (settings_panel and settings_panel.visible):
			return
		match k:
			KEY_H:
				_toggle_hud()
			KEY_B:
				_cycle_projector_mode()
			KEY_V:
				_cycle_display_mode()
			KEY_M:
				_toggle_mirror()
			KEY_P:
				_toggle_pedestal()
			KEY_F:
				_toggle_fullscreen()
			KEY_SPACE:
				_toggle_power()
			KEY_UP:
				angkasa_rig.move_step("forward")
			KEY_DOWN:
				angkasa_rig.move_step("backward")
			KEY_LEFT:
				angkasa_rig.move_step("left")
			KEY_RIGHT:
				angkasa_rig.move_step("right")
			KEY_R:
				angkasa_rig.trigger_spin()

	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			_dragging_rotate = mb.pressed
			_last_mouse_x = mb.position.x
	elif event is InputEventMouseMotion and _dragging_rotate:
		var mm := event as InputEventMouseMotion
		var dx := mm.position.x - _last_mouse_x
		_last_mouse_x = mm.position.x
		stage_pivot.rotation.y += dx * 0.01


func _toggle_power() -> void:
	if session_running or gemini_client.is_session_active():
		_shutdown_session("manual_stop")
	else:
		_start_ai_session()


func _start_ai_session() -> void:
	var api_key := str(cfg.get("gemini_api_key", "")).strip_edges()
	if api_key.is_empty():
		_update_status_ui("API Key belum diisi — buka Persona & Settings", Color(1.0, 0.55, 0.35))
		settings_panel.visible = true
		return

	session_remaining = float(cfg.get("session_timeout_seconds", 180.0))
	session_elapsed = 0.0
	session_running = false

	_update_status_ui("Menghubungkan Gemini 4 Live (%s)..." % str(cfg.get("gemini_voice", "Leda")), Color(0.45, 0.85, 1.0))
	angkasa_rig.set_ai_state(AngkasaRig.AIState.THINKING)
	fft_orb.set_state_color(Color(0.95, 0.45, 0.72))
	btn_power.text = "Menghubungkan..."
	btn_power.disabled = true

	gemini_client.start_session(
		api_key,
		str(cfg.get("gemini_model", "gemini-4-live")),
		str(cfg.get("gemini_voice", "Leda")),
		str(cfg.get("persona_name", "Inggi")),
		str(cfg.get("persona_prompt", ConfigLoader.DEFAULT_PERSONA_PROMPT))
	)


func _shutdown_session(reason: String) -> void:
	var elapsed_sec := int(roundf(session_elapsed))
	session_running = false
	session_remaining = float(cfg.get("session_timeout_seconds", 180.0))
	gemini_client.stop_session(reason)
	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	fft_orb.set_state_color(Color(0.35, 0.50, 0.85))
	btn_power.disabled = false
	btn_power.text = "Sesi Mic (3:00)"
	if mic_meter:
		mic_meter.value = 0.0

	if reason == "auto_timeout_3min":
		_update_status_ui("Auto-Sleep 3 Menit · Mic & AI dimatikan", Color(0.68, 0.78, 1.0))
		_show_subtitle("Sesi 3 menit selesai. Klik 'Sesi Mic (3:00)' untuk ngobrol lagi bersama Inggi!")
	else:
		_update_status_ui("Sesi dihentikan · Mode Istirahat", Color(0.75, 0.82, 0.90))

	_update_timer_label()
	if elapsed_sec >= 2 and supabase_client.is_configured():
		supabase_client.log_ai_session(elapsed_sec, "godot-inggi-projector")


func _on_gemini_connected() -> void:
	session_running = true
	btn_power.disabled = false
	btn_power.text = "Matikan Sesi"
	angkasa_rig.set_ai_state(AngkasaRig.AIState.LISTENING)
	angkasa_rig.trigger_gesture("welcome", 2.2)
	fft_orb.set_state_color(Color(0.36, 0.72, 0.89))
	var pname := str(cfg.get("persona_name", "Inggi"))
	_update_status_ui("MIC AKTIF · %s (%s) Mendengarkan" % [pname, str(cfg.get("gemini_voice", "Leda"))], Color(0.35, 1.0, 0.65))


func _on_gemini_disconnected(reason: String) -> void:
	if session_running:
		var elapsed_sec := int(roundf(session_elapsed))
		session_running = false
		if elapsed_sec >= 2 and supabase_client.is_configured():
			supabase_client.log_ai_session(elapsed_sec, "godot-inggi-projector")
	btn_power.disabled = false
	btn_power.text = "Sesi Mic (3:00)"
	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	fft_orb.set_state_color(Color(0.35, 0.50, 0.85))
	if reason != "auto_timeout_3min" and reason != "manual_stop":
		_update_status_ui("Terputus (%s) · Siap disambungkan lagi" % reason, Color(1.0, 0.75, 0.35))


func _on_gemini_error(message: String) -> void:
	session_running = false
	btn_power.disabled = false
	btn_power.text = "Sesi Mic (3:00)"
	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	_update_status_ui(message, Color(1.0, 0.42, 0.42))


func _on_speaking_changed(is_speaking: bool) -> void:
	if not session_running:
		return
	if is_speaking:
		angkasa_rig.set_ai_state(AngkasaRig.AIState.SPEAKING)
		fft_orb.set_state_color(Color(0.96, 0.57, 0.17))
		if speech_bubble_style:
			speech_bubble_style.border_color = Color("#F6922B")
			speech_bubble_style.shadow_color = Color(0.96, 0.57, 0.17, 0.42)
		if speech_tail_poly:
			speech_tail_poly.color = Color("#F6922B")
		_update_status_ui("BERBICARA (FFT Lip-Sync) · %s" % str(cfg.get("gemini_voice", "Leda")), Color(1.0, 0.84, 0.32))
	else:
		angkasa_rig.set_ai_state(AngkasaRig.AIState.LISTENING)
		fft_orb.set_state_color(Color(0.36, 0.72, 0.89))
		if speech_bubble_style:
			speech_bubble_style.border_color = Color("#5CB8E4")
			speech_bubble_style.shadow_color = Color(0.36, 0.72, 0.89, 0.36)
		if speech_tail_poly:
			speech_tail_poly.color = Color("#5CB8E4")
		_update_status_ui("MIC MENDENGARKAN · Gemini 4 Live", Color(0.35, 0.95, 1.0))


func _on_listening_changed(is_listening: bool) -> void:
	if btn_mic:
		btn_mic.text = "Mic: ON" if is_listening else "Mic: MUTE"


func _on_speech_amplitude(amp: float) -> void:
	angkasa_rig.set_speech_amplitude(amp)


func _on_fft_bands_updated(low: float, mid: float, high: float, spectrum: PackedFloat32Array) -> void:
	angkasa_rig.set_fft_bands(low, mid, high)
	fft_orb.set_fft_spectrum(spectrum)


func _on_mic_level_changed(level: float) -> void:
	fft_orb.set_mic_level(level)
	if mic_meter:
		mic_meter.value = level * 100.0


func _on_expression_requested(expr: String, gest: String) -> void:
	angkasa_rig.set_expression(expr)
	if not gest.is_empty() and gest != "none":
		angkasa_rig.trigger_gesture(gest, 2.0)


func _on_ai_transcript(text: String) -> void:
	_show_subtitle(text, false)


func _on_user_transcript(text: String) -> void:
	_show_subtitle(text, true)


func _on_supabase_preset_loaded(preset: Dictionary) -> void:
	if preset.has("colors") and preset["colors"] is Dictionary:
		angkasa_rig.apply_costume_colors(preset["colors"])


func _show_subtitle(text: String, is_user: bool = false) -> void:
	if subtitle_label and speech_bubble_panel:
		subtitle_label.text = text
		speech_bubble_panel.visible = true
		if speech_badge_label:
			var pname := str(cfg.get("persona_name", "Inggi")).to_upper()
			speech_badge_label.text = "KAMU" if is_user else "%s ♥" % pname
		if speech_bubble_style and speech_badge_style:
			if is_user:
				speech_bubble_style.bg_color = Color(0.11, 0.31, 0.25, 0.93)
				speech_bubble_style.border_color = Color("#63B85B")
				speech_badge_style.bg_color = Color("#63B85B")
				if speech_tail_poly:
					speech_tail_poly.color = Color("#63B85B")
			else:
				speech_bubble_style.bg_color = Color(0.13, 0.35, 0.62, 0.94)
				speech_bubble_style.border_color = Color("#5CB8E4")
				speech_badge_style.bg_color = Color("#F6922B")
				if speech_tail_poly:
					speech_tail_poly.color = Color("#5CB8E4")
		_subtitle_clear_timer = 10.0


func _update_status_ui(text: String, col: Color) -> void:
	if status_label:
		status_label.text = text
		status_label.add_theme_color_override("font_color", col)


func _update_timer_label() -> void:
	if not timer_label:
		return
	var secs := maxi(0, int(ceilf(session_remaining)))
	timer_label.text = "Timer %02d:%02d" % [secs / 60, secs % 60]
	if session_running and secs <= 20:
		timer_label.add_theme_color_override("font_color", Color(1.0, 0.65, 0.25))
	elif session_running:
		timer_label.add_theme_color_override("font_color", Color(0.45, 1.0, 0.72))
	else:
		timer_label.add_theme_color_override("font_color", Color(0.75, 0.80, 0.88))


# --- SEPARATE RUNTIME .GLB IMPORTERS (CHARACTER VS BACKGROUND 3D) ---

func _build_file_dialogs() -> void:
	file_dialog_char = FileDialog.new()
	file_dialog_char.title = "Import Karakter 3D (.GLB / .GLTF)"
	file_dialog_char.file_mode = FileDialog.FILE_MODE_OPEN_FILE
	file_dialog_char.access = FileDialog.ACCESS_FILESYSTEM
	file_dialog_char.filters = PackedStringArray(["*.glb, *.gltf ; 3D Model (.glb/.gltf)"])
	file_dialog_char.file_selected.connect(_on_char_glb_selected)
	hud_layer.add_child(file_dialog_char)

	file_dialog_bg = FileDialog.new()
	file_dialog_bg.title = "Import Background 3D (.GLB / .GLTF)"
	file_dialog_bg.file_mode = FileDialog.FILE_MODE_OPEN_FILE
	file_dialog_bg.access = FileDialog.ACCESS_FILESYSTEM
	file_dialog_bg.filters = PackedStringArray(["*.glb, *.gltf ; 3D Background (.glb/.gltf)"])
	file_dialog_bg.file_selected.connect(_on_bg_glb_selected)
	hud_layer.add_child(file_dialog_bg)

	file_dialog_img = FileDialog.new()
	file_dialog_img.title = "Pilih Gambar Materi (.PNG / .JPG / .WEBP)"
	file_dialog_img.file_mode = FileDialog.FILE_MODE_OPEN_FILE
	file_dialog_img.access = FileDialog.ACCESS_FILESYSTEM
	file_dialog_img.filters = PackedStringArray(["*.png, *.jpg, *.jpeg, *.webp ; Gambar Materi"])
	file_dialog_img.file_selected.connect(_on_local_image_selected)
	hud_layer.add_child(file_dialog_img)


func _load_glb_scene(path: String) -> Node3D:
	var doc := GLTFDocument.new()
	var gltf_state := GLTFState.new()
	var err := doc.append_from_file(path, gltf_state)
	if err != OK:
		return null
	var root := doc.generate_scene(gltf_state)
	if root is Node3D:
		return root as Node3D
	return null


func _on_char_glb_selected(path: String) -> void:
	var loaded := _load_glb_scene(path)
	if loaded == null:
		_update_status_ui("Gagal memuat Karakter .GLB", Color(1.0, 0.42, 0.42))
		return
	for c in custom_char_root.get_children():
		c.queue_free()
	custom_char_root.add_child(loaded)
	has_custom_char = true
	cfg["display_mode"] = "glb"
	_apply_projector_settings()
	_update_status_ui("Karakter .GLB dimuat: %s" % path.get_file(), Color(0.45, 1.0, 0.72))


func _on_bg_glb_selected(path: String) -> void:
	var loaded := _load_glb_scene(path)
	if loaded == null:
		_update_status_ui("Gagal memuat Background 3D .GLB", Color(1.0, 0.42, 0.42))
		return
	for c in bg_3d_root.get_children():
		c.queue_free()
	bg_3d_root.add_child(loaded)
	has_bg_glb = true
	bg_visible = true
	_reset_bg3d_transform()
	bg_3d_root.visible = true
	if bg_panel:
		bg_panel.visible = true
	_update_status_ui("Background 3D dimuat: %s" % path.get_file(), Color(0.45, 1.0, 0.72))


func _apply_bg3d_transform() -> void:
	if not has_bg_glb:
		bg_3d_root.visible = false
		return
	bg_3d_root.visible = bg_visible
	var s := sl_bg_scale.value if sl_bg_scale else 1.0
	bg_3d_root.scale = Vector3(s, s, s)
	bg_3d_root.position = Vector3(
		sl_bg_x.value if sl_bg_x else 0.0,
		sl_bg_y.value if sl_bg_y else 0.0,
		sl_bg_z.value if sl_bg_z else -2.0
	)
	bg_3d_root.rotation_degrees.y = sl_bg_rot.value if sl_bg_rot else 0.0
	if btn_bg3d_vis:
		btn_bg3d_vis.text = "BG 3D: Tampil" if bg_visible else "BG 3D: Sembunyi"


func _reset_bg3d_transform() -> void:
	if sl_bg_scale: sl_bg_scale.value = 1.0
	if sl_bg_x: sl_bg_x.value = 0.0
	if sl_bg_y: sl_bg_y.value = 0.0
	if sl_bg_z: sl_bg_z.value = -2.0
	if sl_bg_rot: sl_bg_rot.value = 0.0
	_apply_bg3d_transform()


func _clear_bg3d() -> void:
	for c in bg_3d_root.get_children():
		c.queue_free()
	has_bg_glb = false
	bg_3d_root.visible = false
	_update_status_ui("Background 3D dihapus", Color(0.75, 0.85, 0.95))


# --- PROJECTOR, DISPLAY MODE & FULLSCREEN ---

func _apply_projector_settings() -> void:
	var mode := str(cfg.get("projector_mode", "transparent"))
	var env := world_env.environment

	match mode:
		"transparent":
			get_viewport().transparent_bg = true
			RenderingServer.set_default_clear_color(Color(0.0, 0.0, 0.0, 0.0))
			if env:
				env.background_mode = Environment.BG_CLEAR_COLOR
			if btn_bg_mode:
				btn_bg_mode.text = "BG: Transparan"
		"projector_black":
			get_viewport().transparent_bg = false
			RenderingServer.set_default_clear_color(Color(0.0, 0.0, 0.0, 1.0))
			if env:
				env.background_mode = Environment.BG_COLOR
				env.background_color = Color(0.0, 0.0, 0.0, 1.0)
			if btn_bg_mode:
				btn_bg_mode.text = "BG: Proyektor Hitam"
		_:
			get_viewport().transparent_bg = false
			RenderingServer.set_default_clear_color(Color(0.07, 0.09, 0.13, 1.0))
			if env:
				env.background_mode = Environment.BG_COLOR
				env.background_color = Color(0.07, 0.09, 0.13, 1.0)
			if btn_bg_mode:
				btn_bg_mode.text = "BG: Studio"

	var dm := str(cfg.get("display_mode", "3d"))
	if dm == "glb" and not has_custom_char:
		dm = "3d"
	angkasa_rig.visible = (dm == "3d")
	fft_orb.visible = (dm == "orb_fft")
	custom_char_root.visible = (dm == "glb" and has_custom_char)
	if btn_display_mode:
		btn_display_mode.text = "Visual: Inggi 3D" if dm == "3d" else ("Visual: Orb FFT" if dm == "orb_fft" else "Visual: Karakter .GLB")

	var mirror := bool(cfg.get("mirror_flip", false))
	var s := float(cfg.get("char_scale", 1.0))
	stage_pivot.scale = Vector3(-s if mirror else s, s, s)
	stage_pivot.position.y = float(cfg.get("char_y_offset", 0.0))
	angkasa_rig.set_pedestal_visible(bool(cfg.get("show_pedestal", true)))

	if env:
		env.tonemap_exposure = float(cfg.get("exposure", 1.12))
	if btn_mirror:
		btn_mirror.text = "Mirror: ON" if mirror else "Mirror: OFF"
	if btn_pedestal:
		btn_pedestal.text = "Ring: ON" if bool(cfg.get("show_pedestal", true)) else "Ring: OFF"


func _cycle_display_mode() -> void:
	var cur := str(cfg.get("display_mode", "3d"))
	if cur == "3d":
		cfg["display_mode"] = "orb_fft"
	elif cur == "orb_fft" and has_custom_char:
		cfg["display_mode"] = "glb"
	else:
		cfg["display_mode"] = "3d"
	_apply_projector_settings()
	ConfigLoader.save_user_config(cfg)


func _cycle_projector_mode() -> void:
	var mode := str(cfg.get("projector_mode", "transparent"))
	if mode == "transparent":
		cfg["projector_mode"] = "projector_black"
	elif mode == "projector_black":
		cfg["projector_mode"] = "studio"
	else:
		cfg["projector_mode"] = "transparent"
	_apply_projector_settings()
	ConfigLoader.save_user_config(cfg)


func _toggle_mirror() -> void:
	cfg["mirror_flip"] = not bool(cfg.get("mirror_flip", false))
	_apply_projector_settings()
	ConfigLoader.save_user_config(cfg)


func _toggle_pedestal() -> void:
	cfg["show_pedestal"] = not bool(cfg.get("show_pedestal", true))
	_apply_projector_settings()
	ConfigLoader.save_user_config(cfg)


func _toggle_fullscreen() -> void:
	var cur := DisplayServer.window_get_mode()
	if cur == DisplayServer.WINDOW_MODE_FULLSCREEN:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
		if btn_fullscreen:
			btn_fullscreen.text = "Fullscreen"
	else:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
		if btn_fullscreen:
			btn_fullscreen.text = "Keluar Fullscreen"


func _toggle_hud() -> void:
	hud_visible = not hud_visible
	hud_panel.visible = hud_visible
	if not hud_visible:
		settings_panel.visible = false
		bg_panel.visible = false
		if media_panel:
			media_panel.visible = false
	corner_toggle_btn.text = "HUD (H)" if not hud_visible else "Sembunyikan HUD (H)"
	corner_toggle_btn.modulate.a = 0.28 if not hud_visible else 0.85


# --- HUD, PERSONA & SEPARATE BG 3D PANEL ---

func _build_hud() -> void:
	hud_layer = CanvasLayer.new()
	hud_layer.name = "ProjectorHUD"
	add_child(hud_layer)

	corner_toggle_btn = Button.new()
	corner_toggle_btn.text = "Sembunyikan HUD (H)"
	corner_toggle_btn.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	corner_toggle_btn.offset_left = -188
	corner_toggle_btn.offset_top = 14
	corner_toggle_btn.offset_right = -14
	corner_toggle_btn.offset_bottom = 46
	corner_toggle_btn.pressed.connect(_toggle_hud)
	hud_layer.add_child(corner_toggle_btn)

	# Inggi-Themed BIG LEFT-Side Speech Bubble (clear of Inggi's body, arrow pointing RIGHT)
	speech_bubble_panel = PanelContainer.new()
	speech_bubble_panel.anchor_left = 0.02
	speech_bubble_panel.anchor_right = 0.33
	speech_bubble_panel.anchor_top = 0.28
	speech_bubble_panel.anchor_bottom = 0.66
	speech_bubble_panel.offset_left = 0
	speech_bubble_panel.offset_right = 0
	speech_bubble_panel.offset_top = 0
	speech_bubble_panel.offset_bottom = 0
	speech_bubble_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE

	speech_bubble_style = StyleBoxFlat.new()
	speech_bubble_style.bg_color = Color(0.14, 0.37, 0.65, 0.95)
	speech_bubble_style.border_color = Color("#5CB8E4")
	speech_bubble_style.set_border_width_all(4)
	speech_bubble_style.corner_radius_top_left = 28
	speech_bubble_style.corner_radius_top_right = 28
	speech_bubble_style.corner_radius_bottom_right = 8
	speech_bubble_style.corner_radius_bottom_left = 28
	speech_bubble_style.shadow_color = Color(0.36, 0.72, 0.89, 0.42)
	speech_bubble_style.shadow_size = 16
	speech_bubble_style.content_margin_left = 24
	speech_bubble_style.content_margin_right = 24
	speech_bubble_style.content_margin_top = 18
	speech_bubble_style.content_margin_bottom = 20
	speech_bubble_panel.add_theme_stylebox_override("panel", speech_bubble_style)
	hud_layer.add_child(speech_bubble_panel)

	# Flipped RIGHT-pointing speech tail on right edge aimed at Inggi (clear spacing)
	var tail_anchor := Control.new()
	tail_anchor.anchor_left = 1.0
	tail_anchor.anchor_right = 1.0
	tail_anchor.anchor_top = 0.5
	tail_anchor.anchor_bottom = 0.5
	tail_anchor.mouse_filter = Control.MOUSE_FILTER_IGNORE
	speech_bubble_panel.add_child(tail_anchor)

	speech_tail_poly = Polygon2D.new()
	speech_tail_poly.polygon = PackedVector2Array([
		Vector2(0, -18),
		Vector2(24, 0),
		Vector2(0, 18),
	])
	speech_tail_poly.color = Color("#5CB8E4")
	tail_anchor.add_child(speech_tail_poly)

	var bubble_vbox := VBoxContainer.new()
	bubble_vbox.add_theme_constant_override("separation", 12)
	bubble_vbox.alignment = BoxContainer.ALIGNMENT_CENTER
	bubble_vbox.mouse_filter = Control.MOUSE_FILTER_IGNORE
	speech_bubble_panel.add_child(bubble_vbox)

	var badge_row := HBoxContainer.new()
	badge_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bubble_vbox.add_child(badge_row)

	speech_badge_panel = PanelContainer.new()
	speech_badge_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	speech_badge_style = StyleBoxFlat.new()
	speech_badge_style.bg_color = Color("#F6922B")
	speech_badge_style.border_color = Color("#DF423B")
	speech_badge_style.set_border_width_all(2)
	speech_badge_style.set_corner_radius_all(999)
	speech_badge_style.content_margin_left = 14
	speech_badge_style.content_margin_right = 14
	speech_badge_style.content_margin_top = 4
	speech_badge_style.content_margin_bottom = 4
	speech_badge_panel.add_theme_stylebox_override("panel", speech_badge_style)
	badge_row.add_child(speech_badge_panel)

	speech_badge_label = Label.new()
	speech_badge_label.text = "INGGI ♥"
	speech_badge_label.add_theme_font_size_override("font_size", 15)
	speech_badge_label.add_theme_color_override("font_color", Color(1.0, 1.0, 1.0))
	speech_badge_panel.add_child(speech_badge_label)

	subtitle_label = Label.new()
	subtitle_label.text = "Haiii Kakak~! Klik 'Sesi Mic (3:00)' untuk ngobrol bareng Inggi ya!"
	subtitle_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	subtitle_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	subtitle_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	subtitle_label.size_flags_vertical = Control.SIZE_EXPAND_FILL
	subtitle_label.add_theme_font_size_override("font_size", 26)
	subtitle_label.add_theme_color_override("font_color", Color(1.0, 1.0, 1.0))
	subtitle_label.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.48))
	subtitle_label.add_theme_constant_override("outline_size", 3)
	bubble_vbox.add_child(subtitle_label)

	hud_panel = PanelContainer.new()
	hud_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	hud_panel.offset_left = 14
	hud_panel.offset_right = -14
	hud_panel.offset_top = -130
	hud_panel.offset_bottom = -12

	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.05, 0.07, 0.11, 0.80)
	style.border_color = Color(0.36, 0.72, 0.89, 0.38)
	style.set_border_width_all(1)
	style.set_corner_radius_all(14)
	style.set_content_margin_all(10)
	hud_panel.add_theme_stylebox_override("panel", style)
	hud_layer.add_child(hud_panel)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 8)
	hud_panel.add_child(vbox)

	# Row 1: Status + Mic Meter + Timer + Core Controls
	var row1 := HBoxContainer.new()
	row1.add_theme_constant_override("separation", 6)
	vbox.add_child(row1)

	status_label = Label.new()
	status_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	status_label.add_theme_font_size_override("font_size", 13)
	row1.add_child(status_label)

	mic_meter = ProgressBar.new()
	mic_meter.min_value = 0.0
	mic_meter.max_value = 100.0
	mic_meter.show_percentage = false
	mic_meter.custom_minimum_size = Vector2(68, 14)
	row1.add_child(mic_meter)

	timer_label = Label.new()
	timer_label.add_theme_font_size_override("font_size", 13)
	row1.add_child(timer_label)

	btn_power = Button.new()
	btn_power.text = "Sesi Mic (3:00)"
	btn_power.pressed.connect(_toggle_power)
	row1.add_child(btn_power)

	btn_mic = Button.new()
	btn_mic.text = "Mic: ON"
	btn_mic.pressed.connect(func(): gemini_client.set_mic_enabled(not gemini_client.mic_enabled))
	row1.add_child(btn_mic)

	btn_display_mode = Button.new()
	btn_display_mode.text = "Visual: Inggi 3D"
	btn_display_mode.pressed.connect(_cycle_display_mode)
	row1.add_child(btn_display_mode)

	var btn_imp_char := Button.new()
	btn_imp_char.text = "Karakter .GLB"
	btn_imp_char.pressed.connect(func(): file_dialog_char.popup_centered(Vector2i(720, 480)))
	row1.add_child(btn_imp_char)

	btn_bg3d_panel = Button.new()
	btn_bg3d_panel.text = "BG 3D (.GLB)"
	btn_bg3d_panel.pressed.connect(func(): bg_panel.visible = not bg_panel.visible)
	row1.add_child(btn_bg3d_panel)

	var btn_media_panel := Button.new()
	btn_media_panel.text = "Materi Gambar"
	btn_media_panel.pressed.connect(func():
		if media_panel:
			media_panel.visible = not media_panel.visible
	)
	row1.add_child(btn_media_panel)

	btn_bg_mode = Button.new()
	btn_bg_mode.text = "BG: Transparan"
	btn_bg_mode.pressed.connect(_cycle_projector_mode)
	row1.add_child(btn_bg_mode)

	btn_mirror = Button.new()
	btn_mirror.text = "Mirror: OFF"
	btn_mirror.pressed.connect(_toggle_mirror)
	row1.add_child(btn_mirror)

	btn_pedestal = Button.new()
	btn_pedestal.text = "Ring: ON"
	btn_pedestal.pressed.connect(_toggle_pedestal)
	row1.add_child(btn_pedestal)

	btn_fullscreen = Button.new()
	btn_fullscreen.text = "Fullscreen"
	btn_fullscreen.pressed.connect(_toggle_fullscreen)
	row1.add_child(btn_fullscreen)

	btn_persona = Button.new()
	btn_persona.text = "Persona & Settings"
	btn_persona.pressed.connect(func(): settings_panel.visible = not settings_panel.visible)
	row1.add_child(btn_persona)

	# Row 2: Chat Bar + Mic Mode + Threshold FFT + Scale/Y
	var row2 := HBoxContainer.new()
	row2.add_theme_constant_override("separation", 8)
	vbox.add_child(row2)

	var btn_chat_mode := Button.new()
	btn_chat_mode.text = "Mode: Mic + Chat"
	btn_chat_mode.pressed.connect(func():
		var next_mic := not gemini_client.mic_enabled
		gemini_client.set_mic_enabled(next_mic)
		btn_chat_mode.text = "Mode: Mic + Chat" if next_mic else "Mode: Chat Saja"
	)
	row2.add_child(btn_chat_mode)

	input_text = LineEdit.new()
	input_text.placeholder_text = "Ajak ngobrol Inggi atau bicara lewat Mic (3:00)..."
	input_text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var submit_chat := func(txt: String):
		var clean := txt.strip_edges()
		if clean.is_empty():
			return
		if not session_running:
			_start_ai_session()
		else:
			gemini_client.send_text_message(clean)
		input_text.clear()
	input_text.text_submitted.connect(submit_chat)
	row2.add_child(input_text)

	var btn_send := Button.new()
	btn_send.text = "Kirim"
	btn_send.pressed.connect(func(): submit_chat.call(input_text.text))
	row2.add_child(btn_send)

	var lbl_th := Label.new()
	lbl_th.text = "FFT Th"
	row2.add_child(lbl_th)
	slider_fft_th = HSlider.new()
	slider_fft_th.min_value = 0.02
	slider_fft_th.max_value = 0.35
	slider_fft_th.step = 0.01
	slider_fft_th.value = 0.10
	slider_fft_th.custom_minimum_size = Vector2(72, 0)
	slider_fft_th.value_changed.connect(func(v: float): angkasa_rig.fft_threshold = v)
	row2.add_child(slider_fft_th)

	var lbl_s := Label.new()
	lbl_s.text = "Skala"
	row2.add_child(lbl_s)
	slider_scale = HSlider.new()
	slider_scale.min_value = 0.6
	slider_scale.max_value = 1.6
	slider_scale.step = 0.05
	slider_scale.value = float(cfg.get("char_scale", 1.0))
	slider_scale.custom_minimum_size = Vector2(72, 0)
	slider_scale.value_changed.connect(func(v: float):
		cfg["char_scale"] = v
		_apply_projector_settings()
	)
	row2.add_child(slider_scale)

	var lbl_y := Label.new()
	lbl_y.text = "Y"
	row2.add_child(lbl_y)
	slider_y = HSlider.new()
	slider_y.min_value = -0.6
	slider_y.max_value = 0.6
	slider_y.step = 0.04
	slider_y.value = float(cfg.get("char_y_offset", 0.0))
	slider_y.custom_minimum_size = Vector2(68, 0)
	slider_y.value_changed.connect(func(v: float):
		cfg["char_y_offset"] = v
		_apply_projector_settings()
	)
	row2.add_child(slider_y)

	_build_bg3d_panel(style)
	_build_settings_modal(style)
	_build_media_ui(style)


func _build_bg3d_panel(base_style: StyleBoxFlat) -> void:
	bg_panel = PanelContainer.new()
	bg_panel.visible = false
	bg_panel.set_anchors_preset(Control.PRESET_TOP_LEFT)
	bg_panel.offset_left = 16
	bg_panel.offset_top = 16
	bg_panel.offset_right = 340
	bg_panel.offset_bottom = 310
	var s := base_style.duplicate() as StyleBoxFlat
	s.bg_color = Color(0.06, 0.08, 0.13, 0.94)
	bg_panel.add_theme_stylebox_override("panel", s)
	hud_layer.add_child(bg_panel)

	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 6)
	bg_panel.add_child(v)

	var hdr := HBoxContainer.new()
	v.add_child(hdr)
	var ttl := Label.new()
	ttl.text = "Background Inggi (JPG/PNG & 3D .GLB)"
	ttl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ttl.add_theme_font_size_override("font_size", 14)
	hdr.add_child(ttl)
	var btn_x := Button.new()
	btn_x.text = "X"
	btn_x.pressed.connect(func(): bg_panel.visible = false)
	hdr.add_child(btn_x)

	# 2D Image Background (.JPG / .PNG / .WEBP) behind Inggi 3D
	var bg_img_layer := CanvasLayer.new()
	bg_img_layer.name = "StageBgImageLayer"
	bg_img_layer.layer = -10
	add_child(bg_img_layer)
	var bg_img_rect := TextureRect.new()
	bg_img_rect.name = "StageBgImageRect"
	bg_img_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg_img_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg_img_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg_img_rect.visible = false
	bg_img_layer.add_child(bg_img_rect)

	var fd_bg_img := FileDialog.new()
	fd_bg_img.title = "Pilih Background Gambar (.JPG / .PNG / .WEBP)"
	fd_bg_img.file_mode = FileDialog.FILE_MODE_OPEN_FILE
	fd_bg_img.access = FileDialog.ACCESS_FILESYSTEM
	fd_bg_img.filters = PackedStringArray(["*.jpg, *.jpeg, *.png, *.webp ; Background Gambar"])
	var load_bg_img := func(path: String):
		if path.is_empty() or not FileAccess.file_exists(path):
			return
		var im := Image.new()
		if im.load(path) == OK:
			bg_img_rect.texture = ImageTexture.create_from_image(im)
			bg_img_rect.visible = true
			cfg["bg_image_path"] = path
			ConfigLoader.save_user_config(cfg)
			_update_status_ui("Background Gambar tersimpan: %s" % path.get_file(), Color(0.45, 1.0, 0.72))
	fd_bg_img.file_selected.connect(load_bg_img)
	hud_layer.add_child(fd_bg_img)
	var saved_bg_img := str(cfg.get("bg_image_path", "")).strip_edges()
	if not saved_bg_img.is_empty():
		load_bg_img.call(saved_bg_img)

	var row_img := HBoxContainer.new()
	row_img.add_theme_constant_override("separation", 6)
	v.add_child(row_img)
	var btn_load_img := Button.new()
	btn_load_img.text = "Import BG Gambar (.JPG/.PNG)"
	btn_load_img.pressed.connect(func(): fd_bg_img.popup_centered(Vector2i(720, 480)))
	row_img.add_child(btn_load_img)
	var btn_clr_img := Button.new()
	btn_clr_img.text = "Hapus Gambar"
	btn_clr_img.pressed.connect(func():
		bg_img_rect.texture = null
		bg_img_rect.visible = false
		cfg["bg_image_path"] = ""
		ConfigLoader.save_user_config(cfg)
		_update_status_ui("Background gambar dihapus", Color(0.75, 0.85, 0.95))
	)
	row_img.add_child(btn_clr_img)

	var row_b := HBoxContainer.new()
	row_b.add_theme_constant_override("separation", 6)
	v.add_child(row_b)

	var btn_load := Button.new()
	btn_load.text = "Import BG 3D (.GLB)"
	btn_load.pressed.connect(func(): file_dialog_bg.popup_centered(Vector2i(720, 480)))
	row_b.add_child(btn_load)

	btn_bg3d_vis = Button.new()
	btn_bg3d_vis.text = "BG 3D: Tampil"
	btn_bg3d_vis.pressed.connect(func():
		bg_visible = not bg_visible
		_apply_bg3d_transform()
	)
	row_b.add_child(btn_bg3d_vis)

	sl_bg_scale = _add_bg_slider(v, "Skala BG", 0.2, 5.0, 0.1, 1.0)
	sl_bg_x = _add_bg_slider(v, "Posisi X", -5.0, 5.0, 0.1, 0.0)
	sl_bg_y = _add_bg_slider(v, "Tinggi Y", -4.0, 4.0, 0.1, 0.0)
	sl_bg_z = _add_bg_slider(v, "Jarak Z", -10.0, 4.0, 0.1, -2.0)
	sl_bg_rot = _add_bg_slider(v, "Rotasi Y (°)", -180.0, 180.0, 2.0, 0.0)

	var row_f := HBoxContainer.new()
	row_f.alignment = BoxContainer.ALIGNMENT_END
	row_f.add_theme_constant_override("separation", 6)
	v.add_child(row_f)
	var btn_rst := Button.new()
	btn_rst.text = "Reset BG 3D"
	btn_rst.pressed.connect(_reset_bg3d_transform)
	row_f.add_child(btn_rst)
	var btn_del := Button.new()
	btn_del.text = "Hapus BG 3D"
	btn_del.pressed.connect(_clear_bg3d)
	row_f.add_child(btn_del)


func _add_bg_slider(parent: VBoxContainer, label_txt: String, mn: float, mx: float, st: float, def_v: float) -> HSlider:
	var r := HBoxContainer.new()
	r.add_theme_constant_override("separation", 8)
	parent.add_child(r)
	var l := Label.new()
	l.text = label_txt
	l.custom_minimum_size = Vector2(92, 0)
	r.add_child(l)
	var sl := HSlider.new()
	sl.min_value = mn; sl.max_value = mx; sl.step = st; sl.value = def_v
	sl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sl.value_changed.connect(func(_v: float): _apply_bg3d_transform())
	r.add_child(sl)
	return sl


func _build_settings_modal(base_style: StyleBoxFlat) -> void:
	settings_panel = PanelContainer.new()
	settings_panel.visible = false
	settings_panel.set_anchors_preset(Control.PRESET_CENTER)
	settings_panel.offset_left = -280
	settings_panel.offset_right = 280
	settings_panel.offset_top = -255
	settings_panel.offset_bottom = 255
	var modal_style := base_style.duplicate() as StyleBoxFlat
	modal_style.bg_color = Color(0.06, 0.08, 0.12, 0.96)
	settings_panel.add_theme_stylebox_override("panel", modal_style)
	hud_layer.add_child(settings_panel)

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	settings_panel.add_child(scroll)

	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_theme_constant_override("separation", 7)
	scroll.add_child(v)

	var title := Label.new()
	title.text = "Pengaturan Data Persona Inggi & Gemini 4 Live"
	title.add_theme_font_size_override("font_size", 16)
	v.add_child(title)

	var lp0 := Label.new()
	lp0.text = "Preset Persona Cepat:"
	v.add_child(lp0)
	opt_persona_preset = OptionButton.new()
	var preset_keys := ["explorer", "assistant", "presenter", "teacher"]
	var cur_preset := str(cfg.get("persona_preset", "explorer"))
	for i in range(preset_keys.size()):
		var k: String = preset_keys[i]
		opt_persona_preset.add_item(str(ConfigLoader.PERSONA_PRESETS[k]["label"]), i)
		opt_persona_preset.set_item_metadata(i, k)
		if k == cur_preset:
			opt_persona_preset.select(i)
	opt_persona_preset.item_selected.connect(func(idx: int):
		var key: String = str(opt_persona_preset.get_item_metadata(idx))
		if ConfigLoader.PERSONA_PRESETS.has(key):
			edit_persona_name.text = str(ConfigLoader.PERSONA_PRESETS[key]["name"])
			edit_persona_prompt.text = str(ConfigLoader.PERSONA_PRESETS[key]["prompt"])
	)
	v.add_child(opt_persona_preset)

	var lp1 := Label.new()
	lp1.text = "Nama Persona AI:"
	v.add_child(lp1)
	edit_persona_name = LineEdit.new()
	edit_persona_name.text = str(cfg.get("persona_name", "Inggi"))
	v.add_child(edit_persona_name)

	var lp2 := Label.new()
	lp2.text = "Data Persona / System Prompt:"
	v.add_child(lp2)
	edit_persona_prompt = TextEdit.new()
	edit_persona_prompt.custom_minimum_size = Vector2(0, 96)
	edit_persona_prompt.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	edit_persona_prompt.text = str(cfg.get("persona_prompt", ConfigLoader.DEFAULT_PERSONA_PROMPT))
	v.add_child(edit_persona_prompt)

	var l1 := Label.new()
	l1.text = "Gemini API Key (sudah terpasang otomatis di paket .exe):"
	v.add_child(l1)
	edit_api_key = LineEdit.new()
	edit_api_key.secret = true
	edit_api_key.text = str(cfg.get("gemini_api_key", ""))
	v.add_child(edit_api_key)

	var row_vt := HBoxContainer.new()
	row_vt.add_theme_constant_override("separation", 10)
	v.add_child(row_vt)
	var lv := Label.new(); lv.text = "Suara:"; row_vt.add_child(lv)
	edit_voice = LineEdit.new()
	edit_voice.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	edit_voice.text = str(cfg.get("gemini_voice", "Leda"))
	row_vt.add_child(edit_voice)
	var lt := Label.new(); lt.text = "Timer (detik):"; row_vt.add_child(lt)
	edit_timeout = SpinBox.new()
	edit_timeout.min_value = 30; edit_timeout.max_value = 1800; edit_timeout.step = 30
	edit_timeout.value = float(cfg.get("session_timeout_seconds", 180.0))
	row_vt.add_child(edit_timeout)

	var l4 := Label.new()
	l4.text = "Supabase URL & Key (angkasa-studio):"
	v.add_child(l4)
	edit_sb_url = LineEdit.new()
	edit_sb_url.text = str(cfg.get("supabase_url", ""))
	v.add_child(edit_sb_url)
	edit_sb_key = LineEdit.new()
	edit_sb_key.secret = true
	edit_sb_key.text = str(cfg.get("supabase_key", ""))
	v.add_child(edit_sb_key)

	var btns := HBoxContainer.new()
	btns.alignment = BoxContainer.ALIGNMENT_END
	btns.add_theme_constant_override("separation", 8)
	v.add_child(btns)
	var btn_close := Button.new(); btn_close.text = "Tutup"
	btn_close.pressed.connect(func(): settings_panel.visible = false)
	btns.add_child(btn_close)

	var btn_save := Button.new(); btn_save.text = "Simpan Persona & Pengaturan"
	btn_save.pressed.connect(func():
		cfg["persona_name"] = edit_persona_name.text.strip_edges() if not edit_persona_name.text.strip_edges().is_empty() else "Inggi"
		cfg["persona_prompt"] = edit_persona_prompt.text.strip_edges()
		var sel_idx := opt_persona_preset.selected
		if sel_idx >= 0:
			cfg["persona_preset"] = str(opt_persona_preset.get_item_metadata(sel_idx))
		cfg["gemini_api_key"] = edit_api_key.text.strip_edges()
		cfg["gemini_voice"] = edit_voice.text.strip_edges() if not edit_voice.text.strip_edges().is_empty() else "Leda"
		cfg["session_timeout_seconds"] = float(edit_timeout.value)
		cfg["supabase_url"] = edit_sb_url.text.strip_edges()
		cfg["supabase_key"] = edit_sb_key.text.strip_edges()
		ConfigLoader.save_user_config(cfg)
		supabase_client.configure(str(cfg["supabase_url"]), str(cfg["supabase_key"]))
		if supabase_client.is_configured():
			supabase_client.fetch_latest_preset()
		if not session_running:
			session_remaining = float(cfg["session_timeout_seconds"])
			_update_timer_label()
		settings_panel.visible = false
		_update_status_ui("Persona '%s' & pengaturan tersimpan" % str(cfg["persona_name"]), Color(0.45, 1.0, 0.72))
	)
	btns.add_child(btn_save)


# --- DATABASE IMAGE MATERIAL VIEWER (SUPABASE + SLIDESHOW + MANUAL INPUT + SETTINGS) ---

func _build_media_ui(base_style: StyleBoxFlat) -> void:
	# Floating Right-Side Image Material Display Board (clear of Inggi's body)
	media_board_panel = PanelContainer.new()
	media_board_panel.visible = false
	media_board_panel.anchor_left = 0.67
	media_board_panel.anchor_right = 0.98
	media_board_panel.anchor_top = 0.22
	media_board_panel.anchor_bottom = 0.72
	media_board_panel.offset_left = 0
	media_board_panel.offset_right = 0
	media_board_panel.offset_top = 0
	media_board_panel.offset_bottom = 0

	var board_style := StyleBoxFlat.new()
	board_style.bg_color = Color(0.06, 0.11, 0.20, 0.94)
	board_style.border_color = Color("#5CB8E4")
	board_style.set_border_width_all(3)
	board_style.set_corner_radius_all(20)
	board_style.shadow_color = Color(0.36, 0.72, 0.89, 0.35)
	board_style.shadow_size = 12
	board_style.set_content_margin_all(10)
	media_board_panel.add_theme_stylebox_override("panel", board_style)
	hud_layer.add_child(media_board_panel)

	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 8)
	media_board_panel.add_child(bv)

	media_tex_rect = TextureRect.new()
	media_tex_rect.size_flags_vertical = Control.SIZE_EXPAND_FILL
	media_tex_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	media_tex_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	bv.add_child(media_tex_rect)

	var foot := HBoxContainer.new()
	foot.add_theme_constant_override("separation", 6)
	bv.add_child(foot)

	media_title_lbl = Label.new()
	media_title_lbl.text = "Materi Gambar"
	media_title_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	media_title_lbl.add_theme_font_size_override("font_size", 14)
	media_title_lbl.add_theme_color_override("font_color", Color(1.0, 1.0, 1.0))
	foot.add_child(media_title_lbl)

	media_counter_lbl = Label.new()
	media_counter_lbl.text = "0/0"
	media_counter_lbl.add_theme_font_size_override("font_size", 12)
	media_counter_lbl.add_theme_color_override("font_color", Color("#5CB8E4"))
	foot.add_child(media_counter_lbl)

	var b_prev := Button.new(); b_prev.text = "◀"
	b_prev.pressed.connect(func():
		if media_items.is_empty(): return
		media_index = (media_index - 1 + media_items.size()) % media_items.size()
		_show_active_media_slide()
	)
	foot.add_child(b_prev)

	var b_next := Button.new(); b_next.text = "▶"
	b_next.pressed.connect(func():
		if media_items.is_empty(): return
		media_index = (media_index + 1) % media_items.size()
		_show_active_media_slide()
	)
	foot.add_child(b_next)

	# Modal Panel for Manual Input & Image Display Settings
	media_panel = PanelContainer.new()
	media_panel.visible = false
	media_panel.set_anchors_preset(Control.PRESET_CENTER)
	media_panel.offset_left = -280
	media_panel.offset_right = 280
	media_panel.offset_top = -230
	media_panel.offset_bottom = 230
	var ps := base_style.duplicate() as StyleBoxFlat
	ps.bg_color = Color(0.05, 0.08, 0.14, 0.96)
	ps.border_color = Color("#5CB8E4")
	ps.set_border_width_all(2)
	ps.set_content_margin_all(14)
	media_panel.add_theme_stylebox_override("panel", ps)
	hud_layer.add_child(media_panel)

	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	media_panel.add_child(v)

	var hdr := Label.new()
	hdr.text = "Materi Gambar (Database Supabase · Slideshow & Input Manual)"
	hdr.add_theme_font_size_override("font_size", 15)
	v.add_child(hdr)

	var r_top := HBoxContainer.new()
	r_top.add_theme_constant_override("separation", 6)
	v.add_child(r_top)

	btn_media_vis = Button.new(); btn_media_vis.text = "Layar Materi: OFF"
	btn_media_vis.pressed.connect(func():
		media_visible = not media_visible
		_apply_media_layout()
		if media_visible and not media_items.is_empty():
			_show_active_media_slide()
	)
	r_top.add_child(btn_media_vis)

	btn_media_play = Button.new(); btn_media_play.text = "Putar Otomatis: OFF"
	btn_media_play.pressed.connect(func():
		media_autoplay = not media_autoplay
		_media_timer = 0.0
		if media_autoplay and not media_items.is_empty():
			media_visible = true
			_show_active_media_slide()
		_apply_media_layout()
	)
	r_top.add_child(btn_media_play)

	var b_reload := Button.new(); b_reload.text = "Muat Ulang DB"
	b_reload.pressed.connect(func():
		if supabase_client.is_configured():
			supabase_client.fetch_presentation_images()
			_update_status_ui("Memuat ulang materi gambar dari Supabase...", Color(0.45, 0.85, 1.0))
	)
	r_top.add_child(b_reload)

	# Image Layout & Slideshow Sliders
	sl_media_interval = _add_bg_slider(v, "Interval Slideshow (dtk)", 2.0, 20.0, 1.0, 5.0)
	sl_media_interval.value_changed.connect(func(val: float): media_interval = val)
	sl_media_width = _add_bg_slider(v, "Lebar Layar Materi", 0.18, 0.44, 0.01, 0.31)
	sl_media_width.value_changed.connect(func(_val: float): _apply_media_layout())
	sl_media_x = _add_bg_slider(v, "Geser X", -0.20, 0.08, 0.01, 0.0)
	sl_media_x.value_changed.connect(func(_val: float): _apply_media_layout())
	sl_media_y = _add_bg_slider(v, "Geser Y", -0.18, 0.18, 0.01, 0.0)
	sl_media_y.value_changed.connect(func(_val: float): _apply_media_layout())

	var sep_lbl := Label.new()
	sep_lbl.text = "Input Manual Materi Gambar Baru (Simpan ke Database):"
	v.add_child(sep_lbl)

	edit_media_title = LineEdit.new()
	edit_media_title.placeholder_text = "Judul materi gambar..."
	v.add_child(edit_media_title)

	edit_media_desc = LineEdit.new()
	edit_media_desc.placeholder_text = "Keterangan singkat (opsional)..."
	v.add_child(edit_media_desc)

	var url_row := HBoxContainer.new()
	url_row.add_theme_constant_override("separation", 6)
	v.add_child(url_row)
	edit_media_url = LineEdit.new()
	edit_media_url.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	edit_media_url.placeholder_text = "Tempel URL gambar (https://...) atau pilih file..."
	url_row.add_child(edit_media_url)

	var b_pick := Button.new(); b_pick.text = "Pilih File"
	b_pick.pressed.connect(func(): file_dialog_img.popup_centered(Vector2i(720, 480)))
	url_row.add_child(b_pick)

	var b_row := HBoxContainer.new()
	b_row.alignment = BoxContainer.ALIGNMENT_END
	b_row.add_theme_constant_override("separation", 8)
	v.add_child(b_row)

	var b_close := Button.new(); b_close.text = "Tutup"
	b_close.pressed.connect(func(): media_panel.visible = false)
	b_row.add_child(b_close)

	var b_save := Button.new(); b_save.text = "Simpan ke Database"
	b_save.pressed.connect(_on_save_media_pressed)
	b_row.add_child(b_save)


func _apply_media_layout() -> void:
	if btn_media_vis:
		btn_media_vis.text = "Layar Materi: ON" if media_visible else "Layar Materi: OFF"
	if btn_media_play:
		btn_media_play.text = "Putar Otomatis: ON" if media_autoplay else "Putar Otomatis: OFF"
	if not media_board_panel:
		return
	media_board_panel.visible = media_visible and not media_items.is_empty()
	var w := sl_media_width.value if sl_media_width else 0.31
	var ox := sl_media_x.value if sl_media_x else 0.0
	var oy := sl_media_y.value if sl_media_y else 0.0
	var right_a := clampf(0.98 + ox, 0.45, 0.99)
	var left_a := clampf(right_a - w, 0.35, right_a - 0.14)
	media_board_panel.anchor_left = left_a
	media_board_panel.anchor_right = right_a
	media_board_panel.anchor_top = clampf(0.22 + oy, 0.04, 0.55)
	media_board_panel.anchor_bottom = clampf(0.72 + oy, 0.38, 0.86)


func _on_presentation_images_loaded(items: Array) -> void:
	media_items = items
	if media_index >= media_items.size():
		media_index = 0
	if not media_items.is_empty() and media_visible:
		_show_active_media_slide()
	else:
		_apply_media_layout()


func _on_presentation_image_saved(ok: bool) -> void:
	if ok:
		_update_status_ui("Materi gambar tersimpan ke Database Supabase ✓", Color(0.45, 1.0, 0.72))
		supabase_client.fetch_presentation_images()
	else:
		_update_status_ui("Gagal menyimpan ke Supabase (tersimpan lokal sesi ini)", Color(1.0, 0.75, 0.35))


func _on_local_image_selected(path: String) -> void:
	var img := Image.new()
	if img.load(path) != OK:
		_update_status_ui("Gagal membaca file gambar", Color(1.0, 0.42, 0.42))
		return
	var max_side := 960
	if img.get_width() > max_side or img.get_height() > max_side:
		var ratio := float(max_side) / float(maxi(img.get_width(), img.get_height()))
		img.resize(int(img.get_width() * ratio), int(img.get_height() * ratio), Image.INTERPOLATE_LANCZOS)
	var jpg_buf := img.save_jpg_to_buffer(0.82)
	var data_url := "data:image/jpeg;base64," + Marshalls.raw_to_base64(jpg_buf)
	if edit_media_url:
		edit_media_url.text = data_url
	if edit_media_title and edit_media_title.text.strip_edges().is_empty():
		edit_media_title.text = path.get_file().get_basename()
	_update_status_ui("File gambar siap disimpan ke Database ✓", Color(0.45, 0.85, 1.0))


func _on_save_media_pressed() -> void:
	var title := edit_media_title.text.strip_edges() if edit_media_title else ""
	if title.is_empty():
		title = "Materi %d" % (media_items.size() + 1)
	var desc := edit_media_desc.text.strip_edges() if edit_media_desc else ""
	var url := edit_media_url.text.strip_edges() if edit_media_url else ""
	if url.is_empty():
		_update_status_ui("Pilih file gambar atau tempel URL terlebih dahulu!", Color(1.0, 0.75, 0.35))
		return
	media_items.append({"title": title, "description": desc, "image_url": url})
	media_index = media_items.size() - 1
	media_visible = true
	_show_active_media_slide()
	if supabase_client.is_configured():
		supabase_client.save_presentation_image(title, desc, url, media_items.size() - 1)
	if edit_media_title: edit_media_title.clear()
	if edit_media_desc: edit_media_desc.clear()
	if edit_media_url: edit_media_url.clear()


func _show_active_media_slide() -> void:
	if media_items.is_empty():
		_apply_media_layout()
		return
	media_index = clampi(media_index, 0, media_items.size() - 1)
	var item: Dictionary = media_items[media_index]
	if media_title_lbl:
		media_title_lbl.text = str(item.get("title", "Materi Gambar"))
	if media_counter_lbl:
		media_counter_lbl.text = "%d/%d" % [media_index + 1, media_items.size()]
	_apply_media_layout()

	var url := str(item.get("image_url", "")).strip_edges()
	if url.begins_with("data:image/"):
		var comma := url.find(",")
		if comma > 0:
			var raw := Marshalls.base64_to_raw(url.substr(comma + 1))
			_apply_image_bytes(raw)
	elif url.begins_with("http://") or url.begins_with("https://"):
		_http_img_loader.cancel_request()
		_http_img_loader.request(url)


func _on_media_image_downloaded(_result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if response_code >= 200 and response_code < 300 and body.size() > 0:
		_apply_image_bytes(body)


func _apply_image_bytes(raw: PackedByteArray) -> void:
	var img := Image.new()
	var err := img.load_jpg_from_buffer(raw)
	if err != OK:
		err = img.load_png_from_buffer(raw)
	if err != OK:
		err = img.load_webp_from_buffer(raw)
	if err == OK and media_tex_rect:
		media_tex_rect.texture = ImageTexture.create_from_image(img)
