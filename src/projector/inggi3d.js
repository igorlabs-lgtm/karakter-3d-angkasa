import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * 3D Anime Cel-Shaded Character Rig for INGGI (Ref: Gemini_Generated_Image_c940063375cab341.jpeg)
 * - True 3-step Anime Toon Shading + Crisp Dark Ink Inverted-Hull Outlines
 * - Exact Color Palette: Sky Blue (#5CB8E4), Leaf Green (#63B85B), Orange (#F6922B),
 *   Red Backpack & Heart (#DF423B), Navy Scarf & Shorts (#254572), Cream White Bib (#FFF7EC)
 * - Procedural high-res CanvasTextures for Anime Glossy Blue Eyes, Heart Emblem, Rosy Blush
 * - Real-time Audio FFT Lip-Sync + Playful Energetic Childlike Gestures (Welcome, Pointing, Jumping, Thinking, Thumbs Up)
 */
export function createInggiProjectorStage(container) {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 60);
  camera.position.set(0, 1.18, 3.45);
  camera.lookAt(0, 1.02, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  // Bright, clean anime studio lighting
  scene.add(new THREE.AmbientLight(0xffffff, 0.78));
  const keyLight = new THREE.DirectionalLight(0xfff9f0, 1.55);
  keyLight.position.set(2.5, 4.0, 3.5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
  rimLight.position.set(-2.2, 2.6, -3.0);
  scene.add(rimLight);

  const stagePivot = new THREE.Group();
  scene.add(stagePivot);

  // Soft Glowing Pedestal Ring
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x5cb8e4,
    emissive: 0x5cb8e4,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const pedestalRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 16, 64), ringMat);
  pedestalRing.rotation.x = Math.PI / 2;
  pedestalRing.position.y = 0.02;
  stagePivot.add(pedestalRing);

  // --- 3-STEP ANIME TOON GRADIENT MAP ---
  const gradData = new Uint8Array([145, 145, 145, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  const toonGrad = new THREE.DataTexture(gradData, 3, 1, THREE.RGBAFormat);
  toonGrad.minFilter = THREE.NearestFilter;
  toonGrad.magFilter = THREE.NearestFilter;
  toonGrad.needsUpdate = true;

  const makeToon = (hex, extra = {}) =>
    new THREE.MeshToonMaterial({ color: hex, gradientMap: toonGrad, ...extra });

  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b2230, side: THREE.BackSide });

  // Exact Inggi Color Palette from Reference Sheet
  const mBlue = makeToon(0x5cb8e4);
  const mGreen = makeToon(0x63b85b);
  const mGreenDark = makeToon(0x4a9b44);
  const mOrange = makeToon(0xf6922b);
  const mOrangeDark = makeToon(0xd97316);
  const mRed = makeToon(0xdf423b);
  const mRedDark = makeToon(0xb82e28);
  const mNavy = makeToon(0x254572);
  const mCream = makeToon(0xfff7ec);
  const mMouthIn = new THREE.MeshBasicMaterial({ color: 0x6b1b1b });
  const mTongue = makeToon(0xf47280);
  const mSilver = makeToon(0xdbe4ee);

  // Procedural Anime Eye Texture (matching Eye Detail in reference sheet!)
  function createAnimeEyeTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, 256, 256);

    // Outer dark navy iris ring
    g.fillStyle = '#182438';
    g.beginPath(); g.ellipse(128, 134, 82, 92, 0, 0, Math.PI * 2); g.fill();

    // Luminous sky-blue lower iris crescent
    const grad = g.createRadialGradient(128, 168, 12, 128, 148, 76);
    grad.addColorStop(0, '#8EE0FF');
    grad.addColorStop(0.55, '#3E9CD6');
    grad.addColorStop(1, '#182438');
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(128, 142, 66, 74, 0, 0, Math.PI * 2); g.fill();

    // Deep glossy pupil
    g.fillStyle = '#0D1320';
    g.beginPath(); g.ellipse(128, 130, 38, 46, 0, 0, Math.PI * 2); g.fill();

    // Dual anime catchlights
    g.fillStyle = '#FFFFFF';
    g.beginPath(); g.ellipse(158, 92, 22, 20, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(98, 166, 10, 0, Math.PI * 2); g.fill();

    // Thick cute upper eyelash arch
    g.strokeStyle = '#141B29';
    g.lineWidth = 18;
    g.lineCap = 'round';
    g.beginPath(); g.arc(128, 138, 92, Math.PI * 1.12, Math.PI * 1.88); g.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Procedural Heart Chest Emblem Texture
  function createHeartTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#DF423B';
    g.strokeStyle = '#1B2230';
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(128, 212);
    g.bezierCurveTo(32, 148, 24, 62, 82, 50);
    g.bezierCurveTo(110, 44, 128, 72, 128, 86);
    g.bezierCurveTo(128, 72, 146, 44, 174, 50);
    g.bezierCurveTo(232, 62, 224, 148, 128, 212);
    g.closePath();
    g.fill();
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Procedural Rosy Blush Texture
  function createBlushTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 32, 6, 64, 32, 52);
    gr.addColorStop(0, 'rgba(255, 118, 148, 0.78)');
    gr.addColorStop(1, 'rgba(255, 118, 148, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 64);
    g.strokeStyle = 'rgba(235, 72, 110, 0.65)';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const x of [42, 64, 86]) {
      g.beginPath(); g.moveTo(x - 6, 42); g.lineTo(x + 6, 22); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const mEye = new THREE.MeshBasicMaterial({ map: createAnimeEyeTexture() });
  const mHeart = new THREE.MeshBasicMaterial({ map: createHeartTexture(), transparent: true });
  const mBlush = new THREE.MeshBasicMaterial({ map: createBlushTexture(), transparent: true, depthWrite: false });

  // Helper: adds a mesh + optional crisp anime cel outline
  const addM = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], outline = 0.032) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scl);
    parent.add(mesh);
    if (outline > 0) {
      const out = new THREE.Mesh(geo, outlineMat);
      out.scale.setScalar(1 + outline);
      mesh.add(out);
    }
    return mesh;
  };

  // --- BUILD 3D ANIME INGGI ---
  const inggiGroup = new THREE.Group();
  stagePivot.add(inggiGroup);

  const bodyRoot = new THREE.Group();
  inggiGroup.add(bodyRoot);

  // --- FEET & LEGS (Navy shorts cuffs + Orange bird feet with 3 toes!) ---
  const legs = [];
  for (const sx of [-0.18, 0.18]) {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.44, 0);
    bodyRoot.add(leg);
    // Navy inner shorts cuff
    addM(leg, new THREE.CylinderGeometry(0.11, 0.105, 0.14, 18), mNavy, [0, -0.06, 0], [0, 0, 0], [1, 1, 1], 0.04);
    // Orange ankle
    addM(leg, new THREE.CylinderGeometry(0.062, 0.056, 0.24, 16), mOrange, [0, -0.24, 0], [0, 0, 0], [1, 1, 1], 0.04);
    // 3 sculpted orange toes
    for (const deg of [-28, 0, 28]) {
      const r = (deg * Math.PI) / 180;
      addM(leg, new THREE.CapsuleGeometry(0.042, 0.14, 6, 12), mOrange, [Math.sin(r) * 0.085, -0.39, Math.cos(r) * 0.105], [Math.PI / 2, r, 0], [1, 1, 0.78], 0.05);
    }
    legs.push(leg);
  }

  // --- TORSO (Orange Overalls + Cream White Chest Bib + Red Heart Emblem + Navy Scarf + Red Backpack!) ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyRoot.add(torso);

  // Cute rounded orange overalls lower body
  addM(torso, new THREE.SphereGeometry(0.41, 28, 22), mOrange, [0, 0.18, 0], [0, 0, 0], [1.02, 0.96, 0.92], 0.028);
  // Overall shorts legs
  addM(torso, new THREE.CylinderGeometry(0.155, 0.17, 0.22, 18), mOrange, [-0.18, -0.10, 0], [0, 0, 0], [1, 1, 0.95], 0.035);
  addM(torso, new THREE.CylinderGeometry(0.155, 0.17, 0.22, 18), mOrange, [0.18, -0.10, 0], [0, 0, 0], [1, 1, 0.95], 0.035);
  // Overall front pocket + brass buttons
  addM(torso, new THREE.BoxGeometry(0.32, 0.20, 0.05), mOrangeDark, [0, 0.12, 0.36], [0.06, 0, 0], [1, 1, 1], 0.035);

  // Cream-White Chest Shirt / Bib
  addM(torso, new THREE.SphereGeometry(0.33, 24, 20), mCream, [0, 0.44, 0.06], [0, 0, 0], [0.95, 0.88, 0.88], 0.026);
  // Red Heart Emblem right on the center of the chest!
  addM(torso, new THREE.PlaneGeometry(0.24, 0.24), mHeart, [0, 0.40, 0.358], [0, 0, 0], [1, 1, 1], 0);

  // Orange Overall Shoulder Straps
  addM(torso, new THREE.BoxGeometry(0.075, 0.42, 0.05), mOrange, [-0.21, 0.45, 0.24], [-0.18, 0, -0.10], [1, 1, 1], 0.04);
  addM(torso, new THREE.BoxGeometry(0.075, 0.42, 0.05), mOrange, [0.21, 0.45, 0.24], [-0.18, 0, 0.10], [1, 1, 1], 0.04);

  // Navy Blue Explorer Scarf around Neck + Triangular Front Kerchief
  addM(torso, new THREE.TorusGeometry(0.28, 0.082, 14, 32), mNavy, [0, 0.68, 0.0], [Math.PI / 2 + 0.12, 0, 0], [1.05, 1.0, 0.92], 0.032);
  addM(torso, new THREE.ConeGeometry(0.20, 0.26, 4), mNavy, [0, 0.56, 0.27], [Math.PI - 0.22, Math.PI / 4, 0], [1.05, 1.0, 0.42], 0.035);

  // --- RED EXPLORER BACKPACK ON BACK (matching Back & Side reference views!) ---
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.36, -0.36);
  torso.add(backpack);
  // Main rounded red pack
  addM(backpack, new THREE.SphereGeometry(0.30, 22, 18), mRed, [0, 0.02, -0.06], [0, 0, 0], [0.98, 1.15, 0.68], 0.032);
  // Front zippered pouch on backpack
  addM(backpack, new THREE.BoxGeometry(0.38, 0.24, 0.12), mRedDark, [0, -0.08, -0.22], [0, 0, 0], [1, 1, 1], 0.035);
  addM(backpack, new THREE.BoxGeometry(0.32, 0.024, 0.03), mSilver, [0, 0.0, -0.28], [0, 0, 0], [1, 1, 1], 0);
  // Top handle loop
  addM(backpack, new THREE.TorusGeometry(0.08, 0.022, 10, 20, Math.PI), mRed, [0, 0.35, -0.04], [0, 0, 0], [1, 1, 1], 0.05);
  // Red backpack straps over shoulders
  addM(torso, new THREE.TorusGeometry(0.23, 0.038, 10, 24), mRed, [-0.27, 0.42, -0.02], [0, Math.PI / 2, 0], [1.22, 1.15, 0.72], 0.04);
  addM(torso, new THREE.TorusGeometry(0.23, 0.038, 10, 24), mRed, [0.27, 0.42, -0.02], [0, Math.PI / 2, 0], [1.22, 1.15, 0.72], 0.04);

  // --- LAYERED LEAF-GREEN FEATHERED ARMS / WINGS (#63B85B) ---
  const buildGreenWingArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.38, 0.56, 0.0);
    torso.add(sh);

    // Upper green plumage sleeve
    addM(sh, new THREE.SphereGeometry(0.145, 16, 14), mGreen, [side * 0.09, -0.08, 0], [0, 0, side * -0.25], [0.85, 1.25, 0.85], 0.04);
    for (let j = 0; j < 3; j++) {
      addM(sh, new THREE.CapsuleGeometry(0.052, 0.14, 6, 10), j % 2 === 0 ? mGreen : mGreenDark, [side * (0.13 + j * 0.02), -0.16 - j * 0.05, -0.04 + j * 0.035], [0, 0, side * (-0.22 - j * 0.08)], [0.75, 1, 0.9], 0.045);
    }

    const el = new THREE.Group();
    el.position.set(side * 0.16, -0.26, 0.02);
    sh.add(el);

    addM(el, new THREE.CapsuleGeometry(0.092, 0.18, 8, 14), mGreen, [0, -0.12, 0.02], [-0.12, 0, 0], [0.82, 1, 0.88], 0.04);
    // Feathered hand + 4 green primary finger feathers + thumb
    const hand = new THREE.Group();
    hand.position.set(0, -0.24, 0.03);
    el.add(hand);
    for (let f = 0; f < 4; f++) {
      addM(
        hand,
        new THREE.CapsuleGeometry(0.032, 0.13 - Math.abs(f - 1.5) * 0.015, 6, 10),
        f >= 2 ? mGreenDark : mGreen,
        [side * (f - 1.5) * 0.038, -0.09, 0.015],
        [-0.1, 0, side * (f - 1.5) * -0.18],
        [0.75, 1, 0.72],
        0.05
      );
    }
    addM(hand, new THREE.CapsuleGeometry(0.032, 0.10, 6, 10), mGreen, [-side * 0.075, -0.03, 0.035], [0, 0, side * 0.75], [0.8, 1, 0.8], 0.05);

    return { sh, el, hand };
  };
  const leftArm = buildGreenWingArm(-1);
  const rightArm = buildGreenWingArm(1);

  // --- SKY-BLUE HEAD (#5CB8E4) + CREST TUFT + BIG ANIME EYES + ROSY BLUSH + ORANGE BEAK ---
  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.02);
  torso.add(head);

  // Main fluffy sky-blue head
  addM(head, new THREE.SphereGeometry(0.41, 30, 24), mBlue, [0, 0.36, 0], [0, 0, 0], [1.04, 0.98, 0.98], 0.025);
  // Cute fluffy side cheek tufts
  addM(head, new THREE.SphereGeometry(0.15, 16, 14), mBlue, [-0.33, 0.24, 0.10], [0, 0, 0.25], [1.05, 0.82, 0.85], 0.035);
  addM(head, new THREE.SphereGeometry(0.15, 16, 14), mBlue, [0.33, 0.24, 0.10], [0, 0, -0.25], [1.05, 0.82, 0.85], 0.035);
  // Iconic sky-blue head crest tufts on top!
  addM(head, new THREE.ConeGeometry(0.095, 0.24, 12), mBlue, [-0.05, 0.77, -0.03], [-0.28, 0, 0.32], [1, 1, 0.75], 0.045);
  addM(head, new THREE.ConeGeometry(0.080, 0.20, 12), mBlue, [0.06, 0.75, -0.06], [-0.34, 0, -0.22], [1, 1, 0.75], 0.045);

  // Big Glossy Anime Sky-Blue Eyes + Eyelids + Cute Expressive Brows + Rosy Blush
  const eyelids = [];
  const brows = [];
  const eyeMeshes = [];
  const blushes = [];
  for (const side of [-1, 1]) {
    const ep = new THREE.Group();
    ep.position.set(side * 0.175, 0.40, 0.345);
    ep.rotation.y = side * 0.22;
    head.add(ep);

    // Glossy anime eye disc mapped onto sphere
    const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 22, 18), mEye);
    eyeMesh.scale.set(0.95, 1.08, 0.48);
    eyeMesh.rotation.y = -Math.PI / 2;
    ep.add(eyeMesh);
    eyeMeshes.push(eyeMesh);

    // Upper eyelid (sky-blue) for natural blink, wink & happy squint
    const lid = addM(ep, new THREE.SphereGeometry(0.122, 18, 14), mBlue, [0, 0.095, 0.012], [0, 0, 0], [1.04, 0.10, 0.56], 0.02);
    eyelids.push(lid);

    // Cute Eyebrow
    const brow = addM(head, new THREE.CapsuleGeometry(0.020, 0.11, 6, 10), mNavy, [side * 0.175, 0.555, 0.37], [0, side * 0.2, Math.PI / 2 + side * -0.15], [1, 1, 1], 0);
    brows.push(brow);

    // Rosy Pink Blush Patch under each eye!
    const blush = addM(head, new THREE.PlaneGeometry(0.15, 0.085), mBlush, [side * 0.245, 0.265, 0.355], [0, side * 0.42, 0], [1, 1, 1], 0);
    blushes.push(blush);
  }

  // Sculpted Reference-Accurate Smiling Anime Beak (fits snugly when closed, opens cleanly!)
  const beakRoot = new THREE.Group();
  beakRoot.position.set(0, 0.285, 0.375);
  head.add(beakRoot);

  // Recessed dark maroon mouth cavity (only visible when jaw opens)
  const mouthCavity = addM(beakRoot, new THREE.SphereGeometry(0.088, 18, 14), mMouthIn, [0, -0.012, 0.015], [0, 0, 0], [1.18, 0.78, 0.75], 0);

  // Smooth sculpted Upper Beak (Lathe/organic curved bill with gentle smiling corners & rounded tip)
  const upperBeak = new THREE.Group();
  upperBeak.position.set(0, 0.025, 0.0);
  beakRoot.add(upperBeak);

  // Wide smooth upper bridge
  addM(upperBeak, new THREE.SphereGeometry(0.132, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), mOrange, [0, -0.015, 0.055], [0.22, 0, 0], [1.16, 0.86, 1.38], 0.032);
  // Gently curved rounded beak tip
  addM(upperBeak, new THREE.SphereGeometry(0.072, 18, 14), mOrange, [0, -0.026, 0.195], [0.48, 0, 0], [0.95, 0.76, 1.18], 0.038);
  // Subtle dark smile seam rim under upper beak
  addM(upperBeak, new THREE.TorusGeometry(0.105, 0.009, 8, 24, Math.PI), outlineMat, [0, -0.022, 0.072], [Math.PI / 2 + 0.12, 0, 0], [1.22, 1.35, 1], 0);

  // Smooth sculpted U-shaped Lower Beak (hinged at back so it moves cleanly up & down!)
  const lowerBeak = new THREE.Group();
  lowerBeak.position.set(0, -0.016, 0.01);
  beakRoot.add(lowerBeak);

  // Lower mandible shell (nested cleanly inside upper beak when closed)
  addM(lowerBeak, new THREE.SphereGeometry(0.112, 22, 16, 0, Math.PI * 2, Math.PI * 0.44, Math.PI * 0.56), mOrangeDark, [0, 0.006, 0.055], [-0.08, 0, 0], [1.08, 0.78, 1.30], 0.034);
  // Cute coral-pink tongue nestled inside lower mandible
  addM(lowerBeak, new THREE.SphereGeometry(0.064, 16, 12), mTongue, [0, -0.010, 0.078], [0.1, 0, 0], [1.12, 0.42, 1.12], 0);

  // --- DEDICATED 3D BACKGROUND (.GLB) CONTAINER & LIGHTING ---
  const bgGlbGroup = new THREE.Group();
  bgGlbGroup.visible = false;
  scene.add(bgGlbGroup);
  const bgLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.0);
  scene.add(bgLight);
  let bgMixer = null;
  let hasBgGlb = false;

  // --- 3D HOLOGRAM FFT CORE (No-3D-Character Mode) ---
  const orbGroup = new THREE.Group();
  orbGroup.position.set(0, 1.08, 0);
  orbGroup.visible = false;
  stagePivot.add(orbGroup);

  const orbCoreMat = new THREE.MeshStandardMaterial({
    color: 0x5cb8e4, emissive: 0x5cb8e4, emissiveIntensity: 1.5, roughness: 0.15, wireframe: true,
  });
  const orbCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 2), orbCoreMat);
  orbGroup.add(orbCore);
  const orbInner = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 24, 20),
    new THREE.MeshStandardMaterial({ color: 0xfff7ec, emissive: 0xf472b6, emissiveIntensity: 1.1, transparent: true, opacity: 0.82 })
  );
  orbGroup.add(orbInner);

  const orbBars = [];
  const barMat = new THREE.MeshStandardMaterial({ color: 0xf6922b, emissive: 0xf6922b, emissiveIntensity: 1.4, roughness: 0.25 });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.042), barMat);
    b.position.set(Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0);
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

  // --- 3D HOLOGRAM MATERIALIZATION BEAM, SCAN RING & EXPRESSION/SPEAK FX ---
  const holoFxGroup = new THREE.Group();
  scene.add(holoFxGroup);

  const holoBeamMat = new THREE.MeshBasicMaterial({
    color: 0x5cb8e4, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const holoBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 2.55, 32, 1, true), holoBeamMat);
  holoBeam.position.set(0, 1.25, 0);
  holoBeam.visible = false;
  holoFxGroup.add(holoBeam);

  const holoScanMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const holoScanRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.035, 12, 48), holoScanMat);
  holoScanRing.rotation.x = Math.PI / 2;
  holoScanRing.visible = false;
  holoFxGroup.add(holoScanRing);

  // Speaking Sound Aura Rings
  const speakRings = [];
  for (let i = 0; i < 2; i++) {
    const rm = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0x5cb8e4 : 0xf6922b,
      transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 10, 48), rm);
    rMesh.rotation.x = Math.PI / 2;
    rMesh.position.set(0, 0.95, 0);
    rMesh.visible = false;
    holoFxGroup.add(rMesh);
    speakRings.push({ mesh: rMesh, mat: rm, phase: i * 0.5 });
  }

  // Expression & Materialization Sparkle Particle Pool (28 particles)
  const fxParticles = [];
  const pGeo = new THREE.OctahedronGeometry(0.055, 0);
  for (let i = 0; i < 28; i++) {
    const pm = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(pGeo, pm);
    mesh.visible = false;
    holoFxGroup.add(mesh);
    fxParticles.push({
      mesh, mat: pm,
      vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 1,
    });
  }

  function spawnFxBurst(mode = 'happy', count = 18) {
    const palettes = {
      hologram: [0x5cb8e4, 0x7dd3fc, 0xffffff, 0x38bdf8],
      happy: [0xf6922b, 0xdf423b, 0x5cb8e4, 0xfde047],
      celebrate: [0xf6922b, 0xdf423b, 0x63b85b, 0xf472b6, 0x38bdf8],
      jumping: [0x63b85b, 0xf6922b, 0x5cb8e4, 0xfde047],
      surprised: [0xfde047, 0xffffff, 0x38bdf8, 0xf6922b],
      laughing: [0xf472b6, 0xf6922b, 0x63b85b, 0x7dd3fc],
      wink: [0xdf423b, 0xf472b6, 0xfff7ec, 0xf6922b],
      thinking: [0x38bdf8, 0x818cf8, 0x7dd3fc],
      speak: [0x5cb8e4, 0xf6922b, 0xfff7ec],
    };
    const cols = palettes[mode] || palettes.happy;
    let spawned = 0;
    for (let i = 0; i < fxParticles.length && spawned < count; i++) {
      const p = fxParticles[i];
      if (p.life > 0.15) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = mode === 'hologram' ? (0.35 + Math.random() * 0.55) : (0.7 + Math.random() * 1.15);
      p.mesh.position.set(
        Math.cos(a) * (0.28 + Math.random() * 0.35),
        mode === 'hologram' ? (0.1 + Math.random() * 1.8) : (0.85 + Math.random() * 0.75),
        Math.sin(a) * (0.28 + Math.random() * 0.35)
      );
      p.vx = Math.cos(a) * spd;
      p.vy = mode === 'hologram' ? (1.1 + Math.random() * 1.2) : (0.55 + Math.random() * 1.2);
      p.vz = Math.sin(a) * spd;
      p.maxLife = 0.75 + Math.random() * 0.65;
      p.life = p.maxLife;
      p.mat.color.setHex(cols[spawned % cols.length]);
      p.mesh.visible = true;
      spawned++;
    }
  }

  const animState = {
    t: 0,
    aiState: 'SLEEPING',
    expression: 'sleepy',
    gesture: 'none',
    gestureTimer: 0,
    fftLow: 0, fftMid: 0, fftHigh: 0,
    fft8: [0, 0, 0, 0, 0, 0, 0, 0],
    fftThreshold: 0.10,
    syllablePhase: 0,
    prevFftRaw: 0,
    micLevel: 0,
    displayMode: '3d',
    mirror: false,
    scale: 1.0,
    yaw: 0.0,
    blinkTimer: 2.2,
    blinkPhase: 0,
    standbyBlank: false,
    holoMode: 'solid', // 'blank' | 'appearing' | 'solid' | 'disappearing'
    holoProgress: 1.0,
    visualFxEnabled: true,
    // Locomotion (maju, mundur, samping kiri/kanan, berputar 360°)
    posX: 0.0,
    posZ: 0.0,
    targetX: 0.0,
    targetZ: 0.0,
    walkCycle: 0.0,
    walkTurnYaw: 0.0,
    spinRemaining: 0.0,
    autoWalkEnabled: true,
    autoWalkTimer: 3.2,
    // Non-monotonous expression & eye-glance dynamics
    autoExprTimer: 3.5,
    eyeGlanceX: 0.0,
    eyeGlanceY: 0.0,
    eyeGlanceTimer: 1.6,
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
    if (bgMixer) bgMixer.update(dt);

    const k = Math.min(1, dt * 10);
    const t = animState.t;

    // --- THRESHOLDED FFT + ACTIVE UP-DOWN SYLLABIC ARTICULATION ---
    const rawVoice = Math.min(1, animState.fftLow * 0.78 + animState.fftMid * 0.45);
    const thresh = animState.fftThreshold;
    const gated = rawVoice > thresh ? Math.min(1, (rawVoice - thresh) / Math.max(0.08, 1 - thresh)) : 0;
    const deltaSpike = Math.max(0, rawVoice - animState.prevFftRaw) * 4.5;
    animState.prevFftRaw = lerp(animState.prevFftRaw, rawVoice, Math.min(1, dt * 14));

    if (gated > 0.02) {
      // Advance syllable phase faster when vocal energy changes so jaw actively flaps up & down!
      animState.syllablePhase += dt * (15.5 + gated * 9.0 + deltaSpike * 6.0);
    }
    const syllWave = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(animState.syllablePhase), 1.35);
    const activeMouth = animState.aiState === 'SPEAKING' && gated > 0.01
      ? Math.min(1, gated * (0.55 + syllWave * 0.65) + Math.min(0.35, deltaSpike))
      : 0;

    const vocal = gated;
    const breath = Math.sin(t * (animState.aiState === 'SLEEPING' ? 1.4 : 2.8));

    const colHex =
      animState.aiState === 'SPEAKING' ? 0xf6922b :
      animState.aiState === 'LISTENING' ? 0x5cb8e4 :
      animState.aiState === 'THINKING' ? 0xf472b6 : 0x60a5fa;
    ringMat.color.setHex(colHex);
    ringMat.emissive.setHex(colHex);
    orbCoreMat.color.setHex(colHex);
    orbCoreMat.emissive.setHex(colHex);

    // --- AUTONOMOUS NON-MONOTONOUS EXPRESSION & STAGE WALKING ---
    const isAwake = animState.aiState !== 'SLEEPING' && animState.holoMode === 'solid';
    if (isAwake) {
      // Natural eye glances so eyes are never frozen/monotonous
      animState.eyeGlanceTimer -= dt;
      if (animState.eyeGlanceTimer <= 0) {
        animState.eyeGlanceTimer = 1.3 + Math.random() * 2.2;
        const r = Math.random();
        if (r < 0.45) {
          animState.eyeGlanceX = 0; animState.eyeGlanceY = 0;
        } else {
          animState.eyeGlanceX = (Math.random() - 0.5) * 0.24;
          animState.eyeGlanceY = (Math.random() - 0.5) * 0.14;
        }
      }

      // Autonomous playful expression shifts so Inggi never looks monotonous
      animState.autoExprTimer -= dt;
      if (animState.autoExprTimer <= 0) {
        animState.autoExprTimer = animState.aiState === 'SPEAKING'
          ? (2.4 + Math.random() * 2.2)
          : (3.6 + Math.random() * 3.0);
        const pool = animState.aiState === 'SPEAKING'
          ? ['happy', 'excited', 'wink', 'laughing', 'surprised', 'curious']
          : ['happy', 'curious', 'wink', 'excited', 'thinking'];
        animState.expression = pool[Math.floor(Math.random() * pool.length)];
      }

      // Autonomous stage roaming (maju, mundur, samping kiri/kanan, berputar 360°)
      if (animState.autoWalkEnabled) {
        animState.autoWalkTimer -= dt;
        if (animState.autoWalkTimer <= 0) {
          animState.autoWalkTimer = 3.8 + Math.random() * 3.6;
          const roll = Math.random();
          if (roll < 0.18) {
            // Playful 360° spin!
            animState.spinRemaining = Math.PI * 2;
            if (animState.visualFxEnabled) spawnFxBurst('happy', 14);
          } else if (roll < 0.40) {
            // Walk forward closer to audience
            animState.targetZ = Math.min(0.45, animState.posZ + 0.34);
            animState.targetX = (Math.random() - 0.5) * 0.35;
          } else if (roll < 0.62) {
            // Walk backward
            animState.targetZ = Math.max(-0.48, animState.posZ - 0.34);
            animState.targetX = (Math.random() - 0.5) * 0.35;
          } else if (roll < 0.88) {
            // Walk sideways left or right
            animState.targetX = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.38);
            animState.targetZ = (Math.random() - 0.5) * 0.25;
          } else {
            // Return smoothly to center
            animState.targetX = 0;
            animState.targetZ = 0;
          }
        }
      }
    }

    // Smooth locomotion towards (targetX, targetZ)
    const dx = animState.targetX - animState.posX;
    const dz = animState.targetZ - animState.posZ;
    const dist = Math.hypot(dx, dz);
    let moveFactor = 0;
    if (dist > 0.015) {
      const stepSpd = Math.min(dist, dt * 0.92);
      animState.posX += (dx / dist) * stepSpd;
      animState.posZ += (dz / dist) * stepSpd;
      moveFactor = Math.min(1, dist * 3.5);
      animState.walkCycle += dt * (9.5 + moveFactor * 3.5);
      // Turn gently toward walking direction (clamped so she still faces audience nicely)
      const desiredTurn = Math.atan2(dx, dz) * 0.42;
      animState.walkTurnYaw = lerp(animState.walkTurnYaw, Math.max(-0.68, Math.min(0.68, desiredTurn)), Math.min(1, dt * 7));
    } else {
      animState.walkTurnYaw = lerp(animState.walkTurnYaw, 0, Math.min(1, dt * 6));
    }

    // Playful 360° Spin animation
    let isSpinning = false;
    if (animState.spinRemaining > 0.001) {
      isSpinning = true;
      const spinStep = Math.min(animState.spinRemaining, dt * 6.8);
      animState.yaw += spinStep;
      animState.spinRemaining -= spinStep;
      animState.walkCycle += dt * 11.0;
      moveFactor = Math.max(moveFactor, 0.75);
    }

    stagePivot.position.x = animState.posX;
    stagePivot.position.z = animState.posZ;
    stagePivot.rotation.y = lerp(stagePivot.rotation.y, animState.yaw + animState.walkTurnYaw, Math.min(1, dt * 10));
    const s = animState.scale;
    stagePivot.scale.set(animState.mirror ? -s : s, s, s);

    if (pedestalRing.visible) {
      pedestalRing.rotation.z += dt * (animState.aiState === 'SPEAKING' || isSpinning ? 1.2 : 0.35);
      const ps = 1 + Math.sin(t * 3.5) * 0.03 + vocal * 0.10;
      pedestalRing.scale.set(ps, ps, 1);
    }

    if (orbGroup.visible) {
      orbCore.rotation.y += dt * (0.5 + vocal * 1.5);
      orbCore.rotation.x += dt * 0.3;
      const os = 1 + breath * 0.04 + Math.max(vocal, animState.micLevel * 0.6) * 0.28;
      orbCore.scale.set(os, os, os);
      orbInner.scale.set(os, os, os);
      for (let i = 0; i < orbBars.length; i++) {
        const v = Math.max(animState.fft8[i % 8], animState.micLevel * 0.45);
        orbBars[i].scale.y = lerp(orbBars[i].scale.y, 0.35 + v * 2.8, Math.min(1, dt * 18));
      }
    }

    // --- PLAYFUL, CHEERFUL, NON-MONOTONOUS ANIMATION + WALKING LEGS FOR INGGI! ---
    if (inggiGroup.visible) {
      let bodyY = breath * 0.022;
      let tPitch = 0, tRoll = Math.sin(t * 1.8) * 0.045;
      let lsX = -0.05, lsZ = -0.18, leX = -0.22, leZ = 0.18;
      let rsX = -0.05, rsZ = 0.18, reX = -0.22, reZ = -0.18;

      if (animState.aiState === 'SLEEPING') {
        bodyY = -0.04 + breath * 0.014;
        tPitch = 0.18; tRoll = 0.06;
        lsZ = -0.08; rsZ = 0.08;
      } else if (animState.aiState === 'LISTENING') {
        bodyY = Math.abs(Math.sin(t * 2.4)) * 0.032;
        tRoll = Math.sin(t * 2.2) * 0.075;
        lsZ = -0.26 - Math.sin(t * 2.2) * 0.06;
        rsZ = 0.26 + Math.sin(t * 2.2) * 0.06;
      } else if (animState.aiState === 'SPEAKING') {
        bodyY = 0.02 + Math.abs(Math.sin(t * 5.2)) * (0.04 + vocal * 0.08);
        tPitch = -0.04 - vocal * 0.05;
        tRoll = Math.sin(t * 3.8) * (0.07 + vocal * 0.09);
        const fL = Math.sin(t * 7.5) * (0.28 + vocal * 0.45);
        const fR = Math.cos(t * 7.0) * (0.28 + vocal * 0.45);
        lsX = -0.35 - vocal * 0.25; lsZ = -0.45 - Math.abs(fL) * 0.45; leX = -0.48;
        rsX = -0.35 - vocal * 0.25; rsZ = 0.45 + Math.abs(fR) * 0.45; reX = -0.48;
      }

      // Walking / Spinning leg stepping, bouncy hop & wing swing
      const wSin = Math.sin(animState.walkCycle);
      if (moveFactor > 0.02) {
        bodyY += Math.abs(wSin) * 0.075 * moveFactor;
        tPitch += (dz > 0 ? 0.08 : dz < 0 ? -0.06 : 0.03) * moveFactor;
        tRoll += wSin * 0.09 * moveFactor;
        lsX += wSin * 0.55 * moveFactor;
        rsX -= wSin * 0.55 * moveFactor;
        if (isSpinning) {
          lsZ = -1.35; rsZ = 1.35;
          bodyY += 0.12;
        }
      }
      // Animate Left & Right Legs (stepping forward/backward/sideways)
      const legSwing = wSin * 0.62 * moveFactor;
      const legLiftL = Math.max(0, wSin) * 0.09 * moveFactor;
      const legLiftR = Math.max(0, -wSin) * 0.09 * moveFactor;
      legs[0].rotation.x = lerp(legs[0].rotation.x, legSwing, Math.min(1, dt * 16));
      legs[1].rotation.x = lerp(legs[1].rotation.x, -legSwing, Math.min(1, dt * 16));
      legs[0].position.y = lerp(legs[0].position.y, 0.44 + legLiftL, Math.min(1, dt * 16));
      legs[1].position.y = lerp(legs[1].position.y, 0.44 + legLiftR, Math.min(1, dt * 16));

      if (animState.gesture === 'welcome' || animState.gesture === 'wave') {
        lsX = -0.22; lsZ = -1.45 + Math.sin(t * 10) * 0.18; leX = -0.15;
        rsX = -0.22; rsZ = 1.45 + Math.sin(t * 12) * 0.26; reX = -0.15;
        bodyY += Math.abs(Math.sin(t * 6)) * 0.06;
      } else if (animState.gesture === 'pointing') {
        lsX = -0.78; lsZ = -1.55; leX = -0.22;
        rsX = -0.10; rsZ = 0.38; reX = -0.35; reZ = -0.58;
      } else if (animState.gesture === 'jumping' || animState.gesture === 'celebrate') {
        const j = Math.abs(Math.sin(t * 9));
        bodyY += j * 0.24;
        lsZ = -1.65 - j * 0.35; rsZ = 1.65 + j * 0.35;
      } else if (animState.gesture === 'thinking') {
        rsX = -0.75; rsZ = 0.18; reX = -1.25; reZ = -0.55;
        lsX = -0.25; lsZ = -0.15; leX = -0.55; leZ = 0.65;
      } else if (animState.gesture === 'thumbs_up') {
        rsX = -0.95; rsZ = 0.24; reX = -0.68;
        lsX = -0.10; lsZ = -0.32; leX = -0.30; leZ = 0.55;
      }

      bodyRoot.position.y = lerp(bodyRoot.position.y, bodyY, k);
      const stretch = 1 + vocal * 0.065 + (moveFactor > 0.1 ? Math.abs(wSin) * 0.04 : 0);
      const squash = 1 / Math.sqrt(stretch);
      bodyRoot.scale.lerp(new THREE.Vector3(squash, stretch, squash), k);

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

      const expr = animState.expression;
      const exprHeadTilt =
        expr === 'curious' ? 0.20 :
        expr === 'thinking' ? -0.22 :
        expr === 'wink' ? 0.15 :
        expr === 'laughing' ? Math.sin(t * 9) * 0.10 :
        Math.sin(t * 2.4) * (0.10 + vocal * 0.08);
      const hTilt = animState.aiState === 'SLEEPING' ? 0.16 : exprHeadTilt;
      head.rotation.y = lerp(head.rotation.y, animState.aiState === 'SLEEPING' ? 0 : Math.sin(t * 1.6) * 0.18 + animState.eyeGlanceX * 0.6, k);
      head.rotation.x = lerp(head.rotation.x, animState.aiState === 'SLEEPING' ? 0.28 : -0.02 + Math.sin(t * 6.0) * vocal * 0.09 + animState.eyeGlanceY * 0.5, k);
      head.rotation.z = lerp(head.rotation.z, hTilt, k);

      // Dynamic Eyebrows, Eye Glance & Rosy Blush (never monotonous!)
      const ek = Math.min(1, dt * 14);
      const browBaseY = 0.555;
      const bY0 = expr === 'surprised' || expr === 'excited' ? browBaseY + 0.045 :
                  expr === 'wink' ? browBaseY - 0.03 :
                  expr === 'thinking' ? browBaseY - 0.02 : browBaseY + vocal * 0.022;
      const bY1 = expr === 'surprised' || expr === 'excited' ? browBaseY + 0.045 :
                  expr === 'wink' || expr === 'curious' || expr === 'thinking' ? browBaseY + 0.038 : browBaseY + vocal * 0.022;
      const bZ0 = Math.PI / 2 + (expr === 'thinking' ? -0.22 : expr === 'surprised' ? 0.25 : 0.15);
      const bZ1 = Math.PI / 2 + (expr === 'thinking' ? 0.25 : expr === 'surprised' ? -0.25 : -0.15);
      brows[0].position.y = lerp(brows[0].position.y, bY0, ek);
      brows[1].position.y = lerp(brows[1].position.y, bY1, ek);
      brows[0].rotation.z = lerp(brows[0].rotation.z, bZ0, ek);
      brows[1].rotation.z = lerp(brows[1].rotation.z, bZ1, ek);

      const eyeScaleBoost = expr === 'surprised' ? 1.12 : expr === 'excited' ? 1.07 : 1.0;
      for (let i = 0; i < 2; i++) {
        eyeMeshes[i].rotation.y = lerp(eyeMeshes[i].rotation.y, -Math.PI / 2 + animState.eyeGlanceX, ek);
        eyeMeshes[i].rotation.x = lerp(eyeMeshes[i].rotation.x, animState.eyeGlanceY, ek);
        eyeMeshes[i].scale.y = lerp(eyeMeshes[i].scale.y, 1.08 * eyeScaleBoost, ek);
        const blushS = (expr === 'happy' || expr === 'laughing' || expr === 'wink' || expr === 'excited') ? 1.18 + Math.sin(t * 5) * 0.06 : 0.92;
        blushes[i].scale.setScalar(lerp(blushes[i].scale.x, blushS, ek));
      }

      // Active Up-Down Syllabic Beak Articulation (closes cleanly below FFT threshold!)
      const exprOpen = animState.aiState !== 'SPEAKING' && (expr === 'excited' || expr === 'laughing' || expr === 'surprised') ? 0.28 : 0.0;
      const jawAmt = animState.aiState === 'SPEAKING' ? activeMouth : exprOpen;
      const mk = Math.min(1, dt * 30);
      lowerBeak.rotation.x = lerp(lowerBeak.rotation.x, jawAmt * 0.72, mk);
      lowerBeak.scale.x = lerp(lowerBeak.scale.x, 1 + (animState.aiState === 'SPEAKING' && gated > 0.02 ? animState.fftMid * 0.20 : 0), mk);
      upperBeak.rotation.x = lerp(upperBeak.rotation.x, -(jawAmt * 0.15 + (gated > 0.02 ? animState.fftHigh * 0.08 : 0)), mk);
      mouthCavity.visible = lowerBeak.rotation.x > 0.04;

      // Blink, Wink & Happy Squint
      animState.blinkTimer -= dt;
      if (animState.blinkTimer <= 0) { animState.blinkPhase = 1; animState.blinkTimer = 1.9 + Math.random() * 2.4; }
      if (animState.blinkPhase > 0) animState.blinkPhase = Math.max(0, animState.blinkPhase - dt * 8);
      const blink = Math.sin(animState.blinkPhase * Math.PI) * 0.92;
      const happySquint = expr === 'laughing' ? 0.42 : 0.0;
      const lidL = animState.aiState === 'SLEEPING' ? 0.92 : (expr === 'wink' || animState.gesture === 'thumbs_up' ? 0.92 : Math.max(blink, happySquint));
      const lidR = animState.aiState === 'SLEEPING' ? 0.92 : Math.max(blink, happySquint);
      eyelids[0].scale.y = lerp(eyelids[0].scale.y, 0.10 + lidL * 0.88, Math.min(1, dt * 20));
      eyelids[1].scale.y = lerp(eyelids[1].scale.y, 0.10 + lidR * 0.88, Math.min(1, dt * 20));
      eyelids[0].position.y = lerp(eyelids[0].position.y, 0.095 - lidL * 0.085, Math.min(1, dt * 20));
      eyelids[1].position.y = lerp(eyelids[1].position.y, 0.095 - lidR * 0.085, Math.min(1, dt * 20));
    }

    // --- HOLOGRAM MATERIALIZATION / DEMATERIALIZATION TRANSITION ---
    if (animState.holoMode === 'appearing') {
      animState.holoProgress = Math.min(1, animState.holoProgress + dt / 1.55);
      const p = animState.holoProgress;
      const easeOut = 1 - Math.pow(1 - p, 3);
      stagePivot.visible = true;
      const sx = (animState.mirror ? -1 : 1) * animState.scale * (0.14 + 0.86 * easeOut);
      const sy = animState.scale * (1.38 - 0.38 * easeOut);
      const sz = animState.scale * (0.14 + 0.86 * easeOut);
      stagePivot.scale.set(sx, sy, sz);
      // Brief hologram shimmer/glitch in first half
      const flicker = p < 0.72 ? (Math.sin(t * 58) > -0.65) : true;
      stagePivot.visible = flicker;

      holoBeam.visible = animState.visualFxEnabled;
      holoBeamMat.opacity = Math.sin(p * Math.PI) * 0.38;
      holoBeam.rotation.y += dt * 2.4;

      holoScanRing.visible = animState.visualFxEnabled;
      holoScanRing.position.y = 0.05 + p * 2.25;
      holoScanRing.scale.setScalar(0.7 + Math.sin(p * Math.PI) * 0.55);
      holoScanMat.opacity = Math.sin(p * Math.PI) * 0.92;

      if (p >= 1) {
        animState.holoMode = 'solid';
        stagePivot.visible = true;
        holoBeam.visible = false;
        holoScanRing.visible = false;
      }
    } else if (animState.holoMode === 'disappearing') {
      animState.holoProgress = Math.max(0, animState.holoProgress - dt / 0.85);
      const p = animState.holoProgress;
      const sx = (animState.mirror ? -1 : 1) * animState.scale * Math.max(0.05, p);
      const sy = animState.scale * (1.0 + (1 - p) * 0.45);
      const sz = animState.scale * Math.max(0.05, p);
      stagePivot.scale.set(sx, sy, sz);
      stagePivot.visible = p > 0.04;

      holoBeam.visible = animState.visualFxEnabled && p > 0.03;
      holoBeamMat.opacity = p * 0.36;
      holoScanRing.visible = animState.visualFxEnabled && p > 0.03;
      holoScanRing.position.y = 0.05 + p * 2.25;
      holoScanMat.opacity = p * 0.85;

      if (p <= 0) {
        animState.holoMode = 'blank';
        stagePivot.visible = false;
        holoBeam.visible = false;
        holoScanRing.visible = false;
      }
    } else if (animState.holoMode === 'blank') {
      stagePivot.visible = false;
      holoBeam.visible = false;
      holoScanRing.visible = false;
    } else {
      stagePivot.visible = true;
    }

    // --- SPEAKING REACTIVE AURA RINGS ---
    const isSpeakingActive = animState.holoMode === 'solid' && animState.aiState === 'SPEAKING' && animState.visualFxEnabled;
    for (let i = 0; i < speakRings.length; i++) {
      const sr = speakRings[i];
      if (isSpeakingActive && vocal > 0.04) {
        sr.phase = (sr.phase + dt * (1.1 + vocal * 1.4)) % 1;
        sr.mesh.visible = true;
        sr.mesh.scale.setScalar(0.75 + sr.phase * (1.15 + vocal * 0.45));
        sr.mesh.position.y = 0.55 + sr.phase * 0.9;
        sr.mat.opacity = (1 - sr.phase) * (0.28 + vocal * 0.55);
      } else {
        sr.mesh.visible = false;
      }
    }
    if (isSpeakingActive && vocal > 0.25 && Math.random() < dt * 7) {
      spawnFxBurst('speak', 2);
    }

    // --- UPDATE 3D EXPRESSION / HOLOGRAM PARTICLES ---
    for (let i = 0; i < fxParticles.length; i++) {
      const p = fxParticles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 0.45 * dt;
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 5;
      const ratio = p.life / p.maxLife;
      p.mat.opacity = ratio * 0.92;
      p.mesh.scale.setScalar(0.45 + ratio * 0.85);
    }

    renderer.render(scene, camera);
  }

  return {
    resize,
    update,
    setAIState(st) {
      animState.aiState = st;
      if (st === 'SLEEPING') animState.expression = 'sleepy';
      else if (animState.expression === 'sleepy') animState.expression = 'happy';
    },
    setExpression(ex) {
      if (ex) {
        animState.expression = ex;
        if (animState.visualFxEnabled && animState.holoMode === 'solid' && ex !== 'sleepy') {
          spawnFxBurst(ex, 16);
        }
      }
    },
    setGesture(g, dur = 2.6) {
      animState.gesture = g;
      animState.gestureTimer = dur;
      if (animState.visualFxEnabled && animState.holoMode === 'solid' && g && g !== 'none') {
        spawnFxBurst(g === 'jumping' ? 'jumping' : g === 'celebrate' ? 'celebrate' : 'happy', 18);
      }
    },
    setVisualFxEnabled(en) { animState.visualFxEnabled = Boolean(en); },
    triggerExpressionFx(mode = 'happy') {
      if (animState.visualFxEnabled) spawnFxBurst(mode, 22);
    },
    setStandbyBlank(blank) {
      animState.standbyBlank = Boolean(blank);
      if (blank) {
        animState.holoMode = 'blank';
        animState.holoProgress = 0;
        stagePivot.visible = false;
        holoBeam.visible = false;
        holoScanRing.visible = false;
      } else {
        animState.holoMode = 'solid';
        animState.holoProgress = 1;
        stagePivot.visible = true;
      }
    },
    materializeHologram() {
      animState.standbyBlank = false;
      animState.holoMode = 'appearing';
      animState.holoProgress = 0.01;
      stagePivot.visible = true;
      if (animState.visualFxEnabled) spawnFxBurst('hologram', 24);
    },
    dematerializeHologram() {
      animState.standbyBlank = true;
      animState.holoMode = 'disappearing';
      animState.holoProgress = 0.99;
      if (animState.visualFxEnabled) spawnFxBurst('hologram', 16);
    },
    setFFT(low, mid, high, fft8) {
      animState.fftLow = low; animState.fftMid = mid; animState.fftHigh = high; animState.fft8 = fft8;
    },
    setFftThreshold(th) { animState.fftThreshold = Math.max(0.01, Math.min(0.45, th)); },
    setMicLevel(lvl) { animState.micLevel = lvl; },
    setDisplayMode(mode) {
      animState.displayMode = mode;
      inggiGroup.visible = mode === '3d';
      orbGroup.visible = mode === 'orb_fft';
      customGlbGroup.visible = mode === 'glb' && hasCustomGlb;
    },
    setMirror(m) { animState.mirror = m; },
    setScale(s) { animState.scale = s; },
    setRingVisible(v) { pedestalRing.visible = v; },
    addYaw(deltaRad) { animState.yaw += deltaRad; },
    moveStep(dir) {
      const clampX = (v) => Math.max(-0.85, Math.min(0.85, v));
      const clampZ = (v) => Math.max(-0.55, Math.min(0.55, v));
      if (dir === 'forward') animState.targetZ = clampZ(animState.targetZ + 0.36);
      else if (dir === 'backward') animState.targetZ = clampZ(animState.targetZ - 0.36);
      else if (dir === 'left') animState.targetX = clampX(animState.targetX - 0.38);
      else if (dir === 'right') animState.targetX = clampX(animState.targetX + 0.38);
      else if (dir === 'center') { animState.targetX = 0; animState.targetZ = 0; animState.yaw = 0; }
      animState.autoWalkTimer = 5.5;
    },
    triggerSpin() {
      animState.spinRemaining += Math.PI * 2;
      if (animState.visualFxEnabled) spawnFxBurst('celebrate', 18);
      animState.autoWalkTimer = 5.0;
    },
    setAutoWalk(en) { animState.autoWalkEnabled = Boolean(en); },
    loadGlbFile(arrayBuffer, onDone, onErr) {
      const loader = new GLTFLoader();
      loader.parse(arrayBuffer, '', (gltf) => {
        while (customGlbGroup.children.length) customGlbGroup.remove(customGlbGroup.children[0]);
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const sc = 1.9 / Math.max(size.y, 0.01);
        root.scale.setScalar(sc);
        root.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);
        customGlbGroup.add(root);
        customMixer = gltf.animations?.length ? new THREE.AnimationMixer(root) : null;
        if (customMixer) customMixer.clipAction(gltf.animations[0]).play();
        hasCustomGlb = true;
        this.setDisplayMode('glb');
        onDone?.();
      }, (e) => onErr?.(e));
    },
    loadBgGlbFile(arrayBuffer, onDone, onErr) {
      const loader = new GLTFLoader();
      loader.parse(arrayBuffer, '', (gltf) => {
        while (bgGlbGroup.children.length) bgGlbGroup.remove(bgGlbGroup.children[0]);
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.01);
        const norm = 4.5 / maxDim;
        root.scale.setScalar(norm);
        root.position.set(-center.x * norm, -box.min.y * norm, -center.z * norm);
        bgGlbGroup.add(root);
        bgGlbGroup.position.set(0, 0, -2.0);
        bgGlbGroup.rotation.set(0, 0, 0);
        bgGlbGroup.scale.setScalar(1.0);
        bgGlbGroup.visible = true;
        bgMixer = gltf.animations?.length ? new THREE.AnimationMixer(root) : null;
        if (bgMixer) bgMixer.clipAction(gltf.animations[0]).play();
        hasBgGlb = true;
        onDone?.();
      }, (e) => onErr?.(e));
    },
    setBgTransform({ scale, x, y, z, rotDeg, light, visible }) {
      if (typeof scale === 'number') bgGlbGroup.scale.setScalar(scale);
      if (typeof x === 'number') bgGlbGroup.position.x = x;
      if (typeof y === 'number') bgGlbGroup.position.y = y;
      if (typeof z === 'number') bgGlbGroup.position.z = z;
      if (typeof rotDeg === 'number') bgGlbGroup.rotation.y = (rotDeg * Math.PI) / 180;
      if (typeof light === 'number') bgLight.intensity = light;
      if (typeof visible === 'boolean') bgGlbGroup.visible = visible && hasBgGlb;
    },
    clearBgGlb() {
      while (bgGlbGroup.children.length) bgGlbGroup.remove(bgGlbGroup.children[0]);
      bgMixer = null;
      hasBgGlb = false;
      bgGlbGroup.visible = false;
    },
  };
}
