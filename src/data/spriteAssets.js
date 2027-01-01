/**
 * Static ES imports for the full official model sheet WebP and all 20
 * alpha-matted character sprites extracted from Lembar_Model_Karakter_Burung_Angkasa.png.
 * Bundled via Vite so images never hit static-path 403/404 issues.
 */
import modelSheetUrl from '../assets/sprites/model_sheet.webp';

import turnFront from '../assets/sprites/turn_front.png';
import turn3qFront from '../assets/sprites/turn_3q_front.png';
import turnSide from '../assets/sprites/turn_side.png';
import turnBack from '../assets/sprites/turn_back.png';
import turn3qBack from '../assets/sprites/turn_3q_back.png';

import poseWelcome from '../assets/sprites/pose_welcome.png';
import posePointing from '../assets/sprites/pose_pointing.png';
import poseJumping from '../assets/sprites/pose_jumping.png';
import poseThinking from '../assets/sprites/pose_thinking.png';
import poseThumbsup from '../assets/sprites/pose_thumbsup.png';
import poseRunning from '../assets/sprites/pose_running.png';

import exprHappy from '../assets/sprites/expr_happy.png';
import exprExcited from '../assets/sprites/expr_excited.png';
import exprSurprised from '../assets/sprites/expr_surprised.png';
import exprThinking from '../assets/sprites/expr_thinking.png';
import exprWink from '../assets/sprites/expr_wink.png';
import exprLaughing from '../assets/sprites/expr_laughing.png';
import exprSad from '../assets/sprites/expr_sad.png';
import exprAngry from '../assets/sprites/expr_angry.png';
import exprSleepy from '../assets/sprites/expr_sleepy.png';

export { modelSheetUrl };

export const TURNAROUND_SPRITES = {
  turn_front: turnFront,
  turn_3q_front: turn3qFront,
  turn_side: turnSide,
  turn_back: turnBack,
  turn_3q_back: turn3qBack,
};

export const POSE_SPRITES = {
  welcome: poseWelcome,
  pointing: posePointing,
  jump: poseJumping,
  doubleJump: poseJumping,
  thinkingPose: poseThinking,
  thumbsUp: poseThumbsup,
  run: poseRunning,
  sprint: poseRunning,
};

export const EXPRESSION_SPRITES = {
  happy: exprHappy,
  excited: exprExcited,
  surprised: exprSurprised,
  thinking: exprThinking,
  wink: exprWink,
  laughing: exprLaughing,
  sad: exprSad,
  angry: exprAngry,
  sleepy: exprSleepy,
};

export const ALL_SPRITE_URLS = {
  ...TURNAROUND_SPRITES,
  pose_welcome: poseWelcome,
  pose_pointing: posePointing,
  pose_jumping: poseJumping,
  pose_thinking: poseThinking,
  pose_thumbsup: poseThumbsup,
  pose_running: poseRunning,
  expr_happy: exprHappy,
  expr_excited: exprExcited,
  expr_surprised: exprSurprised,
  expr_thinking: exprThinking,
  expr_wink: exprWink,
  expr_laughing: exprLaughing,
  expr_sad: exprSad,
  expr_angry: exprAngry,
  expr_sleepy: exprSleepy,
};
