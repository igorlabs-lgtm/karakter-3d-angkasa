import { createInggiProjectorStage } from './inggi3d.js';

const PRESETS = {
  inggi: {
    name: 'Inggi',
    prompt:
      'Kamu adalah INGGI, karakter burung biru 3D cewek anak-anak yang super ceria, aktif, lucu, manja, dan sedikit centil! ' +
      'Berbicaralah dalam Bahasa Indonesia dengan gaya anak cewek yang ceria, ekspresif, ramah, sering menyapa dengan manis (misal "Haiii Kakak~!", "Ih seru banget tau!", "Hehehe~"), ' +
      'ringkas (2-3 kalimat per giliran), dan penuh energi. Panggil fungsi set_angkasa_expression setiap kali ekspresi atau gesturmu berubah!',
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
  apiKey: localStorage.getItem('angkasa_gemini_key') || '',
};

document.getElementById('inp-api-key').value = state.apiKey;
document.getElementById('inp-persona-name').value = state.personaName;
document.getElementById('inp-persona-prompt').value = state.personaPrompt;
document.getElementById('inp-voice').value = state.voice;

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

function flushPlayback() {
  activeSources.forEach((s) => { try { s.stop(); } catch (e) {} });
  activeSources = [];
  nextPlayTime = 0;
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
  src.connect(outAnalyser);
  const startAt = Math.max(ac.currentTime + 0.02, nextPlayTime);
  src.start(startAt);
  nextPlayTime = startAt + buf.duration;
  activeSources.push(src);

  stage3D.setAIState('SPEAKING');
  subtitleBox?.classList.add('speaking');
  setStatus(`BERBICARA · Suara ${state.voice} (FFT Lip-Sync)`, '#fbbf24');

  src.onended = () => {
    activeSources = activeSources.filter((x) => x !== src);
    if (activeSources.length === 0 && state.active) {
      subtitleBox?.classList.remove('speaking');
      stage3D.setAIState('LISTENING');
      setStatus(`MIC AKTIF (3:00) · ${state.personaName} Mendengarkan`, '#38bdf8');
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
    micProcessor.onaudioprocess = (ev) => {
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
    micProcessor.connect(ac.destination);
    return true;
  } catch (err) {
    document.getElementById('subtitle-text').textContent =
      'Izin mikrofon ditolak/tidak tersedia — Anda tetap bisa chat teks dengan suara asli Charon!';
    return false;
  }
}

function stopMicStream() {
  if (micProcessor) { try { micProcessor.disconnect(); } catch (e) {} micProcessor = null; }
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
  ws = new WebSocket(url);

  ws.onopen = () => {
    ws.send(JSON.stringify({
      setup: {
        model: 'models/gemini-4-live',
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: state.voice || 'Leda' } } },
        },
        systemInstruction: { parts: [{ text: state.personaPrompt }] },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        tools: [{
          functionDeclarations: [{
            name: 'set_angkasa_expression',
            description: 'Ubah ekspresi dan gestur 3D Inggi',
            parameters: {
              type: 'OBJECT',
              properties: {
                expression: { type: 'STRING', enum: ['happy', 'excited', 'surprised', 'thinking', 'wink', 'laughing', 'sleepy'] },
                gesture: { type: 'STRING', enum: ['none', 'welcome', 'pointing', 'jumping', 'thinking', 'thumbs_up', 'celebrate'] },
              },
              required: ['expression'],
            },
          }],
        }],
      },
    }));
  };

  ws.onmessage = async (ev) => {
    const txt = typeof ev.data === 'string' ? ev.data : await ev.data.text();
    const msg = JSON.parse(txt);

    if (msg.setupComplete) {
      state.connected = true;
      state.active = true;
      state.remaining = 180;
      stage3D.setAIState('LISTENING');
      stage3D.setExpression('happy');
      stage3D.setGesture('welcome', 2.6);
      document.getElementById('btn-power').textContent = 'Matikan Sesi';
      setStatus(`TERHUBUNG · Gemini 4 Live (${state.voice})`, '#22c55e');
      updateTimerUI();
      if (state.micEnabled) await startMicStream();
      ws.send(JSON.stringify({ realtimeInput: { text: `Sapa pengguna dengan ceria, centil, dan lucu sebagai ${state.personaName}!` } }));
      return;
    }

    if (msg.toolCall?.functionCalls) {
      const responses = msg.toolCall.functionCalls.map((fc) => {
        if (fc.name === 'set_angkasa_expression' && fc.args) {
          if (fc.args.expression) stage3D.setExpression(fc.args.expression);
          if (fc.args.gesture && fc.args.gesture !== 'none') stage3D.setGesture(fc.args.gesture, 2.6);
        }
        return { id: fc.id, name: fc.name, response: { status: 'ok' } };
      });
      ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
      return;
    }

    const sc = msg.serverContent;
    if (!sc) return;
    if (sc.interrupted) { flushPlayback(); return; }
    if (sc.inputTranscription?.text) showSpeechBubble(sc.inputTranscription.text, 'user');
    if (sc.outputTranscription?.text) showSpeechBubble(sc.outputTranscription.text, 'inggi');
    if (sc.modelTurn?.parts) {
      for (const p of sc.modelTurn.parts) {
        if (p.inlineData?.data) playPcm24kBase64(p.inlineData.data);
      }
    }
  };

  ws.onclose = (ev) => { if (state.active) stopLiveSession(false, `Koneksi ditutup (${ev.code})`); };
  ws.onerror = () => { stopLiveSession(false, 'Gagal terhubung ke Gemini 4 Live — cek API Key'); };
}

function stopLiveSession(isAuto = false, customMsg = '') {
  state.active = false;
  state.connected = false;
  stopMicStream();
  flushPlayback();
  if (ws) { try { ws.close(1000, 'stop'); } catch (e) {} ws = null; }
  stage3D.setAIState('SLEEPING');
  state.remaining = 180;
  document.getElementById('btn-power').textContent = 'Mulai Sesi Mic (3:00)';
  updateTimerUI();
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
    ws.send(JSON.stringify({
      realtimeInput: {
        text:
          '[MODE SCAN PROAKTIF] Perhatikan gambar kamera terbaru barusan! ' +
          'Sebutkan benda, warna, atau hal paling mencolok yang kamu lihat dengan antusias dan ceria, ' +
          'lalu tanyakan 1 pertanyaan singkat yang seru kepada pengguna tentang hal tersebut!',
      },
    }));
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
  ws.send(JSON.stringify({ realtimeInput: { text: txt } }));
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
  localStorage.setItem('inggi_persona_name', state.personaName);
  localStorage.setItem('inggi_persona_prompt', state.personaPrompt);
  localStorage.setItem('inggi_voice', state.voice);
  document.getElementById('app-title').textContent = `${state.personaName} 3D AI — Gemini 4 Live (${state.voice})`;
  setStatus(`Persona "${state.personaName}" & suara ${state.voice} tersimpan ✓`, '#22c55e');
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

window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  if (e.key === 'h' || e.key === 'H') toggleHud();
  if (e.key === 'f' || e.key === 'F') toggleFullscreen();
  if (e.key === 'b' || e.key === 'B') document.getElementById('btn-bg').click();
  if (e.key === 'v' || e.key === 'V') document.getElementById('btn-display').click();
  if (e.key === 'm' || e.key === 'M') document.getElementById('btn-mirror').click();
  if (e.key === 'p' || e.key === 'P') document.getElementById('btn-ring').click();
});

let dragging = false, lastX = 0;
stageHost.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (dragging) { stage3D.addYaw((e.clientX - lastX) * 0.012); lastX = e.clientX; }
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
  sampleFFT(dt);
  stage3D.update(dt);
  requestAnimationFrame(loop);
}
applyBg();
requestAnimationFrame(loop);
