extends Node3D

## Main Controller for ANGKASA 3D AI Projector Edition
## Orchestrates:
## - Transparent / Pure-Black Projector rendering & calibration (mirror, scale, Y-offset, exposure)
## - Gemini 4 Live (voice: Charon) bidirectional voice & expression sync
## - Hard 3-minute (180s) auto-shutoff sleep timer to protect API quota
## - Auto-hiding HUD (press H or corner button) for clean projection
## - Supabase angkasa-studio preset sync & session logging

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var camera: Camera3D = $Camera3D
@onready var stage_pivot: Node3D = $StagePivot
@onready var angkasa_rig: AngkasaRig = $StagePivot/AngkasaRig
@onready var gemini_client: GeminiLiveClient = $GeminiLiveClient
@onready var supabase_client: SupabaseClient = $SupabaseClient

# HUD references (built cleanly in code for crisp responsive layout across PC & Android)
var hud_layer: CanvasLayer
var hud_panel: PanelContainer
var corner_toggle_btn: Button
var status_label: Label
var timer_label: Label
var subtitle_label: Label
var btn_power: Button
var btn_mic: Button
var btn_bg_mode: Button
var btn_mirror: Button
var btn_pedestal: Button
var btn_settings: Button
var input_text: LineEdit
var settings_panel: PanelContainer
var edit_api_key: LineEdit
var edit_voice: LineEdit
var edit_timeout: SpinBox
var edit_sb_url: LineEdit
var edit_sb_key: LineEdit
var slider_scale: HSlider
var slider_y: HSlider
var slider_exposure: HSlider

var cfg: Dictionary = {}
var hud_visible: bool = true
var session_remaining: float = 180.0
var session_elapsed: float = 0.0
var session_running: bool = false
var _dragging_rotate: bool = false
var _last_mouse_x: float = 0.0
var _subtitle_clear_timer: float = 0.0


func _ready() -> void:
	cfg = ConfigLoader.load_config()
	session_remaining = float(cfg.get("session_timeout_seconds", 180.0))

	_build_hud()
	_connect_signals()
	_apply_projector_settings()

	# Sync latest Angkasa costume preset from Supabase angkasa-studio
	supabase_client.configure(str(cfg.get("supabase_url", "")), str(cfg.get("supabase_key", "")))
	if supabase_client.is_configured():
		supabase_client.fetch_latest_preset()

	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	_update_status_ui("SIAP · Tekan 'Bangunkan Angkasa' (Sesi 3:00)", Color(0.75, 0.85, 0.95))
	_update_timer_label()


func _connect_signals() -> void:
	gemini_client.connected_to_live.connect(_on_gemini_connected)
	gemini_client.disconnected_from_live.connect(_on_gemini_disconnected)
	gemini_client.connection_error.connect(_on_gemini_error)
	gemini_client.speaking_state_changed.connect(_on_speaking_changed)
	gemini_client.listening_state_changed.connect(_on_listening_changed)
	gemini_client.speech_amplitude_changed.connect(_on_speech_amplitude)
	gemini_client.expression_requested.connect(_on_expression_requested)
	gemini_client.ai_transcript_received.connect(_on_ai_transcript)
	gemini_client.user_transcript_received.connect(_on_user_transcript)

	supabase_client.preset_loaded.connect(_on_supabase_preset_loaded)


func _process(delta: float) -> void:
	if session_running:
		session_remaining -= delta
		session_elapsed += delta
		_update_timer_label()

		if session_remaining <= 0.0:
			_shutdown_session("auto_timeout_3min")

	if _subtitle_clear_timer > 0.0:
		_subtitle_clear_timer -= delta
		if _subtitle_clear_timer <= 0.0 and subtitle_label:
			subtitle_label.text = ""


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k := (event as InputEventKey).keycode
		if input_text and input_text.has_focus():
			return
		match k:
			KEY_H:
				_toggle_hud()
			KEY_B:
				_cycle_projector_mode()
			KEY_M:
				_toggle_mirror()
			KEY_P:
				_toggle_pedestal()
			KEY_F:
				_toggle_fullscreen()
			KEY_SPACE:
				_toggle_power()

	# Drag horizontally to rotate Angkasa 360 degrees for projector alignment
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
		_update_status_ui("API Key belum diisi — buka Settings", Color(1.0, 0.55, 0.35))
		settings_panel.visible = true
		return

	session_remaining = float(cfg.get("session_timeout_seconds", 180.0))
	session_elapsed = 0.0
	session_running = false

	_update_status_ui("Menghubungkan Gemini 4 Live (Charon)...", Color(0.45, 0.85, 1.0))
	angkasa_rig.set_ai_state(AngkasaRig.AIState.THINKING)
	btn_power.text = "Menghubungkan..."
	btn_power.disabled = true

	gemini_client.start_session(
		api_key,
		str(cfg.get("gemini_model", "gemini-4-live")),
		str(cfg.get("gemini_voice", "Charon"))
	)


func _shutdown_session(reason: String) -> void:
	var elapsed_sec := int(roundf(session_elapsed))
	session_running = false
	session_remaining = float(cfg.get("session_timeout_seconds", 180.0))
	gemini_client.stop_session(reason)
	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	btn_power.disabled = false
	btn_power.text = "Bangunkan Angkasa (3:00)"

	if reason == "auto_timeout_3min":
		_update_status_ui("Auto-Sleep 3 Menit aktif · Hemat kuota AI", Color(0.68, 0.78, 1.0))
		_show_subtitle("Angkasa beristirahat sejenak (Auto-Sleep 3 menit). Sentuh 'Bangunkan' untuk lanjut.")
	else:
		_update_status_ui("Sesi dihentikan · Mode Istirahat", Color(0.75, 0.82, 0.90))

	_update_timer_label()

	if elapsed_sec >= 2 and supabase_client.is_configured():
		supabase_client.log_ai_session(elapsed_sec, "godot-projector-ai")


func _on_gemini_connected() -> void:
	session_running = true
	btn_power.disabled = false
	btn_power.text = "Matikan Sesi"
	angkasa_rig.set_ai_state(AngkasaRig.AIState.LISTENING)
	angkasa_rig.trigger_gesture("wave", 1.8)
	_update_status_ui("AKTIF · Gemini 4 Live (Charon) Mendengarkan", Color(0.35, 1.0, 0.65))
	_show_subtitle("Angkasa siap! Silakan bicara langsung atau ketik pesan.")


func _on_gemini_disconnected(reason: String) -> void:
	if session_running:
		var elapsed_sec := int(roundf(session_elapsed))
		session_running = false
		if elapsed_sec >= 2 and supabase_client.is_configured():
			supabase_client.log_ai_session(elapsed_sec, "godot-projector-ai")
	btn_power.disabled = false
	btn_power.text = "Bangunkan Angkasa (3:00)"
	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	if reason != "auto_timeout_3min" and reason != "manual_stop":
		_update_status_ui("Terputus (%s) · Siap disambungkan lagi" % reason, Color(1.0, 0.75, 0.35))


func _on_gemini_error(message: String) -> void:
	session_running = false
	btn_power.disabled = false
	btn_power.text = "Bangunkan Angkasa (3:00)"
	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	_update_status_ui(message, Color(1.0, 0.42, 0.42))


func _on_speaking_changed(is_speaking: bool) -> void:
	if not session_running:
		return
	if is_speaking:
		angkasa_rig.set_ai_state(AngkasaRig.AIState.SPEAKING)
		_update_status_ui("BERBICARA · Suara Charon", Color(1.0, 0.84, 0.32))
	else:
		angkasa_rig.set_ai_state(AngkasaRig.AIState.LISTENING)
		_update_status_ui("MENDENGARKAN · Gemini 4 Live", Color(0.35, 0.95, 1.0))


func _on_listening_changed(is_listening: bool) -> void:
	if btn_mic:
		btn_mic.text = "Mic: ON" if is_listening else "Mic: MUTE"


func _on_speech_amplitude(amp: float) -> void:
	angkasa_rig.set_speech_amplitude(amp)


func _on_expression_requested(expr: String, gest: String) -> void:
	angkasa_rig.set_expression(expr)
	if not gest.is_empty() and gest != "none":
		angkasa_rig.trigger_gesture(gest, 1.6)


func _on_ai_transcript(text: String) -> void:
	_show_subtitle("Angkasa: %s" % text)


func _on_user_transcript(text: String) -> void:
	_show_subtitle("Anda: %s" % text)


func _on_supabase_preset_loaded(preset: Dictionary) -> void:
	if preset.has("colors") and preset["colors"] is Dictionary:
		angkasa_rig.apply_costume_colors(preset["colors"])


func _show_subtitle(text: String) -> void:
	if subtitle_label:
		subtitle_label.text = text
		_subtitle_clear_timer = 7.0


func _update_status_ui(text: String, col: Color) -> void:
	if status_label:
		status_label.text = text
		status_label.add_theme_color_override("font_color", col)


func _update_timer_label() -> void:
	if not timer_label:
		return
	var secs := maxi(0, int(ceilf(session_remaining)))
	var mins := secs / 60
	var rem := secs % 60
	timer_label.text = "Auto-Sleep %02d:%02d" % [mins, rem]
	if session_running and secs <= 20:
		timer_label.add_theme_color_override("font_color", Color(1.0, 0.65, 0.25))
	elif session_running:
		timer_label.add_theme_color_override("font_color", Color(0.45, 1.0, 0.72))
	else:
		timer_label.add_theme_color_override("font_color", Color(0.75, 0.80, 0.88))


# --- PROJECTOR & TRANSPARENCY CONTROLS ---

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

	var mirror := bool(cfg.get("mirror_flip", false))
	var s := float(cfg.get("char_scale", 1.0))
	stage_pivot.scale = Vector3(-s if mirror else s, s, s)
	stage_pivot.position.y = float(cfg.get("char_y_offset", 0.0))
	angkasa_rig.set_pedestal_visible(bool(cfg.get("show_pedestal", true)))

	if env:
		env.tonemap_exposure = float(cfg.get("exposure", 1.15))

	if btn_mirror:
		btn_mirror.text = "Mirror: ON" if mirror else "Mirror: OFF"
	if btn_pedestal:
		btn_pedestal.text = "Ring: ON" if bool(cfg.get("show_pedestal", true)) else "Ring: OFF"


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
	else:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)


func _toggle_hud() -> void:
	hud_visible = not hud_visible
	hud_panel.visible = hud_visible
	subtitle_label.visible = hud_visible
	if not hud_visible:
		settings_panel.visible = false
	corner_toggle_btn.text = "HUD (H)" if not hud_visible else "Sembunyikan HUD (H)"
	corner_toggle_btn.modulate.a = 0.28 if not hud_visible else 0.85


# --- MINIMAL, PRO PROJECTOR HUD ---

func _build_hud() -> void:
	hud_layer = CanvasLayer.new()
	hud_layer.name = "ProjectorHUD"
	add_child(hud_layer)

	# Subtle top-right toggle button (fades to 28% opacity when HUD hidden for pure projection)
	corner_toggle_btn = Button.new()
	corner_toggle_btn.text = "Sembunyikan HUD (H)"
	corner_toggle_btn.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	corner_toggle_btn.offset_left = -188
	corner_toggle_btn.offset_top = 14
	corner_toggle_btn.offset_right = -14
	corner_toggle_btn.offset_bottom = 46
	corner_toggle_btn.pressed.connect(_toggle_hud)
	hud_layer.add_child(corner_toggle_btn)

	# Floating Subtitle (centered bottom above panel)
	subtitle_label = Label.new()
	subtitle_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	subtitle_label.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	subtitle_label.offset_left = 48
	subtitle_label.offset_right = -48
	subtitle_label.offset_top = -185
	subtitle_label.offset_bottom = -132
	subtitle_label.add_theme_font_size_override("font_size", 18)
	subtitle_label.add_theme_color_override("font_color", Color(0.98, 0.98, 1.0))
	subtitle_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	subtitle_label.add_theme_constant_override("outline_size", 5)
	hud_layer.add_child(subtitle_label)

	# Bottom Control Bar
	hud_panel = PanelContainer.new()
	hud_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	hud_panel.offset_left = 18
	hud_panel.offset_right = -18
	hud_panel.offset_top = -124
	hud_panel.offset_bottom = -14

	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.05, 0.07, 0.11, 0.76)
	style.border_color = Color(0.28, 0.55, 0.75, 0.35)
	style.set_border_width_all(1)
	style.set_corner_radius_all(14)
	style.set_content_margin_all(12)
	hud_panel.add_theme_stylebox_override("panel", style)
	hud_layer.add_child(hud_panel)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 8)
	hud_panel.add_child(vbox)

	# Row 1: Status + Countdown + Main Buttons
	var row1 := HBoxContainer.new()
	row1.add_theme_constant_override("separation", 8)
	vbox.add_child(row1)

	status_label = Label.new()
	status_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	status_label.add_theme_font_size_override("font_size", 14)
	row1.add_child(status_label)

	timer_label = Label.new()
	timer_label.add_theme_font_size_override("font_size", 14)
	row1.add_child(timer_label)

	btn_power = Button.new()
	btn_power.text = "Bangunkan Angkasa (3:00)"
	btn_power.pressed.connect(_toggle_power)
	row1.add_child(btn_power)

	btn_mic = Button.new()
	btn_mic.text = "Mic: ON"
	btn_mic.pressed.connect(func(): gemini_client.set_mic_enabled(not gemini_client.mic_enabled))
	row1.add_child(btn_mic)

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

	btn_settings = Button.new()
	btn_settings.text = "Settings"
	btn_settings.pressed.connect(func(): settings_panel.visible = not settings_panel.visible)
	row1.add_child(btn_settings)

	# Row 2: Text Prompt Fallback + Projector Scale / Y / Brightness
	var row2 := HBoxContainer.new()
	row2.add_theme_constant_override("separation", 10)
	vbox.add_child(row2)

	input_text = LineEdit.new()
	input_text.placeholder_text = "Ketik pesan ke Angkasa (opsional jika tanpa mic) lalu tekan Enter..."
	input_text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	input_text.text_submitted.connect(func(txt: String):
		if not session_running:
			_start_ai_session()
		else:
			gemini_client.send_text_message(txt)
		input_text.clear()
	)
	row2.add_child(input_text)

	var lbl_s := Label.new()
	lbl_s.text = "Skala"
	row2.add_child(lbl_s)
	slider_scale = HSlider.new()
	slider_scale.min_value = 0.6
	slider_scale.max_value = 1.6
	slider_scale.step = 0.05
	slider_scale.value = float(cfg.get("char_scale", 1.0))
	slider_scale.custom_minimum_size = Vector2(90, 0)
	slider_scale.value_changed.connect(func(v: float):
		cfg["char_scale"] = v
		_apply_projector_settings()
	)
	row2.add_child(slider_scale)

	var lbl_y := Label.new()
	lbl_y.text = "Posisi Y"
	row2.add_child(lbl_y)
	slider_y = HSlider.new()
	slider_y.min_value = -0.6
	slider_y.max_value = 0.6
	slider_y.step = 0.04
	slider_y.value = float(cfg.get("char_y_offset", 0.0))
	slider_y.custom_minimum_size = Vector2(90, 0)
	slider_y.value_changed.connect(func(v: float):
		cfg["char_y_offset"] = v
		_apply_projector_settings()
	)
	row2.add_child(slider_y)

	var lbl_e := Label.new()
	lbl_e.text = "Terang"
	row2.add_child(lbl_e)
	slider_exposure = HSlider.new()
	slider_exposure.min_value = 0.6
	slider_exposure.max_value = 1.8
	slider_exposure.step = 0.05
	slider_exposure.value = float(cfg.get("exposure", 1.15))
	slider_exposure.custom_minimum_size = Vector2(80, 0)
	slider_exposure.value_changed.connect(func(v: float):
		cfg["exposure"] = v
		_apply_projector_settings()
	)
	row2.add_child(slider_exposure)

	_build_settings_modal(style)


func _build_settings_modal(base_style: StyleBoxFlat) -> void:
	settings_panel = PanelContainer.new()
	settings_panel.visible = false
	settings_panel.set_anchors_preset(Control.PRESET_CENTER)
	settings_panel.offset_left = -240
	settings_panel.offset_right = 240
	settings_panel.offset_top = -190
	settings_panel.offset_bottom = 190
	var modal_style := base_style.duplicate() as StyleBoxFlat
	modal_style.bg_color = Color(0.06, 0.08, 0.12, 0.94)
	settings_panel.add_theme_stylebox_override("panel", modal_style)
	hud_layer.add_child(settings_panel)

	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	settings_panel.add_child(v)

	var title := Label.new()
	title.text = "Pengaturan Gemini 4 Live & Supabase"
	title.add_theme_font_size_override("font_size", 16)
	v.add_child(title)

	var l1 := Label.new()
	l1.text = "Gemini API Key (disimpan lokal di perangkat):"
	v.add_child(l1)
	edit_api_key = LineEdit.new()
	edit_api_key.secret = true
	edit_api_key.text = str(cfg.get("gemini_api_key", ""))
	v.add_child(edit_api_key)

	var l2 := Label.new()
	l2.text = "Suara Gemini 4 Live (default: Charon):"
	v.add_child(l2)
	edit_voice = LineEdit.new()
	edit_voice.text = str(cfg.get("gemini_voice", "Charon"))
	v.add_child(edit_voice)

	var l3 := Label.new()
	l3.text = "Auto-Sleep Timer (detik — default 180 = 3 menit):"
	v.add_child(l3)
	edit_timeout = SpinBox.new()
	edit_timeout.min_value = 30
	edit_timeout.max_value = 1800
	edit_timeout.step = 30
	edit_timeout.value = float(cfg.get("session_timeout_seconds", 180.0))
	v.add_child(edit_timeout)

	var l4 := Label.new()
	l4.text = "Supabase URL (angkasa-studio):"
	v.add_child(l4)
	edit_sb_url = LineEdit.new()
	edit_sb_url.text = str(cfg.get("supabase_url", ""))
	v.add_child(edit_sb_url)

	var l5 := Label.new()
	l5.text = "Supabase Publishable Key:"
	v.add_child(l5)
	edit_sb_key = LineEdit.new()
	edit_sb_key.secret = true
	edit_sb_key.text = str(cfg.get("supabase_key", ""))
	v.add_child(edit_sb_key)

	var btns := HBoxContainer.new()
	btns.alignment = BoxContainer.ALIGNMENT_END
	btns.add_theme_constant_override("separation", 8)
	v.add_child(btns)

	var btn_close := Button.new()
	btn_close.text = "Tutup"
	btn_close.pressed.connect(func(): settings_panel.visible = false)
	btns.add_child(btn_close)

	var btn_save := Button.new()
	btn_save.text = "Simpan"
	btn_save.pressed.connect(func():
		cfg["gemini_api_key"] = edit_api_key.text.strip_edges()
		cfg["gemini_voice"] = edit_voice.text.strip_edges() if not edit_voice.text.strip_edges().is_empty() else "Charon"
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
		_update_status_ui("Pengaturan tersimpan", Color(0.45, 1.0, 0.72))
	)
	btns.add_child(btn_save)
