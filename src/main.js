import './styles/index.css';
import { createAngkasaViewer } from './three/viewer.js';
import { renderAppShell, buildTabHtml } from './ui/appUI.js';
import { COSTUME_PRESETS, ANIMATION_LIBRARY } from './data/gddData.js';
import { askAngkasa, loadApiKey, saveApiKey, clearApiKey } from './ai/gemini.js';
import { cloudEnabled, savePreset, listPresets, uploadExport, logShowcase } from './cloud/supabase.js';

const defaultCostume = COSTUME_PRESETS[0];

const appState = {
  viewMode: 'rig3d', // 'rig3d' (default procedural rig) | 'glb'
  hasCustomGlb: false,
  last3dStats: { lod: 'LOD0', triangles: 0, vertices: 0 },
  activeTab: 'design',
  sheetRegion: 'full',
  lod: 'LOD0',
  costumeId: defaultCostume.id,
  customColors: { ...defaultCostume.colors },
  accessory: defaultCostume.accessory,
  vfx: defaultCostume.vfx,
  animId: 'idle',
  expressionId: 'happy',
  abilityId: null,
  autoRotate: false,
  proportionGuide: false,
  silhouette: false,
  rigOverlay: false,
  wireframe: false,
  backdrop: 'studio',
  timeScale: 1.0,
  springIntensity: 1.0,
  realism: 1.0,
  aiKeySet: !!loadApiKey(),
  aiBusy: false,
};

const appEl = document.getElementById('app');
renderAppShell(appEl);

const viewportFrame = document.getElementById('viewport-frame');
const threeHost = document.getElementById('three-canvas-host');
const dropOverlay = document.getElementById('glb-drop-overlay');
const tabContentHost = document.getElementById('tab-content-host');
const statLod = document.getElementById('stat-lod');
const statTris = document.getElementById('stat-tris');
const statVerts = document.getElementById('stat-verts');
const stageModeNote = document.getElementById('stage-mode-note');
const stageHintText = document.getElementById('stage-hint-text');
const toastEl = document.getElementById('toast');
const modeGlbBtn = document.getElementById('mode-glb');
const glbFileInput = document.getElementById('glb-file-input');

let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2500);
}

function updateStatsDisplay() {
  statLod.textContent = appState.last3dStats.lod;
  statTris.textContent = `${appState.last3dStats.triangles.toLocaleString('en-US')} tris`;
  statVerts.textContent = `${appState.last3dStats.vertices.toLocaleString('en-US')} verts`;
}

const viewer = createAngkasaViewer(threeHost, ({ lod, triangles, vertices }) => {
  appState.last3dStats = { lod, triangles, vertices };
  updateStatsDisplay();
});

function setViewMode(mode) {
  appState.viewMode = mode;
  if (mode !== 'rig3d') viewer.stopSpeech();
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  if (mode === 'rig3d') {
    viewer.clearCustomGlb();
    viewer.setVisible(true);
    stageModeNote.textContent = 'Rig 3D Three.js interaktif & lip-sync real-time';
    stageHintText.innerHTML =
      '<strong>Drag</strong> putar 360° · <strong>Scroll</strong> zoom · Tab <strong>Animasi &amp; Skill</strong> untuk membuat Angkasa berbicara';
  } else if (mode === 'glb') {
    viewer.setVisible(true);
    stageModeNote.textContent = 'Custom sculpted .GLB model aktif';
    stageHintText.innerHTML =
      '<strong>Drag</strong> putar 360° · <strong>Scroll</strong> zoom · Model .GLB terskala otomatis ke 2.40 HU';
  }
  updateStatsDisplay();
}

// Start in the interactive 3D rig
setViewMode('rig3d');

function syncBackdropClass() {
  viewportFrame.classList.remove('backdrop-sky', 'backdrop-parchment', 'backdrop-silhouette');
  if (appState.silhouette) {
    viewportFrame.classList.add('backdrop-silhouette');
  } else if (appState.backdrop === 'sky') {
    viewportFrame.classList.add('backdrop-sky');
  } else if (appState.backdrop === 'parchment') {
    viewportFrame.classList.add('backdrop-parchment');
  }
}

function renderActiveTab() {
  tabContentHost.innerHTML = buildTabHtml(appState.activeTab, appState);
  bindTabContentEvents();
}

function bindTabContentEvents() {
  // Reference Sheet zoom presets
  tabContentHost.querySelectorAll('[data-sheet-region]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.sheetRegion = btn.dataset.sheetRegion;
      renderActiveTab();
      if (appState.sheetRegion === 'turnaround') {
        viewer.setCameraPreset('front');
        updateActiveGroup('[data-cam]', '#cam-front');
      }
    });
  });

  // LOD Switcher (mesh density for the 3D rig)
  tabContentHost.querySelectorAll('[data-lod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.lod = btn.dataset.lod;
      viewer.setLod(appState.lod);
      renderActiveTab();
      showToast(`Beralih ke ${appState.lod} (3D Rig)`);
    });
  });

  // Copy Hex color buttons
  tabContentHost.querySelectorAll('[data-copy-hex]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const hex = el.dataset.copyHex;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(hex).catch(() => {});
      }
      showToast(`Kode warna ${hex} disalin`);
    });
  });

  // Highlight part on 3D character from Color Palette tab
  tabContentHost.querySelectorAll('[data-highlight-part]').forEach((row) => {
    row.addEventListener('click', () => {
      viewer.highlightPart(row.dataset.highlightPart);
      showToast(`Menyorot komponen 3D: ${row.dataset.highlightPart}`);
    });
  });

  // Costume Presets
  tabContentHost.querySelectorAll('[data-costume]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = COSTUME_PRESETS.find((c) => c.id === btn.dataset.costume);
      if (!preset) return;
      appState.costumeId = preset.id;
      appState.customColors = { ...preset.colors };
      appState.accessory = preset.accessory;
      appState.vfx = preset.vfx;
      viewer.setCostume(preset);
      renderActiveTab();
      showToast(`Kostum aktif: ${preset.name}`);
    });
  });

  // Custom Color Pickers
  tabContentHost.querySelectorAll('[data-color-part]').forEach((input) => {
    input.addEventListener('input', (e) => {
      const part = input.dataset.colorPart;
      const val = e.target.value;
      appState.customColors[part] = val;
      viewer.setPartColor(part, val);
      const labelId =
        part === 'hoodie'
          ? 'hex-hoodie'
          : part === 'hat'
            ? 'hex-hat'
            : part === 'shorts'
              ? 'hex-shorts'
              : 'hex-lens';
      const labelEl = document.getElementById(labelId);
      if (labelEl) labelEl.textContent = val.toUpperCase();
    });
  });

  // Accessory & VFX selectors
  const accSelect = document.getElementById('select-accessory');
  if (accSelect) {
    accSelect.addEventListener('change', (e) => {
      appState.accessory = e.target.value;
      viewer.setAccessory(appState.accessory);
    });
  }

  const vfxSelect = document.getElementById('select-vfx');
  if (vfxSelect) {
    vfxSelect.addEventListener('change', (e) => {
      appState.vfx = e.target.value;
      viewer.setVfx(appState.vfx);
    });
  }

  const resetBtn = document.getElementById('btn-reset-costume');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      const base = COSTUME_PRESETS[0];
      appState.costumeId = base.id;
      appState.customColors = { ...base.colors };
      appState.accessory = base.accessory;
      appState.vfx = base.vfx;
      viewer.setCostume(base);
      renderActiveTab();
      showToast('Kembali ke Default Explorer Outfit');
    });
  }

  // Supabase: saved look-dev presets + .GLB storage uploads
  const cloudStatus = document.getElementById('cloud-status');
  function setCloudStatus(text, on = true) {
    if (!cloudStatus) return;
    cloudStatus.textContent = text;
    cloudStatus.classList.toggle('active', on);
  }

  const cloudSaveBtn = document.getElementById('btn-cloud-save-preset');
  if (cloudSaveBtn) {
    cloudSaveBtn.addEventListener('click', async () => {
      setCloudStatus('Menyimpan preset ke Supabase...', true);
      const res = await savePreset({
        name: `Preset ${new Date().toLocaleString('id-ID')}`,
        lod: appState.lod,
        colors: appState.customColors,
        accessory: appState.accessory,
        vfx: appState.vfx,
        animId: appState.animId,
        expressionId: appState.expressionId,
      });
      setCloudStatus(res.ok ? 'Preset tersimpan di Supabase.' : CLOUD_NOTES[res.reason] || `Gagal (${res.reason}).`, res.ok);
    });
  }

  const cloudLoadBtn = document.getElementById('btn-cloud-load-preset');
  if (cloudLoadBtn) {
    cloudLoadBtn.addEventListener('click', async () => {
      setCloudStatus('Mengambil preset terakhir...', true);
      const res = await listPresets(1);
      if (!res.ok) {
        setCloudStatus(CLOUD_NOTES[res.reason] || `Gagal (${res.reason}).`, false);
        return;
      }
      const row = (res.data || [])[0];
      if (!row) {
        setCloudStatus('Belum ada preset tersimpan.', false);
        return;
      }
      applyCloudPreset(row);
      setCloudStatus(`Preset "${row.name}" dimuat.`, true);
    });
  }

  const cloudUploadBtn = document.getElementById('btn-cloud-upload-glb');
  if (cloudUploadBtn) {
    cloudUploadBtn.addEventListener('click', () => {
      setCloudStatus('Mengekspor lalu mengunggah .GLB...', true);
      viewer.exportGlb(
        async ({ blob, fileName }) => {
          const res = await uploadExport(blob, fileName);
          setCloudStatus(res.ok ? `Terkirim ke storage: ${res.path}` : CLOUD_NOTES[res.reason] || 'Unggah gagal.', res.ok);
        },
        () => setCloudStatus('Gagal mengekspor .GLB.', false),
        { download: false }
      );
    });
  }

  tabContentHost.querySelectorAll('[data-timescale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.timeScale = parseFloat(btn.dataset.timescale);
      viewer.setMotionParams({ timeScale: appState.timeScale });
      renderActiveTab();
      showToast(`Kecepatan animasi: ${appState.timeScale}×`);
    });
  });

  tabContentHost.querySelectorAll('[data-spring]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.springIntensity = parseFloat(btn.dataset.spring);
      viewer.setMotionParams({ springIntensity: appState.springIntensity });
      renderActiveTab();
      showToast(`Fisika pegas & inersia: ${Math.round(appState.springIntensity * 100)}%`);
    });
  });

  // Speech lip-sync + human-motion realism layer
  const speechInput = document.getElementById('speech-text');

  const sayBtn = document.getElementById('btn-speech-say');
  if (sayBtn) sayBtn.addEventListener('click', () => speakLine(speechInput ? speechInput.value : ''));

  const stopSpeechBtn = document.getElementById('btn-speech-stop');
  if (stopSpeechBtn) stopSpeechBtn.addEventListener('click', () => viewer.stopSpeech());

  tabContentHost.querySelectorAll('[data-speech-line]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const line = btn.dataset.speechText || '';
      if (speechInput) speechInput.value = line;
      speakLine(line);
    });
  });

  // Google AI Studio key + free-form question that Angkasa answers out loud
  const keyInput = document.getElementById('gemini-key');
  const keyStatus = document.getElementById('gemini-status');

  function setKeyStatus(on) {
    appState.aiKeySet = on;
    if (!keyStatus) return;
    keyStatus.classList.toggle('active', on);
    keyStatus.textContent = on
      ? 'Key tersimpan di browser ini — Angkasa bisa berpikir.'
      : 'Belum ada key — Angkasa hanya bicara dari teks yang kamu tulis.';
  }

  const saveKeyBtn = document.getElementById('btn-gemini-save');
  if (saveKeyBtn) {
    saveKeyBtn.addEventListener('click', () => {
      if (saveApiKey(keyInput ? keyInput.value : '')) {
        if (keyInput) keyInput.value = '';
        setKeyStatus(true);
        showToast('Key Gemini disimpan di browser ini.');
      } else {
        showToast('Key kosong, atau storage browser diblokir.');
      }
    });
  }

  const clearKeyBtn = document.getElementById('btn-gemini-clear');
  if (clearKeyBtn) {
    clearKeyBtn.addEventListener('click', () => {
      clearApiKey();
      if (keyInput) keyInput.value = '';
      setKeyStatus(false);
      showToast('Key dihapus dari browser ini.');
    });
  }

  const askInput = document.getElementById('ai-question');
  const askBtn = document.getElementById('btn-ai-ask');
  if (askBtn) askBtn.addEventListener('click', () => askAndSpeak(askInput ? askInput.value : ''));
  if (askInput) {
    askInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') askAndSpeak(askInput.value);
    });
  }

  tabContentHost.querySelectorAll('[data-realism]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.realism = parseFloat(btn.dataset.realism);
      viewer.setRealism(appState.realism);
      renderActiveTab();
      showToast(`Gerakan humanis: ${Math.round(appState.realism * 100)}%`);
    });
  });

  // Animation library & State machine clicks
  tabContentHost.querySelectorAll('[data-anim]').forEach((el) => {
    el.addEventListener('click', () => {
      const animId = el.dataset.anim;
      appState.animId = animId;
      viewer.setAnimation(animId);
      const def = ANIMATION_LIBRARY.find((a) => a.id === animId);
      if (def && def.defaultExpr) {
        appState.expressionId = def.defaultExpr;
        viewer.setExpression(def.defaultExpr);
      }
      renderActiveTab();
    });
  });

  // Expression buttons
  tabContentHost.querySelectorAll('[data-expr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.expressionId = btn.dataset.expr;
      viewer.setExpression(appState.expressionId);
      renderActiveTab();
    });
  });

  // Special Gameplay Ability buttons
  tabContentHost.querySelectorAll('[data-ability]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = viewer.setAbility(btn.dataset.ability);
      appState.abilityId = next;
      if (next === 'eagleFlight') appState.animId = 'fly';
      else if (next === 'featherDash') appState.animId = 'sprint';
      renderActiveTab();
    });
  });
}

function updateActiveGroup(selector, activeEl) {
  document.querySelectorAll(selector).forEach((el) => el.classList.remove('active'));
  if (typeof activeEl === 'string') {
    const found = document.querySelector(activeEl);
    if (found) found.classList.add('active');
  } else if (activeEl) {
    activeEl.classList.add('active');
  }
}

// View Mode Switcher Buttons
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setViewMode(btn.dataset.mode);
  });
});

// Top-level Tab Strip navigation
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    appState.activeTab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const isActive = b === btn;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });
    renderActiveTab();
    if (window.scrollY > 80) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
});

// Turnaround Camera Presets
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    viewer.setCameraPreset(btn.dataset.cam);
    updateActiveGroup('[data-cam]', btn);
  });
});

// Backdrop Presets
document.querySelectorAll('[data-bg]').forEach((btn) => {
  btn.addEventListener('click', () => {
    appState.backdrop = btn.dataset.bg;
    viewer.setBackdropStyle(appState.backdrop);
    updateActiveGroup('[data-bg]', btn);
    syncBackdropClass();
  });
});

// LookDev Overlays
document.getElementById('toggle-rotate').addEventListener('click', (e) => {
  appState.autoRotate = !appState.autoRotate;
  viewer.setAutoRotate(appState.autoRotate);
  e.currentTarget.classList.toggle('active', appState.autoRotate);
});

document.getElementById('toggle-proportion').addEventListener('click', (e) => {
  appState.proportionGuide = !appState.proportionGuide;
  viewer.setProportionGuide(appState.proportionGuide);
  e.currentTarget.classList.toggle('active', appState.proportionGuide);
});

document.getElementById('toggle-silhouette').addEventListener('click', (e) => {
  appState.silhouette = viewer.setSilhouette(!appState.silhouette);
  e.currentTarget.classList.toggle('active', appState.silhouette);
  syncBackdropClass();
});

document.getElementById('toggle-rig').addEventListener('click', (e) => {
  appState.rigOverlay = !appState.rigOverlay;
  viewer.setRigOverlay(appState.rigOverlay);
  e.currentTarget.classList.toggle('active', appState.rigOverlay);
});

document.getElementById('toggle-wireframe').addEventListener('click', (e) => {
  appState.wireframe = !appState.wireframe;
  viewer.setWireframe(appState.wireframe);
  e.currentTarget.classList.toggle('active', appState.wireframe);
});

// Import Custom .GLB via File Picker or Drag-and-Drop
function handleGlbFile(file) {
  if (!file) return;
  showToast(`Memuat ${file.name}...`);
  const reader = new FileReader();
  reader.onload = () => {
    viewer.loadCustomGlb(
      reader.result,
      file.name,
      ({ fileName, animCount, triangles }) => {
        appState.hasCustomGlb = true;
        modeGlbBtn.style.display = 'inline-block';
        modeGlbBtn.textContent = `GLB: ${fileName.slice(0, 14)}`;
        setViewMode('glb');
        showToast(`Model dimuat: ${triangles.toLocaleString()} tris · ${animCount} animasi`);
      },
      () => showToast('Gagal membaca file .GLB/.GLTF — pastikan file valid.')
    );
  };
  reader.readAsArrayBuffer(file);
}

document.getElementById('btn-import-glb').addEventListener('click', () => {
  glbFileInput.click();
});
glbFileInput.addEventListener('change', (e) => {
  handleGlbFile(e.target.files?.[0]);
  e.target.value = '';
});

viewportFrame.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropOverlay.classList.add('active');
});
viewportFrame.addEventListener('dragleave', () => {
  dropOverlay.classList.remove('active');
});
viewportFrame.addEventListener('drop', (e) => {
  e.preventDefault();
  dropOverlay.classList.remove('active');
  const file = e.dataTransfer?.files?.[0];
  if (file) handleGlbFile(file);
});

// Export .GLB prototype button
document.getElementById('btn-export-glb').addEventListener('click', () => {
  showToast('Mengekspor model 3D ke .GLB...');
  viewer.exportGlb(
    () => showToast(`Berhasil diunduh: Angkasa_Explorer_${appState.lod}.glb`),
    () => showToast('Gagal mengekspor .GLB — coba ulangi.')
  );
});

function speakLine(text) {
  const clean = (text || '').trim();
  if (!clean) {
    showToast('Tulis kalimat dulu.');
    return;
  }
  if (appState.viewMode !== 'rig3d') setViewMode('rig3d');
  const voiced = viewer.speak(clean, { rate: 1, pitch: 1.2 });
  showToast(voiced ? 'Angkasa berbicara...' : 'Browser tanpa speechSynthesis — animasi paruh tetap jalan.');
}

const CLOUD_NOTES = {
  disabled: 'Belum terhubung ke Supabase (isi .env.local dulu).',
  network: 'Tidak bisa menghubungi Supabase — cek koneksi.',
  denied: 'Akses ditolak RLS — cek anon key dan policy owner studio-local.',
  missing: 'Table/bucket belum ada — jalankan supabase/migrations/0001_angkasa_studio.sql.',
  empty: 'Model belum terbentuk, tidak ada yang diunggah.',
};

const CLOUD_COLOR_KEYS = {
  hoodie: 'hoodie',
  hat: 'hat',
  suspender: 'suspender',
  shorts: 'shorts',
  belt: 'belt',
  gogglesFrame: 'gogglesFrame',
  gogglesLens: 'gogglesLens',
  accent: 'accessoryAccent',
};

function applyCloudPreset(row) {
  const colors = row.colors && typeof row.colors === 'object' ? row.colors : {};
  Object.entries(colors).forEach(([key, hex]) => {
    const part = CLOUD_COLOR_KEYS[key];
    if (!part || typeof hex !== 'string') return;
    viewer.setPartColor(part, hex);
    appState.customColors[key] = hex;
  });
  if (row.lod) {
    appState.lod = row.lod;
    viewer.setLod(row.lod);
  }
  if (row.accessory) {
    appState.accessory = row.accessory;
    viewer.setAccessory(row.accessory);
  }
  if (row.vfx) {
    appState.vfx = row.vfx;
    viewer.setVfx(row.vfx);
  }
  if (row.anim_id) {
    appState.animId = row.anim_id;
    viewer.setAnimation(row.anim_id);
  }
  if (row.expression_id) {
    appState.expressionId = row.expression_id;
    viewer.setExpression(row.expression_id);
  }
  renderActiveTab();
}

const AI_FAILURE_NOTES = {  'no-key': 'Simpan API key Google AI Studio dulu di kolom Key.',
  empty: 'Tulis pertanyaan dulu.',
  network: 'Tidak bisa menghubungi Google — cek koneksi atau pemblokir jaringan.',
  'bad-key': 'API key ditolak Google — cek lagi di aistudio.google.com/apikey.',
  quota: 'Kuota AI habis atau terlalu sering bertanya — coba sebentar lagi.',
  'empty-answer': 'Google mengembalikan jawaban kosong.',
};

let aiAbort = null;

async function askAndSpeak(question, { silent = false } = {}) {
  const clean = (question || '').trim();
  if (!clean) {
    if (!silent) showToast(AI_FAILURE_NOTES.empty);
    return;
  }
  if (!loadApiKey()) {
    speakLine(clean);
    return;
  }
  if (appState.aiBusy) return;

  appState.aiBusy = true;
  if (!silent) showToast('Angkasa berpikir...');
  if (aiAbort) aiAbort.abort();
  aiAbort = new AbortController();

  const res = await askAngkasa(clean, { signal: aiAbort.signal });
  appState.aiBusy = false;

  if (!res.ok) {
    if (!silent) showToast(AI_FAILURE_NOTES[res.reason] || `AI gagal menjawab (${res.reason}).`);
    return;
  }
  if (res.expression) {
    appState.expressionId = res.expression;
    viewer.setExpression(res.expression);
  }
  speakLine(res.text);
}

// ---------------------------------------------------------------------------
// Layar Lebar (kiosk): fullscreen, zero text chrome, tap = Angkasa reacts
// ---------------------------------------------------------------------------
const KIOSK_LINES = [
  'Halo! Aku Angkasa, penjelajah langit.',
  'Sayapku sudah siap, ayo terbang!',
  'Kamu suka mendaki juga?',
  'Angin hari ini lembut sekali.',
  'Jangan ragu, coba lihat ke atas.',
  'Keluarga itu seperti sayap, selalu menjagamu.',
];

const KIOSK_TOPICS = [
  'langit dan awan di atas pegunungan',
  'sayapnya yang baru saja ia regangkan',
  'petualangan mencari dunia yang hilang',
  'teman baru yang baru saja datang',
  'kompas tua pemberian kakeknya',
  'sarapan pagi sebelum terbang',
];

const kioskBtn = document.getElementById('btn-kiosk');
const kioskExitBtn = document.getElementById('kiosk-exit');
let kioskOn = false;
let kioskCursorTimer = 0;
let kioskTurn = 0;
let kioskStartedAt = 0;
let kioskUsedAi = false;

function showKioskChrome() {
  document.body.classList.remove('kiosk-cursor-idle');
  clearTimeout(kioskCursorTimer);
  kioskCursorTimer = setTimeout(() => {
    if (kioskOn) document.body.classList.add('kiosk-cursor-idle');
  }, 2600);
}

function setKiosk(on) {
  if (on === kioskOn) return;
  kioskOn = on;
  document.body.classList.toggle('kiosk', on);
  document.body.classList.toggle('kiosk-cursor-idle', on);
  if (kioskExitBtn) kioskExitBtn.hidden = !on;
  if (on) {
    kioskStartedAt = performance.now();
    kioskUsedAi = false;
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {
        // Fullscreen blocked: stay in the windowed kiosk layout instead.
      });
    }
    showKioskChrome();
  } else {
    if (cloudEnabled) logShowcase((performance.now() - kioskStartedAt) / 1000, kioskUsedAi);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }
  window.dispatchEvent(new Event('resize'));
}

kioskBtn.addEventListener('click', () => setKiosk(!kioskOn));
kioskExitBtn.addEventListener('click', () => setKiosk(false));

const gameModeBtn = document.getElementById('btn-game-mode');
let gameModeOn = false;
function setGameMode(on) {
  gameModeOn = on;
  document.body.classList.toggle('game-mode', on);
  if (gameModeBtn) {
    gameModeBtn.setAttribute('aria-pressed', String(on));
    gameModeBtn.classList.toggle('active', on);
  }
  showToast(on
    ? 'Mode Game aktif — foto referensi disembunyikan. Petualangan Avessia berjalan di Godot (godot/scenes/adventure.tscn).'
    : 'Mode Game nonaktif — lembar referensi tampil lagi.');
}
if (gameModeBtn) gameModeBtn.addEventListener('click', () => setGameMode(!gameModeOn));

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && kioskOn) setKiosk(false);
});

document.addEventListener('keydown', (e) => {
  if (kioskOn && e.key === 'Escape') setKiosk(false);
});

document.addEventListener('mousemove', () => {
  if (kioskOn) showKioskChrome();
});

// A tap is a short, near-stationary press; OrbitControls drags must not trigger speech.
let tapX = 0;
let tapY = 0;
let tapAt = 0;

threeHost.addEventListener('pointerdown', (e) => {
  tapX = e.clientX;
  tapY = e.clientY;
  tapAt = performance.now();
});

threeHost.addEventListener('pointerup', (e) => {
  if (!kioskOn) return;
  const moved = Math.hypot(e.clientX - tapX, e.clientY - tapY);
  if (moved > 8 || performance.now() - tapAt > 450) return;
  kioskTurn += 1;
  if (!loadApiKey()) {
    speakLine(KIOSK_LINES[kioskTurn % KIOSK_LINES.length]);
    return;
  }
  const topic = KIOSK_TOPICS[kioskTurn % KIOSK_TOPICS.length];
  kioskUsedAi = true;
  askAndSpeak(`Penonton di layar lebar baru saja mengetukmu. Beri satu reaksi spontan dan singkat tentang ${topic}.`, {
    silent: true,
  });
});

// Initial tab render
renderActiveTab();
