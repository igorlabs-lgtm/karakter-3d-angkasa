import * as THREE from 'three';

/**
 * Helper to create crisp canvas sprite labels for the 2.4 HU Proportion Guide.
 */
function makeLabelSprite(text, bgColor = 'rgba(31,36,29,0.82)', textColor = '#F7EDE3') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 40, 10);
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.95, 0.21, 1);
  return sprite;
}

/**
 * Builds the 2.4 HU Proportion Guide overlay (vertical ruler, height lines, wingspan markers).
 */
export function createProportionGuide() {
  const group = new THREE.Group();
  group.name = 'Proportion_Guide';

  const lineMat = new THREE.LineBasicMaterial({ color: 0xe5b54f, transparent: true, opacity: 0.85, depthTest: false });
  const levels = [
    { y: 0.0, label: '0.00 HU Ground' },
    { y: 0.45, label: '0.45 HU Legs' },
    { y: 1.4, label: '1.40 HU Torso' },
    { y: 2.4, label: '2.40 HU Head+Cap' },
  ];

  levels.forEach(({ y, label }) => {
    const pts = [new THREE.Vector3(-0.92, y, 0), new THREE.Vector3(0.92, y, 0)];
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
    group.add(line);

    const sprite = makeLabelSprite(label);
    sprite.scale.set(0.84, 0.185, 1);
    sprite.position.set(1.24, y, 0);
    group.add(sprite);
  });

  // Vertical ruler line on left
  const rulerPts = [new THREE.Vector3(-0.92, 0, 0), new THREE.Vector3(-0.92, 2.4, 0)];
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(rulerPts), lineMat));

  // Wingspan indicator at chest height
  const spanMat = new THREE.LineDashedMaterial({ color: 0x63d3d8, dashSize: 0.08, gapSize: 0.05, depthTest: false });
  const spanGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-1.35, 1.15, 0),
    new THREE.Vector3(1.35, 1.15, 0),
  ]);
  const spanLine = new THREE.Line(spanGeo, spanMat);
  spanLine.computeLineDistances();
  group.add(spanLine);

  const spanSprite = makeLabelSprite('2.80 HU Wingspan', 'rgba(26,64,68,0.86)', '#E6FCFA');
  spanSprite.scale.set(0.88, 0.19, 1);
  spanSprite.position.set(-1.12, 1.38, 0);
  group.add(spanSprite);

  group.visible = false;
  return group;
}

/**
 * Builds the 3D Rig Hierarchy Gizmo synced to live bone pivots.
 */
export function createRigOverlay() {
  const group = new THREE.Group();
  group.name = 'Rig_Gizmo';

  const jointNames = [
    'root', 'hips', 'chest', 'head', 'beak', 'tail',
    'wingL', 'wingR', 'legL', 'kneeL', 'ankleL', 'legR', 'kneeR', 'ankleR',
  ];
  const nodeGeo = new THREE.SphereGeometry(0.048, 10, 8);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0x4cf0dc, depthTest: false });
  const nodes = {};

  jointNames.forEach((name) => {
    const m = new THREE.Mesh(nodeGeo, nodeMat);
    m.renderOrder = 20;
    group.add(m);
    nodes[name] = m;
  });

  const bonePairs = [
    ['root', 'hips'],
    ['hips', 'chest'],
    ['chest', 'head'],
    ['head', 'beak'],
    ['hips', 'tail'],
    ['chest', 'wingL'],
    ['chest', 'wingR'],
    ['hips', 'legL'],
    ['legL', 'kneeL'],
    ['kneeL', 'ankleL'],
    ['hips', 'legR'],
    ['legR', 'kneeR'],
    ['kneeR', 'ankleR'],
  ];
  const boneMat = new THREE.LineBasicMaterial({ color: 0x4cf0dc, depthTest: false });
  const bones = bonePairs.map(([a, b]) => {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const line = new THREE.Line(geo, boneMat);
    line.renderOrder = 19;
    group.add(line);
    return { a, b, line };
  });

  const tmp = new THREE.Vector3();

  group.visible = false;
  return {
    group,
    update(rig) {
      if (!group.visible) return;
      rig.root.getWorldPosition(nodes.root.position);
      rig.hips.getWorldPosition(nodes.hips.position);
      rig.chest.getWorldPosition(nodes.chest.position);
      rig.headPivot.getWorldPosition(nodes.head.position);
      rig.lowerJawPivot.getWorldPosition(nodes.beak.position);
      rig.tailPivot.getWorldPosition(nodes.tail.position);
      rig.wingPivots.left.forePivot.getWorldPosition(nodes.wingL.position);
      rig.wingPivots.right.forePivot.getWorldPosition(nodes.wingR.position);
      rig.legPivots.left.getWorldPosition(tmp);
      nodes.legL.position.copy(tmp);
      if (rig.legPivots.left.kneePivot) {
        rig.legPivots.left.kneePivot.getWorldPosition(nodes.kneeL.position);
        rig.legPivots.left.anklePivot.getWorldPosition(nodes.ankleL.position);
      }
      rig.legPivots.right.getWorldPosition(tmp);
      nodes.legR.position.copy(tmp);
      if (rig.legPivots.right.kneePivot) {
        rig.legPivots.right.kneePivot.getWorldPosition(nodes.kneeR.position);
        rig.legPivots.right.anklePivot.getWorldPosition(nodes.ankleR.position);
      }

      bones.forEach(({ a, b, line }) => {
        const attr = line.geometry.attributes.position;
        const pa = nodes[a].position;
        const pb = nodes[b].position;
        attr.setXYZ(0, pa.x, pa.y, pa.z);
        attr.setXYZ(1, pb.x, pb.y, pb.z);
        attr.needsUpdate = true;
      });
    },
  };
}

/**
 * Builds the 5 Special Gameplay Ability VFX systems + ambient Costume VFX aura.
 */
export function createAbilityVfxSystem() {
  const group = new THREE.Group();
  group.name = 'Ability_VFX';

  // 1. EAGLE VISION: Expanding ring + hidden 3D crystals/relics on ground stage
  const visionGroup = new THREE.Group();
  const visionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.54, 48),
    new THREE.MeshBasicMaterial({ color: 0xf4c44e, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
  );
  visionRing.rotation.x = -Math.PI / 2;
  visionRing.position.y = 0.04;
  visionGroup.add(visionRing);

  const hiddenProps = new THREE.Group();
  [
    { x: -1.35, z: 0.85, color: 0x4cf0dc },
    { x: 1.4, z: 0.65, color: 0xf4c44e },
    { x: 0.1, z: -1.45, color: 0x77e07e },
    { x: -1.1, z: -0.95, color: 0xf7b148 },
  ].forEach((p, idx) => {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({ color: p.color, emissive: p.color, emissiveIntensity: 0.75, roughness: 0.2 })
    );
    gem.position.set(p.x, 0.28 + (idx % 2) * 0.14, p.z);
    gem.scale.set(0.75, 1.35, 0.75);
    hiddenProps.add(gem);

    const footprint = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 10),
      new THREE.MeshBasicMaterial({ color: 0xf4c44e, transparent: true, opacity: 0.65 })
    );
    footprint.rotation.x = -Math.PI / 2;
    footprint.position.set(p.x * 0.62, 0.025, p.z * 0.62);
    hiddenProps.add(footprint);
  });
  visionGroup.add(hiddenProps);
  visionGroup.visible = false;
  group.add(visionGroup);

  // 2. WIND SHIELD: Double swirling translucent vortex rings around Angkasa
  const shieldGroup = new THREE.Group();
  const shieldSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.38, 28, 20),
    new THREE.MeshPhysicalMaterial({ color: 0x7cf0da, transparent: true, opacity: 0.16, roughness: 0.15, depthWrite: false })
  );
  shieldSphere.position.y = 1.25;
  shieldGroup.add(shieldSphere);

  const windBands = [];
  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(1.18 + (i % 2) * 0.14, 0.032, 8, 42, Math.PI * 1.45),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xa3f7e8 : 0xffffff, transparent: true, opacity: 0.68 })
    );
    band.position.y = 0.65 + i * 0.42;
    band.rotation.x = Math.PI / 2 + (i - 1.5) * 0.14;
    shieldGroup.add(band);
    windBands.push(band);
  }
  shieldGroup.visible = false;
  group.add(shieldGroup);

  // 3. FEATHER DASH: Burst of brown & cream feather particles streaming behind
  const dashGroup = new THREE.Group();
  const dashFeathers = [];
  for (let i = 0; i < 20; i++) {
    const isCream = i % 3 === 0;
    const f = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.035, 0.16, 4, 6),
      new THREE.MeshStandardMaterial({ color: isCream ? 0xf7ede3 : 0x884519, roughness: 0.6 })
    );
    f.scale.set(0.8, 1.0, 0.28);
    f.userData = {
      ox: (Math.random() - 0.5) * 1.7,
      oy: 0.5 + Math.random() * 1.6,
      phase: Math.random() * 10,
      speed: 1.8 + Math.random() * 1.8,
    };
    dashGroup.add(f);
    dashFeathers.push(f);
  }
  dashGroup.visible = false;
  group.add(dashGroup);

  // 4. EXPLORER INSTINCT: Floating holographic Avessia compass ring + beacon arrow
  const instinctGroup = new THREE.Group();
  const compassRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.025, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0x99cc44, transparent: true, opacity: 0.85 })
  );
  compassRing.rotation.x = Math.PI / 2;
  compassRing.position.y = 0.08;
  instinctGroup.add(compassRing);

  const beaconArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.34, 4),
    new THREE.MeshBasicMaterial({ color: 0xf4c44e })
  );
  beaconArrow.rotation.x = Math.PI;
  beaconArrow.position.set(0, 2.75, 0);
  instinctGroup.add(beaconArrow);

  const pointerTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.26, 4),
    new THREE.MeshBasicMaterial({ color: 0x99cc44 })
  );
  pointerTip.rotation.x = Math.PI / 2;
  pointerTip.position.set(0, 0.14, 1.25);
  instinctGroup.add(pointerTip);
  instinctGroup.visible = false;
  group.add(instinctGroup);

  // 5. EAGLE FLIGHT: Air current wind streaks
  const flightGroup = new THREE.Group();
  const streaks = [];
  for (let i = 0; i < 10; i++) {
    const streak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.004, 1.0, 6),
      new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.55 })
    );
    streak.rotation.x = Math.PI / 2;
    streak.userData = {
      x: (Math.random() - 0.5) * 2.8,
      y: 0.4 + Math.random() * 1.9,
      phase: Math.random() * 6,
    };
    flightGroup.add(streak);
    streaks.push(streak);
  }
  flightGroup.visible = false;
  group.add(flightGroup);

  // 6. AMBIENT COSTUME VFX (subtle particles per unlockable skin)
  const auraGroup = new THREE.Group();
  const auraCount = 24;
  const auraPositions = new Float32Array(auraCount * 3);
  const auraSeeds = [];
  for (let i = 0; i < auraCount; i++) {
    const angle = (i / auraCount) * Math.PI * 2;
    const rad = 0.72 + Math.random() * 0.65;
    auraPositions[i * 3] = Math.cos(angle) * rad;
    auraPositions[i * 3 + 1] = 0.2 + Math.random() * 2.1;
    auraPositions[i * 3 + 2] = Math.sin(angle) * rad;
    auraSeeds.push({ angle, rad, y: Math.random() * 2.1, spd: 0.4 + Math.random() * 0.6 });
  }
  const auraGeo = new THREE.BufferGeometry();
  auraGeo.setAttribute('position', new THREE.BufferAttribute(auraPositions, 3));
  const auraMat = new THREE.PointsMaterial({ color: 0xffd35a, size: 0.085, transparent: true, opacity: 0.85, depthWrite: false });
  const auraPoints = new THREE.Points(auraGeo, auraMat);
  auraGroup.add(auraPoints);
  auraGroup.visible = false;
  group.add(auraGroup);

  const auraColors = {
    windMotes: 0xdff4ff,
    leafSpores: 0x8be063,
    sandShimmer: 0xebb759,
    snowSparkles: 0xffffff,
    waterBubbles: 0x62d9eb,
    goldAura: 0xffd35a,
    runeOrbit: 0x4cf0dc,
  };

  let currentAura = 'none';

  return {
    group,
    setCostumeVfx(vfxId) {
      currentAura = vfxId || 'none';
      auraGroup.visible = currentAura !== 'none';
      if (auraColors[currentAura]) {
        auraMat.color.setHex(auraColors[currentAura]);
      }
    },
    update(activeAbility, t) {
      visionGroup.visible = activeAbility === 'eagleVision';
      shieldGroup.visible = activeAbility === 'windShield';
      dashGroup.visible = activeAbility === 'featherDash';
      instinctGroup.visible = activeAbility === 'explorerInstinct';
      flightGroup.visible = activeAbility === 'eagleFlight';

      if (visionGroup.visible) {
        const pulse = (t * 0.9) % 1;
        const scale = 0.6 + pulse * 4.4;
        visionRing.scale.set(scale, scale, 1);
        visionRing.material.opacity = (1 - pulse) * 0.9;
        hiddenProps.children.forEach((child, idx) => {
          if (child.geometry.type === 'OctahedronGeometry') {
            child.rotation.y = t * 1.8 + idx;
            child.position.y = 0.34 + Math.sin(t * 3 + idx) * 0.08;
          }
        });
      }

      if (shieldGroup.visible) {
        windBands.forEach((band, idx) => {
          band.rotation.z = t * (idx % 2 === 0 ? 3.2 : -2.6) + idx;
        });
        shieldSphere.material.opacity = 0.14 + Math.sin(t * 4) * 0.04;
      }

      if (dashGroup.visible) {
        dashFeathers.forEach((f) => {
          const z = -((t * f.userData.speed + f.userData.phase) % 2.8) + 0.5;
          f.position.set(f.userData.ox, f.userData.oy + Math.sin(t * 5 + f.userData.phase) * 0.1, z);
          f.rotation.set(t * 2.5 + f.userData.phase, t * 3.1, Math.sin(t * 4));
        });
      }

      if (instinctGroup.visible) {
        compassRing.rotation.z = t * 0.8;
        beaconArrow.position.y = 2.75 + Math.sin(t * 4) * 0.09;
        beaconArrow.rotation.y = t * 1.6;
        pointerTip.position.set(Math.sin(t * 1.2) * 1.25, 0.14, Math.cos(t * 1.2) * 1.25);
        pointerTip.rotation.y = t * 1.2;
      }

      if (flightGroup.visible) {
        streaks.forEach((s) => {
          const z = -((t * 4.5 + s.userData.phase) % 4.2) + 1.8;
          s.position.set(s.userData.x, s.userData.y, z);
        });
      }

      if (auraGroup.visible) {
        const attr = auraGeo.attributes.position;
        auraSeeds.forEach((seed, i) => {
          const a = seed.angle + t * seed.spd * (currentAura === 'runeOrbit' ? 1.5 : 0.6);
          const y = ((seed.y + t * (currentAura === 'snowSparkles' ? -0.3 : 0.25)) % 2.2 + 2.2) % 2.2 + 0.15;
          attr.setXYZ(i, Math.cos(a) * seed.rad, y, Math.sin(a) * seed.rad);
        });
        attr.needsUpdate = true;
      }
    },
  };
}
