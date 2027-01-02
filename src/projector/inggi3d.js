import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * RTX Ultra Pixar-Style 3D PBR Character Rig for INGGI (Ref: Gemini_Generated_Image_c940063375cab341.jpeg)
 * - Studio HDR PMREM RoomEnvironment + ACESFilmic Tone Mapping + 2048px PCFSoft Shadows
 * - Velvet/Plush Feather Sheen (MeshPhysicalMaterial) + Procedural Feather & Fabric Bump Maps
 * - 512x512 Glossy Clearcoat Eyes, Sculpted Curved Feather Crest, Brass Overall Buttons, Stitched Backpack
 * - Real-time Audio FFT Lip-Sync + Expressive Childlike Gestures + 4-Way Walking + 360° Spin + Hologram FX
 */
export function createInggiProjectorStage(container) {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 80);
  camera.position.set(0, 1.48, 5.15);
  camera.lookAt(0, 0.96, -0.55);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Real HDR Studio Reflection Environment (balanced for rich Pixar/RTX color saturation)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  // Cinematic 3-Point RTX Studio Lighting + Wide 2048px Soft Shadows
  scene.add(new THREE.HemisphereLight(0xdff2ff, 0x1e2c42, 0.42));

  const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.48);
  keyLight.position.set(3.4, 6.2, 4.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -5.8;
  keyLight.shadow.camera.right = 5.8;
  keyLight.shadow.camera.top = 4.8;
  keyLight.shadow.camera.bottom = -2.0;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x9bd8ff, 0.45);
  fillLight.position.set(-4.0, 2.8, 3.0);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x5cc8ff, 1.18);
  rimLight.position.set(-2.4, 3.4, -4.5);
  scene.add(rimLight);

  const warmBackRim = new THREE.DirectionalLight(0xffa458, 0.46);
  warmBackRim.position.set(3.2, 2.2, -4.2);
  scene.add(warmBackRim);

  // --- NATURAL 3D ENVIRONMENT: BROWN & BLACK ROCKS, SHORT GREEN GRASS + LIGHT-BROWN EARTH & LUSH SHADY TREES ---
  const rockEnvGroup = new THREE.Group();
  scene.add(rockEnvGroup);

  function createNaturalRockTextures(variant = 'brown') {
    const cCol = document.createElement('canvas');
    cCol.width = 512; cCol.height = 512;
    const g = cCol.getContext('2d');
    // Natural earthy brown sandstone vs volcanic charcoal-black basalt
    const isDark = variant === 'black';
    g.fillStyle = isDark ? '#272a30' : '#6c513a';
    g.fillRect(0, 0, 512, 512);

    // Layered mineral patches & natural stone strata
    for (let i = 0; i < 460; i++) {
      const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
      const y = (Math.sin(i * 78.233) * 0.5 + 0.5) * 512;
      const r = 10 + (i % 40);
      if (isDark) {
        if (i % 6 === 0) {
          // Subtle warm brown earth streaks inside dark volcanic rock
          g.fillStyle = `rgba(${78 + (i % 26)}, ${60 + (i % 20)}, ${45 + (i % 16)}, 0.30)`;
        } else {
          const v = 24 + (i * 13) % 44;
          g.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.42)`;
        }
      } else {
        if (i % 7 === 0) {
          // Subtle dark mineral pockets inside natural brown rock
          g.fillStyle = `rgba(${42 + (i % 22)}, ${35 + (i % 18)}, ${30 + (i % 16)}, 0.36)`;
        } else {
          const rC = 92 + (i * 17) % 52;
          const gC = 68 + (i * 13) % 38;
          const bC = 48 + (i * 11) % 28;
          g.fillStyle = `rgba(${rC}, ${gC}, ${bC}, 0.38)`;
        }
      }
      g.beginPath();
      g.ellipse(x, y, r * 1.35, r * 0.78, (i % 7) * 0.42, 0, Math.PI * 2);
      g.fill();
    }
    // Fine natural rock cracks & mineral veins
    for (let i = 0; i < 190; i++) {
      const x = (Math.sin(i * 45.164) * 0.5 + 0.5) * 512;
      const y = (Math.sin(i * 93.719) * 0.5 + 0.5) * 512;
      g.strokeStyle = i % 3 === 0 ? 'rgba(15, 14, 14, 0.52)' : (isDark ? 'rgba(120, 126, 136, 0.22)' : 'rgba(182, 148, 114, 0.25)');
      g.lineWidth = 1 + (i % 3);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(i) * 32, y + Math.sin(i * 1.7) * 20);
      g.stroke();
    }
    const mapTex = new THREE.CanvasTexture(cCol);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    mapTex.wrapS = THREE.RepeatWrapping;
    mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(2, 2);

    // High-contrast natural rock bump map
    const cBump = document.createElement('canvas');
    cBump.width = 256; cBump.height = 256;
    const gb = cBump.getContext('2d');
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = (Math.sin(i * 19.31) * 0.5 + 0.5) * 256;
      const y = (Math.sin(i * 63.77) * 0.5 + 0.5) * 256;
      const r = 3 + (i % 18);
      const shade = i % 2 === 0 ? 195 : 48;
      gb.fillStyle = `rgba(${shade},${shade},${shade},0.42)`;
      gb.beginPath();
      gb.arc(x, y, r, 0, Math.PI * 2);
      gb.fill();
    }
    const bumpTex = new THREE.CanvasTexture(cBump);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(3, 3);
    return { mapTex, bumpTex };
  }

  // Procedural Short Green Grass + Light-Brown Natural Soil Floor Texture
  function createGrassEarthTextures() {
    const cCol = document.createElement('canvas');
    cCol.width = 512; cCol.height = 512;
    const g = cCol.getContext('2d');

    // Base lush short green meadow
    g.fillStyle = '#47823a';
    g.fillRect(0, 0, 512, 512);

    // Organic light-brown soil clearing & natural dirt patches
    const soilGrad = g.createRadialGradient(256, 286, 24, 256, 275, 195);
    soilGrad.addColorStop(0, 'rgba(174, 134, 92, 0.96)');
    soilGrad.addColorStop(0.55, 'rgba(156, 118, 78, 0.78)');
    soilGrad.addColorStop(0.82, 'rgba(120, 108, 66, 0.35)');
    soilGrad.addColorStop(1, 'rgba(71, 130, 58, 0)');
    g.fillStyle = soilGrad;
    g.fillRect(0, 0, 512, 512);

    // Scattered light-brown dirt mottling & varied green grass patches
    for (let i = 0; i < 650; i++) {
      const x = (Math.sin(i * 15.731) * 0.5 + 0.5) * 512;
      const y = (Math.sin(i * 67.129) * 0.5 + 0.5) * 512;
      const distCenter = Math.hypot(x - 256, y - 280);
      const r = 6 + (i % 24);
      if (distCenter < 145 && i % 3 !== 0) {
        // Light brown soil grain & pebbles
        const rC = 148 + (i % 40);
        const gC = 112 + (i % 32);
        const bC = 76 + (i % 24);
        g.fillStyle = `rgba(${rC}, ${gC}, ${bC}, 0.32)`;
      } else {
        // Short green grass patches
        const gC = 108 + (i % 56);
        g.fillStyle = `rgba(${56 + (i % 34)}, ${gC}, ${42 + (i % 22)}, 0.34)`;
      }
      g.beginPath();
      g.ellipse(x, y, r, r * 0.75, (i % 5) * 0.6, 0, Math.PI * 2);
      g.fill();
    }

    // Fine short grass blade strokes across the green zones
    for (let i = 0; i < 1600; i++) {
      const x = (Math.sin(i * 31.415) * 0.5 + 0.5) * 512;
      const y = (Math.sin(i * 91.113) * 0.5 + 0.5) * 512;
      const distCenter = Math.hypot(x - 256, y - 280);
      if (distCenter < 105 && i % 4 !== 0) continue;
      g.strokeStyle = i % 2 === 0 ? 'rgba(104, 178, 76, 0.55)' : 'rgba(54, 110, 44, 0.55)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (i % 5) - 2, y - 6 - (i % 6));
      g.stroke();
    }

    const mapTex = new THREE.CanvasTexture(cCol);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    mapTex.anisotropy = 8;

    // Ground bump map
    const cBump = document.createElement('canvas');
    cBump.width = 256; cBump.height = 256;
    const gb = cBump.getContext('2d');
    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      const x = (Math.sin(i * 23.17) * 0.5 + 0.5) * 256;
      const y = (Math.sin(i * 81.43) * 0.5 + 0.5) * 256;
      gb.fillStyle = i % 2 === 0 ? 'rgba(175,175,175,0.45)' : 'rgba(70,70,70,0.45)';
      gb.fillRect(x, y, 2, 4);
    }
    const bumpTex = new THREE.CanvasTexture(cBump);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(4, 4);
    return { mapTex, bumpTex };
  }

  // Natural Tree Bark Texture
  function createBarkTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#5a3d28';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 180; i++) {
      const x = (i * 17) % 256;
      const w = 3 + (i % 7);
      g.fillStyle = i % 2 === 0 ? 'rgba(42, 26, 15, 0.55)' : 'rgba(112, 79, 52, 0.35)';
      g.fillRect(x, 0, w, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 3);
    return tex;
  }

  const rockTexBrown = createNaturalRockTextures('brown');
  const rockTexBlack = createNaturalRockTextures('black');
  const grassEarthTex = createGrassEarthTextures();
  const barkTex = createBarkTexture();

  const mRockBrown = new THREE.MeshPhysicalMaterial({
    map: rockTexBrown.mapTex,
    bumpMap: rockTexBrown.bumpTex,
    bumpScale: 0.072,
    roughness: 0.88,
    metalness: 0.04,
    clearcoat: 0.06,
    clearcoatRoughness: 0.78,
  });
  const mRockBlack = new THREE.MeshPhysicalMaterial({
    map: rockTexBlack.mapTex,
    bumpMap: rockTexBlack.bumpTex,
    bumpScale: 0.078,
    roughness: 0.82,
    metalness: 0.08,
    clearcoat: 0.12,
    clearcoatRoughness: 0.65,
  });
  const mBark = new THREE.MeshStandardMaterial({
    map: barkTex,
    bumpMap: barkTex,
    bumpScale: 0.055,
    roughness: 0.92,
    metalness: 0.02,
  });
  const mLeafDeep = new THREE.MeshPhysicalMaterial({
    color: 0x2d6a2e,
    roughness: 0.72,
    sheen: 0.45,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0x7ac766),
    bumpMap: rockTexBrown.bumpTex,
    bumpScale: 0.025,
  });
  const mLeafMid = new THREE.MeshPhysicalMaterial({
    color: 0x3e893b,
    roughness: 0.68,
    sheen: 0.50,
    sheenRoughness: 0.60,
    sheenColor: new THREE.Color(0x9ce07e),
    bumpMap: rockTexBrown.bumpTex,
    bumpScale: 0.025,
  });
  const mLeafSun = new THREE.MeshPhysicalMaterial({
    color: 0x56a848,
    roughness: 0.64,
    sheen: 0.55,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xc5f298),
    bumpMap: rockTexBrown.bumpTex,
    bumpScale: 0.020,
  });

  // Sculpted organic vertex-displaced 3D rock generator (natural brown & volcanic black!)
  function createNaturalRockMesh(radius, seed, scaleVec, isBlack = false) {
    const geo = new THREE.IcosahedronGeometry(radius, 3);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const nx = v.x / radius;
      const ny = v.y / radius;
      const nz = v.z / radius;
      const n1 = Math.sin(nx * 2.4 + seed) * Math.cos(ny * 2.7 - seed * 0.7) * Math.sin(nz * 2.2 + seed * 1.3);
      const n2 = Math.sin(nx * 5.3 - seed * 1.4) * Math.sin(ny * 4.8 + seed) * 0.45;
      const n3 = Math.cos((nx + nz) * 7.1 + seed * 2.1) * 0.22;
      const disp = 1 + n1 * 0.24 + n2 * 0.14 + n3 * 0.08;
      v.multiplyScalar(disp);
      if (v.y < -radius * 0.42) v.y = -radius * 0.42 + (v.y + radius * 0.42) * 0.28;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, isBlack ? mRockBlack : mRockBrown);
    mesh.scale.set(...scaleVec);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Lush Shady Tree Builder (pohon rindang & rimbun di area belakang!)
  function createLushTree(scale = 1.0, seed = 1.0) {
    const tree = new THREE.Group();
    // Main trunk + flared roots
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 14), mBark);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // 3 sturdy branches reaching into the lush canopy
    const branches = [
      { pos: [-0.28, 1.95, 0.06], rot: [0.1, 0, 0.58], len: 1.05 },
      { pos: [0.30, 2.02, -0.08], rot: [-0.12, 0, -0.55], len: 1.08 },
      { pos: [0.02, 2.10, 0.24], rot: [0.48, 0, 0.06], len: 0.92 },
    ];
    for (const br of branches) {
      const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.12, br.len, 10), mBark);
      bm.position.set(...br.pos);
      bm.rotation.set(...br.rot);
      bm.castShadow = true;
      tree.add(bm);
    }

    // Multi-layered dense leafy canopy (14 organic clusters for rich shady volume!)
    const leafMats = [mLeafDeep, mLeafMid, mLeafSun];
    const canopyClusters = [
      [0, 2.95, 0, 1.05, 1],
      [-0.85, 2.55, 0.22, 0.86, 0],
      [0.88, 2.60, 0.15, 0.88, 1],
      [-0.45, 2.75, -0.68, 0.82, 0],
      [0.52, 2.78, -0.62, 0.84, 0],
      [0.05, 2.58, 0.78, 0.80, 1],
      [-0.78, 2.98, -0.25, 0.76, 1],
      [0.75, 3.02, -0.18, 0.78, 2],
      [-0.32, 3.38, 0.18, 0.74, 2],
      [0.36, 3.42, -0.12, 0.72, 2],
      [0, 3.65, 0.05, 0.68, 2],
      [-1.18, 2.35, -0.15, 0.66, 0],
      [1.18, 2.38, -0.10, 0.68, 1],
      [0.0, 2.32, -0.88, 0.72, 0],
    ];
    canopyClusters.forEach(([cx, cy, cz, cr, mIdx], idx) => {
      const geo = new THREE.IcosahedronGeometry(cr, 2);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const bump = 1 + Math.sin(v.x * 4.5 + seed + idx) * Math.cos(v.y * 4.2 + idx) * 0.16;
        v.multiplyScalar(bump);
        pos.setXYZ(i, v.x, v.y * 0.82, v.z);
      }
      geo.computeVertexNormals();
      const foliage = new THREE.Mesh(geo, leafMats[mIdx]);
      foliage.position.set(cx, cy, cz);
      foliage.castShadow = true;
      foliage.receiveShadow = true;
      tree.add(foliage);
    });

    tree.scale.setScalar(scale);
    return tree;
  }

  // Short Green Grass + Light-Brown Earth Floor with soft radial fade into projector background
  const floorAlphaCanvas = document.createElement('canvas');
  floorAlphaCanvas.width = 256; floorAlphaCanvas.height = 256;
  const fg = floorAlphaCanvas.getContext('2d');
  const fGrad = fg.createRadialGradient(128, 128, 48, 128, 128, 126);
  fGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
  fGrad.addColorStop(0.72, 'rgba(255,255,255,0.72)');
  fGrad.addColorStop(1, 'rgba(255,255,255,0)');
  fg.fillStyle = fGrad;
  fg.fillRect(0, 0, 256, 256);
  const floorAlphaTex = new THREE.CanvasTexture(floorAlphaCanvas);

  const rockGround = new THREE.Mesh(
    new THREE.CircleGeometry(7.6, 64),
    new THREE.MeshStandardMaterial({
      map: grassEarthTex.mapTex,
      bumpMap: grassEarthTex.bumpTex,
      bumpScale: 0.032,
      alphaMap: floorAlphaTex,
      transparent: true,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  rockGround.rotation.x = -Math.PI / 2;
  rockGround.position.set(0, -0.004, -1.2);
  rockGround.receiveShadow = true;
  rockEnvGroup.add(rockGround);

  // 220 Real 3D Short Green Grass Blades (InstancedMesh for ultra-fast RTX rendering!)
  const bladeGeo = new THREE.ConeGeometry(0.024, 0.17, 4);
  bladeGeo.translate(0, 0.085, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x57a646,
    roughness: 0.72,
    metalness: 0.0,
  });
  const grassCount = 240;
  const grassInst = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  grassInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const bladeCol = new THREE.Color();
  let placedBlades = 0;
  for (let i = 0; i < 420 && placedBlades < grassCount; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const radius = 1.45 + ((i * 0.618033) % 1) * 4.4;
    const gx = Math.cos(angle) * radius * 1.15;
    const gz = -1.2 + Math.sin(angle) * radius * 0.92;
    // Keep center dirt path open where Inggi stands
    if (Math.hypot(gx, gz) < 1.35 || gz > 1.8) continue;
    dummy.position.set(gx, 0, gz);
    dummy.rotation.set((Math.sin(i * 7.3) * 0.25), angle, (Math.cos(i * 5.1) * 0.25));
    const hs = 0.65 + (i % 7) * 0.11;
    dummy.scale.set(0.85 + (i % 4) * 0.15, hs, 0.85);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedBlades, dummy.matrix);
    bladeCol.setHSL(0.28 + (i % 5) * 0.015, 0.48 + (i % 3) * 0.08, 0.36 + (i % 4) * 0.05);
    grassInst.setColorAt(placedBlades, bladeCol);
    placedBlades++;
  }
  grassInst.count = placedBlades;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  rockEnvGroup.add(grassInst);

  // Scenic Natural Brown & Black 3D Rock Formations framing the wide arena
  const rockPlacements = [
    // Deep background brown & volcanic black cliff boulders
    { r: 1.05, seed: 1.2, pos: [-3.5, 0.42, -4.4], rot: [0.1, 0.6, 0], scl: [1.45, 0.95, 1.1], black: false },
    { r: 1.22, seed: 2.7, pos: [-1.5, 0.52, -5.0], rot: [0, 1.2, 0.08], scl: [1.52, 1.05, 1.05], black: true },
    { r: 1.14, seed: 4.1, pos: [1.6, 0.48, -4.9], rot: [0.05, 2.3, -0.06], scl: [1.48, 0.98, 1.1], black: false },
    { r: 1.08, seed: 5.8, pos: [3.6, 0.44, -4.3], rot: [0, 0.4, 0], scl: [1.38, 0.92, 1.15], black: true },
    // Midground flanking brown & black boulders (left & right framing depth)
    { r: 0.68, seed: 7.3, pos: [-3.5, 0.22, -2.1], rot: [0.1, 1.8, 0], scl: [1.25, 0.72, 1.05], black: true },
    { r: 0.64, seed: 8.9, pos: [3.5, 0.20, -2.2], rot: [0, 2.6, 0.05], scl: [1.3, 0.68, 1.0], black: false },
    { r: 0.46, seed: 10.4, pos: [-2.8, 0.14, -3.3], rot: [0, 0.9, 0], scl: [1.2, 0.62, 0.95], black: false },
    { r: 0.50, seed: 11.7, pos: [2.7, 0.15, -3.4], rot: [0.06, 1.4, 0], scl: [1.18, 0.65, 1.0], black: true },
    // Foreground subtle accent stones & flat stepping rocks
    { r: 0.34, seed: 13.2, pos: [-3.1, 0.08, 0.35], rot: [0, 0.5, 0], scl: [1.25, 0.48, 0.95], black: false },
    { r: 0.32, seed: 15.1, pos: [3.15, 0.08, 0.25], rot: [0, 2.1, 0], scl: [1.2, 0.46, 1.0], black: true },
    { r: 0.22, seed: 17.6, pos: [-2.35, 0.05, -0.8], rot: [0, 1.1, 0], scl: [1.3, 0.38, 1.1], black: true },
    { r: 0.24, seed: 19.3, pos: [2.45, 0.05, -1.1], rot: [0, 2.8, 0], scl: [1.25, 0.40, 1.05], black: false },
    { r: 0.18, seed: 21.8, pos: [-1.1, 0.03, -2.9], rot: [0, 0.3, 0], scl: [1.4, 0.30, 1.2], black: false },
    { r: 0.20, seed: 24.2, pos: [1.25, 0.03, -2.7], rot: [0, 1.9, 0], scl: [1.35, 0.32, 1.1], black: true },
  ];
  for (const rp of rockPlacements) {
    const rk = createNaturalRockMesh(rp.r, rp.seed, rp.scl, rp.black);
    rk.position.set(...rp.pos);
    rk.rotation.set(...rp.rot);
    rockEnvGroup.add(rk);
  }

  // Lush Shady Forest Trees along the background perimeter (pohon rindang & rimbun!)
  const treePlacements = [
    { pos: [-4.6, 0, -4.9], rotY: 0.4, scale: 1.28, seed: 1.1 },
    { pos: [-2.4, 0, -6.1], rotY: 1.8, scale: 1.42, seed: 2.6 },
    { pos: [0.2, 0, -6.6], rotY: 3.1, scale: 1.50, seed: 4.3 },
    { pos: [2.7, 0, -5.9], rotY: 0.9, scale: 1.38, seed: 5.9 },
    { pos: [4.8, 0, -4.8], rotY: 2.4, scale: 1.24, seed: 7.4 },
  ];
  for (const tp of treePlacements) {
    const tr = createLushTree(tp.scale, tp.seed);
    tr.position.set(...tp.pos);
    tr.rotation.y = tp.rotY;
    rockEnvGroup.add(tr);
  }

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
    color: 0x56b9e8,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.78,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xbcecff),
    bumpMap: featherBump,
    bumpScale: 0.008,
  });
  const mGreen = new THREE.MeshPhysicalMaterial({
    color: 0x5fc058,
    roughness: 0.58,
    metalness: 0.0,
    sheen: 0.75,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(0xb8f5a8),
    bumpMap: featherBump,
    bumpScale: 0.010,
  });
  const mGreenDark = new THREE.MeshPhysicalMaterial({
    color: 0x439c3e,
    roughness: 0.60,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0x9be28e),
    bumpMap: featherBump,
    bumpScale: 0.010,
  });
  const mOrangeFabric = new THREE.MeshPhysicalMaterial({
    color: 0xf6922b,
    roughness: 0.74,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xffcfa0),
    bumpMap: fabricBump,
    bumpScale: 0.009,
  });
  const mOrangePocket = new THREE.MeshPhysicalMaterial({
    color: 0xe27d1c,
    roughness: 0.78,
    metalness: 0.0,
    bumpMap: fabricBump,
    bumpScale: 0.011,
  });
  const mBeak = new THREE.MeshPhysicalMaterial({
    color: 0xf89b2d,
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
  });
  const mBeakLower = new THREE.MeshPhysicalMaterial({
    color: 0xde7a18,
    roughness: 0.32,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  });
  const mRed = new THREE.MeshPhysicalMaterial({
    color: 0xdf423b,
    roughness: 0.65,
    metalness: 0.0,
    sheen: 0.32,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xff9b96),
    bumpMap: fabricBump,
    bumpScale: 0.010,
  });
  const mRedDark = new THREE.MeshPhysicalMaterial({
    color: 0xb92f29,
    roughness: 0.72,
    metalness: 0.0,
    bumpMap: fabricBump,
    bumpScale: 0.010,
  });
  const mNavy = new THREE.MeshPhysicalMaterial({
    color: 0x254572,
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.40,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x648cc4),
    bumpMap: fabricBump,
    bumpScale: 0.012,
  });
  const mCream = new THREE.MeshPhysicalMaterial({
    color: 0xfff8ef,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.65,
    bumpMap: fabricBump,
    bumpScale: 0.006,
  });
  const mBrass = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    roughness: 0.22,
    metalness: 0.85,
  });
  const mSilver = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.20,
    metalness: 0.88,
  });
  const mMouthIn = new THREE.MeshStandardMaterial({ color: 0x5c141c, roughness: 0.85 });
  const mTongue = new THREE.MeshPhysicalMaterial({
    color: 0xf46c7e,
    roughness: 0.28,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });
  const mLash = new THREE.MeshStandardMaterial({ color: 0x121926, roughness: 0.45 });
  const mClaw = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.38 });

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
    tex.anisotropy = 8;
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
    // 3 sculpted orange toes + subtle claws (matching Foot Detail in reference!)
    for (const deg of [-28, 0, 28]) {
      const r = (deg * Math.PI) / 180;
      const toeLen = deg === 0 ? 0.145 : 0.125;
      addM(leg, new THREE.CapsuleGeometry(0.038, toeLen, 10, 16), mBeak, [Math.sin(r) * 0.085, -0.39, Math.cos(r) * 0.105], [Math.PI / 2, r, 0], [1, 1, 0.75]);
      addM(leg, new THREE.ConeGeometry(0.022, 0.045, 12), mClaw, [Math.sin(r) * 0.145, -0.398, Math.cos(r) * 0.205], [Math.PI / 2 + 0.18, r, 0]);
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
  const mHeart3D = new THREE.MeshPhysicalMaterial({ color: 0xdf423b, roughness: 0.25, clearcoat: 0.65, clearcoatRoughness: 0.15 });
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
    // Feathered hand + 4 tapered primary finger feathers + cute thumb
    const hand = new THREE.Group();
    hand.position.set(0, -0.24, 0.03);
    el.add(hand);
    for (let f = 0; f < 4; f++) {
      addM(
        hand,
        new THREE.CapsuleGeometry(0.031, 0.135 - Math.abs(f - 1.5) * 0.015, 10, 14),
        f >= 2 ? mGreenDark : mGreen,
        [side * (f - 1.5) * 0.036, -0.09, 0.015],
        [-0.10, 0, side * (f - 1.5) * -0.18],
        [0.76, 1, 0.72]
      );
    }
    addM(hand, new THREE.CapsuleGeometry(0.031, 0.10, 10, 14), mGreen, [-side * 0.074, -0.03, 0.035], [0, 0, side * 0.74], [0.82, 1, 0.82]);

    return { sh, el, hand };
  };
  const leftArm = buildGreenWingArm(-1);
  const rightArm = buildGreenWingArm(1);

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
  // Subtle dark smile seam rim
  addM(upperBeak, new THREE.TorusGeometry(0.104, 0.007, 10, 28, Math.PI), mLash, [0, -0.022, 0.072], [Math.PI / 2 + 0.12, 0, 0], [1.22, 1.35, 1], false);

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

      // Autonomous wide arena roaming (maju, mundur jauh ke belakang, kiri/kanan luas, spin, salto, pose lucu!)
      if (animState.autoWalkEnabled) {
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
            // Walk far back into the rocky depth
            animState.targetZ = Math.max(-3.1, animState.posZ - (0.8 + Math.random() * 1.1));
            animState.targetX = (Math.random() - 0.5) * 2.8;
          } else if (roll < 0.74) {
            // Walk forward closer to audience
            animState.targetZ = Math.min(1.05, animState.posZ + (0.7 + Math.random() * 0.9));
            animState.targetX = (Math.random() - 0.5) * 2.0;
          } else if (roll < 0.90) {
            // Walk wide sideways left or right
            animState.targetX = (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 1.25);
            animState.targetZ = -0.3 + (Math.random() - 0.5) * 1.6;
          } else {
            // Return smoothly to center
            animState.targetX = 0;
            animState.targetZ = 0;
          }
        }
      }
    }

    // Smooth wide-arena locomotion towards (targetX, targetZ)
    const dx = animState.targetX - animState.posX;
    const dz = animState.targetZ - animState.posZ;
    const dist = Math.hypot(dx, dz);
    let moveFactor = 0;
    if (dist > 0.015) {
      const stepSpd = Math.min(dist, dt * 1.45);
      animState.posX += (dx / dist) * stepSpd;
      animState.posZ += (dz / dist) * stepSpd;
      moveFactor = Math.min(1, dist * 3.0);
      animState.walkCycle += dt * (10.5 + moveFactor * 4.0);
      // Turn gently toward walking direction
      const desiredTurn = Math.atan2(dx, dz) * 0.48;
      animState.walkTurnYaw = lerp(animState.walkTurnYaw, Math.max(-0.85, Math.min(0.85, desiredTurn)), Math.min(1, dt * 7));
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

    stagePivot.position.x = animState.posX;
    stagePivot.position.z = animState.posZ;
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

      bodyRoot.position.y = isSalto ? (bodyY + saltoY) : lerp(bodyRoot.position.y, bodyY, k);
      bodyRoot.rotation.x = isSalto ? saltoPitch : lerp(bodyRoot.rotation.x, 0, Math.min(1, dt * 14));
      const stretch = 1 + vocal * 0.065 + (moveFactor > 0.1 ? Math.abs(wSin) * 0.04 : 0) + (isSalto ? 0.08 : 0);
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
      const clampX = (v) => Math.max(-2.6, Math.min(2.6, v));
      const clampZ = (v) => Math.max(-3.4, Math.min(1.25, v));
      if (dir === 'forward') animState.targetZ = clampZ(animState.targetZ + 0.72);
      else if (dir === 'backward') animState.targetZ = clampZ(animState.targetZ - 0.85);
      else if (dir === 'left') animState.targetX = clampX(animState.targetX - 0.78);
      else if (dir === 'right') animState.targetX = clampX(animState.targetX + 0.78);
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
      rockEnvGroup.visible = Boolean(v);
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
