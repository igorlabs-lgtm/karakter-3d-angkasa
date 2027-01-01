extends Node3D

## Main Controller for ANGKASA 3D AI Projector Edition
## Orchestrates:
## - Real-time FFT lip-sync (AudioEffectSpectrumAnalyzer) & live Mic input meter
## - Display Mode Toggle: 3D Character Angkasa OR No-3D Hologram FFT Orb
## - Transparent / Pure-Black Projector rendering, Mirror Flip, Calibration & Fullscreen button
## - Hard 3-minute (180s) Mic Session Auto-Sleep Timer
## - Custom Data Persona Editor (Name, Presets, System Prompt -> Gemini 4 Live Charon)
## - Supabase angkasa-studio preset sync & session logging

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var camera: Camera3D = $Camera3D
@onready var stage_pivot: Node3D = $StagePivot
@onready var angkasa_rig: AngkasaRig = $StagePivot/AngkasaRig
@onready var fft_orb: FftOrbVisualizer = $StagePivot/FftOrb
@onready var gemini_client: GeminiLiveClient = $GeminiLiveClient
@onready var supabase_client: SupabaseClient = $SupabaseClient

var hud_layer: CanvasLayer
var hud_panel: PanelContainer
var corner_toggle_btn: Button
var status_label: Label
var timer_label: Label
var mic_meter: ProgressBar
var subtitle_label: Label
var btn_power: Button
var btn_mic: Button
var btn_display_mode: Button
var btn_bg_mode: Button
var btn_mirror: Button
var btn_pedestal: Button
var btn_fullscreen: Button
var btn_persona: Button
var btn_settings: Button
var input_text: LineEdit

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

	supabase_client.configure(str(cfg.get("supabase_url", "")), str(cfg.get("supabase_key", "")))
	if supabase_client.is_configured():
		supabase_client.fetch_latest_preset()

	angkasa_rig.set_ai_state(AngkasaRig.AIState.SLEEPING)
	fft_orb.set_state_color(Color(0.35, 0.50, 0.85))
	_update_status_ui("SIAP · Klik 'Sesi Mic (3:00)' untuk berbicara", Color(0.75, 0.85, 0.95))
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
		if (input_text and input_text.has_focus()) or (settings_panel and settings_panel.visible):
			return
		match k:
			KEY_H:
				_toggle_hud()
			KEY_B:
				_cycle_projector_mode()
			KEY_V:
				_toggle_display_mode()
			KEY_M:
				_toggle_mirror()
			KEY_P:
				_toggle_pedestal()
			KEY_F:
				_toggle_fullscreen()
			KEY_SPACE:
				_toggle_power()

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

	_update_status_ui("Menghubungkan Gemini 4 Live (%s)..." % str(cfg.get("gemini_voice", "Charon")), Color(0.45, 0.85, 1.0))
	angkasa_rig.set_ai_state(AngkasaRig.AIState.THINKING)
	fft_orb.set_state_color(Color(0.68, 0.45, 1.0))
	btn_power.text = "Menghubungkan..."
	btn_power.disabled = true

	gemini_client.start_session(
		api_key,
		str(cfg.get("gemini_model", "gemini-4-live")),
		str(cfg.get("gemini_voice", "Charon")),
		str(cfg.get("persona_name", "Angkasa")),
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
		_show_subtitle("Sesi 3 menit selesai. Klik 'Sesi Mic (3:00)' untuk mulai lagi.")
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
	fft_orb.set_state_color(Color(0.15, 0.85, 1.0))
	var pname := str(cfg.get("persona_name", "Angkasa"))
	_update_status_ui("MIC AKTIF · %s (%s) Mendengarkan" % [pname, str(cfg.get("gemini_voice", "Charon"))], Color(0.35, 1.0, 0.65))


func _on_gemini_disconnected(reason: String) -> void:
	if session_running:
		var elapsed_sec := int(roundf(session_elapsed))
		session_running = false
		if elapsed_sec >= 2 and supabase_client.is_configured():
			supabase_client.log_ai_session(elapsed_sec, "godot-projector-ai")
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
		fft_orb.set_state_color(Color(1.0, 0.78, 0.22))
		_update_status_ui("BERBICARA (FFT Lip-Sync) · %s" % str(cfg.get("gemini_voice", "Charon")), Color(1.0, 0.84, 0.32))
	else:
		angkasa_rig.set_ai_state(AngkasaRig.AIState.LISTENING)
		fft_orb.set_state_color(Color(0.15, 0.85, 1.0))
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
		angkasa_rig.trigger_gesture(gest, 1.6)


func _on_ai_transcript(text: String) -> void:
	_show_subtitle("%s: %s" % [str(cfg.get("persona_name", "Angkasa")), text])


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
	timer_label.text = "Timer %02d:%02d" % [mins, rem]
	if session_running and secs <= 20:
		timer_label.add_theme_color_override("font_color", Color(1.0, 0.65, 0.25))
	elif session_running:
		timer_label.add_theme_color_override("font_color", Color(0.45, 1.0, 0.72))
	else:
		timer_label.add_theme_color_override("font_color", Color(0.75, 0.80, 0.88))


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

	# Toggle 3D Character vs No-3D Hologram FFT Orb
	var use_3d := str(cfg.get("display_mode", "3d")) == "3d"
	angkasa_rig.visible = use_3d
	fft_orb.visible = not use_3d
	if btn_display_mode:
		btn_display_mode.text = "Visual: Karakter 3D" if use_3d else "Visual: Orb FFT (No 3D)"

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


func _toggle_display_mode() -> void:
	var cur := str(cfg.get("display_mode", "3d"))
	cfg["display_mode"] = "orb_fft" if cur == "3d" else "3d"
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
	subtitle_label.visible = hud_visible
	if not hud_visible:
		settings_panel.visible = false
	corner_toggle_btn.text = "HUD (H)" if not hud_visible else "Sembunyikan HUD (H)"
	corner_toggle_btn.modulate.a = 0.28 if not hud_visible else 0.85


# --- HUD & PERSONA SETTINGS ---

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

	subtitle_label = Label.new()
	subtitle_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	subtitle_label.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	subtitle_label.offset_left = 48
	subtitle_label.offset_right = -48
	subtitle_label.offset_top = -195
	subtitle_label.offset_bottom = -138
	subtitle_label.add_theme_font_size_override("font_size", 18)
	subtitle_label.add_theme_color_override("font_color", Color(0.98, 0.98, 1.0))
	subtitle_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	subtitle_label.add_theme_constant_override("outline_size", 5)
	hud_layer.add_child(subtitle_label)

	hud_panel = PanelContainer.new()
	hud_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	hud_panel.offset_left = 18
	hud_panel.offset_right = -18
	hud_panel.offset_top = -130
	hud_panel.offset_bottom = -14

	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.05, 0.07, 0.11, 0.78)
	style.border_color = Color(0.28, 0.55, 0.75, 0.35)
	style.set_border_width_all(1)
	style.set_corner_radius_all(14)
	style.set_content_margin_all(12)
	hud_panel.add_theme_stylebox_override("panel", style)
	hud_layer.add_child(hud_panel)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 8)
	hud_panel.add_child(vbox)

	# Row 1: Status + Mic Meter + Timer + Core Buttons
	var row1 := HBoxContainer.new()
	row1.add_theme_constant_override("separation", 8)
	vbox.add_child(row1)

	status_label = Label.new()
	status_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	status_label.add_theme_font_size_override("font_size", 14)
	row1.add_child(status_label)

	mic_meter = ProgressBar.new()
	mic_meter.min_value = 0.0
	mic_meter.max_value = 100.0
	mic_meter.show_percentage = false
	mic_meter.custom_minimum_size = Vector2(76, 14)
	mic_meter.tooltip_text = "Level Suara Mikrofon"
	row1.add_child(mic_meter)

	timer_label = Label.new()
	timer_label.add_theme_font_size_override("font_size", 14)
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
	btn_display_mode.text = "Visual: Karakter 3D"
	btn_display_mode.pressed.connect(_toggle_display_mode)
	row1.add_child(btn_display_mode)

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

	# Row 2: Interactive Chat Bar with Mic Mode Option + Projector Calibration Sliders
	var row2 := HBoxContainer.new()
	row2.add_theme_constant_override("separation", 8)
	vbox.add_child(row2)

	var btn_chat_mode := Button.new()
	btn_chat_mode.text = "Mode: Mic + Chat"
	btn_chat_mode.tooltip_text = "Ganti antara interaksi Mic + Chat atau Chat Teks saja"
	btn_chat_mode.pressed.connect(func():
		var next_mic := not gemini_client.mic_enabled
		gemini_client.set_mic_enabled(next_mic)
		btn_chat_mode.text = "Mode: Mic + Chat" if next_mic else "Mode: Chat Saja"
		_update_status_ui("Mode interaksi: %s" % ("Mic + Chat" if next_mic else "Chat Teks (Mic OFF)"), Color(0.45, 0.90, 1.0))
	)
	row2.add_child(btn_chat_mode)

	input_text = LineEdit.new()
	input_text.placeholder_text = "Ketik pesan ke AI atau bicara lewat Mic (3:00)..."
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

	var lbl_s := Label.new()
	lbl_s.text = "Skala"
	row2.add_child(lbl_s)
	slider_scale = HSlider.new()
	slider_scale.min_value = 0.6
	slider_scale.max_value = 1.6
	slider_scale.step = 0.05
	slider_scale.value = float(cfg.get("char_scale", 1.0))
	slider_scale.custom_minimum_size = Vector2(80, 0)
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
	slider_y.custom_minimum_size = Vector2(80, 0)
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
	slider_exposure.custom_minimum_size = Vector2(70, 0)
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
	title.text = "Pengaturan Data Persona, Gemini 4 Live & Supabase"
	title.add_theme_font_size_override("font_size", 16)
	v.add_child(title)

	# --- DATA PERSONA SECTION ---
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
	edit_persona_name.text = str(cfg.get("persona_name", "Angkasa"))
	v.add_child(edit_persona_name)

	var lp2 := Label.new()
	lp2.text = "Data Persona / System Prompt (identitas, tugas, gaya bicara):"
	v.add_child(lp2)
	edit_persona_prompt = TextEdit.new()
	edit_persona_prompt.custom_minimum_size = Vector2(0, 96)
	edit_persona_prompt.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	edit_persona_prompt.text = str(cfg.get("persona_prompt", ConfigLoader.DEFAULT_PERSONA_PROMPT))
	v.add_child(edit_persona_prompt)

	# --- GEMINI 4 LIVE & TIMER ---
	var l1 := Label.new()
	l1.text = "Gemini API Key (tersimpan lokal di perangkat):"
	v.add_child(l1)
	edit_api_key = LineEdit.new()
	edit_api_key.secret = true
	edit_api_key.text = str(cfg.get("gemini_api_key", ""))
	v.add_child(edit_api_key)

	var row_vt := HBoxContainer.new()
	row_vt.add_theme_constant_override("separation", 10)
	v.add_child(row_vt)

	var lv := Label.new()
	lv.text = "Suara:"
	row_vt.add_child(lv)
	edit_voice = LineEdit.new()
	edit_voice.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	edit_voice.text = str(cfg.get("gemini_voice", "Charon"))
	row_vt.add_child(edit_voice)

	var lt := Label.new()
	lt.text = "Timer (detik):"
	row_vt.add_child(lt)
	edit_timeout = SpinBox.new()
	edit_timeout.min_value = 30
	edit_timeout.max_value = 1800
	edit_timeout.step = 30
	edit_timeout.value = float(cfg.get("session_timeout_seconds", 180.0))
	row_vt.add_child(edit_timeout)

	# --- SUPABASE ---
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

	var btn_close := Button.new()
	btn_close.text = "Tutup"
	btn_close.pressed.connect(func(): settings_panel.visible = false)
	btns.add_child(btn_close)

	var btn_save := Button.new()
	btn_save.text = "Simpan Persona & Pengaturan"
	btn_save.pressed.connect(func():
		cfg["persona_name"] = edit_persona_name.text.strip_edges() if not edit_persona_name.text.strip_edges().is_empty() else "Angkasa"
		cfg["persona_prompt"] = edit_persona_prompt.text.strip_edges()
		var sel_idx := opt_persona_preset.selected
		if sel_idx >= 0:
			cfg["persona_preset"] = str(opt_persona_preset.get_item_metadata(sel_idx))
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
		_update_status_ui("Persona '%s' & pengaturan tersimpan" % str(cfg["persona_name"]), Color(0.45, 1.0, 0.72))
	)
	btns.add_child(btn_save)
