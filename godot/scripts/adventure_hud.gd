extends CanvasLayer
## HUD mode petualangan: HP, objektif, kartu edukatif, bar boss, cooldown skill,
## panel AI (key + tombol bicara + teks + subtitle), dan layar akhir.

signal skill_pressed(id: String)
signal basic_pressed()
signal ai_talk_pressed()
signal ai_text_submitted(text: String)
signal ai_key_saved(key: String)
signal restart_pressed()

var _hp_bar: ProgressBar
var _hp_label: Label
var _objective: Label
var _info: Label
var _boss_bar: ProgressBar
var _boss_wrap: VBoxContainer
var _subtitle: Label
var _ai_state: Label
var _ai_panel: PanelContainer
var _key_input: LineEdit
var _text_input: LineEdit
var _talk_btn: Button
var _skill_btns := {}
var _skill_fills := {}
var _minimap: Control
var _mm_player := Vector3.ZERO
var _mm_dots := []
var _mm_cage := Vector3.ZERO
var _mm_egg := Vector3.ZERO
var _mm_rescue := 0
var _mm_radius := 50.0

func _ready() -> void:
	layer = 10
	_build_top_left()
	_build_boss()
	_build_minimap()
	_build_bottom()
	_build_ai_panel()

func _panel() -> PanelContainer:
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.05, 0.08, 0.06, 0.82)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(12)
	p.add_theme_stylebox_override("panel", sb)
	return p

func _label(text: String, size: int, color := Color(0.95, 0.97, 0.9)) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l

func _build_top_left() -> void:
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_TOP_LEFT)
	m.add_theme_constant_override("margin_left", 16)
	m.add_theme_constant_override("margin_top", 16)
	add_child(m)
	var p := _panel()
	m.add_child(p)
	var v := VBoxContainer.new()
	p.add_child(v)
	v.add_child(_label("ANGKASA · Heart of Avessia", 16, Color(0.6, 0.95, 0.8)))
	_hp_label = _label("HP 100", 14)
	v.add_child(_hp_label)
	_hp_bar = ProgressBar.new()
	_hp_bar.custom_minimum_size = Vector2(220, 14)
	_hp_bar.max_value = 100
	_hp_bar.value = 100
	_hp_bar.show_percentage = false
	v.add_child(_hp_bar)
	_objective = _label("", 14, Color(0.98, 0.9, 0.6))
	_objective.custom_minimum_size = Vector2(300, 0)
	v.add_child(_objective)
	_info = _label("", 13, Color(0.75, 0.95, 0.85))
	_info.custom_minimum_size = Vector2(300, 0)
	v.add_child(_info)

func _build_boss() -> void:
	var m := MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	m.grow_horizontal = Control.GROW_DIRECTION_BOTH
	m.add_theme_constant_override("margin_top", 16)
	add_child(m)
	_boss_wrap = VBoxContainer.new()
	m.add_child(_boss_wrap)
	var p := _panel()
	_boss_wrap.add_child(p)
	var v := VBoxContainer.new()
	p.add_child(v)
	v.add_child(_label("KEPALA PEMBURU", 14, Color(1, 0.5, 0.4)))
	_boss_bar = ProgressBar.new()
	_boss_bar.custom_minimum_size = Vector2(240, 14)
	_boss_bar.max_value = 1
	_boss_bar.value = 1
	_boss_bar.show_percentage = false
	v.add_child(_boss_bar)
	_boss_wrap.visible = false

func _build_minimap() -> void:
	var m := MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	m.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	m.add_theme_constant_override("margin_right", 16)
	m.add_theme_constant_override("margin_top", 16)
	add_child(m)
	var p := _panel()
	m.add_child(p)
	_minimap = Control.new()
	_minimap.custom_minimum_size = Vector2(150, 150)
	_minimap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_minimap.draw.connect(_draw_minimap)
	p.add_child(_minimap)

func update_minimap(player_pos: Vector3, dots: Array, cage: Vector3, egg: Vector3, rescue: int, radius := 50.0) -> void:
	_mm_player = player_pos
	_mm_dots = dots
	_mm_cage = cage
	_mm_egg = egg
	_mm_rescue = rescue
	_mm_radius = radius
	if _minimap:
		_minimap.queue_redraw()

func _draw_minimap() -> void:
	var c := _minimap.size / 2.0
	var scale := (_minimap.size.x / 2.0 - 6.0) / _mm_radius
	_minimap.draw_circle(c, _minimap.size.x / 2.0 - 2.0, Color(0.08, 0.14, 0.1, 0.9))
	_minimap.draw_arc(c, _minimap.size.x / 2.0 - 3.0, 0, TAU, 48, Color(0.4, 0.7, 0.5, 0.7), 1.5)
	var to2 := func(p: Vector3) -> Vector2: return c + Vector2(p.x, p.z) * scale
	if _mm_rescue < 2:
		_minimap.draw_circle(to2.call(_mm_cage), 4.0, Color(0.9, 0.8, 0.3))
	if _mm_rescue < 2:
		_minimap.draw_circle(to2.call(_mm_egg), 3.0, Color(0.95, 0.95, 0.8))
	for d in _mm_dots:
		var r := 4.5 if d.get("boss", false) else 3.0
		_minimap.draw_circle(to2.call(d["pos"]), r, d["color"])
	_minimap.draw_circle(to2.call(_mm_player), 4.0, Color(0.4, 1.0, 0.85))
	_minimap.draw_circle(to2.call(_mm_player), 6.0, Color(0.4, 1.0, 0.85, 0.3))

func _build_bottom() -> void:
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	m.add_theme_constant_override("margin_bottom", 16)
	m.add_theme_constant_override("margin_left", 16)
	m.add_theme_constant_override("margin_right", 16)
	add_child(m)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 10)
	m.add_child(h)
	var atk := Button.new()
	atk.text = "F Serang"
	atk.custom_minimum_size = Vector2(96, 44)
	atk.pressed.connect(func(): basic_pressed.emit())
	h.add_child(atk)
	for id in ["gust", "dive", "screech"]:
		var b := Button.new()
		b.text = {"gust": "1 Hembusan", "dive": "2 Tukik", "screech": "3 Pekik"}[id]
		b.custom_minimum_size = Vector2(110, 44)
		b.pressed.connect(func(): skill_pressed.emit(id))
		h.add_child(b)
		_skill_btns[id] = b
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(spacer)
	_talk_btn = Button.new()
	_talk_btn.text = "🎙 Bicara dengan Angkasa (T)"
	_talk_btn.custom_minimum_size = Vector2(240, 44)
	_talk_btn.pressed.connect(func(): ai_talk_pressed.emit())
	h.add_child(_talk_btn)
	var sub_wrap := VBoxContainer.new()
	sub_wrap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(sub_wrap)
	_subtitle = _label("", 15, Color(0.7, 0.95, 0.95))
	_subtitle.custom_minimum_size = Vector2(320, 0)
	_subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	sub_wrap.add_child(_subtitle)

func _build_ai_panel() -> void:
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_TOP_WIDE)
	m.add_theme_constant_override("margin_top", 70)
	m.add_theme_constant_override("margin_left", 16)
	add_child(m)
	_ai_panel = _panel()
	_ai_panel.visible = false
	m.add_child(_ai_panel)
	var v := VBoxContainer.new()
	_ai_panel.add_child(v)
	_ai_state = _label("AI: belum tersambung", 13, Color(0.7, 0.9, 0.9))
	v.add_child(_ai_state)
	var kh := HBoxContainer.new()
	v.add_child(kh)
	_key_input = LineEdit.new()
	_key_input.placeholder_text = "Tempel API key Gemini (disimpan di user://, bukan repo)"
	_key_input.secret = true
	_key_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	kh.add_child(_key_input)
	var save := Button.new()
	save.text = "Simpan Key"
	save.pressed.connect(func(): ai_key_saved.emit(_key_input.text))
	kh.add_child(save)
	var th := HBoxContainer.new()
	v.add_child(th)
	_text_input = LineEdit.new()
	_text_input.placeholder_text = "Ketik pertanyaan untuk Angkasa…"
	_text_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_text_input.text_submitted.connect(func(t): ai_text_submitted.emit(t))
	th.add_child(_text_input)
	var send := Button.new()
	send.text = "Kirim"
	send.pressed.connect(func(): ai_text_submitted.emit(_text_input.text))
	th.add_child(send)

func set_hp(hp: float) -> void:
	_hp_bar.value = hp
	_hp_label.text = "HP %d" % int(hp)

func set_objective(text: String) -> void:
	_objective.text = "▸ " + text

func show_card(title: String, body: String) -> void:
	_info.text = "★ " + title + ": " + body

func set_info(text: String) -> void:
	_info.text = text

func set_boss(frac: float, show: bool) -> void:
	_boss_wrap.visible = show
	_boss_bar.value = frac

func set_cooldown(id: String, frac: float) -> void:
	if _skill_btns.has(id):
		_skill_btns[id].disabled = frac > 0.0
		_skill_btns[id].text = {"gust": "1 Hembusan", "dive": "2 Tukik", "screech": "3 Pekik"}[id] + (" (%.1f)" % (frac * {"gust": 2.5, "dive": 4.0, "screech": 6.0}[id]) if frac > 0 else "")

func set_subtitle(text: String) -> void:
	_subtitle.text = text

func set_ai_state(text: String) -> void:
	_ai_state.text = "AI: " + text

func toggle_ai_panel(show: bool) -> void:
	_ai_panel.visible = show

func set_talking(on: bool) -> void:
	_talk_btn.text = "⏹ Stop Bicara (T)" if on else "🎙 Bicara dengan Angkasa (T)"

func show_end(win: bool) -> void:
	if win:
		_objective.text = "▸ SANCTUARY TERJAGA! Kakatua bebas & telur aman."
		_info.text = "Tekan R untuk main lagi. Little wings, big adventures!"
	else:
		_objective.text = "▸ ANGKASA GUGUR… Pemburu terlalu kuat."
		_info.text = "Tekan R untuk coba lagi."

func hide_end() -> void:
	pass
