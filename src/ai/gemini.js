/**
 * Google AI Studio (Gemini) brain for Angkasa.
 *
 * The API key is typed by the user and kept in localStorage only — it never enters the
 * repository, a cookie, or a network call other than the request to Google itself.
 */

const KEY_STORE = 'angkasa.gemini.key';
// gemini-2.5-flash is closed to new API keys; the lite 3.5 model answers in ~0.5s, which is
// what a talking character needs. Full gemini-3.5-flash spent 28-107s thinking per reply.
const MODEL = 'gemini-3.5-flash-lite';

const PERSONA = [
  'Kamu adalah Angkasa, anak elang penjelajah berusia 9 tahun dari "Guardians of the Lost World".',
  'Kamu ceria, penasaran, berani, sayang keluarga, dan suka langit.',
  'Jawab dalam bahasa Indonesia santai untuk anak: maksimal 2 kalimat, maksimal 90 karakter,',
  'tanpa emoji, tanpa markdown, tanpa tanda kutip pembungkus.',
  'Awali jawaban dengan satu token emosi dalam kurung siku, pilih salah satu dari:',
  'happy, excited, surprised, thinking, wink, laughing, sad, angry, sleepy, curious,',
  'scared, determined, confused, proud, exhausted, victory.',
  'Contoh format: [curious] Langit hari ini cerah sekali, mau terbang?',
].join(' ');

const EXPRESSION_TOKENS = [
  'happy', 'excited', 'surprised', 'thinking', 'wink', 'laughing', 'sad', 'angry',
  'sleepy', 'curious', 'scared', 'determined', 'confused', 'proud', 'exhausted', 'victory',
];

export function loadApiKey() {
  try {
    return localStorage.getItem(KEY_STORE) || '';
  } catch {
    return '';
  }
}

export function saveApiKey(key) {
  const clean = (key || '').trim();
  if (!clean) return false;
  try {
    localStorage.setItem(KEY_STORE, clean);
  } catch {
    return false;
  }
  return true;
}

export function clearApiKey() {
  try {
    localStorage.removeItem(KEY_STORE);
  } catch {
    /* storage disabled: nothing to clear */
  }
}

function endpoint(key) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`;
}

function splitEmotionToken(text) {
  const match = /^\s*\[([a-z]+)\]\s*/i.exec(text);
  if (!match) return { expression: null, text };
  const token = match[1].toLowerCase();
  const expression = EXPRESSION_TOKENS.includes(token) ? token : null;
  return { expression, text: text.slice(match[0].length).trim() };
}

/**
 * Asks Angkasa one short in-character line. Returns
 * { ok, text, expression } or { ok:false, reason } — never throws for expected failures.
 */
export async function askAngkasa(question, { signal } = {}) {
  const key = loadApiKey();
  const clean = (question || '').trim();
  if (!key) return { ok: false, reason: 'no-key' };
  if (!clean) return { ok: false, reason: 'empty' };

  const body = {
    contents: [{ role: 'user', parts: [{ text: clean }] }],
    systemInstruction: { parts: [{ text: PERSONA }] },
    generationConfig: { temperature: 0.95, maxOutputTokens: 160, thinkingConfig: { thinkingLevel: 'low' } },
  };

  let res;
  try {
    res = await fetch(endpoint(key), {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    // Some models reject thinkingLevel (and 3.x rejects thinkingBudget: 0); retry once without
    // the thinking config rather than failing the chat.
    if (res.status === 400 && body.generationConfig.thinkingConfig) {
      delete body.generationConfig.thinkingConfig;
      res = await fetch(endpoint(key), {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return { ok: false, reason: 'aborted' };
    return { ok: false, reason: 'network' };
  }

  if (!res.ok) {
    if (res.status === 400 || res.status === 403) return { ok: false, reason: 'bad-key' };
    if (res.status === 429) return { ok: false, reason: 'quota' };
    return { ok: false, reason: `http-${res.status}` };
  }

  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  const raw = Array.isArray(parts) ? parts.map((p) => p.text || '').join('').trim() : '';
  if (!raw) return { ok: false, reason: 'empty-answer' };

  const { expression, text } = splitEmotionToken(raw);
  return { ok: true, text: text || raw, expression };
}
