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
