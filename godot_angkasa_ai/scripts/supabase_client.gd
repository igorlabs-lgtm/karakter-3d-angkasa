class_name SupabaseClient
extends Node

## Lightweight REST client for Supabase angkasa-studio
## - Loads latest costume colors from public.rig_presets
## - Logs active 3D AI projector sessions into public.showcase_sessions

signal preset_loaded(preset: Dictionary)
signal session_logged(ok: bool)
signal presentation_images_loaded(items: Array)
signal presentation_image_saved(ok: bool)

var supabase_url: String = ""
var supabase_key: String = ""
var owner_id: String = "studio-local"

var _http_fetch: HTTPRequest
var _http_log: HTTPRequest
var _http_media_fetch: HTTPRequest
var _http_media_save: HTTPRequest


func _ready() -> void:
	_http_fetch = HTTPRequest.new()
	_http_fetch.name = "SupabaseFetch"
	add_child(_http_fetch)
	_http_fetch.request_completed.connect(_on_fetch_completed)

	_http_log = HTTPRequest.new()
	_http_log.name = "SupabaseLog"
	add_child(_http_log)
	_http_log.request_completed.connect(_on_log_completed)

	_http_media_fetch = HTTPRequest.new()
	_http_media_fetch.name = "SupabaseMediaFetch"
	add_child(_http_media_fetch)
	_http_media_fetch.request_completed.connect(_on_media_fetch_completed)

	_http_media_save = HTTPRequest.new()
	_http_media_save.name = "SupabaseMediaSave"
	add_child(_http_media_save)
	_http_media_save.request_completed.connect(_on_media_save_completed)


func configure(url: String, key: String) -> void:
	supabase_url = url.strip_edges().trim_suffix("/")
	supabase_key = key.strip_edges()


func is_configured() -> bool:
	return not supabase_url.is_empty() and not supabase_key.is_empty()


func fetch_latest_preset() -> void:
	if not is_configured():
		return
	var endpoint := "%s/rest/v1/rig_presets?owner=eq.%s&order=updated_at.desc&limit=1" % [supabase_url, owner_id]
	var headers := PackedStringArray([
		"apikey: %s" % supabase_key,
		"Authorization: Bearer %s" % supabase_key,
		"Accept: application/json",
	])
	_http_fetch.request(endpoint, headers, HTTPClient.METHOD_GET)


func fetch_presentation_images() -> void:
	if not is_configured():
		return
	var endpoint := "%s/rest/v1/presentation_images?owner=eq.%s&is_active=eq.true&order=sort_order.asc,created_at.asc" % [supabase_url, owner_id]
	var headers := PackedStringArray([
		"apikey: %s" % supabase_key,
		"Authorization: Bearer %s" % supabase_key,
		"Accept: application/json",
	])
	_http_media_fetch.request(endpoint, headers, HTTPClient.METHOD_GET)


func save_presentation_image(title: String, description: String, image_url: String, sort_order: int = 0) -> void:
	if not is_configured():
		emit_signal("presentation_image_saved", false)
		return
	var endpoint := "%s/rest/v1/presentation_images" % supabase_url
	var headers := PackedStringArray([
		"apikey: %s" % supabase_key,
		"Authorization: Bearer %s" % supabase_key,
		"Content-Type: application/json",
		"Prefer: return=minimal",
	])
	var body := JSON.stringify({
		"owner": owner_id,
		"title": title.strip_edges(),
		"description": description.strip_edges(),
		"image_url": image_url.strip_edges(),
		"sort_order": sort_order,
		"is_active": true,
	})
	_http_media_save.request(endpoint, headers, HTTPClient.METHOD_POST, body)


func log_ai_session(seconds: int, mode: String = "godot-projector-ai") -> void:
	if not is_configured():
		return
	var endpoint := "%s/rest/v1/showcase_sessions" % supabase_url
	var headers := PackedStringArray([
		"apikey: %s" % supabase_key,
		"Authorization: Bearer %s" % supabase_key,
		"Content-Type: application/json",
		"Prefer: return=minimal",
	])
	var body := JSON.stringify({
		"owner": owner_id,
		"mode": mode,
		"ai_used": true,
		"seconds": maxi(1, seconds),
	})
	_http_log.request(endpoint, headers, HTTPClient.METHOD_POST, body)


func _on_fetch_completed(_result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if response_code < 200 or response_code >= 300:
		return
	var parsed = JSON.parse_string(body.get_string_from_utf8())
	if parsed is Array and parsed.size() > 0 and parsed[0] is Dictionary:
		emit_signal("preset_loaded", parsed[0] as Dictionary)


func _on_log_completed(_result: int, response_code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
	emit_signal("session_logged", response_code >= 200 and response_code < 300)


func _on_media_fetch_completed(_result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if response_code < 200 or response_code >= 300:
		return
	var parsed = JSON.parse_string(body.get_string_from_utf8())
	if parsed is Array:
		emit_signal("presentation_images_loaded", parsed as Array)


func _on_media_save_completed(_result: int, response_code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
	emit_signal("presentation_image_saved", response_code >= 200 and response_code < 300)
