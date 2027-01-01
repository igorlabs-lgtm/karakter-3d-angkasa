/**
 * Human-feeling secondary motion layer.
 *
 * Runs AFTER applyBodyAnimation. The gait solve rewrites every primary transform with
 * lerp(current, target) each frame, so a plain `+=` here would feed its own output back
 * into that lerp and accumulate (about 4x at 60fps). Every delta is therefore recorded and
 * stripped at the top of the next update, so the layer reads and writes clean values.
 */

import * as THREE from 'three';

import { Spring1D } from './animations.js';

const STATIC_ANIMS = ['idle', 'sleepAnim', 'thinkingPose', 'pointing', 'thumbsUp', 'waving', 'welcome', 'landing'];
const AIRBORNE_ANIMS = ['fly', 'glide', 'dive', 'takeoff', 'airBrake', 'featherAttack', 'jump', 'doubleJump', 'celebrating', 'happyReact'];

const headWorld = new THREE.Vector3();
const localCam = new THREE.Vector3();

function clamp(v, mn, mx) {
  return Math.max(mn, Math.min(mx, v));
}

export function createSecondaryMotion() {
  const springs = {
    weight: new Spring1D(0),
    lookYaw: new Spring1D(0),
    lookPitch: new Spring1D(0),
    wingL: new Spring1D(0),
    wingR: new Spring1D(0),
    foreL: new Spring1D(0),
    foreR: new Spring1D(0),
  };

  const featherSprings = { left: [], right: [] };
  const fingerSprings = { left: [], right: [] };
  const applied = [];
  const rawPrev = { wingL: 0, wingR: 0, foreL: 0, foreR: 0, primed: false };
  let boundRig = null;

  function add(obj, prop, axis, value) {
    if (!obj || !Number.isFinite(value)) return;
    obj[prop][axis] += value;
    applied.push({ obj, prop, axis, value });
  }

  function bindRig(rig) {
    if (rig === boundRig) return;
    boundRig = rig;
    featherSprings.left.length = 0;
    featherSprings.right.length = 0;
    fingerSprings.left.length = 0;
    fingerSprings.right.length = 0;
    rawPrev.primed = false;
  }

  /**
   * ctx: { animId, time, cameraWorld, speech, pulse, intensity, enabled }
   */
  function update(rig, ctx, dt) {
    if (!rig || !ctx || ctx.enabled === false) return;
    bindRig(rig);

    // Undo last frame's deltas so every read below sees the pure animation solve.
    for (const w of applied) w.obj[w.prop][w.axis] -= w.value;
    applied.length = 0;

    const d = clamp(dt, 0.002, 0.033);
    const t = ctx.time || 0;
    const inten = clamp(ctx.intensity === undefined ? 1 : ctx.intensity, 0, 2);
    const animId = ctx.animId || 'idle';
    const air = AIRBORNE_ANIMS.includes(animId);
    const still = STATIC_ANIMS.includes(animId) && !air ? 1 : 0;
    const speak = clamp(ctx.speech || 0, 0, 1);
    const { hips, spine, chest, neckPivot, headPivot, wingPivots, legPivots } = rig;

    // --- Asymmetric breathing: quick inhale, longer exhale, never perfectly even ---
    const bp = (t * (0.29 + speak * 0.06)) % 1;
    const breath =
      bp < 0.42
        ? Math.sin(clamp(bp / 0.42, 0, 1) * Math.PI * 0.5)
        : Math.cos(clamp((bp - 0.42) / 0.58, 0, 1) * Math.PI * 0.5);
    const breathAmp = (0.4 + still * 0.6) * (1 - speak * 0.3) * inten * (air ? 0.45 : 1);

    // Chest is written by nothing else, so these stay absolute instead of tracked deltas.
    chest.scale.set(1 + breath * breathAmp * 0.038, 1 + breath * breathAmp * 0.022, 1 + breath * breathAmp * 0.036);
    chest.rotation.x = breath * breathAmp * 0.03;

    add(spine, 'rotation', 'x', breath * breathAmp * 0.011);
    add(spine, 'rotation', 'z', Math.sin(t * 0.21 + 1.7) * 0.013 * still * inten);

    // --- Contrapposto: the pelvis wanders onto one leg and the body counter-tilts ---
    const sway = springs.weight.update(Math.sin(t * 0.31), d, 5.5, 3.2) * still * inten;
    add(hips, 'position', 'x', sway * 0.05);
    add(hips, 'position', 'y', -Math.abs(sway) * 0.013);
    add(hips, 'rotation', 'z', sway * 0.055);
    add(hips, 'rotation', 'y', sway * 0.026);
    add(spine, 'rotation', 'z', -sway * 0.048);
    add(spine, 'rotation', 'y', sway * 0.034);
    add(headPivot, 'rotation', 'z', -sway * 0.026);

    if (legPivots && legPivots.left && legPivots.right) {
      const loaded = sway >= 0 ? legPivots.right : legPivots.left;
      const free = sway >= 0 ? legPivots.left : legPivots.right;
      const amount = Math.abs(sway);
      add(loaded.kneePivot, 'rotation', 'x', amount * 0.03);
      add(loaded.anklePivot, 'rotation', 'x', -amount * 0.05);
      add(loaded.toesPivot, 'rotation', 'x', amount * 0.09);
      add(free.anklePivot, 'rotation', 'x', amount * 0.09);
      add(free.toesPivot, 'rotation', 'x', -amount * 0.05);
      add(free, 'rotation', 'z', -Math.sign(sway || 1) * amount * 0.035);
    }

    // --- Camera-aware head tracking, lagged so it reads as attention not a servo ---
    if (ctx.cameraWorld && headPivot.parent) {
      headPivot.getWorldPosition(headWorld);
      localCam.x = ctx.cameraWorld.x;
      localCam.y = ctx.cameraWorld.y;
      localCam.z = ctx.cameraWorld.z;
      headPivot.parent.worldToLocal(localCam);

      const dx = localCam.x - headPivot.position.x;
      const dy = localCam.y - headPivot.position.y;
      const dz = localCam.z - headPivot.position.z;
      const dist = Math.hypot(dx, dy, dz) || 0.0001;

      const attention = (0.42 + speak * 0.42) * inten;
      const yaw = clamp(Math.atan2(dx, dz), -0.7, 0.7) * attention;
      const pitch = clamp(-Math.asin(clamp(dy / dist, -1, 1)), -0.34, 0.34) * attention;

      // A talking character keeps looking back at you instead of drifting off.
      const holdYaw = springs.lookYaw.update(yaw, d, speak > 0.05 ? 92 : 58, 11);
      const holdPitch = springs.lookPitch.update(pitch, d, speak > 0.05 ? 92 : 58, 11);

      add(headPivot, 'rotation', 'y', holdYaw);
      add(headPivot, 'rotation', 'x', holdPitch);
      add(neckPivot, 'rotation', 'y', holdYaw * 0.3);
      add(neckPivot, 'rotation', 'x', holdPitch * 0.24);
    }

    // --- Speech articulation: syllable beats nod the head ---
    if (speak > 0.001) {
      const pulse = clamp(ctx.pulse || 0, 0, 1);
      add(headPivot, 'rotation', 'x', Math.sin(t * 5.6) * pulse * 0.035 * speak * inten);
      add(headPivot, 'rotation', 'z', Math.sin(t * 3.1) * pulse * 0.02 * speak * inten);
    }

    if (!wingPivots || !wingPivots.left || !wingPivots.right) return;
    const wL = wingPivots.left;
    const wR = wingPivots.right;

    const rawL = wL.shoulderPivot.rotation.z;
    const rawR = wR.shoulderPivot.rotation.z;
    const rawFL = wL.forePivot.rotation.z;
    const rawFR = wR.forePivot.rotation.z;

    if (rawPrev.primed) {
      const velScale = 0.055;
      add(wL.shoulderPivot, 'rotation', 'z', springs.wingL.update(-(rawL - rawPrev.wingL) / d * velScale, d, 105, 10) * inten);
      add(wR.shoulderPivot, 'rotation', 'z', springs.wingR.update(-(rawR - rawPrev.wingR) / d * velScale, d, 105, 10) * inten);
      add(wL.forePivot, 'rotation', 'z', springs.foreL.update(-(rawFL - rawPrev.foreL) / d * velScale * 1.3, d, 125, 11) * inten);
      add(wR.forePivot, 'rotation', 'z', springs.foreR.update(-(rawFR - rawPrev.foreR) / d * velScale * 1.3, d, 125, 11) * inten);
    }

    rawPrev.wingL = rawL;
    rawPrev.wingR = rawR;
    rawPrev.foreL = rawFL;
    rawPrev.foreR = rawFR;
    rawPrev.primed = true;

    const lagL = springs.foreL.value;
    const lagR = springs.foreR.value;

    // --- Feather tips trail the fore-wing instead of following a fixed sine ---
    [['left', wL], ['right', wR]].forEach(([key, wing]) => {
      const feathers = wing.primaryFeathers || [];
      const map = featherSprings[key];
      while (map.length < feathers.length) map.push(new Spring1D(0));
      const trail = key === 'left' ? lagL : lagR;
      feathers.forEach((pf, idx) => {
        const lag = map[idx].update(trail * (0.5 + idx * 0.16), d, 115 - idx * 7, 8.5) * inten;
        add(pf, 'rotation', 'x', lag * 0.5);
        add(pf, 'rotation', 'z', wing.side * lag * 0.35);
      });

      // The short finger feathers of the wing-tip hand trail last, like loose fingers.
      const fingers = wing.fingerFeathers || [];
      const fmap = fingerSprings[key];
      while (fmap.length < fingers.length) fmap.push(new Spring1D(0));
      fingers.forEach((ff, idx) => {
        const lag = fmap[idx].update(trail * 0.62, d, 128 - idx * 6, 8) * inten;
        add(ff, 'rotation', 'x', lag * 0.4);
      });
    });
  }

  return { update };
}
