import './styles/index.css';
import { createAngkasaViewer } from './three/viewer.js';
import { createAuthenticStage } from './ui/authenticStage.js';
import { renderAppShell, buildTabHtml } from './ui/appUI.js';
import { COSTUME_PRESETS, ANIMATION_LIBRARY } from './data/gddData.js';
import {
  isSupabaseConfigured,
  explainSupabaseError,
  fetchRigPresets,
  saveRigPreset,
  deleteRigPreset,
  logShowcaseSession,
} from './lib/supabase.js';

const defaultCostume = COSTUME_PRESETS[0];

const appState = {
  viewMode: 'authentic', // 'authentic' (default 1:1 studio) | 'rig3d' | 'glb'
  hasCustomGlb: false,
  last3dStats: { lod: 'LOD0', triangles: 0, vertices: 0 },
  currentAngleLabel: '3/4 Front',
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
  cloudStatus: isSupabaseConfigured ? 'connecting' : 'unconfigured',
  cloudPresets: [],
  cloudSaving: false,
  cloudError: null,
};

const appEl = document.getElementById('app');
renderAppShell(appEl);

const viewportFrame = document.getElementById('viewport-frame');
const threeHost = document.getElementById('three-canvas-host');
const authenticHost = document.getElementById('authentic-canvas-host');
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
const supabaseStatusPill = document.getElementById('supabase-status-pill');
const supabaseStatusText = document.getElementById('supabase-status-text');

let toastTimer = 0;
function showToast(msg, ms = 2500) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), ms);
}

function updateCloudStatusPill() {
  if (!supabaseStatusPill || !supabaseStatusText) return;
  supabaseStatusPill.classList.remove('cloud-pill--connected', 'cloud-pill--offline', 'cloud-pill--pending');
  if (appState.cloudStatus === 'connected') {
    supabaseStatusPill.classList.add('cloud-pill--connected');
    supabaseStatusText.textContent = `Supabase (${appState.cloudPresets.length})`;
  } else if (appState.cloudStatus === 'offline') {
    supabaseStatusPill.classList.add('cloud-pill--offline');
    supabaseStatusText.textContent = 'Supabase Error';
    supabaseStatusPill.title = appState.cloudError || 'Supabase tidak dapat dihubungi';
  } else if (appState.cloudStatus === 'unconfigured') {
    supabaseStatusPill.classList.add('cloud-pill--pending');
    supabaseStatusText.textContent = 'Supabase Local';
  } else {
    supabaseStatusPill.classList.add('cloud-pill--pending');
    supabaseStatusText.textContent = 'Supabase...';
  }
}

async function loadCloudPresets(notify = false) {
  if (!isSupabaseConfigured) {
    appState.cloudStatus = 'unconfigured';
    updateCloudStatusPill();
    return;
  }
  appState.cloudStatus = 'connecting';
  updateCloudStatusPill();

  const { data, error } = await fetchRigPresets();
  if (error) {
    appState.cloudStatus = 'offline';
    appState.cloudError = explainSupabaseError(error, 'rig_presets');
    console.error('[supabase] fetchRigPresets gagal:', error);
    updateCloudStatusPill();
    if (notify) showToast(`Supabase error: ${appState.cloudError}`, 9000);
  } else {
    appState.cloudStatus = 'connected';
    appState.cloudError = null;
    appState.cloudPresets = data || [];
    updateCloudStatusPill();
    if (notify) showToast(`Sinkron Supabase: ${appState.cloudPresets.length} preset dimuat`);
  }
  if (appState.activeTab === 'customize') {
    renderActiveTab();
  }
}

function updateStatsDisplay() {
  if (appState.viewMode === 'authentic') {
    statLod.textContent = '1:1 ART';
    statTris.textContent = appState.currentAngleLabel;
    statVerts.textContent = '8-angle';
  } else {
    statLod.textContent = appState.last3dStats.lod;
    statTris.textContent = `${appState.last3dStats.triangles.toLocaleString('en-US')} tris`;
    statVerts.textContent = `${appState.last3dStats.vertices.toLocaleString('en-US')} verts`;
  }
}

const viewer = createAngkasaViewer(threeHost, ({ lod, triangles, vertices }) => {
  appState.last3dStats = { lod, triangles, vertices };
  updateStatsDisplay();
});

const authenticStage = createAuthenticStage(authenticHost, (angleLabel) => {
  appState.currentAngleLabel = angleLabel;
  if (appState.viewMode === 'authentic') {
    updateStatsDisplay();
  }
});

function setViewMode(mode) {
  appState.viewMode = mode;
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  if (mode === 'authentic') {
    authenticStage.setVisible(true);
    authenticHost.style.pointerEvents = 'auto';
    viewer.setVisible(false);
    stageModeNote.textContent = 'Artwork resmi 360° & recolor real-time';
    stageHintText.innerHTML =
      '<strong>Geser Kiri/Kanan</strong> putar 360° karakter asli · Pilih pose, ekspresi, atau kostum di panel kanan';
  } else if (mode === 'rig3d') {
    authenticStage.setVisible(false);
    authenticHost.style.pointerEvents = 'none';
    viewer.clearCustomGlb();
    viewer.setVisible(true);
    stageModeNote.textContent = 'Prototipe rig 3D Three.js interaktif';
    stageHintText.innerHTML =
      '<strong>Drag</strong> putar 360° · <strong>Scroll</strong> zoom · Untuk hasil sculpted 1:1 gunakan tombol <strong>Import .GLB</strong>';
  } else if (mode === 'glb') {
    authenticStage.setVisible(false);
    authenticHost.style.pointerEvents = 'none';
    viewer.setVisible(true);
    stageModeNote.textContent = 'Custom sculpted .GLB model aktif';
    stageHintText.innerHTML =
      '<strong>Drag</strong> putar 360° · <strong>Scroll</strong> zoom · Model .GLB terskala otomatis ke 2.40 HU';
  }
  updateStatsDisplay();
}

// Start in Authentic 1:1 Official Art mode
setViewMode('authentic');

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
        authenticStage.setCameraPreset('front');
        updateActiveGroup('[data-cam]', '#cam-front');
      }
    });
  });

  // LOD Switcher (auto-switches to 3D Rig mode if in authentic mode so user sees mesh change)
  tabContentHost.querySelectorAll('[data-lod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.lod = btn.dataset.lod;
      viewer.setLod(appState.lod);
      if (appState.viewMode === 'authentic') {
        setViewMode('rig3d');
      }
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
      if (appState.viewMode === 'authentic') {
        setViewMode('rig3d');
      }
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
      authenticStage.setCostume(preset);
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
      authenticStage.setPartColor(part, val);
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
      if (appState.viewMode === 'authentic' && appState.accessory !== 'none') {
        showToast('Aksesori 3D terpasang — lihat di tab "3D Rig Prototype"');
      }
    });
  }

  const vfxSelect = document.getElementById('select-vfx');
  if (vfxSelect) {
    vfxSelect.addEventListener('change', (e) => {
      appState.vfx = e.target.value;
      viewer.setVfx(appState.vfx);
      authenticStage.setVfx(appState.vfx);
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
      authenticStage.setCostume(base);
      renderActiveTab();
      showToast('Kembali ke Default Explorer Outfit');
    });
  }

  // Supabase Cloud Preset Sync controls
  const saveCloudBtn = document.getElementById('btn-save-cloud-preset');
  if (saveCloudBtn) {
    saveCloudBtn.addEventListener('click', async () => {
      const inputEl = document.getElementById('input-cloud-preset-name');
      const rawName = inputEl?.value?.trim();
      const name = rawName || `Preset ${new Date().toLocaleString('id-ID')}`;
      appState.cloudSaving = true;
      renderActiveTab();

      const { data, error } = await saveRigPreset({
        name,
        lod: appState.lod,
        colors: { ...appState.customColors },
        accessory: appState.accessory,
        vfx: appState.vfx,
        anim_id: appState.animId,
        expression_id: appState.expressionId,
      });

      appState.cloudSaving = false;
      if (error) {
        appState.cloudStatus = 'offline';
        appState.cloudError = explainSupabaseError(error, 'rig_presets');
        console.error('[supabase] saveRigPreset gagal:', error);
        updateCloudStatusPill();
        showToast(`Gagal simpan preset: ${appState.cloudError}`, 9000);
      } else if (data) {
        appState.cloudStatus = 'connected';
        appState.cloudError = null;
        appState.cloudPresets = [data, ...appState.cloudPresets];
        updateCloudStatusPill();
        showToast(`Preset "${data.name}" tersimpan di Supabase`);
      }
      renderActiveTab();
    });
  }

  const refreshCloudBtn = document.getElementById('btn-refresh-cloud-presets');
  if (refreshCloudBtn) {
    refreshCloudBtn.addEventListener('click', () => {
      loadCloudPresets(true);
    });
  }

  tabContentHost.querySelectorAll('[data-apply-cloud-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = appState.cloudPresets.find((p) => p.id === btn.dataset.applyCloudPreset);
      if (!preset) return;
      const mergedColors = { ...defaultCostume.colors, ...(preset.colors || {}) };
      const costumePayload = {
        id: 'cloud',
        name: preset.name,
        colors: mergedColors,
        accessory: preset.accessory || 'none',
        vfx: preset.vfx || 'none',
      };
      appState.costumeId = 'cloud';
      appState.customColors = mergedColors;
      appState.accessory = costumePayload.accessory;
      appState.vfx = costumePayload.vfx;
      viewer.setCostume(costumePayload);
      authenticStage.setCostume(costumePayload);

      if (preset.lod) {
        appState.lod = preset.lod;
        viewer.setLod(preset.lod);
      }
      if (preset.anim_id) {
        appState.animId = preset.anim_id;
        viewer.setAnimation(preset.anim_id);
        authenticStage.setAnimation(preset.anim_id);
      }
      if (preset.expression_id) {
        appState.expressionId = preset.expression_id;
        viewer.setExpression(preset.expression_id);
        authenticStage.setExpression(preset.expression_id);
      }
      renderActiveTab();
      showToast(`Preset cloud "${preset.name}" diterapkan`);
    });
  });

  tabContentHost.querySelectorAll('[data-delete-cloud-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.deleteCloudPreset;
      const { error } = await deleteRigPreset(id);
      if (error) {
        appState.cloudError = explainSupabaseError(error, 'rig_presets');
        console.error('[supabase] deleteRigPreset gagal:', error);
        showToast(`Gagal hapus preset: ${appState.cloudError}`, 9000);
        return;
      }
      appState.cloudPresets = appState.cloudPresets.filter((p) => p.id !== id);
      updateCloudStatusPill();
      renderActiveTab();
      showToast('Preset cloud dihapus');
    });
  });

  // Live Biomechanics Controls (Time Scale Slow-Mo & Spring Physics Intensity)
  tabContentHost.querySelectorAll('[data-timescale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.timeScale = parseFloat(btn.dataset.timescale);
      viewer.setMotionParams({ timeScale: appState.timeScale });
      authenticStage.setMotionParams({ timeScale: appState.timeScale });
      renderActiveTab();
      showToast(`Kecepatan animasi: ${appState.timeScale}×`);
    });
  });

  tabContentHost.querySelectorAll('[data-spring]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.springIntensity = parseFloat(btn.dataset.spring);
      viewer.setMotionParams({ springIntensity: appState.springIntensity });
      authenticStage.setMotionParams({ springIntensity: appState.springIntensity });
      renderActiveTab();
      showToast(`Fisika pegas & inersia: ${Math.round(appState.springIntensity * 100)}%`);
    });
  });

  // Animation library & State machine clicks
  tabContentHost.querySelectorAll('[data-anim]').forEach((el) => {
    el.addEventListener('click', () => {
      const animId = el.dataset.anim;
      appState.animId = animId;
      viewer.setAnimation(animId);
      authenticStage.setAnimation(animId);
      const def = ANIMATION_LIBRARY.find((a) => a.id === animId);
      if (def && def.defaultExpr) {
        appState.expressionId = def.defaultExpr;
        viewer.setExpression(def.defaultExpr);
        authenticStage.setExpression(def.defaultExpr);
      }
      renderActiveTab();
    });
  });

  // Expression buttons
  tabContentHost.querySelectorAll('[data-expr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.expressionId = btn.dataset.expr;
      viewer.setExpression(appState.expressionId);
      authenticStage.setExpression(appState.expressionId);
      renderActiveTab();
    });
  });

  // Special Gameplay Ability buttons
  tabContentHost.querySelectorAll('[data-ability]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = viewer.setAbility(btn.dataset.ability);
      appState.abilityId = next;
      authenticStage.setAbility(next);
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
    if (appState.activeTab !== 'animate') {
      authenticStage.hideExprPip();
    }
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
    authenticStage.setCameraPreset(btn.dataset.cam);
    updateActiveGroup('[data-cam]', btn);
  });
});

// Backdrop Presets
document.querySelectorAll('[data-bg]').forEach((btn) => {
  btn.addEventListener('click', () => {
    appState.backdrop = btn.dataset.bg;
    viewer.setBackdropStyle(appState.backdrop);
    authenticStage.setBackdropStyle(appState.backdrop);
    updateActiveGroup('[data-bg]', btn);
    syncBackdropClass();
  });
});

// LookDev Overlays
document.getElementById('toggle-rotate').addEventListener('click', (e) => {
  appState.autoRotate = !appState.autoRotate;
  viewer.setAutoRotate(appState.autoRotate);
  authenticStage.setAutoRotate(appState.autoRotate);
  e.currentTarget.classList.toggle('active', appState.autoRotate);
});

document.getElementById('toggle-proportion').addEventListener('click', (e) => {
  appState.proportionGuide = !appState.proportionGuide;
  viewer.setProportionGuide(appState.proportionGuide);
  authenticStage.setProportionGuide(appState.proportionGuide);
  e.currentTarget.classList.toggle('active', appState.proportionGuide);
});

document.getElementById('toggle-silhouette').addEventListener('click', (e) => {
  appState.silhouette = viewer.setSilhouette(!appState.silhouette);
  authenticStage.setSilhouette(appState.silhouette);
  e.currentTarget.classList.toggle('active', appState.silhouette);
  syncBackdropClass();
});

document.getElementById('toggle-rig').addEventListener('click', (e) => {
  appState.rigOverlay = !appState.rigOverlay;
  if (appState.rigOverlay && appState.viewMode === 'authentic') {
    setViewMode('rig3d');
  }
  viewer.setRigOverlay(appState.rigOverlay);
  e.currentTarget.classList.toggle('active', appState.rigOverlay);
});

document.getElementById('toggle-wireframe').addEventListener('click', (e) => {
  appState.wireframe = !appState.wireframe;
  if (appState.wireframe && appState.viewMode === 'authentic') {
    setViewMode('rig3d');
  }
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

// Initial tab render & Supabase Cloud Sync
renderActiveTab();
loadCloudPresets(false);

const sessionStartMs = Date.now();
let sessionLogged = false;
window.addEventListener('pagehide', () => {
  if (sessionLogged || !isSupabaseConfigured) return;
  sessionLogged = true;
  const seconds = Math.max(1, Math.round((Date.now() - sessionStartMs) / 1000));
  logShowcaseSession({ mode: appState.viewMode, ai_used: false, seconds })
    .then(({ error }) => {
      if (error) console.warn('[supabase] logShowcaseSession gagal:', explainSupabaseError(error, 'showcase_sessions'));
    })
    .catch(() => {});
});
