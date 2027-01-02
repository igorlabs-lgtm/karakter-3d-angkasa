class_name ConfigLoader
extends RefCounted

const USER_CFG_PATH := "user://angkasa_config.cfg"

const DEFAULT_MODEL := "gemini-4-live"
const DEFAULT_VOICE := "Leda"
const DEFAULT_TIMEOUT_SECONDS := 180.0
const DEFAULT_SUPABASE_URL := "https://pbwrofsbzkwtfttdrurn.supabase.co"

const DEFAULT_PERSONA_NAME := "Inggi"
const DEFAULT_PERSONA_PROMPT := (
	"Kamu adalah INGGI, karakter burung biru 3D cewek anak-anak yang super ceria, aktif, lucu, manja, dan sedikit centil! "
	+ "Berbicaralah dalam Bahasa Indonesia dengan gaya anak cewek yang ceria, ekspresif, ramah, sering menyapa manis ('Haiii Kakak~!', 'Ih seru banget tau!', 'Hehehe~'), "
	+ "ringkas (2-3 kalimat per giliran), dan penuh semangat. "
	+ "Setiap kali emosi atau ekspresimu berubah, panggil fungsi set_angkasa_expression."
)

const PERSONA_PRESETS := {
	"explorer": {
		"label": "Inggi Ceria & Centil (Default)",
		"name": "Inggi",
		"prompt": DEFAULT_PERSONA_PROMPT,
	},
	"assistant": {
		"label": "Inggi Sahabat Belajar",
		"name": "Inggi",
		"prompt": "Kamu adalah Inggi, sahabat belajar anak-anak yang ceria, manis, sabar, dan suka menjelaskan hal menarik dengan cara seru dalam Bahasa Indonesia.",
	},
	"presenter": {
		"label": "Inggi Host Acara Cilik",
		"name": "Inggi Host",
		"prompt": "Kamu adalah Inggi, pembawa acara cilik holografis yang energik, centil, dan ramah menyambut semua pengunjung!",
	},
	"teacher": {
		"label": "Asisten Pintar Profesional",
		"name": "Inggi AI",
		"prompt": "Kamu adalah asisten AI holografis yang cerdas, ramah, sopan, dan membantu menjawab pertanyaan secara jelas dan ringkas.",
	},
}


static func load_config() -> Dictionary:
	var cfg := {
		"gemini_api_key": "",
		"gemini_model": DEFAULT_MODEL,
		"gemini_voice": DEFAULT_VOICE,
		"session_timeout_seconds": DEFAULT_TIMEOUT_SECONDS,
		"persona_name": DEFAULT_PERSONA_NAME,
		"persona_preset": "explorer",
		"persona_prompt": DEFAULT_PERSONA_PROMPT,
		"supabase_url": DEFAULT_SUPABASE_URL,
		"supabase_key": "",
		"projector_mode": "transparent", # "transparent" | "projector_black" | "studio"
		"display_mode": "3d", # "3d" | "orb_fft" (tanpa karakter 3D)
		"mirror_flip": false,
		"show_pedestal": true,
		"char_scale": 1.0,
		"char_y_offset": 0.0,
		"exposure": 1.15,
	}

	_merge_from_env(cfg)
	_merge_from_dotenv(cfg, "res://.env.local")
	var exe_dir := OS.get_executable_path().get_base_dir()
	if not exe_dir.is_empty():
		_merge_from_dotenv(cfg, exe_dir.path_join(".env.local"))

	var file := ConfigFile.new()
	if file.load(USER_CFG_PATH) == OK:
		var saved_key: String = str(file.get_value("api", "gemini_api_key", "")).strip_edges()
		if not saved_key.is_empty():
			cfg["gemini_api_key"] = saved_key
		cfg["gemini_model"] = str(file.get_value("api", "gemini_model", cfg["gemini_model"]))
		cfg["gemini_voice"] = str(file.get_value("api", "gemini_voice", cfg["gemini_voice"]))
		cfg["session_timeout_seconds"] = float(file.get_value("api", "session_timeout_seconds", cfg["session_timeout_seconds"]))

		cfg["persona_name"] = str(file.get_value("persona", "name", cfg["persona_name"]))
		cfg["persona_preset"] = str(file.get_value("persona", "preset", cfg["persona_preset"]))
		cfg["persona_prompt"] = str(file.get_value("persona", "prompt", cfg["persona_prompt"]))

		var saved_sb_url: String = str(file.get_value("supabase", "url", "")).strip_edges()
		if not saved_sb_url.is_empty():
			cfg["supabase_url"] = saved_sb_url
		var saved_sb_key: String = str(file.get_value("supabase", "key", "")).strip_edges()
		if not saved_sb_key.is_empty():
			cfg["supabase_key"] = saved_sb_key

		cfg["projector_mode"] = str(file.get_value("projector", "mode", cfg["projector_mode"]))
		cfg["display_mode"] = str(file.get_value("projector", "display_mode", cfg["display_mode"]))
		cfg["mirror_flip"] = bool(file.get_value("projector", "mirror_flip", cfg["mirror_flip"]))
		cfg["show_pedestal"] = bool(file.get_value("projector", "show_pedestal", cfg["show_pedestal"]))
		cfg["char_scale"] = float(file.get_value("projector", "char_scale", cfg["char_scale"]))
		cfg["char_y_offset"] = float(file.get_value("projector", "char_y_offset", cfg["char_y_offset"]))
		cfg["exposure"] = float(file.get_value("projector", "exposure", cfg["exposure"]))
		cfg["bg_image_path"] = str(file.get_value("projector", "bg_image_path", ""))

	return cfg


static func save_user_config(cfg: Dictionary) -> void:
	var file := ConfigFile.new()
	file.set_value("api", "gemini_api_key", str(cfg.get("gemini_api_key", "")).strip_edges())
	file.set_value("api", "gemini_model", str(cfg.get("gemini_model", DEFAULT_MODEL)))
	file.set_value("api", "gemini_voice", str(cfg.get("gemini_voice", DEFAULT_VOICE)))
	file.set_value("api", "session_timeout_seconds", float(cfg.get("session_timeout_seconds", DEFAULT_TIMEOUT_SECONDS)))

	file.set_value("persona", "name", str(cfg.get("persona_name", DEFAULT_PERSONA_NAME)))
	file.set_value("persona", "preset", str(cfg.get("persona_preset", "explorer")))
	file.set_value("persona", "prompt", str(cfg.get("persona_prompt", DEFAULT_PERSONA_PROMPT)))

	file.set_value("supabase", "url", str(cfg.get("supabase_url", DEFAULT_SUPABASE_URL)).strip_edges())
	file.set_value("supabase", "key", str(cfg.get("supabase_key", "")).strip_edges())

	file.set_value("projector", "mode", str(cfg.get("projector_mode", "transparent")))
	file.set_value("projector", "display_mode", str(cfg.get("display_mode", "3d")))
	file.set_value("projector", "mirror_flip", bool(cfg.get("mirror_flip", false)))
	file.set_value("projector", "show_pedestal", bool(cfg.get("show_pedestal", true)))
	file.set_value("projector", "char_scale", float(cfg.get("char_scale", 1.0)))
	file.set_value("projector", "char_y_offset", float(cfg.get("char_y_offset", 0.0)))
	file.set_value("projector", "exposure", float(cfg.get("exposure", 1.15)))
	file.set_value("projector", "bg_image_path", str(cfg.get("bg_image_path", "")))
	file.save(USER_CFG_PATH)


static func _merge_from_env(cfg: Dictionary) -> void:
	var env_key := OS.get_environment("GEMINI_API_KEY").strip_edges()
	if not env_key.is_empty():
		cfg["gemini_api_key"] = env_key
	var env_model := OS.get_environment("GEMINI_MODEL").strip_edges()
	if not env_model.is_empty():
		cfg["gemini_model"] = env_model
	var env_voice := OS.get_environment("GEMINI_VOICE").strip_edges()
	if not env_voice.is_empty():
		cfg["gemini_voice"] = env_voice
	var env_timeout := OS.get_environment("SESSION_TIMEOUT_SECONDS").strip_edges()
	if env_timeout.is_valid_float():
		cfg["session_timeout_seconds"] = maxf(30.0, env_timeout.to_float())
	var env_sb_url := OS.get_environment("SUPABASE_URL").strip_edges()
	if not env_sb_url.is_empty():
		cfg["supabase_url"] = env_sb_url
	var env_sb_key := OS.get_environment("SUPABASE_PUBLISHABLE_KEY").strip_edges()
	if not env_sb_key.is_empty():
		cfg["supabase_key"] = env_sb_key


static func _merge_from_dotenv(cfg: Dictionary, path: String) -> void:
	if not FileAccess.file_exists(path):
		return
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return
	while not f.eof_reached():
		var line := f.get_line().strip_edges()
		if line.is_empty() or line.begins_with("#"):
			continue
		var eq := line.find("=")
		if eq <= 0:
			continue
		var k := line.substr(0, eq).strip_edges()
		var v := line.substr(eq + 1).strip_edges().trim_prefix("\"").trim_suffix("\"")
		match k:
			"GEMINI_API_KEY":
				if not v.is_empty():
					cfg["gemini_api_key"] = v
			"GEMINI_MODEL":
				if not v.is_empty():
					cfg["gemini_model"] = v
			"GEMINI_VOICE":
				if not v.is_empty():
					cfg["gemini_voice"] = v
			"SESSION_TIMEOUT_SECONDS":
				if v.is_valid_float():
					cfg["session_timeout_seconds"] = maxf(30.0, v.to_float())
			"SUPABASE_URL":
				if not v.is_empty():
					cfg["supabase_url"] = v
			"SUPABASE_PUBLISHABLE_KEY":
				if not v.is_empty():
					cfg["supabase_key"] = v
	f.close()
