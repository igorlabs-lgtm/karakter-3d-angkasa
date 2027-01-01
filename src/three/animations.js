/**
 * Realistic Stylized Avian Animation & Secondary Damped Spring Physics Engine
 * Implements:
 * - Second-order damped harmonic springs (ear-flaps, tail fan, rolled hood, scarf, head lag)
 * - 4-phase biomechanical stride (Contact -> Down -> Pass -> Push-Off) on Hip/Knee/Ankle/Toes
 * - Figure-8 aerodynamic eagle wingbeat with tucked recovery upstroke & progressive feather-tip lag
 * - Anticipation crouches (Jump / Take Off) & impact absorption (Landing)
 * - Avian head stabilization & eye saccades (iris darts ~80ms ahead of head tracking)
 * - Live configurable timeScale (0.25x..1.5x) and springIntensity (0.0..1.5)
 */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, mn, mx) {
  return Math.max(mn, Math.min(mx, v));
}

function smoothExp(current, target, rate, dt) {
  return lerp(current, target, 1 - Math.exp(-rate * dt));
}

function easeOutCubic(x) {
  const t = clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(x) {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Second-order damped harmonic oscillator (semi-implicit Euler with stability clamp).
 */
export class Spring1D {
  constructor(initial = 0) {
    this.value = initial;
    this.velocity = 0;
  }

  update(target, dt, stiffness = 140, damping = 12, maxOffset = 0.65) {
    const step = Math.min(dt, 0.033);
    if (step <= 0) return this.value;
    // Sub-step once for extra stability at lower frame rates
    const subDt = step * 0.5;
    for (let i = 0; i < 2; i++) {
      const accel = (target - this.value) * stiffness - this.velocity * damping;
      this.velocity += accel * subDt;
      this.value += this.velocity * subDt;
    }
    this.value = clamp(this.value, target - maxOffset, target + maxOffset);
    return this.value;
  }

  reset(v = 0) {
    this.value = v;
    this.velocity = 0;
  }
}

// Configurable live motion parameters
const motionConfig = {
  timeScale: 1.0,
  springIntensity: 1.0,
};

export function setMotionParams({ timeScale, springIntensity } = {}) {
  if (typeof timeScale === 'number') motionConfig.timeScale = clamp(timeScale, 0.1, 2.5);
  if (typeof springIntensity === 'number') motionConfig.springIntensity = clamp(springIntensity, 0, 2.0);
}

export function getMotionParams() {
  return { ...motionConfig };
}

// Internal stateful solver trackers
const simState = {
  currentAnimId: 'idle',
  animLocalTime: 0,
  scaledTime: 0,
  prevBodyY: 0,
  bodyVelY: 0,
  prevSpineYaw: 0,
  spineYawVel: 0,

  // Avian eye saccade state (eye darts before head follows!)
  nextSaccadeAt: 1.6,
  gazeTargetX: 0,
  gazeTargetY: 0,
  gazeX: 0,
  gazeY: 0,
  headGazeX: 0,
  headGazeY: 0,
  headFollowDelay: 0,
  browBeat: 0,

  // Damped secondary physics springs
  springs: {
    earFlapL: new Spring1D(0),
    earFlapR: new Spring1D(0),
    tailPitch: new Spring1D(0),
    tailYaw: new Spring1D(0),
    hoodPitch: new Spring1D(0),
    scarfWave: new Spring1D(0),
    headStabY: new Spring1D(0),
    headLagYaw: new Spring1D(0),
    headLagPitch: new Spring1D(0),
  },
};

export function applyFacialExpression(rig, exprParams, rawT, blinkFactor, dt = 0.016, vis = null) {
  const { left, right } = rig.eyes;
  const p = exprParams;
  const scaledDt = Math.min(dt, 0.033) * motionConfig.timeScale;
  const t = simState.scaledTime;

  const speaking = !!(vis && vis.active);
  // Eyes stay a touch wider while the character is talking.
  const speakLidBias = speaking ? vis.level * 0.12 : 0;

  // Syllable beats punch the brows and widen the eyes. The envelope decays on its own so a
  // fast sentence reads as lively expression instead of jitter.
  if (vis && vis.beat > 0) simState.browBeat = Math.max(simState.browBeat, vis.beat);
  simState.browBeat *= Math.exp(-Math.min(dt, 0.033) * 5.2);
  const beat = speaking ? simState.browBeat : 0;

  // Eyelid rotations with subtle 15ms left/right asymmetry for organic blink feel
  const blinkL = clamp(Math.max(p.lidTopL, blinkFactor) - speakLidBias - beat * 0.05, 0, 1);
  const blinkR = clamp(Math.max(p.lidTopR, blinkFactor * 0.96) - speakLidBias - beat * 0.04, 0, 1);

  left.lidTop.rotation.x = smoothExp(left.lidTop.rotation.x, lerp(-0.92, 1.52, blinkL), 18, Math.max(scaledDt, 0.004));
  right.lidTop.rotation.x = smoothExp(right.lidTop.rotation.x, lerp(-0.92, 1.52, blinkR), 16.5, Math.max(scaledDt, 0.004));

  left.lidBot.rotation.x = smoothExp(left.lidBot.rotation.x, lerp(0.96, -1.22, p.lidBotL), 16, Math.max(scaledDt, 0.004));
  right.lidBot.rotation.x = smoothExp(right.lidBot.rotation.x, lerp(0.96, -1.22, p.lidBotR), 16, Math.max(scaledDt, 0.004));

  // Avian eye saccades: iris darts quickly (~80ms before head gently tracks!)
  // While speaking the gaze holds longer and darts less — an explaining character keeps eye contact.
  if (rawT >= simState.nextSaccadeAt) {
    simState.nextSaccadeAt = rawT + (speaking ? 2.4 : 1.5) + Math.random() * (speaking ? 2.6 : 1.9);
    const dart = speaking ? 0.4 : 1;
    simState.gazeTargetX = (Math.random() - 0.5) * 0.022 * dart;
    simState.gazeTargetY = (Math.random() - 0.5) * 0.013 * dart;
    simState.headFollowDelay = 0.085;
  }
  simState.gazeX = smoothExp(simState.gazeX, simState.gazeTargetX, 24, Math.min(dt, 0.033));
  simState.gazeY = smoothExp(simState.gazeY, simState.gazeTargetY, 24, Math.min(dt, 0.033));

  if (simState.headFollowDelay > 0) {
    simState.headFollowDelay -= dt;
  } else {
    simState.headGazeX = smoothExp(simState.headGazeX, simState.gazeTargetX * 2.4, 5.5, Math.min(dt, 0.033));
    simState.headGazeY = smoothExp(simState.headGazeY, simState.gazeTargetY * 1.8, 5.5, Math.min(dt, 0.033));
  }

  left.iris.position.x = -left.side * 0.005 + simState.gazeX;
  left.iris.position.y = simState.gazeY;
  right.iris.position.x = -right.side * 0.005 + simState.gazeX;
  right.iris.position.y = simState.gazeY;

  // Subtle iris scale for Surprise / Scared / Excited, punched a little on each spoken beat
  const targetScale = (p.pupilScale || 1.0) + beat * 0.08;
  left.iris.scale.setScalar(smoothExp(left.iris.scale.x, targetScale, 14, Math.min(dt, 0.033)));
  right.iris.scale.setScalar(smoothExp(right.iris.scale.x, targetScale, 14, Math.min(dt, 0.033)));

  // Soft breathing micro-motion on brows, lifted a little while speaking and arched on beats
  const browBreath = Math.sin(t * 2.2) * 0.004 + (speaking ? vis.level * 0.014 : 0);
  const beatLift = beat * 0.055;
  left.brow.position.y = smoothExp(left.brow.position.y, 0.175 + p.browLiftL + browBreath + beatLift, 14, Math.min(dt, 0.033));
  right.brow.position.y = smoothExp(right.brow.position.y, 0.175 + p.browLiftR + browBreath + beatLift * 0.62, 14, Math.min(dt, 0.033));
  left.brow.rotation.z = smoothExp(left.brow.rotation.z, Math.PI / 2 + 0.14 + p.browAngleL - beat * 0.09, 14, Math.min(dt, 0.033));
  right.brow.rotation.z = smoothExp(right.brow.rotation.z, Math.PI / 2 - 0.14 + p.browAngleR + beat * 0.09, 14, Math.min(dt, 0.033));

  // Lower beak jaw opening + lively chatter when laughing/excited
  let beakExtra = Math.sin(t * 2.2) * 0.015;
  if (p.beakOpen > 0.55) {
    beakExtra += Math.sin(t * 14) * 0.045;
  }
  const expressionJaw = clamp((p.beakOpen + beakExtra) * 0.52, 0, 0.58);

  // Speech beats win over the static expression pose, but never cut it off abruptly.
  const jawAngle = speaking ? Math.max(expressionJaw, clamp(vis.jaw * 0.6, 0, 0.6)) : expressionJaw;
  const jawRate = speaking ? 34 : 16;
  rig.lowerJawPivot.rotation.x = smoothExp(rig.lowerJawPivot.rotation.x, jawAngle, jawRate, Math.min(dt, 0.033));

  // Real birds tilt the upper mandible and curl the tongue with the jaw, not just hinge below.
  if (rig.upperBeak) {
    rig.upperBeak.rotation.x = smoothExp(rig.upperBeak.rotation.x, -jawAngle * 0.16 - (speaking ? vis.round * 0.05 : 0), 22, Math.min(dt, 0.033));
  }
  if (rig.tongue) {
    rig.tongue.rotation.x = smoothExp(rig.tongue.rotation.x, -jawAngle * 0.42, 20, Math.min(dt, 0.033));
    rig.tongue.position.y = smoothExp(rig.tongue.position.y, 0.004 + jawAngle * 0.012, 20, Math.min(dt, 0.033));
  }
  // Rounded vowels pinch the jaw inward, spread vowels widen it — reads as real articulation.
  if (speaking) {
    rig.lowerJawPivot.rotation.z = smoothExp(rig.lowerJawPivot.rotation.z, (vis.round - vis.spread) * 0.05, 18, Math.min(dt, 0.033));
    rig.lowerJawPivot.rotation.y = smoothExp(rig.lowerJawPivot.rotation.y, vis.round * 0.04, 18, Math.min(dt, 0.033));
  } else {
    rig.lowerJawPivot.rotation.z = smoothExp(rig.lowerJawPivot.rotation.z, 0, 12, Math.min(dt, 0.033));
    rig.lowerJawPivot.rotation.y = smoothExp(rig.lowerJawPivot.rotation.y, 0, 12, Math.min(dt, 0.033));
  }
}

/**
 * Computes 4-phase biomechanical avian stride angles for a single leg.
 * phase: 0..2PI where 0..PI is swing forward, PI..2PI is planted stance pushing backward.
 */
function solveStrideLeg(phase, ampHip, maxKneeSwing, isRun) {
  // STANCE: sin(phase) >= 0 -> foot planted, hip sweeps front -> back (hipX -amp -> +amp).
  // SWING: sin(phase) < 0 -> foot lifts, knee flexes, leg recovers back -> front.
  const norm = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const hipX = -Math.cos(phase) * ampHip;
  let kneeX = 0, ankleX = 0, toesX = 0;
  if (norm <= Math.PI) {
    const sp = (1 - Math.cos(norm)) / 2; // stance progress 0..1
    kneeX = isRun ? Math.sin(sp * Math.PI) * 0.42 : Math.sin(Math.min(1, sp * 2.2) * Math.PI) * 0.16;
    ankleX = -(hipX + kneeX) * 0.78;
    const push = clamp((sp - 0.68) / 0.32, 0, 1);
    ankleX += push * (isRun ? 0.48 : 0.32);
    toesX = -0.14 * (1 - clamp(sp * 4, 0, 1)) + push * (isRun ? 0.38 : 0.24);
  } else {
    const u = (norm - Math.PI) / Math.PI; // swing progress 0..1
    const bell = Math.sin(u * Math.PI);
    kneeX = Math.pow(bell, 0.78) * maxKneeSwing;
    ankleX = -0.18 * bell - (u > 0.75 ? 0.22 * ((u - 0.75) / 0.25) : 0);
    toesX = 0.26 * bell - (u > 0.8 ? 0.14 * ((u - 0.8) / 0.2) : 0);
  }
  return { hipX, kneeX, ankleX, toesX };
}

/** Vertical reach of a leg chain from hip to sole (for ground pinning). */
function legReach(l) {
  return 0.17 * Math.cos(l.hipX) + 0.20 * Math.cos(l.hipX + l.kneeX) + 0.08 * Math.cos(l.hipX + l.kneeX + l.ankleX);
}

/**
 * Helper to apply leg angles safely (supports both multi-joint rig & legacy fallback).
 */
function setLegTargets(legPivot, hipX, hipZ, kneeX, ankleX, toesX, blend) {
  legPivot.rotation.x = lerp(legPivot.rotation.x, hipX, blend);
  legPivot.rotation.z = lerp(legPivot.rotation.z, hipZ, blend);
  if (legPivot.kneePivot) {
    legPivot.kneePivot.rotation.x = lerp(legPivot.kneePivot.rotation.x, kneeX, blend);
  }
  if (legPivot.anklePivot) {
    legPivot.anklePivot.rotation.x = lerp(legPivot.anklePivot.rotation.x, ankleX, blend);
  }
  if (legPivot.toesPivot) {
    legPivot.toesPivot.rotation.x = lerp(legPivot.toesPivot.rotation.x, toesX, blend);
  }
}

export function applyBodyAnimation(rig, animId, exprParams, rawT, rawDt) {
  const safeDt = Math.min(rawDt, 0.033);
  const dt = safeDt * motionConfig.timeScale;

  // Reset local timer on animation transition for anticipation & landing follow-through
  if (simState.currentAnimId !== animId) {
    simState.currentAnimId = animId;
    simState.animLocalTime = 0;
  } else {
    simState.animLocalTime += dt;
  }
  simState.scaledTime += dt;

  const t = simState.scaledTime;
  const lt = simState.animLocalTime;
  const spInt = motionConfig.springIntensity;
  const { root, hips, spine, neckPivot, headPivot, tailPivot, wingPivots, legPivots, earFlapPivots, hoodPivot, scarfTailGroup } = rig;

  const k = clamp(1 - Math.exp(-13 * Math.max(dt, 0.002)), 0.04, 1);
  const breath = Math.sin(t * 2.2);

  // Neutral baseline pose targets
  const target = {
    rootY: 0,
    rootRotX: 0,
    rootRotY: 0,
    rootRotZ: 0,
    hipsX: 0,
    hipsY: 0.72,
    hipsRotX: 0,
    hipsRotY: 0,
    hipsRotZ: 0,
    spineRotX: 0,
    spineRotY: 0,
    spineRotZ: 0,
    headRotX: (exprParams.headPitch || 0) + (spInt > 0 ? simState.headGazeY : 0),
    headRotY: spInt > 0 ? simState.headGazeX : 0,
    headRotZ: exprParams.headRoll || 0,
    tailRotX: 0,
    tailRotY: 0,
    tailRotZ: 0,
    legL: { hipX: 0, hipZ: 0, kneeX: 0.04, ankleX: -0.04, toesX: 0 },
    legR: { hipX: 0, hipZ: 0, kneeX: 0.04, ankleX: -0.04, toesX: 0 },
    wingLShZ: -0.1,
    wingLShX: 0,
    wingLShY: 0,
    wingLForeZ: -0.06,
    wingLForeX: 0,
    wingRShZ: 0.1,
    wingRShX: 0,
    wingRShY: 0,
    wingRForeZ: 0.06,
    wingRForeX: 0,
    featherFan: 0.16,
    featherLagAmp: 0,
    featherWavePhase: t * 7.5,
  };

  let isAirborne = false;

  switch (animId) {
    case 'idle': {
      target.hipsY = 0.72 + breath * 0.015;
      target.spineRotX = breath * 0.024;
      target.hipsRotZ = Math.sin(t * 0.8) * 0.02;
      target.headRotX += Math.sin(t * 1.1) * 0.026;
      target.headRotY += Math.sin(t * 0.65) * 0.06;
      target.wingLShZ = -0.1 + breath * 0.035;
      target.wingRShZ = 0.1 - breath * 0.035;
      target.tailRotX = Math.sin(t * 2.2 + 0.7) * 0.055;
      target.legL.kneeX = 0.06 - breath * 0.02;
      target.legL.ankleX = -0.06 + breath * 0.02;
      target.legR.kneeX = 0.06 - breath * 0.02;
      target.legR.ankleX = -0.06 + breath * 0.02;
      break;
    }

    case 'walk': {
      const p = t * 5.2;
      const l = solveStrideLeg(p, 0.44, 0.58, false);
      const r = solveStrideLeg(p + Math.PI, 0.44, 0.58, false);
      // Planted leg double-bounce bob (2 bounces per full gait cycle)
      const doubleBounce = Math.abs(Math.sin(p));
      target.hipsX = -Math.sin(p) * 0.032; // Lateral shift over stance leg
      target.hipsRotZ = -Math.sin(p) * 0.048;
      target.hipsRotY = Math.cos(p) * 0.10;
      target.spineRotY = -Math.cos(p) * 0.14; // Counter-rotation
      target.spineRotZ = Math.sin(p) * 0.035;
      target.spineRotX = 0.065 + doubleBounce * 0.02;
      target.groundPin = true;
      target.legL = { ...l, hipZ: -0.02 };
      target.legR = { ...r, hipZ: 0.02 };
      target.wingLShX = Math.cos(p) * 0.36; // opposite to same-side leg
      target.wingRShX = -Math.cos(p) * 0.36;
      target.wingLForeX = Math.min(0, target.wingLShX) * 0.45;
      target.wingRForeX = Math.min(0, target.wingRShX) * 0.45;
      target.wingLShZ = -0.18;
      target.wingRShZ = 0.18;
      target.wingLForeZ = -0.08 + Math.max(0, -Math.cos(p)) * 0.08;
      target.wingRForeZ = 0.08 - Math.max(0, Math.cos(p)) * 0.08;
      target.tailRotX = 0.08 + Math.sin(p * 2) * 0.08;
      target.tailRotY = Math.sin(p) * 0.1;
      break;
    }

    case 'run':
    case 'sprint': {
      const isSprint = animId === 'sprint';
      const spd = isSprint ? 10.4 : 8.2;
      const p = t * spd;
      const l = solveStrideLeg(p, isSprint ? 0.86 : 0.72, isSprint ? 1.05 : 0.9, true);
      const r = solveStrideLeg(p + Math.PI, isSprint ? 0.86 : 0.72, isSprint ? 1.05 : 0.9, true);
      target.hipsX = -Math.sin(p) * 0.038;
      target.rootRotX = 0;
      target.spineRotX = isSprint ? 0.28 : 0.19;
      target.hipsRotX = isSprint ? 0.08 : 0.05;
      target.hipsRotZ = -Math.sin(p) * 0.065;
      target.hipsRotY = Math.cos(p) * 0.16;
      target.spineRotY = -Math.cos(p) * 0.22;
      target.groundPin = true;
      target.aerialLift = Math.max(0, Math.cos(2 * p - 0.3)) * (isSprint ? 0.075 : 0.055);
      target.headRotX += isSprint ? -0.2 : -0.13;
      target.legL = { ...l, hipZ: -0.025 };
      target.legR = { ...r, hipZ: 0.025 };
      target.wingLShX = isSprint ? 0.58 + Math.sin(2 * p) * 0.08 : Math.cos(p) * 0.62;
      target.wingRShX = isSprint ? 0.58 + Math.sin(2 * p) * 0.08 : -Math.cos(p) * 0.62;
      target.wingLForeX = isSprint ? 0 : Math.min(0, target.wingLShX) * 0.55 - 0.15;
      target.wingRForeX = isSprint ? 0 : Math.min(0, target.wingRShX) * 0.55 - 0.15;
      target.wingLShZ = isSprint ? -0.45 : -0.32;
      target.wingRShZ = isSprint ? 0.45 : 0.32;
      target.wingLForeZ = -0.28;
      target.wingRForeZ = 0.28;
      target.featherFan = isSprint ? 0.1 : 0.22;
      target.tailRotX = 0.2 + Math.sin(p * 2) * 0.12;
      break;
    }

    case 'jump':
    case 'doubleJump': {
      isAirborne = true;
      const isDouble = animId === 'doubleJump';
      const cycle = lt < 0.2 ? -1 : ((lt - 0.2) * (isDouble ? 2.4 : 1.75)) % 1;
      if (cycle < 0) {
        // Authentic Anticipation Crouch before leaping!
        const cU = easeInOutQuad(lt / 0.2);
        target.hipsY = 0.72 - cU * 0.125;
        target.spineRotX = cU * 0.26;
        target.legL = { hipX: -0.32 * cU, hipZ: -0.05, kneeX: 0.68 * cU, ankleX: -0.36 * cU, toesX: 0 };
        target.legR = { hipX: -0.32 * cU, hipZ: 0.05, kneeX: 0.68 * cU, ankleX: -0.36 * cU, toesX: 0 };
        target.wingLShZ = -0.28;
        target.wingRShZ = 0.28;
        target.wingLShX = 0.45 * cU;
        target.wingRShX = 0.45 * cU;
        target.headRotX += -0.15 * cU;
      } else {
        const arc = Math.sin(cycle * Math.PI);
        const goingUp = Math.cos(cycle * Math.PI) > 0;
        target.rootY = 0.08 + arc * (isDouble ? 0.62 : 0.48);
        if (isDouble) target.rootRotY = cycle * Math.PI * 2;
        target.hipsY = 0.72;
        target.wingLShZ = goingUp ? -1.35 : -1.05;
        target.wingRShZ = goingUp ? 1.35 : 1.05;
        target.wingLForeZ = goingUp ? -0.38 : -0.18;
        target.wingRForeZ = goingUp ? 0.38 : 0.18;
        target.wingLShX = goingUp ? -0.22 : 0.15;
        target.wingRShX = goingUp ? -0.22 : 0.15;
        // Asymmetric cheerful jump leg tuck
        target.legL = { hipX: -0.45 + (1 - arc) * 0.3, hipZ: -0.08, kneeX: 0.72, ankleX: 0.15, toesX: 0.35 };
        target.legR = { hipX: 0.22 - (1 - arc) * 0.18, hipZ: 0.08, kneeX: 0.48, ankleX: 0.28, toesX: 0.4 };
        target.featherFan = 0.36;
        target.featherLagAmp = 0.22;
        target.tailRotX = goingUp ? -0.22 : 0.28;
      }
      break;
    }

    case 'landing': {
      // Impact absorption curve (deep knee/ankle dip settling smoothly back up)
      const absorb = lt < 0.32 ? Math.sin((lt / 0.32) * Math.PI) : 0;
      const idleLoop = Math.max(0, Math.sin(t * 2.2)) * 0.18;
      const sq = clamp(absorb + (lt > 0.8 ? idleLoop : 0), 0, 1);
      target.hipsY = 0.72 - sq * 0.155;
      target.spineRotX = 0.25 * sq;
      target.headRotX += -0.18 * sq;
      target.legL = { hipX: -0.32 * sq, hipZ: -0.06 * sq, kneeX: 0.68 * sq, ankleX: -0.36 * sq, toesX: 0 };
      target.legR = { hipX: -0.32 * sq, hipZ: 0.06 * sq, kneeX: 0.68 * sq, ankleX: -0.36 * sq, toesX: 0 };
      target.wingLShZ = -0.25 - sq * 0.78;
      target.wingRShZ = 0.25 + sq * 0.78;
      target.tailRotX = 0.28 * sq;
      target.featherFan = 0.3 * sq + 0.16;
      break;
    }

    case 'welcome': {
      target.hipsY = 0.72 + Math.sin(t * 3.0) * 0.018;
      target.wingLShZ = -1.2 + Math.sin(t * 2.8) * 0.08;
      target.wingRShZ = 1.2 - Math.sin(t * 2.8) * 0.08;
      target.wingLForeZ = -0.32;
      target.wingRForeZ = 0.32;
      target.wingLShX = -0.28;
      target.wingRShX = -0.28;
      target.featherFan = 0.32;
      target.spineRotX = -0.06;
      target.headRotZ += 0.06;
      target.legL = { hipX: 0.06, hipZ: -0.07, kneeX: 0.1, ankleX: -0.14, toesX: 0 };
      target.legR = { hipX: -0.08, hipZ: 0.08, kneeX: 0.12, ankleX: -0.06, toesX: 0.12 };
      break;
    }

    case 'pointing': {
      target.hipsY = 0.72 + breath * 0.015;
      target.spineRotY = -0.18;
      target.headRotY += 0.16;
      target.wingRShZ = 1.38;
      target.wingRShX = -0.45;
      target.wingRForeZ = 0.55;
      target.wingLShZ = -0.18;
      target.wingLShX = 0.1;
      target.legR = { hipX: -0.28, hipZ: 0.04, kneeX: 0.38, ankleX: -0.08, toesX: 0.12 };
      target.featherFan = 0.18;
      break;
    }

    case 'thinkingPose': {
      target.hipsY = 0.72 + breath * 0.012;
      target.headRotX += 0.08;
      target.headRotZ += -0.12;
      target.wingRShZ = 0.52;
      target.wingRShX = -1.35;
      target.wingRForeZ = -0.78;
      target.wingRForeX = -0.4;
      target.wingLShZ = -0.16;
      target.wingLShX = 0.15;
      break;
    }

    case 'thumbsUp': {
      target.hipsY = 0.72 + Math.sin(t * 2.5) * 0.014;
      target.wingRShZ = 0.78;
      target.wingRShX = -0.72;
      target.wingRForeZ = -0.18;
      target.wingLShZ = -0.16;
      target.headRotZ += 0.08;
      target.spineRotY = -0.12;
      break;
    }

    case 'waving': {
      target.hipsY = 0.72 + breath * 0.018;
      target.wingRShZ = 1.55 + Math.sin(t * 7.2) * 0.24;
      target.wingRForeZ = 0.25 + Math.sin(t * 7.2 - 0.5) * 0.38; // Fore-wing lags behind shoulder!
      target.wingRShX = -0.18;
      target.wingLShZ = -0.12;
      target.headRotZ += 0.06;
      target.featherLagAmp = 0.14;
      break;
    }

    case 'celebrating':
    case 'happyReact': {
      isAirborne = true;
      const cycle = (t * 2.8) % 1;
      const bounce = Math.sin(cycle * Math.PI);
      target.rootY = bounce * 0.28;
      target.wingLShZ = -1.45 - Math.cos(cycle * Math.PI * 2) * 0.18;
      target.wingRShZ = 1.45 + Math.cos(cycle * Math.PI * 2) * 0.18;
      target.wingLForeZ = -0.25;
      target.wingRForeZ = 0.25;
      target.legL = { hipX: -0.14, hipZ: -0.05, kneeX: 0.4 * bounce, ankleX: -0.1, toesX: 0.2 * bounce };
      target.legR = { hipX: -0.14, hipZ: 0.05, kneeX: 0.4 * bounce, ankleX: -0.1, toesX: 0.2 * bounce };
      target.featherFan = 0.36;
      target.featherLagAmp = 0.2;
      target.tailRotX = Math.sin(t * 10) * 0.18;
      break;
    }

    case 'takeoff': {
      isAirborne = true;
      if (lt < 0.2) {
        // Squat anticipation before launching skyward
        const cU = easeInOutQuad(lt / 0.2);
        target.hipsY = 0.72 - cU * 0.13;
        target.spineRotX = 0.28 * cU;
        target.legL = { hipX: -0.34 * cU, hipZ: -0.05, kneeX: 0.7 * cU, ankleX: -0.36 * cU, toesX: 0 };
        target.legR = { hipX: -0.34 * cU, hipZ: 0.05, kneeX: 0.7 * cU, ankleX: -0.36 * cU, toesX: 0 };
        target.wingLShZ = -0.3;
        target.wingRShZ = 0.3;
      } else {
        const u = ((lt - 0.2) * 2.1) % 1;
        const downstroke = u < 0.42;
        const sU = downstroke ? easeOutCubic(u / 0.42) : easeInOutQuad((u - 0.42) / 0.58);
        const flap = downstroke ? lerp(0.58, -0.52, sU) : lerp(-0.52, 0.58, sU);
        const foreFold = downstroke ? 0.0 : Math.sin(((u - 0.42) / 0.58) * Math.PI) * 0.52;
        target.rootY = 0.22 + Math.sin((u - 0.14) * Math.PI * 2) * 0.14 + 0.12;
        target.rootRotX = -0.18;
        target.wingLShZ = -1.28 - flap;
        target.wingRShZ = 1.28 + flap;
        target.wingLShX = downstroke ? lerp(0.18, -0.34, sU) : lerp(-0.34, 0.18, sU);
        target.wingRShX = target.wingLShX;
        target.wingLForeZ = -0.32 + foreFold;
        target.wingRForeZ = 0.32 - foreFold;
        target.legL = { hipX: 0.35, hipZ: -0.04, kneeX: 0.55, ankleX: 0.35, toesX: 0.48 };
        target.legR = { hipX: 0.35, hipZ: 0.04, kneeX: 0.55, ankleX: 0.35, toesX: 0.48 };
        target.featherFan = downstroke ? 0.42 : 0.18;
        target.featherLagAmp = 0.32;
        target.featherWavePhase = u * Math.PI * 2;
      }
      break;
    }

    case 'glide': {
      isAirborne = true;
      const bank = Math.sin(t * 1.15) * 0.22;
      target.rootY = 0.44 + Math.sin(t * 1.8) * 0.12;
      target.rootRotX = 0.3;
      target.rootRotZ = bank;
      target.wingLShZ = -1.44 + Math.sin(t * 2.6) * 0.04;
      target.wingRShZ = 1.44 - Math.sin(t * 2.6 + 0.3) * 0.04;
      target.wingLForeZ = -0.32;
      target.wingRForeZ = 0.32;
      target.wingLShX = -0.14;
      target.wingRShX = -0.14;
      target.legL = { hipX: 0.42, hipZ: -0.04, kneeX: 0.72, ankleX: 0.35, toesX: 0.52 };
      target.legR = { hipX: 0.42, hipZ: 0.04, kneeX: 0.72, ankleX: 0.35, toesX: 0.52 };
      target.headRotX += -0.26;
      // Rudder tail steering opposing the roll angle!
      target.tailRotX = 0.36;
      target.tailRotY = -bank * 0.55;
      target.tailRotZ = bank * 0.35;
      target.featherFan = 0.4;
      target.featherLagAmp = 0.08;
      break;
    }

    case 'fly': {
      // TRUE FIGURE-8 AERODYNAMIC WINGBEAT (Fast wide downstroke + tucked recovery upstroke + delayed body lift!)
      isAirborne = true;
      const freq = 1.45;
      const u = (t * freq) % 1;
      const downstroke = u < 0.38;
      const p = downstroke ? easeOutCubic(u / 0.38) : easeInOutQuad((u - 0.38) / 0.62);

      // Wing sweep elevation (+0.58 up to -0.52 down relative to horizontal spread)
      const stroke = downstroke ? lerp(0.58, -0.52, p) : lerp(-0.52, 0.58, p);
      // Forward-backward sweep creates true Figure-8 wingtip path
      const sweepX = downstroke ? lerp(0.24, -0.36, p) : lerp(-0.36, 0.24, p);
      // Fore-wing tucks inward during upstroke to minimize air drag
      const foreFold = downstroke ? 0.0 : Math.sin(((u - 0.38) / 0.62) * Math.PI) * 0.58;
      // Body lifts ~90ms AFTER peak downstroke for real aerodynamic weight
      const bodyLift = Math.sin((u - 0.16) * Math.PI * 2);

      target.rootY = 0.48 + bodyLift * 0.18;
      target.rootRotX = 0.38 - bodyLift * 0.08;
      target.rootRotZ = Math.sin(t * 1.1) * 0.08;
      target.wingLShZ = -1.25 - stroke;
      target.wingRShZ = 1.25 + stroke;
      target.wingLShX = sweepX;
      target.wingRShX = sweepX;
      target.wingLForeZ = -0.32 + foreFold;
      target.wingRForeZ = 0.32 - foreFold;
      target.legL = { hipX: 0.48, hipZ: -0.04, kneeX: 0.78, ankleX: 0.38, toesX: 0.58 };
      target.legR = { hipX: 0.48, hipZ: 0.04, kneeX: 0.78, ankleX: 0.38, toesX: 0.58 };
      target.headRotX += -0.32 + bodyLift * 0.06;
      target.tailRotX = 0.3 + Math.sin((u - 0.12) * Math.PI * 2) * 0.12;
      target.featherFan = downstroke ? 0.42 : 0.15;
      target.featherLagAmp = 0.36;
      target.featherWavePhase = u * Math.PI * 2;
      break;
    }

    case 'dive': {
      isAirborne = true;
      target.rootY = 0.52 + Math.sin(t * 3.8) * 0.04;
      target.rootRotX = 0.92;
      target.wingLShZ = -0.32;
      target.wingRShZ = 0.32;
      target.wingLShX = 0.65;
      target.wingRShX = 0.65;
      target.legL = { hipX: 0.55, hipZ: -0.03, kneeX: 0.85, ankleX: 0.4, toesX: 0.6 };
      target.legR = { hipX: 0.55, hipZ: 0.03, kneeX: 0.85, ankleX: 0.4, toesX: 0.6 };
      target.headRotX += -0.62;
      target.tailRotX = 0.48;
      target.featherFan = 0.03;
      target.featherLagAmp = 0.1;
      break;
    }

    case 'airBrake': {
      isAirborne = true;
      target.rootY = 0.32 + Math.sin(t * 4.2) * 0.06;
      target.rootRotX = -0.28;
      target.wingLShZ = -1.6;
      target.wingRShZ = 1.6;
      target.wingLForeZ = -0.5;
      target.wingRForeZ = 0.5;
      target.wingLShX = -0.4;
      target.wingRShX = -0.4;
      target.legL = { hipX: -0.4, hipZ: -0.06, kneeX: 0.35, ankleX: -0.1, toesX: -0.18 };
      target.legR = { hipX: -0.4, hipZ: 0.06, kneeX: 0.35, ankleX: -0.1, toesX: -0.18 };
      target.tailRotX = -0.35;
      target.featherFan = 0.46;
      target.featherLagAmp = 0.18;
      break;
    }

    case 'featherAttack': {
      isAirborne = true;
      target.rootY = 0.14;
      target.rootRotY = t * 9.5;
      target.wingLShZ = -1.35;
      target.wingRShZ = 1.35;
      target.wingLForeZ = -0.32;
      target.wingRForeZ = 0.32;
      target.legL = { hipX: 0.15, hipZ: -0.06, kneeX: 0.65, ankleX: 0.25, toesX: 0.4 };
      target.legR = { hipX: 0.15, hipZ: 0.06, kneeX: 0.65, ankleX: 0.25, toesX: 0.4 };
      target.featherFan = 0.44;
      target.featherLagAmp = 0.26;
      break;
    }

    case 'sleepAnim': {
      const slow = Math.sin(t * 1.4);
      target.hipsY = 0.68 + slow * 0.015;
      target.spineRotX = 0.14 + slow * 0.025;
      target.headRotX += 0.24 + slow * 0.04;
      target.headRotZ += 0.14;
      target.wingLShZ = -0.05;
      target.wingRShZ = 0.05;
      target.wingLShX = -0.35;
      target.wingRShX = -0.35;
      target.legL = { hipX: -0.12, hipZ: -0.03, kneeX: 0.24, ankleX: -0.12, toesX: 0 };
      target.legR = { hipX: -0.12, hipZ: 0.03, kneeX: 0.24, ankleX: -0.12, toesX: 0 };
      break;
    }

    default:
      break;
  }

  // Smooth interpolation of primary skeleton
  root.position.y = lerp(root.position.y, target.rootY, k);
  root.rotation.x = lerp(root.rotation.x, target.rootRotX, k);
  root.rotation.z = lerp(root.rotation.z, target.rootRotZ, k);
  if (animId === 'featherAttack' || animId === 'doubleJump') {
    root.rotation.y = target.rootRotY;
  } else {
    root.rotation.y = lerp(root.rotation.y, 0, k);
  }

  const groundedAnims = ['idle','walk','run','sprint','landing','welcome','pointing','thinkingPose','thumbsUp','waving','sleepAnim'];
  const locomotion = animId === 'walk' || animId === 'run' || animId === 'sprint';
  if (target.groundPin || (groundedAnims.includes(animId) && !locomotion)) {
    const reach = Math.max(legReach(target.legL), legReach(target.legR));
    target.hipsY = reach + 0.27 + (target.aerialLift || 0);
  }
  if (locomotion) {
    hips.position.x = target.hipsX;
    hips.position.y = target.hipsY;
    hips.rotation.y = target.hipsRotY;
    hips.rotation.z = target.hipsRotZ;
  }
  hips.position.x = lerp(hips.position.x, target.hipsX, locomotion ? 1 : k);
  hips.position.y = lerp(hips.position.y, target.hipsY, locomotion ? 1 : k);
  hips.rotation.x = lerp(hips.rotation.x, target.hipsRotX, k);
  hips.rotation.y = lerp(hips.rotation.y, target.hipsRotY, k);
  hips.rotation.z = lerp(hips.rotation.z, target.hipsRotZ, k);

  spine.rotation.x = lerp(spine.rotation.x, target.spineRotX, k);
  spine.rotation.y = lerp(spine.rotation.y, target.spineRotY, k);
  spine.rotation.z = lerp(spine.rotation.z, target.spineRotZ, k);

  // Compute body vertical & rotational velocity to drive realistic secondary springs
  const currentBodyY = root.position.y + hips.position.y;
  if (dt > 0.001) {
    simState.bodyVelY = clamp((currentBodyY - simState.prevBodyY) / dt, -5, 5);
    simState.spineYawVel = clamp((spine.rotation.y - simState.prevSpineYaw) / dt, -6, 6);
  }
  simState.prevBodyY = currentBodyY;
  simState.prevSpineYaw = spine.rotation.y;

  // --- DAMPED SECONDARY SPRING PHYSICS (ear-flaps, tail, hood, scarf, avian head stabilization) ---
  const sp = simState.springs;
  const turb = isAirborne ? Math.sin(t * 11.5) * 0.14 : Math.sin(t * 4.5) * 0.015;
  const earFlapLOut = sp.earFlapL.update(-simState.bodyVelY * 0.18 + turb, dt, 150, 11) * spInt;
  const earFlapROut = sp.earFlapR.update(-simState.bodyVelY * 0.18 - turb, dt, 150, 11) * spInt;
  const tailLagX = sp.tailPitch.update(-simState.bodyVelY * 0.22 + turb * 0.5, dt, 130, 10) * spInt;
  const tailLagY = sp.tailYaw.update(-simState.spineYawVel * 0.12, dt, 120, 10) * spInt;
  const hoodLagX = sp.hoodPitch.update(-simState.bodyVelY * 0.16, dt, 170, 13) * spInt;
  const scarfLagX = sp.scarfWave.update((isAirborne ? 0.42 : 0.08) + Math.abs(simState.bodyVelY) * 0.12 + turb * 1.1, dt, 120, 8) * spInt;

  // Avian Head Stabilization: gently counter-damp body vertical bobbing & lag yaw
  const headStab = sp.headStabY.update(-(hips.position.y - 0.72) * 0.45, dt, 150, 15) * spInt;
  const headLagY = sp.headLagYaw.update(-simState.spineYawVel * 0.045, dt, 140, 14) * spInt;
  const headLagP = sp.headLagPitch.update(-simState.bodyVelY * 0.035, dt, 140, 14) * spInt;

  headPivot.position.y = lerp(headPivot.position.y, 0.42 + headStab * 0.35, k);
  headPivot.rotation.x = lerp(headPivot.rotation.x, target.headRotX + headLagP, k);
  headPivot.rotation.y = lerp(headPivot.rotation.y, target.headRotY + headLagY, k);
  headPivot.rotation.z = lerp(headPivot.rotation.z, target.headRotZ, k);
  neckPivot.rotation.y = lerp(neckPivot.rotation.y, target.headRotY * 0.28, k);

  tailPivot.rotation.x = lerp(tailPivot.rotation.x, target.tailRotX + tailLagX, k);
  tailPivot.rotation.y = lerp(tailPivot.rotation.y, target.tailRotY + tailLagY, k);
  tailPivot.rotation.z = lerp(tailPivot.rotation.z, target.tailRotZ, k);

  // Apply secondary springs to Aviator Ear-Flaps, Rolled Hood, and Sky Pilot Scarf
  if (earFlapPivots) {
    earFlapPivots.left.rotation.z = -Math.abs(earFlapLOut) * 0.55 - earFlapLOut * 0.2;
    earFlapPivots.left.rotation.x = earFlapLOut * 0.45;
    earFlapPivots.right.rotation.z = Math.abs(earFlapROut) * 0.55 - earFlapROut * 0.2;
    earFlapPivots.right.rotation.x = earFlapROut * 0.45;
  }
  if (hoodPivot) {
    hoodPivot.rotation.x = clamp(hoodLagX * 0.55, -0.25, 0.35);
  }
  if (scarfTailGroup) {
    scarfTailGroup.rotation.x = clamp(scarfLagX * 0.85, -0.25, 0.95);
    scarfTailGroup.rotation.z = Math.sin(t * 7.2) * (isAirborne ? 0.16 : 0.04) * spInt;
  }

  // Apply articulated Hip -> Knee -> Ankle -> Toes angles
  // Legs follow the pelvis so the feet stay anchored to the body
  if (groundedAnims.includes(animId)) {
    const hy = hips.rotation.y, hz = hips.rotation.z;
    legPivots.left.position.set(hips.position.x - 0.205 * Math.cos(hy), hips.position.y - 0.27 - 0.205 * Math.sin(hz), 0.205 * Math.sin(hy));
    legPivots.right.position.set(hips.position.x + 0.205 * Math.cos(hy), hips.position.y - 0.27 + 0.205 * Math.sin(hz), -0.205 * Math.sin(hy));
  }
  if (!groundedAnims.includes(animId)) {
    for (const [leg, sx] of [[legPivots.left, -0.205], [legPivots.right, 0.205]]) {
      leg.position.x = lerp(leg.position.x, sx, k);
      leg.position.y = lerp(leg.position.y, 0.45, k);
      leg.position.z = lerp(leg.position.z, 0, k);
    }
  }
  const legBlend = locomotion ? 1 : clamp(k * 1.15, 0.08, 1);
  setLegTargets(legPivots.left, target.legL.hipX, target.legL.hipZ, target.legL.kneeX, target.legL.ankleX, target.legL.toesX, legBlend);
  setLegTargets(legPivots.right, target.legR.hipX, target.legR.hipZ, target.legR.kneeX, target.legR.ankleX, target.legR.toesX, legBlend);

  // Wings & Progressive Feather-Tip Lag
  const { left: wL, right: wR } = wingPivots;
  wL.shoulderPivot.rotation.z = lerp(wL.shoulderPivot.rotation.z, target.wingLShZ, k);
  wL.shoulderPivot.rotation.x = lerp(wL.shoulderPivot.rotation.x, target.wingLShX, k);
  wL.shoulderPivot.rotation.y = lerp(wL.shoulderPivot.rotation.y, target.wingLShY, k);
  wL.forePivot.rotation.z = lerp(wL.forePivot.rotation.z, target.wingLForeZ, k);
  wL.forePivot.rotation.x = lerp(wL.forePivot.rotation.x, target.wingLForeX, k);

  wR.shoulderPivot.rotation.z = lerp(wR.shoulderPivot.rotation.z, target.wingRShZ, k);
  wR.shoulderPivot.rotation.x = lerp(wR.shoulderPivot.rotation.x, target.wingRShX, k);
  wR.shoulderPivot.rotation.y = lerp(wR.shoulderPivot.rotation.y, target.wingRShY, k);
  wR.forePivot.rotation.z = lerp(wR.forePivot.rotation.z, target.wingRForeZ, k);
  wR.forePivot.rotation.x = lerp(wR.forePivot.rotation.x, target.wingRForeX, k);

  [wL, wR].forEach((w) => {
    w.primaryFeathers.forEach((pf, idx) => {
      const spread = (idx - 2) * target.featherFan;
      const tipLag = Math.sin(target.featherWavePhase - idx * 0.38) * target.featherLagAmp * spInt;
      pf.rotation.x = lerp(pf.rotation.x, spread * 0.65 + tipLag * 0.55, k);
      pf.rotation.z = lerp(pf.rotation.z, w.side * (0.12 + spread * 0.14 + tipLag * 0.45), k);
    });
    // Finger feathers of the wing-tip "hand" splay open as the wing lifts, close when folded.
    (w.fingerFeathers || []).forEach((ff) => {
      const base = ff.userData.baseX || 0;
      ff.rotation.x = lerp(ff.rotation.x, base * (0.72 + target.featherFan * 0.85), k);
    });
  });
}
