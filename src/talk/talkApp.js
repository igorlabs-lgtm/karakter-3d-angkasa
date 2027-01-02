import { supabase, isSupabaseConfigured } from '../lib/supabase.js';

const params = new URLSearchParams(window.location.search);
const kioskId = (params.get('kiosk') || 'inggi-main').replace(/[^a-zA-Z0-9_-]/g, '');
const channelName = `inggi-kiosk-${kioskId}`;

const connDot = document.getElementById('conn-dot');
const connText = document.getElementById('conn-text');
const btnWake = document.getElementById('btn-wake');
const btnMic = document.getElementById('btn-mic');
const micHint = document.getElementById('mic-hint');
const replyBox = document.getElementById('reply-box');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const btnSleep = document.getElementById('btn-sleep');

let channel = null;
let connected = false;
let recognition = null;
let listening = false;
const visitorId = 'hp-' + Math.random().toString(36).slice(2, 7);

function setConn(ok, msg) {
  connected = ok;
  connDot?.classList.toggle('on', ok);
  if (connText) connText.textContent = msg;
}

async function sendKioskEvent(event, payload = {}) {
  if (!channel || !connected) {
    replyBox.textContent = 'Sedang menyambungkan ke proyektor... coba ketuk lagi ya!';
    return;
  }
  await channel.send({
    type: 'broadcast',
    event,
    payload: { ...payload, visitorId, ts: Date.now() },
  });
}

function initRealtime() {
  if (!isSupabaseConfigured || !supabase) {
    setConn(false, 'Supabase belum terhubung di build ini');
    return;
  }

  channel = supabase.channel(channelName, {
    config: { broadcast: { self: false } },
  });

  channel
    .on('broadcast', { event: 'inggi_reply' }, ({ payload }) => {
      if (payload?.text) {
        replyBox.textContent = `Inggi: ${payload.text}`;
      }
    })
    .on('broadcast', { event: 'kiosk_status' }, ({ payload }) => {
      if (payload?.message) {
        setConn(true, payload.message);
      }
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        setConn(true, `Terhubung ke Proyektor (${kioskId}) ✓`);
        // Auto-activate Inggi hologram immediately when QR is scanned!
        await sendKioskEvent('visitor_wake', { auto: true });
        replyBox.textContent = '✨ Hologram Inggi sedang muncul di layar! Ketuk tombol 🎤 untuk bicara.';
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setConn(false, 'Koneksi terputus — muat ulang halaman');
      }
    });
}

btnWake?.addEventListener('click', async () => {
  await sendKioskEvent('visitor_wake', { auto: false });
  replyBox.textContent = '✨ Sinyal hologram dikirim! Inggi muncul di layar proyektor...';
});

btnSleep?.addEventListener('click', async () => {
  await sendKioskEvent('visitor_sleep', {});
  replyBox.textContent = 'Inggi kembali beristirahat (layar blank). Ketuk "Aktifkan" kapan saja!';
});

chatForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  chatInput.value = '';
  replyBox.textContent = `Kamu: "${text}" · Mengirim ke Inggi...`;
  await sendKioskEvent('visitor_speak', { text });
});

const visitorNameInput = document.getElementById('visitor-name');
const btnSaveName = document.getElementById('btn-save-name');
if (visitorNameInput) {
  visitorNameInput.value = localStorage.getItem('inggi_visitor_name_hp') || '';
}

btnSaveName?.addEventListener('click', async () => {
  const name = (visitorNameInput?.value || '').trim();
  if (!name) return;
  localStorage.setItem('inggi_visitor_name_hp', name);
  replyBox.textContent = `Hai ${name}! Inggi sekarang mengingat namamu di proyektor! ✨`;
  await sendKioskEvent('visitor_mode', { visitorName: name, mode: 'chat' });
});

document.querySelectorAll('.mode-chip').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const mode = btn.dataset.mode;
    const name = (visitorNameInput?.value || '').trim();
    if (name) localStorage.setItem('inggi_visitor_name_hp', name);
    replyBox.textContent = `Mengaktifkan mode "${btn.textContent.trim()}" di proyektor... ✨`;
    await sendKioskEvent('visitor_mode', { mode, visitorName: name });
  });
});

document.querySelectorAll('.chip:not(.mode-chip)').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const text = btn.dataset.text || '';
    const expr = btn.dataset.expr || '';
    replyBox.textContent = `Kamu: "${text}"`;
    await sendKioskEvent('visitor_speak', { text, expression: expr });
  });
});

// Speech-to-Text Microphone (works on Android Chrome, iOS Safari, Edge, Desktop)
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

function startPhoneMic() {
  if (!SpeechRec) {
    micHint.textContent = 'Browser ini tidak mendukung Speech-to-Text — gunakan kotak ketik di bawah ya!';
    chatInput?.focus();
    return;
  }
  if (listening && recognition) {
    try { recognition.stop(); } catch {}
    return;
  }
  recognition = new SpeechRec();
  recognition.lang = 'id-ID';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  let finalTranscript = '';

  recognition.onstart = () => {
    listening = true;
    btnMic?.classList.add('listening');
    micHint.textContent = '🎙️ Mendengarkan suaramu... bicara sekarang!';
  };

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const tr = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTranscript += tr;
      else interim += tr;
    }
    const preview = (finalTranscript || interim).trim();
    if (preview) micHint.textContent = `🗣️ "${preview}"`;
  };

  recognition.onerror = (ev) => {
    listening = false;
    btnMic?.classList.remove('listening');
    micHint.textContent = ev.error === 'not-allowed'
      ? 'Izin mikrofon ditolak — izinkan mic di browser atau ketik pesan.'
      : 'Coba ketuk tombol 🎤 lagi ya!';
  };

  recognition.onend = async () => {
    listening = false;
    btnMic?.classList.remove('listening');
    const clean = finalTranscript.trim();
    if (clean) {
      micHint.textContent = '✅ Suara terkirim ke Inggi!';
      replyBox.textContent = `Kamu: "${clean}" · Menunggu jawaban Inggi...`;
      await sendKioskEvent('visitor_speak', { text: clean });
    } else {
      micHint.textContent = 'Ketuk tombol mikrofon lalu bicara ke Inggi';
    }
  };

  try {
    recognition.start();
  } catch {
    listening = false;
    btnMic?.classList.remove('listening');
  }
}

btnMic?.addEventListener('click', startPhoneMic);

initRealtime();
