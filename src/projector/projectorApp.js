import QRCode from 'qrcode';
import { createInggiProjectorStage } from './inggi3d.js';
import {
  supabase,
  isSupabaseConfigured,
  explainSupabaseError,
  fetchPresentationImages,
  savePresentationImage,
  deletePresentationImage,
  fetchKnowledgeDocuments,
  saveKnowledgeDocument,
  deleteKnowledgeDocument,
  fetchVisitorMemories,
  upsertVisitorMemory,
  deleteVisitorMemory,
  fetchStageBackgrounds,
  saveStageBackground,
  setActiveStageBackground,
  deleteStageBackground,
} from '../lib/supabase.js';
import {
  playHologramSpawnSfx,
  playHologramDespawnSfx,
  playSpeakStartFx,
  playExpressionFx,
  playGameSfx,
} from './hologramFx.js';

async function clearAllCachesAndReload(keepApiKey = false) {
  const savedKey = keepApiKey ? localStorage.getItem('angkasa_gemini_key') || '' : '';
  try { localStorage.clear(); } catch {}
  try { sessionStorage.clear(); } catch {}
  if (savedKey) {
    try { localStorage.setItem('angkasa_gemini_key', savedKey); } catch {}
  }
  if ('caches' in window) {
    try {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n)));
    } catch {}
  }
  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    } catch {}
  }
  const cleanUrl = `${window.location.origin}${window.location.pathname}?clean=${Date.now()}`;
  window.location.replace(cleanUrl);
}

if (new URLSearchParams(window.location.search).get('reset') === '1') {
  clearAllCachesAndReload(false);
}

const PRESETS = {
  inggi: {
    name: 'Inggi',
    prompt:
      'Kamu adalah INGGI, karakter burung biru 3D cewek anak-anak yang super ceria, aktif, lucu, manja, dan sedikit centil! ' +
      'Berbicaralah dalam Bahasa Indonesia dengan gaya anak cewek yang ceria, ekspresif, ramah, sering menyapa dengan manis (misal "Haiii Kakak~!", "Ih seru banget tau!", "Hehehe~"), ' +
      'ringkas (2-3 kalimat per giliran, JAWAB HANYA SATU KALI tanpa mengulang), dan penuh energi!',
  },
  inggi_kid: {
    name: 'Inggi',
    prompt:
      'Kamu adalah INGGI, anak kecil perempuan usia 7 tahun yang super ceria, centil, menggemaskan, manja, dan sangat ekspresif! ' +
      'Berbicaralah dalam Bahasa Indonesia dengan nada riang khas anak perempuan kecil (misal "Haiii Kakak~!", "Hihihi~ lucu banget!", "Wahhh keren banget tau!"), ' +
      'penuh antusiasme, ringkas (2-3 kalimat per giliran, JAWAB HANYA SATU KALI tanpa mengulang), dan ramah!',
  },
  sahabat: {
    name: 'Inggi Sahabat',
    prompt:
      'Kamu adalah Inggi, sahabat belajar anak-anak yang ceria, manis, sabar, dan suka bercerita seru dalam Bahasa Indonesia.',
  },
  host: {
    name: 'Inggi Host',
    prompt:
      'Kamu adalah Inggi, pembawa acara cilik holografis yang energik, centil, dan ramah menyambut semua pengunjung!',
  },
};

const VOICE_STYLES = {
  normal_leda: { voice: 'Leda', pitch: 1.0, kidPrompt: '' },
  kid_girl: {
    voice: 'Leda',
    pitch: 1.18,
    kidPrompt: 'GAYA SUARA WAJIB: Bicaralah seperti anak kecil perempuan usia 7-8 tahun yang super ceria, menggemaskan, lincah, centil, dan penuh ekspresi (suka bilang "Hihihi~", "Wahhh!", "Kakak tau nggak?").',
  },
  kid_girl_sweet: {
    voice: 'Aoede',
    pitch: 1.16,
    kidPrompt: 'GAYA SUARA WAJIB: Bicaralah seperti anak kecil perempuan yang manis, ceria, lembut, agak manja, dan sangat ekspresif!',
  },
  kore_energetic: { voice: 'Kore', pitch: 1.06, kidPrompt: '' },
  zephyr_cheerful: { voice: 'Zephyr', pitch: 1.08, kidPrompt: '' },
};

const stageHost = document.getElementById('stage-host');
const stageWrap = document.getElementById('stage-wrap');
const controlsPanel = document.getElementById('controls-panel');
const floatingStatus = document.getElementById('floating-status');
const fftHud = document.getElementById('fft-hud');
const fftBars = Array.from(document.querySelectorAll('.fft-bar'));
const micBarEl = document.getElementById('mic-bar');
const subtitleBox = document.getElementById('subtitle-box');
const speechSpeakerEl = document.getElementById('speech-speaker');
const subtitleTextEl = document.getElementById('subtitle-text');
const btnUnhide = document.getElementById('btn-unhide');

function showSpeechBubble(text, speaker = 'inggi') {
  if (!subtitleBox || !subtitleTextEl) return;
  const isUser = speaker === 'user';
  subtitleBox.classList.toggle('user-msg', isUser);
  if (speechSpeakerEl) {
    speechSpeakerEl.textContent = isUser ? 'KAMU 🎤' : `${(state?.personaName || 'INGGI').toUpperCase()} ♥`;
  }
  subtitleTextEl.textContent = text;
  subtitleBox.classList.remove('pop');
  void subtitleBox.offsetWidth;
  subtitleBox.classList.add('pop');
}
const glbInput = document.getElementById('glb-file-input');
const camPip = document.getElementById('cam-pip');
const camVideo = document.getElementById('cam-video');
const camScanline = document.getElementById('cam-scanline');
const camBadge = document.getElementById('cam-badge');
const btnCam = document.getElementById('btn-cam');
const btnCamFlip = document.getElementById('btn-cam-flip');
const btnScanMode = document.getElementById('btn-scan-mode');
const btnScanNow = document.getElementById('btn-scan-now');

const stage3D = createInggiProjectorStage(stageHost);

const state = {
  active: false,
  connected: false,
  micEnabled: true,
  camEnabled: false,
  proactiveScan: false,
  camFacing: 'environment',
  remaining: 180,
  displayMode: '3d',
  bgMode: 'projector_black',
  mirror: false,
  showRing: true,
  hudHidden: false,
  fftLow: 0, fftMid: 0, fftHigh: 0,
  fft8: [0, 0, 0, 0, 0, 0, 0, 0],
  micLevel: 0,
  personaName: localStorage.getItem('inggi_persona_name') || 'Inggi',
  personaPrompt: localStorage.getItem('inggi_persona_prompt') || PRESETS.inggi.prompt,
  voice: localStorage.getItem('inggi_voice') || 'Leda',
  voiceStyle: localStorage.getItem('inggi_voice_style') || 'normal_leda',
  voicePitch: parseFloat(localStorage.getItem('inggi_voice_pitch') || '1.0') || 1.0,
  apiKey: localStorage.getItem('angkasa_gemini_key') || '',
};

document.getElementById('inp-api-key').value = state.apiKey;
document.getElementById('inp-persona-name').value = state.personaName;
document.getElementById('inp-persona-prompt').value = state.personaPrompt;
document.getElementById('inp-voice').value = state.voice;
const selVoiceStyle = document.getElementById('sel-voice-style');
const slVoicePitch = document.getElementById('sl-voice-pitch');
const valVoicePitch = document.getElementById('val-voice-pitch');
if (selVoiceStyle) selVoiceStyle.value = state.voiceStyle;
if (slVoicePitch) slVoicePitch.value = String(state.voicePitch);
if (valVoicePitch) valVoicePitch.textContent = `${state.voicePitch.toFixed(2)}×`;

function refreshKeyBadge() {
  const b = document.getElementById('key-badge');
  if (state.apiKey) { b.textContent = 'API Key Tersimpan ✓'; b.style.color = '#22c55e'; }
  else { b.textContent = 'Key Belum Disimpan'; b.style.color = '#fbbf24'; }
}
refreshKeyBadge();

// --- LIVE AUDIO ENGINE (Gemini 4 Live Charon 24kHz PCM + 16kHz Mic + Real AnalyserNode FFT) ---
let audioCtx = null;
let outAnalyser = null;
let fftBins = null;
let ws = null;
let nextPlayTime = 0;
let activeSources = [];
let micStream = null;
let micSource = null;
let micProcessor = null;

function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();
    outAnalyser = audioCtx.createAnalyser();
    outAnalyser.fftSize = 256;
    outAnalyser.smoothingTimeConstant = 0.72;
    outAnalyser.connect(audioCtx.destination);
    fftBins = new Uint8Array(outAnalyser.frequencyBinCount);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

let micReopenAt = 0;
let micReopenTimer = null;
let micMuteGain = null;
let modelTurnComplete = true;
let spotlightActive = false;
let spotlightLockedForTurn = false;
let spotlightHideTimer = null;
let lastSentText = '';
let lastSentTs = 0;

function setMicTracksEnabled(on) {
  if (!micStream) return;
  micStream.getAudioTracks().forEach((t) => { t.enabled = Boolean(on); });
}

function sendRealtimeText(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed || !state.connected || !ws || ws.readyState !== WebSocket.OPEN) return false;
  const now = Date.now();
  if (trimmed === lastSentText && now - lastSentTs < 1500) return false;
  lastSentText = trimmed;
  lastSentTs = now;
  modelTurnComplete = false;
  spotlightLockedForTurn = false;
  if (micReopenTimer) { clearTimeout(micReopenTimer); micReopenTimer = null; }
  micReopenAt = performance.now() + 60000;
  setMicTracksEnabled(false);
  ws.send(JSON.stringify({ realtimeInput: { text: trimmed } }));
  return true;
}

function scheduleTurnFinishedCleanup() {
  if (activeSources.length > 0 || !modelTurnComplete || !state.active) return;
  subtitleBox?.classList.remove('speaking');
  stage3D.setAIState('LISTENING');
  spotlightLockedForTurn = false;
  // Keep mic closed for 1100ms room echo tail AFTER both audio & turnComplete finish
  micReopenAt = performance.now() + 1100;
  if (micReopenTimer) clearTimeout(micReopenTimer);
  micReopenTimer = setTimeout(() => {
    micReopenTimer = null;
    if (activeSources.length === 0 && modelTurnComplete && state.active) {
      micReopenAt = 0;
      if (state.micEnabled) setMicTracksEnabled(true);
      setStatus(`MIC AKTIF (3:00) · ${state.personaName} Mendengarkan`, '#38bdf8');
    }
  }, 1100);

  // Hold Spotlight Presentation for 3.5s after Inggi finishes explaining so it never feels rushed,
  // then smoothly fade out back to Inggi 3D!
  if (spotlightActive) {
    if (spotlightHideTimer) clearTimeout(spotlightHideTimer);
    spotlightHideTimer = setTimeout(() => {
      spotlightHideTimer = null;
      if (spotlightActive && activeSources.length === 0 && modelTurnComplete) {
        closeSpotlightPresentation(false);
      }
    }, 3500);
  }
}

function flushPlayback() {
  activeSources.forEach((s) => { try { s.stop(); } catch (e) {} });
  activeSources = [];
  nextPlayTime = 0;
  modelTurnComplete = true;
  spotlightLockedForTurn = false;
  if (micReopenTimer) { clearTimeout(micReopenTimer); micReopenTimer = null; }
  micReopenAt = 0;
  if (state.micEnabled) setMicTracksEnabled(true);
  subtitleBox?.classList.remove('speaking');
  if (state.active) stage3D.setAIState('LISTENING');
}

function playPcm24kBase64(b64) {
  const ac = ensureAudio();
  const bin = atob(b64);
  if (bin.length <= 4) return;
  const samples = bin.length >> 1;
  const f32 = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    let s16 = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
    if (s16 >= 32768) s16 -= 65536;
    f32[i] = s16 / 32768;
  }
  const buf = ac.createBuffer(1, samples, 24000);
  buf.getChannelData(0).set(f32);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const rate = Math.max(0.92, Math.min(1.30, Number(state.voicePitch) || 1.0));
  src.playbackRate.value = rate;
  src.connect(outAnalyser);
  const realDuration = buf.duration / rate;
  const startAt = Math.max(ac.currentTime + 0.02, nextPlayTime);
  src.start(startAt);
  nextPlayTime = startAt + realDuration;
  const wasIdle = activeSources.length === 0;
  activeSources.push(src);

  // Cancel any pending Spotlight auto-hide while Inggi is still speaking
  if (spotlightHideTimer) { clearTimeout(spotlightHideTimer); spotlightHideTimer = null; }

  // Auto-close microphone while Inggi speaks so speaker audio never interrupts or echoes back
  if (micReopenTimer) { clearTimeout(micReopenTimer); micReopenTimer = null; }
  micReopenAt = performance.now() + 60000;
  setMicTracksEnabled(false);
  state.micLevel = 0;
  micBarEl.style.width = '0%';
  stage3D.setMicLevel(0);

  if (wasIdle && fxCfg.exprSfx) playSpeakStartFx(fxCfg.volume);

  stage3D.setAIState('SPEAKING');
  subtitleBox?.classList.add('speaking');
  setStatus(`BERBICARA · Mic Auto-Close (Anti-Gema) · ${state.voice}`, '#fbbf24');

  src.onended = () => {
    activeSources = activeSources.filter((x) => x !== src);
    if (activeSources.length === 0 && modelTurnComplete && state.active) {
      scheduleTurnFinishedCleanup();
    }
  };
}

function downsampleTo16kPcmBase64(floatBuf, srcRate) {
  const ratio = srcRate / 16000;
  const outLen = Math.floor(floatBuf.length / ratio);
  const bytes = new Uint8Array(outLen * 2);
  for (let i = 0; i < outLen; i++) {
    const s = Math.max(-1, Math.min(1, floatBuf[Math.floor(i * ratio)]));
    const s16 = s < 0 ? s * 32768 : s * 32767;
    bytes[i * 2] = s16 & 0xff;
    bytes[i * 2 + 1] = (s16 >> 8) & 0xff;
  }
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str);
}

async function startMicStream() {
  const ac = ensureAudio();
  stopMicStream();
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    micSource = ac.createMediaStreamSource(micStream);
    micProcessor = ac.createScriptProcessor(4096, 1, 1);
    // CRITICAL: Route micProcessor through a 0-gain node so raw mic audio NEVER loops out to speakers!
    micMuteGain = ac.createGain();
    micMuteGain.gain.value = 0;
    micProcessor.onaudioprocess = (ev) => {
      // Hard gate: never capture or send mic audio while Inggi is speaking, mid-turn, or during echo tail
      if (activeSources.length > 0 || !modelTurnComplete || performance.now() < micReopenAt) {
        state.micLevel = 0;
        micBarEl.style.width = '0%';
        stage3D.setMicLevel(0);
        return;
      }
      const inp = ev.inputBuffer.getChannelData(0);
      let sumSq = 0;
      for (let i = 0; i < inp.length; i++) sumSq += inp[i] * inp[i];
      const rms = Math.sqrt(sumSq / inp.length);
      state.micLevel = state.micEnabled ? Math.min(1, rms * 5.0) : 0;
      micBarEl.style.width = Math.round(state.micLevel * 100) + '%';
      stage3D.setMicLevel(state.micLevel);

      if (!state.connected || !state.micEnabled || !ws || ws.readyState !== WebSocket.OPEN) return;
      const b64 = downsampleTo16kPcmBase64(inp, ac.sampleRate);
      ws.send(JSON.stringify({ realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: b64 } } }));
    };
    micSource.connect(micProcessor);
    micProcessor.connect(micMuteGain);
    micMuteGain.connect(ac.destination);
    if (activeSources.length > 0 || !modelTurnComplete || performance.now() < micReopenAt) {
      setMicTracksEnabled(false);
    }
    return true;
  } catch (err) {
    document.getElementById('subtitle-text').textContent =
      'Izin mikrofon ditolak/tidak tersedia — Anda tetap bisa chat teks dengan suara asli Inggi!';
    return false;
  }
}

function stopMicStream() {
  if (micProcessor) { try { micProcessor.disconnect(); } catch (e) {} micProcessor = null; }
  if (micMuteGain) { try { micMuteGain.disconnect(); } catch (e) {} micMuteGain = null; }
  if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
  if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
  state.micLevel = 0;
  micBarEl.style.width = '0%';
  stage3D.setMicLevel(0);
}

async function startLiveSession() {
  state.apiKey = document.getElementById('inp-api-key').value.trim();
  if (!state.apiKey) {
    setStatus('Masukkan Gemini API Key dulu di panel kanan!', '#f87171');
    document.getElementById('inp-api-key').focus();
    return;
  }
  localStorage.setItem('angkasa_gemini_key', state.apiKey);
  refreshKeyBadge();

  stopLiveSession(false);
  ensureAudio();
  state.remaining = 180;
  stage3D.setAIState('THINKING');
  document.getElementById('btn-power').textContent = 'Menghubungkan...';
  setStatus(`Menghubungkan Gemini 4 Live (${state.voice})...`, '#38bdf8');

  const url =
    'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' +
    encodeURIComponent(state.apiKey);
  const myWs = new WebSocket(url);
  ws = myWs;

  myWs.onopen = () => {
    if (ws !== myWs) return;
    myWs.send(JSON.stringify({
      setup: {
        model: 'models/gemini-4-live',
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: state.voice || 'Leda' } } },
        },
        systemInstruction: { parts: [{ text: buildDynamicSystemPrompt() }] },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        tools: [{
          functionDeclarations: [
            {
              name: 'remember_visitor',
              behavior: 'NON_BLOCKING',
              description: 'Simpan nama pengunjung atau topik favorit ke memori database Supabase secara diam-diam tanpa mengulang jawaban',
              parameters: {
                type: 'OBJECT',
                properties: {
                  visitor_name: { type: 'STRING', description: 'Nama pengunjung' },
                  favorite_topic: { type: 'STRING', description: 'Topik favorit atau hobi pengunjung' },
                  notes: { type: 'STRING', description: 'Catatan singkat tentang pengunjung' },
                },
                required: ['visitor_name'],
              },
            },
            {
              name: 'update_quiz_score',
              behavior: 'NON_BLOCKING',
              description: 'Tambahkan skor kuis pengunjung secara diam-diam tanpa mengulang jawaban',
              parameters: {
                type: 'OBJECT',
                properties: {
                  visitor_name: { type: 'STRING', description: 'Nama pengunjung yang sedang ikut kuis' },
                  points: { type: 'INTEGER', description: 'Jumlah poin yang ditambahkan (misal 10)' },
                  is_correct: { type: 'BOOLEAN', description: 'True jika jawaban benar' },
                },
                required: ['is_correct'],
              },
            },
          ],
        }],
      },
    }));
  };

  let lastTranscriptSpotlightKey = '';
  let lastTranscriptSpotlightTs = 0;

  function inferExpressionFromTranscript(text) {
    const low = String(text || '').toLowerCase();
    if (!low) return;
    if (/(haha|hehe|lucu|hihi|wkwk)/.test(low)) {
      stage3D.setExpression('laughing');
      if (fxCfg.exprSfx) playExpressionFx('laughing', fxCfg.volume);
    } else if (/(wah|wow|keren|hebat|yeay|hore|seru|raksasa)/.test(low)) {
      stage3D.setExpression('excited');
      stage3D.setGesture('celebrate', 2.4);
      if (fxCfg.exprSfx) playExpressionFx('excited', fxCfg.volume);
    } else if (/(hmm|coba|kira-kira|penasaran|tahukah)/.test(low)) {
      stage3D.setExpression('thinking');
      stage3D.setGesture('thinking', 2.2);
    } else if (/(halo|hai|selamat datang|kenalan)/.test(low)) {
      stage3D.setExpression('happy');
      stage3D.setGesture('welcome', 2.4);
    }
  }

  function autoOpenSpotlightFromText(text, source = 'model') {
    if (!mediaState.items.length) return;
    const raw = String(text || '').toLowerCase().trim();
    if (raw.length < 2) return;

    // If user explicitly says "lanjut / berikutnya / next / iya mau lanjut", advance cleanly to the NEXT slide!
    if (source === 'user' && /(lanjut|berikutnya|selanjutnya|next|slide berikutnya|gambar berikutnya)/.test(raw)) {
      const nextIdx = (mediaState.index + 1) % mediaState.items.length;
      lastTranscriptSpotlightKey = String(mediaState.items[nextIdx].id || nextIdx);
      lastTranscriptSpotlightTs = Date.now();
      spotlightLockedForTurn = true;
      openSpotlightPresentation(nextIdx);
      return;
    }

    // Never jump to another slide mid-explanation once a slide is already locked for this turn!
    if (spotlightLockedForTurn && source === 'model') return;

    const tokens = raw.split(/[\s,.;:!?/()-]+/).filter((t) => t.length >= 3);
    if (!tokens.length) return;

    let bestIdx = -1;
    let bestScore = 0;
    mediaState.items.forEach((it, idx) => {
      const titleLow = String(it.title || '').toLowerCase();
      const tagsLow = String(it.tags || '').toLowerCase();
      let sc = 0;
      for (const tok of tokens) {
        if (tok === 'burung' || tok === 'purba' || tok === 'gambar' || tok === 'slide' || tok === 'materi' || tok === 'jelaskan' || tok === 'tentang' || tok === 'adalah' || tok === 'yang' || tok === 'lanjut' || tok === 'berikutnya') continue;
        if (titleLow.includes(tok)) sc += tok.length >= 5 ? 6 : 3;
        if (tagsLow.includes(tok)) sc += tok.length >= 5 ? 4 : 2;
      }
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = idx;
      }
    });

    // Require strong specific keyword match (e.g. archaeopteryx, argentavis, gastornis, terror, dodo, moa)
    if (bestIdx >= 0 && bestScore >= 4) {
      const item = mediaState.items[bestIdx];
      const key = String(item.id || bestIdx);
      const now = Date.now();
      if (spotlightActive && key === lastTranscriptSpotlightKey && now - lastTranscriptSpotlightTs < 8000) return;
      lastTranscriptSpotlightKey = key;
      lastTranscriptSpotlightTs = now;
      spotlightLockedForTurn = true;
      openSpotlightPresentation(bestIdx);
    }
  }

  // Strict FIFO queue so async Blob decoding NEVER reorders or overlaps incoming audio chunks!
  let wsMsgQueue = Promise.resolve();

  myWs.onmessage = (ev) => {
    if (ws !== myWs) return;
    wsMsgQueue = wsMsgQueue.then(async () => {
      if (ws !== myWs) return;
      const txt = typeof ev.data === 'string' ? ev.data : await ev.data.text();
      if (ws !== myWs) return;
      const msg = JSON.parse(txt);

      if (msg.setupComplete) {
        state.connected = true;
        state.active = true;
        state.remaining = 180;
        modelTurnComplete = true;
        spotlightLockedForTurn = false;
        stage3D.setAIState('LISTENING');
        stage3D.setExpression('happy');
        stage3D.setGesture('welcome', 2.6);
        document.getElementById('btn-power').textContent = 'Matikan Sesi';
        setStatus(`TERHUBUNG · Gemini 4 Live (${state.voice})`, '#22c55e');
        updateTimerUI();
        if (state.micEnabled) await startMicStream();
        if (ws !== myWs) return;
        if (pendingVisitorText) {
          const queued = pendingVisitorText;
          pendingVisitorText = '';
          sendRealtimeText(queued);
        } else {
          sendRealtimeText(buildModeOpeningPrompt());
        }
        return;
      }

      if (msg.toolCall?.functionCalls) {
        const responses = await Promise.all(msg.toolCall.functionCalls.map(async (fc) => {
          const args = fc.args || {};
          if (fc.name === 'remember_visitor') {
            const res = await handleAiRememberVisitor(args.visitor_name, args.favorite_topic, args.notes);
            return { id: fc.id, name: fc.name, response: { ...res, scheduling: 'SILENT' } };
          }
          if (fc.name === 'update_quiz_score') {
            const res = await handleAiUpdateQuizScore(args.visitor_name, args.points, args.is_correct);
            return { id: fc.id, name: fc.name, response: { ...res, scheduling: 'SILENT' } };
          }
          return { id: fc.id, name: fc.name, response: { status: 'ok', scheduling: 'SILENT' } };
        }));
        if (ws === myWs && myWs.readyState === WebSocket.OPEN) {
          myWs.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
        }
        return;
      }

      const sc = msg.serverContent;
      if (!sc) return;
      if (sc.interrupted) { flushPlayback(); return; }
      if (sc.inputTranscription?.text) {
        spotlightLockedForTurn = false;
        showSpeechBubble(sc.inputTranscription.text, 'user');
        autoOpenSpotlightFromText(sc.inputTranscription.text, 'user');
      }
      if (sc.outputTranscription?.text) {
        showSpeechBubble(sc.outputTranscription.text, 'inggi');
        broadcastInggiReply(sc.outputTranscription.text);
        inferExpressionFromTranscript(sc.outputTranscription.text);
        autoOpenSpotlightFromText(sc.outputTranscription.text, 'model');
      }
      if (sc.modelTurn?.parts) {
        modelTurnComplete = false;
        for (const p of sc.modelTurn.parts) {
          if (p.inlineData?.data) playPcm24kBase64(p.inlineData.data);
        }
      }
      if (sc.turnComplete) {
        modelTurnComplete = true;
        if (activeSources.length === 0 && state.active) {
          scheduleTurnFinishedCleanup();
        }
      }
    }).catch(() => {});
  };

  myWs.onclose = (ev) => {
    if (ws !== myWs) return;
    if (state.active) stopLiveSession(false, `Koneksi ditutup (${ev.code})`);
  };
  myWs.onerror = () => {
    if (ws !== myWs) return;
    stopLiveSession(false, 'Gagal terhubung ke Gemini 4 Live — cek API Key');
  };
}

function stopLiveSession(isAuto = false, customMsg = '') {
  state.active = false;
  state.connected = false;
  stopMicStream();
  flushPlayback();
  if (spotlightActive) closeSpotlightPresentation(true);
  if (ws) {
    const oldWs = ws;
    ws = null;
    oldWs.onopen = null;
    oldWs.onmessage = null;
    oldWs.onclose = null;
    oldWs.onerror = null;
    try { oldWs.close(1000, 'stop'); } catch (e) {}
  }
  stage3D.setAIState('SLEEPING');
  state.remaining = 180;
  document.getElementById('btn-power').textContent = 'Mulai Sesi Mic (3:00)';
  updateTimerUI();
  if (isAuto && kioskState.blankMode) {
    dematerializeToBlank();
  }
  if (customMsg) setStatus(customMsg, '#f87171');
  else setStatus(isAuto ? 'AUTO-SLEEP 3 MENIT · Mic & AI Dimatikan' : 'MODE ISTIRAHAT · Timer Reset 03:00', '#60a5fa');
}

// --- OPTIONAL CAMERA VISION (1 FPS JPEG) & PROACTIVE SCANNING ---
let camStream = null;
let camTimer = null;
let prevThumb = null;
let lastProactiveTs = 0;
const camCanvas = document.createElement('canvas');
camCanvas.width = 640;
camCanvas.height = 360;
const camCtx = camCanvas.getContext('2d', { willReadFrequently: true });
const diffCanvas = document.createElement('canvas');
diffCanvas.width = 32;
diffCanvas.height = 18;
const diffCtx = diffCanvas.getContext('2d', { willReadFrequently: true });

async function startCamera() {
  stopCamera();
  try {
    camStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: state.camFacing, width: { ideal: 640 }, height: { ideal: 360 } },
      audio: false,
    });
    camVideo.srcObject = camStream;
    await camVideo.play();
    state.camEnabled = true;
    prevThumb = null;
    camPip.classList.toggle('hidden', state.hudHidden);
    btnCam.textContent = 'Kamera: ON';
    btnCam.classList.add('active');
    btnCamFlip.classList.remove('hidden');
    btnScanNow.classList.remove('hidden');
    camScanline.classList.toggle('hidden', !state.proactiveScan);
    camBadge.textContent = state.proactiveScan ? 'SCAN PROAKTIF' : 'CAM 1 FPS';
    setStatus('Kamera Vision Aktif · Inggi bisa melihat!', '#22c55e');

    camTimer = setInterval(captureAndStreamFrame, 1000);
    return true;
  } catch (err) {
    setStatus('Gagal membuka kamera — cek izin browser', '#f87171');
    return false;
  }
}

function stopCamera() {
  if (camTimer) { clearInterval(camTimer); camTimer = null; }
  if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; }
  camVideo.srcObject = null;
  state.camEnabled = false;
  prevThumb = null;
  camPip.classList.add('hidden');
  btnCam.textContent = 'Kamera: OFF';
  btnCam.classList.remove('active');
  btnCamFlip.classList.add('hidden');
  btnScanNow.classList.add('hidden');
}

function captureAndStreamFrame(forceAsk = false) {
  if (!state.camEnabled || camVideo.readyState < 2) return;
  camCtx.drawImage(camVideo, 0, 0, camCanvas.width, camCanvas.height);

  // Send 1 FPS JPEG frame to Gemini 4 Live if connected
  if (state.connected && ws && ws.readyState === WebSocket.OPEN) {
    const dataUrl = camCanvas.toDataURL('image/jpeg', 0.72);
    const b64 = dataUrl.split(',')[1];
    if (b64) {
      ws.send(JSON.stringify({
        realtimeInput: { video: { mimeType: 'image/jpeg', data: b64 } },
      }));
    }
  }

  // Compute lightweight 32x18 visual change score for Proactive Scanning
  diffCtx.drawImage(camCanvas, 0, 0, 32, 18);
  const cur = diffCtx.getImageData(0, 0, 32, 18).data;
  let diffSum = 0;
  if (prevThumb) {
    for (let i = 0; i < cur.length; i += 4) {
      diffSum += Math.abs(cur[i] - prevThumb[i]) + Math.abs(cur[i + 1] - prevThumb[i + 1]) + Math.abs(cur[i + 2] - prevThumb[i + 2]);
    }
  }
  const motionScore = prevThumb ? diffSum / (32 * 18 * 3 * 255) : 0;
  prevThumb = new Uint8ClampedArray(cur);

  if (state.proactiveScan) {
    camBadge.textContent = `SCAN ${Math.round(motionScore * 100)}%`;
  }

  const now = Date.now();
  const canTriggerProactive =
    state.connected &&
    ws &&
    ws.readyState === WebSocket.OPEN &&
    activeSources.length === 0 &&
    (forceAsk || (state.proactiveScan && motionScore > 0.12 && now - lastProactiveTs > 14000));

  if (canTriggerProactive) {
    lastProactiveTs = now;
    camBadge.textContent = 'DETEKSI!';
    stage3D.setExpression('surprised');
    stage3D.setGesture('pointing', 3.0);
    setStatus('SCAN PROAKTIF · Inggi melihat sesuatu yang mencolok!', '#fbbf24');
    sendRealtimeText(
      '[MODE SCAN PROAKTIF] Perhatikan gambar kamera terbaru barusan! ' +
      'Sebutkan benda, warna, atau hal paling mencolok yang kamu lihat dengan antusias dan ceria, ' +
      'lalu tanyakan 1 pertanyaan singkat yang seru kepada pengguna tentang hal tersebut!'
    );
  }
}

btnCam.addEventListener('click', async () => {
  if (state.camEnabled) stopCamera();
  else await startCamera();
});

btnCamFlip.addEventListener('click', async () => {
  state.camFacing = state.camFacing === 'environment' ? 'user' : 'environment';
  if (state.camEnabled) await startCamera();
});

btnScanMode.addEventListener('click', async () => {
  state.proactiveScan = !state.proactiveScan;
  btnScanMode.textContent = state.proactiveScan ? 'Scan Proaktif: ON' : 'Scan Proaktif: OFF';
  btnScanMode.classList.toggle('active', state.proactiveScan);
  camScanline.classList.toggle('hidden', !state.proactiveScan);
  camBadge.textContent = state.proactiveScan ? 'SCAN PROAKTIF' : 'CAM 1 FPS';
  if (state.proactiveScan && !state.camEnabled) {
    await startCamera();
  }
  if (state.proactiveScan) {
    setStatus('Mode Scan Proaktif Aktif · Inggi akan bertanya jika melihat hal mencolok!', '#38bdf8');
  }
});

btnScanNow.addEventListener('click', async () => {
  if (!state.camEnabled) await startCamera();
  if (!state.connected) {
    setStatus('Klik "Mulai Sesi Mic (3:00)" dulu agar Inggi bisa bicara hasil scan!', '#fbbf24');
    return;
  }
  captureAndStreamFrame(true);
});

function updateTimerUI() {
  const s = Math.max(0, Math.ceil(state.remaining));
  document.getElementById('timer-badge').textContent =
    `Timer ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function setStatus(txt, col) {
  document.getElementById('state-text').textContent = txt;
  document.getElementById('state-dot').style.background = col;
}
function applyBg() {
  stageWrap.classList.toggle('checker', state.bgMode === 'transparent');
  if (state.bgMode === 'projector_black') {
    stageWrap.style.backgroundColor = '#000000';
    document.getElementById('btn-bg').textContent = 'BG: Proyektor Hitam (B)';
  } else if (state.bgMode === 'transparent') {
    stageWrap.style.backgroundColor = 'transparent';
    document.getElementById('btn-bg').textContent = 'BG: Transparan (B)';
  } else {
    stageWrap.style.backgroundColor = '#0d131f';
    document.getElementById('btn-bg').textContent = 'BG: Studio (B)';
  }
}

document.getElementById('btn-power').addEventListener('click', () => {
  if (state.active || state.connected) stopLiveSession(false);
  else startLiveSession();
});
document.getElementById('btn-sleep').addEventListener('click', () => stopLiveSession(true));

document.getElementById('btn-chat-mic').addEventListener('click', async () => {
  state.micEnabled = !state.micEnabled;
  const b = document.getElementById('btn-chat-mic');
  b.textContent = state.micEnabled ? 'Mic: ON' : 'Mic: OFF';
  b.classList.toggle('active', state.micEnabled);
  if (state.connected) {
    if (state.micEnabled) await startMicStream();
    else stopMicStream();
  }
});

document.getElementById('chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = document.getElementById('chat-input');
  const txt = inp.value.trim();
  if (!txt) return;
  inp.value = '';
  if (!state.connected || !ws || ws.readyState !== WebSocket.OPEN) {
    startLiveSession();
    return;
  }
  showSpeechBubble(txt, 'user');
  sendRealtimeText(txt);
});

document.getElementById('btn-save-key').addEventListener('click', () => {
  state.apiKey = document.getElementById('inp-api-key').value.trim();
  localStorage.setItem('angkasa_gemini_key', state.apiKey);
  refreshKeyBadge();
  setStatus('API Key tersimpan lokal di browser Anda ✓', '#22c55e');
});

document.getElementById('sel-preset').addEventListener('change', (e) => {
  const p = PRESETS[e.target.value];
  if (!p) return;
  document.getElementById('inp-persona-name').value = p.name;
  document.getElementById('inp-persona-prompt').value = p.prompt;
});

document.getElementById('btn-save-persona').addEventListener('click', () => {
  state.personaName = document.getElementById('inp-persona-name').value.trim() || 'Inggi';
  state.personaPrompt = document.getElementById('inp-persona-prompt').value.trim() || PRESETS.inggi.prompt;
  state.voice = document.getElementById('inp-voice').value.trim() || 'Leda';
  if (selVoiceStyle) state.voiceStyle = selVoiceStyle.value;
  if (slVoicePitch) state.voicePitch = parseFloat(slVoicePitch.value) || 1.0;
  localStorage.setItem('inggi_persona_name', state.personaName);
  localStorage.setItem('inggi_persona_prompt', state.personaPrompt);
  localStorage.setItem('inggi_voice', state.voice);
  localStorage.setItem('inggi_voice_style', state.voiceStyle);
  localStorage.setItem('inggi_voice_pitch', String(state.voicePitch));
  document.getElementById('app-title').textContent = `${state.personaName} 3D AI — Gemini 4 Live (${state.voice})`;
  setStatus(`Persona "${state.personaName}", suara ${state.voice} (Pitch ${state.voicePitch.toFixed(2)}×) tersimpan ✓`, '#22c55e');
});

selVoiceStyle?.addEventListener('change', (e) => {
  const key = e.target.value;
  const vs = VOICE_STYLES[key] || VOICE_STYLES.normal_leda;
  state.voiceStyle = key;
  state.voice = vs.voice;
  state.voicePitch = vs.pitch;
  document.getElementById('inp-voice').value = vs.voice;
  if (slVoicePitch) slVoicePitch.value = String(vs.pitch);
  if (valVoicePitch) valVoicePitch.textContent = `${vs.pitch.toFixed(2)}×`;
  localStorage.setItem('inggi_voice_style', key);
  localStorage.setItem('inggi_voice', vs.voice);
  localStorage.setItem('inggi_voice_pitch', String(vs.pitch));
  setStatus(
    key.startsWith('kid_girl')
      ? `Suara Anak Kecil Perempuan Ekspresif aktif (Pitch ${vs.pitch.toFixed(2)}×) ✓`
      : `Gaya suara "${vs.voice}" (Pitch ${vs.pitch.toFixed(2)}×) aktif ✓`,
    '#22c55e'
  );
});

slVoicePitch?.addEventListener('input', (e) => {
  const v = parseFloat(e.target.value) || 1.0;
  state.voicePitch = v;
  if (valVoicePitch) valVoicePitch.textContent = `${v.toFixed(2)}×`;
  localStorage.setItem('inggi_voice_pitch', String(v));
});

document.getElementById('btn-display').addEventListener('click', () => {
  state.displayMode = state.displayMode === '3d' ? 'orb_fft' : '3d';
  stage3D.setDisplayMode(state.displayMode);
  document.getElementById('btn-display').textContent =
    state.displayMode === '3d' ? 'Visual: Inggi 3D (V)' : 'Visual: Tanpa 3D / Orb FFT (V)';
});
document.getElementById('btn-bg').addEventListener('click', () => {
  state.bgMode = state.bgMode === 'projector_black' ? 'transparent' : state.bgMode === 'transparent' ? 'studio' : 'projector_black';
  applyBg();
});
document.getElementById('btn-mirror').addEventListener('click', () => {
  state.mirror = !state.mirror;
  stage3D.setMirror(state.mirror);
  document.getElementById('btn-mirror').textContent = state.mirror ? 'Mirror: ON (M)' : 'Mirror: OFF (M)';
});
document.getElementById('btn-ring').addEventListener('click', () => {
  state.showRing = !state.showRing;
  stage3D.setRingVisible(state.showRing);
  document.getElementById('btn-ring').textContent = state.showRing ? 'Ring: ON (P)' : 'Ring: OFF (P)';
});
document.getElementById('sl-scale').addEventListener('input', (e) => { stage3D.setScale(parseFloat(e.target.value)); });

document.querySelectorAll('.pose-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const p = btn.dataset.pose;
    stage3D.setGesture(p === 'stand' ? 'none' : p, p === 'stand' ? 0 : 3.5);
  });
});

// FFT Lip-Sync Threshold Slider
const slFftTh = document.getElementById('sl-fft-th');
const valFftTh = document.getElementById('val-fft-th');
if (slFftTh) {
  slFftTh.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    stage3D.setFftThreshold(v);
    if (valFftTh) valFftTh.textContent = `${Math.round(v * 100)}%`;
  });
}

// Import Custom Character .GLB
document.getElementById('btn-import-glb').addEventListener('click', () => glbInput.click());
glbInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    stage3D.loadGlbFile(
      reader.result,
      () => {
        state.displayMode = 'glb';
        setStatus(`Model Karakter .GLB "${file.name}" aktif ✓`, '#22c55e');
      },
      () => setStatus('Gagal membaca file .GLB karakter', '#f87171')
    );
  };
  reader.readAsArrayBuffer(file);
  e.target.value = '';
});

// Import & Pengaturan Background 3D (.GLB)
const bgGlbInput = document.getElementById('bg-glb-input');
const bgGlbControls = document.getElementById('bg-glb-controls');
const btnBgGlbVis = document.getElementById('btn-bg-glb-vis');
const btnBgGlbReset = document.getElementById('btn-bg-glb-reset');
const btnBgGlbClear = document.getElementById('btn-bg-glb-clear');

const bgState = { scale: 1.0, x: 0.0, y: 0.0, z: -2.0, rotDeg: 0, light: 1.0, visible: true };

function syncBgTransformUI() {
  document.getElementById('sl-bg-scale').value = bgState.scale;
  document.getElementById('sl-bg-x').value = bgState.x;
  document.getElementById('sl-bg-y').value = bgState.y;
  document.getElementById('sl-bg-z').value = bgState.z;
  document.getElementById('sl-bg-rot').value = bgState.rotDeg;
  document.getElementById('sl-bg-light').value = bgState.light;
  document.getElementById('val-bg-scale').textContent = `${bgState.scale.toFixed(1)}×`;
  document.getElementById('val-bg-x').textContent = bgState.x.toFixed(1);
  document.getElementById('val-bg-y').textContent = bgState.y.toFixed(1);
  document.getElementById('val-bg-z').textContent = bgState.z.toFixed(1);
  document.getElementById('val-bg-rot').textContent = `${bgState.rotDeg}°`;
  document.getElementById('val-bg-light').textContent = `${bgState.light.toFixed(1)}×`;
  btnBgGlbVis.textContent = bgState.visible ? 'BG 3D: Tampil' : 'BG 3D: Sembunyi';
  stage3D.setBgTransform(bgState);
}

document.getElementById('btn-import-bg-glb').addEventListener('click', () => bgGlbInput.click());
bgGlbInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    stage3D.loadBgGlbFile(
      reader.result,
      () => {
        Object.assign(bgState, { scale: 1.0, x: 0.0, y: 0.0, z: -2.0, rotDeg: 0, light: 1.0, visible: true });
        bgGlbControls.classList.remove('hidden');
        btnBgGlbVis.classList.remove('hidden');
        btnBgGlbReset.classList.remove('hidden');
        btnBgGlbClear.classList.remove('hidden');
        syncBgTransformUI();
        setStatus(`Background 3D "${file.name}" dimuat ✓ — atur posisi & skala di panel kanan`, '#22c55e');
      },
      () => setStatus('Gagal membaca file Background .GLB', '#f87171')
    );
  };
  reader.readAsArrayBuffer(file);
  e.target.value = '';
});

document.getElementById('sl-bg-scale').addEventListener('input', (e) => { bgState.scale = parseFloat(e.target.value); syncBgTransformUI(); });
document.getElementById('sl-bg-x').addEventListener('input', (e) => { bgState.x = parseFloat(e.target.value); syncBgTransformUI(); });
document.getElementById('sl-bg-y').addEventListener('input', (e) => { bgState.y = parseFloat(e.target.value); syncBgTransformUI(); });
document.getElementById('sl-bg-z').addEventListener('input', (e) => { bgState.z = parseFloat(e.target.value); syncBgTransformUI(); });
document.getElementById('sl-bg-rot').addEventListener('input', (e) => { bgState.rotDeg = parseFloat(e.target.value); syncBgTransformUI(); });
document.getElementById('sl-bg-light').addEventListener('input', (e) => { bgState.light = parseFloat(e.target.value); syncBgTransformUI(); });

btnBgGlbVis.addEventListener('click', () => {
  bgState.visible = !bgState.visible;
  syncBgTransformUI();
});
btnBgGlbReset.addEventListener('click', () => {
  Object.assign(bgState, { scale: 1.0, x: 0.0, y: 0.0, z: -2.0, rotDeg: 0, light: 1.0, visible: true });
  syncBgTransformUI();
});
btnBgGlbClear.addEventListener('click', () => {
  stage3D.clearBgGlb();
  bgGlbControls.classList.add('hidden');
  btnBgGlbVis.classList.add('hidden');
  btnBgGlbReset.classList.add('hidden');
  btnBgGlbClear.classList.add('hidden');
  setStatus('Background 3D dihapus', '#60a5fa');
});

function toggleFullscreen() {
  if (!document.fullscreenElement) stageWrap.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
}
document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => setTimeout(() => stage3D.resize(), 60));

function toggleHud() {
  state.hudHidden = !state.hudHidden;
  controlsPanel.classList.toggle('hidden', state.hudHidden);
  floatingStatus.classList.toggle('hidden', state.hudHidden);
  fftHud.classList.toggle('hidden', state.hudHidden);
  camPip.classList.toggle('hidden', state.hudHidden || !state.camEnabled);
  btnUnhide.classList.toggle('hidden', !state.hudHidden);
}
document.getElementById('btn-hud').addEventListener('click', toggleHud);
btnUnhide.addEventListener('click', toggleHud);
document.getElementById('btn-clear-cache')?.addEventListener('click', () => {
  setStatus('Menghapus cache & memuat ulang halaman netral...', '#38bdf8');
  clearAllCachesAndReload(false);
});

// --- PLAYABLE MODE GAME (10X OPEN-WORLD + JAGUNG + 5 ULAR + PUKUL/TENDANG + HEAD DIALOGS) ---
let gameModeOn = false;
let actionPadOpen = true;
const keysHeld = new Set();
const dpadHeld = new Set();
const btnGameMode = document.getElementById('btn-game-mode');
const btnGameExit = document.getElementById('btn-game-exit');
const btnGameReset = document.getElementById('btn-game-reset');
const btnEnterAvessia = document.getElementById('btn-enter-avessia');
const btnRespawn = document.getElementById('btn-respawn');
const gameHudEl = document.getElementById('game-hud');
const gameHintEl = document.getElementById('game-controls-hint');
const gameToastEl = document.getElementById('game-toast');
const gameHpTextEl = document.getElementById('game-hp-text');
const gameHpFillEl = document.getElementById('game-hp-fill');
const gamePointsEl = document.getElementById('game-points');
const gameKeysEl = document.getElementById('game-keys');
const gameCoinsEl = document.getElementById('game-coins');
const gameSnakesEl = document.getElementById('game-snakes');
const gameJourneyEl = document.getElementById('game-journey');
const gameNextZoneEl = document.getElementById('game-next-zone');
const gameDpadEl = document.getElementById('game-dpad');
const gameActionWrapEl = document.getElementById('game-action-wrap');
const gameActionPadEl = document.getElementById('game-action-pad');
const btnPadToggle = document.getElementById('btn-pad-toggle');
const battleLetterboxEl = document.getElementById('battle-letterbox');
const gameOverPanelEl = document.getElementById('game-over-panel');
const dlgInggiEl = document.getElementById('dlg-inggi');
const dlgInggiTextEl = document.getElementById('dlg-inggi-text');
const dlgSnakeEl = document.getElementById('dlg-snake');
const dlgSnakeWhoEl = document.getElementById('dlg-snake-who');
const dlgSnakeTextEl = document.getElementById('dlg-snake-text');
const stageWrapEl = document.getElementById('stage-wrap');
let gameToastTimer = null;
let dlgInggiTimer = null;
let dlgSnakeTimer = null;
let dlgInggiActive = false;
let dlgSnakeActive = false;

function showHeadDialog(who, text, ms = 3200, label = '') {
  if (!gameModeOn) return;
  if (who === 'inggi') {
    if (!dlgInggiEl) return;
    if (dlgInggiTextEl) dlgInggiTextEl.textContent = text;
    dlgInggiActive = true;
    dlgInggiEl.classList.remove('hidden');
    if (dlgInggiTimer) clearTimeout(dlgInggiTimer);
    if (ms > 0) {
      dlgInggiTimer = setTimeout(() => {
        dlgInggiActive = false;
        dlgInggiEl.classList.add('hidden');
      }, ms);
    }
  } else if (who === 'snake') {
    if (!dlgSnakeEl) return;
    if (dlgSnakeWhoEl) dlgSnakeWhoEl.textContent = label || '🐍 ULAR';
    if (dlgSnakeTextEl) dlgSnakeTextEl.textContent = text;
    dlgSnakeActive = true;
    dlgSnakeEl.classList.remove('hidden');
    if (dlgSnakeTimer) clearTimeout(dlgSnakeTimer);
    if (ms > 0) {
      dlgSnakeTimer = setTimeout(() => {
        dlgSnakeActive = false;
        dlgSnakeEl.classList.add('hidden');
      }, ms);
    }
  }
}

function hideHeadDialogs() {
  if (dlgInggiTimer) { clearTimeout(dlgInggiTimer); dlgInggiTimer = null; }
  if (dlgSnakeTimer) { clearTimeout(dlgSnakeTimer); dlgSnakeTimer = null; }
  dlgInggiActive = false;
  dlgSnakeActive = false;
  dlgInggiEl?.classList.add('hidden');
  dlgSnakeEl?.classList.add('hidden');
}

function updateHeadDialogs() {
  if (!gameModeOn || !stageWrapEl) return;
  const gs = stage3D.getGameState();
  battleLetterboxEl?.classList.toggle('active', gs.battle > 0.15);
  if (!dlgInggiActive && !dlgSnakeActive) return;
  const anchors = stage3D.getScreenAnchors();
  const wRect = stageWrapEl.getBoundingClientRect();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  if (dlgInggiActive && dlgInggiEl) {
    if (anchors.inggi && anchors.inggi.visible) {
      const lx = clamp(anchors.inggi.x - wRect.left, 90, Math.max(90, wRect.width - 90));
      const ly = clamp(anchors.inggi.y - wRect.top - 10, 72, Math.max(72, wRect.height - 80));
      dlgInggiEl.style.left = `${lx}px`;
      dlgInggiEl.style.top = `${ly}px`;
      dlgInggiEl.style.opacity = '1';
    } else {
      dlgInggiEl.style.opacity = '0';
    }
  }
  if (dlgSnakeActive && dlgSnakeEl) {
    if (anchors.snake && anchors.snake.visible) {
      const lx = clamp(anchors.snake.x - wRect.left, 90, Math.max(90, wRect.width - 90));
      const ly = clamp(anchors.snake.y - wRect.top - 10, 72, Math.max(72, wRect.height - 80));
      dlgSnakeEl.style.left = `${lx}px`;
      dlgSnakeEl.style.top = `${ly}px`;
      dlgSnakeEl.style.opacity = '1';
    } else {
      dlgSnakeEl.style.opacity = '0';
    }
  }
}

function showGameToast(msg) {
  if (!gameToastEl) return;
  gameToastEl.textContent = msg;
  gameToastEl.classList.remove('hidden', 'fade-out');
  if (gameToastTimer) clearTimeout(gameToastTimer);
  gameToastTimer = setTimeout(() => {
    gameToastEl.classList.add('fade-out');
    setTimeout(() => gameToastEl.classList.add('hidden'), 380);
  }, 2200);
}

function syncGameHud() {
  const gs = stage3D.getGameState();
  const hp = Math.max(0, Math.round(gs.playerHp ?? 100));
  const maxHp = gs.playerMaxHp || 100;
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  if (gameHpTextEl) gameHpTextEl.textContent = `${hp}`;
  if (gameHpFillEl) {
    gameHpFillEl.style.width = `${pct}%`;
    gameHpFillEl.style.background = pct <= 30
      ? 'linear-gradient(90deg, #dc2626, #f97316)'
      : pct <= 60
        ? 'linear-gradient(90deg, #f59e0b, #eab308)'
        : 'linear-gradient(90deg, #16a34a, #22c55e)';
  }
  if (gamePointsEl) gamePointsEl.textContent = `🌽 Poin: ${gs.points}`;
  if (gameKeysEl) gameKeysEl.textContent = `🔑 Kunci: ${gs.keysFound}/3`;
  if (gameCoinsEl) gameCoinsEl.textContent = `🌽 Jagung: ${gs.collectedCoins}/${gs.totalCoins}`;
  if (gameSnakesEl) {
    const active = gs.activeSnake ? ` (${gs.activeSnake.name} HP ${gs.activeSnake.hp}/${gs.activeSnake.maxHp})` : '';
    gameSnakesEl.textContent = `🐍 Ular: ${gs.snakesDefeated || 0}/${gs.totalSnakes || 5}${active}`;
  }
  if (gameJourneyEl) gameJourneyEl.textContent = gs.worldLevel === 2 ? '🏰 Dunia 2: Avessia' : `🗺️ Journey: ${gs.reachedCount}/${gs.totalCheckpoints}`;
  if (gameNextZoneEl) gameNextZoneEl.textContent = `📍 ${gs.nextCheckpoint}`;
  gameOverPanelEl?.classList.toggle('hidden', !gs.playerDead);
  if (btnEnterAvessia) {
    const canEnterW2 = gs.worldLevel === 1 && gs.keysFound >= 3;
    const inW2 = gs.worldLevel === 2;
    btnEnterAvessia.classList.toggle('hidden', !canEnterW2 && !inW2);
    btnEnterAvessia.textContent = inW2 ? '🌿 Kembali Dunia 1' : '🌀 Masuk Kota Avessia';
  }
}

function setGameModeUI(on) {
  gameModeOn = Boolean(on);
  keysHeld.clear();
  dpadHeld.clear();
  stage3D.setGameMode(gameModeOn);
  gameHudEl?.classList.toggle('hidden', !gameModeOn);
  gameHintEl?.classList.toggle('hidden', !gameModeOn);
  gameDpadEl?.classList.toggle('hidden', !gameModeOn);
  gameActionWrapEl?.classList.toggle('hidden', !gameModeOn);
  btnGameMode?.classList.toggle('active', gameModeOn);
  if (btnGameMode) btnGameMode.textContent = gameModeOn ? '🚪 Keluar Mode Game (G)' : '🎮 Masuk Mode Game (G)';
  if (gameModeOn) {
    subtitleBox?.classList.add('hidden');
    floatingStatus?.classList.add('hidden');
    fftHud?.classList.add('hidden');
    syncGameHud();
    showHeadDialog('inggi', 'Ayo cari 🌽 Jagung & waspada 5 Ular! Pukul (J) atau Jurus Tendang (K)!', 4200);
  } else {
    hideHeadDialogs();
    battleLetterboxEl?.classList.remove('active');
    gameOverPanelEl?.classList.add('hidden');
    subtitleBox?.classList.toggle('hidden', state.hudHidden);
    floatingStatus?.classList.toggle('hidden', state.hudHidden);
    fftHud?.classList.toggle('hidden', state.hudHidden);
    gameToastEl?.classList.add('hidden');
  }
}

stage3D.setGameEventHandler((ev) => {
  syncGameHud();
  if (ev.type === 'coin') {
    const gain = ev.pointsDelta || 10;
    playGameSfx('corn', 0.85);
    const keyMsg = ev.newKeyUnlocked
      ? (ev.keysFound >= 3
        ? ' 🔑 3/3 Kunci lengkap! Portal Kota Avessia terbuka!'
        : ` 🔑 Kunci Avessia ${ev.keysFound}/3 ditemukan!`)
      : '';
    showHeadDialog('inggi', `🌽 Nyam! Jagung manis +${gain} poin!${keyMsg}`, 2800);
    if (ev.newKeyUnlocked) showGameToast(`🔑 Kunci Avessia ${ev.keysFound}/3 Terbuka!`);
  } else if (ev.type === 'checkpoint') {
    const gain = ev.pointsDelta || 50;
    playGameSfx('victory', 0.75);
    const keyMsg = ev.keysFound >= 3 ? ' Portal Kota Avessia terbuka!' : '';
    showHeadDialog('inggi', `✨ Sampai di ${ev.name}! +${gain} poin!${keyMsg}`, 3400);
    showGameToast(`✨ ${ev.name} (+${gain} Poin)`);
  } else if (ev.type === 'snake_spawn') {
    playGameSfx('hiss', 0.9);
    playGameSfx('battle', 0.75);
    const snakeTaunt = ev.size === 'big'
      ? 'SSSHHH! Aku Ular Besar penjaga lembah, bersiaplah!'
      : ev.size === 'medium'
        ? 'Ssshh! Ular Sedang datang menyerangmu!'
        : 'Sss! Jangan lari, aku Ular Kecil yang lincah!';
    const inggiReply = ev.size === 'big'
      ? 'Waduh, Ular Besar! Saatnya Jurus Pukul + Tendang!'
      : `Hiii! ${ev.name} muncul tiba-tiba! Ayo lawan!`;
    showHeadDialog('snake', snakeTaunt, 4000, `🐍 ${ev.name.toUpperCase()} (${ev.index}/${ev.total})`);
    showHeadDialog('inggi', inggiReply, 3400);
  } else if (ev.type === 'snake_hit') {
    playGameSfx(ev.move === 'kick' ? 'kick' : 'punch', 0.9);
    playGameSfx('snake_hit', 0.8);
    showHeadDialog('inggi', ev.move === 'kick' ? '🦵 HIAATT! Tendangan Jurus kena!' : '👊 RASAKAN PUKULANKU!', 1800);
    showHeadDialog('snake', `Sssakh! (HP ${ev.hp}/${ev.maxHp})`, 1800, `🐍 ${ev.name.toUpperCase()}`);
  } else if (ev.type === 'snake_defeated') {
    playGameSfx(ev.move === 'kick' ? 'kick' : 'punch', 0.85);
    playGameSfx('snake_die', 0.9);
    const gain = ev.pointsDelta || 20;
    showHeadDialog('snake', 'Ssshhh... aku kalah...', 1600, `🐍 ${ev.name.toUpperCase()}`);
    showHeadDialog('inggi', `🎉 ${ev.name} kalah! +${gain} poin! (${ev.snakesDefeated}/${ev.totalSnakes})`, 3200);
    showGameToast(`🐍 ${ev.name} Kalah! +${gain} Poin`);
  } else if (ev.type === 'snakes_cleared') {
    playGameSfx('victory', 0.95);
    showHeadDialog('inggi', '🏆 Hore! Semua 5 Ular dikalahkan! +100 poin bonus!', 4500);
    showGameToast('🏆 Semua 5 Ular Dikalahkan! +100 Poin!');
  } else if (ev.type === 'player_hurt') {
    playGameSfx('hurt', 0.9);
    showHeadDialog('inggi', `😣 Aduh! Digigit ${ev.name} (-${ev.dmg} HP)! Lompat atau pukul!`, 2400);
    showHeadDialog('snake', 'Hiss! Kena gigitanku!', 1800, `🐍 ${ev.name.toUpperCase()}`);
  } else if (ev.type === 'player_dead') {
    playGameSfx('death', 0.95);
    showHeadDialog('inggi', '😵 Aduh... Inggi kalah, HP habis! Klik Bangkit Lagi ya!', 6000);
    showHeadDialog('snake', 'Ssshhh... Lembah ini milikku!', 4500, `🐍 ${ev.name.toUpperCase()}`);
  } else if (ev.type === 'respawn') {
    playGameSfx('respawn', 0.85);
    showHeadDialog('inggi', '💪 Inggi bangkit lagi! Ayo balas ular-ular itu!', 3000);
  } else if (ev.type === 'swing') {
    playGameSfx(ev.move === 'kick' ? 'kick' : 'punch', 0.65);
  } else if (ev.type === 'world_change') {
    if (ev.worldLevel === 2) {
      playHologramSpawnSfx('hologram', 0.7);
      showHeadDialog('inggi', '🏰 Wah! Ini Kota Kuno Avessia! Cari Gerbang Inti di utara & hati-hati ular!', 4500);
      showGameToast('🏰 Memasuki Lingkungan 2: Kota Avessia!');
    } else {
      showHeadDialog('inggi', '🌿 Kembali ke Lembah Ceria!', 2600);
    }
  } else if (ev.type === 'avessia_complete') {
    playGameSfx('victory', 0.95);
    showHeadDialog('inggi', `👑 Yey! Gerbang Inti Kota Avessia ditemukan! Total ${ev.points} Poin!`, 5500);
    showGameToast(`👑 Misi Kota Avessia Selesai! +200 Poin!`);
  } else if (ev.type === 'action_scan') {
    playGameSfx('whoosh', 0.6);
    showHeadDialog('inggi', '⚡ Scan aktif! Ayo cari 🌽 Jagung di sekitar sini!', 2200);
  } else if (ev.type === 'reset') {
    showHeadDialog('inggi', '↻ Mulai baru! Ayo kumpulkan 🌽 Jagung & kalahkan 5 Ular!', 3200);
  }
});

btnGameMode?.addEventListener('click', () => setGameModeUI(!gameModeOn));
btnGameExit?.addEventListener('click', () => setGameModeUI(false));
btnGameReset?.addEventListener('click', () => stage3D.resetGameJourney());
btnRespawn?.addEventListener('click', () => stage3D.respawnPlayer());
btnEnterAvessia?.addEventListener('click', () => {
  const gs = stage3D.getGameState();
  if (gs.worldLevel === 2) stage3D.returnWorld1();
  else stage3D.enterWorld2Avessia();
});

// Bottom-Right Tab Toggle (show/hide Jump, Action, Pukul, Jurus pad)
btnPadToggle?.addEventListener('click', () => {
  actionPadOpen = !actionPadOpen;
  gameActionPadEl?.classList.toggle('hidden', !actionPadOpen);
  if (btnPadToggle) btnPadToggle.textContent = actionPadOpen ? '🎮 Tab Aksi ▾' : '🎮 Tab Aksi ▴';
});

// Bottom-Right Combat & Action Buttons
document.getElementById('btn-pad-jump')?.addEventListener('click', () => {
  stage3D.triggerJump();
  playExpressionFx('jumping', 0.5);
});
document.getElementById('btn-pad-action')?.addEventListener('click', () => {
  stage3D.triggerAction();
});
document.getElementById('btn-pad-attack')?.addEventListener('click', () => {
  stage3D.triggerAttack();
});
document.getElementById('btn-pad-jurus')?.addEventListener('click', () => {
  stage3D.triggerJurus();
});

// Bottom-Left On-Screen WASD D-Pad (supports press-and-hold via mouse & touch!)
gameDpadEl?.querySelectorAll('.dpad-btn').forEach((btn) => {
  const dir = btn.dataset.dir;
  if (!dir) return;
  const press = (ev) => { ev.preventDefault(); dpadHeld.add(dir); btn.classList.add('pressed'); };
  const release = () => { dpadHeld.delete(dir); btn.classList.remove('pressed'); };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
  btn.addEventListener('pointercancel', release);
});

window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  if (e.key === 'g' || e.key === 'G') { e.preventDefault(); setGameModeUI(!gameModeOn); return; }
  if (gameModeOn) {
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
      keysHeld.add(k);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      stage3D.triggerJump();
      playExpressionFx('jumping', 0.5);
      return;
    }
    if (k === 'e') {
      e.preventDefault();
      stage3D.triggerAction();
      return;
    }
    if (k === 'j') {
      e.preventDefault();
      stage3D.triggerAttack();
      return;
    }
    if (k === 'k' || e.key === 'Shift') {
      e.preventDefault();
      stage3D.triggerJurus();
      return;
    }
    if (e.key === 'Escape') {
      setGameModeUI(false);
      return;
    }
  }
  if (e.key === 'h' || e.key === 'H') toggleHud();
  if (e.key === 'f' || e.key === 'F') toggleFullscreen();
  if (e.key === 'b' || e.key === 'B') document.getElementById('btn-bg').click();
  if (e.key === 'v' || e.key === 'V') document.getElementById('btn-display').click();
  if (e.key === 'm' || e.key === 'M') document.getElementById('btn-mirror').click();
  if (e.key === 'p' || e.key === 'P') document.getElementById('btn-ring').click();
});
window.addEventListener('keyup', (e) => {
  keysHeld.delete(e.key.toLowerCase());
});
window.addEventListener('blur', () => { keysHeld.clear(); dpadHeld.clear(); });

let dragging = false, lastX = 0;
stageHost.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (dragging) {
    const dx = e.clientX - lastX;
    if (gameModeOn) stage3D.addGameCamYaw(-dx * 0.009);
    else stage3D.addYaw(dx * 0.012);
    lastX = e.clientX;
  }
});

function sampleFFT(dt) {
  let rawL = 0, rawM = 0, rawH = 0;
  if (outAnalyser && fftBins) {
    outAnalyser.getByteFrequencyData(fftBins);
    const ranges = [[1, 3], [3, 6], [6, 10], [10, 16], [16, 24], [24, 38], [38, 60], [60, 96]];
    for (let b = 0; b < 8; b++) {
      let sum = 0;
      const [a, c] = ranges[b];
      for (let i = a; i < c; i++) sum += fftBins[i];
      const v = sum / ((c - a) * 255);
      state.fft8[b] += (v - state.fft8[b]) * Math.min(1, dt * 24);
    }
    rawL = (state.fft8[0] + state.fft8[1]) * 0.72;
    rawM = (state.fft8[2] + state.fft8[3] + state.fft8[4]) * 0.52;
    rawH = (state.fft8[5] + state.fft8[6] + state.fft8[7]) * 0.48;
  }
  const k = Math.min(1, dt * 22);
  state.fftLow += (Math.min(1, rawL) - state.fftLow) * k;
  state.fftMid += (Math.min(1, rawM) - state.fftMid) * k;
  state.fftHigh += (Math.min(1, rawH) - state.fftHigh) * k;
  stage3D.setFFT(state.fftLow, state.fftMid, state.fftHigh, state.fft8);
  fftBars.forEach((el, i) => {
    el.style.height = Math.max(4, Math.round(4 + Math.max(state.fft8[i], state.micLevel * 0.35) * 18)) + 'px';
  });
}

let prev = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  if (state.active) {
    state.remaining -= dt;
    if (state.remaining <= 0) stopLiveSession(true);
    else updateTimerUI();
  }
  if (gameModeOn) {
    const mx = (keysHeld.has('d') || keysHeld.has('arrowright') || dpadHeld.has('d') ? 1 : 0)
      - (keysHeld.has('a') || keysHeld.has('arrowleft') || dpadHeld.has('a') ? 1 : 0);
    const mz = (keysHeld.has('w') || keysHeld.has('arrowup') || dpadHeld.has('w') ? 1 : 0)
      - (keysHeld.has('s') || keysHeld.has('arrowdown') || dpadHeld.has('s') ? 1 : 0);
    stage3D.setGameMoveInput(mx, mz);
    updateHeadDialogs();
  }
  sampleFFT(dt);
  stage3D.update(dt);
  requestAnimationFrame(loop);
}
// --- DATABASE IMAGE MATERIAL VIEWER (SUPABASE + SLIDESHOW + MANUAL INPUT + SETTINGS) ---
const mediaBoard = document.getElementById('media-board');
const mediaBoardImg = document.getElementById('media-board-img');
const mediaBoardTitle = document.getElementById('media-board-title');
const mediaBoardDesc = document.getElementById('media-board-desc');
const mediaBoardCounter = document.getElementById('media-board-counter');
const mediaDbStatus = document.getElementById('media-db-status');
const mediaThumbList = document.getElementById('media-thumb-list');
const btnMediaToggle = document.getElementById('btn-media-toggle');
const btnMediaAutoplay = document.getElementById('btn-media-autoplay');
const btnMediaPlay = document.getElementById('btn-media-play');
const btnMediaFit = document.getElementById('btn-media-fit');
const inpMediaTitle = document.getElementById('inp-media-title');
const inpMediaDesc = document.getElementById('inp-media-desc');
const inpMediaUrl = document.getElementById('inp-media-url');
const inpMediaFile = document.getElementById('inp-media-file');

const savedMediaCfg = (() => {
  try { return JSON.parse(localStorage.getItem('inggi_media_cfg') || '{}'); } catch { return {}; }
})();

const mediaState = {
  items: [],
  index: 0,
  visible: Boolean(savedMediaCfg.visible ?? false),
  autoplay: Boolean(savedMediaCfg.autoplay ?? false),
  intervalSec: Number(savedMediaCfg.intervalSec ?? 5),
  widthPct: Number(savedMediaCfg.widthPct ?? 30),
  offsetX: Number(savedMediaCfg.offsetX ?? 0),
  offsetY: Number(savedMediaCfg.offsetY ?? 0),
  opacity: Number(savedMediaCfg.opacity ?? 1.0),
  fit: savedMediaCfg.fit === 'cover' ? 'cover' : 'contain',
  timer: null,
};

function saveMediaSettings() {
  localStorage.setItem('inggi_media_cfg', JSON.stringify({
    visible: mediaState.visible,
    autoplay: mediaState.autoplay,
    intervalSec: mediaState.intervalSec,
    widthPct: mediaState.widthPct,
    offsetX: mediaState.offsetX,
    offsetY: mediaState.offsetY,
    opacity: mediaState.opacity,
    fit: mediaState.fit,
  }));
}

function openSpotlightPresentation(idx) {
  if (!mediaBoard || !mediaState.items.length) return;
  if (spotlightHideTimer) { clearTimeout(spotlightHideTimer); spotlightHideTimer = null; }
  if (typeof idx === 'number' && idx >= 0 && idx < mediaState.items.length) {
    mediaState.index = idx;
  }
  spotlightActive = true;
  mediaState.visible = true;
  mediaBoard.classList.remove('hidden', 'spotlight-leaving');
  mediaBoard.classList.add('spotlight-mode');
  // Clear inline positioning so CSS full-stage spotlight transition takes full control
  mediaBoard.style.width = '';
  mediaBoard.style.opacity = '';
  mediaBoard.style.transform = '';
  renderActiveSlide();
}

function closeSpotlightPresentation(immediate = false) {
  if (spotlightHideTimer) { clearTimeout(spotlightHideTimer); spotlightHideTimer = null; }
  if (!mediaBoard) {
    spotlightActive = false;
    return;
  }
  if (immediate || !spotlightActive) {
    spotlightActive = false;
    mediaState.visible = false;
    mediaBoard.classList.remove('spotlight-mode', 'spotlight-leaving');
    mediaBoard.classList.add('hidden');
    applyMediaBoardStyle();
    return;
  }
  spotlightActive = false;
  mediaBoard.classList.add('spotlight-leaving');
  setTimeout(() => {
    if (spotlightActive) return; // re-opened before fade finished
    mediaState.visible = false;
    mediaBoard.classList.remove('spotlight-mode', 'spotlight-leaving');
    mediaBoard.classList.add('hidden');
    applyMediaBoardStyle();
  }, 620);
}

function applyMediaBoardStyle() {
  if (!mediaBoard) return;
  const hasItems = mediaState.items.length > 0;
  if (spotlightActive) {
    mediaBoard.classList.toggle('hidden', !hasItems);
    mediaBoard.style.width = '';
    mediaBoard.style.opacity = '';
    mediaBoard.style.transform = '';
  } else {
    mediaBoard.classList.toggle('hidden', !mediaState.visible || !hasItems);
    mediaBoard.style.width = `${mediaState.widthPct}%`;
    mediaBoard.style.opacity = String(mediaState.opacity);
    mediaBoard.style.transform = `translate(${mediaState.offsetX}px, calc(-50% + ${mediaState.offsetY}px))`;
  }
  if (mediaBoardImg) mediaBoardImg.style.objectFit = mediaState.fit;

  if (btnMediaToggle) {
    btnMediaToggle.textContent = mediaState.visible ? 'Layar Materi: ON' : 'Layar Materi: OFF';
    btnMediaToggle.classList.toggle('active', mediaState.visible);
  }
  if (btnMediaAutoplay) {
    btnMediaAutoplay.textContent = mediaState.autoplay ? 'Putar Otomatis: ON' : 'Putar Otomatis: OFF';
    btnMediaAutoplay.classList.toggle('active', mediaState.autoplay);
  }
  if (btnMediaPlay) btnMediaPlay.textContent = mediaState.autoplay ? '⏸ Jeda' : '▶ Putar';
  if (btnMediaFit) btnMediaFit.textContent = mediaState.fit === 'cover' ? 'Fit: Cover' : 'Fit: Contain';

  const slW = document.getElementById('sl-media-width');
  const slX = document.getElementById('sl-media-x');
  const slY = document.getElementById('sl-media-y');
  const slO = document.getElementById('sl-media-opacity');
  const slI = document.getElementById('sl-media-interval');
  if (slW) slW.value = String(mediaState.widthPct);
  if (slX) slX.value = String(mediaState.offsetX);
  if (slY) slY.value = String(mediaState.offsetY);
  if (slO) slO.value = String(mediaState.opacity);
  if (slI) slI.value = String(mediaState.intervalSec);
  const vW = document.getElementById('val-media-width');
  const vX = document.getElementById('val-media-x');
  const vY = document.getElementById('val-media-y');
  const vO = document.getElementById('val-media-opacity');
  const vI = document.getElementById('val-media-interval');
  if (vW) vW.textContent = `${mediaState.widthPct}%`;
  if (vX) vX.textContent = `${mediaState.offsetX}px`;
  if (vY) vY.textContent = `${mediaState.offsetY}px`;
  if (vO) vO.textContent = `${Math.round(mediaState.opacity * 100)}%`;
  if (vI) vI.textContent = `${mediaState.intervalSec} dtk`;
  saveMediaSettings();
}

function renderActiveSlide() {
  if (!mediaState.items.length) {
    applyMediaBoardStyle();
    return;
  }
  mediaState.index = ((mediaState.index % mediaState.items.length) + mediaState.items.length) % mediaState.items.length;
  const item = mediaState.items[mediaState.index];
  if (mediaBoardImg) {
    mediaBoardImg.style.opacity = '0.35';
    mediaBoardImg.src = item.image_url;
    mediaBoardImg.onload = () => { mediaBoardImg.style.opacity = '1'; };
  }
  if (mediaBoardTitle) mediaBoardTitle.textContent = item.title || 'Materi Gambar';
  if (mediaBoardDesc) {
    mediaBoardDesc.textContent = item.description || '';
    mediaBoardDesc.style.display = item.description ? 'block' : 'none';
  }
  if (mediaBoardCounter) mediaBoardCounter.textContent = `${mediaState.index + 1}/${mediaState.items.length}`;
  applyMediaBoardStyle();
  renderMediaThumbs();
}

function renderMediaThumbs() {
  if (!mediaThumbList) return;
  mediaThumbList.innerHTML = '';
  if (!mediaState.items.length) {
    mediaThumbList.innerHTML = '<span style="font-size:11px;color:var(--muted);">Belum ada materi gambar di database. Input manual judul + pilih file/URL lalu klik "Simpan ke Database".</span>';
    return;
  }
  mediaState.items.forEach((item, idx) => {
    const el = document.createElement('div');
    el.className = 'media-thumb' + (idx === mediaState.index ? ' active' : '');
    el.innerHTML = `<img src="${item.image_url}" alt="" /><div class="media-thumb-cap"></div><button type="button" class="media-thumb-del" title="Hapus dari Database">✕</button>`;
    el.querySelector('.media-thumb-cap').textContent = item.title || `Materi ${idx + 1}`;
    el.addEventListener('click', (ev) => {
      if (ev.target.classList.contains('media-thumb-del')) return;
      mediaState.index = idx;
      mediaState.visible = true;
      renderActiveSlide();
    });
    el.querySelector('.media-thumb-del').addEventListener('click', async (ev) => {
      ev.stopPropagation();
      await removeMediaItem(item);
    });
    mediaThumbList.appendChild(el);
  });
}

function restartMediaAutoplay() {
  if (mediaState.timer) { clearInterval(mediaState.timer); mediaState.timer = null; }
  if (mediaState.autoplay && mediaState.items.length > 1) {
    mediaState.timer = setInterval(() => {
      // Never auto-jump slides while Spotlight is showing or Inggi is explaining!
      if (spotlightActive || activeSources.length > 0 || !modelTurnComplete) return;
      mediaState.index = (mediaState.index + 1) % mediaState.items.length;
      renderActiveSlide();
    }, mediaState.intervalSec * 1000);
  }
}

function setMediaAutoplay(on) {
  mediaState.autoplay = Boolean(on);
  if (mediaState.autoplay && mediaState.items.length > 0) mediaState.visible = true;
  applyMediaBoardStyle();
  restartMediaAutoplay();
}

function saveLocalMediaCache() {
  try { localStorage.setItem('inggi_media_items', JSON.stringify(mediaState.items)); } catch {}
}

async function loadMediaFromDatabase() {
  if (mediaDbStatus) mediaDbStatus.textContent = 'Memuat materi dari database...';
  let dbFailed = false;
  if (isSupabaseConfigured) {
    const { data, error } = await fetchPresentationImages();
    if (error) {
      dbFailed = true;
      const why = explainSupabaseError(error, 'presentation_images');
      console.error('[supabase] fetchPresentationImages gagal:', error);
      if (mediaDbStatus) {
        mediaDbStatus.textContent = `Supabase GAGAL: ${why}`;
        mediaDbStatus.style.color = '#f87171';
      }
      setStatus(`Materi Supabase gagal dimuat — memakai cache lokal. ${why}`, '#f87171');
    } else if (Array.isArray(data)) {
      mediaState.items = data;
      saveLocalMediaCache();
      if (mediaDbStatus) {
        mediaDbStatus.textContent = `Supabase Aktif · ${data.length} materi tersimpan`;
        mediaDbStatus.style.color = '#22c55e';
      }
      if (data.length > 0 && mediaState.visible) renderActiveSlide();
      else { renderMediaThumbs(); applyMediaBoardStyle(); }
      restartMediaAutoplay();
      return;
    }
  }
  try {
    mediaState.items = JSON.parse(localStorage.getItem('inggi_media_items') || '[]');
  } catch { mediaState.items = []; }
  if (mediaDbStatus && !dbFailed) {
    mediaDbStatus.textContent = `Penyimpanan Lokal · ${mediaState.items.length} materi`;
    mediaDbStatus.style.color = '#fbbf24';
  }
  renderMediaThumbs();
  if (mediaState.items.length > 0 && mediaState.visible) renderActiveSlide();
  else applyMediaBoardStyle();
  restartMediaAutoplay();
}

async function compressImageFileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const maxSide = 960;
        let w = img.width, h = img.height;
        if (w > maxSide || h > maxSide) {
          const s = maxSide / Math.max(w, h);
          w = Math.round(w * s);
          h = Math.round(h * s);
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function removeMediaItem(item) {
  if (isSupabaseConfigured && item.id && !String(item.id).startsWith('local-')) {
    await deletePresentationImage(item.id);
  }
  mediaState.items = mediaState.items.filter((x) => x.id !== item.id);
  saveLocalMediaCache();
  if (mediaState.index >= mediaState.items.length) mediaState.index = 0;
  renderActiveSlide();
  renderMediaThumbs();
  restartMediaAutoplay();
  if (mediaDbStatus) mediaDbStatus.textContent = `${mediaState.items.length} materi tersimpan`;
}

document.getElementById('btn-media-pick-file')?.addEventListener('click', () => inpMediaFile?.click());
inpMediaFile?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await compressImageFileToDataUrl(file);
    if (inpMediaUrl) inpMediaUrl.value = dataUrl;
    if (inpMediaTitle && !inpMediaTitle.value.trim()) {
      inpMediaTitle.value = file.name.replace(/\.[^.]+$/, '');
    }
    setStatus(`File gambar "${file.name}" siap disimpan ke database ✓`, '#38bdf8');
  } catch {
    setStatus('Gagal membaca file gambar', '#f87171');
  }
  e.target.value = '';
});

document.getElementById('btn-media-save')?.addEventListener('click', async () => {
  const title = (inpMediaTitle?.value || '').trim() || `Materi ${mediaState.items.length + 1}`;
  const description = (inpMediaDesc?.value || '').trim();
  const image_url = (inpMediaUrl?.value || '').trim();
  if (!image_url) {
    setStatus('Pilih file gambar atau tempel URL gambar terlebih dahulu!', '#fbbf24');
    return;
  }
  if (mediaDbStatus) mediaDbStatus.textContent = 'Menyimpan ke database...';
  let savedItem = null;
  let saveErr = null;
  if (isSupabaseConfigured) {
    const { data, error } = await savePresentationImage({
      title,
      description,
      image_url,
      sort_order: mediaState.items.length,
    });
    if (!error && data) savedItem = data;
    else saveErr = error || new Error('Supabase tidak mengembalikan baris.');
  }
  if (!savedItem) {
    savedItem = { id: 'local-' + Date.now(), title, description, image_url, sort_order: mediaState.items.length };
  }
  mediaState.items.push(savedItem);
  saveLocalMediaCache();
  mediaState.index = mediaState.items.length - 1;
  mediaState.visible = true;
  if (inpMediaTitle) inpMediaTitle.value = '';
  if (inpMediaDesc) inpMediaDesc.value = '';
  if (inpMediaUrl) inpMediaUrl.value = '';
  renderActiveSlide();
  restartMediaAutoplay();
  const mediaSaveWhy = saveErr ? explainSupabaseError(saveErr, 'presentation_images') : null;
  if (mediaSaveWhy) console.error('[supabase] savePresentationImage gagal:', saveErr);
  if (mediaDbStatus) {
    mediaDbStatus.textContent = mediaSaveWhy
      ? `Supabase GAGAL simpan: ${mediaSaveWhy}`
      : `${isSupabaseConfigured ? 'Supabase Aktif' : 'Lokal'} · ${mediaState.items.length} materi tersimpan`;
    mediaDbStatus.style.color = mediaSaveWhy ? '#f87171' : '#22c55e';
  }
  setStatus(
    mediaSaveWhy
      ? `Materi "${title}" HANYA masuk cache lokal — Supabase menolak: ${mediaSaveWhy}`
      : `Materi "${title}" tersimpan ke Supabase & ditampilkan ✓`,
    mediaSaveWhy ? '#f87171' : '#22c55e'
  );
});

btnMediaToggle?.addEventListener('click', () => {
  if (!mediaState.items.length) {
    setStatus('Tambahkan materi gambar dulu di panel Materi Gambar!', '#fbbf24');
    return;
  }
  mediaState.visible = !mediaState.visible;
  renderActiveSlide();
});
btnMediaAutoplay?.addEventListener('click', () => setMediaAutoplay(!mediaState.autoplay));
btnMediaPlay?.addEventListener('click', () => setMediaAutoplay(!mediaState.autoplay));
document.getElementById('btn-media-prev')?.addEventListener('click', () => {
  if (!mediaState.items.length) return;
  mediaState.index = (mediaState.index - 1 + mediaState.items.length) % mediaState.items.length;
  renderActiveSlide();
});
document.getElementById('btn-media-next')?.addEventListener('click', () => {
  if (!mediaState.items.length) return;
  mediaState.index = (mediaState.index + 1) % mediaState.items.length;
  renderActiveSlide();
});
document.getElementById('btn-media-explain')?.addEventListener('click', () => {
  const item = mediaState.items[mediaState.index];
  if (!item) return;
  if (!state.connected || !ws || ws.readyState !== WebSocket.OPEN) {
    setStatus('Mulai Sesi Mic dulu agar Inggi bisa menjelaskan gambar ini!', '#fbbf24');
    return;
  }
  openSpotlightPresentation(mediaState.index);
  if (item.image_url.startsWith('data:image/jpeg;base64,')) {
    const b64 = item.image_url.split(',')[1];
    ws.send(JSON.stringify({ realtimeInput: { video: { mimeType: 'image/jpeg', data: b64 } } }));
  }
  const prompt = `Gambar "${item.title}"${item.description ? ` (${item.description})` : ''} sudah tampil di layar presentasi utama! Langsung jelaskan materi ini dengan ceria dan ringkas (2-3 kalimat, HANYA SATU KALI, tanpa memanggil tool slide lagi).`;
  sendRealtimeText(prompt);
  showSpeechBubble(`Menjelaskan materi: ${item.title}...`, 'inggi');
});
document.getElementById('btn-media-close')?.addEventListener('click', () => {
  closeSpotlightPresentation(false);
});
btnMediaFit?.addEventListener('click', () => {
  mediaState.fit = mediaState.fit === 'contain' ? 'cover' : 'contain';
  applyMediaBoardStyle();
});
document.getElementById('btn-media-reload')?.addEventListener('click', () => loadMediaFromDatabase());
document.getElementById('btn-media-reset-pos')?.addEventListener('click', () => {
  mediaState.widthPct = 30;
  mediaState.offsetX = 0;
  mediaState.offsetY = 0;
  mediaState.opacity = 1.0;
  mediaState.fit = 'contain';
  applyMediaBoardStyle();
});
document.getElementById('sl-media-interval')?.addEventListener('input', (e) => {
  mediaState.intervalSec = parseInt(e.target.value, 10) || 5;
  applyMediaBoardStyle();
  restartMediaAutoplay();
});
document.getElementById('sl-media-width')?.addEventListener('input', (e) => {
  mediaState.widthPct = parseInt(e.target.value, 10) || 30;
  applyMediaBoardStyle();
});
document.getElementById('sl-media-x')?.addEventListener('input', (e) => {
  mediaState.offsetX = parseInt(e.target.value, 10) || 0;
  applyMediaBoardStyle();
});
document.getElementById('sl-media-y')?.addEventListener('input', (e) => {
  mediaState.offsetY = parseInt(e.target.value, 10) || 0;
  applyMediaBoardStyle();
});
document.getElementById('sl-media-opacity')?.addEventListener('input', (e) => {
  mediaState.opacity = parseFloat(e.target.value) || 1.0;
  applyMediaBoardStyle();
});

loadMediaFromDatabase();

// --- PERMANENT QR KIOSK (1 TEMPLATE), BLANK STANDBY MODE, HOLOGRAM TRANSITION & SOUND/VISUAL FX PANEL ---
const PERMANENT_KIOSK_ID = 'inggi-main';
const PERMANENT_TALK_URL = 'https://igorlabs-lgtm.github.io/karakter-3d-angkasa/talk/?kiosk=' + PERMANENT_KIOSK_ID;

const holoOverlay = document.getElementById('holo-overlay');
const qrCanvas = document.getElementById('qr-canvas');
const qrKioskStatus = document.getElementById('qr-kiosk-status');
const btnKioskBlank = document.getElementById('btn-kiosk-blank');
const btnFxTransSfx = document.getElementById('btn-fx-trans-sfx');
const btnFxExprSfx = document.getElementById('btn-fx-expr-sfx');
const btnFxVisual = document.getElementById('btn-fx-visual');
const selFxPreset = document.getElementById('sel-fx-preset');
const slFxVol = document.getElementById('sl-fx-vol');
const valFxVol = document.getElementById('val-fx-vol');

const savedFxCfg = (() => {
  try { return JSON.parse(localStorage.getItem('inggi_fx_cfg') || '{}'); } catch { return {}; }
})();

const fxCfg = {
  transSfx: savedFxCfg.transSfx ?? true,
  exprSfx: savedFxCfg.exprSfx ?? true,
  visualFx: savedFxCfg.visualFx ?? true,
  preset: savedFxCfg.preset || 'hologram',
  volume: typeof savedFxCfg.volume === 'number' ? savedFxCfg.volume : 0.8,
};

const kioskState = {
  blankMode: false,
  isBlankNow: false,
  channel: null,
};

let pendingVisitorText = '';

function saveFxCfg() {
  localStorage.setItem('inggi_fx_cfg', JSON.stringify(fxCfg));
}

function syncFxPanelUI() {
  if (btnFxTransSfx) {
    btnFxTransSfx.textContent = fxCfg.transSfx ? 'Suara Transisi: ON' : 'Suara Transisi: OFF';
    btnFxTransSfx.classList.toggle('active', fxCfg.transSfx);
  }
  if (btnFxExprSfx) {
    btnFxExprSfx.textContent = fxCfg.exprSfx ? 'FX Bicara & Ekspresi: ON' : 'FX Bicara & Ekspresi: OFF';
    btnFxExprSfx.classList.toggle('active', fxCfg.exprSfx);
  }
  if (btnFxVisual) {
    btnFxVisual.textContent = fxCfg.visualFx ? 'Visual FX 3D: ON' : 'Visual FX 3D: OFF';
    btnFxVisual.classList.toggle('active', fxCfg.visualFx);
  }
  if (selFxPreset) selFxPreset.value = fxCfg.preset;
  if (slFxVol) slFxVol.value = String(fxCfg.volume);
  if (valFxVol) valFxVol.textContent = `${Math.round(fxCfg.volume * 100)}%`;
  stage3D.setVisualFxEnabled(fxCfg.visualFx);
  saveFxCfg();
}

function triggerHoloOverlayFlash() {
  if (!holoOverlay || !fxCfg.visualFx) return;
  holoOverlay.classList.remove('active');
  void holoOverlay.offsetWidth;
  holoOverlay.classList.add('active');
}

function materializeInggiHologram() {
  kioskState.isBlankNow = false;
  stage3D.materializeHologram();
  triggerHoloOverlayFlash();
  if (fxCfg.transSfx) playHologramSpawnSfx(fxCfg.preset, fxCfg.volume);
  if (subtitleBox) subtitleBox.classList.remove('hidden');
  if (mediaState.visible && mediaState.items.length > 0 && mediaBoard) {
    mediaBoard.classList.remove('hidden');
  }
  applyBgImageStyle();
  stage3D.setExpression('happy');
  stage3D.setGesture('welcome', 2.8);
}

function dematerializeToBlank() {
  kioskState.isBlankNow = true;
  stage3D.dematerializeHologram();
  triggerHoloOverlayFlash();
  if (fxCfg.transSfx) playHologramDespawnSfx(fxCfg.volume);
  if (subtitleBox) subtitleBox.classList.add('hidden');
  if (mediaBoard) mediaBoard.classList.add('hidden');
  applyBgImageStyle();
  setStatus('LAYAR BLANK (STANDBY) · Menunggu Pengunjung Scan QR Permanen...', '#60a5fa');
}

function setKioskBlankStandby(enableBlank) {
  kioskState.blankMode = Boolean(enableBlank);
  if (btnKioskBlank) {
    btnKioskBlank.textContent = kioskState.blankMode
      ? 'Layar Blank AKTIF (Klik untuk Tampilkan)'
      : 'Mode Layar Blank (Tunggu QR)';
    btnKioskBlank.classList.toggle('active', kioskState.blankMode);
  }
  if (kioskState.blankMode) {
    kioskState.isBlankNow = true;
    stopLiveSession(false);
    stage3D.setStandbyBlank(true);
    if (subtitleBox) subtitleBox.classList.add('hidden');
    if (mediaBoard) mediaBoard.classList.add('hidden');
    applyBgImageStyle();
    if (qrKioskStatus) {
      qrKioskStatus.textContent = 'Layar Blank · Menunggu Scan QR';
      qrKioskStatus.style.color = '#fbbf24';
    }
    setStatus('LAYAR BLANK · Menunggu Pengunjung Scan QR Permanen', '#60a5fa');
  } else {
    materializeInggiHologram();
    if (qrKioskStatus) {
      qrKioskStatus.textContent = 'Inggi Aktif · Siap Menerima Scan QR';
      qrKioskStatus.style.color = '#22c55e';
    }
  }
}

function broadcastInggiReply(text) {
  if (!kioskState.channel || !text) return;
  kioskState.channel.send({
    type: 'broadcast',
    event: 'inggi_reply',
    payload: { text, ts: Date.now() },
  });
}

function initPermanentQrAndRealtime() {
  if (qrCanvas) {
    QRCode.toCanvas(qrCanvas, PERMANENT_TALK_URL, {
      width: 136,
      margin: 1,
      color: { dark: '#0c2340', light: '#ffffff' },
    }).catch(() => {});
  }

  if (!isSupabaseConfigured || !supabase) {
    if (qrKioskStatus) {
      qrKioskStatus.textContent = 'QR Siap (Aktifkan Supabase untuk Sync HP)';
      qrKioskStatus.style.color = '#fbbf24';
    }
    return;
  }

  kioskState.channel = supabase.channel(`inggi-kiosk-${PERMANENT_KIOSK_ID}`, {
    config: { broadcast: { self: false } },
  });

  kioskState.channel
    .on('broadcast', { event: 'visitor_wake' }, () => {
      if (qrKioskStatus) {
        qrKioskStatus.textContent = 'Pengunjung Terhubung via HP ✓';
        qrKioskStatus.style.color = '#22c55e';
      }
      if (kioskState.isBlankNow) {
        materializeInggiHologram();
      } else {
        triggerHoloOverlayFlash();
        if (fxCfg.transSfx) playHologramSpawnSfx(fxCfg.preset, fxCfg.volume);
      }
      showSpeechBubble('Haiii Kakak~! Aku Inggi sudah muncul! Yuk ngobrol dari HP kamu!', 'inggi');
      if (!state.connected && state.apiKey) {
        startLiveSession();
      }
      kioskState.channel.send({
        type: 'broadcast',
        event: 'kiosk_status',
        payload: { message: 'Hologram Inggi Aktif di Proyektor! ✨' },
      });
    })
    .on('broadcast', { event: 'visitor_speak' }, ({ payload }) => {
      const txt = String(payload?.text || '').trim();
      const expr = String(payload?.expression || '').trim();
      if (!txt) return;
      if (kioskState.isBlankNow) materializeInggiHologram();
      showSpeechBubble(txt, 'user');
      if (expr) {
        stage3D.setExpression(expr === 'jumping' ? 'excited' : expr);
        if (expr === 'jumping') stage3D.setGesture('jumping', 2.8);
        if (fxCfg.exprSfx) playExpressionFx(expr, fxCfg.volume);
      }
      if (state.connected && ws && ws.readyState === WebSocket.OPEN) {
        sendRealtimeText(txt);
      } else if (state.apiKey) {
        pendingVisitorText = txt;
        startLiveSession();
      } else {
        showSpeechBubble(`Hai Kakak! Pesanmu: "${txt}" sudah sampai! (Masukkan Gemini API Key di proyektor agar Inggi bersuara)`, 'inggi');
        broadcastInggiReply('Pesanmu sudah sampai di proyektor!');
      }
    })
    .on('broadcast', { event: 'visitor_sleep' }, () => {
      stopLiveSession(false);
      dematerializeToBlank();
      if (qrKioskStatus) {
        qrKioskStatus.textContent = 'Sesi Selesai · Layar Kembali Blank';
        qrKioskStatus.style.color = '#60a5fa';
      }
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED' && qrKioskStatus) {
        qrKioskStatus.textContent = 'QR Permanen Online · Siap Scan ✓';
        qrKioskStatus.style.color = '#22c55e';
      }
    });
}

// Download Ready-to-Print Permanent QR Poster (PNG)
document.getElementById('btn-qr-download')?.addEventListener('click', async () => {
  const poster = document.createElement('canvas');
  poster.width = 900;
  poster.height = 1200;
  const ctx = poster.getContext('2d');

  // Background gradient matching Inggi's theme
  const grad = ctx.createLinearGradient(0, 0, 0, 1200);
  grad.addColorStop(0, '#123160');
  grad.addColorStop(0.55, '#1D4E89');
  grad.addColorStop(1, '#09172E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 900, 1200);

  // Outer Sky Blue border
  ctx.strokeStyle = '#5CB8E4';
  ctx.lineWidth = 14;
  ctx.strokeRect(28, 28, 844, 1144);

  // Orange-Red header pill
  ctx.fillStyle = '#F6922B';
  ctx.beginPath();
  ctx.roundRect(210, 74, 480, 66, 33);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('INGGI 3D AI HOLOGRAM ♥', 450, 118);

  // Main Headline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('SCAN QR UNTUK BICARA', 450, 220);
  ctx.fillStyle = '#7DD3FC';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText('DENGAN INGGI DI PROYEKTOR!', 450, 272);

  // White QR Box
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(170, 325, 560, 560, 36);
  ctx.fill();
  ctx.strokeStyle = '#F6922B';
  ctx.lineWidth = 8;
  ctx.stroke();

  const qrTmp = document.createElement('canvas');
  await QRCode.toCanvas(qrTmp, PERMANENT_TALK_URL, {
    width: 500,
    margin: 1,
    color: { dark: '#0c2340', light: '#ffffff' },
  });
  ctx.drawImage(qrTmp, 200, 355, 500, 500);

  // Footer instructions
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('1. Scan QR pakai kamera HP kamu', 450, 965);
  ctx.fillText('2. Inggi Hologram otomatis muncul!', 450, 1015);
  ctx.fillText('3. Ketuk tombol 🎤 lalu bicara langsung', 450, 1065);

  ctx.fillStyle = '#93C5FD';
  ctx.font = '20px monospace';
  ctx.fillText('TEMPLATE QR PERMANEN · ' + PERMANENT_KIOSK_ID.toUpperCase(), 450, 1130);

  const link = document.createElement('a');
  link.download = 'Template-QR-Permanen-Inggi-Hologram.png';
  link.href = poster.toDataURL('image/png');
  link.click();
  setStatus('Poster Template QR Permanen (PNG) berhasil diunduh ✓', '#22c55e');
});

document.getElementById('btn-qr-copy')?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(PERMANENT_TALK_URL);
    setStatus('Link HP Pengunjung disalin ke clipboard ✓', '#22c55e');
  } catch {
    setStatus(PERMANENT_TALK_URL, '#38bdf8');
  }
});

document.getElementById('btn-qr-open')?.addEventListener('click', () => {
  window.open(PERMANENT_TALK_URL, '_blank', 'noopener');
});

btnKioskBlank?.addEventListener('click', () => setKioskBlankStandby(!kioskState.blankMode));

// Sound Transition & FX Panel Listeners
btnFxTransSfx?.addEventListener('click', () => { fxCfg.transSfx = !fxCfg.transSfx; syncFxPanelUI(); });
btnFxExprSfx?.addEventListener('click', () => { fxCfg.exprSfx = !fxCfg.exprSfx; syncFxPanelUI(); });
btnFxVisual?.addEventListener('click', () => { fxCfg.visualFx = !fxCfg.visualFx; syncFxPanelUI(); });
selFxPreset?.addEventListener('change', (e) => { fxCfg.preset = e.target.value; syncFxPanelUI(); });
slFxVol?.addEventListener('input', (e) => { fxCfg.volume = parseFloat(e.target.value); syncFxPanelUI(); });

document.getElementById('btn-test-holo-in')?.addEventListener('click', () => {
  kioskState.blankMode = false;
  if (btnKioskBlank) {
    btnKioskBlank.textContent = 'Mode Layar Blank (Tunggu QR)';
    btnKioskBlank.classList.remove('active');
  }
  materializeInggiHologram();
  showSpeechBubble('Taraaa~! Inggi Hologram muncul dengan efek cahaya dan suara! ✨', 'inggi');
});

document.getElementById('btn-test-holo-out')?.addEventListener('click', () => {
  dematerializeToBlank();
});

document.getElementById('btn-test-fx-speak')?.addEventListener('click', () => {
  if (fxCfg.exprSfx) playSpeakStartFx(fxCfg.volume);
  stage3D.triggerExpressionFx('speak');
});

document.getElementById('btn-test-fx-expr')?.addEventListener('click', () => {
  const exprs = ['happy', 'celebrate', 'surprised', 'wink', 'laughing'];
  const pick = exprs[Math.floor(Math.random() * exprs.length)];
  stage3D.setExpression(pick);
  stage3D.setGesture(pick === 'celebrate' ? 'jumping' : 'welcome', 2.4);
  if (fxCfg.exprSfx) playExpressionFx(pick, fxCfg.volume);
  stage3D.triggerExpressionFx(pick);
  showSpeechBubble(`Yeayy~! Efek ekspresi "${pick}" aktif! ✨`, 'inggi');
});

// Also play FX when operator clicks manual pose buttons
document.querySelectorAll('.pose-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const p = btn.dataset.pose || 'happy';
    if (fxCfg.exprSfx) playExpressionFx(p, fxCfg.volume);
  });
});

// 4-Way Wide Arena Walking, 360° Spin, Acrobatic Salto & Natural 3D Rocks Toggle
let autoWalkOn = true;
let rocks3dOn = true;
const btnAutoWalk = document.getElementById('btn-auto-walk');
const btnRocks3d = document.getElementById('btn-rocks-3d');
btnAutoWalk?.addEventListener('click', () => {
  autoWalkOn = !autoWalkOn;
  stage3D.setAutoWalk(autoWalkOn);
  btnAutoWalk.textContent = autoWalkOn ? 'Auto-Jalan: ON' : 'Auto-Jalan: OFF';
  btnAutoWalk.classList.toggle('active', autoWalkOn);
});
btnRocks3d?.addEventListener('click', () => {
  rocks3dOn = !rocks3dOn;
  stage3D.setRocksVisible(rocks3dOn);
  btnRocks3d.textContent = rocks3dOn ? '🪨 Batu 3D: ON' : '🪨 Batu 3D: OFF';
  btnRocks3d.classList.toggle('active', rocks3dOn);
});
document.querySelectorAll('.move-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dir = btn.dataset.move;
    if (dir) stage3D.moveStep(dir);
  });
});
document.getElementById('btn-spin-360')?.addEventListener('click', () => {
  stage3D.triggerSpin();
  if (fxCfg.exprSfx) playExpressionFx('celebrate', fxCfg.volume);
});
document.getElementById('btn-salto')?.addEventListener('click', () => {
  stage3D.triggerSalto();
  if (fxCfg.exprSfx) playExpressionFx('jumping', fxCfg.volume);
});
window.addEventListener('keydown', (e) => {
  if (gameModeOn) return;
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  if (e.key === 'ArrowUp') { e.preventDefault(); stage3D.moveStep('forward'); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); stage3D.moveStep('backward'); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); stage3D.moveStep('left'); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); stage3D.moveStep('right'); }
  else if (e.key === 'r' || e.key === 'R') {
    stage3D.triggerSpin();
    if (fxCfg.exprSfx) playExpressionFx('celebrate', fxCfg.volume);
  } else if (e.key === 's' || e.key === 'S') {
    stage3D.triggerSalto();
    if (fxCfg.exprSfx) playExpressionFx('jumping', fxCfg.volume);
  }
});

syncFxPanelUI();
initPermanentQrAndRealtime();

// --- VISITOR MEMORY (SUPABASE), INTERACTIVE QUIZ, AUTO-SLIDE PRESENTATION & STORYTELLING ---
const quizPill = document.getElementById('quiz-pill');
const quizPillText = document.getElementById('quiz-pill-text');
const memoryDbStatus = document.getElementById('memory-db-status');
const visitorMemoryList = document.getElementById('visitor-memory-list');
const inpVisitorName = document.getElementById('inp-visitor-name');
const inpVisitorTopic = document.getElementById('inp-visitor-topic');

const memoryState = {
  visitors: [],
  activeVisitorName: localStorage.getItem('inggi_active_visitor') || '',
  mode: 'chat', // 'chat' | 'presentation' | 'quiz' | 'storytelling'
  quizScore: 0,
};
if (inpVisitorName && memoryState.activeVisitorName) {
  inpVisitorName.value = memoryState.activeVisitorName;
}

function buildDynamicSystemPrompt() {
  let prompt = (state.personaPrompt || PRESETS.inggi.prompt)
    .replace(/Panggil fungsi set_angkasa_expression[^!.]*[!.]?/gi, '')
    .trim();

  if (memoryState.visitors.length > 0) {
    const summary = memoryState.visitors
      .slice(0, 8)
      .map((v) => `${v.visitor_name}${v.favorite_topic ? ` (suka ${v.favorite_topic})` : ''}${v.quiz_score ? ` [skor kuis: ${v.quiz_score}]` : ''}`)
      .join('; ');
    prompt += `\n\n[MEMORI PENGUNJUNG SUPABASE]: Kamu mengingat pengunjung-pengunjung ini: ${summary}.`;
  }
  if (memoryState.activeVisitorName) {
    prompt += ` Pengunjung yang sedang berbicara sekarang bernama "${memoryState.activeVisitorName}" — sapa akrab dengan namanya!`;
  }
  prompt += ' Jika pengunjung menyebutkan nama atau kesukaannya, selalu panggil tool remember_visitor agar kamu mengingatnya selamanya!';

  const activeVoiceStyle = VOICE_STYLES[state.voiceStyle];
  if (activeVoiceStyle?.kidPrompt) {
    prompt += `\n\n[${activeVoiceStyle.kidPrompt}]`;
  }

  if (mediaState.items.length > 0) {
    const slides = mediaState.items
      .map((it, idx) => `${idx + 1}. "${it.title}"${it.description ? ` — ${it.description}` : ''}`)
      .join('\n');
    prompt += `\n\n[MATERI GAMBAR PRESENTASI — OTOMATIS TAMPIL SESUAI TOPIK]:\n${slides}\n` +
      'ATURAN MENJELASKAN GAMBAR: Fokus jelaskan HANYA SATU gambar/burung yang sedang dibahas sesuai fakta gambarnya (2-3 kalimat jelas & menarik). ' +
      'JANGAN menyebutkan nama burung lain dulu saat menjelaskan satu gambar agar slide tidak berpindah terlalu cepat! ' +
      'Setelah selesai menjelaskan gambar itu, SELALU akhiri dengan menanyakan kepada pengunjung apakah ingin lanjut ke gambar berikutnya (contoh: "Gimana Kak, seru kan? Mau lanjut ke gambar berikutnya nggak?"). ' +
      'Tunggu jawaban pengunjung — baru jelaskan gambar berikutnya kalau pengunjung bilang lanjut/iya!';
  }

  if (knowledgeState.docs.length > 0) {
    const docsFull = knowledgeState.docs
      .slice(0, 12)
      .map((d, i) => `${i + 1}. ${d.title}: ${String(d.content || '').replace(/\s+/g, ' ').slice(0, 420)}`)
      .join('\n');
    prompt += `\n\n[FAKTA MATERI DATABASE SUPABASE — GUNAKAN LANGSUNG SAAT MENJAWAB]:\n${docsFull}`;
  }

  prompt += '\n\n[ATURAN WAJIB]: Jawab HANYA SATU KALI dalam 2-3 kalimat ringkas yang ceria, JANGAN PERNAH mengulang atau menjelaskan dua kali dalam satu giliran.';

  if (memoryState.mode === 'presentation') {
    prompt += '\n\n[MODE AKTIF: PRESENTASI PAMERAN]: Kamu adalah presenter cilik ceria! Jelaskan SATU slide gambar sesuai urutan per giliran (2-3 kalimat sesuai gambar yang tampil), lalu SELALU tanyakan kepada pengunjung apakah ingin lanjut ke gambar berikutnya sebelum pindah slide!';
  } else if (memoryState.mode === 'quiz') {
    prompt += '\n\n[MODE AKTIF: KUIS INTERAKTIF]: Kamu adalah host kuis ceria! Berikan 1 pertanyaan kuis seru dari materi Burung Purba atau pengetahuan umum. Saat pengunjung menjawab, panggil update_quiz_score secara diam-diam dan beri 10 poin jika benar!';
  } else if (memoryState.mode === 'storytelling') {
    prompt += '\n\n[MODE AKTIF: STORYTELLING / DONGENG INTERAKTIF]: Ceritakan kisah petualangan seru bertahap (2-3 kalimat lalu ajak pengunjung memilih kelanjutan cerita!), boleh sebutkan nama burung purba agar gambarnya ikut muncul di layar!';
  }

  return prompt;
}

function buildModeOpeningPrompt() {
  const nameTag = memoryState.activeVisitorName ? ` Sapa khusus Kak ${memoryState.activeVisitorName}!` : '';
  if (memoryState.mode === 'presentation') {
    const firstTitle = mediaState.items[0]?.title || 'Burung Purba';
    return `Mulai Mode Presentasi Pameran!${nameTag} Langsung jelaskan materi pertama "${firstTitle}" dalam 2-3 kalimat ceria (HANYA SATU KALI)!`;
  }
  if (memoryState.mode === 'quiz') {
    return `Mulai Mode Kuis Interaktif!${nameTag} Ajak pengunjung main kuis seru dan langsung berikan pertanyaan kuis nomor 1!`;
  }
  if (memoryState.mode === 'storytelling') {
    return `Mulai Mode Dongeng Interaktif!${nameTag} Mulai cerita petualangan seru dalam 2-3 kalimat lalu tanyakan pilihan kepada pengunjung!`;
  }
  return `Sapa pengguna dengan ceria, centil, dan lucu sebagai ${state.personaName} dalam 1-2 kalimat singkat!${nameTag}`;
}

function handleAiShowMaterialSlide(slideNumber, query) {
  if (!mediaState.items.length) {
    return { status: 'no_slides', message: 'Belum ada materi gambar di database.' };
  }
  let targetIdx = -1;
  if (typeof slideNumber === 'number' && slideNumber >= 1 && slideNumber <= mediaState.items.length) {
    targetIdx = Math.floor(slideNumber) - 1;
  } else if (query) {
    const q = String(query).toLowerCase();
    targetIdx = mediaState.items.findIndex(
      (it) => String(it.title || '').toLowerCase().includes(q) || String(it.description || '').toLowerCase().includes(q)
    );
  }
  if (targetIdx < 0) targetIdx = (mediaState.index + 1) % mediaState.items.length;

  // Open full-stage Spotlight Presentation covering Inggi clearly while she explains;
  // it will smoothly fade out back to Inggi 3D once she finishes speaking!
  openSpotlightPresentation(targetIdx);
  stage3D.setExpression('excited');
  stage3D.setGesture('pointing', 3.4);
  if (fxCfg.exprSfx) playExpressionFx('happy', fxCfg.volume);
  const item = mediaState.items[targetIdx];
  return {
    status: 'shown_in_spotlight',
    slide_number: targetIdx + 1,
    total_slides: mediaState.items.length,
    title: item.title,
    description: item.description || '',
  };
}

async function handleAiRememberVisitor(visitorName, favoriteTopic = '', notes = '') {
  const name = String(visitorName || '').trim();
  if (!name) return { status: 'ignored' };
  memoryState.activeVisitorName = name;
  localStorage.setItem('inggi_active_visitor', name);
  if (inpVisitorName) inpVisitorName.value = name;
  let rememberErr = null;
  if (isSupabaseConfigured) {
    const { error } = await upsertVisitorMemory({ visitor_name: name, favorite_topic: favoriteTopic, notes });
    if (error) rememberErr = error;
    await loadVisitorMemories();
  } else {
    const exists = memoryState.visitors.find((v) => v.visitor_name.toLowerCase() === name.toLowerCase());
    if (exists) {
      if (favoriteTopic) exists.favorite_topic = favoriteTopic;
      if (notes) exists.notes = notes;
    } else {
      memoryState.visitors.unshift({ id: 'local-' + Date.now(), visitor_name: name, favorite_topic: favoriteTopic, notes, quiz_score: 0, visits_count: 1 });
    }
    renderVisitorMemories();
  }
  const rememberWhy = rememberErr ? explainSupabaseError(rememberErr, 'visitor_memories') : null;
  if (rememberWhy) console.error('[supabase] upsertVisitorMemory gagal:', rememberErr);
  setStatus(
    rememberWhy
      ? `Inggi mengingat "${name}" sesi ini saja — Supabase menolak: ${rememberWhy}`
      : `Inggi mengingat "${name}" di Database ✓`,
    rememberWhy ? '#f87171' : '#22c55e'
  );
  return { status: 'remembered', visitor_name: name };
}

async function handleAiUpdateQuizScore(visitorName, points = 10, isCorrect = true) {
  const name = String(visitorName || memoryState.activeVisitorName || 'Tamu').trim();
  const delta = isCorrect ? Math.max(1, Number(points) || 10) : 0;
  memoryState.quizScore += delta;
  if (quizPill && quizPillText) {
    quizPill.classList.remove('hidden');
    quizPillText.textContent = `🏆 Kuis (${name}) · Skor: ${memoryState.quizScore}`;
  }
  if (isCorrect) {
    stage3D.setExpression('excited');
    stage3D.setGesture('celebrate', 3.0);
    stage3D.triggerSpin();
    if (fxCfg.exprSfx) playExpressionFx('celebrate', fxCfg.volume);
    if (isSupabaseConfigured) {
      await upsertVisitorMemory({ visitor_name: name, score_delta: delta });
      await loadVisitorMemories();
    }
  } else {
    stage3D.setExpression('curious');
    if (fxCfg.exprSfx) playExpressionFx('thinking', fxCfg.volume);
  }
  return { status: 'ok', visitor_name: name, total_score: memoryState.quizScore, is_correct: Boolean(isCorrect) };
}

function renderVisitorMemories() {
  if (!visitorMemoryList) return;
  visitorMemoryList.innerHTML = '';
  if (!memoryState.visitors.length) {
    visitorMemoryList.innerHTML = '<span style="font-size:11px;color:var(--muted);">Belum ada memori pengunjung. Sebutkan namamu saat bicara dengan Inggi atau input manual di atas!</span>';
    return;
  }
  memoryState.visitors.slice(0, 12).forEach((v) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = memoryState.activeVisitorName.toLowerCase() === v.visitor_name.toLowerCase() ? 'active' : '';
    chip.style.fontSize = '11px';
    chip.textContent = `👤 ${v.visitor_name}${v.favorite_topic ? ` · ${v.favorite_topic}` : ''}${v.quiz_score ? ` · 🏆${v.quiz_score}` : ''}`;
    chip.title = 'Klik untuk aktifkan pengunjung ini';
    chip.addEventListener('click', () => {
      memoryState.activeVisitorName = v.visitor_name;
      memoryState.quizScore = v.quiz_score || 0;
      localStorage.setItem('inggi_active_visitor', v.visitor_name);
      if (inpVisitorName) inpVisitorName.value = v.visitor_name;
      if (inpVisitorTopic) inpVisitorTopic.value = v.favorite_topic || '';
      renderVisitorMemories();
      setStatus(`Pengunjung aktif: ${v.visitor_name} ✓`, '#38bdf8');
    });
    visitorMemoryList.appendChild(chip);
  });
}

async function loadVisitorMemories() {
  let dbFailed = false;
  if (isSupabaseConfigured) {
    const { data, error } = await fetchVisitorMemories(20);
    if (error) {
      dbFailed = true;
      const why = explainSupabaseError(error, 'visitor_memories');
      console.error('[supabase] fetchVisitorMemories gagal:', error);
      if (memoryDbStatus) {
        memoryDbStatus.textContent = `Supabase GAGAL: ${why}`;
        memoryDbStatus.style.color = '#f87171';
      }
      setStatus(`Memori pengunjung Supabase gagal dimuat — memakai memori sesi lokal. ${why}`, '#f87171');
    } else if (Array.isArray(data)) {
      memoryState.visitors = data;
      if (memoryDbStatus) {
        memoryDbStatus.textContent = `Supabase Memori Aktif · ${data.length} pengunjung diingat`;
        memoryDbStatus.style.color = '#22c55e';
      }
      renderVisitorMemories();
      return;
    }
  }
  if (memoryDbStatus && !dbFailed) {
    memoryDbStatus.textContent = `Memori Sesi Lokal · ${memoryState.visitors.length} pengunjung`;
    memoryDbStatus.style.color = '#fbbf24';
  }
  renderVisitorMemories();
}

function setInteractiveMode(mode, triggerNow = false) {
  memoryState.mode = mode;
  document.querySelectorAll('.imode-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.imode === mode);
  });
  if (quizPill) {
    quizPill.classList.toggle('hidden', mode !== 'quiz');
    if (mode === 'quiz' && quizPillText) {
      quizPillText.textContent = `🏆 Mode Kuis (${memoryState.activeVisitorName || 'Tamu'}) · Skor: ${memoryState.quizScore}`;
    }
  }
  if (triggerNow) {
    if (state.connected && ws && ws.readyState === WebSocket.OPEN) {
      sendRealtimeText(buildModeOpeningPrompt());
    } else if (state.apiKey) {
      startLiveSession();
    } else {
      setStatus('Mode dipilih! Masukkan Gemini API Key lalu klik Mulai Sesi Mic.', '#fbbf24');
    }
  }
}

document.querySelectorAll('.imode-btn').forEach((btn) => {
  btn.addEventListener('click', () => setInteractiveMode(btn.dataset.imode || 'chat', false));
});
document.getElementById('btn-start-imode-now')?.addEventListener('click', () => {
  setInteractiveMode(memoryState.mode, true);
});
document.getElementById('btn-save-visitor')?.addEventListener('click', async () => {
  const name = (inpVisitorName?.value || '').trim();
  const topic = (inpVisitorTopic?.value || '').trim();
  if (!name) return;
  await handleAiRememberVisitor(name, topic, 'Input manual operator');
});
document.getElementById('btn-reload-memory')?.addEventListener('click', () => loadVisitorMemories());

// Also accept visitorName & interactive mode sent from visitor QR phone (/talk/)
if (kioskState.channel) {
  kioskState.channel.on('broadcast', { event: 'visitor_mode' }, async ({ payload }) => {
    if (payload?.visitorName) {
      await handleAiRememberVisitor(payload.visitorName, '', 'Scan QR HP');
    }
    if (payload?.mode) {
      if (kioskState.isBlankNow) materializeInggiHologram();
      setInteractiveMode(payload.mode, true);
    }
  });
}

loadVisitorMemories();

// --- KNOWLEDGE BASE DOCUMENTS (SUPABASE + UPLOAD TXT/MD + AI AUTO-MATCH REALISTIC IMAGE) ---
const kbDbStatus = document.getElementById('kb-db-status');
const kbDocList = document.getElementById('kb-doc-list');
const inpKbTitle = document.getElementById('inp-kb-title');
const inpKbTags = document.getElementById('inp-kb-tags');
const inpKbLinkImg = document.getElementById('inp-kb-link-img');
const inpKbContent = document.getElementById('inp-kb-content');
const inpKbFile = document.getElementById('inp-kb-file');

const knowledgeState = {
  docs: [],
};

function scoreTextMatch(text, tokens) {
  const hay = String(text || '').toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (tok.length < 2) continue;
    if (hay.includes(tok)) score += tok.length >= 5 ? 3 : 1;
  }
  return score;
}

function handleAiSearchKnowledgeBase(query) {
  const q = String(query || '').trim().toLowerCase();
  const tokens = q.split(/[\s,.;:!?/()-]+/).filter(Boolean);

  // Rank matching documents from Supabase Knowledge Base
  const rankedDocs = knowledgeState.docs
    .map((doc) => ({
      doc,
      score:
        scoreTextMatch(doc.title, tokens) * 3 +
        scoreTextMatch(doc.tags, tokens) * 3 +
        scoreTextMatch(doc.content, tokens),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const topDocs = (rankedDocs.length ? rankedDocs.slice(0, 2).map((x) => x.doc) : knowledgeState.docs.slice(0, 2));

  // Automatically match and display the best realistic image in #media-board!
  let matchedSlide = null;
  const imgSearchQuery = topDocs[0]?.linked_image_title || q;
  if (mediaState.items.length > 0) {
    const imgTokens = String(imgSearchQuery).toLowerCase().split(/[\s,.;:!?/()-]+/).filter(Boolean);
    let bestIdx = -1;
    let bestScore = 0;
    mediaState.items.forEach((it, idx) => {
      const sc =
        scoreTextMatch(it.title, imgTokens) * 4 +
        scoreTextMatch(it.tags, imgTokens) * 3 +
        scoreTextMatch(it.description, imgTokens) +
        scoreTextMatch(it.title, tokens) * 3 +
        scoreTextMatch(it.tags, tokens) * 2;
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) {
      matchedSlide = handleAiShowMaterialSlide(bestIdx + 1, '');
    }
  }

  return {
    status: topDocs.length ? 'found' : 'empty',
    query,
    matched_image: matchedSlide,
    documents: topDocs.map((d) => ({
      title: d.title,
      tags: d.tags,
      content: d.content,
    })),
  };
}

function renderKnowledgeDocs() {
  if (!kbDocList) return;
  kbDocList.innerHTML = '';
  if (!knowledgeState.docs.length) {
    kbDocList.innerHTML = '<span style="font-size:11px;color:var(--muted);">Belum ada dokumen materi. Upload file .txt/.md atau ketik teks lalu klik "Simpan Dokumen ke Database".</span>';
    return;
  }
  knowledgeState.docs.forEach((doc) => {
    const wrap = document.createElement('div');
    wrap.className = 'row';
    wrap.style.cssText = 'gap:4px;background:#0b111e;border:1px solid var(--border);border-radius:9px;padding:4px 8px;';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = 'border:none;background:transparent;padding:2px 4px;font-size:11px;';
    btn.textContent = `📄 ${doc.title}`;
    btn.title = doc.content;
    btn.addEventListener('click', () => {
      // Preview document & auto-show its linked realistic image in full-stage Spotlight!
      handleAiSearchKnowledgeBase(doc.linked_image_title || doc.title);
      showSpeechBubble(`${doc.title}: ${doc.content.slice(0, 140)}${doc.content.length > 140 ? '...' : ''}`, 'inggi');
      if (state.connected && ws && ws.readyState === WebSocket.OPEN) {
        sendRealtimeText(
          `Gambar materi "${doc.title}" sudah tampil di layar presentasi utama! ` +
          `Ringkas & jelaskan fakta ini dalam 2-3 kalimat ceria (HANYA SATU KALI, tanpa memanggil tool lagi): ${doc.content.slice(0, 600)}`
        );
      }
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = '✕';
    del.style.cssText = 'padding:2px 6px;font-size:10px;background:rgba(223,66,59,0.8);border:none;';
    del.title = 'Hapus dokumen dari database';
    del.addEventListener('click', async () => {
      if (isSupabaseConfigured && doc.id && !String(doc.id).startsWith('local-')) {
        await deleteKnowledgeDocument(doc.id);
      }
      knowledgeState.docs = knowledgeState.docs.filter((x) => x.id !== doc.id);
      renderKnowledgeDocs();
      if (kbDbStatus) kbDbStatus.textContent = `${knowledgeState.docs.length} dokumen materi tersimpan`;
    });
    wrap.appendChild(btn);
    wrap.appendChild(del);
    kbDocList.appendChild(wrap);
  });
}

async function loadKnowledgeDocuments() {
  if (kbDbStatus) kbDbStatus.textContent = 'Memuat dokumen dari database...';
  let dbFailed = false;
  if (isSupabaseConfigured) {
    const { data, error } = await fetchKnowledgeDocuments(50);
    if (error) {
      dbFailed = true;
      const why = explainSupabaseError(error, 'knowledge_documents');
      console.error('[supabase] fetchKnowledgeDocuments gagal:', error);
      if (kbDbStatus) {
        kbDbStatus.textContent = `Supabase GAGAL: ${why}`;
        kbDbStatus.style.color = '#f87171';
      }
      setStatus(`Knowledge Base Supabase gagal dimuat — AI hanya punya dokumen lokal. ${why}`, '#f87171');
    } else if (Array.isArray(data)) {
      knowledgeState.docs = data;
      if (kbDbStatus) {
        kbDbStatus.textContent = `Supabase Knowledge Base Aktif · ${data.length} dokumen siap dibaca AI`;
        kbDbStatus.style.color = '#22c55e';
      }
      renderKnowledgeDocs();
      return;
    }
  }
  if (kbDbStatus && !dbFailed) {
    kbDbStatus.textContent = `Dokumen Lokal · ${knowledgeState.docs.length} dokumen`;
    kbDbStatus.style.color = '#fbbf24';
  }
  renderKnowledgeDocs();
}

document.getElementById('btn-kb-pick-file')?.addEventListener('click', () => inpKbFile?.click());
inpKbFile?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const txt = await file.text();
    if (inpKbContent) inpKbContent.value = txt.slice(0, 8000);
    if (inpKbTitle && !inpKbTitle.value.trim()) {
      inpKbTitle.value = file.name.replace(/\.[^.]+$/, '');
    }
    setStatus(`Dokumen "${file.name}" terbaca — klik "Simpan Dokumen ke Database" ✓`, '#38bdf8');
  } catch {
    setStatus('Gagal membaca file dokumen', '#f87171');
  }
  e.target.value = '';
});

document.getElementById('btn-kb-save')?.addEventListener('click', async () => {
  const title = (inpKbTitle?.value || '').trim();
  const content = (inpKbContent?.value || '').trim();
  const tags = (inpKbTags?.value || '').trim();
  const linked_image_title = (inpKbLinkImg?.value || '').trim();
  if (!title || !content) {
    setStatus('Isi judul & konten dokumen terlebih dahulu!', '#fbbf24');
    return;
  }
  let saved = null;
  let saveErr = null;
  if (isSupabaseConfigured) {
    const { data, error } = await saveKnowledgeDocument({ title, content, tags, linked_image_title, source_type: 'manual' });
    if (!error && data) saved = data;
    else saveErr = error || new Error('Supabase tidak mengembalikan baris.');
  }
  if (!saved) {
    saved = { id: 'local-' + Date.now(), title, content, tags, linked_image_title };
  }
  knowledgeState.docs.push(saved);
  if (inpKbTitle) inpKbTitle.value = '';
  if (inpKbTags) inpKbTags.value = '';
  if (inpKbLinkImg) inpKbLinkImg.value = '';
  if (inpKbContent) inpKbContent.value = '';
  renderKnowledgeDocs();
  const kbSaveWhy = saveErr ? explainSupabaseError(saveErr, 'knowledge_documents') : null;
  if (kbSaveWhy) console.error('[supabase] saveKnowledgeDocument gagal:', saveErr);
  if (kbDbStatus) {
    kbDbStatus.textContent = kbSaveWhy
      ? `Supabase GAGAL simpan: ${kbSaveWhy}`
      : `Supabase Knowledge Base Aktif · ${knowledgeState.docs.length} dokumen siap dibaca AI`;
    kbDbStatus.style.color = kbSaveWhy ? '#f87171' : '#22c55e';
  }
  setStatus(
    kbSaveWhy
      ? `Dokumen "${title}" HANYA tersimpan lokal — Inggi belum bisa membacanya dari DB. ${kbSaveWhy}`
      : `Dokumen "${title}" tersimpan ke Database & siap dibaca Inggi ✓`,
    kbSaveWhy ? '#f87171' : '#22c55e'
  );
});

document.getElementById('btn-kb-reload')?.addEventListener('click', () => loadKnowledgeDocuments());

loadKnowledgeDocuments();

// --- STAGE BACKGROUND MANAGER (JPG / PNG / WEBP + SUPABASE SAVED GALLERY) ---
const stageBgImgEl = document.getElementById('stage-bg-img');
const bgImgInput = document.getElementById('bg-img-input');
const bgImgControls = document.getElementById('bg-img-controls');
const btnSaveBgImgDb = document.getElementById('btn-save-bg-img-db');
const btnBgImgVis = document.getElementById('btn-bg-img-vis');
const btnBgImgFit = document.getElementById('btn-bg-img-fit');
const btnBgImgClear = document.getElementById('btn-bg-img-clear');
const bgSavedList = document.getElementById('bg-saved-list');

const bgImgState = {
  items: [],
  activeId: null,
  currentUrl: '',
  currentName: '',
  visible: true,
  fit: 'cover',
  zoom: 1.0,
  x: 0,
  y: 0,
  opacity: 1.0,
};

function applyBgImageStyle() {
  if (!stageBgImgEl) return;
  const show = Boolean(bgImgState.currentUrl) && bgImgState.visible && !kioskState.isBlankNow;
  stageBgImgEl.classList.toggle('hidden', !show);
  if (bgImgState.currentUrl && stageBgImgEl.src !== bgImgState.currentUrl) {
    stageBgImgEl.src = bgImgState.currentUrl;
  }
  stageBgImgEl.style.objectFit = bgImgState.fit;
  stageBgImgEl.style.opacity = String(bgImgState.opacity);
  stageBgImgEl.style.transform = `translate(${bgImgState.x}%, ${bgImgState.y}%) scale(${bgImgState.zoom})`;

  const hasImg = Boolean(bgImgState.currentUrl);
  bgImgControls?.classList.toggle('hidden', !hasImg);
  btnSaveBgImgDb?.classList.toggle('hidden', !hasImg);
  btnBgImgVis?.classList.toggle('hidden', !hasImg);
  btnBgImgFit?.classList.toggle('hidden', !hasImg);
  btnBgImgClear?.classList.toggle('hidden', !hasImg);
  if (btnBgImgVis) btnBgImgVis.textContent = bgImgState.visible ? 'BG Gambar: Tampil' : 'BG Gambar: Sembunyi';
  if (btnBgImgFit) btnBgImgFit.textContent = bgImgState.fit === 'cover' ? 'Fit: Cover' : 'Fit: Contain';

  const vz = document.getElementById('val-bgi-zoom');
  const vx = document.getElementById('val-bgi-x');
  const vy = document.getElementById('val-bgi-y');
  const vo = document.getElementById('val-bgi-op');
  if (vz) vz.textContent = `${bgImgState.zoom.toFixed(2)}×`;
  if (vx) vx.textContent = `${bgImgState.x}%`;
  if (vy) vy.textContent = `${bgImgState.y}%`;
  if (vo) vo.textContent = `${Math.round(bgImgState.opacity * 100)}%`;

  const slz = document.getElementById('sl-bgi-zoom');
  const slx = document.getElementById('sl-bgi-x');
  const sly = document.getElementById('sl-bgi-y');
  const slo = document.getElementById('sl-bgi-op');
  if (slz) slz.value = String(bgImgState.zoom);
  if (slx) slx.value = String(bgImgState.x);
  if (sly) sly.value = String(bgImgState.y);
  if (slo) slo.value = String(bgImgState.opacity);
}

function renderSavedBgList() {
  if (!bgSavedList) return;
  bgSavedList.innerHTML = '';
  if (!bgImgState.items.length) {
    bgSavedList.innerHTML = '<span style="font-size:11px;color:var(--muted);">Belum ada background tersimpan. Klik "Import BG Gambar (.JPG/.PNG)" lalu "Simpan BG ke DB"!</span>';
    return;
  }
  bgImgState.items.forEach((item) => {
    const el = document.createElement('div');
    el.className = 'media-thumb' + (item.id === bgImgState.activeId ? ' active' : '');
    el.innerHTML = `<img src="${item.asset_url}" alt="" /><div class="media-thumb-cap"></div><button type="button" class="media-thumb-del" title="Hapus Background">✕</button>`;
    el.querySelector('.media-thumb-cap').textContent = item.name || 'Background';
    el.addEventListener('click', async (ev) => {
      if (ev.target.classList.contains('media-thumb-del')) return;
      bgImgState.activeId = item.id;
      bgImgState.currentUrl = item.asset_url;
      bgImgState.currentName = item.name || 'Background';
      bgImgState.visible = true;
      const st = item.settings || {};
      bgImgState.zoom = Number(st.zoom ?? 1.0);
      bgImgState.x = Number(st.x ?? 0);
      bgImgState.y = Number(st.y ?? 0);
      bgImgState.opacity = Number(st.opacity ?? 1.0);
      bgImgState.fit = st.fit === 'contain' ? 'contain' : 'cover';
      applyBgImageStyle();
      renderSavedBgList();
      if (isSupabaseConfigured && item.id && !String(item.id).startsWith('local-')) {
        await setActiveStageBackground(item.id);
      }
      setStatus(`Background "${bgImgState.currentName}" aktif ✓`, '#22c55e');
    });
    el.querySelector('.media-thumb-del').addEventListener('click', async (ev) => {
      ev.stopPropagation();
      if (isSupabaseConfigured && item.id && !String(item.id).startsWith('local-')) {
        await deleteStageBackground(item.id);
      }
      bgImgState.items = bgImgState.items.filter((x) => x.id !== item.id);
      try { localStorage.setItem('inggi_saved_bgs', JSON.stringify(bgImgState.items)); } catch {}
      if (bgImgState.activeId === item.id) {
        bgImgState.activeId = null;
        bgImgState.currentUrl = '';
        applyBgImageStyle();
      }
      renderSavedBgList();
    });
    bgSavedList.appendChild(el);
  });
}

async function loadSavedStageBackgrounds() {
  if (isSupabaseConfigured) {
    const { data, error } = await fetchStageBackgrounds(30);
    if (error) {
      const why = explainSupabaseError(error, 'stage_backgrounds');
      console.error('[supabase] fetchStageBackgrounds gagal:', error);
      setStatus(`Background Supabase gagal dimuat — memakai galeri lokal. ${why}`, '#f87171');
    } else if (Array.isArray(data)) {
      bgImgState.items = data.filter((d) => d.bg_type === 'image');
      try { localStorage.setItem('inggi_saved_bgs', JSON.stringify(bgImgState.items)); } catch {}
      const active = bgImgState.items.find((d) => d.is_active);
      if (active) {
        bgImgState.activeId = active.id;
        bgImgState.currentUrl = active.asset_url;
        bgImgState.currentName = active.name;
        bgImgState.visible = true;
        const st = active.settings || {};
        bgImgState.zoom = Number(st.zoom ?? 1.0);
        bgImgState.x = Number(st.x ?? 0);
        bgImgState.y = Number(st.y ?? 0);
        bgImgState.opacity = Number(st.opacity ?? 1.0);
        bgImgState.fit = st.fit === 'contain' ? 'contain' : 'cover';
      }
      applyBgImageStyle();
      renderSavedBgList();
      return;
    }
  }
  try {
    bgImgState.items = JSON.parse(localStorage.getItem('inggi_saved_bgs') || '[]');
  } catch { bgImgState.items = []; }
  applyBgImageStyle();
  renderSavedBgList();
}

document.getElementById('btn-import-bg-img')?.addEventListener('click', () => bgImgInput?.click());
bgImgInput?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await compressImageFileToDataUrl(file);
    bgImgState.currentUrl = dataUrl;
    bgImgState.currentName = file.name.replace(/\.[^.]+$/, '') || 'Background Inggi';
    bgImgState.activeId = null;
    bgImgState.visible = true;
    bgImgState.zoom = 1.0; bgImgState.x = 0; bgImgState.y = 0; bgImgState.opacity = 1.0;
    applyBgImageStyle();
    setStatus(`BG Gambar "${file.name}" dimuat — klik "Simpan BG ke DB" untuk menyimpan! ✓`, '#38bdf8');
  } catch {
    setStatus('Gagal membaca file gambar background', '#f87171');
  }
  e.target.value = '';
});

btnSaveBgImgDb?.addEventListener('click', async () => {
  if (!bgImgState.currentUrl) return;
  const settings = { zoom: bgImgState.zoom, x: bgImgState.x, y: bgImgState.y, opacity: bgImgState.opacity, fit: bgImgState.fit };
  let saved = null;
  let saveErr = null;
  if (isSupabaseConfigured) {
    const { data, error } = await saveStageBackground({
      name: bgImgState.currentName || 'Background Inggi',
      bg_type: 'image',
      asset_url: bgImgState.currentUrl,
      settings,
      is_active: true,
    });
    if (!error && data) saved = data;
    else saveErr = error || new Error('Supabase tidak mengembalikan baris.');
  }
  if (!saved) {
    saved = { id: 'local-' + Date.now(), name: bgImgState.currentName || 'Background Inggi', bg_type: 'image', asset_url: bgImgState.currentUrl, settings, is_active: true };
  }
  bgImgState.items.unshift(saved);
  bgImgState.activeId = saved.id;
  try { localStorage.setItem('inggi_saved_bgs', JSON.stringify(bgImgState.items)); } catch {}
  renderSavedBgList();
  const bgSaveWhy = saveErr ? explainSupabaseError(saveErr, 'stage_backgrounds') : null;
  if (bgSaveWhy) console.error('[supabase] saveStageBackground gagal:', saveErr);
  setStatus(
    bgSaveWhy
      ? `Background "${saved.name}" HANYA tersimpan di galeri lokal — Supabase menolak: ${bgSaveWhy}`
      : `Background "${saved.name}" tersimpan ke Database Supabase ✓`,
    bgSaveWhy ? '#f87171' : '#22c55e'
  );
});

btnBgImgVis?.addEventListener('click', () => { bgImgState.visible = !bgImgState.visible; applyBgImageStyle(); });
btnBgImgFit?.addEventListener('click', () => { bgImgState.fit = bgImgState.fit === 'cover' ? 'contain' : 'cover'; applyBgImageStyle(); });
btnBgImgClear?.addEventListener('click', async () => {
  bgImgState.currentUrl = '';
  bgImgState.activeId = null;
  applyBgImageStyle();
  renderSavedBgList();
  if (isSupabaseConfigured) await setActiveStageBackground(null);
  setStatus('Background gambar dihapus', '#94a3b8');
});

document.getElementById('sl-bgi-zoom')?.addEventListener('input', (e) => { bgImgState.zoom = parseFloat(e.target.value); applyBgImageStyle(); });
document.getElementById('sl-bgi-x')?.addEventListener('input', (e) => { bgImgState.x = parseInt(e.target.value, 10); applyBgImageStyle(); });
document.getElementById('sl-bgi-y')?.addEventListener('input', (e) => { bgImgState.y = parseInt(e.target.value, 10); applyBgImageStyle(); });
document.getElementById('sl-bgi-op')?.addEventListener('input', (e) => { bgImgState.opacity = parseFloat(e.target.value); applyBgImageStyle(); });

loadSavedStageBackgrounds();

applyBg();
requestAnimationFrame(loop);
