import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim();
const SUPABASE_KEY = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

export const DEFAULT_OWNER = 'studio-local';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

/**
 * Ubah error supabase-js/PostgREST jadi pesan singkat yang bisa langsung
 * ditindaklanjuti user. `table` opsional — kalau kosong, nama tabel diambil
 * dari `error.hint` bawaan PostgREST.
 */
export function explainSupabaseError(error, table) {
  if (!error) return null;
  const code = String(error.code || '');
  const msg = String(error.message || error || '');
  const hint = String(error.hint || '');
  const found = table || (hint.match(/public\.([a-z_]+)/i) || [])[1];
  const t = found ? `"${found}"` : '';

  if (/failed to fetch|networkerror|err_network|load failed/i.test(msg)) {
    return `Koneksi ke Supabase mati — cek jaringan, VITE_SUPABASE_URL, dan CORS${t ? ` (${t})` : ''}.`;
  }
  if (code === '42501' || /insufficient privilege/i.test(msg)) {
    return `Akses ditolak: GRANT untuk role anon belum ada di ${t || 'tabel ini'}. Jalankan di Supabase SQL Editor: GRANT SELECT, INSERT, UPDATE, DELETE ON public.${found || '<tabel>'} TO anon;`;
  }
  if (code === '42P01' || /relation .* does not exist/i.test(msg)) {
    return `Tabel ${t || 'yang diminta'} belum dibuat di schema public Supabase.`;
  }
  if (code === 'PGRST205' || /could not find the table/i.test(msg)) {
    return `PostgREST tidak melihat tabel ${t || 'yang diminta'} — pastikan ada di schema public.`;
  }
  if (code === 'PGRST116' || /no rows/i.test(msg)) {
    return `Tidak ada baris yang cocok di ${t || 'tabel ini'} (kemungkinan RLS memfilter semua data).`;
  }
  if (code === '23505') return `Gagal simpan: data duplikat (unique constraint) di ${t || 'tabel ini'}.`;
  if (code === '23502') return `Gagal simpan: ada kolom wajib (NOT NULL) yang kosong di ${t || 'tabel ini'}.`;
  if (code === '22P02' || /invalid input syntax/i.test(msg)) {
    return `Gagal simpan: tipe data kolom tidak cocok untuk ${t || 'tabel ini'}.`;
  }
  if (code === 'PGRST301' || /jwt/i.test(msg)) {
    return 'Publishable key tidak valid — periksa VITE_SUPABASE_PUBLISHABLE_KEY.';
  }
  return msg;
}

/**
 * Fetch saved character rig presets from public.rig_presets.
 */
export async function fetchRigPresets() {
  if (!supabase) return { data: [], error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('rig_presets')
    .select('id, owner, name, lod, colors, accessory, vfx, anim_id, expression_id, updated_at')
    .eq('owner', DEFAULT_OWNER)
    .order('updated_at', { ascending: false });
}

/**
 * Save a new character rig preset to public.rig_presets.
 */
export async function saveRigPreset(preset) {
  if (!supabase) return { data: null, error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('rig_presets')
    .insert({
      owner: DEFAULT_OWNER,
      name: preset.name,
      lod: preset.lod || 'LOD0',
      colors: preset.colors || {},
      accessory: preset.accessory ?? 'none',
      vfx: preset.vfx ?? 'none',
      anim_id: preset.anim_id ?? 'idle',
      expression_id: preset.expression_id ?? 'happy',
      updated_at: new Date().toISOString(),
    })
    .select('id, owner, name, lod, colors, accessory, vfx, anim_id, expression_id, updated_at')
    .single();
}

/**
 * Delete a saved preset by id from public.rig_presets.
 */
export async function deleteRigPreset(id) {
  if (!supabase) return { error: new Error('Supabase belum dikonfigurasi') };
  return supabase.from('rig_presets').delete().eq('id', id).eq('owner', DEFAULT_OWNER);
}

/**
 * Log a studio showcase session into public.showcase_sessions.
 */
export async function logShowcaseSession({ mode = 'studio', ai_used = false, seconds = 0 } = {}) {
  if (!supabase) return { data: null, error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('showcase_sessions')
    .insert({
      owner: DEFAULT_OWNER,
      mode,
      ai_used,
      seconds: Math.max(0, Math.round(seconds)),
    })
    .select('id, mode, seconds, created_at')
    .single();
}

/**
 * Fetch saved image presentation materials from public.presentation_images.
 */
export async function fetchPresentationImages() {
  if (!supabase) return { data: [], error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('presentation_images')
    .select('id, owner, title, description, image_url, tags, sort_order, is_active, created_at')
    .eq('owner', DEFAULT_OWNER)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
}

/**
 * Save a new image material (URL or compressed Data URL) to public.presentation_images.
 */
export async function savePresentationImage({ title, description = '', image_url, tags = '', sort_order = 0 }) {
  if (!supabase) return { data: null, error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('presentation_images')
    .insert({
      owner: DEFAULT_OWNER,
      title: String(title || 'Materi Gambar').trim(),
      description: String(description || '').trim(),
      image_url: String(image_url || '').trim(),
      tags: String(tags || '').trim(),
      sort_order: Number(sort_order) || 0,
      is_active: true,
    })
    .select('id, owner, title, description, image_url, tags, sort_order, is_active, created_at')
    .single();
}

/**
 * Delete an image material by id from public.presentation_images.
 */
export async function deletePresentationImage(id) {
  if (!supabase) return { error: new Error('Supabase belum dikonfigurasi') };
  return supabase.from('presentation_images').delete().eq('id', id).eq('owner', DEFAULT_OWNER);
}

/**
 * Fetch knowledge documents from public.knowledge_documents for AI reading & auto-image matching.
 */
export async function fetchKnowledgeDocuments(limit = 50) {
  if (!supabase) return { data: [], error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('knowledge_documents')
    .select('id, owner, title, content, tags, linked_image_title, source_type, created_at')
    .eq('owner', DEFAULT_OWNER)
    .order('created_at', { ascending: true })
    .limit(limit);
}

/**
 * Save a new knowledge document (uploaded TXT/MD or manual text) to public.knowledge_documents.
 */
export async function saveKnowledgeDocument({ title, content, tags = '', linked_image_title = '', source_type = 'manual' }) {
  if (!supabase) return { data: null, error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('knowledge_documents')
    .insert({
      owner: DEFAULT_OWNER,
      title: String(title || 'Dokumen Materi').trim(),
      content: String(content || '').trim(),
      tags: String(tags || '').trim(),
      linked_image_title: String(linked_image_title || '').trim(),
      source_type,
    })
    .select('id, owner, title, content, tags, linked_image_title, source_type, created_at')
    .single();
}

export async function deleteKnowledgeDocument(id) {
  if (!supabase) return { error: new Error('Supabase belum dikonfigurasi') };
  return supabase.from('knowledge_documents').delete().eq('id', id).eq('owner', DEFAULT_OWNER);
}

/**
 * Fetch remembered visitors & quiz scores from public.visitor_memories.
 */
export async function fetchVisitorMemories(limit = 20) {
  if (!supabase) return { data: [], error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('visitor_memories')
    .select('id, owner, visitor_name, favorite_topic, notes, quiz_score, visits_count, last_seen_at')
    .eq('owner', DEFAULT_OWNER)
    .order('last_seen_at', { ascending: false })
    .limit(limit);
}

/**
 * Remember or update a visitor (name, favorite topic, notes, quiz score delta) in public.visitor_memories.
 */
export async function upsertVisitorMemory({ visitor_name, favorite_topic = '', notes = '', score_delta = 0 }) {
  if (!supabase) return { data: null, error: new Error('Supabase belum dikonfigurasi') };
  const cleanName = String(visitor_name || '').trim();
  if (!cleanName) return { data: null, error: new Error('Nama pengunjung kosong') };

  const { data: existing } = await supabase
    .from('visitor_memories')
    .select('id, visitor_name, favorite_topic, notes, quiz_score, visits_count')
    .eq('owner', DEFAULT_OWNER)
    .ilike('visitor_name', cleanName)
    .maybeSingle();

  if (existing) {
    return supabase
      .from('visitor_memories')
      .update({
        favorite_topic: favorite_topic ? String(favorite_topic).trim() : existing.favorite_topic,
        notes: notes ? String(notes).trim() : existing.notes,
        quiz_score: Math.max(0, (existing.quiz_score || 0) + (Number(score_delta) || 0)),
        visits_count: (existing.visits_count || 1) + (score_delta ? 0 : 1),
        last_seen_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select('id, owner, visitor_name, favorite_topic, notes, quiz_score, visits_count, last_seen_at')
      .single();
  }

  return supabase
    .from('visitor_memories')
    .insert({
      owner: DEFAULT_OWNER,
      visitor_name: cleanName,
      favorite_topic: String(favorite_topic || '').trim(),
      notes: String(notes || '').trim(),
      quiz_score: Math.max(0, Number(score_delta) || 0),
      visits_count: 1,
      last_seen_at: new Date().toISOString(),
    })
    .select('id, owner, visitor_name, favorite_topic, notes, quiz_score, visits_count, last_seen_at')
    .single();
}

export async function deleteVisitorMemory(id) {
  if (!supabase) return { error: new Error('Supabase belum dikonfigurasi') };
  return supabase.from('visitor_memories').delete().eq('id', id).eq('owner', DEFAULT_OWNER);
}

/**
 * Fetch saved stage backgrounds (JPG/PNG images or 3D GLB URLs) from public.stage_backgrounds.
 */
export async function fetchStageBackgrounds(limit = 30) {
  if (!supabase) return { data: [], error: new Error('Supabase belum dikonfigurasi') };
  return supabase
    .from('stage_backgrounds')
    .select('id, owner, name, bg_type, asset_url, settings, is_active, created_at')
    .eq('owner', DEFAULT_OWNER)
    .order('created_at', { ascending: false })
    .limit(limit);
}

/**
 * Save a new stage background (image JPG/PNG/WebP or 3D GLB) and mark it active.
 */
export async function saveStageBackground({ name, bg_type = 'image', asset_url, settings = {}, is_active = true }) {
  if (!supabase) return { data: null, error: new Error('Supabase belum dikonfigurasi') };
  if (is_active) {
    await supabase.from('stage_backgrounds').update({ is_active: false }).eq('owner', DEFAULT_OWNER);
  }
  return supabase
    .from('stage_backgrounds')
    .insert({
      owner: DEFAULT_OWNER,
      name: String(name || 'Background Inggi').trim(),
      bg_type,
      asset_url: String(asset_url || '').trim(),
      settings,
      is_active,
    })
    .select('id, owner, name, bg_type, asset_url, settings, is_active, created_at')
    .single();
}

export async function setActiveStageBackground(id) {
  if (!supabase) return { error: new Error('Supabase belum dikonfigurasi') };
  await supabase.from('stage_backgrounds').update({ is_active: false }).eq('owner', DEFAULT_OWNER);
  if (!id) return { error: null };
  return supabase.from('stage_backgrounds').update({ is_active: true }).eq('id', id).eq('owner', DEFAULT_OWNER);
}

export async function deleteStageBackground(id) {
  if (!supabase) return { error: new Error('Supabase belum dikonfigurasi') };
  return supabase.from('stage_backgrounds').delete().eq('id', id).eq('owner', DEFAULT_OWNER);
}
