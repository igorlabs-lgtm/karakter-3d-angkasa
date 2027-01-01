/**
 * Supabase access for the studio, over plain fetch (no SDK dependency).
 *
 * Everything is optional: without VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY the app
 * stays fully local and every call here reports `cloudEnabled === false`.
 * Only the public anon key is ever sent, and the SQL policies in supabase/migrations
 * narrow every row and object to OWNER.
 */

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const OWNER = 'studio-local';
export const BUCKET = 'rig-exports';

export const cloudEnabled = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(rawUrl) && anonKey.length > 20;

export function cloudInfo() {
  if (!rawUrl) return { enabled: false, note: 'VITE_SUPABASE_URL belum diisi.' };
  if (anonKey.length <= 20) return { enabled: false, note: 'VITE_SUPABASE_ANON_KEY belum diisi.' };
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(rawUrl)) return { enabled: false, note: 'URL Supabase tidak valid.' };
  return { enabled: true, note: rawUrl.replace(/^https:\/\//, '') };
}

async function call(path, { method = 'GET', json, binary = null, prefer = '', signal } = {}) {
  if (!cloudEnabled) return { ok: false, reason: 'disabled' };

  const headers = { apikey: anonKey, authorization: `Bearer ${anonKey}` };
  if (binary !== null) {
    headers['content-type'] = 'application/octet-stream';
    headers['x-upsert'] = 'true';
  } else if (json !== undefined) {
    headers['content-type'] = 'application/json';
  }
  if (prefer) headers.prefer = prefer;

  let res;
  try {
    res = await fetch(`${rawUrl}${path}`, {
      method,
      headers,
      signal,
      body: binary !== null ? binary : json === undefined ? undefined : JSON.stringify(json),
    });
  } catch (err) {
    if (err && err.name === 'AbortError') return { ok: false, reason: 'aborted' };
    return { ok: false, reason: 'network' };
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) return { ok: false, reason: 'denied' };
    if (res.status === 404) return { ok: false, reason: 'missing' };
    return { ok: false, reason: `http-${res.status}` };
  }
  if (method === 'HEAD' || res.status === 204) return { ok: true, data: null };
  const text = await res.text();
  return { ok: true, data: text ? JSON.parse(text) : null };
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------
export function listPresets(limit = 20) {
  return call(
    `/rest/v1/rig_presets?select=*&owner=eq.${encodeURIComponent(OWNER)}&order=updated_at.desc&limit=${limit}`
  );
}

export function savePreset(preset) {
  const payload = {
    name: (preset.name || 'Preset').slice(0, 80),
    lod: preset.lod || 'LOD0',
    colors: preset.colors || {},
    accessory: preset.accessory || null,
    vfx: preset.vfx || null,
    anim_id: preset.animId || null,
    expression_id: preset.expressionId || null,
    owner: OWNER,
    updated_at: new Date().toISOString(),
  };
  return call('/rest/v1/rig_presets', { method: 'POST', json: payload, prefer: 'return=representation' });
}

// ---------------------------------------------------------------------------
// Speech lines
// ---------------------------------------------------------------------------
export function listSpeechLines(limit = 40) {
  return call(
    `/rest/v1/speech_lines?select=*&owner=eq.${encodeURIComponent(OWNER)}&order=sort.asc&limit=${limit}`
  );
}

export function saveSpeechLine(text, emotion = null, sort = 0) {
  const clean = (text || '').trim().slice(0, 300);
  if (!clean) return Promise.resolve({ ok: false, reason: 'empty' });
  return call('/rest/v1/speech_lines', {
    method: 'POST',
    json: { text: clean, emotion, sort, owner: OWNER },
    prefer: 'return=representation',
  });
}

// ---------------------------------------------------------------------------
// Showcase telemetry
// ---------------------------------------------------------------------------
export function logShowcase(seconds, aiUsed) {
  return call('/rest/v1/showcase_sessions', {
    method: 'POST',
    json: { owner: OWNER, mode: 'kiosk', ai_used: !!aiUsed, seconds: Math.max(0, Math.round(seconds)) },
  });
}

// ---------------------------------------------------------------------------
// Storage: exported / imported character models
// ---------------------------------------------------------------------------
function safeName(fileName) {
  return (fileName || 'angkasa.glb').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-90);
}

export function uploadExport(blob, fileName) {
  if (!(blob instanceof Blob) || !blob.size) return Promise.resolve({ ok: false, reason: 'empty' });
  const path = `${OWNER}/${safeName(fileName)}`;
  return call(`/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', binary: blob }).then((res) => {
    if (!res.ok) return res;
    return { ok: true, path, publicUrl: `${rawUrl}/storage/v1/object/public/${BUCKET}/${path}` };
  });
}

export function listExports(limit = 50) {
  return call(`/storage/v1/object/list/${BUCKET}`, {
    method: 'POST',
    json: { prefix: `${OWNER}/`, limit, sortBy: { column: 'created_at', order: 'desc' } },
  });
}
