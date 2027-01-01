/**
 * Authentic 1:1 Character Stage Renderer (HTML5 Canvas2D high-DPI)
 * Displays the official alpha-matted Angkasa character art with:
 * - Interactive 8-angle drag-to-rotate 360° turntable (all 5 official views + mirrored pairs)
 * - Official Action Pose cutouts (Welcome, Pointing, Jumping, Thinking, Thumbs Up, Running)
 * - Live selective HSV costume recoloring (Hoodie, Cap/Suspenders, Shorts) preserving original shading & folds
 * - Official 9-Expression portrait PiP card inside the stage
 * - 2.4 HU Proportion Guide overlay & pure Silhouette Readability Test
 * - Animated 2D canvas VFX for all 5 Special Gameplay Abilities & costume aura motes
 */
import { buildAngkasaCharacter } from '../three/angkasaModel.js';
import { createAngkasaMaterials } from '../three/materials.js';
import { applyBodyAnimation } from '../three/animations.js';
import { EXPRESSIONS } from '../data/gddData.js';
import { TURNAROUND_SPRITES, POSE_SPRITES, EXPRESSION_SPRITES } from '../data/spriteAssets.js';

const TURNTABLE_SLOTS = [
  { key: 'turn_front', mirror: false, label: 'Front' },
  { key: 'turn_3q_front', mirror: false, label: '3/4 Front' },
  { key: 'turn_side', mirror: false, label: 'Side R' },
  { key: 'turn_3q_back', mirror: true, label: '3/4 Back R' },
  { key: 'turn_back', mirror: false, label: 'Back' },
  { key: 'turn_3q_back', mirror: false, label: '3/4 Back L' },
  { key: 'turn_side', mirror: true, label: 'Side L' },
  { key: 'turn_3q_front', mirror: true, label: '3/4 Front L' },
];

function hexToHsv(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgbToHsv(r, g, b);
}

function rgbToHsv(r, g, b) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d > 1e-5) {
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (mx === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = mx === 0 ? 0 : d / mx;
  return [h, s, mx];
}

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}


// ---- 2.5D puppet driven by the real 3D rig solver (headless) ----
const PUPPET_LOCOMOTION = new Set(['walk', 'run', 'sprint']);
let puppetRig = null;
function getPuppetRig() {
  if (!puppetRig) {
    puppetRig = buildAngkasaCharacter(createAngkasaMaterials(), { sphere: 6, cyl: 6, torus: 6, radial: 6 });
  }
  return puppetRig;
}
function readPuppetPose(animId, t, dt, exprId) {
  const rig = getPuppetRig();
  const expr = EXPRESSIONS.find((e) => e.id === exprId) || EXPRESSIONS[0];
  applyBodyAnimation(rig, animId, expr.params, t, dt);
  const leg = (l) => {
    const a1 = l.rotation.x;
    const a2 = a1 + l.kneePivot.rotation.x;
    const a3 = a2 + l.anklePivot.rotation.x;
    return {
      a1, a2, a3,
      z: -(0.17 * Math.sin(a1) + 0.2 * Math.sin(a2)),
      y: l.position.y - (0.17 * Math.cos(a1) + 0.2 * Math.cos(a2)),
    };
  };
  return {
    hipsY: rig.hips.position.y,
    rootY: rig.root.position.y,
    rootRotX: rig.root.rotation.x,
    rootRotZ: rig.root.rotation.z,
    lean: rig.spine.rotation.x + rig.hips.rotation.x + rig.root.rotation.x,
    sway: rig.spine.rotation.z + rig.hips.rotation.z + rig.root.rotation.z,
    headX: rig.headPivot.rotation.x,
    headY: rig.headPivot.rotation.y,
    legL: leg(rig.legPivots.left),
    legR: leg(rig.legPivots.right),
  };
}

export function createAuthenticStage(hostEl, onAngleChange) {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.cursor = 'grab';
  canvas.style.touchAction = 'none';
  hostEl.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // Expression Portrait PiP card overlaid in bottom-right above stats
  const exprCard = document.createElement('div');
  exprCard.className = 'expr-pip-card';
  exprCard.innerHTML = `<img id="expr-pip-img" alt="Official expression preview" /><span id="expr-pip-label">Happy</span>`;
  hostEl.appendChild(exprCard);
  const exprPipImg = exprCard.querySelector('#expr-pip-img');
  const exprPipLabel = exprCard.querySelector('#expr-pip-label');

  // Preload all turnaround + pose images
  const images = {};
  const loadedPromises = [];
  Object.entries(TURNAROUND_SPRITES).forEach(([k, url]) => {
    loadedPromises.push(loadImage(url).then((img) => { images[k] = img; }));
  });
  Object.entries(POSE_SPRITES).forEach(([k, url]) => {
    if (!images[`pose_${k}`]) {
      loadedPromises.push(loadImage(url).then((img) => { images[`pose_${k}`] = img; }));
    }
  });
  Object.entries(EXPRESSION_SPRITES).forEach(([k, url]) => {
    loadedPromises.push(loadImage(url).then((img) => { images[`expr_${k}`] = img; }));
  });
  Promise.all(loadedPromises).then(() => {
    if (EXPRESSION_SPRITES[state.expressionId]) {
      exprPipImg.src = EXPRESSION_SPRITES[state.expressionId];
    }
  });

  // Offscreen cache for selectively recolored / silhouetted sprites
  const processedCache = new Map();

  const state = {
    visible: true,
    angleIndex: 1, // Default: 3/4 Front
    puppetAnimId: null, // When set, the 2.5D puppet is driven by the SAME solver as the 3D rig
    poseAnimId: null, // When set, displays official Action Pose cutout
    expressionId: 'happy',
    showExprPip: false,
    costumeId: 'default',
    customColors: {
      hoodie: '#84AE2B',
      hat: '#6E7B32',
      shorts: '#BD9660',
      gogglesLens: '#38414E',
    },
    vfxId: 'none',
    abilityId: null,
    autoRotate: false,
    proportionGuide: false,
    silhouette: false,
    backdrop: 'studio',
    timeScale: 1.0,
    springIntensity: 1.0,
  };

  function getProcessedSprite(cacheKey, img) {
    const colorSig = state.silhouette
      ? 'SIL'
      : state.costumeId === 'default' &&
          state.customColors.hoodie.toUpperCase() === '#84AE2B' &&
          state.customColors.hat.toUpperCase() === '#6E7B32' &&
          state.customColors.shorts.toUpperCase() === '#BD9660'
        ? 'ORIG'
        : `${state.customColors.hoodie}|${state.customColors.hat}|${state.customColors.shorts}`;

    const fullKey = `${cacheKey}::${colorSig}`;
    if (processedCache.has(fullKey)) return processedCache.get(fullKey);
    if (colorSig === 'ORIG') return img;

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(img, 0, 0);

    const imgData = octx.getImageData(0, 0, w, h);
    const data = imgData.data;

    if (state.silhouette) {
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 22) {
          data[i] = 20;
          data[i + 1] = 23;
          data[i + 2] = 26;
        }
      }
      octx.putImageData(imgData, 0, 0);
    } else {
      const [hoodieH, hoodieS, hoodieV] = hexToHsv(state.customColors.hoodie);
      const [hatH, hatS, hatV] = hexToHsv(state.customColors.hat);
      const [shortsH, shortsS, shortsV] = hexToHsv(state.customColors.shorts);

      const hoodieChanged = state.customColors.hoodie.toUpperCase() !== '#84AE2B';
      const hatChanged = state.customColors.hat.toUpperCase() !== '#6E7B32';
      const shortsChanged = state.customColors.shorts.toUpperCase() !== '#BD9660';

      for (let y = 0; y < h; y++) {
        const yFrac = y / h;
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const a = data[i + 3];
          if (a < 20) continue;

          const r = data[i] / 255;
          const g = data[i + 1] / 255;
          const b = data[i + 2] / 255;
          const [hue, sat, val] = rgbToHsv(r, g, b);

          // 1. Aviator Cap & Olive Suspenders vs Explorer Hoodie (Green/Olive hue band 56..118)
          if (hue >= 55 && hue <= 122 && sat >= 0.16 && val >= 0.1) {
            const isCap = yFrac < 0.34;
            const isSuspender = !isCap && val < 0.44 && yFrac < 0.69;
            if ((isCap || isSuspender) && hatChanged) {
              const targetS = Math.min(1, sat * (hatS / 0.52) * 0.92 + hatS * 0.08);
              const targetV = Math.min(1, val * (0.68 + hatV * 0.52));
              const [nr, ng, nb] = hsvToRgb(hatH, targetS, targetV);
              data[i] = nr;
              data[i + 1] = ng;
              data[i + 2] = nb;
            } else if (!isCap && !isSuspender && hoodieChanged && yFrac >= 0.28 && yFrac <= 0.72) {
              const targetS = Math.min(1, sat * 0.68 + hoodieS * 0.35);
              const targetV = Math.min(1, val * (0.58 + hoodieV * 0.55));
              const [nr, ng, nb] = hsvToRgb(hoodieH, targetS, targetV);
              data[i] = nr;
              data[i + 1] = ng;
              data[i + 2] = nb;
            }
          }
          // 2. Sand Khaki Adventure Shorts (Warm desaturated beige band 26..48, mid-low body)
          else if (
            shortsChanged &&
            yFrac >= 0.57 &&
            yFrac <= 0.85 &&
            hue >= 24 &&
            hue <= 49 &&
            sat >= 0.14 &&
            sat <= 0.58 &&
            val >= 0.35
          ) {
            const targetS = Math.min(1, shortsS * 0.82 + sat * 0.2);
            const targetV = Math.min(1, val * (0.62 + shortsV * 0.44));
            const [nr, ng, nb] = hsvToRgb(shortsH, targetS, targetV);
            data[i] = nr;
            data[i + 1] = ng;
            data[i + 2] = nb;
          }
        }
      }
      octx.putImageData(imgData, 0, 0);
    }

    if (processedCache.size > 36) {
      const firstKey = processedCache.keys().next().value;
      processedCache.delete(firstKey);
    }
    processedCache.set(fullKey, off);
    return off;
  }

  // Interactive Pointer Drag to Rotate 360°
  let dragging = false;
  let dragStartX = 0;
  let dragAccum = 0;
  let dragLean = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragStartX = e.clientX;
    dragAccum = 0;
    canvas.style.cursor = 'grabbing';
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    dragStartX = e.clientX;
    dragAccum += dx;
    dragLean = Math.max(-1, Math.min(1, dragAccum / 48));

    if (Math.abs(dragAccum) >= 42) {
      state.poseAnimId = null; state.puppetAnimId = null;
      const step = dragAccum > 0 ? -1 : 1;
      state.angleIndex = (state.angleIndex + step + TURNTABLE_SLOTS.length) % TURNTABLE_SLOTS.length;
      dragAccum = 0;
      if (onAngleChange) onAngleChange(TURNTABLE_SLOTS[state.angleIndex].label);
    }
  });

  function endDrag() {
    dragging = false;
    dragLean = 0;
    canvas.style.cursor = 'grab';
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Size handling
  let width = 640;
  let height = 520;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = hostEl.clientWidth || 640;
    height = hostEl.clientHeight || 520;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(hostEl);
  resize();

  const auraColors = {
    windMotes: '#DFF4FF',
    leafSpores: '#8BE063',
    sandShimmer: '#EBB759',
    snowSparkles: '#FFFFFF',
    waterBubbles: '#62D9EB',
    goldAura: '#FFD35A',
    runeOrbit: '#4CF0DC',
  };

  let rafId = 0;
  let lastNow = performance.now();
  let elapsed = 0;
  let nextAutoTurn = 0.72;
  let turnSpringVal = 0;
  let turnSpringVel = 0;
  let lastAngleIndex = state.angleIndex;

  function drawPuppet(drawImg, spriteKey, mirror, dw, dh, iw, ih, scale, cx, baseY, rawDt) {
    const id = state.puppetAnimId;
    const pose = readPuppetPose(id, elapsed, rawDt, state.expressionId);
    const spInt = state.springIntensity;
    const k = ih / 400; // sprite px per reference px
    const ppu = 210 * k; // sprite px per rig unit
    const side = spriteKey === 'turn_side';
    const dir = 1;
    ctx.save();
    ctx.translate(cx, baseY + 6);
    if (mirror) ctx.scale(-1, 1);
    ctx.scale(scale, scale);
    // sprite space: origin at feet-center, y up negative
    const offX = -iw * 0.5, offY = -ih;
    const bodyDy = -((pose.hipsY - 0.72) + pose.rootY) * ppu;
    const lean = pose.lean * dir;
    const swayAmt = pose.sway;

    const drawBody = (clipBottom) => {
      const strips = 28;
      for (let i = 0; i < strips; i++) {
        const f0 = i / strips, f1 = (i + 1) / strips;
        const sy = Math.floor(f0 * ih);
        if (clipBottom && sy > clipBottom) break;
        const sh = Math.max(1, Math.ceil((f1 - f0) * ih) + 1);
        const h = 1 - f0; // 0 feet .. 1 head
        const dx = side
          ? Math.pow(h, 1.35) * lean * ih * 0.42 * spInt + (h > 0.7 ? pose.headX * ih * 0.05 * (h - 0.7) * 3 : 0)
          : Math.pow(h, 1.2) * swayAmt * ih * 0.5 * spInt + (h > 0.7 ? pose.headY * ih * 0.04 : 0);
        ctx.drawImage(drawImg, 0, sy, iw, sh, offX + dx, offY + sy + bodyDy, iw, sh + 1);
      }
    };

    if (side) {
      const hipPivX = iw * 0.5, hipPivY = 292 * k, footTop = 326 * k;
      const drawLeg = (L, shade) => {
        const tx = L.z * ppu;
        const ty = -(L.y - 0.08) * ppu;
        ctx.save();
        if (shade < 1) ctx.filter = `brightness(${shade})`;
        ctx.beginPath();
        ctx.rect(offX - 40, offY + footTop, iw + 80, ih - footTop + 4);
        ctx.clip();
        ctx.translate(offX + hipPivX + tx, offY + ih - 24 * k + ty);
        ctx.rotate(L.a3 * 0.85);
        ctx.translate(-(hipPivX), -(ih - 24 * k));
        ctx.drawImage(drawImg, 0, 0);
        ctx.restore();
      };
      // feet drawn first (behind shorts): far leg darker
      drawLeg(pose.legR, 0.78);
      drawLeg(pose.legL, 1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(offX - 60, offY - 80, iw + 120, footTop + 80 + bodyDy + 2);
      ctx.clip();
      drawBody(Math.floor(footTop + 6));
      ctx.restore();
    } else {
      // Front / 3-4 / back: whole-body secondary motion (bounce, crouch squash, lean, flight pitch)
      const squash = 1 + (pose.hipsY - 0.72) * 0.55;
      ctx.translate(0, -pose.rootY * ppu * 0.6);
      ctx.rotate(pose.rootRotZ * 0.8);
      ctx.translate(0, 0);
      ctx.scale(1, Math.max(0.6, Math.min(1.12, squash)) * Math.max(0.55, Math.cos(pose.rootRotX * 0.6)));
      drawBody(null);
    }
    ctx.restore();
  }

  function draw(now) {
    rafId = requestAnimationFrame(draw);
    const rawDt = Math.min(0.033, (now - lastNow) / 1000);
    lastNow = now;
    if (!state.visible) return;
    const dt = rawDt * state.timeScale;

    elapsed += dt;
    if (lastAngleIndex !== state.angleIndex) {
      turnSpringVel += (state.angleIndex > lastAngleIndex ? -1 : 1) * 0.22;
      lastAngleIndex = state.angleIndex;
    }
    const springTarget = dragging ? dragLean * 0.045 : 0;
    const accel = (springTarget - turnSpringVal) * 160 - turnSpringVel * 14;
    turnSpringVel += accel * Math.min(rawDt, 0.033);
    turnSpringVal = Math.max(-0.08, Math.min(0.08, turnSpringVal + turnSpringVel * Math.min(rawDt, 0.033)));
    if (state.autoRotate && !dragging) {
      nextAutoTurn -= dt;
      if (nextAutoTurn <= 0) {
        state.poseAnimId = null; state.puppetAnimId = null;
        state.angleIndex = (state.angleIndex + 1) % TURNTABLE_SLOTS.length;
        nextAutoTurn = 0.68;
        if (onAngleChange) onAngleChange(TURNTABLE_SLOTS[state.angleIndex].label);
      }
    }

    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const baseY = height * 0.855;
    const charMaxH = Math.min(height * 0.69, width * 0.88);

    // 1. Ground Studio Turntable Disc (hidden in Silhouette mode)
    if (!state.silhouette) {
      const discRx = Math.min(width * 0.36, 225);
      const discRy = discRx * 0.16;

      // Drop glow under turntable
      const floorGrad = ctx.createRadialGradient(cx, baseY + 12, discRx * 0.15, cx, baseY + 12, discRx * 1.15);
      floorGrad.addColorStop(0, state.backdrop === 'parchment' ? 'rgba(80,68,48,0.2)' : 'rgba(0,0,0,0.38)');
      floorGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 14, discRx * 1.15, discRy * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Turntable rim thickness
      ctx.fillStyle = state.backdrop === 'sky' ? '#4C6839' : state.backdrop === 'parchment' ? '#B9AE9A' : '#262E28';
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 8, discRx, discRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Turntable top plate
      const topGrad = ctx.createLinearGradient(cx - discRx, baseY, cx + discRx, baseY);
      if (state.backdrop === 'sky') {
        topGrad.addColorStop(0, '#5E7C48');
        topGrad.addColorStop(0.5, '#789A5D');
        topGrad.addColorStop(1, '#587443');
      } else if (state.backdrop === 'parchment') {
        topGrad.addColorStop(0, '#D2C8B6');
        topGrad.addColorStop(0.5, '#E3DACB');
        topGrad.addColorStop(1, '#CBC0AC');
      } else {
        topGrad.addColorStop(0, '#323A34');
        topGrad.addColorStop(0.5, '#465148');
        topGrad.addColorStop(1, '#2E3630');
      }
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.ellipse(cx, baseY, discRx, discRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle brass trim ring
      ctx.strokeStyle = state.backdrop === 'parchment' ? 'rgba(136,69,25,0.28)' : 'rgba(229,181,79,0.48)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, baseY, discRx * 0.96, discRy * 0.94, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Soft contact shadow directly beneath feet
      const shadow = ctx.createRadialGradient(cx, baseY - 2, 10, cx, baseY - 2, discRx * 0.48);
      shadow.addColorStop(0, 'rgba(0,0,0,0.42)');
      shadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 1, discRx * 0.48, discRy * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Behind-character Special Ability VFX (Eagle Vision pulse / Explorer Instinct ring)
    if (state.abilityId === 'eagleVision') {
      const pulse = (elapsed * 0.85) % 1;
      const rx = 40 + pulse * Math.min(width * 0.44, 290);
      const ry = rx * 0.19;
      ctx.save();
      ctx.strokeStyle = `rgba(244, 196, 78, ${(1 - pulse) * 0.9})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(cx, baseY, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Revealed hidden floating crystals around character
      const crystalPos = [
        [-145, -34, '#4CF0DC'],
        [152, -26, '#F4C44E'],
        [-105, 18, '#77E07E'],
        [108, 16, '#F7B148'],
      ];
      crystalPos.forEach(([ox, oy, col], i) => {
        const yOff = Math.sin(elapsed * 3.5 + i) * 7;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx + ox, baseY + oy + yOff - 16);
        ctx.lineTo(cx + ox + 10, baseY + oy + yOff);
        ctx.lineTo(cx + ox, baseY + oy + yOff + 16);
        ctx.lineTo(cx + ox - 10, baseY + oy + yOff);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }

    if (state.abilityId === 'explorerInstinct') {
      ctx.save();
      ctx.strokeStyle = 'rgba(153,204,68,0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -elapsed * 36;
      ctx.beginPath();
      ctx.ellipse(cx, baseY, 165, 28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Overhead discovery arrow
      const arrowY = baseY - charMaxH - 22 + Math.sin(elapsed * 4) * 6;
      ctx.fillStyle = '#F4C44E';
      ctx.beginPath();
      ctx.moveTo(cx, arrowY + 14);
      ctx.lineTo(cx - 11, arrowY);
      ctx.lineTo(cx + 11, arrowY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (state.abilityId === 'eagleFlight') {
      ctx.save();
      ctx.strokeStyle = 'rgba(220,242,255,0.52)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) {
        const y = height * (0.2 + (i / 8) * 0.6);
        const x = ((elapsed * 340 + i * 117) % (width + 180)) - 90;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 76, y - 6);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Draw Official Alpha-Matted Angkasa Character Sprite
    let rawImg = null;
    let spriteKey = '';
    let mirror = false;

    if (state.puppetAnimId && !PUPPET_LOCOMOTION.has(state.puppetAnimId) && images[TURNTABLE_SLOTS[state.angleIndex].key]) {
      const slot = TURNTABLE_SLOTS[state.angleIndex];
      spriteKey = slot.key; mirror = slot.mirror; rawImg = images[spriteKey];
    } else if (state.puppetAnimId) {
      spriteKey = 'turn_side'; rawImg = images[spriteKey];
    } else if (state.poseAnimId && images[`pose_${state.poseAnimId}`]) {
      spriteKey = `pose_${state.poseAnimId}`;
      rawImg = images[spriteKey];
    } else {
      const slot = TURNTABLE_SLOTS[state.angleIndex];
      spriteKey = slot.key;
      mirror = slot.mirror;
      rawImg = images[spriteKey];
    }

    let rawImgDone = false;
    if (rawImg) {
      const drawImg = getProcessedSprite(spriteKey, rawImg);
      const iw = drawImg.width;
      const ih = drawImg.height;
      const scale = charMaxH / ih;
      const dw = iw * scale;
      const dh = ih * scale;

      if (state.puppetAnimId) {
        drawPuppet(drawImg, spriteKey, mirror, dw, dh, iw, ih, scale, cx, baseY, rawDt);
        rawImgDone = true;
      }
      const isJump = state.poseAnimId === 'jump' || state.poseAnimId === 'doubleJump';
      const isRun = state.poseAnimId === 'run' || state.poseAnimId === 'sprint';
      const spInt = state.springIntensity;

      ctx.save();
      if (rawImgDone) {
        // puppet already drawn
      } else if (isJump || isRun) {
        const bounce = isJump ? -Math.abs(Math.sin(elapsed * 3.8)) * 28 : -Math.abs(Math.sin(elapsed * 7.5)) * 12;
        const squash = isJump ? 1 + Math.cos(elapsed * 7.6) * 0.03 * spInt : 1;
        ctx.translate(cx, baseY + 6 + bounce);
        ctx.transform(mirror ? -1 : 1, 0, turnSpringVal * spInt, 1, 0, 0);
        ctx.scale(1 / squash, squash);
        ctx.drawImage(drawImg, -dw * 0.5, -dh, dw, dh);
      } else {
        // Feet-anchored 24-strip horizontal mesh deformation: bottom feet stay 100% locked at dx=0, dy=0!
        const strips = 24;
        const breathAmt = Math.sin(elapsed * 2.2) * 0.015 * Math.max(0.35, spInt);
        const swayAmp = (Math.sin(elapsed * 1.15) * 4.2 + turnSpringVal * 85) * spInt;

        ctx.translate(cx, baseY + 6);
        if (mirror) ctx.scale(-1, 1);

        for (let i = 0; i < strips; i++) {
          const frac0 = i / strips; // 0 = top head, 1 = bottom feet
          const frac1 = (i + 1) / strips;
          const heightFromFeet = 1 - frac0; // 0 at feet, 1 at top of head
          const sy = Math.floor(frac0 * ih);
          const sh = Math.max(1, Math.ceil((frac1 - frac0) * ih) + 1);

          // Progressive breathing stretch concentrated in chest/head, zero at feet
          const dy = -heightFromFeet * dh * (0.0 + Math.sin(heightFromFeet * Math.PI * 0.85) * breathAmt);
          const dx = Math.pow(heightFromFeet, 1.5) * swayAmp;
          const stripScaleX = 1 - Math.sin(heightFromFeet * Math.PI * 0.85) * breathAmt * 0.55;
          const dstY = -dh + frac0 * dh + dy;
          const dstH = (frac1 - frac0) * dh + 1.2;

          ctx.drawImage(
            drawImg,
            0,
            sy,
            iw,
            sh,
            -dw * 0.5 * stripScaleX + dx,
            dstY,
            dw * stripScaleX,
            dstH
          );
        }
      }
      ctx.restore();
    }

    // 4. Foreground Special Ability VFX (Wind Shield, Feather Dash)
    if (state.abilityId === 'windShield') {
      ctx.save();
      const midY = baseY - charMaxH * 0.48;
      ctx.fillStyle = 'rgba(124,240,218,0.12)';
      ctx.beginPath();
      ctx.ellipse(cx, midY, charMaxH * 0.46, charMaxH * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 4; i++) {
        const yOff = midY + (i - 1.5) * (charMaxH * 0.21);
        const phase = elapsed * (i % 2 === 0 ? 3.2 : -2.6) + i;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(163,247,232,0.85)' : 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(cx, yOff, charMaxH * 0.42, 18, 0.08 * Math.sin(phase), phase, phase + Math.PI * 1.15);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (state.abilityId === 'featherDash') {
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const t = ((elapsed * 1.4 + i * 0.21) % 1);
        const px = cx - t * 230 + Math.sin(i * 4) * 35;
        const py = baseY - charMaxH * (0.15 + ((i * 37) % 70) / 100) + Math.sin(elapsed * 6 + i) * 8;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(elapsed * 4 + i);
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = i % 3 === 0 ? '#F7EDE3' : '#884519';
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 5. Ambient Costume VFX Motes
    if (state.vfxId && state.vfxId !== 'none' && !state.silhouette) {
      const col = auraColors[state.vfxId] || '#FFD35A';
      ctx.save();
      ctx.fillStyle = col;
      for (let i = 0; i < 18; i++) {
        const a = elapsed * (0.65 + (i % 4) * 0.12) + (i / 18) * Math.PI * 2;
        const rad = charMaxH * (0.34 + (i % 3) * 0.08);
        const x = cx + Math.cos(a) * rad;
        const y = baseY - charMaxH * 0.12 - (((i * 29 + elapsed * 34) % (charMaxH * 0.85)));
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(elapsed * 3 + i);
        ctx.beginPath();
        ctx.arc(x, y, state.vfxId === 'waterBubbles' ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. 2.4 HU Proportion Guide Overlay
    if (state.proportionGuide) {
      const topY = baseY - charMaxH * 0.96;
      const guides = [
        { frac: 0.0, label: '0.00 HU Ground' },
        { frac: 0.19, label: '0.45 HU Legs' },
        { frac: 0.58, label: '1.40 HU Torso' },
        { frac: 1.0, label: '2.40 HU Head+Cap' },
      ];
      ctx.save();
      ctx.strokeStyle = 'rgba(229,181,79,0.88)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      const lineHalf = Math.min(width * 0.34, 195);
      guides.forEach(({ frac, label }) => {
        const gy = baseY - (baseY - topY) * frac;
        ctx.beginPath();
        ctx.moveTo(cx - lineHalf, gy);
        ctx.lineTo(cx + lineHalf, gy);
        ctx.stroke();

        // Pill label inside right edge
        ctx.setLineDash([]);
        ctx.font = '600 11px "JetBrains Mono", monospace';
        const tw = ctx.measureText(label).width;
        const lx = Math.min(width - tw - 22, cx + lineHalf - tw * 0.15);
        ctx.fillStyle = 'rgba(31,36,29,0.86)';
        ctx.beginPath();
        ctx.roundRect(lx - 7, gy - 11, tw + 14, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#F7EDE3';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx, gy);
        ctx.setLineDash([6, 4]);
      });
      ctx.restore();
    }
  }

  rafId = requestAnimationFrame(draw);

  function syncExprPip() {
    const url = EXPRESSION_SPRITES[state.expressionId];
    const shouldShow = state.visible && state.showExprPip && Boolean(url);
    exprCard.classList.toggle('visible', shouldShow);
    if (url) {
      exprPipImg.src = url;
      exprPipLabel.textContent = state.expressionId.charAt(0).toUpperCase() + state.expressionId.slice(1);
    }
  }

  return {
    setVisible(visible) {
      state.visible = visible;
      canvas.style.display = visible ? 'block' : 'none';
      syncExprPip();
    },
    setCameraPreset(presetId) {
      state.poseAnimId = null; state.puppetAnimId = null;
      const map = { front: 0, threeQuarter: 1, side: 2, back: 4, top: 0 };
      if (presetId in map) {
        state.angleIndex = map[presetId];
        if (onAngleChange) onAngleChange(TURNTABLE_SLOTS[state.angleIndex].label);
      }
      if (presetId === 'top') {
        state.showExprPip = true;
        syncExprPip();
      }
    },
    setAnimation(animId) {
      state.poseAnimId = null; state.puppetAnimId = null;
      state.puppetAnimId = null;
      if (animId === 'idle') return;
      if (PUPPET_LOCOMOTION.has(animId)) {
        state.puppetAnimId = animId;
        state.angleIndex = 2; // side view shows the stride clearly
        if (onAngleChange) onAngleChange(TURNTABLE_SLOTS[2].label);
      } else if (POSE_SPRITES[animId]) {
        state.poseAnimId = animId;
      } else {
        state.puppetAnimId = animId; // procedural rig solver drives generic puppet motion
      }
    },
    setExpression(expressionId) {
      state.expressionId = expressionId;
      state.showExprPip = Boolean(EXPRESSION_SPRITES[expressionId]);
      syncExprPip();
    },
    setCostume(costume) {
      state.costumeId = costume.id;
      state.customColors = { ...costume.colors };
      state.vfxId = costume.vfx || 'none';
    },
    setPartColor(partKey, hex) {
      state.costumeId = 'custom';
      state.customColors[partKey] = hex;
    },
    setVfx(vfxId) {
      state.vfxId = vfxId;
    },
    setAbility(abilityId) {
      state.abilityId = abilityId;
      if (abilityId === 'featherDash') { state.poseAnimId = null; state.puppetAnimId = null; this.setAnimation('sprint'); }
      else if (abilityId === 'eagleFlight') { state.poseAnimId = null; state.puppetAnimId = null; this.setAnimation('fly'); }
    },
    setAutoRotate(enabled) {
      state.autoRotate = enabled;
    },
    setProportionGuide(enabled) {
      state.proportionGuide = enabled;
    },
    setSilhouette(enabled) {
      state.silhouette = enabled;
    },
    setBackdropStyle(style) {
      state.backdrop = style;
    },
    setMotionParams({ timeScale, springIntensity } = {}) {
      if (typeof timeScale === 'number') state.timeScale = timeScale;
      if (typeof springIntensity === 'number') state.springIntensity = springIntensity;
    },
    hideExprPip() {
      state.showExprPip = false;
      syncExprPip();
    },
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    },
  };
}
