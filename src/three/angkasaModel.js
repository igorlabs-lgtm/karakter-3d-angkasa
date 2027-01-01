import * as THREE from 'three';

function tagMesh(mesh, partId, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.userData.partId = partId;
  return mesh;
}

/**
 * Smooth vertex-sculpted upper eagle beak (replaces boxy ExtrudeGeometry).
 * Wide cheek-hugging base tapering smoothly to a gentle downward-hooked friendly tip,
 * with a smiling curved mouth rim along the bottom edge.
 */
function createSculptedUpperBeakGeometry(segs = 28) {
  const geo = new THREE.SphereGeometry(1, segs, Math.max(12, Math.round(segs * 0.7)));
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Flatten back half gently into face surface
    const zNorm = (z + 1) * 0.5; // 0 = rear base, 1 = front tip
    const taper = Math.max(0.14, Math.pow(1 - zNorm * 0.78, 0.78));

    // Width narrows forward
    x *= 0.215 * taper;

    // Height tapers smoothly forward & flattens bottom cleanly
    let ny = y;
    if (ny < 0) {
      ny *= 0.26;
      // Smiling upward curve along lower sides
      ny += Math.abs(x) * 0.24 * (1 - zNorm * 0.5);
    } else {
      ny *= 0.135 * Math.pow(1 - zNorm * 0.45, 0.65);
    }

    // Smooth downward eagle hook curve toward tip
    const hook = Math.pow(Math.max(0, zNorm - 0.15) / 0.85, 2.15) * 0.145;
    y = ny - hook + 0.045;

    // Forward projection
    z = (z + 0.42) * 0.195;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth cup-shaped sculpted lower jaw beak.
 */
function createSculptedLowerBeakGeometry(segs = 20) {
  const geo = new THREE.SphereGeometry(1, segs, Math.max(10, Math.round(segs * 0.6)));
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const zNorm = (z + 1) * 0.5;
    const taper = Math.max(0.18, Math.pow(1 - zNorm * 0.72, 0.75));
    x *= 0.145 * taper;
    y *= y > 0 ? 0.032 : 0.068 * (1 - zNorm * 0.45);
    z = (z + 0.55) * 0.135;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a plump rounded teardrop feather geometry for neck ruff, cheeks, and 3-tier wings.
 */
function createFeatherBladeGeometry(width, length, thickness, segs = 12) {
  const geo = new THREE.SphereGeometry(1, segs, Math.max(8, Math.round(segs * 0.75)));
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // y goes -1 (tip) .. +1 (root)
    const tipFactor = (y + 1) * 0.5; // 0 = tip, 1 = root
    const widen = 0.55 + Math.sin(tipFactor * Math.PI * 0.78) * 0.55;
    x *= width * widen;
    y = (y - 1) * length * 0.5; // hang cleanly downward from pivot y=0
    z *= thickness * (0.65 + 0.35 * tipFactor);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Overhauled stylized 3D Angkasa character prototype matching GDD v1.1 silhouette & details.
 * Standing height: ~2.40 HU resting on y = 0.
 */
export function buildAngkasaCharacter(materials, segs = { sphere: 32, cyl: 24, torus: 24, radial: 32 }) {
  const s = segs.sphere;
  const c = segs.cyl;
  const t = segs.torus;
  const r = segs.radial;

  const root = new THREE.Group();
  root.name = 'Angkasa_Root';

  const hips = new THREE.Group();
  hips.name = 'Hips';
  hips.position.set(0, 0.72, 0);
  root.add(hips);

  const spine = new THREE.Group();
  spine.name = 'Spine';
  hips.add(spine);

  // =========================================================================
  // 1. TAILORED CUFFED KHAKI ADVENTURE SHORTS (No bulbous sphere pelvis!)
  // =========================================================================
  const shortsGroup = new THREE.Group();
  shortsGroup.name = 'Adventure_Shorts';
  hips.add(shortsGroup);

  const waistBand = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.395, 0.415, 0.27, r), materials.shorts),
    'shorts'
  );
  waistBand.scale.set(1.04, 1.0, 0.9);
  waistBand.position.set(0, 0.01, 0);
  shortsGroup.add(waistBand);

  const seatRound = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.395, 0.14, r), materials.shorts),
    'shorts'
  );
  seatRound.scale.set(1.03, 1.0, 0.9);
  seatRound.position.set(0, -0.14, 0);
  shortsGroup.add(seatRound);

  // Two tailored straight-cut khaki short legs with rolled cuffs & cargo pockets
  [-1, 1].forEach((side) => {
    const legTube = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.212, 0.3, c), materials.shorts),
      'shorts'
    );
    legTube.position.set(side * 0.202, -0.25, 0.005);
    legTube.rotation.z = side * 0.04;
    shortsGroup.add(legTube);

    const cuff = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.22, 0.075, c), materials.shorts),
      'shorts'
    );
    cuff.position.set(side * 0.208, -0.375, 0.005);
    cuff.rotation.z = side * 0.04;
    shortsGroup.add(cuff);

    const pocket = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.15, 0.16), materials.shorts),
      'shorts'
    );
    pocket.position.set(side * 0.405, -0.14, 0.0);
    pocket.rotation.z = side * 0.06;
    shortsGroup.add(pocket);

    const pocketFlap = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.05, 0.172), materials.shorts),
      'shorts'
    );
    pocketFlap.position.set(side * 0.41, -0.07, 0.0);
    pocketFlap.rotation.z = side * 0.06;
    shortsGroup.add(pocketFlap);
  });

  // =========================================================================
  // 2. DARK BROWN LEATHER BELT & DOUBLE-FRAME BRASS BUCKLE
  // =========================================================================
  const beltGroup = new THREE.Group();
  beltGroup.name = 'Leather_Belt';
  beltGroup.position.set(0, 0.135, 0);
  hips.add(beltGroup);

  const beltRing = tagMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.402, 0.048, Math.max(6, Math.round(t * 0.5)), r), materials.belt),
    'belt'
  );
  beltRing.rotation.x = Math.PI / 2;
  beltRing.scale.set(1.04, 0.91, 1.38);
  beltGroup.add(beltRing);

  const buckleGroup = new THREE.Group();
  buckleGroup.position.set(0, 0, 0.398);
  beltGroup.add(buckleGroup);

  const buckleFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.142, 0.042), materials.brass), 'belt');
  buckleGroup.add(buckleFrame);
  const buckleInner = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.088, 0.05), materials.belt), 'belt');
  buckleGroup.add(buckleInner);
  const buckleProng = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.09, 0.058), materials.brass), 'belt');
  buckleProng.position.set(-0.012, 0, 0.004);
  buckleGroup.add(buckleProng);

  // Belt Loops
  [0.58, 1.65, 2.75, 3.53, 4.65, 5.7].forEach((angle) => {
    const loop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.148, 0.042), materials.shorts), 'shorts');
    loop.position.set(Math.sin(angle) * 0.422, -0.008, Math.cos(angle) * 0.368);
    loop.rotation.y = angle;
    beltGroup.add(loop);
  });

  // =========================================================================
  // 3. WHITE TAIL FEATHERS (5 fanned teardrop feathers tucked snugly into shorts)
  // =========================================================================
  const tailPivot = new THREE.Group();
  tailPivot.name = 'Tail_Pivot';
  tailPivot.position.set(0, 0.02, -0.26);
  hips.add(tailPivot);

  const tailBladeGeo = createFeatherBladeGeometry(0.095, 0.38, 0.045, Math.max(8, Math.round(c * 0.5)));
  [-0.46, -0.23, 0, 0.23, 0.46].forEach((spread, idx) => {
    const lengthScale = idx === 2 ? 1.12 : idx === 1 || idx === 3 ? 1.04 : 0.9;
    const fMesh = tagMesh(new THREE.Mesh(tailBladeGeo, materials.bodyFeathers), 'bodyFeathers');
    fMesh.scale.set(0.95, lengthScale, 1.0);
    fMesh.rotation.x = 0.56;
    fMesh.rotation.z = -spread;
    fMesh.position.set(Math.sin(spread) * 0.13, -0.02, -0.05);
    tailPivot.add(fMesh);
  });

  // =========================================================================
  // 4. ARTICULATED MULTI-JOINT EAGLE LEGS (Hip -> Knee -> Ankle -> Toes)
  // =========================================================================
  const legPivots = { left: null, right: null };
  [-1, 1].forEach((side) => {
    const key = side < 0 ? 'left' : 'right';
    const hipPivot = new THREE.Group();
    hipPivot.name = side < 0 ? 'Leg_Hip_Left' : 'Leg_Hip_Right';
    hipPivot.position.set(side * 0.205, 0.45, 0.0);
    root.add(hipPivot);

    // Upper thigh segment
    const thigh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.086, 0.17, c), materials.feet), 'feet');
    thigh.position.set(0, -0.085, 0);
    hipPivot.add(thigh);

    // Knee joint pivot
    const kneePivot = new THREE.Group();
    kneePivot.name = side < 0 ? 'Leg_Knee_Left' : 'Leg_Knee_Right';
    kneePivot.position.set(0, -0.17, 0.008);
    hipPivot.add(kneePivot);

    const kneeBall = tagMesh(
      new THREE.Mesh(new THREE.SphereGeometry(0.084, Math.max(8, Math.round(s * 0.5)), Math.max(6, Math.round(s * 0.4))), materials.feet),
      'feet'
    );
    kneePivot.add(kneeBall);

    // Lower shin segment
    const shin = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.074, 0.19, c), materials.feet), 'feet');
    shin.position.set(0, -0.095, -0.006);
    kneePivot.add(shin);

    // Ankle joint pivot (world y = 0.08 in neutral stance)
    const anklePivot = new THREE.Group();
    anklePivot.name = side < 0 ? 'Leg_Ankle_Left' : 'Leg_Ankle_Right';
    anklePivot.position.set(0, -0.2, -0.006);
    kneePivot.add(anklePivot);

    const footPadGeo = new THREE.SphereGeometry(0.108, Math.max(10, Math.round(s * 0.6)), Math.max(8, Math.round(s * 0.5)));
    footPadGeo.scale(1.12, 0.56, 1.32);
    const footPad = tagMesh(new THREE.Mesh(footPadGeo, materials.feet), 'feet');
    footPad.position.set(0, -0.022, 0.045);
    anklePivot.add(footPad);

    // Rear hallux toe + claw
    const backToe = tagMesh(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.09, 4, Math.max(8, Math.round(c * 0.45))), materials.feet),
      'feet'
    );
    backToe.rotation.x = Math.PI / 2;
    backToe.position.set(0, -0.04, -0.085);
    anklePivot.add(backToe);

    const backClaw = tagMesh(
      new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.075, Math.max(6, Math.round(c * 0.4))), materials.claws),
      'feet'
    );
    backClaw.rotation.x = -Math.PI / 2 - 0.25;
    backClaw.position.set(0, -0.052, -0.175);
    anklePivot.add(backClaw);

    // Dedicated forward toes pivot (curls during flight & swing phase, presses on push-off)
    const toesPivot = new THREE.Group();
    toesPivot.name = side < 0 ? 'Leg_Toes_Left' : 'Leg_Toes_Right';
    toesPivot.position.set(0, -0.04, 0.082);
    anklePivot.add(toesPivot);

    [-0.4, 0, 0.4].forEach((toeAngle, tIdx) => {
      const toeGroup = new THREE.Group();
      toeGroup.rotation.y = toeAngle + side * 0.07;
      toesPivot.add(toeGroup);

      const toeLen = tIdx === 1 ? 0.225 : 0.185;
      const toe = tagMesh(
        new THREE.Mesh(new THREE.CapsuleGeometry(0.046, toeLen * 0.56, 5, Math.max(8, Math.round(c * 0.5))), materials.feet),
        'feet'
      );
      toe.rotation.x = Math.PI / 2;
      toe.position.set(0, 0, toeLen * 0.54);
      toe.scale.set(1.0, 1.0, 0.84);
      toeGroup.add(toe);

      const claw = tagMesh(
        new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, Math.max(8, Math.round(c * 0.45))), materials.claws),
        'feet'
      );
      claw.rotation.x = Math.PI / 2 + 0.3;
      claw.position.set(0, -0.014, toeLen * 0.96);
      toeGroup.add(claw);
    });

    hipPivot.kneePivot = kneePivot;
    hipPivot.anklePivot = anklePivot;
    hipPivot.toesPivot = toesPivot;
    hipPivot.userData = { kneePivot, anklePivot, toesPivot, side };
    legPivots[key] = hipPivot;
  });

  // =========================================================================
  // 5. TORSO, LEAF GREEN HOODIE, FOLDED V-COLLAR & OLIVE X-SUSPENDERS
  // =========================================================================
  const chest = new THREE.Group();
  chest.name = 'Chest';
  chest.position.set(0, 0.39, 0);
  spine.add(chest);

  const torso = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.425, 0.54, r), materials.hoodie), 'hoodie');
  torso.position.set(0, 0.02, 0);
  torso.scale.set(1.05, 1.0, 0.9);
  chest.add(torso);

  const shoulderCapGeo = new THREE.SphereGeometry(0.365, s, Math.max(8, Math.round(s * 0.6)));
  shoulderCapGeo.scale(1.12, 0.48, 0.92);
  const shoulderCap = tagMesh(new THREE.Mesh(shoulderCapGeo, materials.hoodie), 'hoodie');
  shoulderCap.position.set(0, 0.26, 0);
  chest.add(shoulderCap);

  // Lower hem rib
  const hem = tagMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.044, Math.max(6, Math.round(t * 0.45)), r), materials.hoodie),
    'hoodie'
  );
  hem.rotation.x = Math.PI / 2;
  hem.position.set(0, -0.22, 0);
  hem.scale.set(1.05, 0.91, 1.0);
  chest.add(hem);

  // Rolled Hood Pivot resting behind neck (spring-animated during jumps/landings)
  const hoodPivot = new THREE.Group();
  hoodPivot.name = 'Hood_Pivot';
  hoodPivot.position.set(0, 0.28, -0.14);
  chest.add(hoodPivot);

  const hood = tagMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.11, Math.max(8, Math.round(t * 0.6)), r, Math.PI * 1.15), materials.hoodie),
    'hoodie'
  );
  hood.position.set(0, 0.02, 0.0);
  hood.rotation.x = 0.64;
  hood.rotation.z = -Math.PI * 0.075;
  hood.scale.set(1.05, 0.85, 1.05);
  hoodPivot.add(hood);

  const hoodBackGeo = new THREE.SphereGeometry(0.215, Math.max(10, Math.round(s * 0.6)), Math.max(8, Math.round(s * 0.5)));
  hoodBackGeo.scale(1.22, 0.82, 0.6);
  const hoodBack = tagMesh(new THREE.Mesh(hoodBackGeo, materials.hoodie), 'hoodie');
  hoodBack.position.set(0, -0.06, -0.185);
  hoodBack.rotation.x = 0.28;
  hoodPivot.add(hoodBack);

  // Folded green V-collar lapels framing soft white throat feathers
  const chestPlumage = tagMesh(
    new THREE.Mesh(new THREE.SphereGeometry(0.16, Math.max(10, Math.round(s * 0.5)), Math.max(8, Math.round(s * 0.45))), materials.bodyFeathers),
    'bodyFeathers'
  );
  chestPlumage.scale.set(1.0, 1.18, 0.58);
  chestPlumage.position.set(0, 0.26, 0.305);
  chest.add(chestPlumage);

  [-1, 1].forEach((side) => {
    const lapel = tagMesh(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 4, Math.max(8, Math.round(c * 0.5))), materials.hoodie),
      'hoodie'
    );
    lapel.position.set(side * 0.115, 0.24, 0.335);
    lapel.rotation.z = side * -0.52;
    lapel.rotation.x = 0.35;
    chest.add(lapel);
  });

  // Vertical hoodie center seam
  const centerPlacket = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.34, 0.028), materials.suspender), 'hoodie');
  centerPlacket.position.set(0, -0.02, 0.382);
  chest.add(centerPlacket);

  // Olive Green Suspenders — vertical front + brass clips + X-pattern back
  [-1, 1].forEach((side) => {
    const frontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.178, -0.22, 0.405),
      new THREE.Vector3(side * 0.188, -0.02, 0.392),
      new THREE.Vector3(side * 0.195, 0.18, 0.365),
      new THREE.Vector3(side * 0.198, 0.35, 0.245),
      new THREE.Vector3(side * 0.2, 0.405, 0.025),
    ]);
    const frontStrap = tagMesh(
      new THREE.Mesh(new THREE.TubeGeometry(frontCurve, Math.max(12, Math.round(c * 0.8)), 0.032, 6, false), materials.suspender),
      'hat'
    );
    chest.add(frontStrap);

    const clip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.072, 0.05), materials.brass), 'belt');
    clip.position.set(side * 0.178, -0.21, 0.415);
    chest.add(clip);

    const backCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.2, 0.405, 0.025),
      new THREE.Vector3(side * 0.188, 0.315, -0.26),
      new THREE.Vector3(side * 0.118, 0.155, -0.388),
      new THREE.Vector3(0, 0.01, -0.408),
      new THREE.Vector3(-side * 0.118, -0.11, -0.41),
      new THREE.Vector3(-side * 0.182, -0.23, -0.402),
    ]);
    const backStrap = tagMesh(
      new THREE.Mesh(new THREE.TubeGeometry(backCurve, Math.max(14, Math.round(c * 0.9)), 0.032, 6, false), materials.suspender),
      'hat'
    );
    chest.add(backStrap);
  });

  const xPatch = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.036, 12), materials.belt), 'belt');
  xPatch.rotation.x = Math.PI / 2;
  xPatch.position.set(0, 0.01, -0.422);
  chest.add(xPatch);

  // =========================================================================
  // 6. LUSH 3-TIER LAYERED CHESTNUT FEATHER WINGS
  // =========================================================================
  const covertGeo = createFeatherBladeGeometry(0.095, 0.24, 0.068, Math.max(8, Math.round(c * 0.55)));
  const secGeo = createFeatherBladeGeometry(0.088, 0.3, 0.058, Math.max(8, Math.round(c * 0.55)));
  const primGeo = createFeatherBladeGeometry(0.072, 0.34, 0.044, Math.max(8, Math.round(c * 0.5)));

  const wingPivots = { left: null, right: null };
  [-1, 1].forEach((side) => {
    const key = side < 0 ? 'left' : 'right';
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = side < 0 ? 'Wing_Left' : 'Wing_Right';
    shoulderPivot.position.set(side * 0.41, 0.21, -0.02);
    chest.add(shoulderPivot);

    // Full short green hoodie sleeve
    const sleeve = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.215, 0.31, c), materials.hoodie), 'hoodie');
    sleeve.position.set(side * 0.09, -0.05, 0);
    sleeve.rotation.z = side * 0.58;
    shoulderPivot.add(sleeve);

    const forePivot = new THREE.Group();
    forePivot.name = side < 0 ? 'Wing_Fore_Left' : 'Wing_Fore_Right';
    forePivot.position.set(side * 0.165, -0.145, 0.0);
    shoulderPivot.add(forePivot);

    // Upper core shoulder fullness tucked inside sleeve cuff
    const core = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.175, Math.max(10, Math.round(s * 0.6)), Math.max(8, Math.round(s * 0.5))), materials.wings), 'wings');
    core.scale.set(0.95, 0.92, 0.85);
    core.position.set(side * 0.025, -0.04, 0);
    forePivot.add(core);

    // Tier 1: 4 broad rounded shoulder coverts
    [-0.22, -0.07, 0.08, 0.22].forEach((za, idx) => {
      const f = tagMesh(new THREE.Mesh(covertGeo, idx % 2 === 0 ? materials.wings : materials.wingDark), 'wings');
      f.position.set(side * 0.06, -0.01, za * 0.52);
      f.rotation.x = za * 0.7;
      f.rotation.z = side * (0.28 - Math.abs(za) * 0.2);
      forePivot.add(f);
    });

    // Tier 2: 4 overlapping middle secondary feathers
    [-0.26, -0.09, 0.09, 0.26].forEach((za, idx) => {
      const f = tagMesh(new THREE.Mesh(secGeo, idx % 2 === 1 ? materials.wings : materials.wingDark), 'wings');
      f.position.set(side * 0.085, -0.12, za * 0.5);
      f.rotation.x = za * 0.65;
      f.rotation.z = side * 0.16;
      forePivot.add(f);
    });

    // Tier 3: 5 curved fanned primary feather blades
    const primaryFeathers = [];
    for (let i = 0; i < 5; i++) {
      const fPivot = new THREE.Group();
      fPivot.position.set(side * 0.075, -0.22, -0.1 + i * 0.05);
      const spreadAngle = (i - 2) * 0.16;
      const lenScale = 0.88 + Math.sin(((i + 1) / 5) * Math.PI) * 0.34;
      const fMesh = tagMesh(new THREE.Mesh(primGeo, i % 2 === 0 ? materials.wings : materials.wingDark), 'wings');
      fMesh.scale.set(1.0, lenScale, 1.0);
      fPivot.add(fMesh);
      fPivot.userData.baseSpread = spreadAngle;
      fPivot.rotation.x = spreadAngle * 0.5;
      fPivot.rotation.z = -side * 0.05;
      forePivot.add(fPivot);
      primaryFeathers.push(fPivot);
    }

    // "Mitten hand": a rounded palm plus splayed finger-feathers at the wing tip, so the
    // wing reads as a hand when it is raised to gesture rather than as a pure flight surface.
    const handPivot = new THREE.Group();
    handPivot.name = side < 0 ? 'Wing_Hand_Left' : 'Wing_Hand_Right';
    handPivot.position.set(side * 0.095, -0.295, 0.035);
    forePivot.add(handPivot);

    const palm = tagMesh(
      new THREE.Mesh(new THREE.SphereGeometry(0.082, Math.max(10, Math.round(s * 0.55)), Math.max(8, Math.round(s * 0.45))), materials.wings),
      'wings'
    );
    palm.scale.set(0.82, 0.94, 1.04);
    palm.position.set(side * 0.008, 0.012, 0);
    handPivot.add(palm);

    const fingerGeo = createFeatherBladeGeometry(0.038, 0.12, 0.028, Math.max(7, Math.round(c * 0.42)));
    const fingerFeathers = [];
    for (let i = 0; i < 4; i++) {
      const fPivot = new THREE.Group();
      fPivot.position.set(side * 0.012, -0.045, -0.05 + i * 0.034);
      const fMesh = tagMesh(new THREE.Mesh(fingerGeo, i % 2 === 0 ? materials.wings : materials.wingDark), 'wings');
      fMesh.scale.set(1.0, 0.86 + Math.sin(((i + 0.7) / 4) * Math.PI) * 0.3, 1.0);
      fPivot.add(fMesh);
      fPivot.userData.baseX = (i - 1.5) * 0.24;
      fPivot.userData.baseZ = -side * 0.12;
      fPivot.rotation.x = fPivot.userData.baseX * 0.6;
      fPivot.rotation.z = fPivot.userData.baseZ;
      handPivot.add(fPivot);
      fingerFeathers.push(fPivot);
    }

    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(side * 0.02, -0.015, 0.052);
    const thumbMesh = tagMesh(new THREE.Mesh(fingerGeo, materials.wingDark), 'wings');
    thumbMesh.scale.set(0.9, 0.62, 0.9);
    thumbPivot.add(thumbMesh);
    thumbPivot.userData.baseX = 0.62;
    thumbPivot.userData.baseZ = -side * 0.5;
    thumbPivot.rotation.x = thumbPivot.userData.baseX;
    thumbPivot.rotation.z = thumbPivot.userData.baseZ;
    handPivot.add(thumbPivot);
    fingerFeathers.push(thumbPivot);

    wingPivots[key] = { shoulderPivot, forePivot, handPivot, primaryFeathers, fingerFeathers, side };
  });

  // =========================================================================
  // 7. HEAD, TEARDROP NECK RUFF, FOREHEAD ARCH, EXPRESSIVE EYES & SCULPTED BEAK
  // =========================================================================
  const neckPivot = new THREE.Group();
  neckPivot.name = 'Neck';
  neckPivot.position.set(0, 0.37, 0.0);
  chest.add(neckPivot);

  const headPivot = new THREE.Group();
  headPivot.name = 'Head';
  headPivot.position.set(0, 0.42, 0.02);
  neckPivot.add(headPivot);

  // Scalloped teardrop neck ruff feathers curving cleanly over collar
  const ruffBladeGeo = createFeatherBladeGeometry(0.115, 0.25, 0.085, Math.max(8, Math.round(c * 0.5)));
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const ruff = tagMesh(new THREE.Mesh(ruffBladeGeo, i % 2 === 0 ? materials.headFeathers : materials.bodyFeathers), 'headFeathers');
    ruff.position.set(Math.sin(angle) * 0.28, -0.18, Math.cos(angle) * 0.26);
    ruff.rotation.y = angle;
    ruff.rotation.x = -0.58;
    headPivot.add(ruff);
  }

  // Main rounded stylized Eagle Cranium (slightly taller for cute open white forehead)
  const craniumGeo = new THREE.SphereGeometry(0.455, s, Math.max(14, Math.round(s * 0.85)));
  craniumGeo.scale(1.02, 1.0, 0.99);
  const cranium = tagMesh(new THREE.Mesh(craniumGeo, materials.headFeathers), 'headFeathers');
  headPivot.add(cranium);

  // Blended soft side cheek plumage
  [-1, 1].forEach((side) => {
    const cheek = tagMesh(
      new THREE.Mesh(createFeatherBladeGeometry(0.145, 0.3, 0.11, Math.max(8, Math.round(c * 0.5))), materials.headFeathers),
      'headFeathers'
    );
    cheek.position.set(side * 0.31, -0.02, 0.12);
    cheek.rotation.z = side * 0.58;
    cheek.rotation.y = side * 0.25;
    headPivot.add(cheek);
  });

  // Back head feathered scallops
  [-0.2, 0, 0.2].forEach((ox) => {
    const bt = tagMesh(new THREE.Mesh(ruffBladeGeo, materials.headFeathers), 'headFeathers');
    bt.position.set(ox, -0.06, -0.32);
    bt.rotation.x = 0.42;
    headPivot.add(bt);
  });

  // LARGE EXPRESSIVE CARTOON EYES + DARK UPPER LASHES + DARK ESPRESSO BROWS
  const eyes = { left: {}, right: {} };
  [-1, 1].forEach((side) => {
    const key = side < 0 ? 'left' : 'right';
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.168, 0.045, 0.365);
    eyeGroup.rotation.y = side * 0.22;
    headPivot.add(eyeGroup);

    const scleraGeo = new THREE.SphereGeometry(0.13, Math.max(14, Math.round(s * 0.65)), Math.max(12, Math.round(s * 0.55)));
    scleraGeo.scale(0.95, 1.08, 0.72);
    eyeGroup.add(tagMesh(new THREE.Mesh(scleraGeo, materials.eyeBall), 'headFeathers'));

    // Larger warm chestnut Iris disc filling sclera expressively
    const iris = tagMesh(new THREE.Mesh(new THREE.CircleGeometry(0.12, Math.max(18, Math.round(c * 0.95))), materials.eyeIris), 'headFeathers', false, false);
    iris.position.set(-side * 0.005, 0.0, 0.095);
    eyeGroup.add(iris);

    // Thin dark-brown upper lash arch framing the top rim of each eye
    const lash = tagMesh(
      new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.015, 6, Math.max(12, Math.round(c * 0.7)), Math.PI * 0.88), materials.eyeLash),
      'headFeathers',
      false,
      false
    );
    lash.rotation.z = Math.PI * 0.06;
    lash.position.set(0, 0.014, 0.088);
    lash.scale.set(0.96, 1.08, 0.75);
    eyeGroup.add(lash);

    // Animated Eyelids (open: tilted away from +Z; closed: rotated forward over +Z iris)
    const lidTopGeo = new THREE.SphereGeometry(0.139, Math.max(12, Math.round(s * 0.6)), Math.max(10, Math.round(s * 0.5)), 0, Math.PI * 2, 0, Math.PI * 0.56);
    lidTopGeo.scale(0.98, 1.12, 0.8);
    const lidTop = tagMesh(new THREE.Mesh(lidTopGeo, materials.eyelid), 'headFeathers', false, true);
    lidTop.rotation.x = -0.92;
    eyeGroup.add(lidTop);

    const lidBotGeo = new THREE.SphereGeometry(0.138, Math.max(12, Math.round(s * 0.6)), Math.max(10, Math.round(s * 0.5)), 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54);
    lidBotGeo.scale(0.98, 1.1, 0.79);
    const lidBot = tagMesh(new THREE.Mesh(lidBotGeo, materials.eyelid), 'headFeathers', false, true);
    lidBot.rotation.x = 0.96;
    eyeGroup.add(lidBot);

    // Clearly visible dark espresso brown arched eyebrow!
    const brow = tagMesh(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.135, 4, Math.max(8, Math.round(c * 0.5))), materials.brow),
      'headFeathers'
    );
    brow.rotation.z = Math.PI / 2 - side * 0.14;
    brow.position.set(side * 0.01, 0.175, 0.068);
    brow.scale.set(0.82, 1.0, 0.68);
    eyeGroup.add(brow);

    eyes[key] = { eyeGroup, iris, lidTop, lidBot, brow, side };
  });

  // SMOOTH VERTEX-SCULPTED SMILING CURVED EAGLE BEAK
  const beakGroup = new THREE.Group();
  beakGroup.name = 'Beak';
  beakGroup.position.set(0, -0.055, 0.39);
  headPivot.add(beakGroup);

  const upperBeakGeo = createSculptedUpperBeakGeometry(Math.max(16, Math.round(s * 0.9)));
  const upperBeak = tagMesh(new THREE.Mesh(upperBeakGeo, materials.beak), 'beak');
  upperBeak.position.set(0, 0.015, 0.04);
  beakGroup.add(upperBeak);

  [-1, 1].forEach((side) => {
    const nostril = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), materials.claws), 'beak', false, false);
    nostril.scale.set(0.8, 0.7, 1.35);
    nostril.position.set(side * 0.058, 0.072, 0.125);
    beakGroup.add(nostril);
  });

  const mouthBack = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), materials.beakInner), 'beak', false, false);
  mouthBack.scale.set(1.08, 0.82, 0.72);
  mouthBack.position.set(0, -0.032, 0.025);
  beakGroup.add(mouthBack);

  const lowerJawPivot = new THREE.Group();
  lowerJawPivot.name = 'Beak_Lower_Jaw';
  lowerJawPivot.position.set(0, -0.045, 0.015);
  beakGroup.add(lowerJawPivot);

  const lowerBeakGeo = createSculptedLowerBeakGeometry(Math.max(12, Math.round(s * 0.65)));
  const lowerBeak = tagMesh(new THREE.Mesh(lowerBeakGeo, materials.beak), 'beak');
  lowerBeak.position.set(0, -0.012, 0.045);
  lowerJawPivot.add(lowerBeak);

  const tongue = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), materials.tongue), 'beak', false, false);
  tongue.scale.set(0.92, 0.36, 1.2);
  tongue.position.set(0, 0.004, 0.068);
  lowerJawPivot.add(tongue);

  // =========================================================================
  // 8. HIGH-ARCHED AVIATOR CAP (Leaves Fluffy White Forehead Arch Open!)
  // =========================================================================
  const hatGroup = new THREE.Group();
  hatGroup.name = 'Aviator_Hat';
  headPivot.add(hatGroup);

  // Dome tilted cleanly backward so eyes & arched white brow sit openly below
  const capDomeGeo = new THREE.SphereGeometry(0.488, s, Math.max(14, Math.round(s * 0.65)), 0, Math.PI * 2, 0, Math.PI * 0.51);
  capDomeGeo.scale(1.02, 0.96, 1.03);
  const capDome = tagMesh(new THREE.Mesh(capDomeGeo, materials.hat), 'hat');
  capDome.position.set(0, 0.095, -0.042);
  capDome.rotation.x = -0.46;
  hatGroup.add(capDome);

  // Side curved Aviator Ear Flaps wrapped in spring hinge pivots at temples
  const earFlapPivots = { left: null, right: null };
  [-1, 1].forEach((side) => {
    const key = side < 0 ? 'left' : 'right';
    const flapPivot = new THREE.Group();
    flapPivot.name = side < 0 ? 'EarFlap_Left' : 'EarFlap_Right';
    flapPivot.position.set(side * 0.43, 0.07, -0.045);
    hatGroup.add(flapPivot);

    const flapGeo = new THREE.SphereGeometry(0.16, Math.max(10, Math.round(s * 0.5)), Math.max(8, Math.round(s * 0.45)));
    flapGeo.scale(0.42, 1.32, 1.05);
    const flap = tagMesh(new THREE.Mesh(flapGeo, materials.hat), 'hat');
    flap.position.set(side * 0.01, -0.095, 0.0);
    flap.rotation.z = -side * 0.16;
    flap.rotation.x = 0.06;
    flapPivot.add(flap);

    earFlapPivots[key] = flapPivot;
  });

  // Chunkier Pilot Goggles perched neatly on the upper rim of the Aviator Cap
  const gogglesGroup = new THREE.Group();
  gogglesGroup.name = 'Pilot_Goggles';
  gogglesGroup.position.set(0, 0.275, -0.015);
  gogglesGroup.rotation.x = -0.34;
  hatGroup.add(gogglesGroup);

  const goggleStrap = tagMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.472, 0.042, Math.max(6, Math.round(t * 0.5)), r), materials.gogglesFrame),
    'goggles'
  );
  goggleStrap.rotation.x = Math.PI / 2;
  goggleStrap.scale.set(1.02, 1.03, 1.15);
  gogglesGroup.add(goggleStrap);

  const backClasp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.095, 0.056), materials.belt), 'goggles');
  backClasp.position.set(0, 0, -0.495);
  gogglesGroup.add(backClasp);

  [-1, 1].forEach((side) => {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(side * 0.168, 0.02, 0.432);
    cupGroup.rotation.y = side * 0.28;
    cupGroup.rotation.x = -0.18;
    gogglesGroup.add(cupGroup);

    const frame = tagMesh(
      new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.038, Math.max(8, Math.round(t * 0.65)), Math.max(16, Math.round(c * 0.9))), materials.gogglesFrame),
      'goggles'
    );
    cupGroup.add(frame);

    const metalRim = tagMesh(
      new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.012, 6, Math.max(16, Math.round(c * 0.85))), materials.brass),
      'goggles'
    );
    metalRim.position.z = 0.024;
    cupGroup.add(metalRim);

    const lens = tagMesh(
      new THREE.Mesh(new THREE.CircleGeometry(0.108, Math.max(16, Math.round(c * 0.85))), materials.gogglesLens),
      'goggles'
    );
    lens.position.z = 0.02;
    cupGroup.add(lens);
  });

  const bridge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.048, 0.05), materials.gogglesFrame), 'goggles');
  bridge.position.set(0, 0.02, 0.448);
  gogglesGroup.add(bridge);

  // =========================================================================
  // 9. MODULAR REGIONAL ACCESSORIES (Toggleable per Unlockable Costume)
  // =========================================================================
  const accessories = {};

  const accCompass = new THREE.Group();
  const compassBody = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.032, 16), materials.brass), 'accessory');
  compassBody.rotation.x = Math.PI / 2;
  const compassDial = tagMesh(new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), materials.bodyFeathers), 'accessory');
  compassDial.position.z = 0.018;
  const compassPin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.075, 0.01), materials.beakInner), 'accessory');
  compassPin.position.z = 0.022;
  compassPin.rotation.z = 0.55;
  accCompass.add(compassBody, compassDial, compassPin);
  accCompass.position.set(-0.22, 0.14, 0.37);
  chest.add(accCompass);
  accessories.compass = accCompass;

  const accScarf = new THREE.Group();
  const scarfRing = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.062, 10, 24), materials.accessoryAccent), 'accessory');
  scarfRing.rotation.x = Math.PI / 2 + 0.1;
  scarfRing.position.set(0, 0.33, 0.02);
  const scarfTailGroup = new THREE.Group();
  scarfTailGroup.name = 'Scarf_Tail_Pivot';
  scarfTailGroup.position.set(0.18, 0.33, -0.26);
  const scarfTail1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.028), materials.accessoryAccent), 'accessory');
  scarfTail1.position.set(0.04, -0.15, -0.1);
  scarfTail1.rotation.set(0.42, 0.25, -0.25);
  const scarfTail2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.024), materials.accessoryAccent), 'accessory');
  scarfTail2.position.set(0.12, -0.09, -0.05);
  scarfTail2.rotation.set(0.5, 0.3, -0.45);
  scarfTailGroup.add(scarfTail1, scarfTail2);
  accScarf.add(scarfRing, scarfTailGroup);
  chest.add(accScarf);
  accessories.scarf = accScarf;

  const accSatchel = new THREE.Group();
  const bagStrap = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.024, 6, 28), materials.accessoryLeather), 'accessory');
  bagStrap.rotation.y = 0.15;
  bagStrap.rotation.z = 0.72;
  bagStrap.position.set(0.02, 0.06, 0);
  const bagBox = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.12), materials.accessoryLeather), 'accessory');
  bagBox.position.set(0.34, -0.2, -0.14);
  bagBox.rotation.y = 0.4;
  const bagClasp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.135), materials.brass), 'accessory');
  bagClasp.position.copy(bagBox.position);
  bagClasp.rotation.copy(bagBox.rotation);
  accSatchel.add(bagStrap, bagBox, bagClasp);
  chest.add(accSatchel);
  accessories.satchel = accSatchel;

  const accBandana = new THREE.Group();
  const bandCollar = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.055, 8, 22), materials.accessoryAccent), 'accessory');
  bandCollar.rotation.x = Math.PI / 2 + 0.14;
  bandCollar.position.set(0, 0.31, 0.03);
  const bandTri = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 3), materials.accessoryAccent), 'accessory');
  bandTri.rotation.x = Math.PI;
  bandTri.scale.set(1.0, 1.0, 0.22);
  bandTri.position.set(0, 0.18, 0.385);
  accBandana.add(bandCollar, bandTri);
  chest.add(accBandana);
  accessories.bandana = accBandana;

  const accFur = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const puff = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), materials.furTrim), 'accessory');
    puff.position.set(Math.sin(a) * 0.31, 0.33, Math.cos(a) * 0.29);
    accFur.add(puff);
  }
  chest.add(accFur);
  accessories.furTrim = accFur;

  const accMedallion = new THREE.Group();
  const medCord = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 6, 20), materials.belt), 'accessory');
  medCord.rotation.x = Math.PI / 2 + 0.6;
  medCord.position.set(0, 0.24, 0.18);
  const medDisc = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), materials.accessoryAccent), 'accessory');
  medDisc.scale.set(1.0, 1.0, 0.42);
  medDisc.position.set(0, 0.08, 0.415);
  accMedallion.add(medCord, medDisc);
  chest.add(accMedallion);
  accessories.medallion = accMedallion;

  const accCrest = new THREE.Group();
  const sash = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.042, 8, 28), materials.accessoryAccent), 'accessory');
  sash.rotation.z = -0.68;
  sash.position.set(0, 0.05, 0.0);
  const crestStar = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), materials.brass), 'accessory');
  crestStar.position.set(-0.22, 0.18, 0.38);
  crestStar.scale.set(1.0, 1.0, 0.4);
  accCrest.add(sash, crestStar);
  chest.add(accCrest);
  accessories.crest = accCrest;

  const accAmulet = new THREE.Group();
  const amFrame = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 6), materials.brass), 'accessory');
  amFrame.position.set(0, 0.09, 0.415);
  const amGem = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), materials.amuletGlow), 'accessory');
  amGem.scale.set(0.8, 1.25, 0.6);
  amGem.position.set(0, 0.09, 0.425);
  accAmulet.add(amFrame, amGem);
  chest.add(accAmulet);
  accessories.amulet = accAmulet;

  Object.values(accessories).forEach((acc) => { acc.visible = false; });

  let triangles = 0;
  let vertices = 0;
  root.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const pos = obj.geometry.attributes.position;
      if (pos) vertices += pos.count;
      if (obj.geometry.index) triangles += obj.geometry.index.count / 3;
      else if (pos) triangles += pos.count / 3;
    }
  });

  return {
    root,
    hips,
    spine,
    chest,
    neckPivot,
    headPivot,
    tailPivot,
    beakGroup,
    upperBeak,
    lowerBeak,
    lowerJawPivot,
    tongue,
    wingPivots,
    legPivots,
    earFlapPivots,
    hoodPivot,
    scarfTailGroup,
    eyes,
    accessories,
    stats: {
      triangles: Math.round(triangles),
      vertices: Math.round(vertices),
    },
    setAccessory(accessoryId) {
      Object.entries(accessories).forEach(([id, group]) => {
        group.visible = id === accessoryId;
      });
    },
  };
}
