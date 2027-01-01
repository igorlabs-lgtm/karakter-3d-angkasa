import * as THREE from 'three';

/**
 * Generates a high-craft radial eagle iris + pupil + dual catchlight canvas texture
 * matching the warm dark chestnut brown expressive eye in the model sheet.
 */
function createEyeTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Sclera warm white
  ctx.fillStyle = '#FCF9F4';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Outer iris shadow ring
  const outerGrad = ctx.createRadialGradient(cx, cy, 26, cx, cy, 88);
  outerGrad.addColorStop(0, '#5B2E12');
  outerGrad.addColorStop(0.55, '#35180A');
  outerGrad.addColorStop(0.9, '#1A0B04');
  outerGrad.addColorStop(1, '#120702');
  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  ctx.fillStyle = outerGrad;
  ctx.fill();

  // Warm radial iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2;
    ctx.rotate((Math.PI * 2) / 42);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 72, 26, 0.34)' : 'rgba(90, 44, 15, 0.22)';
    ctx.beginPath();
    ctx.moveTo(28, -2.5);
    ctx.lineTo(74, -4);
    ctx.lineTo(78, 0);
    ctx.lineTo(74, 4);
    ctx.lineTo(28, 2.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Lower warm rim glow inside iris
  const glow = ctx.createRadialGradient(cx, cy + 36, 4, cx, cy + 36, 42);
  glow.addColorStop(0, 'rgba(176, 98, 38, 0.55)');
  glow.addColorStop(1, 'rgba(176, 98, 38, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.fill();

  // Deep pupil
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#090604';
  ctx.fill();

  // Crisp primary catchlight (top-left)
  ctx.beginPath();
  ctx.ellipse(cx - 24, cy - 28, 18, 14, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Secondary micro catchlight (bottom-right)
  ctx.beginPath();
  ctx.arc(cx + 25, cy + 22, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a subtle woven fabric / canvas bump texture.
 */
function createFabricBumpTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const checker = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = checker ? '#929292' : '#707070';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/**
 * Generates a soft feather direction bump texture.
 */
function createFeatherBumpTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(210,210,210,0.45)';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(size * 0.5, y + 6, size, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Generates a subtle beak gradient map (bright orange base to deeper amber tip).
 */
function createBeakTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#FFA018');
  grad.addColorStop(0.55, '#FB8502');
  grad.addColorStop(1, '#C45304');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAngkasaMaterials() {
  const eyeTex = createEyeTexture();
  const fabricBump = createFabricBumpTexture();
  const featherBump = createFeatherBumpTexture();
  const beakTex = createBeakTexture();

  const materials = {
    headFeathers: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F7EDE3'),
      roughness: 0.68,
      metalness: 0.0,
      sheen: 0.65,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#FFF8F0'),
      bumpMap: featherBump,
      bumpScale: 0.008,
    }),
    bodyFeathers: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FDF3E7'),
      roughness: 0.68,
      metalness: 0.0,
      sheen: 0.6,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#FFFFFF'),
      bumpMap: featherBump,
      bumpScale: 0.008,
    }),
    wings: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#884519'),
      roughness: 0.62,
      metalness: 0.0,
      sheen: 0.52,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#BA723A'),
      bumpMap: featherBump,
      bumpScale: 0.014,
    }),
    wingDark: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6C3411'),
      roughness: 0.64,
      metalness: 0.0,
      sheen: 0.45,
      sheenColor: new THREE.Color('#9E5B28'),
      bumpMap: featherBump,
      bumpScale: 0.014,
    }),
    beak: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: beakTex,
      roughness: 0.3,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
    }),
    beakInner: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9E2D18'),
      roughness: 0.55,
    }),
    tongue: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E05946'),
      roughness: 0.45,
    }),
    feet: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FD9705'),
      roughness: 0.44,
      metalness: 0.0,
      clearcoat: 0.14,
    }),
    claws: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2B1A10'),
      roughness: 0.32,
      metalness: 0.08,
    }),
    hoodie: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#84AE2B'),
      roughness: 0.82,
      metalness: 0.0,
      sheen: 0.35,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#B5D962'),
      bumpMap: fabricBump,
      bumpScale: 0.012,
    }),
    hat: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6E7B32'),
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.25,
      sheenColor: new THREE.Color('#95A34E'),
      bumpMap: fabricBump,
      bumpScale: 0.015,
    }),
    suspender: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#466124'),
      roughness: 0.76,
      metalness: 0.0,
      bumpMap: fabricBump,
      bumpScale: 0.01,
    }),
    shorts: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#BD9660'),
      roughness: 0.82,
      metalness: 0.0,
      sheen: 0.2,
      sheenColor: new THREE.Color('#E3C89E'),
      bumpMap: fabricBump,
      bumpScale: 0.014,
    }),
    belt: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#48260D'),
      roughness: 0.4,
      metalness: 0.06,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E5B54F'),
      roughness: 0.28,
      metalness: 0.78,
    }),
    gogglesFrame: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6B3F1D'),
      roughness: 0.38,
      metalness: 0.14,
    }),
    gogglesLens: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#38414E'),
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.86,
      reflectivity: 0.9,
    }),
    eyeBall: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FFFFFF'),
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.05,
    }),
    eyeIris: new THREE.MeshBasicMaterial({
      map: eyeTex,
    }),
    eyelid: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F3E6D8'),
      roughness: 0.66,
      metalness: 0.0,
      sheen: 0.5,
      sheenColor: new THREE.Color('#FFFFFF'),
    }),
    brow: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3B1F0E'),
      roughness: 0.72,
      metalness: 0.0,
    }),
    eyeLash: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#221006'),
      roughness: 0.65,
      metalness: 0.0,
    }),
    accessoryAccent: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E5B54F'),
      roughness: 0.36,
      metalness: 0.25,
    }),
    accessoryLeather: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#734620'),
      roughness: 0.55,
      metalness: 0.05,
    }),
    amuletGlow: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4CF0DC'),
      emissive: new THREE.Color('#28C9B5'),
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.1,
    }),
    furTrim: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F7F4ED'),
      roughness: 0.9,
      sheen: 0.8,
      sheenColor: new THREE.Color('#FFFFFF'),
    }),
    silhouette: new THREE.MeshBasicMaterial({
      color: new THREE.Color('#14171A'),
    }),
  };

  const textures = [eyeTex, fabricBump, featherBump, beakTex];

  return {
    materials,
    dispose() {
      Object.values(materials).forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
