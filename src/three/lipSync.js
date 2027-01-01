/**
 * Speech-driven beak articulation.
 *
 * Builds a syllable timeline from the spoken text (Indonesian vowel/consonant rules) and
 * re-anchors that timeline to real `speechSynthesis` boundary events when the voice reports
 * them, so the beak stays aligned with the actual audio instead of a guess.
 */

import { Spring1D } from './animations.js';

const VOWELS = { a: 1, e: 1, i: 1, o: 1, u: 1 };

const VOWEL_SHAPES = {
  a: { open: 0.95, spread: 0.34, round: 0.0 },
  e: { open: 0.66, spread: 0.6, round: 0.0 },
  i: { open: 0.44, spread: 0.92, round: 0.0 },
  o: { open: 0.72, spread: 0.0, round: 0.88 },
  u: { open: 0.42, spread: 0.0, round: 0.96 },
};

const CONSONANT_SHAPES = {
  labial: { open: 0.07, spread: 0.12, round: 0.14 },
  dental: { open: 0.22, spread: 0.44, round: 0.0 },
  velar: { open: 0.3, spread: 0.18, round: 0.06 },
  sibilant: { open: 0.15, spread: 0.66, round: 0.0 },
  glide: { open: 0.32, spread: 0.24, round: 0.2 },
};

const CONSONANT_CLASS = {
  p: 'labial', b: 'labial', m: 'labial', f: 'labial', v: 'labial', w: 'labial',
  t: 'dental', d: 'dental', n: 'dental', l: 'dental', r: 'dental',
  k: 'velar', g: 'velar', h: 'velar', q: 'velar', x: 'velar',
  s: 'sibilant', z: 'sibilant', c: 'sibilant', j: 'sibilant', y: 'sibilant',
};

function clamp(v, mn, mx) {
  return Math.max(mn, Math.min(mx, v));
}

/**
 * Splits one word into syllables: { onset, nucleus, diphthong, stop }.
 * `stop` marks a glottal closure written as an apostrophe in Indonesian text (ba'da).
 */
function splitSyllables(word) {
  const clean = word.toLowerCase().replace(/[^a-z']/g, '');
  if (!clean) return [];

  const syllables = [];
  let onset = '';
  let i = 0;

  while (i < clean.length) {
    const ch = clean[i];

    if (ch === "'") {
      i += 1;
      if (onset || syllables.length === 0) syllables.push({ onset: 'velar', nucleus: 'e', diphthong: false, stop: true });
      onset = '';
      continue;
    }

    if (!VOWELS[ch]) {
      onset = onset || ch;
      i += 1;
      continue;
    }

    let nucleus = ch;
    let diphthong = false;
    const next = clean[i + 1];
    if (next && VOWELS[next] && (ch + next === 'ai' || ch + next === 'au' || ch + next === 'oi')) {
      diphthong = true;
      i += 1;
    }
    syllables.push({ onset: onset ? CONSONANT_CLASS[onset] || 'glide' : null, nucleus, diphthong, stop: false });
    onset = '';
    i += 1;
  }

  // Consonant-only fragment (abbreviations, "bls") still needs one visible beat.
  if (syllables.length === 0 && clean.length > 0) {
    syllables.push({ onset: CONSONANT_CLASS[clean[0]] || 'glide', nucleus: 'e', diphthong: false, stop: false });
  }

  return syllables;
}

/**
 * Builds the viseme timeline plus word anchors so real boundary events can correct drift.
 * Returns { units, wordAnchors, total }.
 */
export function buildSpeechTimeline(text, { rate = 1, pitch = 1 } = {}) {
  const speed = clamp(rate, 0.5, 2);
  const units = [];
  const wordAnchors = [];
  let cursor = 0;
  let cursorIn = 0;

  const words = text.split(/\s+/).filter(Boolean);
  let charIndex = 0;

  words.forEach((raw) => {
    charIndex = text.indexOf(raw, charIndex);
    if (charIndex < 0) charIndex = 0;
    wordAnchors.push({ charIndex, t0: cursor, text: raw.toLowerCase().replace(/[^\p{L}']/gu, '') });

    const syllables = splitSyllables(raw);
    const tail = raw.replace(/[^\p{L}]+$/gu, '');
    const punctuation = raw.slice(tail.length);

    syllables.forEach((syl, si) => {
      const shape = VOWEL_SHAPES[syl.nucleus] || VOWEL_SHAPES.e;
      const stress = si === syllables.length - 1;
      let dur = (0.185 + (syl.diphthong ? 0.05 : 0) + (stress ? 0.03 : 0)) / speed;
      if (syl.stop) dur *= 0.62;

      if (syl.onset) {
        const closure = CONSONANT_SHAPES[syl.onset];
        const closureDur = Math.min(0.062, dur * 0.34) / 1;
        units.push({
          t0: cursor,
          t1: cursor + closureDur,
          open: closure.open,
          spread: closure.spread,
          round: closure.round,
          closure: true,
        });
        cursor += closureDur;
        dur -= closureDur;
      }

      units.push({
        t0: cursor,
        t1: cursor + dur,
        open: shape.open * (stress ? 1 : 0.86) * (syl.stop ? 0.6 : 1),
        spread: shape.spread,
        round: shape.round,
        closure: false,
        stress,
      });
      cursor += dur;
    });

    charIndex += raw.length;

    if (/[.!?]/.test(punctuation)) cursor += 0.34 / speed;
    else if (/[,;:]/.test(punctuation)) cursor += 0.2 / speed;
    else if (syllables.length > 0) cursor += 0.055 / speed;
  });

  if (units.length === 0) return { units: [], wordAnchors: [], total: 0 };

  // A flat pitch means a flatter, less open jaw; higher pitch opens the beat up a little.
  const pitchGain = clamp(0.86 + (clamp(pitch, 0.4, 2) - 1) * 0.16, 0.72, 1.16);
  units.forEach((u) => {
    u.open = clamp(u.open * pitchGain, 0, 1);
  });

  return { units, wordAnchors, total: cursor };
}

function pickVoice(synth, lang) {
  const voices = synth.getVoices ? synth.getVoices() : [];
  if (!voices.length) return null;
  const want = (lang || 'id').toLowerCase();
  return (
    voices.find((v) => (v.lang || '').toLowerCase().startsWith(want)) ||
    voices.find((v) => (v.lang || '').toLowerCase().startsWith('id')) ||
    voices.find((v) => v.default === true) ||
    voices[0]
  );
}

export function createSpeechLipSync() {
  const jaw = new Spring1D(0);
  const spread = new Spring1D(0);
  const round = new Spring1D(0);

  const synth = typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null;

  const out = { active: false, voiced: false, jaw: 0, spread: 0, round: 0, level: 0, pulse: 0, beat: 0, word: '', wordStart: false };

  let playing = false;
  let armed = false;
  let voiced = false;
  let units = [];
  let wordAnchors = [];
  let total = 0;
  let startWall = 0;
  let offset = 0;
  let cursorUnit = 0;
  let cursorWord = 0;
  let lastUnit = null;
  let firstWordSent = false;
  let lastResumePulse = 0;
  let generation = 0;

  if (synth && synth.onvoiceschanged !== undefined) {
    // Voices arrive asynchronously in Chrome; touching getVoices() primes the list.
    synth.onvoiceschanged = () => synth.getVoices();
  }

  function resetShape(dt) {
    const d = clamp(dt, 0.004, 0.033);
    jaw.update(0, d, 120, 13);
    spread.update(0, d, 90, 11);
    round.update(0, d, 90, 11);
    out.jaw = jaw.value;
    out.spread = spread.value;
    out.round = round.value;
    out.level = clamp(jaw.value, 0, 1);
  }

  function elapsedSeconds() {
    return (performance.now() - startWall) / 1000 + offset;
  }

  function wallSeconds() {
    return (performance.now() - startWall) / 1000;
  }

  function speak(text, { rate = 1, pitch = 1.15, lang = 'id-ID' } = {}) {
    const clean = (text || '').trim();
    if (!clean) return false;

    const timeline = buildSpeechTimeline(clean, { rate, pitch });
    units = timeline.units;
    wordAnchors = timeline.wordAnchors;
    total = timeline.total;
    cursorUnit = 0;
    cursorWord = 0;
    lastUnit = null;
    firstWordSent = false;
    offset = 0;
    startWall = performance.now();
    lastResumePulse = 0;
    generation += 1;

    voiced = false;
    if (synth) {
      // Chrome silently stalls its queue if a previous utterance is half-finished.
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = clamp(rate, 0.5, 2);
      utterance.pitch = clamp(pitch, 0.4, 2);
      utterance.lang = lang;
      const voice = pickVoice(synth, lang);
      if (voice) utterance.voice = voice;

      const myGen = generation;
      utterance.onboundary = (ev) => {
        if (myGen !== generation) return;
        const idx = typeof ev.charIndex === 'number' ? ev.charIndex : -1;
        if (idx < 0) return;
        let anchor = null;
        for (const a of wordAnchors) {
          if (a.charIndex <= idx) anchor = a;
          else break;
        }
        if (!anchor) return;
        // Keep the correction small so the mouth never teleports mid-word.
        offset = clamp(anchor.t0 - (performance.now() - startWall) / 1000, offset - 0.45, offset + 0.45);
      };
      utterance.onstart = () => {
        if (myGen !== generation) return;
        // Chrome can sit on a queued utterance for a while. Re-sync the timeline to the real
        // onset so the beak never talks ahead of the voice.
        startWall = performance.now();
        offset = 0;
        armed = true;
      };
      utterance.onend = () => {
        if (myGen === generation) playing = false;
      };
      utterance.onerror = () => {
        if (myGen === generation) playing = false;
      };

      synth.speak(utterance);
      voiced = true;
    }

    playing = true;
    armed = !synth;
    out.voiced = voiced;
    return voiced;
  }

  function stop() {
    generation += 1;
    playing = false;
    armed = false;
    if (synth) synth.cancel();
  }

  /**
   * Advances the timeline and returns the current mouth shape. Reuses one object per call.
   */
  function sample(dt = 0.016) {
    const d = clamp(dt, 0.002, 0.033);

    if (!playing || units.length === 0) {
      resetShape(dt);
      out.active = false;
      out.pulse = 0;
      out.beat = 0;
      out.wordStart = false;
      return out;
    }

    if (!armed) {
      // Some engines never report onstart; start the mouth anyway rather than stay frozen.
      if (!voiced || wallSeconds() > 0.8) armed = true;
      else {
        resetShape(dt);
        out.active = false;
        out.pulse = 0;
        out.beat = 0;
        out.wordStart = false;
        return out;
      }
    }

    const elapsed = elapsedSeconds();
    if (elapsed > total + 0.35) {
      playing = false;
      if (synth && voiced) synth.cancel();
    }

    // Chrome pauses long utterances after ~15s unless nudged.
    if (synth && voiced && elapsed - lastResumePulse > 5) {
      lastResumePulse = elapsed;
      synth.resume();
    }

    if (cursorUnit >= units.length || units[cursorUnit].t1 <= elapsed) {
      cursorUnit = 0;
      while (cursorUnit < units.length - 1 && units[cursorUnit + 1].t0 <= elapsed) cursorUnit += 1;
    } else {
      while (units[cursorUnit].t1 <= elapsed && cursorUnit < units.length - 1) cursorUnit += 1;
    }

    const unit = units[cursorUnit];
    const span = Math.max(0.02, unit.t1 - unit.t0);
    const u = clamp((elapsed - unit.t0) / span, 0, 1);
    const bell = unit.closure ? 1 : Math.sin(Math.pow(u, 0.72) * Math.PI);
    const wobble = unit.closure ? 0 : Math.sin(elapsed * 17.3) * 0.014 * bell;

    jaw.update(clamp(unit.open * bell + wobble, 0, 1), d, 260, 17);
    spread.update(unit.spread * bell * 0.75, d, 150, 15);
    round.update(unit.round * bell * 0.75, d, 150, 15);

    // Word + syllable-beat markers so gestures and eye motion can land on the spoken words.
    let beat = 0;
    if (unit !== lastUnit && !unit.closure) beat = unit.stress ? 1 : 0.5;
    lastUnit = unit;

    let wordStart = false;
    while (cursorWord + 1 < wordAnchors.length && wordAnchors[cursorWord + 1].t0 <= elapsed) {
      cursorWord += 1;
      wordStart = true;
    }
    if (!firstWordSent) {
      firstWordSent = true;
      wordStart = true;
    }

    out.beat = beat;
    out.wordStart = wordStart;
    out.word = wordAnchors[cursorWord] ? wordAnchors[cursorWord].text : '';

    out.active = true;
    out.voiced = voiced;
    out.jaw = clamp(jaw.value, 0, 1);
    out.spread = clamp(spread.value, 0, 1);
    out.round = clamp(round.value, 0, 1);
    out.level = out.jaw;
    out.pulse = bell;
    return out;
  }

  return { speak, stop, sample, isPlaying: () => playing };
}
