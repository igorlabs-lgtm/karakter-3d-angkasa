import {
  CHARACTER_IDENTITY,
  MASTER_SHEET_SWATCHES,
  OFFICIAL_COLOR_TABLE,
  COSTUME_PRESETS,
  ACCESSORY_OPTIONS,
  VFX_OPTIONS,
  EXPRESSIONS,
  ANIMATION_LIBRARY,
  STATE_MACHINE_NODES,
  STATE_MACHINE_EDGES,
  SPECIAL_ABILITIES,
  IMMUTABLE_RULES,
  PROPORTION_SEGMENTS,
  RIG_HIERARCHY,
  LOD_SPECS,
  ENGINE_COMPARISON,
  PRODUCTION_PRIORITIES,
  SHEET_REGIONS,
} from '../data/gddData.js';

import { modelSheetUrl } from '../data/spriteAssets.js';
import { cloudInfo } from '../cloud/supabase.js';

const TABS = [
  { id: 'design', label: 'Desain & Sheet' },
  { id: 'proportions', label: 'Proporsi & Rig 3D' },
  { id: 'palette', label: 'Palet Warna' },
  { id: 'customize', label: 'Kustomisasi' },
  { id: 'animate', label: 'Animasi & Skill' },
  { id: 'engine', label: '3D Engine & Pipeline' },
];

export function renderAppShell(container) {
  container.innerHTML = `
    <header class="app-header">
      <div class="brand-group">
        <div class="brand-emblem" aria-hidden="true">A</div>
        <div class="brand-text">
          <h1 class="brand-title">ANGKASA — Character Design Bible</h1>
          <p class="brand-subtitle">GDD v1.1 · The Little Eagle Explorer · 3D Rig LookDev Studio</p>
        </div>
      </div>
      <div class="header-actions">
        <input id="glb-file-input" type="file" accept=".glb,.gltf" hidden />
        <button id="btn-game-mode" class="btn-secondary" type="button" aria-pressed="false" title="Mode Game: sembunyikan foto referensi & fokus ke petualangan Godot">
          Mode Game
        </button>
        <button id="btn-kiosk" class="btn-icon" type="button" title="Layar Lebar Tanpa Teks" aria-label="Layar Lebar Tanpa Teks">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
        </button>
        <button id="btn-import-glb" class="btn-secondary" type="button" title="Import sculpted .glb/.gltf model (Blender / Hunyuan3D / Tripo3D)">
          Import .GLB
        </button>
        <button id="btn-export-glb" class="btn-primary" type="button">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Export .GLB
        </button>
      </div>
    </header>

    <main class="workbench">
      <!-- Left Sticky Character Stage -->
      <section class="stage-column" aria-label="Interactive Character Stage">
        <div class="mode-switcher-row">
          <div class="mode-tabs" role="tablist" aria-label="Character Display Mode">
            <button class="mode-btn active" id="mode-rig3d" data-mode="rig3d" type="button">✦ 3D Rig Prototype</button>
            <button class="mode-btn" id="mode-glb" data-mode="glb" type="button" style="display:none;">Custom .GLB</button>
          </div>
          <span class="stage-mode-note" id="stage-mode-note">Rig 3D Three.js interaktif &amp; lip-sync real-time</span>
        </div>

        <div id="viewport-frame" class="viewport-frame">
          <div id="three-canvas-host"></div>
          <button id="kiosk-exit" class="kiosk-exit" type="button" title="Keluar Layar Lebar" aria-label="Keluar Layar Lebar" hidden>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
          <div id="glb-drop-overlay" class="glb-drop-overlay">
            <div>
              <strong>Lepaskan file .GLB / .GLTF di sini</strong>
              <span>Model 3D sculpted Anda akan diskalakan otomatis ke 2.40 HU &amp; ditampilkan di panggung PBR.</span>
            </div>
          </div>

          <!-- Top Floating Camera Turnaround & Backdrop Controls -->
          <div class="stage-top-bar">
            <div class="pill-bar" role="group" aria-label="Turnaround Camera Views">
              <button class="stage-chip-btn" data-cam="front" id="cam-front">Front</button>
              <button class="stage-chip-btn active" data-cam="threeQuarter" id="cam-3q">3/4 Front</button>
              <button class="stage-chip-btn" data-cam="side" id="cam-side">Side</button>
              <button class="stage-chip-btn" data-cam="back" id="cam-back">Back</button>
              <button class="stage-chip-btn" data-cam="top" id="cam-top">Top</button>
            </div>

            <div class="pill-bar" role="group" aria-label="Viewport Backdrop">
              <button class="stage-chip-btn active" data-bg="studio" id="bg-studio">Studio</button>
              <button class="stage-chip-btn" data-bg="sky" id="bg-sky">Sky</button>
              <button class="stage-chip-btn" data-bg="parchment" id="bg-parchment">Paper</button>
            </div>
          </div>

          <!-- Bottom Floating LookDev Overlays & Live Telemetry -->
          <div class="stage-bottom-bar">
            <div class="pill-bar" role="group" aria-label="LookDev Overlays">
              <button class="stage-chip-btn" id="toggle-rotate" title="Auto-rotate Turntable">Auto-Turn</button>
              <button class="stage-chip-btn" id="toggle-proportion" title="Show 2.4 HU Proportion Guide">2.4 HU</button>
              <button class="stage-chip-btn" id="toggle-silhouette" title="Silhouette Readability Test">Silhouette</button>
              <button class="stage-chip-btn" id="toggle-rig" title="Show 3D Rig Hierarchy (3D Mode)">Rig</button>
              <button class="stage-chip-btn" id="toggle-wireframe" title="Toggle Mesh Wireframe (3D Mode)">Wireframe</button>
            </div>

            <div class="viewport-stats" id="viewport-stats" aria-live="polite">
              <span id="stat-lod">LOD0</span>
              <span>·</span>
              <span id="stat-tris">—</span>
              <span>·</span>
              <span id="stat-verts">—</span>
            </div>
          </div>
        </div>

        <div class="stage-hint">
          <span id="stage-hint-text"><strong>Drag</strong> putar 360° · <strong>Scroll</strong> zoom · Coba tab <strong>Animasi &amp; Skill</strong> untuk menyuruh Angkasa berbicara</span>
          <span class="identity-indicator"><span class="identity-dot"></span> GDD v1.1 Procedural Rig</span>
        </div>
      </section>

      <!-- Right Tabbed Character Bible Inspector -->
      <section class="inspector-column" aria-label="Character Design Bible Inspector">
        <nav class="tab-strip" role="tablist" aria-label="Design Bible Sections">
          ${TABS.map(
            (t, idx) =>
              `<button class="tab-btn ${idx === 0 ? 'active' : ''}" role="tab" aria-selected="${idx === 0}" data-tab="${t.id}" id="tab-${t.id}">${t.label}</button>`
          ).join('')}
        </nav>

        <div id="tab-content-host"></div>
      </section>
    </main>

    <div id="toast" class="toast" role="status" aria-live="polite"></div>
  `;
}

export function buildTabHtml(tabId, appState) {
  switch (tabId) {
    case 'design':
      return buildDesignTab(appState);
    case 'proportions':
      return buildProportionsTab(appState);
    case 'palette':
      return buildPaletteTab();
    case 'customize':
      return buildCustomizeTab(appState);
    case 'animate':
      return buildAnimateTab(appState);
    case 'engine':
      return buildEngineTab();
    default:
      return buildDesignTab(appState);
  }
}

function buildDesignTab(state) {
  const region = SHEET_REGIONS.find((r) => r.id === state.sheetRegion) || SHEET_REGIONS[0];
  return `
    <article class="panel-card">
      <p class="section-eyebrow">Section 1 &amp; 13 · Official Identity</p>
      <h2 class="section-title">${CHARACTER_IDENTITY.name} — ${CHARACTER_IDENTITY.title}</h2>
      <p class="body-text">${CHARACTER_IDENTITY.description}</p>

      <div class="meta-grid">
        <div class="meta-item"><span class="meta-label">Archetype</span><span class="meta-value">${CHARACTER_IDENTITY.archetype}</span></div>
        <div class="meta-item"><span class="meta-label">Visual Direction</span><span class="meta-value">${CHARACTER_IDENTITY.visualDirection}</span></div>
        <div class="meta-item"><span class="meta-label">Target Platform</span><span class="meta-value">${CHARACTER_IDENTITY.platforms}</span></div>
        <div class="meta-item"><span class="meta-label">Kamera</span><span class="meta-value">${CHARACTER_IDENTITY.camera}</span></div>
      </div>

      <blockquote class="motto-quote">
        "${CHARACTER_IDENTITY.visionNote}"
        <strong>${CHARACTER_IDENTITY.motto}</strong>
      </blockquote>

      <h3 class="subsection-title">8 Kepribadian Utama</h3>
      <div class="trait-grid">
        ${CHARACTER_IDENTITY.traits
          .map((t) => `<div class="trait-chip"><strong>${t.name}</strong><span>${t.id}</span></div>`)
          .join('')}
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 2 · Official Reference Sheet</p>
      <h2 class="section-title">Lembar Model Karakter Resmi</h2>
      <p class="body-text">Pilih area di bawah untuk memfokuskan lembar referensi resmi dan membandingkannya langsung dengan model 3D di sebelah kiri.</p>

      <div class="region-btns" role="group" aria-label="Sheet Zoom Regions">
        ${SHEET_REGIONS.map(
          (r) =>
            `<button class="mini-btn ${r.id === region.id ? 'active' : ''}" data-sheet-region="${r.id}" id="sheet-region-${r.id}">${r.label}</button>`
        ).join('')}
      </div>

      <div class="sheet-viewer-box">
        <img
          id="ref-sheet-img"
          src="${modelSheetUrl}"
          alt="Lembar Model Karakter Resmi Burung Angkasa — Turn Around, Expressions, Pose & Action, Accessories & Details, Color Palette"
          style="transform-origin: ${region.origin}; transform: ${region.transform};"
        />
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 10 · Character Design Rules</p>
      <h2 class="section-title">10 Elemen Wajib (Tidak Boleh Berubah)</h2>
      <ul class="rule-list">
        ${IMMUTABLE_RULES.map(
          (rule, i) => `<li class="rule-item"><span class="rule-num">${String(i + 1).padStart(2, '0')}</span><span>${rule}</span></li>`
        ).join('')}
      </ul>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 11 · World Integration</p>
      <h2 class="section-title">7 Wilayah Avessia</h2>
      <div class="material-list">
        ${CHARACTER_IDENTITY.avessiaRegions
          .map(
            (reg, i) => `
          <div class="material-row" style="cursor:default;">
            <span class="pipeline-step">${i + 1}</span>
            <div class="material-info">
              <strong>${reg.name}</strong>
              <span>${reg.theme}</span>
            </div>
            <span class="status-tag">${reg.costume}</span>
          </div>`
          )
          .join('')}
      </div>
    </article>
  `;
}

function buildProportionsTab(state) {
  const widths = [42, 40, 19, 100];
  const cls = ['', 'amber', 'chestnut', ''];
  return `
    <article class="panel-card">
      <p class="section-eyebrow">Section 4 · Stylized Cartoon 3D</p>
      <h2 class="section-title">Proporsi Karakter (2.40 Head Units)</h2>
      <p class="body-text">Proporsi maskot kepala besar, tubuh kompak, sayap lebar, dan kaki pendek kokoh. Aktifkan overlay <strong>2.4 HU</strong> atau <strong>Silhouette</strong> pada toolbar viewport untuk uji keterbacaan visual.</p>

      <div class="ratio-bars">
        ${PROPORTION_SEGMENTS.map(
          (seg, idx) => `
          <div>
            <div class="ratio-row">
              <strong>${seg.label}</strong>
              <code>${seg.range} · ${seg.ratio}</code>
            </div>
            <div class="ratio-track">
              <div class="ratio-fill ${cls[idx]}" style="width: ${widths[idx]}%;"></div>
            </div>
            <span class="body-text" style="font-size:11.5px;">${seg.note}</span>
          </div>`
        ).join('')}
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 9 · Optimization &amp; LOD</p>
      <h2 class="section-title">Level of Detail (PC &amp; Android)</h2>
      <p class="body-text">Ubah tingkat resolusi geometri secara real-time di bawah. Bentuk kepala, mata, goggles, sayap, dan siluet utama tetap dipertahankan di semua level.</p>

      <div class="lod-switcher">
        ${Object.entries(LOD_SPECS)
          .map(
            ([key, spec]) => `
          <button class="lod-card ${state.lod === key ? 'active' : ''}" data-lod="${key}" id="lod-btn-${key}">
            <strong>${key}</strong>
            <span>${spec.useCase}</span>
          </button>`
          )
          .join('')}
      </div>
      <p class="body-text" style="margin-top:10px; font-size:12px;">
        <strong>Target Budget Produksi ${state.lod}:</strong> ${LOD_SPECS[state.lod].targetBudget}
      </p>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 9 · Rigging Specification</p>
      <h2 class="section-title">Hierarki Skeletal &amp; Face Rig</h2>
      <p class="body-text">Klik tombol <strong>Rig</strong> pada toolbar viewport untuk menampilkan struktur bone pivot aktif di dalam model 3D.</p>
      <div class="trait-grid" style="grid-template-columns: 1fr;">
        ${RIG_HIERARCHY.map(
          (g) => `
          <div class="trait-chip">
            <strong>${g.group}</strong>
            <span>${g.joints.join(' · ')}</span>
          </div>`
        ).join('')}
      </div>
    </article>
  `;
}

function buildPaletteTab() {
  return `
    <article class="panel-card">
      <p class="section-eyebrow">Model Sheet · Master Swatches</p>
      <h2 class="section-title">6 Warna Utama (Sampled Referensi)</h2>
      <p class="body-text">Diambil langsung dari palet resmi pada sudut kiri bawah <em>Lembar_Model_Karakter_Burung_Angkasa.png</em>. Klik warna untuk menyalin kode Hex.</p>
      <div class="master-swatches">
        ${MASTER_SHEET_SWATCHES.map(
          (sw) => `
          <button class="swatch-pill" data-copy-hex="${sw.hex}" title="Klik untuk salin ${sw.hex}">
            <span class="swatch-dot" style="background:${sw.hex};"></span>
            <span class="swatch-meta">
              <strong>${sw.name}</strong>
              <code>${sw.hex}</code>
            </span>
          </button>`
        ).join('')}
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 3 &amp; 9 · Official Component Materials</p>
      <h2 class="section-title">10 Material PBR &amp; Komponen</h2>
      <p class="body-text">Klik baris komponen untuk menyorot bagian tersebut secara langsung di model 3D, atau klik tombol Hex untuk menyalin warna.</p>
      <div class="material-list">
        ${OFFICIAL_COLOR_TABLE.map(
          (item) => `
          <div class="material-row" data-highlight-part="${item.id}" role="button" tabindex="0">
            <span class="swatch-dot" style="background:${item.hex};"></span>
            <div class="material-info">
              <strong>${item.component} — ${item.colorName}</strong>
              <span>${item.materialType} · Roughness ${item.roughness}${item.immutable ? ' · Wajib' : ''}</span>
            </div>
            <button class="material-hex-btn" data-copy-hex="${item.hex}" type="button">${item.hex}</button>
          </div>`
        ).join('')}
      </div>
    </article>
  `;
}

function buildCustomizeTab(state) {
  const cloud = cloudInfo();
  return `
    <article class="panel-card">
      <p class="section-eyebrow">Section 8 · Character Customization</p>
      <h2 class="section-title">Default Skin &amp; 8 Kostum Unlockable</h2>
      <div class="identity-lock-banner">
        <span class="identity-dot" style="flex-shrink:0;"></span>
        <span><strong>Identity Lock Aktif:</strong> Kustomisasi hanya mengubah pakaian, goggles, aksesori &amp; efek kosmetik — kepala elang, bulu krem, paruh oranye, dan siluet aviator tetap utuh (Section 10).</span>
      </div>

      <div class="costume-grid">
        ${COSTUME_PRESETS.map(
          (c) => `
          <button class="costume-card ${state.costumeId === c.id ? 'active' : ''}" data-costume="${c.id}" id="costume-${c.id}">
            <div class="costume-swatches">
              <span style="background:${c.colors.hoodie};"></span>
              <span style="background:${c.colors.hat};"></span>
              <span style="background:${c.colors.shorts};"></span>
              <span style="background:${c.colors.accent};"></span>
            </div>
            <strong>${c.name}</strong>
            <small>${c.region}</small>
          </button>`
        ).join('')}
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Live LookDev Mixer</p>
      <h2 class="section-title">Kustomisasi Warna &amp; Aksesori</h2>
      <div class="customizer-controls">
        <div class="control-field">
          <label for="pick-hoodie">Warna Hoodie</label>
          <div class="color-input-wrap">
            <input id="pick-hoodie" type="color" value="${state.customColors.hoodie}" data-color-part="hoodie" />
            <code id="hex-hoodie">${state.customColors.hoodie.toUpperCase()}</code>
          </div>
        </div>
        <div class="control-field">
          <label for="pick-hat">Warna Topi Aviator</label>
          <div class="color-input-wrap">
            <input id="pick-hat" type="color" value="${state.customColors.hat}" data-color-part="hat" />
            <code id="hex-hat">${state.customColors.hat.toUpperCase()}</code>
          </div>
        </div>
        <div class="control-field">
          <label for="pick-shorts">Warna Celana Khaki</label>
          <div class="color-input-wrap">
            <input id="pick-shorts" type="color" value="${state.customColors.shorts}" data-color-part="shorts" />
            <code id="hex-shorts">${state.customColors.shorts.toUpperCase()}</code>
          </div>
        </div>
        <div class="control-field">
          <label for="pick-lens">Tint Lensa Goggles</label>
          <div class="color-input-wrap">
            <input id="pick-lens" type="color" value="${state.customColors.gogglesLens}" data-color-part="gogglesLens" />
            <code id="hex-lens">${state.customColors.gogglesLens.toUpperCase()}</code>
          </div>
        </div>
        <div class="control-field">
          <label for="select-accessory">Aksesori Regional</label>
          <select id="select-accessory">
            ${ACCESSORY_OPTIONS.map(
              (a) => `<option value="${a.id}" ${state.accessory === a.id ? 'selected' : ''}>${a.label}</option>`
            ).join('')}
          </select>
        </div>
        <div class="control-field">
          <label for="select-vfx">Efek Kosmetik</label>
          <select id="select-vfx">
            ${VFX_OPTIONS.map(
              (v) => `<option value="${v.id}" ${state.vfx === v.id ? 'selected' : ''}>${v.label}</option>`
            ).join('')}
          </select>
        </div>
      </div>

      <div style="margin-top:12px;">
        <button id="btn-reset-costume" class="btn-secondary" type="button">Reset ke Default Explorer Outfit</button>
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Cloud · Supabase</p>
      <h2 class="section-title">Preset Look-Dev &amp; Storage Model</h2>
      <p class="body-text">${
        cloud.enabled
          ? `Terhubung ke <strong>${cloud.note}</strong> — bucket <code>rig-exports</code>, baris tersekat pada owner <code>studio-local</code> lewat Row Level Security.`
          : 'Belum terhubung. Jalankan SQL di <code>supabase/migrations</code>, lalu isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di file <code>.env.local</code> dan start ulang <code>npm run dev</code>.'
      }</p>
      <div class="ai-row">
        <button class="mini-btn" id="btn-cloud-save-preset" type="button" ${cloud.enabled ? '' : 'disabled'}>Simpan Preset</button>
        <button class="mini-btn" id="btn-cloud-load-preset" type="button" ${cloud.enabled ? '' : 'disabled'}>Muat Preset Terakhir</button>
        <button class="mini-btn" id="btn-cloud-upload-glb" type="button" ${cloud.enabled ? '' : 'disabled'}>Unggah .GLB ke Storage</button>
      </div>
      <p class="ai-status ${cloud.enabled ? 'active' : ''}" id="cloud-status">${
        cloud.enabled ? 'Siap sinkron.' : 'Mode lokal: preset hanya hidup di halaman ini.'
      }</p>
    </article>
  `;
}

function buildAnimateTab(state) {
  const categories = ['Basic Movement', 'Personality', 'Adventure', 'Emotional'];
  const activeAnim = ANIMATION_LIBRARY.find((a) => a.id === state.animId) || ANIMATION_LIBRARY[0];
  const activeExpr = EXPRESSIONS.find((e) => e.id === state.expressionId) || EXPRESSIONS[0];

  const smEdgesSvg = STATE_MACHINE_EDGES.map((edge) => {
    const a = STATE_MACHINE_NODES.find((n) => n.id === edge.from);
    const b = STATE_MACHINE_NODES.find((n) => n.id === edge.to);
    return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#9C9281" stroke-width="1.8" marker-end="url(#sm-arrow)" />`;
  }).join('');

  const smNodesSvg = STATE_MACHINE_NODES.map((n) => {
    const active = activeAnim.stateNode === n.id;
    return `
      <g class="sm-node ${active ? 'active' : ''}" data-anim="${n.animId}" role="button" tabindex="0">
        <rect x="${n.x - 35}" y="${n.y - 16}" width="70" height="32" rx="8" />
        <text x="${n.x}" y="${n.y}">${n.label}</text>
      </g>`;
  }).join('');

  const speeds = [
    { val: 0.25, label: '0.25× Slow-Mo' },
    { val: 0.5, label: '0.5×' },
    { val: 1.0, label: '1.0× Normal' },
    { val: 1.5, label: '1.5×' },
  ];
  const springs = [
    { val: 0.0, label: '0% Kaku (Tanpa Fisika)' },
    { val: 1.0, label: '100% Natural Avian' },
    { val: 1.5, label: '150% Stylized Bounce' },
  ];
  const speechLines = [
    { label: 'Sapa', text: 'Halo! Aku Angkasa. Siap menjelajahi tujuh wilayah Avessia bersamaku?' },
    { label: 'Semangat', text: 'Ayo, sayapku sudah tidak sabar! Kita terbang ke Cloudspire Peaks hari ini.' },
    { label: 'Ragu', text: 'Hmm... kompas ini menunjukkan arah reruntuhan di Sunveil Dunes.' },
  ];
  const realismLevels = [
    { val: 0, label: 'Mati' },
    { val: 0.5, label: 'Ringan' },
    { val: 1, label: 'Penuh' },
    { val: 1.5, label: 'Ekspresif' },
  ];

  return `
    <article class="panel-card">
      <p class="section-eyebrow">Live Biomechanics · Realistic Motion V2</p>
      <h2 class="section-title">Kontrol Fisika &amp; Realisme Gerak</h2>
      <p class="body-text">Uji perbedaan gerak robotik vs fisika pegas teredam secara langsung. Gunakan <strong>0.25× Slow-Mo</strong> di mode <strong>3D Rig Prototype</strong> untuk melihat tekukan lutut/engkel, <em>figure-8 wingbeat</em>, dan ayunan susulan telinga topi serta bulu ekor.</p>

      <h3 class="subsection-title">Kecepatan Putar (Time Scale)</h3>
      <div class="region-btns" style="margin-top:4px;">
        ${speeds
          .map(
            (sp) =>
              `<button class="mini-btn ${Math.abs(state.timeScale - sp.val) < 0.01 ? 'active' : ''}" data-timescale="${sp.val}" id="speed-${String(sp.val).replace('.', '_')}">${sp.label}</button>`
          )
          .join('')}
      </div>

      <h3 class="subsection-title">Intensitas Fisika Sekunder (Spring &amp; Inersia)</h3>
      <div class="region-btns" style="margin-top:4px;">
        ${springs
          .map(
            (sr) =>
              `<button class="mini-btn ${Math.abs(state.springIntensity - sr.val) < 0.01 ? 'active' : ''}" data-spring="${sr.val}" id="spring-${Math.round(sr.val * 100)}">${sr.label}</button>`
          )
          .join('')}
      </div>

      <h3 class="subsection-title">Uji Bicara (Lip-Sinkron Paruh, Tangan &amp; Mata)</h3>
      <p class="body-text">Tulis kalimat lalu klik <strong>Bicara</strong>. Paruh bawah, rahang atas, dan lidah mengikuti suku kata suara browser; sayap ikut bergerak mengikuti kata yang diucapkan (aku / kamu / halo / tidak), dan alis, kedip, serta tatapan mata mengikuti iramanya.</p>
      <textarea class="speech-input" id="speech-text" rows="3" maxlength="300" placeholder="Tulis kalimat untuk Angkasa...">${speechLines[0].text}</textarea>
      <div class="region-btns" style="margin-top:8px;">
        <button class="mini-btn" id="btn-speech-say">Bicara</button>
        <button class="mini-btn" id="btn-speech-stop">Stop</button>
        ${speechLines
          .map((ln, i) => `<button class="mini-btn" data-speech-line="${i}" data-speech-text="${ln.text}" id="speech-line-${i}">${ln.label}</button>`)
          .join('')}
      </div>

      <h3 class="subsection-title">Otak AI (Google AI Studio · Gemini)</h3>
      <p class="body-text">Tempel API key dari <strong>aistudio.google.com/apikey</strong>. Key hanya disimpan di browser ini (localStorage) dan tidak pernah ikut ke repo atau commit. Setelah terisi, Angkasa menyusun jawabannya sendiri lalu mengucapkannya dengan lip-sync paruh, gesture sayap per kata, dan ekspresi mata.</p>
      <div class="ai-row">
        <input class="ai-input" id="gemini-key" type="password" maxlength="160" placeholder="Tempel API key AI Studio" autocomplete="off" spellcheck="false" />
        <button class="mini-btn" id="btn-gemini-save">Simpan Key</button>
        <button class="mini-btn" id="btn-gemini-clear">Hapus</button>
      </div>
      <p class="ai-status ${state.aiKeySet ? 'active' : ''}" id="gemini-status">
        ${state.aiKeySet ? 'Key tersimpan di browser ini — Angkasa bisa berpikir.' : 'Belum ada key — Angkasa hanya bicara dari teks yang kamu tulis.'}
      </p>
      <div class="ai-row">
        <input class="ai-input" id="ai-question" maxlength="180" placeholder="Tanya Angkasa sesuatu..." autocomplete="off" />
        <button class="mini-btn" id="btn-ai-ask">Tanya &amp; Bicarakan</button>
      </div>

      <h3 class="subsection-title">Intensitas Gerakan Humanis</h3>
      <div class="region-btns" style="margin-top:4px;">
        ${realismLevels
          .map(
            (rl) =>
              `<button class="mini-btn ${Math.abs((state.realism === undefined ? 1 : state.realism) - rl.val) < 0.01 ? 'active' : ''}" data-realism="${rl.val}" id="realism-${Math.round(rl.val * 100)}">${rl.label}</button>`
          )
          .join('')}
      </div>

      <div class="bio-badges">
        <span class="bio-badge">4-Phase Foot IK</span>
        <span class="bio-badge">Figure-8 Wingbeat</span>
        <span class="bio-badge">Ear-Flap &amp; Tail Springs</span>
        <span class="bio-badge">Head Stabilization &amp; Eye Saccades</span>
        <span class="bio-badge">Napas Asimetris</span>
        <span class="bio-badge">Kontraposta Bobot Badan</span>
        <span class="bio-badge">Kepala Mengikuti Kamera</span>
        <span class="bio-badge">Sayap &amp; Bulu Susulan</span>
        <span class="bio-badge">Gesture Sayap Per Kata</span>
        <span class="bio-badge">Kedip &amp; Alis Sinkron Bicara</span>
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 9 · Animation State Machine</p>
      <h2 class="section-title">Alur Transisi Animasi Interaktif</h2>
      <p class="body-text">Klik node state machine untuk menguji transisi gerakan langsung pada model 3D.</p>
      <div class="sm-container">
        <svg class="sm-svg" viewBox="0 0 400 192" xmlns="http://www.w3.org/2000/svg" aria-label="Animation State Machine Diagram">
          <defs>
            <marker id="sm-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="#9C9281" />
            </marker>
          </defs>
          ${smEdgesSvg}
          ${smNodesSvg}
        </svg>
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 6 · Character Animation Library</p>
      <h2 class="section-title">Pose &amp; Aksi (${activeAnim.name})</h2>
      <p class="body-text">${activeAnim.desc}</p>
      ${categories
        .map((cat) => {
          const items = ANIMATION_LIBRARY.filter((a) => a.category === cat);
          return `
            <h3 class="subsection-title">${cat}</h3>
            <div class="region-btns" style="margin-top:4px;">
              ${items
                .map(
                  (a) =>
                    `<button class="mini-btn ${state.animId === a.id ? 'active' : ''}" data-anim="${a.id}" id="anim-${a.id}">${a.name}</button>`
                )
                .join('')}
            </div>`;
        })
        .join('')}
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 5 · Facial Expression Rig</p>
      <h2 class="section-title">16 Ekspresi Resmi (${activeExpr.name})</h2>
      <p class="body-text">${activeExpr.desc}</p>
      <h3 class="subsection-title">9 Ekspresi Model Sheet</h3>
      <div class="expr-grid">
        ${EXPRESSIONS.filter((e) => e.category === 'Official')
          .map(
            (e) =>
              `<button class="expr-btn ${state.expressionId === e.id ? 'active' : ''}" data-expr="${e.id}" id="expr-${e.id}">${e.name}</button>`
          )
          .join('')}
      </div>
      <h3 class="subsection-title">7 Ekspresi Gameplay</h3>
      <div class="expr-grid">
        ${EXPRESSIONS.filter((e) => e.category === 'Gameplay')
          .map(
            (e) =>
              `<button class="expr-btn ${state.expressionId === e.id ? 'active' : ''}" data-expr="${e.id}" id="expr-${e.id}">${e.name}</button>`
          )
          .join('')}
      </div>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 7 · Special Character Gameplay</p>
      <h2 class="section-title">Preview 5 Kemampuan Khusus 3D</h2>
      <p class="body-text">Klik kemampuan untuk mengaktifkan atau menonaktifkan simulasi efek 3D langsung di sekitar Angkasa.</p>
      <div class="ability-grid">
        ${SPECIAL_ABILITIES.map(
          (ab) => `
          <button class="ability-btn ${state.abilityId === ab.id ? 'active' : ''}" data-ability="${ab.id}" id="ability-${ab.id}">
            <span class="ability-swatch" style="background:${ab.color};"></span>
            <span class="ability-copy">
              <strong>${ab.name} · ${ab.subtitle}</strong>
              <span>${ab.desc}</span>
            </span>
          </button>`
        ).join('')}
      </div>
    </article>
  `;
}

function buildEngineTab() {
  return `
    <article class="panel-card">
      <p class="section-eyebrow">Cara Mendapatkan 3D Sculpted 1:1 Persis</p>
      <h2 class="section-title">Membuat Mesh 3D Asli (.GLB) dari Model Sheet</h2>
      <p class="body-text"><strong>Mengapa mode 3D Rig Prototype berbeda dari gambar asli?</strong> Karena tanpa file mesh 3D (<code>.glb/.fbx</code>), kode Three.js hanya bisa merangkai bentuk primitif geometris. Untuk mendapatkan kualitas sculpted Pixar persis seperti karakter asli:</p>
      <ol class="pipeline-list" style="margin-top:10px;">
        <li class="pipeline-item">
          <span class="pipeline-step">1</span>
          <span class="pipeline-copy">
            <strong>Generate Base Mesh 3D (Gratis)</strong>
            <span>Gunakan potongan <em>Front / 3/4 / Side / Back</em> dari lembar ini di <strong>Hunyuan3D-2</strong> (open-source gratis) atau <strong>Tripo3D / Meshy</strong> (free tier) untuk menghasilkan file <code>.glb</code> organik.</span>
          </span>
        </li>
        <li class="pipeline-item">
          <span class="pipeline-step">2</span>
          <span class="pipeline-copy">
            <strong>Retopology &amp; Rig di Blender 4.x (Gratis)</strong>
            <span>Rapikan LOD0–LOD2, UV texture, dan 16 blendshape ekspresi, lalu ekspor sebagai <code>.glb</code>.</span>
          </span>
        </li>
        <li class="pipeline-item">
          <span class="pipeline-step">3</span>
          <span class="pipeline-copy">
            <strong>Import ke Viewer &amp; Godot Engine 4.x</strong>
            <span>Klik tombol <strong>Import .GLB</strong> di kanan atas (atau <em>drag &amp; drop</em> ke kanvas) untuk langsung menguji model sculpted Anda di panggung PBR ini, lalu gunakan di Godot 4.x!</span>
          </span>
        </li>
      </ol>
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Rekomendasi Arsitektur Gratis</p>
      <h2 class="section-title">Stack 3D Terbaik untuk PC &amp; Android</h2>
      <p class="body-text">Untuk membangun <strong>ANGKASA: Guardians of the Lost World</strong> dengan kualitas <em>Premium Stylized 3D</em> secara <strong>100% gratis tanpa royalti</strong>, kombinasi paling ideal adalah:</p>
      <blockquote class="motto-quote">
        <strong>Blender 4.x (Modeling &amp; Rig) → .GLB (glTF 2.0) → Godot Engine 4.x (Game PC &amp; Android)</strong>
        Sementara <strong>Three.js (WebGL2)</strong> dipakai pada aplikasi web ini untuk Design Bible interaktif yang ringan dan mudah dibagikan.
      </blockquote>

      ${ENGINE_COMPARISON.map(
        (eng) => `
        <div class="engine-card ${eng.recommended ? 'recommended' : ''}">
          <div class="engine-card-head">
            <strong>${eng.name}</strong>
            <span class="engine-badge">${eng.role}</span>
          </div>
          <div class="engine-meta">
            <div><b>Lisensi:</b> ${eng.license}</div>
            <div><b>Ukuran:</b> ${eng.size}</div>
            <div><b>Platform:</b> ${eng.platforms}</div>
            <div><b>Kualitas:</b> ${eng.quality}</div>
          </div>
          <p class="body-text" style="margin-top:6px; font-size:11.5px;">${eng.pros}</p>
        </div>`
      ).join('')}
    </article>

    <article class="panel-card">
      <p class="section-eyebrow">Section 12 · Production Priority</p>
      <h2 class="section-title">10 Tahap Produksi Karakter</h2>
      <ul class="pipeline-list">
        ${PRODUCTION_PRIORITIES.map(
          (p) => `
          <li class="pipeline-item">
            <span class="pipeline-step">${p.step}</span>
            <span class="pipeline-copy">
              <strong>${p.title}</strong>
              <span>${p.note}</span>
            </span>
            <span class="status-tag ${p.status.toLowerCase()}">${p.status}</span>
          </li>`
        ).join('')}
      </ul>
    </article>
  `;
}
