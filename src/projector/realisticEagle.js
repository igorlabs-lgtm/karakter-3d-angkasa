import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Real Three.js 3D PBR Scene for ANGKASA Realistic Adult Eagle Commander
 * - Heroic adult humanoid proportions (sleek raptor head, fierce amber eyes, hooked beak, broad tactical armor, swept wings)
 * - True 3D Hologram FFT Core (No-3D-Character mode)
 * - Supports importing any custom photorealistic .GLB/.GLTF model
 * - Real-time FFT lip-sync (Low=jaw, Mid=width, High=upper lift) + authoritative humanoid gestures
 */
export function createRealisticProjectorStage(container) {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 60);
  camera.position.set(0, 1.48, 3.65);
  camera.lookAt(0, 1.32, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  // Cinematic 3-Point + Rim Lighting for Hologram Projection
  scene.add(new THREE.AmbientLight(0x9fb8d8, 0.45));

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.3);
  keyLight.position.set(2.8, 4.2, 3.2);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x6fa8dc, 0.85);
  fillLight.position.set(-3.0, 2.0, 2.4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.2);
  rimLight.position.set(-1.2, 2.8, -3.5);
  scene.add(rimLight);

  const rimWarm = new THREE.DirectionalLight(0xf59e0b, 1.1);
  rimWarm.position.set(2.2, 1.8, -2.8);
  scene.add(rimWarm);

  const stagePivot = new THREE.Group();
  scene.add(stagePivot);

  // Holographic Pedestal Ring
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.6,
    transparent: true,
    opacity: 0.82,
  });
  const pedestalRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.018, 16, 64), ringMat);
  pedestalRing.rotation.x = Math.PI / 2;
  pedestalRing.position.y = 0.02;
  stagePivot.add(pedestalRing);

  // --- MATERIALS (Dark Cinematic Realistic Eagle Commander) ---
  const mHead = new THREE.MeshStandardMaterial({ color: 0xeae6df, roughness: 0.56, metalness: 0.02 });
  const mNeck = new THREE.MeshStandardMaterial({ color: 0xcfcac1, roughness: 0.58, metalness: 0.02 });
  const mPlumageDark = new THREE.MeshStandardMaterial({ color: 0x2a1b12, roughness: 0.52, metalness: 0.08 });
  const mPlumageBronze = new THREE.MeshStandardMaterial({ color: 0x5c371e, roughness: 0.46, metalness: 0.12 });
  const mBeak = new THREE.MeshStandardMaterial({ color: 0xd8901e, roughness: 0.26, metalness: 0.16 });
  const mBeakTip = new THREE.MeshStandardMaterial({ color: 0x3b2412, roughness: 0.22, metalness: 0.22 });
  const mMouthIn = new THREE.MeshStandardMaterial({ color: 0x300a08, roughness: 0.75 });
  const mJacket = new THREE.MeshStandardMaterial({ color: 0x1e252c, roughness: 0.60, metalness: 0.16 });
  const mArmor = new THREE.MeshStandardMaterial({ color: 0x353f49, roughness: 0.30, metalness: 0.72 });
  const mLeather = new THREE.MeshStandardMaterial({ color: 0x2b1a10, roughness: 0.40, metalness: 0.14 });
  const mPants = new THREE.MeshStandardMaterial({ color: 0x22272d, roughness: 0.68, metalness: 0.08 });
  const mMetal = new THREE.MeshStandardMaterial({ color: 0xc99e4c, roughness: 0.20, metalness: 0.88 });
  const mLens = new THREE.MeshStandardMaterial({
    color: 0x0e2233, emissive: 0x1f88c4, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.78,
  });
  const mAmberEye = new THREE.MeshStandardMaterial({
    color: 0xf2a81d, emissive: 0xe08b12, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.15,
  });
  const mPupil = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.05 });
  const mLid = new THREE.MeshStandardMaterial({ color: 0xd9d3c9, roughness: 0.56 });

  const addM = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scl);
    parent.add(mesh);
    return mesh;
  };

  // --- HEROIC ADULT REALISTIC EAGLE RIG ---
  const eagleGroup = new THREE.Group();
  stagePivot.add(eagleGroup);

  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.96, 0);
  eagleGroup.add(pelvis);

  addM(pelvis, new THREE.CylinderGeometry(0.23, 0.21, 0.24, 24), mPants, [0, -0.04, 0], [0, 0, 0], [1.08, 1, 0.78]);
  addM(pelvis, new THREE.TorusGeometry(0.235, 0.032, 12, 32), mLeather, [0, 0.06, 0], [Math.PI / 2, 0, 0], [1.08, 0.80, 1.2]);
  addM(pelvis, new THREE.BoxGeometry(0.11, 0.08, 0.05), mMetal, [0, 0.06, 0.22]);

  // Athletic Legs & Raptor Talons
  for (const sx of [-0.15, 0.15]) {
    const leg = new THREE.Group();
    leg.position.set(sx, -0.12, 0);
    pelvis.add(leg);
    addM(leg, new THREE.CapsuleGeometry(0.105, 0.24, 8, 16), mPants, [0, -0.22, 0]);
    addM(leg, new THREE.BoxGeometry(0.11, 0.11, 0.08), mArmor, [0, -0.44, 0.07]);
    addM(leg, new THREE.CylinderGeometry(0.072, 0.058, 0.36, 16), mBeak, [0, -0.64, 0]);
    for (const deg of [-24, 0, 24]) {
      const r = (deg * Math.PI) / 180;
      addM(leg, new THREE.CapsuleGeometry(0.034, 0.14, 6, 12), mBeak, [Math.sin(r) * 0.085, -0.82, Math.cos(r) * 0.11], [Math.PI / 2, r, 0]);
      addM(leg, new THREE.CylinderGeometry(0.004, 0.022, 0.075, 10), mBeakTip, [Math.sin(r) * 0.135, -0.83, Math.cos(r) * 0.21], [1.9, r, 0]);
    }
  }

  // Sculpted Tail Fan
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.08, -0.22);
  pelvis.add(tailPivot);
  for (let i = -2; i <= 2; i++) {
    addM(tailPivot, new THREE.CapsuleGeometry(0.04, 0.42 - Math.abs(i) * 0.04, 6, 12), i % 2 === 0 ? mPlumageDark : mPlumageBronze, [i * 0.055, -0.14, -0.12], [-0.48, i * 0.19, 0], [0.75, 1, 0.28]);
  }

  // Broad V-Tapered Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  addM(torso, new THREE.CylinderGeometry(0.30, 0.22, 0.44, 24), mJacket, [0, 0.22, 0], [0, 0, 0], [1.12, 1, 0.78]);
  addM(torso, new THREE.SphereGeometry(0.34, 24, 18), mJacket, [0, 0.48, 0.02], [0, 0, 0], [1.18, 0.76, 0.80]);
  addM(torso, new THREE.BoxGeometry(0.36, 0.24, 0.14), mArmor, [0, 0.48, 0.22], [-0.18, 0, 0]);
  addM(torso, new THREE.CylinderGeometry(0.21, 0.25, 0.16, 20), mArmor, [0, 0.68, -0.02], [0.14, 0, 0]);
  addM(torso, new THREE.BoxGeometry(0.055, 0.56, 0.04), mLeather, [-0.16, 0.38, 0.26], [-0.14, 0, -0.18]);
  addM(torso, new THREE.BoxGeometry(0.055, 0.56, 0.04), mLeather, [0.16, 0.38, 0.26], [-0.14, 0, 0.18]);

  // Swept-back Majestic Wings
  const buildBackWing = (side) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.20, 0.56, -0.22);
    torso.add(wg);
    for (let i = 0; i < 6; i++) {
      addM(
        wg,
        new THREE.CylinderGeometry(0.012, 0.045, 0.72 - i * 0.06, 10),
        i % 2 === 0 ? mPlumageDark : mPlumageBronze,
        [side * (0.14 + i * 0.07), 0.16 - i * 0.11, -0.10 - i * 0.025],
        [0.28 + i * 0.07, side * -0.38, side * (-0.48 - i * 0.16)],
        [0.45, 1, 1.15]
      );
    }
    return wg;
  };
  const leftWingBack = buildBackWing(-1);
  const rightWingBack = buildBackWing(1);

  // Muscular Humanoid Arms (Shoulder -> Elbow -> Gauntlet -> Hand)
  const buildArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.39, 0.58, 0);
    torso.add(sh);
    addM(sh, new THREE.SphereGeometry(0.135, 16, 14), mArmor, [side * 0.03, 0.02, 0], [0, 0, side * -0.35], [1.1, 0.85, 1.05]);
    addM(sh, new THREE.CapsuleGeometry(0.082, 0.22, 8, 14), mJacket, [side * 0.05, -0.18, 0], [0, 0, side * 0.14]);

    const el = new THREE.Group();
    el.position.set(side * 0.08, -0.35, 0);
    sh.add(el);
    addM(el, new THREE.CapsuleGeometry(0.072, 0.20, 8, 14), mPlumageBronze, [0, -0.16, 0.02]);
    addM(el, new THREE.CylinderGeometry(0.078, 0.068, 0.18, 14), mArmor, [0, -0.18, 0.02]);
    addM(el, new THREE.BoxGeometry(0.085, 0.11, 0.045), mPlumageDark, [0, -0.38, 0.03]);
    for (let f = 0; f < 4; f++) {
      addM(el, new THREE.CapsuleGeometry(0.015, 0.07, 4, 8), mPlumageDark, [side * (f - 1.5) * 0.022, -0.45, 0.04], [-0.2, 0, 0]);
    }
    return { sh, el };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Strong Neck + Sleek Sharp Raptor Head (Adult 1:7 proportion)
  const neck = new THREE.Group();
  neck.position.set(0, 0.72, 0.02);
  torso.add(neck);
  addM(neck, new THREE.CylinderGeometry(0.135, 0.165, 0.22, 18), mNeck, [0, 0.08, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addM(neck, new THREE.CylinderGeometry(0.014, 0.052, 0.22, 8), mHead, [Math.sin(a) * 0.15, 0.04, Math.cos(a) * 0.14], [Math.cos(a) * 2.5, a, -Math.sin(a) * 2.5]);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.18, 0.03);
  neck.add(head);
  addM(head, new THREE.SphereGeometry(0.20, 24, 20), mHead, [0, 0.14, 0], [-0.1, 0, 0], [0.92, 0.90, 1.24]);
  for (let k = -1; k <= 1; k++) {
    addM(head, new THREE.CylinderGeometry(0.01, 0.052, 0.22, 8), mHead, [k * 0.06, 0.22, -0.18], [-1.18, k * 0.2, 0]);
  }

  // Fierce Golden-Amber Raptor Eyes + Prominent Supraorbital Brow Ridge
  const eyelids = [];
  for (const side of [-1, 1]) {
    const ep = new THREE.Group();
    ep.position.set(side * 0.105, 0.165, 0.155);
    ep.rotation.y = side * 0.24;
    head.add(ep);
    addM(ep, new THREE.SphereGeometry(0.036, 14, 12), mAmberEye, [0, 0, 0], [0, 0, 0], [1, 0.88, 0.65]);
    addM(ep, new THREE.SphereGeometry(0.019, 12, 10), mPupil, [0, 0, 0.02], [0, 0, 0], [1, 0.92, 0.45]);
    const lid = addM(ep, new THREE.SphereGeometry(0.042, 12, 10), mLid, [0, 0.032, 0.005], [0, 0, 0], [1.05, 0.16, 0.82]);
    eyelids.push(lid);
    addM(head, new THREE.BoxGeometry(0.095, 0.026, 0.065), mHead, [side * 0.105, 0.205, 0.175], [0.14, side * 0.2, side * 0.24]);
  }

  // Sculpted Hooked Raptor Beak + FFT Jaw
  const upperBeak = new THREE.Group();
  upperBeak.position.set(0, 0.13, 0.20);
  head.add(upperBeak);
  addM(upperBeak, new THREE.BoxGeometry(0.11, 0.075, 0.10), mBeak, [0, 0.01, 0.03], [0.14, 0, 0]);
  addM(upperBeak, new THREE.CylinderGeometry(0.024, 0.064, 0.17, 14), mBeak, [0, 0, 0.11], [1.68, 0, 0], [0.82, 1, 0.95]);
  addM(upperBeak, new THREE.CylinderGeometry(0.005, 0.036, 0.11, 12), mBeakTip, [0, -0.045, 0.195], [2.68, 0, 0]);
  addM(head, new THREE.SphereGeometry(0.055, 12, 10), mMouthIn, [0, 0.09, 0.21], [0, 0, 0], [0.9, 0.72, 1.15]);

  const lowerBeak = new THREE.Group();
  lowerBeak.position.set(0, 0.085, 0.18);
  head.add(lowerBeak);
  addM(lowerBeak, new THREE.CylinderGeometry(0.018, 0.048, 0.15, 12), mBeak, [0, -0.015, 0.08], [1.54, 0, 0], [0.78, 1, 0.65]);

  // Titanium Tactical Goggles on Brow
  for (const side of [-1, 1]) {
    addM(head, new THREE.TorusGeometry(0.058, 0.012, 10, 24), mArmor, [side * 0.082, 0.275, 0.17], [1.25, side * -0.32, 0]);
    addM(head, new THREE.CylinderGeometry(0.048, 0.048, 0.018, 18), mLens, [side * 0.082, 0.275, 0.175], [1.25, side * -0.32, 0]);
  }

  // --- 3D HOLOGRAM FFT CORE (No-3D-Character Mode) ---
  const orbGroup = new THREE.Group();
  orbGroup.position.set(0, 1.25, 0);
  orbGroup.visible = false;
  stagePivot.add(orbGroup);

  const orbCoreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.6, roughness: 0.12, metalness: 0.4, wireframe: true,
  });
  const orbCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 2), orbCoreMat);
  orbGroup.add(orbCore);
  const orbInner = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 20),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.2, transparent: true, opacity: 0.78 })
  );
  orbGroup.add(orbInner);

  const orbBars = [];
  const barMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.4, roughness: 0.25 });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.042), barMat);
    b.position.set(Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0);
    b.rotation.z = a - Math.PI / 2;
    orbGroup.add(b);
    orbBars.push(b);
  }

  // Optional Custom .GLB container
  const customGlbGroup = new THREE.Group();
  customGlbGroup.visible = false;
  stagePivot.add(customGlbGroup);
  let customMixer = null;
  let hasCustomGlb = false;

  const animState = {
    t: 0,
    aiState: 'SLEEPING',
    gesture: 'none',
    gestureTimer: 0,
    fftLow: 0, fftMid: 0, fftHigh: 0,
    fft8: [0, 0, 0, 0, 0, 0, 0, 0],
    micLevel: 0,
    displayMode: '3d', // '3d' | 'orb_fft' | 'glb'
    mirror: false,
    scale: 1.0,
    yaw: 0.0,
    blinkTimer: 2.8,
    blinkPhase: 0,
  };

  function resize() {
    const r = container.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', resize);
  resize();

  const lerp = (a, b, k) => a + (b - a) * k;

  function update(dt) {
    animState.t += dt;
    if (animState.gestureTimer > 0) {
      animState.gestureTimer = Math.max(0, animState.gestureTimer - dt);
      if (animState.gestureTimer === 0) animState.gesture = 'none';
    }
    if (customMixer) customMixer.update(dt);

    const k = Math.min(1, dt * 8);
    const t = animState.t;
    const vocal = Math.min(1, animState.fftLow * 0.85 + animState.fftMid * 0.45);
    const breath = Math.sin(t * (animState.aiState === 'SLEEPING' ? 1.1 : 1.8));

    // Ring color by AI state
    const colHex =
      animState.aiState === 'SPEAKING' ? 0xf59e0b :
      animState.aiState === 'LISTENING' ? 0x38bdf8 :
      animState.aiState === 'THINKING' ? 0xa78bfa : 0x3b82f6;
    ringMat.color.setHex(colHex);
    ringMat.emissive.setHex(colHex);
    orbCoreMat.color.setHex(colHex);
    orbCoreMat.emissive.setHex(colHex);

    stagePivot.rotation.y = lerp(stagePivot.rotation.y, animState.yaw, Math.min(1, dt * 10));
    const s = animState.scale;
    stagePivot.scale.set(animState.mirror ? -s : s, s, s);

    if (pedestalRing.visible) {
      pedestalRing.rotation.z += dt * (animState.aiState === 'SPEAKING' ? 0.8 : 0.25);
      const ps = 1 + Math.sin(t * 3) * 0.025 + vocal * 0.08;
      pedestalRing.scale.set(ps, ps, 1);
    }

    // Animate 3D Hologram Orb
    if (orbGroup.visible) {
      orbCore.rotation.y += dt * (0.45 + vocal * 1.4);
      orbCore.rotation.x += dt * 0.25;
      const os = 1 + breath * 0.04 + Math.max(vocal, animState.micLevel * 0.6) * 0.28;
      orbCore.scale.set(os, os, os);
      orbInner.scale.set(os, os, os);
      for (let i = 0; i < orbBars.length; i++) {
        const v = Math.max(animState.fft8[i % 8], animState.micLevel * 0.45);
        orbBars[i].scale.y = lerp(orbBars[i].scale.y, 0.35 + v * 2.8, Math.min(1, dt * 18));
      }
    }

    // Animate Realistic Adult Eagle Commander
    if (eagleGroup.visible) {
      eagleGroup.position.y = lerp(eagleGroup.position.y, breath * 0.015, k);
      pelvis.position.x = lerp(pelvis.position.x, animState.aiState === 'SLEEPING' ? 0 : Math.sin(t * 0.6) * 0.018, k);

      let tPitch = 0, tRoll = Math.sin(t * 0.6) * 0.02;
      let lsX = -0.06, lsZ = -0.14, leX = -0.24, leZ = 0.16;
      let rsX = -0.06, rsZ = 0.14, reX = -0.24, reZ = -0.16;
      let wingSpread = 0;

      if (animState.aiState === 'SLEEPING') {
        tPitch = 0.14;
      } else if (animState.aiState === 'LISTENING') {
        tPitch = -0.03; lsX = -0.14; lsZ = -0.20; leX = -0.45; leZ = 0.30;
        rsX = -0.14; rsZ = 0.20; reX = -0.45; reZ = -0.30;
      } else if (animState.aiState === 'SPEAKING') {
        tPitch = -0.03 - vocal * 0.035;
        tRoll = Math.sin(t * 1.8) * (0.025 + vocal * 0.04);
        const gL = Math.sin(t * 2.8) * (0.18 + vocal * 0.32);
        const gR = Math.cos(t * 2.4) * (0.20 + vocal * 0.36);
        lsX = -0.35 - vocal * 0.2 + gL * 0.35; lsZ = -0.22 - Math.abs(gL) * 0.22; leX = -0.78 - vocal * 0.24;
        rsX = -0.38 - vocal * 0.22 + gR * 0.35; rsZ = 0.22 + Math.abs(gR) * 0.22; reX = -0.82 - vocal * 0.26;
        wingSpread = vocal * 0.22;
      }

      if (animState.gesture === 'welcome' || animState.gesture === 'wave') {
        lsX = -0.35; lsZ = -0.88; leX = -0.32; rsX = -0.35; rsZ = 0.88; reX = -0.32; wingSpread = 0.38;
      } else if (animState.gesture === 'pointing') {
        rsX = -0.95; rsZ = 0.18; reX = -0.22; lsX = -0.12; lsZ = -0.24; leX = -0.45; leZ = 0.45;
      } else if (animState.gesture === 'thinking') {
        rsX = -0.78; rsZ = 0.12; reX = -1.25; reZ = -0.52; lsX = -0.38; lsZ = -0.10; leX = -0.82; leZ = 0.75;
      } else if (animState.gesture === 'thumbs_up') {
        rsX = -0.82; rsZ = 0.16; reX = -0.65; reZ = -0.10;
      }

      torso.rotation.x = lerp(torso.rotation.x, tPitch, k);
      torso.rotation.z = lerp(torso.rotation.z, tRoll, k);
      leftArm.sh.rotation.x = lerp(leftArm.sh.rotation.x, lsX, k);
      leftArm.sh.rotation.z = lerp(leftArm.sh.rotation.z, lsZ, k);
      leftArm.el.rotation.x = lerp(leftArm.el.rotation.x, leX, k);
      leftArm.el.rotation.z = lerp(leftArm.el.rotation.z, leZ, k);
      rightArm.sh.rotation.x = lerp(rightArm.sh.rotation.x, rsX, k);
      rightArm.sh.rotation.z = lerp(rightArm.sh.rotation.z, rsZ, k);
      rightArm.el.rotation.x = lerp(rightArm.el.rotation.x, reX, k);
      rightArm.el.rotation.z = lerp(rightArm.el.rotation.z, reZ, k);
      leftWingBack.rotation.z = lerp(leftWingBack.rotation.z, -wingSpread - breath * 0.03, k);
      rightWingBack.rotation.z = lerp(rightWingBack.rotation.z, wingSpread + breath * 0.03, k);
      tailPivot.rotation.x = lerp(tailPivot.rotation.x, breath * 0.04 + animState.fftLow * 0.12, k);

      // Head & Smooth FFT Raptor Beak Lip-Sync
      head.rotation.y = lerp(head.rotation.y, animState.aiState === 'SLEEPING' ? 0 : Math.sin(t * 0.7) * 0.14, k);
      head.rotation.x = lerp(head.rotation.x, animState.aiState === 'SLEEPING' ? 0.24 : -0.02 + Math.sin(t * 4.2) * animState.fftLow * 0.08, k);

      const mouthOpen = animState.aiState === 'SPEAKING' ? Math.min(1, animState.fftLow * 0.95 + animState.fftMid * 0.45) : 0;
      lowerBeak.rotation.x = lerp(lowerBeak.rotation.x, mouthOpen * 0.65, Math.min(1, dt * 22));
      upperBeak.rotation.x = lerp(upperBeak.rotation.x, -(mouthOpen * 0.10 + animState.fftHigh * 0.07), Math.min(1, dt * 22));

      // Natural Blink
      animState.blinkTimer -= dt;
      if (animState.blinkTimer <= 0) { animState.blinkPhase = 1; animState.blinkTimer = 2.6 + Math.random() * 2.5; }
      if (animState.blinkPhase > 0) animState.blinkPhase = Math.max(0, animState.blinkPhase - dt * 8);
      const lidVal = animState.aiState === 'SLEEPING' ? 0.92 : Math.sin(animState.blinkPhase * Math.PI) * 0.92;
      eyelids.forEach((lid) => { lid.scale.y = lerp(lid.scale.y, 0.16 + lidVal * 0.80, Math.min(1, dt * 18)); });
    }

    renderer.render(scene, camera);
  }

  return {
    resize,
    update,
    setAIState(st) { animState.aiState = st; },
    setGesture(g, dur = 2.4) { animState.gesture = g; animState.gestureTimer = dur; },
    setFFT(low, mid, high, fft8) {
      animState.fftLow = low; animState.fftMid = mid; animState.fftHigh = high; animState.fft8 = fft8;
    },
    setMicLevel(lvl) { animState.micLevel = lvl; },
    setDisplayMode(mode) {
      animState.displayMode = mode;
      eagleGroup.visible = mode === '3d';
      orbGroup.visible = mode === 'orb_fft';
      customGlbGroup.visible = mode === 'glb' && hasCustomGlb;
    },
    setMirror(m) { animState.mirror = m; },
    setScale(s) { animState.scale = s; },
    setRingVisible(v) { pedestalRing.visible = v; },
    addYaw(deltaRad) { animState.yaw += deltaRad; },
    loadGlbFile(arrayBuffer, onDone, onErr) {
      const loader = new GLTFLoader();
      loader.parse(arrayBuffer, '', (gltf) => {
        while (customGlbGroup.children.length) customGlbGroup.remove(customGlbGroup.children[0]);
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const scale = 2.0 / Math.max(size.y, 0.01);
        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        customGlbGroup.add(root);
        customMixer = gltf.animations?.length ? new THREE.AnimationMixer(root) : null;
        if (customMixer) customMixer.clipAction(gltf.animations[0]).play();
        hasCustomGlb = true;
        this.setDisplayMode('glb');
        onDone?.();
      }, (e) => onErr?.(e));
    },
  };
}
