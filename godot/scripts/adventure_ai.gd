extends Node
## Klien percakapan suara real-time Gemini 4 Live untuk mode petualangan.
##
## Key tidak pernah masuk repo: dibaca dari environment GEMINI_API_KEY atau disimpan
## di user://gemini_key.cfg (di luar proyek). Mic -> PCM 16kHz dikirim lewat WebSocket;
## balasan audio PCM 24kHz diputar lewat AudioStreamGenerator; transkrip jadi subtitle.

signal transcript(text: String)
signal state_changed(state: String)
signal talking_changed(talking: bool)

const MODEL := "models/gemini-4-live"
const WS_URL := "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent"
const KEY_FILE := "user://gemini_key.cfg"
const IN_RATE := 16000
const OUT_RATE := 24000

var _ws: WebSocketPeer = null
var _ready_live := false
var _setup_sent := false
var _recording := false
var _mic_player: AudioStreamPlayer = null
var _capture: AudioEffectCapture = null
var _mic_bus := -1
var _out_player: AudioStreamPlayer = null
var _out_playback: AudioStreamGeneratorPlayback = null
var _persona := ""
var _game_context := ""
var _last_state := "idle"

func _ready() -> void:
	_out_player = AudioStreamPlayer.new()
	var gen := AudioStreamGenerator.new()
	gen.mix_rate = OUT_RATE
	gen.buffer_length = 0.4
	_out_player.stream = gen
	add_child(_out_player)
	_out_player.play()
	_out_playback = _out_player.get_stream_playback()

func load_key() -> String:
	var env := OS.get_environment("GEMINI_API_KEY")
	if env != "":
		return env.strip_edges()
	if FileAccess.file_exists(KEY_FILE):
		return FileAccess.get_file_as_string(KEY_FILE).strip_edges()
	return ""

func save_key(key: String) -> void:
	var f := FileAccess.open(KEY_FILE, FileAccess.WRITE)
	if f:
		f.store_string(key.strip_edges())

func set_context(persona: String, game_context: String) -> void:
	_persona = persona
	_game_context = game_context

func _set_state(s: String) -> void:
	if s != _last_state:
		_last_state = s
		state_changed.emit(s)

func is_live() -> bool:
	return _ready_live

func connect_live() -> bool:
	var key := load_key()
	if key == "":
		_set_state("no-key")
		return false
	if _ws != null and _ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		return true
	_ws = WebSocketPeer.new()
	_ws.outbound_buffer_size = 1 << 20
	_ws.inbound_buffer_size = 1 << 22
	_setup_sent = false
	_ready_live = false
	var err := _ws.connect_to_url(WS_URL + "?key=" + key)
	if err != OK:
		_set_state("error")
		return false
	_set_state("connecting")
	return true

func _send_setup() -> void:
	var system_text := _persona + "\n\nDATA SISTEM & ALUR GAME:\n" + _game_context
	var setup := {
		"setup": {
			"model": MODEL,
			"generationConfig": {"responseModalities": ["AUDIO"]},
			"outputAudioTranscription": {},
			"systemInstruction": {"parts": [{"text": system_text}]},
		}
	}
	_ws.send_text(JSON.stringify(setup))

func send_text_turn(text: String) -> void:
	if not _ready_live:
		return
	# Konteks game dikirim dulu tanpa menutup turn, lalu pertanyaan user.
	_send_client_content("[STATUS GAME] " + _game_context, false)
	_send_client_content(text, true)

func _send_client_content(text: String, complete: bool) -> void:
	var msg := {
		"clientContent": {
			"turns": [{"role": "user", "parts": [{"text": text}]}],
			"turnComplete": complete,
		}
	}
	_ws.send_text(JSON.stringify(msg))

func start_mic() -> void:
	if not _ready_live or _recording:
		return
	if _mic_bus == -1:
		_mic_bus = AudioServer.bus_count
		AudioServer.add_bus(_mic_bus)
		AudioServer.set_bus_name(_mic_bus, "AngkasaMic")
		_capture = AudioEffectCapture.new()
		AudioServer.add_bus_effect(_mic_bus, _capture)
		AudioServer.set_bus_mute(_mic_bus, true)
	_mic_player = AudioStreamPlayer.new()
	_mic_player.stream = AudioStreamMicrophone.new()
	_mic_player.bus = AudioServer.get_bus_name(_mic_bus)
	add_child(_mic_player)
	_mic_player.play()
	_recording = true
	_send_client_content("[STATUS GAME] " + _game_context, false)
	talking_changed.emit(true)
	_set_state("listening")

func stop_mic() -> void:
	if not _recording:
		return
	_recording = false
	if _mic_player:
		_mic_player.stop()
		_mic_player.queue_free()
		_mic_player = null
	if _ws and _ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_ws.send_text(JSON.stringify({"realtimeInput": {"audioStreamEnd": true}}))
	talking_changed.emit(false)
	_set_state("thinking")

func disconnect_live() -> void:
	stop_mic()
	_ready_live = false
	_setup_sent = false
	if _ws:
		_ws.close()
		_ws = null
	_set_state("idle")

func _process(_delta: float) -> void:
	if _ws == null:
		return
	_ws.poll()
	var st := _ws.get_ready_state()
	if st == WebSocketPeer.STATE_OPEN:
		if not _setup_sent:
			_setup_sent = true
			_send_setup()
		while _ws.get_available_packet_count() > 0:
			_handle_message(_ws.get_packet().get_string_from_utf8())
		if _recording:
			_push_mic()
	elif st == WebSocketPeer.STATE_CLOSED:
		if _ready_live or _last_state == "connecting":
			_set_state("closed")
		_ready_live = false
		_ws = null

func _handle_message(raw: String) -> void:
	var m = JSON.parse_string(raw)
	if typeof(m) != TYPE_DICTIONARY:
		return
	if m.has("setupComplete"):
		_ready_live = true
		_set_state("ready")
		return
	if m.has("serverContent"):
		var sc: Dictionary = m["serverContent"]
		if sc.has("outputTranscription"):
			var t: String = sc["outputTranscription"].get("text", "")
			if t != "":
				transcript.emit(t)
		if sc.has("modelTurn"):
			for p in sc["modelTurn"].get("parts", []):
				if p.has("inlineData"):
					_play_audio(p["inlineData"].get("data", ""))
				elif p.has("text"):
					transcript.emit(p["text"])
		if sc.get("turnComplete", false):
			_set_state("ready")
		if sc.get("interrupted", false):
			_flush_audio()

func _flush_audio() -> void:
	if _out_playback:
		_out_playback.clear_buffer()

func _play_audio(b64: String) -> void:
	if _out_playback == null or b64 == "":
		return
	var raw := Marshalls.base64_to_raw(b64)
	var n := raw.size() / 2
	var frames := PackedVector2Array()
	frames.resize(n)
	for i in n:
		var lo := raw[i * 2]
		var hi := raw[i * 2 + 1]
		var v := (lo | (hi << 8))
		if v > 32767:
			v -= 65536
		var f := float(v) / 32768.0
		frames[i] = Vector2(f, f)
	_out_playback.push_buffer(frames)

func _push_mic() -> void:
	if _capture == null:
		return
	var avail := _capture.get_frames_available()
	if avail <= 0:
		return
	var buf := _capture.get_buffer(avail)
	var mix := AudioServer.get_mix_rate()
	var ratio := float(IN_RATE) / mix
	var out_n := int(buf.size() * ratio)
	if out_n <= 0:
		return
	var bytes := PackedByteArray()
	bytes.resize(out_n * 2)
	for i in out_n:
		var src := float(i) / ratio
		var i0 := int(src)
		var i1 := mini(i0 + 1, buf.size() - 1)
		var frac := src - i0
		var s := lerpf(buf[i0].x, buf[i1].x, frac)
		var v := int(clampf(s, -1.0, 1.0) * 32767.0)
		if v < 0:
			v += 65536
		bytes[i * 2] = v & 0xFF
		bytes[i * 2 + 1] = (v >> 8) & 0xFF
	var msg := {
		"realtimeInput": {
			"mediaChunks": [{"mimeType": "audio/pcm;rate=16000", "data": Marshalls.raw_to_base64(bytes)}]
		}
	}
	_ws.send_text(JSON.stringify(msg))
