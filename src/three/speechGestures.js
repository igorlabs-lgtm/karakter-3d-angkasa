/**
 * Word-driven wing ("hand") gestures that ride on top of speech.
 *
 * Runs after applyBodyAnimation and before the secondary-motion layer, so the feather-trail
 * springs react to the gesture the same way they react to the gait. Like secondary motion, the
 * gait solve lerps every primary transform each frame, so each delta written here is recorded
 * and stripped at the top of the next update instead of being left in the skeleton.
 */

import { Spring1D } from './animations.js';

const STILL_ANIMS = ['idle', 'thinkingPose', 'thumbsUp', 'welcome', 'pointing', 'waving'];
const WALK_ANIMS = ['walk', 'run', 'sprint'];

// raise/fore are magnitudes: left is applied as -z, right as +z (matching the gait solve).
const PHRASES = {
  explain: { l: { sh: 0.3, fore: 0.14, sweep: -0.1 }, r: { sh: 0.38, fore: 0.18, sweep: -0.08 }, beat: 0.15, spine: 0.03 },
  chop: { l: { sh: 0.06, fore: 0.04, sweep: 0 }, r: { sh: 0.9, fore: 0.12, sweep: -0.14 }, beat: -0.26, spine: 0.05 },
  open: { l: { sh: 0.92, fore: 0.4, sweep: -0.18 }, r: { sh: 0.95, fore: 0.42, sweep: -0.18 }, beat: 0.09, spine: 0 },
  chest: { l: { sh: 0.1, fore: 0.06, sweep: 0 }, r: { sh: 0.46, fore: -0.58, sweep: -0.42 }, beat: 0.07, spine: -0.03 },
  reach: { l: { sh: 0.1, fore: 0.05, sweep: 0 }, r: { sh: 0.7, fore: 0.28, sweep: -0.5 }, beat: 0.13, spine: 0.04 },
  shrug: { l: { sh: 0.46, fore: -0.08, sweep: 0.1 }, r: { sh: 0.48, fore: -0.08, sweep: 0.1 }, beat: 0.05, spine: 0 },
};

const WORD_PHRASES = new Map();
[
  ['chest', ['aku', 'saya', 'diriku', 'kami', 'punya', 'milik', 'keluarga', 'angkasa']],
  ['reach', ['kamu', 'anda', 'kalian', 'sini', 'lihat', 'tonton', 'coba', 'ikut', 'bersama', 'bersamaku', 'menjelajahi']],
  ['open', ['halo', 'hai', 'selamat', 'silakan', 'ayo', 'mari', 'terbang', 'menjelajah', 'dunia', 'langit']],
  ['shrug', ['tidak', 'bukan', 'jangan', 'ragu', 'mungkin', 'kalau', 'tapi', 'belum', 'ah', 'hmm', 'waduh']],
  ['chop', ['sekali', 'sangat', 'pasti', 'semangat', 'hebat', 'luar', 'biasa', 'tujuh', 'sekarang', 'hari']],
].forEach(([phrase, words]) => words.forEach((w) => WORD_PHRASES.set(w, phrase)));

function clamp(v, mn, mx) {
  return Math.max(mn, Math.min(mx, v));
}

export function createSpeechGestures() {
  const springs = {
    engage: new Spring1D(0),
    shL: new Spring1D(0),
    shR: new Spring1D(0),
    foreL: new Spring1D(0),
    foreR: new Spring1D(0),
    sweepL: new Spring1D(0),
    sweepR: new Spring1D(0),
    spineYaw: new Spring1D(0),
  };

  const applied = [];
  let boundRig = null;
  let phrase = 'explain';
  let phraseUntil = 0;
  let nextSwapAt = 0;
  let flip = false;
  let beatEnv = 0;

  function add(obj, prop, axis, value) {
    if (!obj || !Number.isFinite(value)) return;
    obj[prop][axis] += value;
    applied.push({ obj, prop, axis, value });
  }

  function defaultPhrase(t) {
    if (t >= nextSwapAt) {
      nextSwapAt = t + 2.4 + Math.random() * 1.2;
      flip = !flip;
    }
    return flip ? 'chop' : 'explain';
  }

  function update(rig, ctx, dt) {
    if (!rig || !rig.wingPivots || !rig.wingPivots.left || !ctx) return;

    if (rig !== boundRig) {
      boundRig = rig;
      applied.length = 0;
    }

    // Undo last frame's deltas so the gait solve below reads clean values again.
    for (const w of applied) w.obj[w.prop][w.axis] -= w.value;
    applied.length = 0;

    const d = clamp(dt, 0.002, 0.033);
    const t = ctx.time || 0;
    const inten = clamp(ctx.intensity === undefined ? 1 : ctx.intensity, 0, 2);
    const animId = ctx.animId || 'idle';
    const gate = STILL_ANIMS.includes(animId) ? 1 : WALK_ANIMS.includes(animId) ? 0.4 : 0;
    const amp = gate * inten;

    const engage = springs.engage.update(ctx.speaking && amp > 0.01 ? 1 : 0, d, 45, 11);
    if (engage < 0.004 || amp < 0.01) {
      beatEnv = 0;
      return;
    }

    if (ctx.beat > 0) beatEnv = Math.max(beatEnv, ctx.beat);
    beatEnv *= Math.exp(-d * 6.5);

    if (ctx.speaking && ctx.wordStart) {
      const mapped = WORD_PHRASES.get(ctx.word);
      if (mapped) {
        phrase = mapped;
        phraseUntil = t + 1.3;
      }
    }
    if (t >= phraseUntil) phrase = defaultPhrase(t);

    const pose = PHRASES[phrase];
    const sway = Math.sin(t * 1.7) * 0.03;
    const pulse = beatEnv;

    const lSh = springs.shL.update((pose.l.sh + pulse * pose.beat + sway) * engage * amp, d, 88, 11);
    const rSh = springs.shR.update((pose.r.sh + pulse * pose.beat - sway) * engage * amp, d, 92, 11);
    const lFore = springs.foreL.update((pose.l.fore + pulse * pose.beat * 0.5) * engage * amp, d, 74, 10);
    const rFore = springs.foreR.update((pose.r.fore + pulse * pose.beat * 0.5) * engage * amp, d, 78, 10);
    const lSweep = springs.sweepL.update(pose.l.sweep * engage * amp, d, 54, 9);
    const rSweep = springs.sweepR.update(pose.r.sweep * engage * amp, d, 58, 9);
    const spineY = springs.spineYaw.update(pose.spine * (0.4 + pulse) * engage * amp, d, 48, 9);

    const wl = rig.wingPivots.left;
    const wr = rig.wingPivots.right;
    add(wl.shoulderPivot, 'rotation', 'z', -lSh);
    add(wr.shoulderPivot, 'rotation', 'z', rSh);
    add(wl.forePivot, 'rotation', 'z', -lFore);
    add(wr.forePivot, 'rotation', 'z', rFore);
    add(wl.shoulderPivot, 'rotation', 'x', lSweep);
    add(wr.shoulderPivot, 'rotation', 'x', rSweep);
    if (rig.spine) add(rig.spine, 'rotation', 'y', spineY);
  }

  function reset() {
    // Strip before clearing, otherwise the last frame's offset stays baked into the skeleton.
    for (const w of applied) w.obj[w.prop][w.axis] -= w.value;
    applied.length = 0;
    Object.values(springs).forEach((s) => s.reset(0));
    beatEnv = 0;
    phrase = 'explain';
    phraseUntil = 0;
  }

  return { update, reset };
}
