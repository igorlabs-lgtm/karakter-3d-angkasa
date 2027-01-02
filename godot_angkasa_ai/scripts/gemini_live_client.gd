class_name GeminiLiveClient
extends Node

## Real-time bidirectional voice client for Gemini 4 Live (BidiGenerateContent v1beta)
## - Model: models/gemini-4-live
## - Voice: Charon (prebuiltVoiceConfig)
## - Input: 16 kHz 16-bit LE mono PCM from microphone (AudioEffectCapture)
## - Output: 24 kHz 16-bit LE mono PCM via AudioStreamGenerator + live RMS lip-sync
## - Function calling: set_angkasa_expression for dynamic 3D emotions & gestures

signal connected_to_live
signal disconnected_from_live(reason: String)
signal connection_error(message: String)
signal user_transcript_received(text: String)
signal ai_transcript_received(text: String)
signal speaking_state_changed(is_speaking: bool)
signal listening_state_changed(is_listening: bool)
signal speech_amplitude_changed(amplitude: float)
signal fft_bands_updated(low: float, mid: float, high: float, spectrum: PackedFloat32Array)
signal mic_level_changed(level: float)
signal expression_requested(expression: String, gesture: String)

const WS_BASE_URL := "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent"
const INPUT_SAMPLE_RATE := 16000
const OUTPUT_SAMPLE_RATE := 24000
const CHUNK_SAMPLES_16K := 1600 # 100 ms per chunk

var api_key: String = ""
var model_name: String = "gemini-4-live"
var voice_name: String = "Charon"
var persona_name: String = "Angkasa"
var persona_prompt: String = ""
var mic_enabled: bool = true

var _ws: WebSocketPeer = WebSocketPeer.new()
var _is_connecting: bool = false
var _is_setup_sent: bool = false
var _is_ready: bool = false
var _is_ai_speaking: bool = false

# Audio nodes & FFT analyzer
var _mic_player: AudioStreamPlayer
var _capture_effect: AudioEffectCapture
var _out_player: AudioStreamPlayer
var _out_playback: AudioStreamGeneratorPlayback
var _spectrum_instance: AudioEffectSpectrumAnalyzerInstance

# Audio buffers
var _mic_accum_16k: PackedByteArray = PackedByteArray()
var _resample_phase: float = 0.0
var _playback_queue: PackedFloat32Array = PackedFloat32Array()
var _playback_read_idx: int = 0
var _keepalive_timer: float = 0.0
var _silence_tail_timer: float = 0.0
var _mic_reopen_cooldown: float = 0.0
var _first_audio_chunk_of_turn: bool = true
var _model_turn_complete: bool = true
var _last_sent_text: String = ""
var _last_sent_ms: int = 0


func _ready() -> void:
	_ws.inbound_buffer_size = 1024 * 1024
	_ws.outbound_buffer_size = 512 * 1024
	_setup_audio_nodes()


func _setup_audio_nodes() -> void:
	# Output player routed to AIVoice bus (has AudioEffectSpectrumAnalyzer for real-time FFT!)
	_out_player = AudioStreamPlayer.new()
	_out_player.name = "GeminiAudioOut"
	var gen := AudioStreamGenerator.new()
	gen.mix_rate = float(OUTPUT_SAMPLE_RATE)
	gen.buffer_length = 0.5
	_out_player.stream = gen
	var ai_bus_idx := AudioServer.get_bus_index("AIVoice")
	if ai_bus_idx >= 0:
		_out_player.bus = &"AIVoice"
		if AudioServer.get_bus_effect_count(ai_bus_idx) > 0:
			_spectrum_instance = AudioServer.get_bus_effect_instance(ai_bus_idx, 0) as AudioEffectSpectrumAnalyzerInstance
	else:
		_out_player.bus = &"Master"
	add_child(_out_player)

	# Microphone capture player routed to muted "Record" bus
	_mic_player = AudioStreamPlayer.new()
	_mic_player.name = "GeminiMicIn"
	_mic_player.stream = AudioStreamMicrophone.new()
	var record_bus_idx := AudioServer.get_bus_index("Record")
	if record_bus_idx >= 0:
		_mic_player.bus = &"Record"
		if AudioServer.get_bus_effect_count(record_bus_idx) > 0:
			var eff := AudioServer.get_bus_effect(record_bus_idx, 0)
			if eff is AudioEffectCapture:
				_capture_effect = eff as AudioEffectCapture
	add_child(_mic_player)


func is_session_active() -> bool:
	return _is_connecting or _is_ready


func start_session(
	p_api_key: String,
	p_model: String = "gemini-4-live",
	p_voice: String = "Charon",
	p_persona_name: String = "Angkasa",
	p_persona_prompt: String = ""
) -> void:
	stop_session("restart")

	api_key = p_api_key.strip_edges()
	model_name = p_model.strip_edges() if not p_model.is_empty() else "gemini-4-live"
	voice_name = p_voice.strip_edges() if not p_voice.is_empty() else "Charon"
	persona_name = p_persona_name.strip_edges() if not p_persona_name.is_empty() else "Angkasa"
	persona_prompt = p_persona_prompt.strip_edges()

	if api_key.is_empty():
		emit_signal("connection_error", "GEMINI_API_KEY belum diisi. Buka Settings untuk memasukkan API key.")
		return

	_ws = WebSocketPeer.new()
	_ws.inbound_buffer_size = 1024 * 1024
	_ws.outbound_buffer_size = 512 * 1024

	var full_url := "%s?key=%s" % [WS_BASE_URL, api_key.uri_encode()]
	var err := _ws.connect_to_url(full_url)
	if err != OK:
		emit_signal("connection_error", "Gagal membuka koneksi WebSocket Gemini 4 Live (err=%d)." % err)
		return

	_is_connecting = true
	_is_setup_sent = false
	_is_ready = false
	_is_ai_speaking = false
	_first_audio_chunk_of_turn = true
	_model_turn_complete = true
	_playback_queue.clear()
	_playback_read_idx = 0
	_mic_accum_16k.clear()
	_keepalive_timer = 0.0

	if not _out_player.playing:
		_out_player.play()
	_out_playback = _out_player.get_stream_playback() as AudioStreamGeneratorPlayback


func stop_session(reason: String = "user_stopped") -> void:
	var was_active := _is_connecting or _is_ready
	_is_connecting = false
	_is_setup_sent = false
	_is_ready = false
	_model_turn_complete = true

	if _mic_player and _mic_player.playing:
		_mic_player.stop()
	if _capture_effect:
		_capture_effect.clear_buffer()

	_playback_queue.clear()
	_playback_read_idx = 0
	_mic_accum_16k.clear()

	if _is_ai_speaking:
		_is_ai_speaking = false
		emit_signal("speaking_state_changed", false)
	emit_signal("speech_amplitude_changed", 0.0)
	emit_signal("mic_level_changed", 0.0)
	emit_signal("fft_bands_updated", 0.0, 0.0, 0.0, PackedFloat32Array([0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]))
	emit_signal("listening_state_changed", false)

	var st := _ws.get_ready_state()
	if st == WebSocketPeer.STATE_OPEN or st == WebSocketPeer.STATE_CONNECTING:
		_ws.close(1000, reason)

	if was_active and reason != "restart":
		emit_signal("disconnected_from_live", reason)


func set_mic_enabled(enabled: bool) -> void:
	mic_enabled = enabled
	if not _is_ready:
		return
	if mic_enabled:
		if not _mic_player.playing:
			_mic_player.play()
		emit_signal("listening_state_changed", true)
	else:
		if _mic_player.playing:
			_mic_player.stop()
		if _capture_effect:
			_capture_effect.clear_buffer()
		emit_signal("mic_level_changed", 0.0)
		emit_signal("listening_state_changed", false)


func send_text_message(text: String) -> void:
	if not _is_ready:
		return
	var trimmed := text.strip_edges()
	if trimmed.is_empty():
		return
	var now_ms := Time.get_ticks_msec()
	if trimmed == _last_sent_text and (now_ms - _last_sent_ms) < 1500:
		return
	_last_sent_text = trimmed
	_last_sent_ms = now_ms
	_model_turn_complete = false
	_mic_reopen_cooldown = 0.70
	var payload := {
		"realtimeInput": {
			"text": trimmed
		}
	}
	_ws.send_text(JSON.stringify(payload))
	emit_signal("user_transcript_received", trimmed)


func send_video_frame_jpeg(jpeg_bytes: PackedByteArray) -> void:
	if not _is_ready or jpeg_bytes.is_empty():
		return
	var payload := {
		"realtimeInput": {
			"video": {
				"mimeType": "image/jpeg",
				"data": Marshalls.raw_to_base64(jpeg_bytes)
			}
		}
	}
	_ws.send_text(JSON.stringify(payload))


func trigger_proactive_scan_prompt() -> void:
	if not _is_ready or _is_ai_speaking:
		return
	var prompt := (
		"[MODE SCAN PROAKTIF] Perhatikan gambar kamera terbaru! "
		+ "Sebutkan hal paling mencolok yang kamu lihat dengan antusias dan ceria, "
		+ "lalu tanyakan 1 pertanyaan singkat kepada pengguna."
	)
	_ws.send_text(JSON.stringify({"realtimeInput": {"text": prompt}}))


func _process(delta: float) -> void:
	if _is_connecting or _is_ready:
		_ws.poll()
		var state := _ws.get_ready_state()

		match state:
			WebSocketPeer.STATE_OPEN:
				if not _is_setup_sent:
					_send_setup_message()
					_is_setup_sent = true
				_drain_incoming_packets()
				if _is_ready:
					_process_microphone(delta)
					_process_keepalive(delta)
			WebSocketPeer.STATE_CLOSED:
				var code := _ws.get_close_code()
				var close_reason := _ws.get_close_reason()
				var was_active := _is_connecting or _is_ready
				_is_connecting = false
				_is_ready = false
				if _mic_player and _mic_player.playing:
					_mic_player.stop()
				if was_active:
					if code != 1000 and code != -1:
						emit_signal("connection_error", "Koneksi Gemini terputus (code %d: %s)" % [code, close_reason])
					emit_signal("disconnected_from_live", close_reason if not close_reason.is_empty() else "closed_%d" % code)

	_pump_audio_playback(delta)
	_sample_fft_spectrum()


func _send_setup_message() -> void:
	var base_prompt := persona_prompt if not persona_prompt.is_empty() else (
		"Kamu adalah %s, asisten karakter holografis yang pintar, hangat, ramah, ekspresif, dan interaktif. "
		+ "Berbicaralah secara alami dalam Bahasa Indonesia (atau ikuti bahasa lawan bicara), ringkas (2-4 kalimat), cerdas, dan penuh semangat."
	) % persona_name
	var system_prompt := (
		base_prompt
		+ "\nATURAN PENTING: Jawab HANYA SATU KALI secara ringkas (2-3 kalimat), jangan pernah mengulang atau menggandakan jawabanmu dalam satu giliran."
		+ "\nSetiap kali emosi atau ekspresimu berubah, panggil fungsi set_angkasa_expression."
	)

	var setup_payload := {
		"setup": {
			"model": "models/%s" % model_name,
			"generationConfig": {
				"responseModalities": ["AUDIO"],
				"speechConfig": {
					"voiceConfig": {
						"prebuiltVoiceConfig": {
							"voiceName": voice_name
						}
					}
				}
			},
			"systemInstruction": {
				"parts": [{"text": system_prompt}]
			},
			"inputAudioTranscription": {},
			"outputAudioTranscription": {},
			"tools": [
				{
					"functionDeclarations": [
						{
							"name": "set_angkasa_expression",
							"description": "Mengubah ekspresi wajah dan gestur sayap karakter 3D Angkasa secara real-time.",
							"parameters": {
								"type": "OBJECT",
								"properties": {
									"expression": {
										"type": "STRING",
										"enum": ["happy", "excited", "thinking", "surprised", "curious", "laughing", "wink", "sad", "angry", "sleepy"],
										"description": "Ekspresi wajah Angkasa"
									},
									"gesture": {
										"type": "STRING",
										"enum": ["none", "welcome", "wave", "pointing", "thinking", "thumbs_up", "celebrate", "nod", "tilt_head", "bow"],
										"description": "Gestur tangan & tubuh humanoid Angkasa"
									}
								},
								"required": ["expression"]
							}
						}
					]
				}
			]
		}
	}

	_ws.send_text(JSON.stringify(setup_payload))


func _drain_incoming_packets() -> void:
	while _ws.get_available_packet_count() > 0:
		var pkt := _ws.get_packet()
		var txt := pkt.get_string_from_utf8()
		if txt.is_empty():
			continue
		var parsed = JSON.parse_string(txt)
		if typeof(parsed) != TYPE_DICTIONARY:
			continue
		_handle_server_message(parsed as Dictionary)


func _handle_server_message(msg: Dictionary) -> void:
	if msg.has("setupComplete"):
		_is_connecting = false
		_is_ready = true
		if _out_player and not _out_player.playing:
			_out_player.play()
			_out_playback = _out_player.get_stream_playback() as AudioStreamGeneratorPlayback
		if mic_enabled and not _mic_player.playing:
			_mic_player.play()
		emit_signal("connected_to_live")
		emit_signal("listening_state_changed", mic_enabled)
		# Trigger immediate warm spoken greeting with Charon's voice
		send_text_message("Sapa pengguna secara singkat dan ramah sebagai Angkasa!")
		return

	if msg.has("toolCall"):
		_model_turn_complete = false
		_mic_reopen_cooldown = 0.70
		_handle_tool_call(msg["toolCall"])
		return

	if not msg.has("serverContent"):
		return

	var sc: Dictionary = msg["serverContent"]

	# Handle barge-in / user interruption immediately
	if sc.get("interrupted", false):
		_playback_queue.clear()
		_playback_read_idx = 0
		_first_audio_chunk_of_turn = true
		_model_turn_complete = true
		if _is_ai_speaking:
			_is_ai_speaking = false
			emit_signal("speaking_state_changed", false)
		emit_signal("speech_amplitude_changed", 0.0)
		return

	# Transcriptions
	if sc.has("inputTranscription") and sc["inputTranscription"] is Dictionary:
		var in_txt := str(sc["inputTranscription"].get("text", "")).strip_edges()
		if not in_txt.is_empty():
			emit_signal("user_transcript_received", in_txt)

	if sc.has("outputTranscription") and sc["outputTranscription"] is Dictionary:
		var out_txt := str(sc["outputTranscription"].get("text", "")).strip_edges()
		if not out_txt.is_empty():
			emit_signal("ai_transcript_received", out_txt)
			_infer_expression_from_text(out_txt)

	# Model audio chunks (24 kHz 16-bit LE mono PCM)
	if sc.has("modelTurn") and sc["modelTurn"] is Dictionary:
		_model_turn_complete = false
		var parts = sc["modelTurn"].get("parts", [])
		if parts is Array:
			for part in parts:
				if not (part is Dictionary):
					continue
				if part.has("inlineData") and part["inlineData"] is Dictionary:
					var b64 := str(part["inlineData"].get("data", ""))
					if not b64.is_empty():
						_enqueue_pcm24k_base64(b64)

	if sc.get("turnComplete", false):
		_first_audio_chunk_of_turn = true
		_model_turn_complete = true
		_mic_reopen_cooldown = maxf(_mic_reopen_cooldown, 0.70)


func _handle_tool_call(tool_call: Dictionary) -> void:
	var calls = tool_call.get("functionCalls", [])
	if not (calls is Array):
		return

	var responses: Array = []
	for fc in calls:
		if not (fc is Dictionary):
			continue
		var call_id := str(fc.get("id", ""))
		var fn_name := str(fc.get("name", ""))
		var args: Dictionary = fc.get("args", {}) if fc.get("args") is Dictionary else {}

		if fn_name == "set_angkasa_expression":
			var expr := str(args.get("expression", "happy"))
			var gest := str(args.get("gesture", "none"))
			emit_signal("expression_requested", expr, gest)

		responses.append({
			"id": call_id,
			"name": fn_name,
			"response": {"status": "ok"}
		})

	if responses.size() > 0:
		var reply := {
			"toolResponse": {
				"functionResponses": responses
			}
		}
		_ws.send_text(JSON.stringify(reply))


func _enqueue_pcm24k_base64(b64: String) -> void:
	var raw := Marshalls.base64_to_raw(b64)
	# Best practice: skip tiny <= 4-byte all-zero leading PCM chunks
	if _first_audio_chunk_of_turn and raw.size() <= 4:
		var all_zero := true
		for b in raw:
			if b != 0:
				all_zero = false
				break
		if all_zero:
			return
	_first_audio_chunk_of_turn = false

	var sample_count := raw.size() / 2
	if sample_count <= 0:
		return

	var old_size := _playback_queue.size()
	_playback_queue.resize(old_size + sample_count)
	for i in range(sample_count):
		var s16 := raw.decode_s16(i * 2)
		_playback_queue[old_size + i] = clampf(float(s16) / 32768.0, -1.0, 1.0)


func _pump_audio_playback(delta: float) -> void:
	if _out_playback == null:
		if _out_player and _out_player.playing:
			_out_playback = _out_player.get_stream_playback() as AudioStreamGeneratorPlayback
		return

	var available_samples := _playback_queue.size() - _playback_read_idx
	if available_samples <= 0:
		if _is_ai_speaking:
			_silence_tail_timer += delta
			if _silence_tail_timer > 0.24:
				_is_ai_speaking = false
				_mic_reopen_cooldown = 0.70
				emit_signal("speaking_state_changed", false)
				emit_signal("speech_amplitude_changed", 0.0)
		return

	_silence_tail_timer = 0.0
	_mic_reopen_cooldown = 0.70
	if not _is_ai_speaking:
		_is_ai_speaking = true
		if _capture_effect:
			_capture_effect.clear_buffer()
		_mic_accum_16k.clear()
		emit_signal("mic_level_changed", 0.0)
		emit_signal("listening_state_changed", false)
		emit_signal("speaking_state_changed", true)

	var frames_avail := _out_playback.get_frames_available()
	var to_push := mini(frames_avail, available_samples)
	if to_push <= 0:
		return

	var sum_sq: float = 0.0
	for i in range(to_push):
		var s := _playback_queue[_playback_read_idx + i]
		sum_sq += s * s
		_out_playback.push_frame(Vector2(s, s))

	_playback_read_idx += to_push

	# Compact queue periodically to keep memory flat
	if _playback_read_idx >= _playback_queue.size():
		_playback_queue.clear()
		_playback_read_idx = 0
	elif _playback_read_idx > 24000:
		_playback_queue = _playback_queue.slice(_playback_read_idx)
		_playback_read_idx = 0

	var rms := sqrt(sum_sq / float(to_push))
	var normalized_amp := clampf(rms * 3.8, 0.0, 1.0)
	emit_signal("speech_amplitude_changed", normalized_amp)


func _sample_fft_spectrum() -> void:
	if _spectrum_instance == null:
		return
	if not _is_ai_speaking:
		emit_signal("fft_bands_updated", 0.0, 0.0, 0.0, PackedFloat32Array([0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]))
		return

	# Extract 3 vocal FFT bands (Low=vowel jaw, Mid=formant width, High=sibilants)
	var low_mag := _spectrum_instance.get_magnitude_for_frequency_range(120.0, 420.0).length()
	var mid_mag := _spectrum_instance.get_magnitude_for_frequency_range(420.0, 1800.0).length()
	var high_mag := _spectrum_instance.get_magnitude_for_frequency_range(1800.0, 5500.0).length()

	var low := clampf((linear_to_db(maxf(low_mag, 0.0001)) + 52.0) / 42.0, 0.0, 1.0)
	var mid := clampf((linear_to_db(maxf(mid_mag, 0.0001)) + 54.0) / 42.0, 0.0, 1.0)
	var high := clampf((linear_to_db(maxf(high_mag, 0.0001)) + 58.0) / 42.0, 0.0, 1.0)

	# 8-band spectrum for holographic FFT Orb & HUD bars
	var edges := [100.0, 220.0, 420.0, 750.0, 1300.0, 2200.0, 3600.0, 5600.0, 8500.0]
	var spec := PackedFloat32Array()
	spec.resize(8)
	for i in range(8):
		var m := _spectrum_instance.get_magnitude_for_frequency_range(edges[i], edges[i + 1]).length()
		spec[i] = clampf((linear_to_db(maxf(m, 0.0001)) + 56.0) / 44.0, 0.0, 1.0)

	emit_signal("fft_bands_updated", low, mid, high, spec)


func _process_microphone(delta: float) -> void:
	if not mic_enabled or _capture_effect == null:
		return

	# Half-duplex anti-feedback: keep mic closed while Inggi speaks, mid-turn (before turnComplete), + 0.70s room echo tail
	if _is_ai_speaking or (not _model_turn_complete) or (_playback_queue.size() - _playback_read_idx) > 0:
		_capture_effect.clear_buffer()
		_mic_accum_16k.clear()
		emit_signal("mic_level_changed", 0.0)
		return

	if _mic_reopen_cooldown > 0.0:
		_mic_reopen_cooldown -= delta
		_capture_effect.clear_buffer()
		_mic_accum_16k.clear()
		emit_signal("mic_level_changed", 0.0)
		if _mic_reopen_cooldown <= 0.0:
			emit_signal("listening_state_changed", true)
		return

	var frames_available := _capture_effect.get_frames_available()
	if frames_available <= 0:
		return

	var stereo_buf: PackedVector2Array = _capture_effect.get_buffer(frames_available)
	var src_rate := float(AudioServer.get_mix_rate())
	var step := src_rate / float(INPUT_SAMPLE_RATE)

	var out_bytes := PackedByteArray()
	var sum_sq: float = 0.0
	var count_mono: int = 0
	while _resample_phase < float(stereo_buf.size()):
		var idx := int(_resample_phase)
		var v := stereo_buf[idx]
		var mono := clampf((v.x + v.y) * 0.5, -1.0, 1.0)
		sum_sq += mono * mono
		count_mono += 1
		var s16 := int(roundf(mono * 32767.0))
		out_bytes.append(s16 & 0xFF)
		out_bytes.append((s16 >> 8) & 0xFF)
		_resample_phase += step
	_resample_phase -= float(stereo_buf.size())

	if count_mono > 0:
		var mic_rms := sqrt(sum_sq / float(count_mono))
		emit_signal("mic_level_changed", clampf(mic_rms * 4.5, 0.0, 1.0))

	if out_bytes.size() > 0:
		_mic_accum_16k.append_array(out_bytes)

	var target_bytes := CHUNK_SAMPLES_16K * 2
	while _mic_accum_16k.size() >= target_bytes:
		var chunk := _mic_accum_16k.slice(0, target_bytes)
		_mic_accum_16k = _mic_accum_16k.slice(target_bytes)
		_send_pcm16k_chunk(chunk)
		_keepalive_timer = 0.0


func _process_keepalive(delta: float) -> void:
	# Prevent 120s BidiGenerateContent inactivity timeout when mic is muted
	_keepalive_timer += delta
	if _keepalive_timer >= 20.0:
		_keepalive_timer = 0.0
		var silence := PackedByteArray()
		silence.resize(CHUNK_SAMPLES_16K * 2)
		_send_pcm16k_chunk(silence)


func _send_pcm16k_chunk(pcm_bytes: PackedByteArray) -> void:
	if not _is_ready:
		return
	var payload := {
		"realtimeInput": {
			"audio": {
				"mimeType": "audio/pcm;rate=16000",
				"data": Marshalls.raw_to_base64(pcm_bytes)
			}
		}
	}
	_ws.send_text(JSON.stringify(payload))


func _infer_expression_from_text(text: String) -> void:
	var low := text.to_lower()
	if low.contains("haha") or low.contains("hehe") or low.contains("lucu"):
		emit_signal("expression_requested", "laughing", "flap")
	elif low.contains("wah") or low.contains("wow") or low.contains("keren") or low.contains("hebat"):
		emit_signal("expression_requested", "excited", "celebrate")
	elif low.contains("hmm") or low.contains("coba") or low.contains("mari kita pikir"):
		emit_signal("expression_requested", "thinking", "tilt_head")
	elif low.contains("halo") or low.contains("hai") or low.contains("selamat datang"):
		emit_signal("expression_requested", "happy", "wave")
	elif low.contains("?"):
		emit_signal("expression_requested", "curious", "tilt_head")
