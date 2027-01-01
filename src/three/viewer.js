import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createAngkasaMaterials } from './materials.js';
import { buildAngkasaCharacter } from './angkasaModel.js';
import { applyBodyAnimation, applyFacialExpression, setMotionParams as setAnimMotionParams } from './animations.js';
import { createSecondaryMotion } from './secondaryMotion.js';
import { createSpeechGestures } from './speechGestures.js';
import { createSpeechLipSync } from './lipSync.js';
import { createProportionGuide, createRigOverlay, createAbilityVfxSystem } from './overlays.js';
import { EXPRESSIONS, LOD_SPECS } from '../data/gddData.js';

const CAMERA_PRESETS = {
  front: { pos: [0, 1.38, 5.15], target: [0, 1.18, 0] },
  threeQuarter: { pos: [2.75, 1.62, 4.4], target: [0, 1.18, 0] },
  side: { pos: [5.1, 1.38, 0.0], target: [0, 1.18, 0] },
  back: { pos: [0, 1.4, -5.15], target: [0, 1.18, 0] },
  top: { pos: [0.2, 5.1, 2.25], target: [0, 1.12, 0] },
};

function clampNumber(v, mn, mx) {
  return Number.isFinite(v) ? Math.max(mn, Math.min(mx, v)) : mn;
}

export function createAngkasaViewer(hostEl, onStatsUpdate) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  hostEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // Subtle studio environment reflections for eyes, brass hardware, beak & smoked goggles
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.set(...CAMERA_PRESETS.threeQuarter.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.target.set(...CAMERA_PRESETS.threeQuarter.target);
  controls.minDistance = 1.8;
  controls.maxDistance = 9.0;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.update();

  // Warm Studio 3-Point Lighting so Cream White feathers pop with volume
  const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0x455248, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff3de, 1.95);
  keyLight.position.set(3.8, 5.6, 4.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -2.8;
  keyLight.shadow.camera.right = 2.8;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -1.2;
  keyLight.shadow.bias = -0.0006;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xc2dcf2, 0.72);
  fillLight.position.set(-4.0, 2.8, 2.4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffe6ba, 0.85);
  rimLight.position.set(-1.5, 4.2, -4.5);
  scene.add(rimLight);

  // Subtle Ground Turntable Disc + Soft Contact Shadow
  const stageGroup = new THREE.Group();
  const discGeo = new THREE.CylinderGeometry(1.55, 1.66, 0.1, 48);
  const discMat = new THREE.MeshStandardMaterial({
    color: 0x3b443d,
    roughness: 0.75,
    metalness: 0.08,
  });
  const turntableDisc = new THREE.Mesh(discGeo, discMat);
  turntableDisc.position.y = -0.05;
  turntableDisc.receiveShadow = true;
  stageGroup.add(turntableDisc);

  const rimRing = new THREE.Mesh(
    new THREE.RingGeometry(1.52, 1.56, 64),
    new THREE.MeshBasicMaterial({ color: 0xe5b54f, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
  );
  rimRing.rotation.x = -Math.PI / 2;
  rimRing.position.y = 0.003;
  stageGroup.add(rimRing);

  const shadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.ShadowMaterial({ opacity: 0.25 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = -0.102;
  shadowFloor.receiveShadow = true;
  stageGroup.add(shadowFloor);
  scene.add(stageGroup);

  // Build Angkasa materials & initial LOD0 character
  const matBundle = createAngkasaMaterials();
  const { materials } = matBundle;
  let currentLod = 'LOD0';
  let currentAccessory = 'none';
  let rig = buildAngkasaCharacter(materials, LOD_SPECS.LOD0.segments);
  scene.add(rig.root);

  let customGlbRoot = null;
  let customMixer = null;
  let customStats = null;
  let viewerActive = true;

  // Overlays & Ability VFX
  const propGuide = createProportionGuide();
  scene.add(propGuide);
  const rigGizmo = createRigOverlay();
  scene.add(rigGizmo.group);
  const vfxSystem = createAbilityVfxSystem();
  scene.add(vfxSystem.group);

  // Viewer Runtime State
  const state = {
    animId: 'idle',
    expressionId: 'happy',
    abilityId: null,
    autoRotate: false,
    wireframe: false,
    silhouette: false,
    spotlightPart: null,
    spotlightUntil: 0,
    backdrop: 'studio',
    realism: 1,
  };

  const secondaryMotion = createSecondaryMotion();
  const speechGestures = createSpeechGestures();
  const lipSync = createSpeechLipSync();

  // Smooth camera preset tween
  let camGoal = null;
  controls.addEventListener('start', () => {
    camGoal = null;
  });

  // Natural blinking timer
  let nextBlinkAt = 2.8;
  let blinkElapsed = -1;

  // Store original material references for silhouette mode toggling
  const origMaterials = new WeakMap();
  function cacheOriginalMaterials(root) {
    root.traverse((obj) => {
      if (obj.isMesh && !origMaterials.has(obj)) {
        origMaterials.set(obj, obj.material);
      }
    });
  }
  cacheOriginalMaterials(rig.root);

  function applyVisualModes() {
    const activeRoot = customGlbRoot || rig.root;
    activeRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      const orig = origMaterials.get(obj) || obj.material;
      obj.material = state.silhouette ? materials.silhouette : orig;
      if (!state.silhouette && obj.material && 'wireframe' in obj.material) {
        obj.material.wireframe = state.wireframe;
      }
    });
    turntableDisc.visible = !state.silhouette;
    rimRing.visible = !state.silhouette;
  }

  function resize() {
    const w = hostEl.clientWidth || 640;
    const h = hostEl.clientHeight || 480;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(hostEl);
  resize();

  if (onStatsUpdate) {
    onStatsUpdate({ lod: currentLod, ...rig.stats });
  }

  // Main Animation Loop
  let rafId = 0;
  let lastTime = performance.now();
  let elapsed = 0;

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!viewerActive) return;
    elapsed += dt;

    if (customGlbRoot) {
      if (customMixer) customMixer.update(dt);
    } else {
      const expr = EXPRESSIONS.find((e) => e.id === state.expressionId) || EXPRESSIONS[0];
      const vis = lipSync.sample(dt);

      // Auto-blink every 3-5 seconds. Speakers blink on phrase boundaries rather than mid-word,
      // so while talking the blink waits for a quiet beat and then comes more often.
      let blinkFactor = 0;
      const quiet = !vis.active || (vis.level < 0.12 && vis.pulse < 0.4);
      if (elapsed >= nextBlinkAt && quiet) {
        blinkElapsed = 0;
        nextBlinkAt = elapsed + (vis.active ? 1.6 + Math.random() * 1.9 : 3.2 + Math.random() * 2.2);
      }
      if (blinkElapsed >= 0) {
        blinkElapsed += dt;
        const dur = 0.16;
        if (blinkElapsed < dur) {
          blinkFactor = Math.sin((blinkElapsed / dur) * Math.PI);
        } else {
          blinkElapsed = -1;
        }
      }

      applyBodyAnimation(rig, state.animId, expr.params, elapsed, dt);
      // Word gestures run before secondary motion so the feather trails lag the gesture too.
      speechGestures.update(
        rig,
        {
          animId: state.animId,
          time: elapsed,
          speaking: vis.active,
          beat: vis.beat,
          word: vis.word,
          wordStart: vis.wordStart,
          intensity: state.realism,
        },
        dt
      );
      // Must run after the gait solve: it adds deltas, and the gait solve rewrites every
      // primary transform from its own targets each frame.
      secondaryMotion.update(
        rig,
        {
          animId: state.animId,
          time: elapsed,
          cameraWorld: camera.position,
          speech: vis.active ? vis.level : 0,
          pulse: vis.pulse,
          intensity: state.realism,
        },
        dt
      );
      applyFacialExpression(rig, expr.params, elapsed, blinkFactor, dt, vis);
      rigGizmo.update(rig);
    }
    vfxSystem.update(state.abilityId, elapsed);

    // Optional spotlight pulse on highlighted color palette component
    if (state.spotlightPart && now < state.spotlightUntil) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 14);
      const targetMat = materials[state.spotlightPart];
      if (targetMat && 'emissive' in targetMat) {
        targetMat.emissive.setHex(0xf4c44e);
        targetMat.emissiveIntensity = pulse * 0.45;
      }
    } else if (state.spotlightPart) {
      const targetMat = materials[state.spotlightPart];
      if (targetMat && 'emissive' in targetMat) {
        targetMat.emissive.setHex(0x000000);
        targetMat.emissiveIntensity = 0;
      }
      state.spotlightPart = null;
    }

    if (camGoal) {
      camera.position.lerp(camGoal.pos, Math.min(1, dt * 6));
      controls.target.lerp(camGoal.target, Math.min(1, dt * 6));
      if (camera.position.distanceTo(camGoal.pos) < 0.025) {
        camGoal = null;
      }
    }

    controls.autoRotate = state.autoRotate;
    controls.autoRotateSpeed = 1.6;
    controls.update();

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(tick);

  return {
    setCameraPreset(presetId) {
      const p = CAMERA_PRESETS[presetId];
      if (!p) return;
      camGoal = { pos: new THREE.Vector3(...p.pos), target: new THREE.Vector3(...p.target) };
    },
    setAnimation(animId) {
      state.animId = animId;
      if (animId !== 'fly' && animId !== 'glide' && state.abilityId === 'eagleFlight') {
        state.abilityId = null;
      }
    },
    setExpression(expressionId) {
      state.expressionId = expressionId;
    },
    speak(text, opts) {
      return lipSync.speak(text, opts);
    },
    stopSpeech() {
      lipSync.stop();
      speechGestures.reset();
    },
    isSpeaking() {
      return lipSync.isPlaying();
    },
    setRealism(value) {
      state.realism = clampNumber(Number(value), 0, 2);
    },
    setMotionParams(params) {
      setAnimMotionParams(params);
    },
    setAbility(abilityId) {
      state.abilityId = state.abilityId === abilityId ? null : abilityId;
      if (state.abilityId === 'eagleFlight') {
        state.animId = 'fly';
      } else if (state.abilityId === 'featherDash') {
        state.animId = 'sprint';
      }
      return state.abilityId;
    },
    setCostume(costume) {
      materials.hoodie.color.set(costume.colors.hoodie);
      materials.hat.color.set(costume.colors.hat);
      materials.suspender.color.set(costume.colors.suspender);
      materials.shorts.color.set(costume.colors.shorts);
      materials.gogglesFrame.color.set(costume.colors.gogglesFrame);
      materials.gogglesLens.color.set(costume.colors.gogglesLens);
      materials.belt.color.set(costume.colors.belt);
      materials.accessoryAccent.color.set(costume.colors.accent);
      currentAccessory = costume.accessory || 'none';
      rig.setAccessory(currentAccessory);
      vfxSystem.setCostumeVfx(costume.vfx || 'none');
    },
    setPartColor(partKey, hex) {
      if (materials[partKey]) {
        materials[partKey].color.set(hex);
      }
    },
    setAccessory(accessoryId) {
      currentAccessory = accessoryId;
      rig.setAccessory(accessoryId);
    },
    setVfx(vfxId) {
      vfxSystem.setCostumeVfx(vfxId);
    },
    setLod(lodKey) {
      const spec = LOD_SPECS[lodKey];
      if (!spec || lodKey === currentLod) return;
      currentLod = lodKey;
      scene.remove(rig.root);
      speechGestures.reset();
      rig = buildAngkasaCharacter(materials, spec.segments);
      rig.setAccessory(currentAccessory);
      cacheOriginalMaterials(rig.root);
      scene.add(rig.root);
      applyVisualModes();
      if (onStatsUpdate) {
        onStatsUpdate({ lod: currentLod, ...rig.stats });
      }
    },
    setProportionGuide(enabled) {
      propGuide.visible = enabled;
    },
    setRigOverlay(enabled) {
      rigGizmo.group.visible = enabled;
    },
    setWireframe(enabled) {
      state.wireframe = enabled;
      applyVisualModes();
    },
    setSilhouette(enabled) {
      state.silhouette = enabled;
      applyVisualModes();
      return state.silhouette;
    },
    setAutoRotate(enabled) {
      state.autoRotate = enabled;
    },
    setBackdropStyle(style) {
      state.backdrop = style;
      if (style === 'sky') {
        discMat.color.setHex(0x6d8c54);
        hemiLight.intensity = 1.1;
      } else if (style === 'parchment') {
        discMat.color.setHex(0xcbc2b0);
        hemiLight.intensity = 0.98;
      } else {
        discMat.color.setHex(0x3b443d);
        hemiLight.intensity = 0.92;
      }
    },
    highlightPart(partId) {
      const map = {
        headFeathers: 'headFeathers',
        bodyFeathers: 'bodyFeathers',
        wings: 'wings',
        beak: 'beak',
        feet: 'feet',
        hoodie: 'hoodie',
        hat: 'hat',
        shorts: 'shorts',
        belt: 'belt',
        goggles: 'gogglesFrame',
      };
      const prev = state.spotlightPart ? materials[state.spotlightPart] : null;
      if (prev && 'emissive' in prev) {
        prev.emissive.setHex(0x000000);
        prev.emissiveIntensity = 0;
      }
      const key = map[partId];
      if (key && materials[key]) {
        state.spotlightPart = key;
        state.spotlightUntil = performance.now() + 1400;
      }
    },
    setVisible(visible) {
      viewerActive = visible;
      renderer.domElement.style.display = visible ? 'block' : 'none';
      if (visible) resize();
    },
    loadCustomGlb(arrayBuffer, fileName, onLoaded, onError) {
      const loader = new GLTFLoader();
      loader.parse(
        arrayBuffer,
        '',
        (gltf) => {
          if (customGlbRoot) {
            scene.remove(customGlbRoot);
            customGlbRoot = null;
          }
          if (customMixer) {
            customMixer.stopAllAction();
            customMixer = null;
          }
          rig.root.visible = false;

          const model = gltf.scene;
          // Auto-scale to 2.40 HU tall, center X/Z and ground min.y = 0
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = size.y || Math.max(size.x, size.z) || 1;
          const scale = 2.4 / maxDim;
          model.scale.setScalar(scale);
          box.setFromObject(model);
          box.getCenter(center);
          model.position.x -= center.x;
          model.position.z -= center.z;
          model.position.y -= box.min.y;

          let triangles = 0;
          let vertices = 0;
          model.traverse((obj) => {
            if (obj.isMesh && obj.geometry) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              const pos = obj.geometry.attributes.position;
              if (pos) vertices += pos.count;
              if (obj.geometry.index) triangles += obj.geometry.index.count / 3;
              else if (pos) triangles += pos.count / 3;
            }
          });
          customStats = { triangles: Math.round(triangles), vertices: Math.round(vertices) };
          customGlbRoot = model;
          cacheOriginalMaterials(customGlbRoot);
          scene.add(customGlbRoot);

          if (gltf.animations && gltf.animations.length > 0) {
            customMixer = new THREE.AnimationMixer(customGlbRoot);
            const action = customMixer.clipAction(gltf.animations[0]);
            action.play();
          }

          applyVisualModes();
          if (onStatsUpdate) {
            onStatsUpdate({ lod: 'GLB', ...customStats });
          }
          if (onLoaded) {
            onLoaded({ fileName, animCount: gltf.animations ? gltf.animations.length : 0, ...customStats });
          }
        },
        (err) => {
          if (onError) onError(err);
        }
      );
    },
    clearCustomGlb() {
      if (customGlbRoot) {
        scene.remove(customGlbRoot);
        customGlbRoot = null;
      }
      if (customMixer) {
        customMixer.stopAllAction();
        customMixer = null;
      }
      customStats = null;
      rig.root.visible = true;
      applyVisualModes();
      if (onStatsUpdate) {
        onStatsUpdate({ lod: currentLod, ...rig.stats });
      }
    },
    exportGlb(onDone, onError, { download = true } = {}) {
      const exporter = new GLTFExporter();
      const fileName = `Angkasa_Explorer_${currentLod}.glb`;
      exporter.parse(
        customGlbRoot || rig.root,
        (result) => {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          if (download) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
          if (onDone) onDone({ blob, fileName });
        },
        (err) => {
          if (onError) onError(err);
        },
        { binary: true }
      );
    },
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      matBundle.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
