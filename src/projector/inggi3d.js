import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { INGGI_KIOSK_PALETTE as K } from '../data/gddData.js';

/**
 * RTX Ultra Pixar-Style 3D PBR Character Rig for INGGI (Ref: Gemini_Generated_Image_c940063375cab341.jpeg)
 * - Studio HDR PMREM RoomEnvironment + ACESFilmic Tone Mapping + 2048px PCFSoft Shadows
 * - Velvet/Plush Feather Sheen (MeshPhysicalMaterial) + Procedural Feather & Fabric Bump Maps
 * - 512x512 Glossy Clearcoat Eyes, Sculpted Curved Feather Crest, Brass Overall Buttons, Stitched Backpack
 * - Real-time Audio FFT Lip-Sync + Expressive Childlike Gestures + 4-Way Walking + 360° Spin + Hologram FX
 */
// Pegas 1 dimensi untuk lag sekunder. Versi penuh ada di src/three/animations.js
// untuk studio, tapi modul itu 820 baris dan hanya dipakai di bundel studio,
// jadi projector membawa versi minimalnya sendiri.
class Spring1D {
  constructor(initial = 0) {
    this.value = initial;
    this.velocity = 0;
  }

  update(target, dt, stiffness = 140, damping = 12, maxOffset = 0.65) {
    const step = Math.min(dt, 0.033);
    if (step <= 0) return this.value;
    // Sub-step supaya tetap stabil di frame rate rendah.
    const subDt = step * 0.5;
    for (let i = 0; i < 2; i += 1) {
      const accel = (target - this.value) * stiffness - this.velocity * damping;
      this.velocity += accel * subDt;
      this.value += this.velocity * subDt;
    }
    const lo = target - maxOffset;
    const hi = target + maxOffset;
    this.value = Math.max(lo, Math.min(hi, this.value));
    return this.value;
  }
}

export function createInggiProjectorStage(container) {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 320);
  camera.position.set(0, 1.85, 6.2);
  camera.lookAt(0, 1.15, -2.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  // Knob render untuk layar kiosk dengan GPU berbeda. Default = kualitas penuh.
  //   ?shadow=soft|pcf|basic   basic = satu-satunya yang mau jalan di renderer
  //                            software tanpa GPU (SwiftShader menolak sampler PCF)
  //   ?shadowmap=512..8192     upstream lama pakai 2048; shadow camera menutup
  //                            area 28 unit, jadi 4096 memberi ~6.8 mm/texel.
  const shadowQuery = (() => {
    try { return new URLSearchParams(window.location.search); } catch (_) { return null; }
  })();
  const shadowKind = shadowQuery?.get('shadow');
  renderer.shadowMap.type =
    shadowKind === 'basic' ? THREE.BasicShadowMap
    : shadowKind === 'pcf' ? THREE.PCFShadowMap
    : THREE.PCFSoftShadowMap;
  const shadowMapSize = Math.max(512, Math.min(8192, parseInt(shadowQuery?.get('shadowmap'), 10) || 4096));
  // Tekstur tanah/batuan dilihat nyaris sejajar pandang, jadi anisotropic filtering
  // penuh (RTX 5050: 16x) menjaga detailnya tetap tajam sampai jauh.
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 1);
  container.appendChild(renderer.domElement);

  // Soft sunny atmospheric horizon fog tuned for massive 10x open world!
  scene.fog = new THREE.FogExp2(0xbde7ff, 0.0085);

  // Real HDR Studio Reflection Environment (balanced for vibrant sunny Pixar/RTX shading)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();

  // Bright Sunny Tropical Daylight + Wide 2048px Soft Shadows (follows Inggi in Game Mode!)
  const hemiLight = new THREE.HemisphereLight(0xcbeeff, 0x4b7840, 0.74);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff6e0, 1.68);
  keyLight.position.set(10.0, 16.0, 11.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 55;
  keyLight.shadow.camera.left = -18;
  keyLight.shadow.camera.right = 18;
  keyLight.shadow.camera.top = 16;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;   // hilangkan shadow acne pada bulu melengkung & aset organik
  keyLight.shadow.radius = 3.5;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const fillLight = new THREE.DirectionalLight(0x9bd8ff, 0.45);
  fillLight.position.set(-10.0, 6.0, 6.0);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xfff0c8, 0.65);
  rimLight.position.set(-4.0, 7.0, -14.0);
  scene.add(rimLight);

  // Dark cinematic battle lighting targets (lerped in while a snake attacks!)
  const battleLight = new THREE.PointLight(0xff2a44, 0, 14, 1.6);
  scene.add(battleLight);
  const _baseKeyCol = new THREE.Color(0xfff6e0);
  const _battleKeyCol = new THREE.Color(0xff7a4a);
  const _baseFillCol = new THREE.Color(0x9bd8ff);
  const _battleFillCol = new THREE.Color(0x7c3aed);
  const _baseRimCol = new THREE.Color(0xfff0c8);
  const _battleRimCol = new THREE.Color(0xff2a55);
  const _battleFogCol = new THREE.Color(0x1a0812);
  const _anchorV = new THREE.Vector3();

  // --- 10X WIDER 4-ZONE ADVENTURE WORLD (VALLEY, RAINBOW WATERFALL, ANCIENT RUINS, WINDMILL HILL) ---
  const rockEnvGroup = new THREE.Group();

  // --- COLLIDER DUNIA (Mode Game) -------------------------------------
  // Lingkaran XZ tempat Inggi tidak boleh menembus objek. Diikat ke grup
  // pemiliknya supaya otomatis nonaktif saat World 1 <-> World 2 bertukar.
  const worldColliders = [];
  const addCollider = (group, x, z, r) => worldColliders.push({ group, x, z, r });
  const PLAYER_RADIUS = 0.42;

  function resolveWorldCollision(x, z) {
    let px = x;
    let pz = z;
    // 2 lintasan: dorongan keluar dari satu objek bisa mendorong ke objek lain.
    for (let pass = 0; pass < 2; pass += 1) {
      for (const c of worldColliders) {
        if (!c.group.visible) continue;
        const dx = px - c.x;
        const dz = pz - c.z;
        const min = c.r + PLAYER_RADIUS;
        const d = Math.hypot(dx, dz);
        if (d >= min) continue;
        if (d < 1e-4) { px = c.x + min; continue; }
        px = c.x + (dx / d) * min;
        pz = c.z + (dz / d) * min;
      }
    }
    return [px, pz];
  }

  scene.add(rockEnvGroup);
  // ?world=0 menyembuhkan lembah 3D dan menyisakan karakter di atas hitam —
  // untuk kiosk yang memproyeksi ke dinding polos, dan untuk render headless.
  if (shadowQuery?.get('world') === '0') rockEnvGroup.visible = false;

  // 1. BRIGHT SUNNY SKY DOME WITH WARM SUN HALO (Radius 145m)
  function createSunnySkyTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0.0, '#1070d4');
    gr.addColorStop(0.28, '#2b9cf0');
    gr.addColorStop(0.50, '#72c8ff');
    gr.addColorStop(0.64, '#d2f2ff');
    gr.addColorStop(0.76, '#eefaff');
    gr.addColorStop(1.0, '#74b864');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
    const sunG = g.createRadialGradient(365, 165, 8, 365, 165, 120);
    sunG.addColorStop(0, 'rgba(255, 252, 224, 0.96)');
    sunG.addColorStop(0.35, 'rgba(255, 244, 196, 0.48)');
    sunG.addColorStop(1, 'rgba(255, 244, 196, 0)');
    g.fillStyle = sunG;
    g.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(145, 32, 24),
    new THREE.MeshBasicMaterial({ map: createSunnySkyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  rockEnvGroup.add(skyDome);

  // 2. 12 FLUFFY DRIFTING 3D WHITE CLOUDS ACROSS THE MASSIVE SKY
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdbeeff,
    emissiveIntensity: 0.28,
    roughness: 0.92,
    metalness: 0.0,
    fog: false,
  });
  const cloudsList = [];
  function createFluffyCloud(scale = 1.0) {
    const cg = new THREE.Group();
    const puffs = [
      [0, 0.2, 0, 1.35], [-1.15, -0.05, 0.15, 1.0], [1.2, 0.0, -0.1, 1.05],
      [-0.55, 0.65, -0.15, 0.92], [0.62, 0.58, 0.2, 0.88], [0.05, 0.95, 0, 0.72],
      [-1.85, -0.22, 0, 0.68], [1.92, -0.18, 0.08, 0.72],
    ];
    for (const [x, y, z, r] of puffs) {
      const pm = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloudMat);
      pm.position.set(x, y, z);
      pm.scale.set(1.15, 0.78, 0.92);
      cg.add(pm);
    }
    cg.scale.setScalar(scale);
    return cg;
  }
  const cloudConfigs = [
    { pos: [-40, 17, -45], s: 2.8, spd: 0.35 },
    { pos: [-16, 15, -34], s: 2.3, spd: 0.26 },
    { pos: [6, 18, -48], s: 3.1, spd: 0.22 },
    { pos: [28, 16, -38], s: 2.6, spd: 0.30 },
    { pos: [48, 20, -52], s: 3.4, spd: 0.24 },
    { pos: [-48, 15, -18], s: 2.4, spd: 0.32 },
    { pos: [-18, 14, -12], s: 2.0, spd: 0.28 },
    { pos: [14, 15, -18], s: 2.2, spd: 0.25 },
    { pos: [38, 14, -12], s: 2.4, spd: 0.30 },
    { pos: [-24, 16, 18], s: 2.5, spd: 0.26 },
    { pos: [12, 17, 24], s: 2.8, spd: 0.22 },
    { pos: [42, 16, 16], s: 2.4, spd: 0.28 },
  ];
  for (const cc of cloudConfigs) {
    const cl = createFluffyCloud(cc.s);
    cl.position.set(...cc.pos);
    rockEnvGroup.add(cl);
    cloudsList.push({ mesh: cl, spd: cc.spd });
  }

  // 3. 360° DISTANT SUNLIT MOUNTAIN RANGE RING AROUND THE 10X WORLD
  const mMountain = new THREE.MeshStandardMaterial({ color: 0x5c9b8a, roughness: 0.92, flatShading: true });
  const mMountainPeak = new THREE.MeshStandardMaterial({ color: 0x76b09c, roughness: 0.90, flatShading: true });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const dist = 54 + (i % 3) * 8;
    const r = 15 + (i % 4) * 3;
    const h = 18 + (i % 3) * 6;
    const geo = new THREE.ConeGeometry(r, h, 7, 3);
    const pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const vx = pos.getX(j), vy = pos.getY(j), vz = pos.getZ(j);
      if (vy < h * 0.45) {
        const k = 1 + Math.sin(vx * 0.4 + vz * 0.6 + i) * 0.16;
        pos.setXYZ(j, vx * k, vy, vz * k);
      }
    }
    geo.computeVertexNormals();
    const mMesh = new THREE.Mesh(geo, i % 2 === 0 ? mMountain : mMountainPeak);
    mMesh.position.set(Math.cos(a) * dist, h * 0.42, Math.sin(a) * dist);
    rockEnvGroup.add(mMesh);
  }

  // 4. PROCEDURAL NATURAL TEXTURES (BROWN & BLACK ROCKS, GRASS+EARTH MEADOW, BARK, WATERFALL)
  function createNaturalRockTextures(variant = 'brown') {
    const cCol = document.createElement('canvas');
    cCol.width = 512; cCol.height = 512;
    const g = cCol.getContext('2d');
    const isDark = variant === 'black';
    g.fillStyle = isDark ? '#272a30' : '#73573e';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 460; i++) {
      const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
      const y = (Math.sin(i * 78.233) * 0.5 + 0.5) * 512;
      const r = 10 + (i % 40);
      if (isDark) {
        if (i % 6 === 0) g.fillStyle = `rgba(${78 + (i % 26)}, ${60 + (i % 20)}, ${45 + (i % 16)}, 0.30)`;
        else { const v = 26 + (i * 13) % 44; g.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.42)`; }
      } else {
        if (i % 7 === 0) g.fillStyle = `rgba(${42 + (i % 22)}, ${35 + (i % 18)}, ${30 + (i % 16)}, 0.36)`;
        else g.fillStyle = `rgba(${98 + (i * 17) % 52}, ${72 + (i * 13) % 38}, ${50 + (i * 11) % 28}, 0.38)`;
      }
      g.beginPath(); g.ellipse(x, y, r * 1.35, r * 0.78, (i % 7) * 0.42, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 190; i++) {
      const x = (Math.sin(i * 45.164) * 0.5 + 0.5) * 512;
      const y = (Math.sin(i * 93.719) * 0.5 + 0.5) * 512;
      g.strokeStyle = i % 3 === 0 ? 'rgba(15, 14, 14, 0.50)' : (isDark ? 'rgba(120, 126, 136, 0.22)' : 'rgba(186, 152, 118, 0.25)');
      g.lineWidth = 1 + (i % 3);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(i) * 32, y + Math.sin(i * 1.7) * 20); g.stroke();
    }
    const mapTex = new THREE.CanvasTexture(cCol);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    mapTex.anisotropy = maxAniso;
    mapTex.wrapS = THREE.RepeatWrapping; mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(2, 2);

    const cBump = document.createElement('canvas');
    cBump.width = 256; cBump.height = 256;
    const gb = cBump.getContext('2d');
    gb.fillStyle = '#808080'; gb.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = (Math.sin(i * 19.31) * 0.5 + 0.5) * 256;
      const y = (Math.sin(i * 63.77) * 0.5 + 0.5) * 256;
      const shade = i % 2 === 0 ? 195 : 48;
      gb.fillStyle = `rgba(${shade},${shade},${shade},0.42)`;
      gb.beginPath(); gb.arc(x, y, 3 + (i % 18), 0, Math.PI * 2); gb.fill();
    }
    const bumpTex = new THREE.CanvasTexture(cBump);
    bumpTex.wrapS = THREE.RepeatWrapping; bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(3, 3);
    return { mapTex, bumpTex };
  }

  function createGrassEarthTextures() {
    const cCol = document.createElement('canvas');
    cCol.width = 1024; cCol.height = 1024;
    const g = cCol.getContext('2d');

    g.fillStyle = '#539e40';
    g.fillRect(0, 0, 1024, 1024);

    // Center sandy-brown clearing
    const soilGrad = g.createRadialGradient(512, 540, 24, 512, 540, 170);
    soilGrad.addColorStop(0, 'rgba(196, 152, 104, 0.96)');
    soilGrad.addColorStop(0.55, 'rgba(176, 134, 88, 0.78)');
    soilGrad.addColorStop(1, 'rgba(83, 158, 64, 0)');
    g.fillStyle = soilGrad;
    g.fillRect(0, 0, 1024, 1024);

    // Multi-branch light-brown adventure trails connecting all 4 Journey zones!
    g.strokeStyle = 'rgba(192, 148, 98, 0.78)';
    g.lineWidth = 42;
    g.lineCap = 'round';
    // Trail to Waterfall (NW)
    g.beginPath(); g.moveTo(512, 540); g.quadraticCurveTo(420, 440, 380, 340); g.stroke();
    // Trail to Ancient Ruins (East)
    g.beginPath(); g.moveTo(512, 540); g.quadraticCurveTo(640, 500, 720, 430); g.stroke();
    // Trail to Windmill Hill (North-East)
    g.beginPath(); g.moveTo(512, 540); g.quadraticCurveTo(560, 390, 620, 250); g.stroke();
    // Trail South-West meadow loop
    g.beginPath(); g.moveTo(512, 540); g.quadraticCurveTo(380, 620, 320, 690); g.stroke();

    for (let i = 0; i < 1400; i++) {
      const x = (Math.sin(i * 15.731) * 0.5 + 0.5) * 1024;
      const y = (Math.sin(i * 67.129) * 0.5 + 0.5) * 1024;
      const r = 8 + (i % 34);
      const distCenter = Math.hypot(x - 512, y - 540);
      if (distCenter < 135 && i % 3 !== 0) {
        g.fillStyle = `rgba(${162 + (i % 42)}, ${124 + (i % 32)}, ${82 + (i % 24)}, 0.30)`;
      } else {
        g.fillStyle = `rgba(${68 + (i % 44)}, ${134 + (i % 54)}, ${46 + (i % 24)}, 0.32)`;
      }
      g.beginPath(); g.ellipse(x, y, r, r * 0.75, (i % 5) * 0.6, 0, Math.PI * 2); g.fill();
    }

    for (let i = 0; i < 2400; i++) {
      const x = (Math.sin(i * 31.415) * 0.5 + 0.5) * 1024;
      const y = (Math.sin(i * 91.113) * 0.5 + 0.5) * 1024;
      if (Math.hypot(x - 512, y - 540) < 110 && i % 4 !== 0) continue;
      g.strokeStyle = i % 2 === 0 ? 'rgba(124, 198, 86, 0.52)' : 'rgba(58, 124, 46, 0.52)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (i % 5) - 2, y - 8 - (i % 7)); g.stroke();
    }

    const mapTex = new THREE.CanvasTexture(cCol);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    mapTex.anisotropy = maxAniso;

    const cBump = document.createElement('canvas');
    cBump.width = 256; cBump.height = 256;
    const gb = cBump.getContext('2d');
    gb.fillStyle = '#808080'; gb.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      const x = (Math.sin(i * 23.17) * 0.5 + 0.5) * 256;
      const y = (Math.sin(i * 81.43) * 0.5 + 0.5) * 256;
      gb.fillStyle = i % 2 === 0 ? 'rgba(175,175,175,0.45)' : 'rgba(70,70,70,0.45)';
      gb.fillRect(x, y, 2, 4);
    }
    const bumpTex = new THREE.CanvasTexture(cBump);
    bumpTex.wrapS = THREE.RepeatWrapping; bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(16, 16);
    return { mapTex, bumpTex };
  }

  function createBarkTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#68442a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 180; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(46, 28, 16, 0.52)' : 'rgba(128, 88, 56, 0.36)';
      g.fillRect((i * 17) % 256, 0, 3 + (i % 7), 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 3);
    return tex;
  }

  function createWaterfallTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, '#5ad2ff'); gr.addColorStop(0.5, '#9be8ff'); gr.addColorStop(1, '#4cc4f4');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 95; i++) {
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.78)' : 'rgba(210,248,255,0.50)';
      g.fillRect((i * 19) % 256, (i * 37) % 256, 4 + (i % 8), 34 + (i % 45));
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  const rockTexBrown = createNaturalRockTextures('brown');
  const rockTexBlack = createNaturalRockTextures('black');
  const grassEarthTex = createGrassEarthTextures();
  const barkTex = createBarkTexture();
  const waterfallTex = createWaterfallTexture();

  const mRockBrown = new THREE.MeshPhysicalMaterial({
    map: rockTexBrown.mapTex, bumpMap: rockTexBrown.bumpTex, bumpScale: 0.072,
    roughness: 0.86, metalness: 0.04, clearcoat: 0.06, clearcoatRoughness: 0.78,
  });
  const mRockBlack = new THREE.MeshPhysicalMaterial({
    map: rockTexBlack.mapTex, bumpMap: rockTexBlack.bumpTex, bumpScale: 0.078,
    roughness: 0.80, metalness: 0.08, clearcoat: 0.12, clearcoatRoughness: 0.65,
  });
  const mRuinStone = new THREE.MeshStandardMaterial({
    color: 0xc9be9f, map: rockTexBrown.mapTex, bumpMap: rockTexBrown.bumpTex, bumpScale: 0.045, roughness: 0.85,
  });
  const mBark = new THREE.MeshStandardMaterial({
    map: barkTex, bumpMap: barkTex, bumpScale: 0.055, roughness: 0.90, metalness: 0.02,
  });
  const mWood = new THREE.MeshStandardMaterial({
    color: 0xa66a3c, map: barkTex, roughness: 0.78, metalness: 0.02,
  });
  const mLeafDeep = new THREE.MeshPhysicalMaterial({
    color: 0x2d7830, roughness: 0.68, sheen: 0.45, sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0x88dc72), bumpMap: rockTexBrown.bumpTex, bumpScale: 0.024,
  });
  const mLeafMid = new THREE.MeshPhysicalMaterial({
    color: 0x459e3e, roughness: 0.64, sheen: 0.50, sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xaef08a), bumpMap: rockTexBrown.bumpTex, bumpScale: 0.024,
  });
  const mLeafSun = new THREE.MeshPhysicalMaterial({
    color: 0x6ac44c, roughness: 0.60, sheen: 0.55, sheenRoughness: 0.52,
    sheenColor: new THREE.Color(0xd8ff9e), bumpMap: rockTexBrown.bumpTex, bumpScale: 0.020,
  });

  function createNaturalRockMesh(radius, seed, scaleVec, isBlack = false) {
    const geo = new THREE.IcosahedronGeometry(radius, 3);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const nx = v.x / radius, ny = v.y / radius, nz = v.z / radius;
      const n1 = Math.sin(nx * 2.4 + seed) * Math.cos(ny * 2.7 - seed * 0.7) * Math.sin(nz * 2.2 + seed * 1.3);
      const n2 = Math.sin(nx * 5.3 - seed * 1.4) * Math.sin(ny * 4.8 + seed) * 0.45;
      const n3 = Math.cos((nx + nz) * 7.1 + seed * 2.1) * 0.22;
      v.multiplyScalar(1 + n1 * 0.24 + n2 * 0.14 + n3 * 0.08);
      if (v.y < -radius * 0.42) v.y = -radius * 0.42 + (v.y + radius * 0.42) * 0.28;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, isBlack ? mRockBlack : mRockBrown);
    mesh.scale.set(...scaleVec);
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }

  function createLushTree(scale = 1.0, seed = 1.0) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.30, 2.35, 12), mBark);
    trunk.position.y = 1.15; trunk.castShadow = true; trunk.receiveShadow = true;
    tree.add(trunk);

    for (const br of [
      { pos: [-0.30, 2.05, 0.06], rot: [0.1, 0, 0.58], len: 1.12 },
      { pos: [0.32, 2.12, -0.08], rot: [-0.12, 0, -0.55], len: 1.15 },
      { pos: [0.02, 2.20, 0.26], rot: [0.48, 0, 0.06], len: 0.96 },
    ]) {
      const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, br.len, 8), mBark);
      bm.position.set(...br.pos); bm.rotation.set(...br.rot);
      bm.castShadow = true; tree.add(bm);
    }

    const leafMats = [mLeafDeep, mLeafMid, mLeafSun];
    const canopyClusters = [
      [0, 3.05, 0, 1.12, 1], [-0.92, 2.62, 0.24, 0.92, 0], [0.95, 2.66, 0.16, 0.94, 1],
      [-0.48, 2.82, -0.72, 0.88, 0], [0.55, 2.84, -0.66, 0.90, 0], [0.06, 2.64, 0.82, 0.86, 1],
      [-0.82, 3.08, -0.26, 0.82, 1], [0.78, 3.12, -0.18, 0.84, 2], [-0.34, 3.50, 0.18, 0.78, 2],
      [0.38, 3.54, -0.12, 0.76, 2], [0, 3.78, 0.05, 0.72, 2],
    ];
    canopyClusters.forEach(([cx, cy, cz, cr, mIdx], idx) => {
      const geo = new THREE.IcosahedronGeometry(cr, 2);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        v.multiplyScalar(1 + Math.sin(v.x * 4.5 + seed + idx) * Math.cos(v.y * 4.2 + idx) * 0.15);
        pos.setXYZ(i, v.x, v.y * 0.82, v.z);
      }
      geo.computeVertexNormals();
      const foliage = new THREE.Mesh(geo, leafMats[mIdx]);
      foliage.position.set(cx, cy, cz);
      foliage.castShadow = true; foliage.receiveShadow = true;
      tree.add(foliage);
    });
    tree.scale.setScalar(scale);
    return tree;
  }

  // 5. MASSIVE 10X WIDE MEADOW & TRAIL GROUND (Radius 68m!)
  const rockGround = new THREE.Mesh(
    new THREE.CircleGeometry(68, 72),
    new THREE.MeshStandardMaterial({
      map: grassEarthTex.mapTex, bumpMap: grassEarthTex.bumpTex, bumpScale: 0.036,
      roughness: 0.94, metalness: 0.02,
    })
  );
  rockGround.rotation.x = -Math.PI / 2;
  rockGround.position.set(0, -0.006, -4.0);
  rockGround.receiveShadow = true;
  rockEnvGroup.add(rockGround);

  // 6. ZONA 2: RAINBOW WATERFALL, TURQUOISE LAKE & WOODEN ARCH BRIDGE (North-West!)
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x32b8e8, emissive: 0x125a7a, emissiveIntensity: 0.18,
    roughness: 0.12, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.08,
    transparent: true, opacity: 0.88,
  });
  const riverPool = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48), waterMat);
  riverPool.rotation.x = -Math.PI / 2;
  riverPool.scale.set(1.55, 0.78, 1);
  riverPool.position.set(-10.5, 0.012, -16.5);
  riverPool.receiveShadow = true;
  rockEnvGroup.add(riverPool);

  const wfCliff = createNaturalRockMesh(4.6, 9.4, [1.65, 1.55, 1.1], false);
  wfCliff.position.set(-14.5, 3.0, -21.8);
  rockEnvGroup.add(wfCliff);
  const wfCliff2 = createNaturalRockMesh(3.8, 3.1, [1.4, 1.35, 1.0], true);
  wfCliff2.position.set(-9.5, 2.5, -22.5);
  rockEnvGroup.add(wfCliff2);

  const waterfallMat = new THREE.MeshStandardMaterial({
    map: waterfallTex, emissive: 0x7dd3fc, emissiveIntensity: 0.44,
    roughness: 0.20, transparent: true, opacity: 0.92,
  });
  const waterfallMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.2, 8, 8), waterfallMat);
  waterfallMesh.position.set(-12.2, 3.4, -18.8);
  waterfallMesh.rotation.y = 0.25;
  rockEnvGroup.add(waterfallMesh);

  // Colorful Rainbow Arch above the Waterfall!
  const rainbowColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93];
  rainbowColors.forEach((col, idx) => {
    const rb = new THREE.Mesh(
      new THREE.TorusGeometry(6.8 - idx * 0.22, 0.11, 8, 40, Math.PI),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false })
    );
    rb.position.set(-11.5, 0.4, -17.5);
    rb.rotation.y = 0.25;
    rockEnvGroup.add(rb);
  });

  const foamGroup = new THREE.Group();
  foamGroup.position.set(-12.0, 0.22, -18.4);
  for (let i = 0; i < 8; i++) {
    const fm = new THREE.Mesh(new THREE.SphereGeometry(0.55 + (i % 3) * 0.20, 12, 10), cloudMat);
    fm.position.set((i - 3.5) * 0.65, (i % 2) * 0.18, Math.sin(i) * 0.4);
    fm.scale.set(1.2, 0.55, 1.0);
    foamGroup.add(fm);
  }
  rockEnvGroup.add(foamGroup);

  // Wooden Arch Bridge leading toward the Waterfall Lake
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(-5.8, 0, -11.2);
  bridgeGroup.rotation.y = 0.42;
  for (let i = 0; i < 11; i++) {
    const u = (i / 10) - 0.5;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.10, 0.38), mWood);
    const archY = Math.cos(u * Math.PI) * 0.72 + 0.08;
    plank.position.set(0, archY, u * 4.4);
    plank.rotation.x = Math.sin(u * Math.PI) * 0.34;
    plank.castShadow = true; plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }
  for (const sx of [-1.0, 1.0]) {
    for (let i = 0; i <= 4; i++) {
      const u = (i / 4) - 0.5;
      const archY = Math.cos(u * Math.PI) * 0.72 + 0.08;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.76, 8), mBark);
      post.position.set(sx, archY + 0.36, u * 4.2);
      post.castShadow = true; bridgeGroup.add(post);
    }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.06, 8, 24, Math.PI * 0.58), mWood);
    rail.position.set(sx, -1.25, 0);
    rail.rotation.y = Math.PI / 2; rail.rotation.z = Math.PI * 0.21;
    bridgeGroup.add(rail);
  }
  rockEnvGroup.add(bridgeGroup);

  // 7. ZONA 3: ANCIENT TEMPLE RUINS & CARVED STONE ARCH (East Zone, x=+18, z=-9!)
  const ruinsGroup = new THREE.Group();
  ruinsGroup.position.set(17.5, 0, -9.5);
  ruinsGroup.rotation.y = -0.45;
  // Circular stone plaza floor
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.22, 24), mRuinStone);
  plaza.position.y = 0.10; plaza.receiveShadow = true;
  ruinsGroup.add(plaza);
  // Ancient carved stone arch gateway + glowing emerald crystal runes
  for (const px of [-2.2, 2.2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.6, 0.95), mRuinStone);
    pillar.position.set(px, 2.3, -2.0); pillar.castShadow = true; pillar.receiveShadow = true;
    ruinsGroup.add(pillar);
    // Box 0.95 -> radius setengah diagonal 0.67; dihitung ke ruang dunia karena grup diputar.
    const rRY = -0.45, rPZ = -2.0;
    addCollider(rockEnvGroup,
      17.5 + px * Math.cos(rRY) + rPZ * Math.sin(rRY),
      -9.5 - px * Math.sin(rRY) + rPZ * Math.cos(rRY), 0.67);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 1.25), mRuinStone);
    cap.position.set(px, 4.75, -2.0); cap.castShadow = true;
    ruinsGroup.add(cap);
    const rune = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 1.8 })
    );
    rune.position.set(px, 2.6, -1.48);
    ruinsGroup.add(rune);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.85, 1.15), mRuinStone);
  lintel.position.set(0, 5.25, -2.0); lintel.castShadow = true;
  ruinsGroup.add(lintel);
  // Broken side columns around the ruins
  for (const [cx, cz, ch] of [[-3.8, 1.2, 2.2], [3.6, 1.5, 1.7], [-3.2, -3.5, 2.8]]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, ch, 12), mRuinStone);
    col.position.set(cx, ch * 0.5, cz); col.castShadow = true; col.receiveShadow = true;
    ruinsGroup.add(col);
  }
  rockEnvGroup.add(ruinsGroup);

  // 8. ZONA 4: SPINNING WINDMILL & COZY TREEHOUSE HILL (North-East, x=+10, z=-24!)
  const windmillGroup = new THREE.Group();
  windmillGroup.position.set(10.5, 0, -23.5);
  windmillGroup.rotation.y = -0.38;
  const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.65, 6.2, 12), new THREE.MeshStandardMaterial({ color: 0xeadac2, roughness: 0.85 }));
  wmTower.position.y = 3.1; wmTower.castShadow = true;
  windmillGroup.add(wmTower);
  addCollider(rockEnvGroup, 10.5, -23.5, 1.65);
  const wmRoof = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.8, 12), new THREE.MeshStandardMaterial({ color: 0xc94f3d, roughness: 0.72 }));
  wmRoof.position.y = 7.0; wmRoof.castShadow = true;
  windmillGroup.add(wmRoof);
  const wmBlades = new THREE.Group();
  wmBlades.position.set(0, 5.65, 1.25);
  wmBlades.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mWood));
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.1, 0.09), mBark);
    spar.position.y = 1.55;
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.4, 0.05), new THREE.MeshStandardMaterial({ color: 0xfff4e0, roughness: 0.8 }));
    sail.position.set(0.35, 1.75, 0.05);
    arm.add(spar, sail);
    wmBlades.add(arm);
  }
  windmillGroup.add(wmBlades);
  rockEnvGroup.add(windmillGroup);

  // Cute Wooden Trail Fences framing the main valley road
  for (const [fx, fz, fy] of [[-4.8, 3.5, 0.25], [4.8, 3.2, -0.22], [8.2, -4.5, 0.45], [-8.5, -5.2, -0.35]]) {
    const fg = new THREE.Group();
    fg.position.set(fx, 0, fz); fg.rotation.y = fy;
    for (const px of [-1.2, 0, 1.2]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), mWood);
      p.position.set(px, 0.42, 0); p.castShadow = true; fg.add(p);
    }
    for (const ry of [0.30, 0.62]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.10, 0.08), mWood);
      r.position.set(0, ry, 0); r.castShadow = true; fg.add(r);
    }
    rockEnvGroup.add(fg);
  }

  // 9. 600 REAL 3D SHORT GREEN GRASS BLADES + 140 COLORFUL TROPICAL WILDFLOWERS (InstancedMesh!)
  const bladeGeo = new THREE.ConeGeometry(0.036, 0.24, 4);
  bladeGeo.translate(0, 0.12, 0);
  const grassCount = 600;
  const grassInst = new THREE.InstancedMesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0x62b84a, roughness: 0.70 }), grassCount);
  grassInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const bladeCol = new THREE.Color();
  let placedBlades = 0;
  for (let i = 0; i < 1050 && placedBlades < grassCount; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const radius = 2.2 + ((i * 0.618033) % 1) * 29.0;
    const gx = Math.cos(angle) * radius;
    const gz = -6.0 + Math.sin(angle) * radius * 0.88;
    if (Math.hypot(gx, gz) < 2.2 || Math.hypot(gx + 10.5, gz + 16.5) < 9.2 || Math.hypot(gx - 17.5, gz + 9.5) < 4.8) continue;
    dummy.position.set(gx, 0, gz);
    dummy.rotation.set(Math.sin(i * 7.3) * 0.25, angle, Math.cos(i * 5.1) * 0.25);
    dummy.scale.set(0.95 + (i % 4) * 0.15, 0.7 + (i % 7) * 0.14, 0.95);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedBlades, dummy.matrix);
    bladeCol.setHSL(0.28 + (i % 5) * 0.015, 0.54 + (i % 3) * 0.08, 0.40 + (i % 4) * 0.05);
    grassInst.setColorAt(placedBlades, bladeCol);
    placedBlades++;
  }
  grassInst.count = placedBlades;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  rockEnvGroup.add(grassInst);

  const flowerGeo = new THREE.DodecahedronGeometry(0.095, 0);
  const flowerCount = 140;
  const flowerInst = new THREE.InstancedMesh(
    flowerGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.45, emissive: 0x222222, emissiveIntensity: 0.25 }),
    flowerCount
  );
  const flowerPalette = [0xff5c7a, 0xffd23f, 0xff8a3d, 0xc084fc, 0xffffff, 0xf472b6];
  const flCol = new THREE.Color();
  let placedFlowers = 0;
  for (let i = 0; i < 320 && placedFlowers < flowerCount; i++) {
    const angle = (i * 1.93) % (Math.PI * 2);
    const radius = 2.6 + ((i * 0.7548) % 1) * 24.0;
    const fx = Math.cos(angle) * radius;
    const fz = -5.0 + Math.sin(angle) * radius * 0.85;
    if (Math.hypot(fx, fz) < 2.4 || Math.hypot(fx + 10.5, fz + 16.5) < 9.5 || Math.hypot(fx - 17.5, fz + 9.5) < 4.8) continue;
    dummy.position.set(fx, 0.15, fz);
    dummy.rotation.set(0.2, angle, 0.1);
    dummy.scale.set(1.15, 0.65, 1.15);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(placedFlowers, dummy.matrix);
    flCol.setHex(flowerPalette[i % flowerPalette.length]);
    flowerInst.setColorAt(placedFlowers, flCol);
    placedFlowers++;
  }
  flowerInst.count = placedFlowers;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  rockEnvGroup.add(flowerInst);

  // 10. NATURAL BROWN & BLACK 3D ROCK FORMATIONS ACROSS THE 10X WORLD
  const rockPlacements = [
    { r: 0.58, seed: 13.2, pos: [-5.2, 0.15, 1.8], rot: [0, 0.5, 0], scl: [1.3, 0.58, 1.0], black: false },
    { r: 0.54, seed: 15.1, pos: [5.4, 0.14, 1.4], rot: [0, 2.1, 0], scl: [1.25, 0.55, 1.0], black: true },
    { r: 0.88, seed: 7.3, pos: [-8.5, 0.28, -2.8], rot: [0.1, 1.8, 0], scl: [1.35, 0.78, 1.1], black: true },
    { r: 0.92, seed: 8.9, pos: [8.8, 0.28, -3.2], rot: [0, 2.6, 0.05], scl: [1.35, 0.75, 1.05], black: false },
    { r: 0.42, seed: 17.6, pos: [-3.5, 0.08, -2.2], rot: [0, 1.1, 0], scl: [1.3, 0.38, 1.1], black: true },
    { r: 0.44, seed: 19.3, pos: [4.2, 0.09, -2.4], rot: [0, 2.8, 0], scl: [1.25, 0.40, 1.05], black: false },
    { r: 1.25, seed: 10.4, pos: [-14.2, 0.44, -9.4], rot: [0, 0.9, 0], scl: [1.4, 0.82, 1.05], black: false },
    { r: 1.18, seed: 11.7, pos: [12.6, 0.42, -13.2], rot: [0.06, 1.4, 0], scl: [1.35, 0.85, 1.05], black: true },
    { r: 1.85, seed: 1.2, pos: [-21.0, 0.82, -14.5], rot: [0.1, 0.6, 0], scl: [1.5, 1.05, 1.15], black: false },
    { r: 1.75, seed: 4.1, pos: [23.5, 0.78, -14.8], rot: [0.05, 2.3, -0.06], scl: [1.5, 1.02, 1.1], black: false },
    { r: 1.45, seed: 5.8, pos: [4.8, 0.56, -24.2], rot: [0, 0.4, 0], scl: [1.45, 0.95, 1.15], black: true },
    { r: 0.78, seed: 21.8, pos: [-10.5, 0.22, 8.5], rot: [0, 0.3, 0], scl: [1.4, 0.55, 1.2], black: true },
    { r: 0.82, seed: 24.2, pos: [11.2, 0.24, 9.2], rot: [0, 1.9, 0], scl: [1.35, 0.52, 1.1], black: false },
    { r: 1.15, seed: 29.4, pos: [18.5, 0.40, 2.5], rot: [0, 1.2, 0], scl: [1.3, 0.72, 1.1], black: true },
    { r: 1.20, seed: 33.1, pos: [-19.0, 0.45, 3.0], rot: [0, 2.4, 0], scl: [1.35, 0.75, 1.0], black: false },
  ];
  for (const rp of rockPlacements) {
    const rk = createNaturalRockMesh(rp.r, rp.seed, rp.scl, rp.black);
    rk.position.set(...rp.pos); rk.rotation.set(...rp.rot);
    rockEnvGroup.add(rk);
    addCollider(rockEnvGroup, rp.pos[0], rp.pos[2], rp.r * rp.scl[0]);
  }

  // 11. 20 LUSH SHADY TREES FRAMING ALL 4 ZONES OF THE 10X WORLD!
  const treePlacements = [
    { pos: [-8.6, 0, -1.8], rotY: 0.4, scale: 1.85, seed: 1.1 },
    { pos: [8.8, 0, -2.0], rotY: 2.1, scale: 1.78, seed: 2.2 },
    { pos: [-11.5, 0, -7.8], rotY: 1.2, scale: 2.05, seed: 3.3 },
    { pos: [10.4, 0, -7.4], rotY: 2.9, scale: 1.95, seed: 4.4 },
    { pos: [-18.5, 0, -15.2], rotY: 0.7, scale: 2.35, seed: 5.5 },
    { pos: [-7.5, 0, -24.5], rotY: 1.8, scale: 2.25, seed: 6.6 },
    { pos: [1.2, 0, -21.8], rotY: 3.1, scale: 2.30, seed: 7.7 },
    { pos: [15.5, 0, -22.5], rotY: 0.9, scale: 2.20, seed: 8.8 },
    { pos: [22.8, 0, -13.2], rotY: 2.4, scale: 2.10, seed: 9.9 },
    { pos: [24.2, 0, -4.5], rotY: 1.5, scale: 2.05, seed: 11.0 },
    { pos: [-22.5, 0, -6.5], rotY: 2.7, scale: 2.15, seed: 12.1 },
    { pos: [-16.2, 0, 5.2], rotY: 0.3, scale: 1.95, seed: 13.2 },
    { pos: [16.8, 0, 6.4], rotY: 1.9, scale: 1.92, seed: 14.3 },
    { pos: [-8.5, 0, 12.5], rotY: 2.5, scale: 2.0, seed: 15.4 },
    { pos: [8.8, 0, 13.2], rotY: 0.8, scale: 2.05, seed: 16.5 },
    { pos: [0.5, 0, 16.8], rotY: 1.4, scale: 2.1, seed: 17.6 },
    { pos: [-24.5, 0, 11.0], rotY: 2.1, scale: 2.2, seed: 18.7 },
    { pos: [24.8, 0, 11.5], rotY: 0.5, scale: 2.15, seed: 19.8 },
    { pos: [-15.8, 0, -26.8], rotY: 1.6, scale: 2.4, seed: 20.9 },
    { pos: [5.5, 0, -29.5], rotY: 2.8, scale: 2.35, seed: 22.0 },
  ];
  for (const tp of treePlacements) {
    const tr = createLushTree(tp.scale, tp.seed);
    tr.position.set(...tp.pos); tr.rotation.y = tp.rotY;
    rockEnvGroup.add(tr);
    addCollider(rockEnvGroup, tp.pos[0], tp.pos[2], 0.30 * tp.scale);
  }

  // 12. GAME JOURNEY SYSTEM: 24 COLLECTIBLE GOLDEN STAR COINS (+10 PT) & 4 JOURNEY CHECKPOINT BEACONS (+50 PT)
  const gameItemsGroup = new THREE.Group();
  gameItemsGroup.visible = false; // Visible when Mode Game is active!
  scene.add(gameItemsGroup);

  // 🌽 JAGUNG (corn cob) collectibles: glossy yellow kernels + green husk leaves
  const cornKernelMat = new THREE.MeshPhysicalMaterial({
    color: 0xffc629,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.32,
    roughness: 0.38,
    clearcoat: 0.7,
    clearcoatRoughness: 0.28,
  });
  const cornCobMat = new THREE.MeshStandardMaterial({ color: 0xf2b01e, roughness: 0.55 });
  const cornHuskMat = new THREE.MeshStandardMaterial({ color: 0x5fb84a, roughness: 0.62, side: THREE.DoubleSide });
  const cornHuskDarkMat = new THREE.MeshStandardMaterial({ color: 0x3f8f34, roughness: 0.66, side: THREE.DoubleSide });
  const cornCobGeo = new THREE.CapsuleGeometry(0.15, 0.40, 6, 14);
  const cornKernelGeo = new THREE.SphereGeometry(0.05, 7, 5);
  const cornHuskGeo = new THREE.ConeGeometry(0.11, 0.62, 8, 1, true);
  cornHuskGeo.scale(1, 1, 0.38);
  cornHuskGeo.translate(0, 0.31, 0);
  const cornStemGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.14, 8);
  const _kernelDummy = new THREE.Object3D();
  function createCorn() {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.rotation.z = 0.28;
    g.add(inner);
    const cob = new THREE.Mesh(cornCobGeo, cornCobMat);
    cob.castShadow = true;
    inner.add(cob);
    const rows = 10;
    const rings = 7;
    const kernels = new THREE.InstancedMesh(cornKernelGeo, cornKernelMat, rows * rings);
    let ki = 0;
    for (let r = 0; r < rings; r++) {
      const y = -0.27 + (r / (rings - 1)) * 0.54;
      const taper = 1 - Math.pow(Math.abs(y) / 0.42, 2) * 0.55;
      for (let c = 0; c < rows; c++) {
        const ang = (c / rows) * Math.PI * 2 + (r % 2) * (Math.PI / rows);
        const rad = 0.15 * taper + 0.012;
        _kernelDummy.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        _kernelDummy.scale.set(1, 1.15, 1).multiplyScalar(0.8 + taper * 0.35);
        _kernelDummy.updateMatrix();
        kernels.setMatrixAt(ki++, _kernelDummy.matrix);
      }
    }
    kernels.castShadow = true;
    inner.add(kernels);
    for (let i = 0; i < 4; i++) {
      const piv = new THREE.Group();
      piv.position.y = -0.32;
      piv.rotation.y = (i / 4) * Math.PI * 2 + 0.4;
      const leaf = new THREE.Mesh(cornHuskGeo, i % 2 ? cornHuskDarkMat : cornHuskMat);
      leaf.position.z = 0.1;
      leaf.rotation.x = 0.32 + (i % 2) * 0.12;
      leaf.scale.y = 0.85 + (i % 2) * 0.2;
      leaf.castShadow = true;
      piv.add(leaf);
      inner.add(piv);
    }
    const stem = new THREE.Mesh(cornStemGeo, cornHuskDarkMat);
    stem.position.y = -0.4;
    inner.add(stem);
    return g;
  }

  const coinPositions = [
    // Trail from Center Valley toward Waterfall (NW)
    [-2.0, -3.0], [-3.8, -6.2], [-5.2, -9.2], [-6.8, -12.6], [-8.8, -14.2], [-4.5, -14.8],
    // Trail from Center Valley toward Ancient Ruins (East)
    [3.2, -1.8], [6.8, -3.6], [10.4, -5.8], [13.8, -7.8], [16.2, -9.0], [18.8, -7.2],
    // Trail from Center Valley toward Windmill Hill (North-East)
    [1.8, -5.5], [4.2, -10.2], [6.4, -14.8], [8.2, -19.2], [11.8, -20.5], [7.5, -23.0],
    // South & West Meadow exploration coins
    [-4.5, 4.2], [4.6, 4.8], [-9.2, 2.5], [9.5, 3.2], [0.0, 7.5], [-12.5, -4.5],
  ];
  const gameCoins = coinPositions.map(([cx, cz], idx) => {
    const mesh = createCorn();
    mesh.position.set(cx, 0.85, cz);
    gameItemsGroup.add(mesh);
    return { mesh, x: cx, z: cz, phase: idx * 0.55, collected: false };
  });

  // 4 Distinct Journey Waypoint Checkpoints!
  const journeyCheckpoints = [
    { id: 'valley', name: '🌿 Pos 1: Lembah Ceria', x: 0.0, z: -4.2, color: 0x38bdf8, reached: false },
    { id: 'waterfall', name: '💧 Pos 2: Air Terjun Pelangi', x: -8.5, z: -13.8, color: 0x22d3ee, reached: false },
    { id: 'ruins', name: '🏛️ Pos 3: Kuil Batu Purba', x: 17.5, z: -9.5, color: 0x34d399, reached: false },
    { id: 'windmill', name: '🎡 Pos 4: Bukit Kincir Angin', x: 10.5, z: -20.2, color: 0xfbbf24, reached: false },
  ].map((cp) => {
    const g = new THREE.Group();
    g.position.set(cp.x, 0, cp.z);
    const beamMat = new THREE.MeshBasicMaterial({
      color: cp.color, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 8.5, 20, 1, true), beamMat);
    beam.position.y = 4.25;
    g.add(beam);
    const ringMatCp = new THREE.MeshStandardMaterial({
      color: cp.color, emissive: cp.color, emissiveIntensity: 1.5, roughness: 0.2,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.06, 12, 36), ringMatCp);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), ringMatCp);
    crystal.position.y = 1.65;
    g.add(crystal);
    gameItemsGroup.add(g);
    return { ...cp, group: g, beamMat, ringMat: ringMatCp, ring, crystal };
  });

  // 13. 🐍 SNAKE AMBUSH: 5 Ular (2 kecil, 2 sedang, 1 besar) suddenly appear & attack ONE AT A TIME!
  const SNAKE_DEFS = [
    { id: 'kecil-1', name: 'Ular Kecil', size: 'small', scale: 0.72, hp: 2, dmg: 8, speed: 3.9, biteCd: 1.05, pts: 20, color: 0x7cb518, stripe: 0x2f4a09, belly: 0xe9f5a1 },
    { id: 'kecil-2', name: 'Ular Kecil', size: 'small', scale: 0.78, hp: 2, dmg: 8, speed: 3.9, biteCd: 1.05, pts: 20, color: 0x9a7b1c, stripe: 0x3b2a06, belly: 0xf6e7a8 },
    { id: 'sedang-1', name: 'Ular Sedang', size: 'medium', scale: 1.12, hp: 3, dmg: 12, speed: 3.4, biteCd: 1.25, pts: 35, color: 0x2f7d32, stripe: 0x0f2e10, belly: 0xfde68a },
    { id: 'sedang-2', name: 'Ular Sedang', size: 'medium', scale: 1.18, hp: 3, dmg: 12, speed: 3.4, biteCd: 1.25, pts: 35, color: 0x5b3a8a, stripe: 0x1e1033, belly: 0xf0abfc },
    { id: 'besar', name: 'Ular Besar', size: 'big', scale: 1.7, hp: 5, dmg: 20, speed: 3.0, biteCd: 1.55, pts: 60, color: 0x1f3d1a, stripe: 0xb45309, belly: 0xfacc15 },
  ];
  const snakeSegGeo = new THREE.SphereGeometry(1, 14, 10);
  const snakeEyeGeo = new THREE.SphereGeometry(1, 12, 10);
  const snakeFangGeo = new THREE.ConeGeometry(1, 1, 6);
  const snakeEyeMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.1, roughness: 0.2 });
  const snakePupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const snakeFangMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.3 });
  const snakeTongueMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x9f1239, emissiveIntensity: 0.6, roughness: 0.4 });
  const SNAKE_SEGS = 16;
  function createSnake(def) {
    const sc = def.scale;
    const g = new THREE.Group();
    g.visible = false;
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: def.color, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.22, emissive: 0x000000, emissiveIntensity: 0,
    });
    const stripeMat = new THREE.MeshPhysicalMaterial({
      color: def.stripe, roughness: 0.4, clearcoat: 0.6, emissive: 0x000000, emissiveIntensity: 0,
    });
    const bellyMat = new THREE.MeshStandardMaterial({ color: def.belly, roughness: 0.5 });
    const segs = [];
    const segPos = [];
    for (let i = 0; i < SNAKE_SEGS; i++) {
      const f = i / (SNAKE_SEGS - 1);
      const r = sc * 0.2 * (1 - f * 0.78) + 0.02;
      const m = new THREE.Mesh(snakeSegGeo, i % 3 === 1 ? stripeMat : bodyMat);
      m.scale.set(r, r * 0.8, r * 1.15);
      m.castShadow = true;
      g.add(m);
      segs.push({ mesh: m, r });
      segPos.push(new THREE.Vector3());
    }
    const head = new THREE.Group();
    const skull = new THREE.Mesh(snakeSegGeo, bodyMat);
    skull.scale.set(0.27 * sc, 0.19 * sc, 0.36 * sc);
    skull.position.z = 0.08 * sc;
    skull.castShadow = true;
    head.add(skull);
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.06 * sc, -0.08 * sc);
    const jawMesh = new THREE.Mesh(snakeSegGeo, bellyMat);
    jawMesh.scale.set(0.22 * sc, 0.08 * sc, 0.3 * sc);
    jawMesh.position.z = 0.16 * sc;
    jaw.add(jawMesh);
    head.add(jaw);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(snakeEyeGeo, snakeEyeMat);
      eye.scale.setScalar(0.065 * sc);
      eye.position.set(sx * 0.15 * sc, 0.09 * sc, 0.2 * sc);
      head.add(eye);
      const pupil = new THREE.Mesh(snakeEyeGeo, snakePupilMat);
      pupil.scale.set(0.018 * sc, 0.055 * sc, 0.02 * sc);
      pupil.position.set(sx * 0.19 * sc, 0.09 * sc, 0.235 * sc);
      head.add(pupil);
      const fang = new THREE.Mesh(snakeFangGeo, snakeFangMat);
      fang.scale.set(0.022 * sc, 0.09 * sc, 0.022 * sc);
      fang.rotation.x = Math.PI;
      fang.position.set(sx * 0.09 * sc, -0.08 * sc, 0.34 * sc);
      head.add(fang);
    }
    const tongue = new THREE.Group();
    tongue.position.set(0, -0.03 * sc, 0.42 * sc);
    for (const sx of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.018 * sc, 0.01 * sc, 0.16 * sc), snakeTongueMat);
      prong.position.set(sx * 0.02 * sc, 0, 0.08 * sc);
      prong.rotation.y = sx * 0.25;
      tongue.add(prong);
    }
    head.add(tongue);
    g.add(head);
    gameItemsGroup.add(g);
    return {
      def, group: g, head, jaw, tongue, segs, segPos, bodyMat, stripeMat,
      x: 0, z: 0, vx: 0, vz: 0, dirYaw: 0,
      state: 'hidden', hp: def.hp, biteTimer: 0, lunge: 0, hitFlash: 0, dieTimer: 0, slither: Math.random() * 10,
    };
  }
  const snakes = SNAKE_DEFS.map(createSnake);
  const computeKeysFromPts = (pts) => (pts >= 80 ? 3 : pts >= 40 ? 2 : pts >= 10 ? 1 : 0);

  function resetSnakeWave(delay = 5.0) {
    for (const sn of snakes) {
      sn.state = 'hidden';
      sn.group.visible = false;
      sn.hp = sn.def.hp;
      sn.group.scale.setScalar(1);
    }
    animState.snakeIndex = 0;
    animState.activeSnake = null;
    animState.snakeSpawnTimer = delay;
    animState.snakesCleared = false;
  }

  function spawnSnake(sn) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 10.5 + Math.random() * 3.0;
    sn.x = Math.max(-27, Math.min(27, animState.posX + Math.sin(ang) * dist));
    sn.z = Math.max(-31, Math.min(17, animState.posZ + Math.cos(ang) * dist));
    sn.vx = 0; sn.vz = 0;
    sn.hp = sn.def.hp;
    sn.state = 'approaching';
    sn.biteTimer = 1.0;
    sn.lunge = 0;
    sn.hitFlash = 0;
    sn.dieTimer = 0;
    sn.group.visible = true;
    sn.group.scale.setScalar(1);
    sn.dirYaw = Math.atan2(animState.posX - sn.x, animState.posZ - sn.z);
    const bx = -Math.sin(sn.dirYaw);
    const bz = -Math.cos(sn.dirYaw);
    for (let i = 0; i < sn.segPos.length; i++) {
      sn.segPos[i].set(sn.x + bx * (i + 1) * 0.2 * sn.def.scale, 0, sn.z + bz * (i + 1) * 0.2 * sn.def.scale);
    }
    animState.activeSnake = sn;
    if (animState.visualFxEnabled) spawnFxBurst('hologram', 10);
    animState.onGameEvent?.({
      type: 'snake_spawn',
      name: sn.def.name,
      size: sn.def.size,
      hp: sn.hp,
      maxHp: sn.def.hp,
      index: animState.snakeIndex + 1,
      total: snakes.length,
    });
  }

  function damageSnake(sn, dmg, knock, move) {
    if (!sn || sn.state === 'dying' || sn.state === 'hidden') return;
    sn.hp = Math.max(0, sn.hp - dmg);
    sn.hitFlash = 0.22;
    const d = Math.hypot(sn.x - animState.posX, sn.z - animState.posZ) || 1;
    sn.vx = ((sn.x - animState.posX) / d) * knock;
    sn.vz = ((sn.z - animState.posZ) / d) * knock;
    sn.biteTimer = Math.max(sn.biteTimer, 0.55);
    if (animState.visualFxEnabled) spawnFxBurst('speak', 10);
    if (sn.hp <= 0) {
      sn.state = 'dying';
      sn.dieTimer = 0.9;
      animState.defeatedEnemies++;
      animState.gamePoints += sn.def.pts;
      const prevKeys = animState.keysFound;
      animState.keysFound = Math.max(animState.keysFound, computeKeysFromPts(animState.gamePoints));
      animState.expression = 'laughing';
      if (animState.visualFxEnabled) spawnFxBurst('celebrate', 24);
      animState.onGameEvent?.({
        type: 'snake_defeated',
        move,
        name: sn.def.name,
        size: sn.def.size,
        pointsDelta: sn.def.pts,
        points: animState.gamePoints,
        keysFound: animState.keysFound,
        newKeyUnlocked: animState.keysFound > prevKeys,
        worldLevel: animState.worldLevel,
        defeatedEnemies: animState.defeatedEnemies,
        snakesDefeated: animState.snakeIndex + 1,
        totalSnakes: snakes.length,
      });
    } else {
      animState.onGameEvent?.({ type: 'snake_hit', move, name: sn.def.name, size: sn.def.size, hp: sn.hp, maxHp: sn.def.hp });
    }
  }

  function hurtPlayer(sn) {
    if (animState.playerDead) return;
    animState.playerHp = Math.max(0, animState.playerHp - sn.def.dmg);
    animState.hurtFlash = 0.35;
    const d = Math.hypot(animState.posX - sn.x, animState.posZ - sn.z) || 1;
    [animState.posX, animState.posZ] = resolveWorldCollision(
      Math.max(-28, Math.min(28, animState.posX + ((animState.posX - sn.x) / d) * 0.9)),
      Math.max(-32, Math.min(18, animState.posZ + ((animState.posZ - sn.z) / d) * 0.9)),
    );
    animState.targetX = animState.posX; animState.targetZ = animState.posZ;
    animState.expression = 'surprised';
    if (animState.playerHp <= 0) {
      animState.playerDead = true;
      sn.state = 'idle';
      animState.onGameEvent?.({ type: 'player_dead', name: sn.def.name, size: sn.def.size, points: animState.gamePoints });
    } else {
      animState.onGameEvent?.({ type: 'player_hurt', hp: animState.playerHp, maxHp: animState.playerMaxHp, dmg: sn.def.dmg, name: sn.def.name, size: sn.def.size });
    }
  }

  function updateSnakes(dt, t) {
    // Schedule next ambush (one snake at a time, in turn: kecil → kecil → sedang → sedang → besar)
    if (!animState.activeSnake && !animState.playerDead && animState.snakeIndex < snakes.length) {
      animState.snakeSpawnTimer -= dt;
      if (animState.snakeSpawnTimer <= 0) spawnSnake(snakes[animState.snakeIndex]);
    }
    const sn = animState.activeSnake;
    if (!sn) return;
    const sc = sn.def.scale;
    sn.slither += dt * (sn.state === 'approaching' ? 9.0 : 5.0);

    if (sn.state === 'dying') {
      sn.dieTimer -= dt;
      const p = Math.max(0, sn.dieTimer / 0.9);
      sn.group.scale.setScalar(0.2 + p * 0.8);
      sn.bodyMat.emissive.setHex(0xffffff);
      sn.bodyMat.emissiveIntensity = (1 - p) * 1.6;
      if (sn.dieTimer <= 0) {
        sn.state = 'hidden';
        sn.group.visible = false;
        sn.bodyMat.emissiveIntensity = 0;
        animState.activeSnake = null;
        animState.snakeIndex++;
        animState.snakeSpawnTimer = 3.5 + Math.random() * 2.5;
        if (animState.snakeIndex >= snakes.length && !animState.snakesCleared) {
          animState.snakesCleared = true;
          animState.gamePoints += 100;
          animState.keysFound = Math.max(animState.keysFound, computeKeysFromPts(animState.gamePoints));
          animState.jumpVel = Math.max(animState.jumpVel, 7.0);
          animState.onGameEvent?.({ type: 'snakes_cleared', pointsDelta: 100, points: animState.gamePoints, keysFound: animState.keysFound, worldLevel: animState.worldLevel });
        }
      }
      return;
    }

    const dx = animState.posX - sn.x;
    const dz = animState.posZ - sn.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const reach = 0.95 + 0.55 * sc;
    let spd = 0;
    if (sn.state === 'idle' || animState.playerDead) {
      // Coil & sway victoriously near fallen Inggi
      spd = 0;
    } else if (dist > reach) {
      sn.state = 'approaching';
      spd = sn.def.speed * (dist > 7 ? 1.15 : 1.0);
    } else {
      sn.state = 'attacking';
    }
    const wantYaw = Math.atan2(dx, dz);
    let dy = wantYaw - sn.dirYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    sn.dirYaw += dy * Math.min(1, dt * 5.5);
    const wig = Math.sin(sn.slither) * (spd > 0 ? 0.55 : 0.2);
    const mvx = Math.sin(sn.dirYaw + wig);
    const mvz = Math.cos(sn.dirYaw + wig);
    sn.x += (mvx * spd + sn.vx) * dt;
    sn.z += (mvz * spd + sn.vz) * dt;
    sn.vx *= Math.pow(0.02, dt);
    sn.vz *= Math.pow(0.02, dt);
    sn.x = Math.max(-28, Math.min(28, sn.x));
    sn.z = Math.max(-32, Math.min(18, sn.z));

    // Bite attack (jump over the bite to dodge!)
    if (sn.state === 'attacking') {
      sn.biteTimer -= dt;
      if (sn.biteTimer <= 0) {
        sn.biteTimer = sn.def.biteCd;
        sn.lunge = 0.32;
        if (animState.jumpY < 0.75) hurtPlayer(sn);
      }
    }
    if (sn.lunge > 0) sn.lunge = Math.max(0, sn.lunge - dt);
    const lungeP = sn.lunge > 0 ? Math.sin((1 - sn.lunge / 0.32) * Math.PI) : 0;

    // Head: raised cobra-style when close, lunges forward on bite
    const raise = (sn.state === 'attacking' || sn.state === 'idle' ? 0.55 : 0.18) * sc + Math.sin(t * 3 + sn.slither * 0.2) * 0.05 * sc;
    const hx = sn.x + Math.sin(sn.dirYaw) * lungeP * 0.7 * sc;
    const hz = sn.z + Math.cos(sn.dirYaw) * lungeP * 0.7 * sc;
    sn.head.position.set(hx, 0.16 * sc + raise - lungeP * 0.2 * sc, hz);
    sn.head.rotation.set(-0.15 + lungeP * 0.35, sn.dirYaw, Math.sin(sn.slither) * 0.12);
    sn.jaw.rotation.x = 0.1 + lungeP * 0.75 + (sn.state === 'attacking' ? Math.max(0, Math.sin(t * 7)) * 0.2 : 0);
    sn.tongue.visible = Math.sin(t * 11 + sn.slither) > 0.2;
    sn.tongue.scale.z = 0.6 + Math.abs(Math.sin(t * 22)) * 0.6;

    // Body chain follows head like a real slithering snake
    const spacing = 0.2 * sc;
    let px = sn.x, pz = sn.z, py = sn.head.position.y;
    for (let i = 0; i < sn.segs.length; i++) {
      const sp = sn.segPos[i];
      const ddx = sp.x - px;
      const ddz = sp.z - pz;
      const dd = Math.hypot(ddx, ddz) || 0.0001;
      if (dd > spacing) {
        sp.x = px + (ddx / dd) * spacing;
        sp.z = pz + (ddz / dd) * spacing;
      }
      const seg = sn.segs[i];
      const lift = i < 4 ? Math.max(seg.r * 0.8, py * (1 - (i + 1) / 5)) : seg.r * 0.8;
      seg.mesh.position.set(sp.x, lift, sp.z);
      seg.mesh.rotation.y = Math.atan2(px - sp.x, pz - sp.z);
      px = sp.x; pz = sp.z;
    }

    // Hit flash
    if (sn.hitFlash > 0) {
      sn.hitFlash = Math.max(0, sn.hitFlash - dt);
      const on = sn.hitFlash > 0;
      sn.bodyMat.emissive.setHex(on ? 0xffffff : 0x000000);
      sn.bodyMat.emissiveIntensity = on ? 1.6 : 0;
      sn.stripeMat.emissive.setHex(on ? 0xffffff : 0x000000);
      sn.stripeMat.emissiveIntensity = on ? 1.6 : 0;
    }
  }

  // 14. COMBAT & JURUS 3D VFX (Wing Slash + Jurus Badai Angkasa + Action Scan Pulse)
  const combatFxGroup = new THREE.Group();
  scene.add(combatFxGroup);

  const slashMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const slashMesh = new THREE.Mesh(new THREE.RingGeometry(0.95, 2.25, 28, 1, -Math.PI * 0.45, Math.PI * 0.9), slashMat);
  slashMesh.rotation.x = -Math.PI / 2;
  slashMesh.position.y = 0.95;
  slashMesh.visible = false;
  combatFxGroup.add(slashMesh);

  const jurusWaveMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const jurusWave = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.16, 12, 48), jurusWaveMat);
  jurusWave.rotation.x = Math.PI / 2;
  jurusWave.position.y = 0.85;
  jurusWave.visible = false;
  combatFxGroup.add(jurusWave);

  const jurusPillarMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const jurusPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.65, 5.2, 24, 1, true), jurusPillarMat);
  jurusPillar.position.y = 2.6;
  jurusPillar.visible = false;
  combatFxGroup.add(jurusPillar);

  const actionPulseMat = new THREE.MeshBasicMaterial({
    color: 0x34d399, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const actionPulse = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.85, 36), actionPulseMat);
  actionPulse.rotation.x = -Math.PI / 2;
  actionPulse.position.y = 0.14;
  actionPulse.visible = false;
  combatFxGroup.add(actionPulse);

  // 15. WORLD 1 -> WORLD 2 PORTAL DIMENSI AVESSIA (at z = -12.5 in World 1)
  const avessiaPortalGroup = new THREE.Group();
  avessiaPortalGroup.position.set(0.0, 0, -12.5);
  avessiaPortalGroup.visible = false;
  gameItemsGroup.add(avessiaPortalGroup);
  const portalArchMat = new THREE.MeshStandardMaterial({
    color: 0x2e1065, emissive: 0x7c3aed, emissiveIntensity: 0.75, roughness: 0.25, metalness: 0.75,
  });
  const portalRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.22, 14, 42), portalArchMat);
  portalRing.position.y = 2.45;
  avessiaPortalGroup.add(portalRing);
  const portalCoreMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const portalCore = new THREE.Mesh(new THREE.CircleGeometry(2.15, 36), portalCoreMat);
  portalCore.position.y = 2.45;
  avessiaPortalGroup.add(portalCore);

  // 16. WORLD 2 ENVIRONMENT: LINGKUNGAN KE-2 — KOTA KUNO AVESSIA (DARK MYSTIC TWILIGHT CITADEL!)
  const avessiaEnvGroup = new THREE.Group();
  avessiaEnvGroup.visible = false;
  scene.add(avessiaEnvGroup);

  // Starlit Dark Indigo & Gold Aurora Sky Dome for Kota Avessia
  const avSkyCanvas = document.createElement('canvas');
  avSkyCanvas.width = 512; avSkyCanvas.height = 256;
  const avCtx = avSkyCanvas.getContext('2d');
  const avGrad = avCtx.createLinearGradient(0, 0, 0, 256);
  avGrad.addColorStop(0.0, '#07061a');
  avGrad.addColorStop(0.38, '#171038');
  avGrad.addColorStop(0.72, '#2b1854');
  avGrad.addColorStop(1.0, '#4c2668');
  avCtx.fillStyle = avGrad;
  avCtx.fillRect(0, 0, 512, 256);
  // Subtle stars & golden aurora wisps
  for (let i = 0; i < 160; i++) {
    const sx = (i * 73.1) % 512;
    const sy = (i * 41.7) % 170;
    avCtx.fillStyle = i % 5 === 0 ? 'rgba(253,224,71,0.85)' : 'rgba(224,231,255,0.75)';
    avCtx.fillRect(sx, sy, i % 7 === 0 ? 2.5 : 1.5, i % 7 === 0 ? 2.5 : 1.5);
  }
  const avSkyTex = new THREE.CanvasTexture(avSkyCanvas);
  avSkyTex.colorSpace = THREE.SRGBColorSpace;
  const avSkyDome = new THREE.Mesh(
    new THREE.SphereGeometry(145, 32, 20),
    new THREE.MeshBasicMaterial({ map: avSkyTex, side: THREE.BackSide, fog: false })
  );
  avessiaEnvGroup.add(avSkyDome);

  // Obsidian & Gold Rune Plaza Ground
  const avFloorCanvas = document.createElement('canvas');
  avFloorCanvas.width = 512; avFloorCanvas.height = 512;
  const afCtx = avFloorCanvas.getContext('2d');
  afCtx.fillStyle = '#141226';
  afCtx.fillRect(0, 0, 512, 512);
  afCtx.strokeStyle = 'rgba(139, 92, 246, 0.28)';
  afCtx.lineWidth = 2;
  for (let i = 0; i < 512; i += 32) {
    afCtx.beginPath(); afCtx.moveTo(i, 0); afCtx.lineTo(i, 512); afCtx.stroke();
    afCtx.beginPath(); afCtx.moveTo(0, i); afCtx.lineTo(512, i); afCtx.stroke();
  }
  // Golden sacred path down the center
  const pathGrad = afCtx.createLinearGradient(232, 0, 280, 0);
  pathGrad.addColorStop(0, 'rgba(251,191,36,0.0)');
  pathGrad.addColorStop(0.5, 'rgba(251,191,36,0.45)');
  pathGrad.addColorStop(1, 'rgba(251,191,36,0.0)');
  afCtx.fillStyle = pathGrad;
  afCtx.fillRect(228, 0, 56, 512);
  const avFloorTex = new THREE.CanvasTexture(avFloorCanvas);
  avFloorTex.colorSpace = THREE.SRGBColorSpace;
  avFloorTex.wrapS = avFloorTex.wrapT = THREE.RepeatWrapping;
  avFloorTex.repeat.set(4, 4);
  const avGround = new THREE.Mesh(
    new THREE.CircleGeometry(68, 64),
    new THREE.MeshStandardMaterial({ map: avFloorTex, roughness: 0.42, metalness: 0.35 })
  );
  avGround.rotation.x = -Math.PI / 2;
  avGround.receiveShadow = true;
  avessiaEnvGroup.add(avGround);

  // Ancient Obsidian-Gold Pillars & Floating Avessia Crystals lining the Royal Avenue
  const mObsidian = new THREE.MeshStandardMaterial({ color: 0x1e1b33, roughness: 0.35, metalness: 0.55 });
  const mAvGold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.85 });
  const mAvCrystal = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8, emissive: 0x7c3aed, emissiveIntensity: 0.85, roughness: 0.12, metalness: 0.2, clearcoat: 1.0,
  });
  const avFloatingCrystals = [];
  for (let i = 0; i < 8; i++) {
    const pz = -3.5 - i * 3.4;
    for (const side of [-1, 1]) {
      const px = side * (6.2 + (i % 2) * 1.8);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 6.2 + (i % 3) * 1.4, 8), mObsidian);
      pillar.position.set(px, 3.1, pz);
      pillar.castShadow = true; pillar.receiveShadow = true;
      avessiaEnvGroup.add(pillar);
      addCollider(avessiaEnvGroup, px, pz, 0.72);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 1.4), mAvGold);
      cap.position.set(px, 6.3 + (i % 3) * 1.4, pz);
      avessiaEnvGroup.add(cap);
      const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), mAvCrystal);
      crys.position.set(px, 7.6 + (i % 3) * 1.4, pz);
      avessiaEnvGroup.add(crys);
      avFloatingCrystals.push({ mesh: crys, baseY: crys.position.y, phase: i * 0.7 + side });
    }
  }

  // Grand Citadel Gate of Kota Avessia (Final Mission Objective at z = -26!)
  const avCitadel = new THREE.Group();
  avCitadel.position.set(0, 0, -26.0);
  for (const sx of [-4.2, 4.2]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.55, 13.5, 8), mObsidian);
    tower.position.set(sx, 6.75, 0);
    tower.castShadow = true;
    avCitadel.add(tower);
    addCollider(avessiaEnvGroup, sx, -26.0, 1.55);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.8, 8), mAvGold);
    spire.position.set(sx, 15.2, 0);
    avCitadel.add(spire);
  }
  const citadelArch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.48, 12, 36, Math.PI), mAvGold);
  citadelArch.position.y = 6.2;
  avCitadel.add(citadelArch);
  const avCoreGem = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 1), mAvCrystal);
  avCoreGem.position.set(0, 4.2, 0);
  avCitadel.add(avCoreGem);
  const avCoreBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 16, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  avCoreBeacon.position.y = 8;
  avCitadel.add(avCoreBeacon);
  avessiaEnvGroup.add(avCitadel);

  const stagePivot = new THREE.Group();
  scene.add(stagePivot);

  // Soft Ground Shadow Catcher + Glowing Holographic Pedestal Ring
  const shadowFloor = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 48),
    new THREE.ShadowMaterial({ opacity: 0.34 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = 0.005;
  shadowFloor.receiveShadow = true;
  stagePivot.add(shadowFloor);

  // Aset panggung, bukan identitas karakter → hex literal (lihat catatan palet).
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x5cb8e4,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.55,
    roughness: 0.16,
    metalness: 0.35,
    transparent: true,
    opacity: 0.88,
  });
  const pedestalRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.016, 20, 80), ringMat);
  pedestalRing.rotation.x = Math.PI / 2;
  pedestalRing.position.y = 0.02;
  stagePivot.add(pedestalRing);

  // --- PROCEDURAL HIGH-RES PBR MICRO-TEXTURES (FEATHER PLUMAGE & WOVEN FABRIC) ---
  function createFeatherBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 14) {
      const offset = ((y / 14) % 2) * 12;
      for (let x = -16; x < 272; x += 24) {
        const gr = g.createRadialGradient(x + offset + 12, y + 6, 2, x + offset + 12, y + 10, 14);
        gr.addColorStop(0, '#c8c8c8');
        gr.addColorStop(0.7, '#8a8a8a');
        gr.addColorStop(1, '#585858');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(x + offset + 12, y + 8, 11, 8, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  }

  function createFabricBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) {
      g.fillStyle = y % 8 === 0 ? '#9c9c9c' : '#6c6c6c';
      g.fillRect(0, y, 128, 2);
    }
    for (let x = 0; x < 128; x += 4) {
      g.fillStyle = x % 8 === 0 ? 'rgba(180,180,180,0.45)' : 'rgba(90,90,90,0.45)';
      g.fillRect(x, 0, 2, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    return tex;
  }

  const featherBump = createFeatherBumpTexture();
  const fabricBump = createFabricBumpTexture();

  // --- PIXAR / RTX ULTRA PBR MATERIALS (Exact Inggi Color Palette) ---
  const mBlue = new THREE.MeshPhysicalMaterial({
    color: K.head,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.78,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(K.headSheen),
    bumpMap: featherBump,
    bumpScale: 0.008,
  });
  const mGreen = new THREE.MeshPhysicalMaterial({
    color: K.feather,
    roughness: 0.58,
    metalness: 0.0,
    sheen: 0.75,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(K.featherSheen),
    bumpMap: featherBump,
    bumpScale: 0.010,
  });
  const mGreenDark = new THREE.MeshPhysicalMaterial({
    color: K.featherDark,
    roughness: 0.60,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(K.featherDarkSheen),
    bumpMap: featherBump,
    bumpScale: 0.010,
  });
  const mOrangeFabric = new THREE.MeshPhysicalMaterial({
    color: K.cloth,
    roughness: 0.74,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(K.clothSheen),
    bumpMap: fabricBump,
    bumpScale: 0.009,
  });
  const mOrangePocket = new THREE.MeshPhysicalMaterial({
    color: K.clothDark,
    roughness: 0.78,
    metalness: 0.0,
    bumpMap: fabricBump,
    bumpScale: 0.011,
  });
  const mBeak = new THREE.MeshPhysicalMaterial({
    color: K.beak,
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
  });
  const mBeakLower = new THREE.MeshPhysicalMaterial({
    color: K.beakLower,
    roughness: 0.32,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  });
  const mRed = new THREE.MeshPhysicalMaterial({
    color: K.heart,
    roughness: 0.65,
    metalness: 0.0,
    sheen: 0.32,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(K.heartSheen),
    bumpMap: fabricBump,
    bumpScale: 0.010,
  });
  const mRedDark = new THREE.MeshPhysicalMaterial({
    color: K.heartDark,
    roughness: 0.72,
    metalness: 0.0,
    bumpMap: fabricBump,
    bumpScale: 0.010,
  });
  const mNavy = new THREE.MeshPhysicalMaterial({
    color: K.scarf,
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.40,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(K.scarfSheen),
    bumpMap: fabricBump,
    bumpScale: 0.012,
  });
  const mCream = new THREE.MeshPhysicalMaterial({
    color: K.bib,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.65,
    bumpMap: fabricBump,
    bumpScale: 0.006,
  });
  const mBrass = new THREE.MeshStandardMaterial({
    color: K.brass,
    roughness: 0.22,
    metalness: 0.85,
  });
  const mSilver = new THREE.MeshStandardMaterial({
    color: K.metal,
    roughness: 0.20,
    metalness: 0.88,
  });
  const mMouthIn = new THREE.MeshStandardMaterial({ color: K.mouthIn, roughness: 0.85 });
  const mTongue = new THREE.MeshPhysicalMaterial({
    color: K.tongue,
    roughness: 0.28,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });
  const mLash = new THREE.MeshStandardMaterial({ color: K.lash, roughness: 0.45 });
  const mClaw = new THREE.MeshStandardMaterial({ color: K.claw, roughness: 0.38 });

  // 512x512 Ultra-Detailed Pixar/Anime Glossy Eye Texture
  function createAnimeEyeTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');

    // Soft shaded sclera (subtle cool shadow at top)
    const scGrad = g.createLinearGradient(0, 60, 0, 440);
    scGrad.addColorStop(0, '#DCE7F3');
    scGrad.addColorStop(0.28, '#FFFFFF');
    scGrad.addColorStop(1, '#F6FAFF');
    g.fillStyle = scGrad;
    g.fillRect(0, 0, 512, 512);

    // Outer dark navy iris limbal ring
    g.fillStyle = '#142034';
    g.beginPath(); g.ellipse(256, 268, 162, 182, 0, 0, Math.PI * 2); g.fill();

    // Rich radial sky-blue iris gradient
    const irisGrad = g.createRadialGradient(256, 336, 24, 256, 286, 152);
    irisGrad.addColorStop(0, '#A8EEFF');
    irisGrad.addColorStop(0.45, '#42A8E3');
    irisGrad.addColorStop(0.82, '#1D4E89');
    irisGrad.addColorStop(1, '#121D30');
    g.fillStyle = irisGrad;
    g.beginPath(); g.ellipse(256, 278, 138, 156, 0, 0, Math.PI * 2); g.fill();

    // Fine iris radial shimmer fibers
    g.save();
    g.translate(256, 274);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      g.strokeStyle = i % 2 === 0 ? 'rgba(180, 242, 255, 0.22)' : 'rgba(20, 45, 85, 0.25)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(Math.cos(a) * 62, Math.sin(a) * 70);
      g.lineTo(Math.cos(a) * 130, Math.sin(a) * 145);
      g.stroke();
    }
    g.restore();

    // Luminous lower iris crescent glow
    const glowGrad = g.createRadialGradient(256, 366, 8, 256, 366, 88);
    glowGrad.addColorStop(0, 'rgba(198, 248, 255, 0.92)');
    glowGrad.addColorStop(0.6, 'rgba(92, 200, 245, 0.35)');
    glowGrad.addColorStop(1, 'rgba(92, 200, 245, 0)');
    g.fillStyle = glowGrad;
    g.beginPath(); g.ellipse(256, 355, 92, 56, 0, 0, Math.PI * 2); g.fill();

    // Deep glossy pupil
    g.fillStyle = '#0A101B';
    g.beginPath(); g.ellipse(256, 258, 74, 88, 0, 0, Math.PI * 2); g.fill();

    // Crisp multi-point Pixar studio catchlights
    g.fillStyle = '#FFFFFF';
    g.beginPath(); g.ellipse(318, 186, 44, 38, -0.35, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(194, 336, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.65)';
    g.beginPath(); g.arc(346, 248, 10, 0, Math.PI * 2); g.fill();

    // Thick expressive upper eyelash arch with cute winged tips
    g.strokeStyle = '#111827';
    g.lineWidth = 30;
    g.lineCap = 'round';
    g.beginPath(); g.arc(256, 276, 180, Math.PI * 1.10, Math.PI * 1.90); g.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  // Soft Gradient Rosy Cheek Blush Texture
  function createBlushTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 64, 10, 128, 64, 104);
    gr.addColorStop(0, 'rgba(255, 118, 152, 0.72)');
    gr.addColorStop(0.55, 'rgba(255, 134, 165, 0.34)');
    gr.addColorStop(1, 'rgba(255, 134, 165, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = 'rgba(235, 76, 118, 0.52)';
    g.lineWidth = 6;
    g.lineCap = 'round';
    for (const x of [88, 128, 168]) {
      g.beginPath(); g.moveTo(x - 10, 82); g.lineTo(x + 10, 46); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const mEye = new THREE.MeshPhysicalMaterial({
    map: createAnimeEyeTexture(),
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const mBlush = new THREE.MeshBasicMaterial({ map: createBlushTexture(), transparent: true, depthWrite: false });

  // Helper: adds a PBR mesh with shadow casting & receiving (no crude inverted-hull black blobs!)
  const addM = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], castShadow = true) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scl);
    mesh.castShadow = Boolean(castShadow);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // --- BUILD RTX ULTRA 3D INGGI ---
  const inggiGroup = new THREE.Group();
  stagePivot.add(inggiGroup);

  const bodyRoot = new THREE.Group();
  inggiGroup.add(bodyRoot);

  // --- FEET & LEGS (Navy shorts cuffs + Sculpted Orange Bird Feet with 3 Toes & Cute Claws) ---
  const legs = [];
  for (const sx of [-0.175, 0.175]) {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.44, 0);
    bodyRoot.add(leg);
    // Navy inner shorts cuff with rounded hem
    addM(leg, new THREE.CylinderGeometry(0.112, 0.106, 0.14, 24), mNavy, [0, -0.06, 0]);
    addM(leg, new THREE.TorusGeometry(0.106, 0.014, 12, 24), mNavy, [0, -0.125, 0], [Math.PI / 2, 0, 0]);
    // Sculpted orange ankle & shin
    addM(leg, new THREE.CapsuleGeometry(0.056, 0.18, 10, 20), mBeak, [0, -0.24, 0]);
    // Rounded foot pad
    addM(leg, new THREE.SphereGeometry(0.072, 20, 16), mBeak, [0, -0.375, 0.02], [0, 0, 0], [1.1, 0.65, 1.15]);
    // 3 jari ke depan + 1 hallux ke belakang (anisodactyl — susunan jari elang sungguhan)
    // [sudut, panjang, panjangCakar]
    for (const [deg, toeLen, clawLen] of [[-28, 0.125, 0.045], [0, 0.145, 0.05], [28, 0.125, 0.045], [180, 0.085, 0.042]]) {
      const r = (deg * Math.PI) / 180;
      addM(leg, new THREE.CapsuleGeometry(0.038, toeLen, 10, 16), mBeak, [Math.sin(r) * 0.085, -0.39, Math.cos(r) * 0.105], [Math.PI / 2, r, 0], [1, 1, 0.75]);
      addM(leg, new THREE.ConeGeometry(0.022, clawLen, 12), mClaw, [Math.sin(r) * 0.145, -0.398, Math.cos(r) * (0.105 + toeLen * 0.7)], [Math.PI / 2 + 0.18, r, 0]);
    }
    // P5: pelat sisik tarsus (scutellation) — 2 baris tipis, cukup untuk dibaca
    // sebagai kulit burung tanpa jadi "robot beruas" dari jarak proyeksi.
    for (let row = 0; row < 2; row++) {
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + row * 0.45;
        addM(
          leg,
          new THREE.BoxGeometry(0.04, 0.016, 0.008),
          mBeakLower,
          [Math.cos(a) * 0.05, -0.19 - row * 0.05, Math.sin(a) * 0.05],
          [0, -a, 0.06],
          [1, 1, 1],
          false
        );
      }
    }
    legs.push(leg);
  }

  // --- TORSO (Orange Overalls + Cream Bib + 3D Raised Red Heart + Navy Scarf + Red Backpack) ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.56, 0);
  bodyRoot.add(torso);

  // Cute rounded orange overalls lower body
  addM(torso, new THREE.SphereGeometry(0.405, 36, 28), mOrangeFabric, [0, 0.175, 0], [0, 0, 0], [1.02, 0.96, 0.92]);
  // Overall shorts legs with stitched cuff rings
  for (const sx of [-0.175, 0.175]) {
    addM(torso, new THREE.CylinderGeometry(0.155, 0.168, 0.22, 24), mOrangeFabric, [sx, -0.10, 0], [0, 0, 0], [1, 1, 0.96]);
    addM(torso, new THREE.TorusGeometry(0.164, 0.015, 12, 24), mOrangePocket, [sx, -0.20, 0], [Math.PI / 2, 0, 0]);
  }
  // Rounded sculpted front overall pocket
  const pocketShape = new THREE.Shape();
  pocketShape.moveTo(-0.14, 0.09);
  pocketShape.lineTo(0.14, 0.09);
  pocketShape.lineTo(0.14, -0.04);
  pocketShape.quadraticCurveTo(0.14, -0.10, 0.07, -0.10);
  pocketShape.lineTo(-0.07, -0.10);
  pocketShape.quadraticCurveTo(-0.14, -0.10, -0.14, -0.04);
  pocketShape.closePath();
  const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 4 });
  addM(torso, pocketGeo, mOrangePocket, [0, 0.13, 0.345], [0.06, 0, 0]);

  // Cream-White Chest Shirt / Bib
  addM(torso, new THREE.SphereGeometry(0.328, 32, 24), mCream, [0, 0.44, 0.06], [0, 0, 0], [0.95, 0.88, 0.88]);

  // 3D Sculpted Glossy Red Heart Emblem on Chest!
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.095);
  heartShape.bezierCurveTo(-0.115, -0.02, -0.125, 0.085, -0.055, 0.098);
  heartShape.bezierCurveTo(-0.02, 0.104, 0, 0.07, 0, 0.054);
  heartShape.bezierCurveTo(0, 0.07, 0.02, 0.104, 0.055, 0.098);
  heartShape.bezierCurveTo(0.125, 0.085, 0.115, -0.02, 0, -0.095);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 4 });
  const mHeart3D = new THREE.MeshPhysicalMaterial({ color: K.heart, roughness: 0.25, clearcoat: 0.65, clearcoatRoughness: 0.15 });
  addM(torso, heartGeo, mHeart3D, [0, 0.395, 0.345], [-0.08, 0, 0]);

  // Sculpted Orange Overall Shoulder Straps + Shiny Brass Buttons
  for (const side of [-1, 1]) {
    addM(torso, new THREE.CapsuleGeometry(0.038, 0.34, 8, 16), mOrangeFabric, [side * 0.205, 0.45, 0.235], [-0.18, 0, side * 0.10], [1.0, 1.0, 0.45]);
    addM(torso, new THREE.CylinderGeometry(0.028, 0.028, 0.016, 20), mBrass, [side * 0.185, 0.305, 0.328], [Math.PI / 2 - 0.15, 0, 0]);
  }

  // Navy Blue Explorer Scarf around Neck + Draped Front Kerchief
  addM(torso, new THREE.TorusGeometry(0.275, 0.078, 20, 40), mNavy, [0, 0.675, 0.0], [Math.PI / 2 + 0.12, 0, 0], [1.05, 1.0, 0.92]);
  const kerchiefShape = new THREE.Shape();
  kerchiefShape.moveTo(-0.18, 0.10);
  kerchiefShape.quadraticCurveTo(0, 0.14, 0.18, 0.10);
  kerchiefShape.quadraticCurveTo(0.08, -0.04, 0, -0.15);
  kerchiefShape.quadraticCurveTo(-0.08, -0.04, -0.18, 0.10);
  const kerchiefGeo = new THREE.ExtrudeGeometry(kerchiefShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.014, bevelSegments: 4 });
  addM(torso, kerchiefGeo, mNavy, [0, 0.59, 0.265], [-0.20, 0, 0]);

  // --- SCULPTED RED EXPLORER BACKPACK ---
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.36, -0.35);
  torso.add(backpack);
  addM(backpack, new THREE.SphereGeometry(0.295, 32, 24), mRed, [0, 0.02, -0.06], [0, 0, 0], [0.98, 1.14, 0.68]);
  // Rounded zippered front pouch
  const bpPouchShape = new THREE.Shape();
  bpPouchShape.moveTo(-0.16, 0.10);
  bpPouchShape.quadraticCurveTo(0, 0.13, 0.16, 0.10);
  bpPouchShape.lineTo(0.16, -0.08);
  bpPouchShape.quadraticCurveTo(0.16, -0.12, 0.11, -0.12);
  bpPouchShape.lineTo(-0.11, -0.12);
  bpPouchShape.quadraticCurveTo(-0.16, -0.12, -0.16, -0.08);
  bpPouchShape.closePath();
  const bpPouchGeo = new THREE.ExtrudeGeometry(bpPouchShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 4 });
  addM(backpack, bpPouchGeo, mRedDark, [0, -0.07, -0.25]);
  // Metallic zipper strip & pull tab
  addM(backpack, new THREE.CapsuleGeometry(0.009, 0.26, 6, 12), mSilver, [0, 0.01, -0.275], [0, 0, Math.PI / 2]);
  addM(backpack, new THREE.CapsuleGeometry(0.012, 0.036, 6, 10), mSilver, [0.06, -0.018, -0.282], [0.1, 0, 0]);
  // Top handle loop
  addM(backpack, new THREE.TorusGeometry(0.082, 0.022, 12, 24, Math.PI), mRed, [0, 0.34, -0.04]);
  // Padded red backpack straps over shoulders
  addM(torso, new THREE.TorusGeometry(0.23, 0.038, 14, 32), mRed, [-0.268, 0.42, -0.02], [0, Math.PI / 2, 0], [1.22, 1.15, 0.72]);
  addM(torso, new THREE.TorusGeometry(0.23, 0.038, 14, 32), mRed, [0.268, 0.42, -0.02], [0, Math.PI / 2, 0], [1.22, 1.15, 0.72]);

  // --- LUSH LAYERED LEAF-GREEN FEATHERED ARMS / WINGS (#5FC058) ---
  const buildGreenWingArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.375, 0.56, 0.0);
    torso.add(sh);

    // Smooth upper shoulder plumage + layered overlapping wing coverts
    addM(sh, new THREE.SphereGeometry(0.148, 24, 20), mGreen, [side * 0.085, -0.08, 0], [0, 0, side * -0.24], [0.88, 1.24, 0.88]);
    for (let j = 0; j < 4; j++) {
      addM(
        sh,
        new THREE.CapsuleGeometry(0.048, 0.14, 10, 14),
        j % 2 === 0 ? mGreen : mGreenDark,
        [side * (0.125 + j * 0.018), -0.15 - j * 0.045, -0.05 + j * 0.032],
        [0, 0, side * (-0.20 - j * 0.07)],
        [0.72, 1.0, 0.86]
      );
    }

    const el = new THREE.Group();
    el.position.set(side * 0.155, -0.255, 0.02);
    sh.add(el);

    addM(el, new THREE.CapsuleGeometry(0.090, 0.18, 12, 18), mGreen, [0, -0.12, 0.02], [-0.12, 0, 0], [0.84, 1, 0.88]);
    // Feathered hand + 7 primaries (jumlah bulu terbang burung sejati) + alula + thumb
    const hand = new THREE.Group();
    hand.position.set(0, -0.24, 0.03);
    el.add(hand);
    const prims = [];
    for (let f = 0; f < 7; f++) {
      const t = (f - 3) / 3;                       // -1 .. 1, tengah = primer terpanjang
      const flen = 0.150 - Math.abs(t) * 0.032;
      prims.push(addM(
        hand,
        new THREE.CapsuleGeometry(0.028, flen, 10, 14),
        f >= 3 ? mGreenDark : mGreen,
        [side * t * 0.052, -0.095, 0.012 + f * 0.009],
        [-0.12, 0, side * t * -0.42],
        [0.74, 1, 0.70]
      ));
    }
    // P5: alula — "jempol bulu" yang ada di semua burung sejati, selalu terlupa
    // di model kartun. Muncul sebagai tonjolan kecil di tepi depan pergelangan.
    addM(hand, new THREE.CapsuleGeometry(0.026, 0.075, 8, 12), mGreen, [-side * 0.082, -0.055, 0.055], [0.25, 0, side * 0.95], [0.8, 1, 0.75]);
    addM(hand, new THREE.CapsuleGeometry(0.031, 0.10, 10, 14), mGreen, [-side * 0.074, -0.03, 0.035], [0, 0, side * 0.74], [0.82, 1, 0.82]);

    return { sh, el, hand, prims };
  };
  const leftArm = buildGreenWingArm(-1);
  const rightArm = buildGreenWingArm(1);

  // --- LAG PEGAS SAYAP, EKOR & BU TERBANG -------------------------------
  // Bulu tidak mengikuti badan secara kaku; ia tertinggal lalu diayun balik
  // oleh kecepatan sudut animasi utama. Tekniknya diambil dari
  // src/three/secondaryMotion.js (punya studio) karena kiosk belum punya.
  //
  // ATURAN PENTING: animasi utama menulis rotasi dengan lerp(current, target).
  // Kalau delta tambahan dibiarkan terpasang, lerp frame berikutnya membaca
  // outputnya sendiri dan simpangan menumpuk. Jadi setiap delta dicatat di
  // `applied` lalu dilepas lagi di awal frame lewat stripLag().
  const lag = {
    applied: [],
    prev: { lSh: 0, lEl: 0, rSh: 0, rEl: 0, tail: 0, primed: false },
    shL: new Spring1D(0), shR: new Spring1D(0),
    elL: new Spring1D(0), elR: new Spring1D(0),
    tail: new Spring1D(0),
    primL: Array.from({ length: 7 }, () => new Spring1D(0)),
    primR: Array.from({ length: 7 }, () => new Spring1D(0)),
  };

  function stripLag() {
    for (const w of lag.applied) w.obj.rotation[w.axis] -= w.value;
    lag.applied.length = 0;
  }

  function addLag(obj, axis, value) {
    if (!value) return;
    obj.rotation[axis] += value;
    lag.applied.push({ obj, axis, value });
  }

  function applyLag(dt) {
    const d = Math.max(0.002, Math.min(0.033, dt));
    const lSh = leftArm.sh.rotation.z;
    const lEl = leftArm.el.rotation.z;
    const rSh = rightArm.sh.rotation.z;
    const rEl = rightArm.el.rotation.z;
    const tRot = tailRoot.rotation.x;

    if (lag.prev.primed) {
      const vs = 0.055;
      addLag(leftArm.sh, 'z', lag.shL.update(-(lSh - lag.prev.lSh) / d * vs, d, 105, 10));
      addLag(rightArm.sh, 'z', lag.shR.update(-(rSh - lag.prev.rSh) / d * vs, d, 105, 10));
      addLag(leftArm.el, 'z', lag.elL.update(-(lEl - lag.prev.lEl) / d * vs * 1.3, d, 125, 11));
      addLag(rightArm.el, 'z', lag.elR.update(-(rEl - lag.prev.rEl) / d * vs * 1.3, d, 125, 11));
      addLag(tailRoot, 'z', lag.tail.update(-(tRot - lag.prev.tail) / d * vs * 1.6, d, 90, 9, 0.4));

      // Ujung bulu terbang tertinggal terhadap lengan bawah, dan setiap helai
      // punya kekakuan lebih kecil dari tetangganya supaya lags merambat.
      const trailL = lag.elL.value;
      const trailR = lag.elR.value;
      leftArm.prims.forEach((pf, i) => {
        const v = lag.primL[i].update(trailL * (0.5 + i * 0.16), d, 115 - i * 7, 8.5);
        addLag(pf, 'x', v * 0.5);
        addLag(pf, 'z', -v * 0.35);
      });
      rightArm.prims.forEach((pf, i) => {
        const v = lag.primR[i].update(trailR * (0.5 + i * 0.16), d, 115 - i * 7, 8.5);
        addLag(pf, 'x', v * 0.5);
        addLag(pf, 'z', v * 0.35);
      });
    }

    lag.prev.lSh = lSh;
    lag.prev.lEl = lEl;
    lag.prev.rSh = rSh;
    lag.prev.rEl = rEl;
    lag.prev.tail = tRot;
    lag.prev.primed = true;
  }

  // P5: EKOR — 6 rectrices. Tanpa ekor, siluet samping/belakang burung hilang
  // dan karakter terlihat seperti boneka tanpa penutup.
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, 0.03, -0.33);
  torso.add(tailRoot);
  for (let i = 0; i < 6; i++) {
    const t = (i - 2.5) / 2.5;                     // -1 .. 1
    addM(
      tailRoot,
      new THREE.CapsuleGeometry(0.030, 0.175 - Math.abs(t) * 0.032, 10, 14),
      i % 2 === 0 ? mGreen : mGreenDark,
      [t * 0.07, -0.05 - Math.abs(t) * 0.015, -0.05],
      [1.02, 0, t * 0.22],
      [0.78, 1, 0.62]
    );
  }

  // --- SCULPTED SKY-BLUE HEAD (#56B9E8) + CURVED FEATHER CREST + PIXAR EYES + SMILING BEAK ---
  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.02);
  torso.add(head);

  // Main smooth plush sky-blue head (high subdivision for silky RTX shading!)
  addM(head, new THREE.SphereGeometry(0.41, 48, 36), mBlue, [0, 0.36, 0], [0, 0, 0], [1.04, 0.99, 0.98]);
  // Soft fluffy cheek tufts blending naturally into sides of face
  for (const side of [-1, 1]) {
    addM(head, new THREE.SphereGeometry(0.155, 24, 20), mBlue, [side * 0.325, 0.245, 0.105], [0, 0, -side * 0.25], [1.05, 0.82, 0.86]);
    addM(head, new THREE.CapsuleGeometry(0.042, 0.08, 8, 12), mBlue, [side * 0.405, 0.255, 0.06], [0, 0, -side * 0.85], [0.9, 1, 0.7]);
  }
  // Sculpted 3-plume curved head crest tufts (softer & more organic than cones!)
  addM(head, new THREE.CapsuleGeometry(0.055, 0.15, 10, 16), mBlue, [-0.05, 0.76, -0.02], [-0.30, 0, 0.34], [0.92, 1.05, 0.72]);
  addM(head, new THREE.CapsuleGeometry(0.048, 0.13, 10, 16), mBlue, [0.055, 0.745, -0.05], [-0.36, 0, -0.24], [0.90, 1.0, 0.72]);
  addM(head, new THREE.CapsuleGeometry(0.036, 0.09, 8, 14), mBlue, [-0.11, 0.72, -0.05], [-0.25, 0, 0.62], [0.85, 1.0, 0.70]);

  // Big Glossy Pixar/Anime Eyes + Eyelids + 3D Eyelash Rim + Expressive Brows + Soft Rosy Blush
  const eyelids = [];
  const brows = [];
  const eyeMeshes = [];
  const blushes = [];
  for (const side of [-1, 1]) {
    const ep = new THREE.Group();
    ep.position.set(side * 0.172, 0.402, 0.348);
    ep.rotation.y = side * 0.22;
    head.add(ep);

    // Glossy clearcoat eye dome
    const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.116, 32, 24), mEye);
    eyeMesh.scale.set(0.95, 1.08, 0.48);
    eyeMesh.rotation.y = -Math.PI / 2;
    ep.add(eyeMesh);
    eyeMeshes.push(eyeMesh);

    // Sculpted 3D upper eyelash rim for depth from every angle
    addM(ep, new THREE.TorusGeometry(0.112, 0.011, 10, 28, Math.PI * 0.85), mLash, [0, 0.015, 0.028], [0.08, 0, Math.PI * 0.075], [0.96, 1.06, 0.85], false);

    // Upper eyelid (sky-blue plush) for natural blink, wink & happy squint
    const lid = addM(ep, new THREE.SphereGeometry(0.123, 24, 18), mBlue, [0, 0.095, 0.014], [0, 0, 0], [1.04, 0.10, 0.56], false);
    eyelids.push(lid);

    // Cute sculpted Eyebrow
    const brow = addM(head, new THREE.CapsuleGeometry(0.019, 0.105, 8, 14), mNavy, [side * 0.174, 0.555, 0.372], [0, side * 0.2, Math.PI / 2 + side * -0.15], [1, 1, 1], false);
    brows.push(brow);

    // Soft Rosy Pink Blush Patch under each eye
    const blush = addM(head, new THREE.PlaneGeometry(0.155, 0.088), mBlush, [side * 0.245, 0.268, 0.358], [0, side * 0.42, 0], [1, 1, 1], false);
    blushes.push(blush);
  }

  // Sculpted Reference-Accurate Glossy Smiling Beak (snug closed, smooth open!)
  const beakRoot = new THREE.Group();
  beakRoot.position.set(0, 0.286, 0.374);
  head.add(beakRoot);

  // Recessed dark maroon mouth cavity
  const mouthCavity = addM(beakRoot, new THREE.SphereGeometry(0.086, 22, 16), mMouthIn, [0, -0.012, 0.014], [0, 0, 0], [1.18, 0.78, 0.75], false);

  // Smooth sculpted Upper Beak with glossy clearcoat
  const upperBeak = new THREE.Group();
  upperBeak.position.set(0, 0.025, 0.0);
  beakRoot.add(upperBeak);

  addM(upperBeak, new THREE.SphereGeometry(0.132, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.62), mBeak, [0, -0.015, 0.055], [0.22, 0, 0], [1.16, 0.86, 1.38]);
  addM(upperBeak, new THREE.SphereGeometry(0.072, 24, 18), mBeak, [0, -0.026, 0.194], [0.48, 0, 0], [0.95, 0.76, 1.18]);
  // P5: nares (lubang hidung) — dua celah gelap di pangkal paruh atas.
  for (const side of [-1, 1]) {
    addM(upperBeak, new THREE.SphereGeometry(0.009, 10, 8), mMouthIn, [side * 0.032, 0.014, 0.058], [0, 0, 0], [0.8, 0.5, 1.6], false);
  }
  // Subtle dark smile seam rim
  addM(upperBeak, new THREE.TorusGeometry(0.104, 0.007, 10, 28, Math.PI), mLash, [0, -0.022, 0.072], [Math.PI / 2 + 0.12, 0, 0], [1.22, 1.35, 1], false);

  // P5: rictal bristles — bulu kaku di sudut mulut, ciri khas pemangsa.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      addM(
        beakRoot,
        new THREE.CylinderGeometry(0.005, 0.0022, 0.05, 5),
        mLash,
        [side * (0.082 + i * 0.011), -0.024 - i * 0.011, 0.085 - i * 0.019],
        [1.1, 0, side * (0.55 + i * 0.18)],
        [1, 1, 1],
        false
      );
    }
  }

  // Smooth sculpted Lower Beak + glossy coral-pink tongue
  const lowerBeak = new THREE.Group();
  lowerBeak.position.set(0, -0.016, 0.01);
  beakRoot.add(lowerBeak);

  addM(lowerBeak, new THREE.SphereGeometry(0.112, 28, 20, 0, Math.PI * 2, Math.PI * 0.44, Math.PI * 0.56), mBeakLower, [0, 0.006, 0.055], [-0.08, 0, 0], [1.08, 0.78, 1.30]);
  addM(lowerBeak, new THREE.SphereGeometry(0.064, 20, 14), mTongue, [0, -0.010, 0.078], [0.1, 0, 0], [1.12, 0.42, 1.12], false);

  // --- DEDICATED 3D BACKGROUND (.GLB) CONTAINER & LIGHTING ---
  const bgGlbGroup = new THREE.Group();
  bgGlbGroup.visible = false;
  scene.add(bgGlbGroup);
  const bgLight = new THREE.HemisphereLight(K.holoSoft, K.holoGround, 1.0);
  scene.add(bgLight);
  let bgMixer = null;
  let hasBgGlb = false;

  // --- 3D HOLOGRAM FFT CORE (No-3D-Character Mode) ---
  const orbGroup = new THREE.Group();
  orbGroup.position.set(0, 1.08, 0);
  orbGroup.visible = false;
  stagePivot.add(orbGroup);

  const orbCoreMat = new THREE.MeshStandardMaterial({
    color: K.skyBlue, emissive: K.skyBlue, emissiveIntensity: 1.5, roughness: 0.15, wireframe: true,
  });
  const orbCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 2), orbCoreMat);
  orbGroup.add(orbCore);
  const orbInner = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 24, 20),
    new THREE.MeshStandardMaterial({ color: K.cream, emissive: K.blush, emissiveIntensity: 1.1, transparent: true, opacity: 0.82 })
  );
  orbGroup.add(orbInner);

  const orbBars = [];
  const barMat = new THREE.MeshStandardMaterial({ color: K.cloth, emissive: K.cloth, emissiveIntensity: 1.4, roughness: 0.25 });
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
    color: K.skyBlue, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const holoBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 2.55, 32, 1, true), holoBeamMat);
  holoBeam.position.set(0, 1.25, 0);
  holoBeam.visible = false;
  holoFxGroup.add(holoBeam);

  const holoScanMat = new THREE.MeshBasicMaterial({
    color: K.holo, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const holoScanRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.035, 12, 48), holoScanMat);
  holoScanRing.rotation.x = Math.PI / 2;
  holoScanRing.visible = false;
  holoFxGroup.add(holoScanRing);

  // Speaking Sound Aura Rings
  const speakRings = [];
  for (let i = 0; i < 2; i++) {
    const rm = new THREE.MeshBasicMaterial({
      color: i === 0 ? K.skyBlue : K.cloth,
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
      color: K.holo, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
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
      hologram: [K.skyBlue, K.holo, K.white, K.holoDeep],
      happy: [K.cloth, K.heart, K.skyBlue, K.accentYellow],
      celebrate: [K.cloth, K.heart, K.leafGreen, K.blush, K.holoDeep],
      jumping: [K.leafGreen, K.cloth, K.skyBlue, K.accentYellow],
      surprised: [K.accentYellow, K.white, K.holoDeep, K.cloth],
      laughing: [K.blush, K.cloth, K.leafGreen, K.holo],
      wink: [K.heart, K.blush, K.cream, K.cloth],
      thinking: [K.holoDeep, K.holoIndigo, K.holo],
      speak: [K.skyBlue, K.cloth, K.cream],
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
    // Locomotion (area luas: maju, mundur jauh, samping kiri/kanan, berputar 360°, salto!)
    posX: 0.0,
    posZ: 0.0,
    targetX: 0.0,
    targetZ: 0.0,
    walkCycle: 0.0,
    walkTurnYaw: 0.0,
    spinRemaining: 0.0,
    saltoProgress: -1.0, // -1 = inactive, 0..1 = active 360° acrobatic backflip!
    autoWalkEnabled: true,
    autoWalkTimer: 3.2,
    // Non-monotonous expression & eye-glance dynamics
    autoExprTimer: 3.5,
    eyeGlanceX: 0.0,
    eyeGlanceY: 0.0,
    eyeGlanceTimer: 1.6,
    // Playable Mode Game (3rd-person open-world exploration + Journey points!)
    gameMode: false,
    moveInputX: 0.0,
    moveInputZ: 0.0,
    jumpY: 0.0,
    jumpVel: 0.0,
    jumpJumps: 0,
    gameCamYaw: 0.0,
    gamePoints: 0,
    collectedCoins: 0,
    reachedCheckpoints: 0,
    defeatedEnemies: 0,
    keysFound: 0,
    worldLevel: 1, // 1 = Lembah Angkasa, 2 = Kota Kuno Avessia
    avessiaReached: false,
    slashTimer: 0,
    jurusTimer: 0,
    punchTimer: 0,
    punchSide: false,
    kickTimer: 0,
    jurusCd: 0,
    playerHp: 100,
    playerMaxHp: 100,
    playerDead: false,
    hurtFlash: 0,
    snakeIndex: 0,
    snakeSpawnTimer: 5.0,
    activeSnake: null,
    snakesCleared: false,
    battleIntensity: 0,
    battleWasOn: false,
    actionTimer: 0,
    onGameEvent: null,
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

    // Animate 10x Open-World Living Environment (drifting clouds, scrolling waterfall, spinning windmill!)
    if (rockEnvGroup.visible) {
      waterfallTex.offset.y += dt * 0.85;
      wmBlades.rotation.z -= dt * 0.55;
      for (let i = 0; i < cloudsList.length; i++) {
        const c = cloudsList[i];
        c.mesh.position.x += dt * c.spd;
        if (c.mesh.position.x > 55) c.mesh.position.x = -55;
      }
      foamGroup.scale.y = 0.88 + Math.sin(animState.t * 4.5) * 0.14;
    }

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
      animState.aiState === 'SPEAKING' ? K.cloth :
      animState.aiState === 'LISTENING' ? K.skyBlue :
      animState.aiState === 'THINKING' ? K.blush : K.accentBlue;
    ringMat.color.setHex(colHex);
    ringMat.emissive.setHex(colHex);
    orbCoreMat.color.setHex(colHex);
    orbCoreMat.emissive.setHex(colHex);

    // --- AUTONOMOUS NON-MONOTONOUS EXPRESSION & WIDE ARENA ROAMING ---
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

      // Autonomous wide arena roaming (paused when player is exploring in Mode Game!)
      if (animState.autoWalkEnabled && !animState.gameMode) {
        animState.autoWalkTimer -= dt;
        if (animState.autoWalkTimer <= 0) {
          animState.autoWalkTimer = 4.0 + Math.random() * 3.8;
          const roll = Math.random();
          if (roll < 0.12 && animState.saltoProgress < 0) {
            // Playful acrobatic salto!
            animState.saltoProgress = 0.0;
            if (animState.visualFxEnabled) spawnFxBurst('celebrate', 22);
          } else if (roll < 0.24) {
            // Playful 360° spin!
            animState.spinRemaining = Math.PI * 2;
            if (animState.visualFxEnabled) spawnFxBurst('happy', 14);
          } else if (roll < 0.36 && animState.gesture === 'none') {
            // Autonomous cute pose!
            const cutePool = ['cute_shy', 'cute_dance', 'cute_peace'];
            animState.gesture = cutePool[Math.floor(Math.random() * cutePool.length)];
            animState.gestureTimer = 3.0;
          } else if (roll < 0.56) {
            // Walk far back into the 10x wide valley toward the bridge & waterfall
            animState.targetZ = Math.max(-7.6, animState.posZ - (1.6 + Math.random() * 2.2));
            animState.targetX = (Math.random() - 0.5) * 6.5;
          } else if (roll < 0.74) {
            // Walk forward closer to audience
            animState.targetZ = Math.min(2.2, animState.posZ + (1.4 + Math.random() * 1.8));
            animState.targetX = (Math.random() - 0.5) * 4.2;
          } else if (roll < 0.90) {
            // Walk wide sideways left or right across the meadow
            animState.targetX = (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 3.0);
            animState.targetZ = -1.5 + (Math.random() - 0.5) * 4.0;
          } else {
            // Return smoothly to center
            animState.targetX = 0;
            animState.targetZ = 0;
          }
        }
      }
    }

    let dz = 0;
    let moveFactor = 0;

    if (animState.gameMode) {
      // --- PLAYABLE MODE GAME: 3RD-PERSON FREE-ROAM ACROSS 10X 4-ZONE OPEN WORLD! ---
      const inX = animState.playerDead ? 0 : animState.moveInputX;
      const inZ = animState.playerDead ? 0 : animState.moveInputZ;
      const fwdX = -Math.sin(animState.gameCamYaw);
      const fwdZ = -Math.cos(animState.gameCamYaw);
      const rightX = Math.cos(animState.gameCamYaw);
      const rightZ = -Math.sin(animState.gameCamYaw);
      let vx = rightX * inX + fwdX * inZ;
      let vz = rightZ * inX + fwdZ * inZ;
      const mag = Math.hypot(vx, vz);
      if (mag > 0.01) {
        vx /= mag;
        vz /= mag;
        const runSpeed = 6.4;
        const nx = Math.max(-28, Math.min(28, animState.posX + vx * runSpeed * dt));
        const nz = Math.max(-32, Math.min(18, animState.posZ + vz * runSpeed * dt));
        [animState.posX, animState.posZ] = resolveWorldCollision(nx, nz);
        animState.targetX = animState.posX;
        animState.targetZ = animState.posZ;
        moveFactor = 1.0;
        dz = 1;
        animState.walkCycle += dt * 15.8;
        const targetYaw = Math.atan2(vx, vz);
        let diff = targetYaw - animState.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        animState.yaw += diff * Math.min(1, dt * 11);
      }
      animState.walkTurnYaw = lerp(animState.walkTurnYaw, 0, Math.min(1, dt * 10));

      // Jump gravity physics + lompat ganda & glide
      // (GRAVITY 22 / glide 6 dipertahankan sama seperti adventure_player.gd
      // supaya feel web dan Godot tidak berbeda jauh.)
      if (animState.jumpY > 0 || animState.jumpVel !== 0) {
        const g = animState.jumpJumps >= 2 && animState.jumpVel < 0 ? 6.0 : 22.0;
        animState.jumpVel -= g * dt;
        animState.jumpY += animState.jumpVel * dt;
        if (animState.jumpY <= 0) {
          animState.jumpY = 0;
          animState.jumpVel = 0;
          animState.jumpJumps = 0;
        }
      } else {
        animState.jumpJumps = 0;
      }

      // 3rd-person orbit camera smoothly following Inggi!
      const camDist = 6.8;
      const desiredCamX = animState.posX + Math.sin(animState.gameCamYaw) * camDist;
      const desiredCamZ = animState.posZ + Math.cos(animState.gameCamYaw) * camDist;
      const desiredCamY = 2.75 + animState.jumpY * 0.35;
      camera.position.x = lerp(camera.position.x, desiredCamX, Math.min(1, dt * 6.5));
      camera.position.y = lerp(camera.position.y, desiredCamY, Math.min(1, dt * 6.5));
      camera.position.z = lerp(camera.position.z, desiredCamZ, Math.min(1, dt * 6.5));
      camera.lookAt(animState.posX, 1.25 + animState.jumpY * 0.45, animState.posZ);

      // Keep crisp 2048px shadows following Inggi everywhere in the 10x world!
      keyLight.position.set(animState.posX + 4.5, 9.5, animState.posZ + 5.8);
      keyLight.target.position.set(animState.posX, 0.8, animState.posZ);
      keyLight.target.updateMatrixWorld();

      const computeKeys = (pts) => (pts >= 80 ? 3 : pts >= 40 ? 2 : pts >= 10 ? 1 : 0);

      // Animate & collect 24 Golden Star Coins (+10 Poin each!)
      for (let i = 0; i < gameCoins.length; i++) {
        const c = gameCoins[i];
        if (c.collected) continue;
        c.mesh.rotation.y += dt * 2.8;
        c.mesh.position.y = 0.82 + Math.sin(t * 3.4 + c.phase) * 0.16;
        if (Math.hypot(animState.posX - c.x, animState.posZ - c.z) < 1.35) {
          c.collected = true;
          c.mesh.visible = false;
          animState.collectedCoins++;
          animState.gamePoints += 10;
          const prevKeys = animState.keysFound;
          animState.keysFound = Math.max(animState.keysFound, computeKeys(animState.gamePoints));
          animState.expression = 'happy';
          if (animState.visualFxEnabled) spawnFxBurst('happy', 16);
          animState.onGameEvent?.({
            type: 'coin',
            pointsDelta: 10,
            points: animState.gamePoints,
            keysFound: animState.keysFound,
            newKeyUnlocked: animState.keysFound > prevKeys,
            worldLevel: animState.worldLevel,
            collectedCoins: animState.collectedCoins,
            totalCoins: gameCoins.length,
            reachedCount: animState.reachedCheckpoints,
            totalCheckpoints: journeyCheckpoints.length,
            defeatedEnemies: animState.defeatedEnemies,
          });
        }
      }

      // Animate & check 4 Journey Waypoint Beacons (+50 Poin each, World 1!)
      for (let i = 0; i < journeyCheckpoints.length; i++) {
        const cp = journeyCheckpoints[i];
        cp.group.visible = animState.worldLevel === 1;
        if (!cp.group.visible) continue;
        cp.crystal.rotation.y += dt * 2.2;
        cp.crystal.position.y = 1.62 + Math.sin(t * 3.0 + i) * 0.22;
        cp.ring.rotation.z += dt * 1.4;
        cp.beamMat.opacity = cp.reached ? 0.14 : (0.26 + Math.sin(t * 4.0 + i) * 0.08);
        if (!cp.reached && Math.hypot(animState.posX - cp.x, animState.posZ - cp.z) < 2.45) {
          cp.reached = true;
          animState.reachedCheckpoints++;
          animState.gamePoints += 50;
          const prevKeys = animState.keysFound;
          animState.keysFound = Math.max(animState.keysFound, computeKeys(animState.gamePoints));
          cp.beamMat.color.setHex(0x22c55e);
          cp.ringMat.color.setHex(0x22c55e);
          cp.ringMat.emissive.setHex(0x22c55e);
          animState.jumpVel = Math.max(animState.jumpVel, 7.2);
          animState.expression = 'excited';
          if (animState.visualFxEnabled) spawnFxBurst('celebrate', 28);
          animState.onGameEvent?.({
            type: 'checkpoint',
            id: cp.id,
            name: cp.name,
            pointsDelta: 50,
            points: animState.gamePoints,
            keysFound: animState.keysFound,
            newKeyUnlocked: animState.keysFound > prevKeys,
            worldLevel: animState.worldLevel,
            collectedCoins: animState.collectedCoins,
            totalCoins: gameCoins.length,
            reachedCount: animState.reachedCheckpoints,
            totalCheckpoints: journeyCheckpoints.length,
            defeatedEnemies: animState.defeatedEnemies,
            allDone: animState.reachedCheckpoints >= journeyCheckpoints.length,
          });
        }
      }

      // 🐍 Snake ambush wave update (spawn in turn, slither, bite, knockback, die)
      updateSnakes(dt, t);

      // World 1 Portal Dimensi Avessia (appears once 1+ key unlocked, active glow when 3 keys!)
      const showPortal = animState.worldLevel === 1 && animState.keysFound >= 1;
      avessiaPortalGroup.visible = showPortal;
      if (showPortal) {
        portalRing.rotation.z += dt * (animState.keysFound >= 3 ? 1.8 : 0.6);
        portalCoreMat.opacity = animState.keysFound >= 3
          ? (0.58 + Math.sin(t * 5) * 0.16)
          : 0.22;
        if (animState.keysFound >= 3 && Math.hypot(animState.posX - 0, animState.posZ + 12.5) < 2.2) {
          // Enter Lingkungan 2: Kota Avessia!
          animState.worldLevel = 2;
          rockEnvGroup.visible = false;
          avessiaEnvGroup.visible = true;
          scene.fog = new THREE.FogExp2(0x160f2e, 0.011);
          animState.posX = 0; animState.posZ = 6.0;
          animState.targetX = 0; animState.targetZ = 6.0;
          animState.gameCamYaw = 0;
          resetSnakeWave(6.0);
          if (animState.visualFxEnabled) spawnFxBurst('hologram', 28);
          animState.onGameEvent?.({
            type: 'world_change',
            worldLevel: 2,
            points: animState.gamePoints,
            keysFound: animState.keysFound,
          });
        }
      }

      // World 2: Kota Avessia floating crystals & Grand Citadel objective!
      if (animState.worldLevel === 2) {
        for (let i = 0; i < avFloatingCrystals.length; i++) {
          const fc = avFloatingCrystals[i];
          fc.mesh.rotation.y += dt * 1.4;
          fc.mesh.position.y = fc.baseY + Math.sin(t * 2.2 + fc.phase) * 0.35;
        }
        avCoreGem.rotation.y += dt * 1.8;
        avCoreGem.rotation.x += dt * 0.7;
        if (!animState.avessiaReached && Math.hypot(animState.posX - 0, animState.posZ + 26.0) < 3.4) {
          animState.avessiaReached = true;
          animState.gamePoints += 200;
          animState.jumpVel = Math.max(animState.jumpVel, 7.2);
          if (animState.visualFxEnabled) spawnFxBurst('celebrate', 28);
          animState.onGameEvent?.({
            type: 'avessia_complete',
            pointsDelta: 200,
            points: animState.gamePoints,
            keysFound: animState.keysFound,
            worldLevel: 2,
          });
        }
      }

      // Animate Combat, Jurus & Action 3D VFX
      combatFxGroup.position.set(animState.posX, animState.jumpY, animState.posZ);
      if (animState.slashTimer > 0) {
        animState.slashTimer = Math.max(0, animState.slashTimer - dt);
        const p = 1 - animState.slashTimer / 0.32;
        slashMesh.visible = true;
        slashMesh.rotation.z = animState.yaw + p * 2.6;
        slashMesh.scale.setScalar(0.85 + p * 0.9);
        slashMat.opacity = (1 - p) * 0.92;
      } else {
        slashMesh.visible = false;
      }
      if (animState.jurusTimer > 0) {
        animState.jurusTimer = Math.max(0, animState.jurusTimer - dt);
        const p = 1 - animState.jurusTimer / 0.75;
        jurusWave.visible = true;
        jurusWave.scale.setScalar(0.7 + p * 6.2);
        jurusWaveMat.opacity = (1 - p) * 0.95;
        jurusPillar.visible = true;
        jurusPillar.rotation.y += dt * 8.0;
        jurusPillar.scale.set(1 + p * 1.6, 1, 1 + p * 1.6);
        jurusPillarMat.opacity = (1 - p) * 0.65;
      } else {
        jurusWave.visible = false;
        jurusPillar.visible = false;
      }
      if (animState.actionTimer > 0) {
        animState.actionTimer = Math.max(0, animState.actionTimer - dt);
        const p = 1 - animState.actionTimer / 0.55;
        actionPulse.visible = true;
        actionPulse.scale.setScalar(1.0 + p * 7.5);
        actionPulseMat.opacity = (1 - p) * 0.85;
      } else {
        actionPulse.visible = false;
      }
      if (animState.punchTimer > 0) animState.punchTimer = Math.max(0, animState.punchTimer - dt);
      if (animState.kickTimer > 0) animState.kickTimer = Math.max(0, animState.kickTimer - dt);
      if (animState.jurusCd > 0) animState.jurusCd = Math.max(0, animState.jurusCd - dt);
      if (animState.hurtFlash > 0) animState.hurtFlash = Math.max(0, animState.hurtFlash - dt);
    } else {
      // Smooth wide-arena locomotion towards (targetX, targetZ)
      const dx = animState.targetX - animState.posX;
      dz = animState.targetZ - animState.posZ;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.015) {
        const stepSpd = Math.min(dist, dt * 1.95);
        animState.posX += (dx / dist) * stepSpd;
        animState.posZ += (dz / dist) * stepSpd;
        moveFactor = Math.min(1, dist * 2.5);
        animState.walkCycle += dt * (11.0 + moveFactor * 4.2);
        const desiredTurn = Math.atan2(dx, dz) * 0.52;
        animState.walkTurnYaw = lerp(animState.walkTurnYaw, Math.max(-0.92, Math.min(0.92, desiredTurn)), Math.min(1, dt * 7));
      } else {
        animState.walkTurnYaw = lerp(animState.walkTurnYaw, 0, Math.min(1, dt * 6));
      }
      animState.jumpY = lerp(animState.jumpY, 0, Math.min(1, dt * 10));
      animState.jumpVel = 0;

      // Smooth cinematic camera pan/follow across the sunny tropical valley!
      const camTargetX = animState.posX * 0.42;
      const camTargetZ = 6.2 + animState.posZ * 0.45;
      camera.position.x = lerp(camera.position.x, camTargetX, Math.min(1, dt * 2.8));
      camera.position.y = lerp(camera.position.y, 1.56, Math.min(1, dt * 2.8));
      camera.position.z = lerp(camera.position.z, Math.max(-1.0, Math.min(8.5, camTargetZ)), Math.min(1, dt * 2.8));
      camera.lookAt(animState.posX * 0.55, 1.22, animState.posZ * 0.55 - 2.6);

      keyLight.position.set(4.5, 9.5, 5.8);
      keyLight.target.position.set(0, 0.8, 0);
      keyLight.target.updateMatrixWorld();
    }

    // 🎬 DARK CINEMATIC BATTLE LIGHTING: dims sun, red/purple rim, dark fog while a snake attacks
    {
      const bsn = animState.activeSnake;
      const battleTarget = animState.gameMode && ((bsn && bsn.state !== 'hidden' && bsn.state !== 'dying') || animState.playerDead) ? 1 : 0;
      animState.battleIntensity = lerp(animState.battleIntensity, battleTarget, Math.min(1, dt * (battleTarget ? 2.4 : 1.3)));
      if (animState.battleIntensity < 0.002 && !battleTarget) animState.battleIntensity = 0;
      const b = animState.battleIntensity;
      if (b > 0 || animState.battleWasOn) {
        hemiLight.intensity = lerp(0.74, 0.16, b);
        keyLight.intensity = lerp(1.68, 0.72, b);
        keyLight.color.copy(_baseKeyCol).lerp(_battleKeyCol, b);
        fillLight.intensity = lerp(0.45, 0.95, b);
        fillLight.color.copy(_baseFillCol).lerp(_battleFillCol, b);
        rimLight.intensity = lerp(0.65, 1.9, b);
        rimLight.color.copy(_baseRimCol).lerp(_battleRimCol, b);
        renderer.toneMappingExposure = lerp(1.02, 0.8, b);
        scene.environmentIntensity = lerp(0.45, 0.16, b);
        if (scene.fog) {
          const w2 = animState.worldLevel === 2;
          scene.fog.color.setHex(w2 ? 0x160f2e : 0xbde7ff).lerp(_battleFogCol, b * 0.85);
          scene.fog.density = lerp(w2 ? 0.011 : 0.0095, 0.024, b);
        }
        if (bsn && bsn.group.visible) {
          battleLight.position.set(bsn.head.position.x, bsn.head.position.y + 1.2, bsn.head.position.z);
        } else {
          battleLight.position.set(animState.posX, 2.2, animState.posZ);
        }
        battleLight.intensity = b * (3.2 + Math.sin(t * 6) * 0.8 + (animState.hurtFlash > 0 ? 4 : 0));
        animState.battleWasOn = b > 0;
      }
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

    // Acrobatic 360° Salto (Backflip!) physics
    let saltoY = 0;
    let saltoPitch = 0;
    let isSalto = false;
    if (animState.saltoProgress >= 0) {
      isSalto = true;
      animState.saltoProgress += dt / 0.92;
      if (animState.saltoProgress >= 1.0) {
        animState.saltoProgress = -1.0;
        if (animState.visualFxEnabled) spawnFxBurst('jumping', 20);
      } else {
        const p = animState.saltoProgress;
        // High smooth parabolic arc + full 360° backward flip
        saltoY = Math.sin(p * Math.PI) * 1.38;
        const easeFlip = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        saltoPitch = -easeFlip * Math.PI * 2;
      }
    }

    stagePivot.position.set(animState.posX, animState.jumpY, animState.posZ);
    holoFxGroup.position.set(animState.posX, animState.jumpY, animState.posZ);
    stagePivot.rotation.y = lerp(stagePivot.rotation.y, animState.yaw + animState.walkTurnYaw, Math.min(1, dt * 10));
    const s = animState.scale;
    stagePivot.scale.set(animState.mirror ? -s : s, s, s);

    if (pedestalRing.visible) {
      pedestalRing.rotation.z += dt * (animState.aiState === 'SPEAKING' || isSpinning || isSalto ? 1.4 : 0.35);
      const ps = 1 + Math.sin(t * 3.5) * 0.03 + vocal * 0.10 + (isSalto ? 0.18 : 0);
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

    // --- PLAYFUL, CHEERFUL, NON-MONOTONOUS ANIMATION + SALTO + CUTE POSES FOR INGGI! ---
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
      if (moveFactor > 0.02 && !isSalto) {
        bodyY += Math.abs(wSin) * 0.085 * moveFactor;
        tPitch += (dz > 0 ? 0.08 : dz < 0 ? -0.06 : 0.03) * moveFactor;
        tRoll += wSin * 0.09 * moveFactor;
        lsX += wSin * 0.55 * moveFactor;
        rsX -= wSin * 0.55 * moveFactor;
        if (isSpinning) {
          lsZ = -1.35; rsZ = 1.35;
          bodyY += 0.12;
        }
      }

      // Animate Left & Right Legs (tucked during Salto, stepping during walk/dance!)
      const legSwing = isSalto ? -0.85 : wSin * 0.65 * moveFactor;
      const legLiftL = isSalto ? 0.14 : Math.max(0, wSin) * 0.09 * moveFactor;
      const legLiftR = isSalto ? 0.14 : Math.max(0, -wSin) * 0.09 * moveFactor;
      legs[0].rotation.x = lerp(legs[0].rotation.x, legSwing, Math.min(1, dt * 16));
      legs[1].rotation.x = lerp(legs[1].rotation.x, isSalto ? -0.85 : -legSwing, Math.min(1, dt * 16));
      legs[0].position.y = lerp(legs[0].position.y, 0.44 + legLiftL, Math.min(1, dt * 16));
      legs[1].position.y = lerp(legs[1].position.y, 0.44 + legLiftR, Math.min(1, dt * 16));

      if (isSalto) {
        lsX = -0.65; lsZ = -1.75; leX = -0.55;
        rsX = -0.65; rsZ = 1.75; reX = -0.55;
      } else if (animState.gesture === 'welcome' || animState.gesture === 'wave') {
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
      } else if (animState.gesture === 'cute_shy') {
        // Pose Lucu Malu-Malu / Centil: wings tucked near rosy cheeks + cute sway!
        tRoll = Math.sin(t * 4.5) * 0.14;
        tPitch = 0.08;
        bodyY += Math.abs(Math.sin(t * 4.5)) * 0.045;
        lsX = -1.05; lsZ = -0.45; leX = -1.15; leZ = 0.72;
        rsX = -1.05; rsZ = 0.45; reX = -1.15; reZ = -0.72;
      } else if (animState.gesture === 'cute_dance') {
        // Pose Joget Lucu: rhythmic bouncy wiggle + alternating wing flaps!
        const d = Math.sin(t * 8.5);
        bodyY += Math.abs(d) * 0.14;
        tRoll = d * 0.22;
        lsX = -0.45; lsZ = -1.25 + d * 0.55; leX = -0.35;
        rsX = -0.45; rsZ = 1.25 + d * 0.55; reX = -0.35;
      } else if (animState.gesture === 'cute_peace') {
        // Pose Imut Ceria: playful hop + right wing high + head tilt!
        bodyY += Math.abs(Math.sin(t * 6.5)) * 0.10;
        tRoll = -0.16;
        rsX = -0.85; rsZ = 1.68 + Math.sin(t * 11) * 0.16; reX = -0.25;
        lsX = -0.22; lsZ = -0.55; leX = -0.75; leZ = 0.55;
      }

      // 👊🦵 Mode Game combat poses: Pukul (punch), Tendang (kick) & Kalah (knocked out)
      if (animState.gameMode && animState.punchTimer > 0) {
        const pp = 1 - animState.punchTimer / 0.3;
        const ext = pp < 0.45 ? Math.sin((pp / 0.45) * Math.PI * 0.5) : Math.max(0, 1 - (pp - 0.45) / 0.55);
        if (animState.punchSide) {
          rsX = -0.25 - ext * 1.35; rsZ = 0.32 - ext * 0.22; reX = -1.1 + ext * 1.05; reZ = -0.1;
          lsX = -0.85; lsZ = -0.55; leX = -1.2; leZ = 0.6;
        } else {
          lsX = -0.25 - ext * 1.35; lsZ = -0.32 + ext * 0.22; leX = -1.1 + ext * 1.05; leZ = 0.1;
          rsX = -0.85; rsZ = 0.55; reX = -1.2; reZ = -0.6;
        }
        tPitch += ext * 0.14;
        tRoll += (animState.punchSide ? -1 : 1) * ext * 0.12;
      }
      if (animState.gameMode && animState.kickTimer > 0) {
        const kp = 1 - animState.kickTimer / 0.55;
        const kx = Math.sin(kp * Math.PI);
        legs[0].rotation.x = -kx * 1.55;
        legs[0].position.y = 0.44 + kx * 0.12;
        legs[1].rotation.x = lerp(legs[1].rotation.x, kx * 0.22, Math.min(1, dt * 16));
        tPitch -= kx * 0.22;
        bodyY += kx * 0.1;
        if (animState.punchTimer <= 0) { lsX = -0.7; lsZ = -0.9; leX = -0.9; rsX = -0.7; rsZ = 0.9; reX = -0.9; }
      }
      if (animState.gameMode && animState.playerDead) {
        lsX = -0.1; lsZ = -1.3; leX = 0; rsX = -0.1; rsZ = 1.3; reX = 0;
        tPitch = 0.1; tRoll = 0;
        bodyY = -0.05;
      }
      if (animState.gameMode && animState.hurtFlash > 0) {
        tPitch -= animState.hurtFlash * 0.6;
        tRoll += Math.sin(t * 60) * animState.hurtFlash * 0.25;
      }

      bodyRoot.position.y = isSalto ? (bodyY + saltoY) : lerp(bodyRoot.position.y, bodyY, k);
      bodyRoot.rotation.x = isSalto ? saltoPitch : lerp(bodyRoot.rotation.x, 0, Math.min(1, dt * 14));
      bodyRoot.rotation.z = lerp(bodyRoot.rotation.z, animState.gameMode && animState.playerDead ? 1.42 : 0, Math.min(1, dt * 5));
      const stretch = 1 + vocal * 0.065 + (moveFactor > 0.1 ? Math.abs(wSin) * 0.04 : 0) + (isSalto ? 0.08 : 0);
      const squash = 1 / Math.sqrt(stretch);
      bodyRoot.scale.lerp(new THREE.Vector3(squash, stretch, squash), k);

      torso.rotation.x = lerp(torso.rotation.x, tPitch, k);
      torso.rotation.z = lerp(torso.rotation.z, tRoll, k);

      // Lepas delta frame lalu supaya lerp di bawah membaca nilai murni.
      stripLag();

      // P5: ekor ikut bergerak — ekor kaku terbaca sebagai sirip plastik.
      // Delay terhadap pitch/roll badan = secondary motion murah tanpa spring rig.
      tailRoot.rotation.x = lerp(tailRoot.rotation.x, -0.12 - tPitch * 0.55 + Math.sin(t * 2.1) * 0.045, Math.min(1, dt * 7));
      tailRoot.rotation.z = lerp(tailRoot.rotation.z, tRoll * 0.65 + Math.sin(t * 1.7) * 0.05, Math.min(1, dt * 7));
      tailRoot.rotation.y = lerp(tailRoot.rotation.y, animState.eyeGlanceY * 0.25, Math.min(1, dt * 5));

      leftArm.sh.rotation.x = lerp(leftArm.sh.rotation.x, lsX, k);
      leftArm.sh.rotation.z = lerp(leftArm.sh.rotation.z, lsZ, k);
      leftArm.el.rotation.x = lerp(leftArm.el.rotation.x, leX, k);
      leftArm.el.rotation.z = lerp(leftArm.el.rotation.z, leZ, k);
      rightArm.sh.rotation.x = lerp(rightArm.sh.rotation.x, rsX, k);
      rightArm.sh.rotation.z = lerp(rightArm.sh.rotation.z, rsZ, k);
      rightArm.el.rotation.x = lerp(rightArm.el.rotation.x, reX, k);
      rightArm.el.rotation.z = lerp(rightArm.el.rotation.z, reZ, k);

      applyLag(dt);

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
      const clampX = (v) => Math.max(-6.2, Math.min(6.2, v));
      const clampZ = (v) => Math.max(-8.2, Math.min(2.6, v));
      if (dir === 'forward') animState.targetZ = clampZ(animState.targetZ + 1.45);
      else if (dir === 'backward') animState.targetZ = clampZ(animState.targetZ - 1.65);
      else if (dir === 'left') animState.targetX = clampX(animState.targetX - 1.55);
      else if (dir === 'right') animState.targetX = clampX(animState.targetX + 1.55);
      else if (dir === 'center') { animState.targetX = 0; animState.targetZ = 0; animState.yaw = 0; }
      animState.autoWalkTimer = 6.0;
    },
    triggerSpin() {
      animState.spinRemaining += Math.PI * 2;
      if (animState.visualFxEnabled) spawnFxBurst('celebrate', 18);
      animState.autoWalkTimer = 5.0;
    },
    triggerSalto() {
      animState.saltoProgress = 0.0;
      animState.expression = 'excited';
      if (animState.visualFxEnabled) spawnFxBurst('celebrate', 24);
      animState.autoWalkTimer = 5.5;
    },
    setRocksVisible(v) {
      const on = Boolean(v);
      rockEnvGroup.visible = on;
      scene.fog = on ? new THREE.FogExp2(0xbde7ff, 0.0095) : null;
    },
    setAutoWalk(en) { animState.autoWalkEnabled = Boolean(en); },
    setGameMode(on) {
      const active = Boolean(on);
      animState.gameMode = active;
      gameItemsGroup.visible = active;
      if (active) {
        rockEnvGroup.visible = animState.worldLevel === 1;
        avessiaEnvGroup.visible = animState.worldLevel === 2;
        scene.fog = animState.worldLevel === 2
          ? new THREE.FogExp2(0x160f2e, 0.011)
          : new THREE.FogExp2(0xbde7ff, 0.0095);
        animState.standbyBlank = false;
        animState.holoMode = 'solid';
        stagePivot.visible = true;
        animState.aiState = animState.aiState === 'SLEEPING' ? 'LISTENING' : animState.aiState;
        animState.expression = 'excited';
        animState.moveInputX = 0;
        animState.moveInputZ = 0;
        animState.gameCamYaw = 0;
        if (animState.playerDead || animState.playerHp <= 0) {
          animState.playerHp = animState.playerMaxHp;
          animState.playerDead = false;
        }
        if (!animState.activeSnake) animState.snakeSpawnTimer = Math.max(animState.snakeSpawnTimer, 5.0);
        if (animState.visualFxEnabled) spawnFxBurst('celebrate', 22);
      } else {
        animState.moveInputX = 0;
        animState.moveInputZ = 0;
        animState.posX = 0;
        animState.posZ = 0;
        animState.targetX = 0;
        animState.targetZ = 0;
        animState.yaw = 0;
        animState.jumpY = 0;
        animState.jumpVel = 0;
        rockEnvGroup.visible = true;
        avessiaEnvGroup.visible = false;
        scene.fog = new THREE.FogExp2(0xbde7ff, 0.0095);
      }
      animState.onGameEvent?.({
        type: 'mode',
        active,
        points: animState.gamePoints,
        keysFound: animState.keysFound,
        worldLevel: animState.worldLevel,
        collectedCoins: animState.collectedCoins,
        totalCoins: gameCoins.length,
        reachedCount: animState.reachedCheckpoints,
        totalCheckpoints: journeyCheckpoints.length,
      });
    },
    setGameMoveInput(mx, mz) {
      animState.moveInputX = Number(mx) || 0;
      animState.moveInputZ = Number(mz) || 0;
    },
    triggerJump() {
      if (!animState.gameMode || animState.playerDead) return;
      if (animState.jumpY <= 0.02) {
        animState.jumpVel = 8.4;
        animState.jumpJumps = 1;
        if (animState.visualFxEnabled) spawnFxBurst('jumping', 12);
      } else if (animState.jumpJumps < 2) {
        // Lompatan kedua: lebih lemah, lalu turun pelan (glide).
        animState.jumpVel = 8.4 * 0.8;
        animState.jumpJumps = 2;
        if (animState.visualFxEnabled) spawnFxBurst('jumping', 18);
      }
    },
    triggerAttack() {
      // 👊 PUKUL: alternating left/right punch (auto-aims at the attacking snake!)
      if (!animState.gameMode || animState.playerDead) return;
      if (animState.punchTimer > 0.12) return;
      animState.punchTimer = 0.3;
      animState.punchSide = !animState.punchSide;
      animState.slashTimer = 0.18;
      animState.expression = 'excited';
      const sn = animState.activeSnake;
      let hit = false;
      if (sn && (sn.state === 'approaching' || sn.state === 'attacking' || sn.state === 'idle')) {
        const d = Math.hypot(sn.x - animState.posX, sn.z - animState.posZ);
        if (d < 4.5) animState.yaw = Math.atan2(sn.x - animState.posX, sn.z - animState.posZ);
        if (d < 2.5 + sn.def.scale * 0.55) {
          hit = true;
          damageSnake(sn, 1, 5.5, 'punch');
        }
      }
      if (!hit) animState.onGameEvent?.({ type: 'swing', move: 'punch' });
    },
    triggerJurus() {
      // 🦵 JURUS: Pukul + Tendang combo (NO salto) — 2 damage + big knockback
      if (!animState.gameMode || animState.playerDead) return;
      if (animState.jurusCd > 0) return;
      animState.jurusCd = 0.85;
      animState.punchTimer = 0.3;
      animState.punchSide = !animState.punchSide;
      animState.kickTimer = 0.55;
      animState.jurusTimer = 0.6;
      animState.expression = 'excited';
      if (animState.visualFxEnabled) spawnFxBurst('speak', 12);
      const sn = animState.activeSnake;
      let hit = false;
      if (sn && (sn.state === 'approaching' || sn.state === 'attacking' || sn.state === 'idle')) {
        const d = Math.hypot(sn.x - animState.posX, sn.z - animState.posZ);
        if (d < 5) animState.yaw = Math.atan2(sn.x - animState.posX, sn.z - animState.posZ);
        if (d < 3.3 + sn.def.scale * 0.6) {
          hit = true;
          damageSnake(sn, 2, 10, 'kick');
        }
      }
      if (!hit) animState.onGameEvent?.({ type: 'swing', move: 'kick' });
    },
    respawnPlayer() {
      animState.playerHp = animState.playerMaxHp;
      animState.playerDead = false;
      animState.hurtFlash = 0;
      animState.expression = 'happy';
      animState.posX = 0; animState.targetX = 0;
      animState.posZ = animState.worldLevel === 2 ? 6.0 : 0; animState.targetZ = animState.posZ;
      animState.yaw = 0; animState.gameCamYaw = 0;
      animState.jumpY = 0; animState.jumpVel = 0;
      // The snake that beat Inggi slithers away, and will come back for a rematch!
      const sn = animState.activeSnake;
      if (sn) { sn.state = 'hidden'; sn.group.visible = false; sn.hp = sn.def.hp; }
      animState.activeSnake = null;
      animState.snakeSpawnTimer = 4.5;
      if (animState.visualFxEnabled) spawnFxBurst('hologram', 22);
      animState.onGameEvent?.({ type: 'respawn', hp: animState.playerHp, maxHp: animState.playerMaxHp });
    },
    getScreenAnchors() {
      const el = renderer.domElement;
      const rect = el.getBoundingClientRect();
      const proj = (x, y, z) => {
        _anchorV.set(x, y, z).project(camera);
        return {
          x: rect.left + (_anchorV.x * 0.5 + 0.5) * rect.width,
          y: rect.top + (-_anchorV.y * 0.5 + 0.5) * rect.height,
          visible: _anchorV.z > -1 && _anchorV.z < 1,
        };
      };
      const sc = animState.scale || 1;
      const inggi = proj(animState.posX, animState.jumpY + (animState.playerDead ? 1.0 : 2.35 * sc), animState.posZ);
      let snake = null;
      const sn = animState.activeSnake;
      if (sn && sn.group.visible) {
        snake = proj(sn.head.position.x, sn.head.position.y + 0.55 * sn.def.scale + 0.35, sn.head.position.z);
      }
      return { inggi, snake };
    },
    triggerAction() {
      if (!animState.gameMode) return;
      animState.actionTimer = 0.55;
      if (animState.visualFxEnabled) spawnFxBurst('hologram', 18);
      // Magnet nearby coins within 4.5m or enter Avessia Portal if nearby!
      const computeKeys = (pts) => (pts >= 80 ? 3 : pts >= 40 ? 2 : pts >= 10 ? 1 : 0);
      if (animState.worldLevel === 1 && animState.keysFound >= 3 && Math.hypot(animState.posX, animState.posZ + 12.5) < 5.5) {
        this.enterWorld2Avessia();
        return;
      }
      let pulled = 0;
      for (const c of gameCoins) {
        if (c.collected) continue;
        if (Math.hypot(animState.posX - c.x, animState.posZ - c.z) < 4.5) {
          c.collected = true;
          c.mesh.visible = false;
          animState.collectedCoins++;
          animState.gamePoints += 10;
          pulled++;
          const prevKeys = animState.keysFound;
          animState.keysFound = Math.max(animState.keysFound, computeKeys(animState.gamePoints));
          animState.onGameEvent?.({
            type: 'coin',
            pointsDelta: 10,
            points: animState.gamePoints,
            keysFound: animState.keysFound,
            newKeyUnlocked: animState.keysFound > prevKeys,
            worldLevel: animState.worldLevel,
            collectedCoins: animState.collectedCoins,
            totalCoins: gameCoins.length,
          });
        }
      }
      if (pulled === 0) {
        animState.onGameEvent?.({
          type: 'action_scan',
          points: animState.gamePoints,
          keysFound: animState.keysFound,
          worldLevel: animState.worldLevel,
        });
      }
    },
    enterWorld2Avessia() {
      animState.worldLevel = 2;
      rockEnvGroup.visible = false;
      avessiaEnvGroup.visible = true;
      scene.fog = new THREE.FogExp2(0x160f2e, 0.011);
      animState.posX = 0; animState.posZ = 6.0;
      animState.targetX = 0; animState.targetZ = 6.0;
      animState.yaw = 0; animState.gameCamYaw = 0;
      resetSnakeWave(6.0);
      if (animState.visualFxEnabled) spawnFxBurst('hologram', 28);
      animState.onGameEvent?.({
        type: 'world_change',
        worldLevel: 2,
        points: animState.gamePoints,
        keysFound: animState.keysFound,
      });
    },
    returnWorld1() {
      animState.worldLevel = 1;
      rockEnvGroup.visible = true;
      avessiaEnvGroup.visible = false;
      scene.fog = new THREE.FogExp2(0xbde7ff, 0.0095);
      animState.posX = 0; animState.posZ = 0;
      animState.targetX = 0; animState.targetZ = 0;
      animState.yaw = 0; animState.gameCamYaw = 0;
      resetSnakeWave(6.0);
      animState.onGameEvent?.({
        type: 'world_change',
        worldLevel: 1,
        points: animState.gamePoints,
        keysFound: animState.keysFound,
      });
    },
    addGameCamYaw(deltaRad) {
      animState.gameCamYaw += deltaRad;
    },
    resetGameJourney() {
      animState.gamePoints = 0;
      animState.collectedCoins = 0;
      animState.reachedCheckpoints = 0;
      animState.defeatedEnemies = 0;
      animState.keysFound = 0;
      animState.worldLevel = 1;
      animState.avessiaReached = false;
      rockEnvGroup.visible = true;
      avessiaEnvGroup.visible = false;
      scene.fog = new THREE.FogExp2(0xbde7ff, 0.0095);
      animState.posX = 0;
      animState.posZ = 0;
      animState.targetX = 0;
      animState.targetZ = 0;
      animState.yaw = 0;
      animState.gameCamYaw = 0;
      animState.jumpY = 0;
      animState.jumpVel = 0;
      for (const c of gameCoins) {
        c.collected = false;
        c.mesh.visible = true;
      }
      for (const cp of journeyCheckpoints) {
        cp.reached = false;
        cp.beamMat.color.setHex(cp.color);
        cp.ringMat.color.setHex(cp.color);
        cp.ringMat.emissive.setHex(cp.color);
      }
      animState.playerHp = animState.playerMaxHp;
      animState.playerDead = false;
      resetSnakeWave(5.0);
      animState.onGameEvent?.({
        type: 'reset',
        points: 0,
        keysFound: 0,
        worldLevel: 1,
        collectedCoins: 0,
        totalCoins: gameCoins.length,
        reachedCount: 0,
        totalCheckpoints: journeyCheckpoints.length,
      });
    },
    setGameEventHandler(fn) {
      animState.onGameEvent = typeof fn === 'function' ? fn : null;
    },
    getGameState() {
      return {
        active: animState.gameMode,
        points: animState.gamePoints,
        keysFound: animState.keysFound,
        worldLevel: animState.worldLevel,
        avessiaReached: animState.avessiaReached,
        defeatedEnemies: animState.defeatedEnemies,
        collectedCoins: animState.collectedCoins,
        totalCoins: gameCoins.length,
        reachedCount: animState.reachedCheckpoints,
        totalCheckpoints: journeyCheckpoints.length,
        playerHp: animState.playerHp,
        playerMaxHp: animState.playerMaxHp,
        playerDead: animState.playerDead,
        battle: animState.battleIntensity,
        snakesDefeated: animState.snakeIndex,
        totalSnakes: snakes.length,
        activeSnake: animState.activeSnake && animState.activeSnake.state !== 'hidden'
          ? { name: animState.activeSnake.def.name, size: animState.activeSnake.def.size, hp: animState.activeSnake.hp, maxHp: animState.activeSnake.def.hp, state: animState.activeSnake.state }
          : null,
        nextCheckpoint: animState.worldLevel === 2
          ? (animState.avessiaReached ? '👑 Kota Avessia Ditemukan!' : '🏰 Gerbang Inti Kota Avessia')
          : (animState.keysFound >= 3 ? '🌀 Portal Dimensi Avessia (Z -12)' : (journeyCheckpoints.find((c) => !c.reached)?.name || '🌀 Cari Kunci Avessia')),
      };
    },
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
