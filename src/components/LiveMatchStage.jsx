import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Pause, Play, SkipForward, Star } from 'lucide-react';
import { SPORTS } from '../data/sportsConfig.js';
import {
  playBigImpactSfx,
  playCatchSfx,
  playDropClangSfx,
  playHitContactSfx,
  playInterceptSfx,
  playScoreSfx,
  playWhistleSfx
} from '../utils/soundFx.js';

const VIEW_W = 820;
const VIEW_H = 350;
const WORLD_W = 1040;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function clamp01(t) {
  return Math.max(0, Math.min(1, t));
}

function smoothstep(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function createInitialWorld() {
  const mkActor = (x, y, facingRight) => ({
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    animCycle: Math.random() * 6,
    facingRight,
    armState: 'idle',
    lean: 0,
    hasBall: false
  });

  return {
    initializedSport: null,
    camX: (WORLD_W - VIEW_W) / 2,
    userActors: Array.from({ length: 5 }, (_, i) => mkActor(340, 140 + i * 36, true)),
    oppActors: Array.from({ length: 5 }, (_, i) => mkActor(680, 140 + i * 36, false)),
    extraFielders: Array.from({ length: 4 }, (_, i) => mkActor(520, 140 + i * 35, false)),
    referee: { x: 520, y: 112, vx: 0, vy: 0, animCycle: 0, signal: 'none', text: '' },
    particles: [],
    floatingTag: null, // { x, y, text, bg, fg, age }
    phaseSfxTriggered: { snap: false, arrival: false, whistle: false }
  };
}

function steerActor(actor, tx, ty, maxSpeed, dt, forceFacing = null) {
  const dx = tx - actor.x;
  const dy = ty - actor.y;
  const dist = Math.hypot(dx, dy);

  let desiredVx = 0;
  let desiredVy = 0;
  if (dist > 1.5) {
    const arriveFactor = dist < 34 ? dist / 34 : 1;
    const spd = maxSpeed * arriveFactor;
    desiredVx = (dx / dist) * spd;
    desiredVy = (dy / dist) * spd;
  }

  const blend = Math.min(1, dt * 9.5);
  actor.vx += (desiredVx - actor.vx) * blend;
  actor.vy += (desiredVy - actor.vy) * blend;
  actor.x += actor.vx * dt;
  actor.y += actor.vy * dt;

  const groundSpeed = Math.hypot(actor.vx, actor.vy);
  actor.animCycle += dt * (1.8 + groundSpeed * 0.055);
  actor.lean = clamp(actor.vx * 0.0014, -0.17, 0.17);

  if (forceFacing !== null) {
    actor.facingRight = forceFacing;
  } else if (Math.abs(actor.vx) > 10) {
    actor.facingRight = actor.vx > 0;
  }
}

function spawnBurstParticles(world, x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 35 + Math.random() * 75;
    world.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.65 - 20,
      life: 0.55 + Math.random() * 0.25,
      age: 0,
      color,
      size: 2.5 + Math.random() * 2.5
    });
  }
}

function updateAndDrawParticles(ctx, world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 120 * dt;
    const alpha = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (world.floatingTag) {
    world.floatingTag.age += dt;
    if (world.floatingTag.age > 1.35) {
      world.floatingTag = null;
    } else {
      const ft = world.floatingTag;
      const lift = Math.min(18, ft.age * 24);
      ctx.save();
      ctx.translate(ft.x, ft.y - 44 - lift);
      const wBox = Math.max(78, ft.text.length * 7.8 + 20);
      ctx.fillStyle = ft.bg;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-wBox / 2, -12, wBox, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ft.fg;
      ctx.font = '700 10.5px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, 0, 3);
      ctx.restore();
    }
  }
}

function drawFluidAthlete(ctx, actor, teamColor, trimColor, skinColor, numberTxt, sportId, opts = {}) {
  const { scale = 1, isGoalie = false, hasBat = false, highlightRing = null } = opts;
  const speed = Math.hypot(actor.vx, actor.vy);
  const runAmp = isGoalie ? 0 : clamp(speed / 135, 0, 1);
  const stride = Math.sin(actor.animCycle) * 6.5 * runAmp;
  const bob = Math.abs(Math.cos(actor.animCycle)) * 2.5 * runAmp + Math.sin(actor.animCycle * 0.7) * 0.6;
  const dir = actor.facingRight ? 1 : -1;

  ctx.save();
  ctx.translate(actor.x, actor.y);
  ctx.scale(scale, scale);

  // Ground contact shadow (shrinks slightly as actor jumps higher!)
  const shadowScale = clamp(1 - actor.z * 0.012, 0.5, 1);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 4, (isGoalie ? 14 : 11.5) * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (highlightRing) {
    ctx.strokeStyle = highlightRing;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 4, 16, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Lift body by jump height z & apply fluid forward sprint lean
  ctx.translate(0, -actor.z - bob);
  ctx.rotate(actor.lean);

  // Legs / Goalie Pads
  if (isGoalie) {
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = teamColor;
    ctx.lineWidth = 2;
    ctx.fillRect(-11, -9, 9.5, 12);
    ctx.strokeRect(-11, -9, 9.5, 12);
    ctx.fillRect(1.5, -9, 9.5, 12);
    ctx.strokeRect(1.5, -9, 9.5, 12);
  } else {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-3.5, -7);
    ctx.lineTo(-4.5 + stride, 2.5);
    ctx.moveTo(3.5, -7);
    ctx.lineTo(4.5 - stride, 2.5);
    ctx.stroke();

    // Cleats / Sneakers / Skates
    ctx.fillStyle = sportId === 'hockey' ? '#e2e8f0' : '#ffffff';
    ctx.fillRect(-6.5 + stride, 1.5, 5, 2.8);
    ctx.fillRect(2.5 - stride, 1.5, 5, 2.8);
  }

  // Back Arm
  ctx.strokeStyle = skinColor || '#e0a96d';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (actor.armState === 'reach') {
    ctx.moveTo(-dir * 6, -18);
    ctx.lineTo(dir * 8, -31);
  } else if (actor.armState === 'celebrate') {
    ctx.moveTo(-7, -19);
    ctx.lineTo(-13, -33);
  } else {
    ctx.moveTo(-dir * 6, -18);
    ctx.lineTo(-dir * 8 - stride * 0.7, -10);
  }
  ctx.stroke();

  // Hockey Stick or Baseball Bat
  if (sportId === 'hockey') {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(dir * 5, -13);
    ctx.lineTo(dir * 16, 3);
    ctx.lineTo(dir * 23, 3);
    ctx.stroke();
  } else if (hasBat) {
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(dir * 7, -15);
    ctx.lineTo(-dir * 7, -34);
    ctx.stroke();
  }

  // Jersey Torso
  ctx.fillStyle = teamColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-10.5, -22.5, 21, 16.5, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = trimColor;
  ctx.fillRect(-9.5, -9.5, 19, 2.8);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 8.5px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(numberTxt ?? ''), 0, -11.8);

  // Front Arm (Reaching for pass, throwing, tucking ball, or pumping in stride)
  ctx.strokeStyle = skinColor || '#e0a96d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (actor.armState === 'reach') {
    ctx.moveTo(dir * 6, -18);
    ctx.lineTo(dir * 13, -29);
  } else if (actor.armState === 'throw') {
    ctx.moveTo(dir * 6, -19);
    ctx.lineTo(-dir * 9, -29);
  } else if (actor.armState === 'celebrate') {
    ctx.moveTo(7, -19);
    ctx.lineTo(13, -33);
  } else if (actor.hasBall) {
    ctx.moveTo(dir * 6, -18);
    ctx.lineTo(dir * 9, -13);
  } else {
    ctx.moveTo(dir * 6, -18);
    ctx.lineTo(dir * 8 + stride * 0.7, -10);
  }
  ctx.stroke();

  // Tucked Ball if actor currently has possession!
  if (actor.hasBall && sportId !== 'hockey') {
    ctx.fillStyle = sportId === 'football' ? '#92400e' : sportId === 'basketball' ? '#f97316' : '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    if (sportId === 'football') {
      ctx.ellipse(dir * 9.5, -13.5, 5.5, 3.6, dir * 0.3, 0, Math.PI * 2);
    } else {
      ctx.arc(dir * 10, -13, sportId === 'basketball' ? 5.5 : 3.6, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }

  // Oversized Expressive Bobble-Head
  const headY = -33.5;
  ctx.fillStyle = skinColor || '#e0a96d';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, headY, 10.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (sportId === 'football' || sportId === 'hockey') {
    ctx.fillStyle = isGoalie ? '#f8fafc' : teamColor;
    ctx.beginPath();
    ctx.arc(0, headY - 2, 11.2, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = isGoalie ? teamColor : '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(dir * 4, headY + 1);
    ctx.lineTo(dir * 11.5, headY + 1);
    ctx.lineTo(dir * 10.5, headY + 5.5);
    ctx.stroke();
  } else if (sportId === 'baseball') {
    ctx.fillStyle = teamColor;
    ctx.beginPath();
    ctx.arc(0, headY - 2.5, 10.8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trimColor;
    ctx.fillRect(actor.facingRight ? 2 : -14, headY - 4.5, 12, 2.8);
  } else {
    ctx.fillStyle = trimColor;
    ctx.fillRect(-9.5, headY - 6.8, 19, 3.2);
  }

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(dir * 4.8, headY - 0.8, 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFieldOfficial(ctx, ref, sportId) {
  ctx.save();
  ctx.translate(ref.x, ref.y);

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 9, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-5, -6, 4, 8);
  ctx.fillRect(1, -6, 4, 8);

  // Striped Ref Shirt (or Navy Umpire Pullover in Baseball)
  ctx.fillStyle = sportId === 'baseball' ? '#1e3a8a' : '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-8.5, -20, 17, 14.5, 4);
  ctx.fill();
  ctx.stroke();

  if (sportId !== 'baseball') {
    ctx.fillStyle = '#0f172a';
    for (let sx = -5; sx <= 5; sx += 4) {
      ctx.fillRect(sx, -19, 2, 12.5);
    }
    if (sportId === 'hockey') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-8.5, -15, 3, 3);
      ctx.fillRect(5.5, -15, 3, 3);
    }
  }

  // Referee Signal Arms!
  ctx.strokeStyle = '#f1c27d';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (ref.signal === 'td') {
    // Both arms straight up!
    ctx.moveTo(-7, -18);
    ctx.lineTo(-9, -35);
    ctx.moveTo(7, -18);
    ctx.lineTo(9, -35);
  } else if (ref.signal === 'incomplete') {
    // Waving incomplete / safe horizontally!
    const wave = Math.sin(ref.animCycle * 6) * 4;
    ctx.moveTo(-7, -16);
    ctx.lineTo(-17, -16 + wave);
    ctx.moveTo(7, -16);
    ctx.lineTo(17, -16 - wave);
  } else if (ref.signal === 'out') {
    // Punch-out call!
    ctx.moveTo(7, -17);
    ctx.lineTo(17, -25);
  } else {
    ctx.moveTo(-7, -17);
    ctx.lineTo(-9, -10);
    ctx.moveTo(7, -17);
    ctx.lineTo(9, -10);
  }
  ctx.stroke();

  // Head + Cap
  ctx.fillStyle = '#f1c27d';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -28.5, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, -30, 8.6, Math.PI, Math.PI * 2);
  ctx.fill();

  if (ref.text) {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    const tw = ref.text.length * 6.5 + 14;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, -52, tw, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '700 8.5px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ref.text, 0, -41);
  }

  ctx.restore();
}

function drawProjectileWithShadow(ctx, x, groundY, z, sportId, isBigImpact) {
  // Ground shadow gives instant 3D depth cue for lobs, drops & fly balls!
  const shadowScale = clamp(1 - z * 0.008, 0.35, 1);
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, 7.5 * shadowScale, 3 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawY = groundY - z;
  if (isBigImpact && z > 4) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.38)';
    ctx.beginPath();
    ctx.arc(x, drawY, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(x, drawY);
  if (sportId === 'football') {
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(3, 0);
    ctx.stroke();
  } else if (sportId === 'basketball') {
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (sportId === 'hockey') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawStadiumGrandstand(ctx, worldW, topH, camX, clockSec, teamColors, bannerTitle) {
  const sky = ctx.createLinearGradient(0, 0, 0, topH);
  sky.addColorStop(0, '#09152b');
  sky.addColorStop(1, '#172e54');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, worldW, topH);

  // Floodlight towers
  [180, 520, 860].forEach((lx) => {
    const g = ctx.createRadialGradient(lx, 10, 2, lx, 10, 70);
    g.addColorStop(0, 'rgba(255,253,220,0.82)');
    g.addColorStop(1, 'rgba(255,253,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 70, 0, 140, topH);
  });

  // Animated spectators cheering in waves
  ctx.fillStyle = '#0f1f3a';
  ctx.fillRect(0, 24, worldW, topH - 24);
  for (let cx = 14; cx < worldW; cx += 15) {
    for (let cy = 31; cy < topH - 14; cy += 10) {
      const wave = Math.sin(clockSec * 5 + cx * 0.04 + cy * 0.1) * 1.6;
      ctx.fillStyle = (cx + cy) % 3 === 0 ? teamColors.primary : (cx + cy) % 2 === 0 ? '#fbbf24' : '#cbd5e1';
      ctx.beginPath();
      ctx.arc(cx - camX * 0.06, cy + wave, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // LED Ribbon Board
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, topH - 13, worldW, 13);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 9px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(bannerTitle, worldW / 2, topH - 3.5);
}

function drawCalloutPill(ctx, viewW, callout, isImpact) {
  if (!callout) return;
  ctx.save();
  const bw = Math.max(138, callout.length * 9.5 + 30);
  const bx = viewW / 2 - bw / 2;
  const by = 10;
  ctx.fillStyle = isImpact ? '#fbbf24' : '#0f172a';
  ctx.strokeStyle = isImpact ? '#0f172a' : '#fbbf24';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 24, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isImpact ? '#0f172a' : '#ffffff';
  ctx.font = '700 12px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(callout, viewW / 2, by + 16);
  ctx.restore();
}

// ===========================================================================
// 1. FLUID AMERICAN FOOTBALL BROADCAST SIMULATION
// ===========================================================================
function stepAndDrawFootball(ctx, world, evt, phase, dt, nowSec, teamColors, starters) {
  const topH = 74;
  const fTop = topH;
  const fH = VIEW_H - fTop;

  const ezW = WORLD_W * 0.085;
  const playW = WORLD_W - ezW * 2;
  const losX = WORLD_W * (evt.scrimmageX ?? 0.35);
  const fdX = WORLD_W * (evt.firstDownX ?? 0.45);
  const userHasBall = evt.possession === 'user';
  const dir = userHasBall ? 1 : -1;

  const [fx, fy] = evt.ballFrom || [0.35, 0.5];
  const [cxN, cyN] = evt.catchSpot || evt.ballTo || [0.55, 0.4];
  const [exN, eyN] = evt.endSpot || evt.ballTo || [0.65, 0.45];

  const startPos = [WORLD_W * fx, fTop + fH * fy];
  const catchPos = [WORLD_W * cxN, fTop + fH * cyN];
  const endPos = [WORLD_W * exN, fTop + fH * eyN];

  const isPass = (evt.playType || '').includes('pass');
  const isRush = (evt.playType || '').includes('rush');
  const isKick = evt.playType === 'fg' || evt.playType === 'punt' || evt.playType === 'kickoff';
  const targetIdx = evt.targetIdx ?? 2;
  const intIdx = evt.interceptorIdx ?? 4;

  // Phase Breakdown:
  // 0.00 -> 0.24: Pre-Snap Lineup & Cadence ("SET... HUT!")
  // 0.24 -> 0.58: Snap, Route Stems/Breaks, Pocket & Pass in Flight!
  // 0.58 -> 0.90: Catch + YAC Run / Drop Bounce / Deflection / Interception Return!
  // 0.90 -> 1.00: Whistle, Tackle & Referee Signal!

  const offActors = userHasBall ? world.userActors : world.oppActors;
  const defActors = userHasBall ? world.oppActors : world.userActors;

  // Compute offensive & defensive target positions continuously!
  const preSnapOff = [
    [losX - dir * 32, fTop + fH * 0.5], // QB
    [losX - dir * 64, fTop + fH * 0.58], // RB
    [losX - dir * 10, fTop + fH * 0.2], // X WR
    [losX - dir * 8, fTop + fH * 0.44], // TE / OL
    [losX - dir * 14, fTop + fH * 0.8] // Slot WR
  ];
  const preSnapDef = [
    [losX + dir * 14, fTop + fH * 0.46], // DE
    [losX + dir * 14, fTop + fH * 0.56], // DT
    [losX + dir * 56, fTop + fH * 0.5], // MLB
    [losX + dir * 68, fTop + fH * 0.22], // CB1
    [losX + dir * 115, fTop + fH * 0.68] // Free Safety
  ];

  // Reset per-frame flags
  world.userActors.forEach((a) => { a.hasBall = false; a.armState = 'run'; a.z = Math.max(0, a.z - dt * 65); });
  world.oppActors.forEach((a) => { a.hasBall = false; a.armState = 'run'; a.z = Math.max(0, a.z - dt * 65); });

  let ballX = startPos[0];
  let ballGroundY = startPos[1];
  let ballZ = 14;
  let ballVisibleInAir = false;

  if (phase < 0.24) {
    // PRE-SNAP LINEUP
    for (let i = 0; i < 5; i++) {
      steerActor(offActors[i], preSnapOff[i][0], preSnapOff[i][1], 190, dt, userHasBall);
      steerActor(defActors[i], preSnapDef[i][0], preSnapDef[i][1], 190, dt, !userHasBall);
    }
    offActors[0].hasBall = !isKick;
    world.referee.signal = 'none';
    world.referee.text = phase > 0.14 && !isKick ? 'SET... HUT!' : '';
    steerActor(world.referee, clamp(losX - dir * 75, 80, WORLD_W - 80), fTop + 22, 150, dt);
  } else if (phase < 0.58) {
    // SNAP + ROUTE TREE + PASS / KICK FLIGHT!
    const flightT = smoothstep((phase - 0.24) / 0.34);
    world.referee.text = '';

    if (!world.phaseSfxTriggered.snap) {
      world.phaseSfxTriggered.snap = true;
      if (isKick) playHitContactSfx();
    }

    if (isPass) {
      // QB drops back in pocket and throws at flightT > 0.25!
      steerActor(offActors[0], startPos[0], startPos[1], 150, dt, userHasBall);
      offActors[0].armState = flightT > 0.22 && flightT < 0.45 ? 'throw' : 'run';

      // RB pass-protects; TE & WRs run 2-segment route stems + breaks!
      steerActor(offActors[1], startPos[0] + dir * 24, fTop + fH * 0.58, 140, dt, userHasBall);
      steerActor(offActors[3], targetIdx === 3 ? catchPos[0] : losX + dir * 10, targetIdx === 3 ? catchPos[1] : fTop + fH * 0.45, 195, dt);

      [2, 4].forEach((wi) => {
        if (wi === targetIdx) {
          // Two-stage route: stem first 40%, then break sharply to catchSpot!
          const stemX = lerp(preSnapOff[wi][0], catchPos[0], 0.55);
          const stemY = preSnapOff[wi][1];
          const rx = flightT < 0.4 ? lerp(preSnapOff[wi][0], stemX, flightT / 0.4) : lerp(stemX, catchPos[0], (flightT - 0.4) / 0.6);
          const ry = flightT < 0.4 ? stemY : lerp(stemY, catchPos[1], (flightT - 0.4) / 0.6);
          steerActor(offActors[wi], rx, ry, 240, dt);
          if (flightT > 0.55) offActors[wi].armState = 'reach';
        } else {
          steerActor(offActors[wi], losX + dir * 145, preSnapOff[wi][1], 205, dt);
        }
      });

      // Defenders: DL rush pocket, DBs mirror routes, Interceptor breaks on the ball!
      steerActor(defActors[0], startPos[0] + dir * 18, fTop + fH * 0.47, 155, dt);
      steerActor(defActors[1], losX + dir * 4, fTop + fH * 0.55, 130, dt);
      steerActor(defActors[2], lerp(preSnapDef[2][0], catchPos[0], 0.55), lerp(preSnapDef[2][1], catchPos[1], 0.5), 185, dt);
      steerActor(defActors[3], evt.passOutcome === 'deflected' ? catchPos[0] : offActors[2].x + dir * 14, evt.passOutcome === 'deflected' ? catchPos[1] : offActors[2].y, 235, dt);
      steerActor(
        defActors[4],
        evt.passOutcome === 'intercepted' ? catchPos[0] : lerp(preSnapDef[4][0], catchPos[0], 0.6),
        evt.passOutcome === 'intercepted' ? catchPos[1] : offActors[4].y - 10,
        250,
        dt
      );
      if (flightT > 0.65 && (evt.passOutcome === 'intercepted' || evt.passOutcome === 'deflected')) {
        defActors[evt.passOutcome === 'deflected' ? 3 : intIdx].armState = 'reach';
      }

      if (flightT < 0.22) {
        offActors[0].hasBall = true;
      } else {
        const airT = (flightT - 0.22) / 0.78;
        ballVisibleInAir = true;
        ballX = lerp(offActors[0].x, catchPos[0], airT);
        ballGroundY = lerp(offActors[0].y, catchPos[1], airT);
        ballZ = 16 + Math.sin(airT * Math.PI) * 38;
      }
    } else if (isRush) {
      // Handoff to RB (offActors[1]) -> sprints through hole toward catchPos -> endPos!
      steerActor(offActors[0], startPos[0], startPos[1], 140, dt);
      const rbTargetX = lerp(startPos[0], endPos[0], flightT * 0.65);
      const rbTargetY = lerp(startPos[1], endPos[1], flightT * 0.65);
      steerActor(offActors[1], rbTargetX, rbTargetY, 235, dt);
      offActors[1].hasBall = true;
      steerActor(offActors[2], losX + dir * 95, fTop + fH * 0.22, 185, dt);
      steerActor(offActors[3], losX + dir * 18, fTop + fH * 0.45, 150, dt);
      steerActor(offActors[4], losX + dir * 85, fTop + fH * 0.78, 185, dt);

      defActors.forEach((d, di) => {
        steerActor(d, lerp(preSnapDef[di][0], rbTargetX, 0.55), lerp(preSnapDef[di][1], rbTargetY, 0.45), 195, dt);
      });
      ballX = offActors[1].x;
      ballGroundY = offActors[1].y;
    } else {
      // Kickoff / Punt / Field Goal in high parabolic flight!
      ballVisibleInAir = true;
      ballX = lerp(startPos[0], catchPos[0], flightT);
      ballGroundY = lerp(startPos[1], catchPos[1], flightT);
      ballZ = 12 + Math.sin(flightT * Math.PI) * 76;
      for (let i = 0; i < 5; i++) {
        steerActor(offActors[i], lerp(preSnapOff[i][0], catchPos[0], 0.45), preSnapOff[i][1], 185, dt);
        steerActor(defActors[i], i === 2 ? catchPos[0] : lerp(preSnapDef[i][0], catchPos[0], 0.35), i === 2 ? catchPos[1] : preSnapDef[i][1], 205, dt);
      }
    }
  } else {
    // PHASE 3 & 4 (0.58 -> 1.00): ARRIVAL RESOLUTION (CAUGHT + YAC vs DROPPED vs DEFLECTED vs INTERCEPTED)!
    const postT = clamp01((phase - 0.58) / 0.42);

    if (!world.phaseSfxTriggered.arrival) {
      world.phaseSfxTriggered.arrival = true;
      if (evt.passOutcome === 'caught') {
        playCatchSfx();
        spawnBurstParticles(world, catchPos[0], catchPos[1] - 18, '#4ade80', 10);
        world.floatingTag = { x: catchPos[0], y: catchPos[1], text: 'CAUGHT!', bg: '#16a34a', fg: '#ffffff', age: 0 };
      } else if (evt.passOutcome === 'dropped') {
        playDropClangSfx();
        spawnBurstParticles(world, catchPos[0], catchPos[1] - 16, '#fbbf24', 12);
        world.floatingTag = { x: catchPos[0], y: catchPos[1], text: 'DROPPED!', bg: '#e11d48', fg: '#ffffff', age: 0 };
      } else if (evt.passOutcome === 'deflected') {
        playDropClangSfx();
        defActors[3].z = 16;
        spawnBurstParticles(world, catchPos[0], catchPos[1] - 20, '#38bdf8', 12);
        world.floatingTag = { x: catchPos[0], y: catchPos[1], text: 'BROKEN UP!', bg: '#0284c7', fg: '#ffffff', age: 0 };
      } else if (evt.passOutcome === 'intercepted') {
        playInterceptSfx();
        defActors[intIdx].z = 18;
        spawnBurstParticles(world, catchPos[0], catchPos[1] - 22, '#fde047', 16);
        world.floatingTag = { x: catchPos[0], y: catchPos[1], text: 'INTERCEPTED!', bg: '#fde047', fg: '#0f172a', age: 0 };
      } else if (evt.playType === 'sack') {
        playHitContactSfx();
        spawnBurstParticles(world, catchPos[0], catchPos[1] - 10, '#f43f5e', 14);
        world.floatingTag = { x: catchPos[0], y: catchPos[1], text: 'SACKED!', bg: '#e11d48', fg: '#ffffff', age: 0 };
      }
    }

    if (phase > 0.88 && !world.phaseSfxTriggered.whistle) {
      world.phaseSfxTriggered.whistle = true;
      if (evt.pointsDelta === 0) playWhistleSfx();
    }

    if (evt.passOutcome === 'caught' && isPass) {
      // Receiver catches cleanly & sprints for YAC until wrapped up (or celebrates in endzone)!
      const carrier = offActors[targetIdx];
      steerActor(carrier, endPos[0], endPos[1], 235, dt);
      carrier.hasBall = true;
      if (evt.pointsDelta >= 6 && postT > 0.72) carrier.armState = 'celebrate';

      offActors.forEach((a, i) => {
        if (i !== targetIdx) steerActor(a, lerp(a.x, endPos[0] - dir * 30, 0.4), a.y, 160, dt);
      });
      // Defenders converge to tackle the ball-carrier!
      defActors.forEach((d, di) => {
        steerActor(d, endPos[0] + (di % 2 === 0 ? 8 : -8), endPos[1] + (di - 2) * 8, 240, dt);
      });
      ballX = carrier.x;
      ballGroundY = carrier.y;
      if (evt.pointsDelta >= 6 && postT > 0.65) {
        world.referee.signal = 'td';
        world.referee.text = 'TOUCHDOWN!';
      }
    } else if (evt.passOutcome === 'dropped' || evt.passOutcome === 'deflected') {
      // Ball bounces twice on the turf with realistic gravity & rolls incomplete!
      ballVisibleInAir = true;
      ballX = lerp(catchPos[0], endPos[0], postT);
      ballGroundY = lerp(catchPos[1], endPos[1], postT);
      ballZ = Math.abs(Math.sin(postT * Math.PI * 2.4)) * 20 * (1 - postT);

      steerActor(offActors[targetIdx], catchPos[0], catchPos[1], 90, dt);
      steerActor(defActors[3], catchPos[0] + dir * 12, catchPos[1] - 6, 110, dt);
      world.referee.signal = 'incomplete';
      world.referee.text = 'INCOMPLETE!';
      steerActor(world.referee, clamp(catchPos[0], 90, WORLD_W - 90), fTop + 24, 180, dt);
    } else if (evt.passOutcome === 'intercepted') {
      // Defender snatches interception & sprints the OTHER WAY while offense chases!
      const returner = defActors[intIdx];
      steerActor(returner, endPos[0], endPos[1], 245, dt);
      returner.hasBall = true;
      if (evt.pointsDelta >= 6 && postT > 0.75) returner.armState = 'celebrate';

      offActors.forEach((a, i) => {
        steerActor(a, endPos[0] + (i - 2) * 12, endPos[1] + (i - 2) * 9, 225, dt);
      });
      ballX = returner.x;
      ballGroundY = returner.y;
      if (evt.pointsDelta >= 6 && postT > 0.65) {
        world.referee.signal = 'td';
        world.referee.text = 'PICK-SIX!';
      }
    } else if (isRush) {
      const rb = offActors[1];
      steerActor(rb, endPos[0], endPos[1], 225, dt);
      rb.hasBall = true;
      if (evt.pointsDelta >= 6 && postT > 0.72) rb.armState = 'celebrate';
      defActors.forEach((d, di) => steerActor(d, endPos[0], endPos[1] + (di - 2) * 7, 235, dt));
      ballX = rb.x;
      ballGroundY = rb.y;
      if (evt.pointsDelta >= 6 && postT > 0.65) {
        world.referee.signal = 'td';
        world.referee.text = 'TOUCHDOWN!';
      }
    } else if (evt.playType === 'kickoff' || evt.playType === 'punt') {
      // Returner catches kick & runs upfield!
      const returnTeam = evt.playType === 'kickoff' ? offActors : defActors;
      const returner = returnTeam[2];
      steerActor(returner, endPos[0], endPos[1], 235, dt);
      returner.hasBall = true;
      ballX = returner.x;
      ballGroundY = returner.y;
    } else if (evt.playType === 'fg') {
      ballVisibleInAir = true;
      ballX = catchPos[0];
      ballGroundY = catchPos[1];
      ballZ = Math.max(0, 34 * (1 - postT));
      if (evt.pointsDelta === 3) {
        world.referee.signal = 'td';
        world.referee.text = "IT'S GOOD!";
      } else {
        world.referee.signal = 'incomplete';
        world.referee.text = 'NO GOOD!';
      }
    } else {
      // Sack
      steerActor(defActors[0], endPos[0], endPos[1], 220, dt);
      steerActor(offActors[0], endPos[0], endPos[1], 120, dt);
      offActors[0].hasBall = true;
      ballX = offActors[0].x;
      ballGroundY = offActors[0].y;
    }
  }

  // Smooth Broadcast Camera Pan following the ball!
  const targetCamX = clamp(ballX - VIEW_W * 0.5, 0, WORLD_W - VIEW_W);
  world.camX += (targetCamX - world.camX) * Math.min(1, dt * 5.2);

  // --- DRAW WORLD ---
  ctx.save();
  ctx.translate(-world.camX, 0);

  drawStadiumGrandstand(
    ctx,
    WORLD_W,
    topH,
    world.camX,
    nowSec,
    teamColors,
    '★ CROWN LEAGUE GRIDIRON BROADCAST  •  LIVE STADIUM TELECAST  •  DAILY CROWN CUP ★'
  );

  // Alternating lush mowed 5-yard grass panels + Endzones
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
    ctx.fillRect(ezW + (playW / 20) * i, fTop, playW / 20 + 1, fH);
  }
  ctx.fillStyle = teamColors.primary;
  ctx.fillRect(0, fTop, ezW, fH);
  ctx.fillStyle = '#be123c';
  ctx.fillRect(WORLD_W - ezW, fTop, ezW, fH);

  // Sideline White Chalk Borders + Hash Marks + Yard Numbers
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(ezW, fTop + 3, playW, fH - 6);

  const nums = [10, 20, 30, 40, 50, 40, 30, 20, 10];
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '700 11px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 10; i++) {
    const x = ezW + (playW / 10) * i;
    ctx.strokeStyle = i === 0 || i === 10 ? '#ffffff' : 'rgba(255,255,255,0.52)';
    ctx.lineWidth = i === 0 || i === 10 ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, fTop + 3);
    ctx.lineTo(x, VIEW_H - 3);
    ctx.stroke();
    if (i >= 1 && i <= 9) {
      ctx.fillText(String(nums[i - 1]), x, fTop + 20);
      ctx.fillText(String(nums[i - 1]), x, VIEW_H - 10);
    }
  }

  // Live Broadcast Blue LOS & Yellow 1st Down Line
  if (evt.playType !== 'kickoff') {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(losX, fTop + 3);
    ctx.lineTo(losX, VIEW_H - 3);
    ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(fdX, fTop + 3);
    ctx.lineTo(fdX, VIEW_H - 3);
    ctx.stroke();
  }

  // Yellow Goalposts
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  [14, WORLD_W - 14].forEach((gx) => {
    ctx.beginPath();
    ctx.moveTo(gx, fTop + fH * 0.56);
    ctx.lineTo(gx, fTop + 14);
    ctx.moveTo(gx - 9, fTop - 10);
    ctx.lineTo(gx - 9, fTop + 16);
    ctx.lineTo(gx + 9, fTop + 16);
    ctx.lineTo(gx + 9, fTop - 10);
    ctx.stroke();
  });

  // Draw Referee + Depth-Sorted Players (back-to-front by Y!)
  drawFieldOfficial(ctx, world.referee, 'football');

  const renderQueue = [];
  for (let i = 0; i < 5; i++) {
    const st = starters[i] || { jersey: 12 + i, look: { skin: '#e0a96d' } };
    renderQueue.push({
      y: world.userActors[i].y,
      fn: () =>
        drawFluidAthlete(
          ctx,
          world.userActors[i],
          teamColors.primary,
          teamColors.secondary,
          st.look?.skin,
          st.jersey,
          'football',
          { highlightRing: world.userActors[i].hasBall ? '#fde047' : userHasBall && isPass && i === targetIdx ? 'rgba(56,189,248,0.75)' : null }
        )
    });
    renderQueue.push({
      y: world.oppActors[i].y,
      fn: () =>
        drawFluidAthlete(
          ctx,
          world.oppActors[i],
          '#e11d48',
          '#ffffff',
          '#c68642',
          20 + i * 11,
          'football',
          { highlightRing: world.oppActors[i].hasBall ? '#fde047' : null }
        )
    });
  }
  renderQueue.sort((a, b) => a.y - b.y).forEach((item) => item.fn());

  if (ballVisibleInAir) {
    drawProjectileWithShadow(ctx, ballX, ballGroundY, ballZ, 'football', Boolean(evt.impact));
  }

  updateAndDrawParticles(ctx, world, dt);
  ctx.restore();

  if (phase > 0.6) drawCalloutPill(ctx, VIEW_W, evt.callout, Boolean(evt.impact));
}

// ===========================================================================
// 2. FLUID BASKETBALL ARENA SIMULATION (Passes, Steals, Drops, Shots & Rebounds)
// ===========================================================================
function stepAndDrawBasketball(ctx, world, evt, phase, dt, nowSec, teamColors, starters) {
  const topH = 74;
  const cTop = topH;
  const cH = VIEW_H - cTop;

  const userOff = evt.possession === 'user';
  const offActors = userOff ? world.userActors : world.oppActors;
  const defActors = userOff ? world.oppActors : world.userActors;

  const [fx, fy] = evt.ballFrom || [0.6, 0.5];
  const [cxN, cyN] = evt.catchSpot || [0.7, 0.25];
  const [exN, eyN] = evt.endSpot || [0.9, 0.42];
  const pgPos = [WORLD_W * fx, cTop + cH * fy];
  const catchPos = [WORLD_W * cxN, cTop + cH * cyN];
  const endPos = [WORLD_W * exN, cTop + cH * eyN];
  const rimY = cTop + cH * 0.4;
  const targetRimX = userOff ? WORLD_W - 58 : 58;
  const otherRimX = userOff ? 58 : WORLD_W - 58;

  const targetIdx = evt.targetIdx ?? 1;
  const intIdx = evt.interceptorIdx ?? 1;
  const isDunk = evt.playType === 'dunk';
  const isSteal = evt.passOutcome === 'intercepted';
  const isDrop = evt.passOutcome === 'dropped';

  const offSet = userOff
    ? [[0.6, 0.5], [0.7, 0.22], [0.71, 0.78], [0.81, 0.36], [0.84, 0.64]]
    : [[0.4, 0.5], [0.3, 0.22], [0.29, 0.78], [0.19, 0.36], [0.16, 0.64]];
  const defSet = userOff
    ? [[0.66, 0.5], [0.74, 0.26], [0.75, 0.74], [0.85, 0.39], [0.87, 0.6]]
    : [[0.34, 0.5], [0.26, 0.26], [0.25, 0.74], [0.15, 0.39], [0.13, 0.6]];

  world.userActors.forEach((a) => { a.hasBall = false; a.armState = 'run'; a.z = Math.max(0, a.z - dt * 75); });
  world.oppActors.forEach((a) => { a.hasBall = false; a.armState = 'run'; a.z = Math.max(0, a.z - dt * 75); });

  let ballX = pgPos[0];
  let ballGroundY = pgPos[1];
  let ballZ = 14;
  let showFreeBall = true;

  if (evt.playType === 'tipoff') {
    const tipT = smoothstep(phase);
    for (let i = 0; i < 5; i++) {
      const ux = i === 4 ? WORLD_W * 0.48 : WORLD_W * (0.3 + i * 0.04);
      const ox = i === 4 ? WORLD_W * 0.52 : WORLD_W * (0.7 - i * 0.04);
      const y = cTop + cH * (0.24 + i * 0.14);
      steerActor(world.userActors[i], ux, i === 4 ? cTop + cH * 0.5 : y, 185, dt, true);
      steerActor(world.oppActors[i], ox, i === 4 ? cTop + cH * 0.5 : y, 185, dt, false);
    }
    if (phase > 0.25 && phase < 0.6) {
      world.userActors[4].z = Math.sin(((phase - 0.25) / 0.35) * Math.PI) * 28;
      world.oppActors[4].z = Math.sin(((phase - 0.25) / 0.35) * Math.PI) * 24;
    }
    ballX = phase < 0.45 ? WORLD_W * 0.5 : lerp(WORLD_W * 0.5, world.userActors[0].x, (tipT - 0.45) / 0.55);
    ballGroundY = cTop + cH * 0.5;
    ballZ = phase < 0.45 ? 12 + Math.sin((phase / 0.45) * Math.PI) * 44 : 14;
  } else if (phase < 0.28) {
    // PG DRIBBLES INTO HALF-COURT SET WHILE WINGS CUT!
    for (let i = 0; i < 5; i++) {
      steerActor(offActors[i], WORLD_W * offSet[i][0], cTop + cH * offSet[i][1], 210, dt, userOff);
      steerActor(defActors[i], WORLD_W * defSet[i][0], cTop + cH * defSet[i][1], 210, dt, !userOff);
    }
    ballX = offActors[0].x + (userOff ? 10 : -10);
    ballGroundY = offActors[0].y;
    ballZ = Math.abs(Math.sin(nowSec * 12)) * 16;
    world.referee.signal = 'none';
    world.referee.text = '';
    steerActor(world.referee, WORLD_W * (userOff ? 0.68 : 0.32), cTop + 14, 150, dt);
  } else if (phase < 0.54) {
    // ENTRY / SKIP PASS IN FLIGHT!
    const passT = smoothstep((phase - 0.28) / 0.26);
    for (let i = 0; i < 5; i++) {
      steerActor(offActors[i], i === targetIdx ? catchPos[0] : WORLD_W * offSet[i][0], i === targetIdx ? catchPos[1] : cTop + cH * offSet[i][1], 220, dt);
      steerActor(
        defActors[i],
        isSteal && i === intIdx ? catchPos[0] : WORLD_W * defSet[i][0],
        isSteal && i === intIdx ? catchPos[1] : cTop + cH * defSet[i][1],
        isSteal && i === intIdx ? 265 : 205,
        dt
      );
    }
    offActors[0].armState = passT < 0.35 ? 'throw' : 'run';
    offActors[targetIdx].armState = 'reach';
    if (isSteal) defActors[intIdx].armState = 'reach';

    ballX = lerp(offActors[0].x, catchPos[0], passT);
    ballGroundY = lerp(offActors[0].y, catchPos[1], passT);
    ballZ = 16 + Math.sin(passT * Math.PI) * 18;
  } else {
    // ARRIVAL -> STEAL FASTBREAK vs DROPPED TURNOVER vs CATCH & SHOOT / DUNK / REBOUND!
    const postT = clamp01((phase - 0.54) / 0.46);

    if (!world.phaseSfxTriggered.arrival) {
      world.phaseSfxTriggered.arrival = true;
      if (isSteal) {
        playInterceptSfx();
        spawnBurstParticles(world, catchPos[0], catchPos[1] - 16, '#fde047', 14);
        world.floatingTag = { x: catchPos[0], y: catchPos[1], text: 'STOLEN!', bg: '#fde047', fg: '#0f172a', age: 0 };
      } else if (isDrop) {
        playDropClangSfx();
        world.floatingTag = { x: catchPos[0], y: catchPos[1], text: 'BOBBLED OUT!', bg: '#e11d48', fg: '#ffffff', age: 0 };
      } else {
        playCatchSfx();
        world.floatingTag = { x: catchPos[0], y: catchPos[1], text: 'CAUGHT!', bg: '#16a34a', fg: '#ffffff', age: 0 };
      }
    }

    if (isSteal) {
      // Defender steals pass & sprints coast-to-coast for the fastbreak slam!
      const thief = defActors[intIdx];
      const breakRimX = otherRimX + (userOff ? 18 : -18);
      steerActor(thief, breakRimX, cTop + cH * 0.48, 285, dt);
      if (postT > 0.62) thief.z = Math.sin(((postT - 0.62) / 0.38) * Math.PI) * 34;
      offActors.forEach((a, i) => steerActor(a, breakRimX + (userOff ? 55 : -55), cTop + cH * (0.28 + i * 0.11), 245, dt));
      ballX = postT < 0.8 ? thief.x + (userOff ? -10 : 10) : otherRimX;
      ballGroundY = postT < 0.8 ? thief.y : cTop + cH * 0.48;
      ballZ = postT < 0.62 ? Math.abs(Math.sin(nowSec * 14)) * 16 : 26 + thief.z;
    } else if (isDrop) {
      // Ball bounces out of bounds + Referee blows whistle!
      ballX = lerp(catchPos[0], WORLD_W * exN, postT);
      ballGroundY = lerp(catchPos[1], cTop + cH * eyN, postT);
      ballZ = Math.abs(Math.sin(postT * Math.PI * 2.5)) * 16 * (1 - postT);
      world.referee.signal = 'incomplete';
      world.referee.text = 'TURNOVER!';
      if (postT > 0.4 && !world.phaseSfxTriggered.whistle) {
        world.phaseSfxTriggered.whistle = true;
        playWhistleSfx();
      }
    } else if (isDunk) {
      // Cutter catches pass & elevates to the rim for a two-hand slam!
      const dunker = offActors[targetIdx];
      const dunkSpotX = targetRimX + (userOff ? -14 : 14);
      steerActor(dunker, dunkSpotX, cTop + cH * 0.48, 255, dt);
      dunker.z = Math.sin(postT * Math.PI) * 38;
      dunker.hasBall = postT < 0.72;
      showFreeBall = postT >= 0.72;
      ballX = targetRimX;
      ballGroundY = cTop + cH * 0.48;
      ballZ = lerp(38, 6, clamp01((postT - 0.72) / 0.28));
      if (postT > 0.72 && !world.phaseSfxTriggered.whistle) {
        world.phaseSfxTriggered.whistle = true;
        playHitContactSfx();
        spawnBurstParticles(world, targetRimX, rimY, '#fbbf24', 14);
      }
    } else {
      // Catch-and-Shoot Jumper -> Swish OR Rim Clang + Rebound Battle!
      const shooter = offActors[targetIdx];
      if (postT < 0.26) {
        shooter.z = Math.sin((postT / 0.26) * Math.PI) * 20;
        shooter.armState = 'throw';
      }
      if (evt.playType === 'three') world.referee.signal = 'td';

      if (postT < 0.72) {
        const arcT = postT / 0.72;
        ballX = lerp(shooter.x, targetRimX, arcT);
        ballGroundY = lerp(shooter.y, cTop + cH * 0.48, arcT);
        ballZ = 24 + Math.sin(arcT * Math.PI) * 66;
      } else {
        const rebT = (postT - 0.72) / 0.28;
        if (evt.shotMade) {
          // Swishes cleanly down through the net!
          ballX = targetRimX;
          ballGroundY = cTop + cH * 0.48;
          ballZ = lerp(34, 6, rebT);
        } else {
          // Clangs off rim -> Rebounders jump in paint to snatch it!
          if (!world.phaseSfxTriggered.whistle) {
            world.phaseSfxTriggered.whistle = true;
            playDropClangSfx();
          }
          const rebActor = defActors[4];
          steerActor(rebActor, endPos[0], endPos[1], 220, dt);
          rebActor.z = Math.sin(rebT * Math.PI) * 22;
          rebActor.armState = 'reach';
          ballX = lerp(targetRimX, rebActor.x, rebT);
          ballGroundY = lerp(cTop + cH * 0.48, rebActor.y, rebT);
          ballZ = lerp(36, 22, rebT) + Math.sin(rebT * Math.PI) * 18;
        }
      }
    }
  }

  const targetCamX = clamp(ballX - VIEW_W * 0.5, 0, WORLD_W - VIEW_W);
  world.camX += (targetCamX - world.camX) * Math.min(1, dt * 5.0);

  ctx.save();
  ctx.translate(-world.camX, 0);

  drawStadiumGrandstand(
    ctx,
    WORLD_W,
    topH,
    world.camX,
    nowSec,
    teamColors,
    '★ CROWN LEAGUE HARDWOOD ARENA  •  COURTSIDE BROADCAST  •  SHOT CLOCK LIVE ★'
  );

  // Two-tone Maple Hardwood Floor
  const wood = ctx.createLinearGradient(0, cTop, 0, VIEW_H);
  wood.addColorStop(0, '#eab308');
  wood.addColorStop(0.5, '#d97706');
  wood.addColorStop(1, '#b45309');
  ctx.fillStyle = wood;
  ctx.fillRect(0, cTop, WORLD_W, cH);

  // Painted Keys + Court Lines + 3PT Arcs
  ctx.fillStyle = teamColors.primary;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(36, cTop + cH * 0.28, 128, cH * 0.44);
  ctx.fillStyle = '#be123c';
  ctx.fillRect(WORLD_W - 164, cTop + cH * 0.28, 128, cH * 0.44);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(36, cTop + 10, WORLD_W - 72, cH - 20);
  ctx.beginPath();
  ctx.moveTo(WORLD_W / 2, cTop + 10);
  ctx.lineTo(WORLD_W / 2, VIEW_H - 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WORLD_W / 2, cTop + cH / 2, 36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(58, cTop + cH / 2, 155, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(WORLD_W - 58, cTop + cH / 2, 155, Math.PI * 0.58, Math.PI * 1.42);
  ctx.stroke();

  drawFieldOfficial(ctx, world.referee, 'basketball');

  const q = [];
  for (let i = 0; i < 5; i++) {
    const st = starters[i] || { jersey: i + 1, look: { skin: '#d9a16c' } };
    q.push({
      y: world.userActors[i].y,
      fn: () => drawFluidAthlete(ctx, world.userActors[i], teamColors.primary, teamColors.secondary, st.look?.skin, st.jersey, 'basketball')
    });
    q.push({
      y: world.oppActors[i].y,
      fn: () => drawFluidAthlete(ctx, world.oppActors[i], '#e11d48', '#ffffff', '#8d5524', 11 + i * 5, 'basketball')
    });
  }
  q.sort((a, b) => a.y - b.y).forEach((it) => it.fn());

  if (showFreeBall) {
    drawProjectileWithShadow(ctx, ballX, ballGroundY, ballZ, 'basketball', Boolean(evt.impact));
  }

  // Hoops, Backboards & Nets drawn in front so dunks & swishes pass cleanly through the net!
  [44, WORLD_W - 44].forEach((hx, idx) => {
    const rx = idx === 0 ? hx + 14 : hx - 14;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx, rimY - 24);
    ctx.lineTo(hx, rimY + 14);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx - 8, rimY);
    ctx.lineTo(rx - 5, rimY + 16);
    ctx.lineTo(rx + 5, rimY + 16);
    ctx.lineTo(rx + 8, rimY);
    ctx.stroke();

    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(rx, rimY, 9, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  });

  updateAndDrawParticles(ctx, world, dt);
  ctx.restore();

  if (phase > 0.6) drawCalloutPill(ctx, VIEW_W, evt.callout, Boolean(evt.impact));
}

// ===========================================================================
// 3. FLUID ICE HOCKEY SIMULATION (Breakouts, Stick Interceptions, Saves & Red Lamp)
// ===========================================================================
function stepAndDrawHockey(ctx, world, evt, phase, dt, nowSec, teamColors, starters) {
  const topH = 74;
  const rTop = topH;
  const rH = VIEW_H - rTop;
  const midY = rTop + rH * 0.54;
  const leftGoalX = 68;
  const rightGoalX = WORLD_W - 68;

  const userAtk = evt.possession === 'user';
  const atkActors = userAtk ? world.userActors : world.oppActors;
  const defActors = userAtk ? world.oppActors : world.userActors;

  const [fx, fy] = evt.ballFrom || [0.5, 0.54];
  const [cxN, cyN] = evt.catchSpot || [0.72, 0.34];
  const [exN, eyN] = evt.endSpot || [0.91, 0.52];
  const passStart = [WORLD_W * fx, rTop + rH * fy];
  const receivePos = [WORLD_W * cxN, rTop + rH * cyN];
  const netPos = [WORLD_W * exN, rTop + rH * eyN];

  const targetIdx = Math.min(3, evt.targetIdx ?? 0);
  const isIntercept = evt.passOutcome === 'intercepted';
  const isBobble = evt.passOutcome === 'dropped';

  let puckX = passStart[0];
  let puckY = passStart[1];

  // Goalies (index 4) ALWAYS stay square to the puck inside their blue creases!
  steerActor(world.userActors[4], leftGoalX + 12, clamp(midY + (puckY - midY) * 0.28, midY - 16, midY + 16), 140, dt, true);
  steerActor(world.oppActors[4], rightGoalX - 12, clamp(midY + (puckY - midY) * 0.28, midY - 16, midY + 16), 140, dt, false);

  if (evt.playType === 'faceoff') {
    const foSpotsU = [[0.43, 0.3], [0.48, 0.54], [0.43, 0.78], [0.33, 0.54]];
    const foSpotsO = [[0.57, 0.3], [0.52, 0.54], [0.57, 0.78], [0.67, 0.54]];
    for (let i = 0; i < 4; i++) {
      steerActor(world.userActors[i], WORLD_W * foSpotsU[i][0], rTop + rH * foSpotsU[i][1], 195, dt, true);
      steerActor(world.oppActors[i], WORLD_W * foSpotsO[i][0], rTop + rH * foSpotsO[i][1], 195, dt, false);
    }
    steerActor(world.referee, WORLD_W * 0.5, rTop + rH * 0.38, 150, dt);
    world.referee.text = phase < 0.35 ? 'PUCK DROP' : '';
    puckX = phase < 0.35 ? WORLD_W * 0.5 : lerp(WORLD_W * 0.5, receivePos[0], smoothstep((phase - 0.35) / 0.65));
    puckY = phase < 0.35 ? midY : lerp(midY, receivePos[1], smoothstep((phase - 0.35) / 0.65));
  } else if (phase < 0.28) {
    // BREAKOUT SKATING FORMATION
    const uS = userAtk ? [[0.56, 0.32], [0.6, 0.54], [0.56, 0.76], [0.46, 0.66]] : [[0.38, 0.34], [0.34, 0.54], [0.38, 0.74], [0.24, 0.5]];
    const oS = userAtk ? [[0.66, 0.34], [0.72, 0.54], [0.66, 0.74], [0.78, 0.5]] : [[0.44, 0.32], [0.4, 0.54], [0.44, 0.76], [0.54, 0.66]];
    for (let i = 0; i < 4; i++) {
      steerActor(world.userActors[i], WORLD_W * uS[i][0], rTop + rH * uS[i][1], 235, dt);
      steerActor(world.oppActors[i], WORLD_W * oS[i][0], rTop + rH * oS[i][1], 235, dt);
    }
    puckX = atkActors[3].x + (userAtk ? 16 : -16);
    puckY = atkActors[3].y + 3;
    world.referee.signal = 'none';
    world.referee.text = '';
    steerActor(world.referee, WORLD_W * 0.5, rTop + 22, 170, dt);
  } else if (phase < 0.56) {
    // TAPE-TO-TAPE BREAKOUT / CROSS-ICE PASS!
    const pT = smoothstep((phase - 0.28) / 0.28);
    for (let i = 0; i < 4; i++) {
      steerActor(atkActors[i], i === targetIdx ? receivePos[0] : atkActors[i].x + (userAtk ? 35 : -35) * dt, i === targetIdx ? receivePos[1] : atkActors[i].y, 250, dt);
      steerActor(
        defActors[i],
        isIntercept && i === 1 ? receivePos[0] : defActors[i].x + (userAtk ? 20 : -20) * dt,
        isIntercept && i === 1 ? receivePos[1] : defActors[i].y,
        isIntercept && i === 1 ? 285 : 220,
        dt
      );
    }
    puckX = lerp(atkActors[3].x, receivePos[0], pT);
    puckY = lerp(atkActors[3].y, receivePos[1], pT);
  } else {
    // RECEPTION -> STICK INTERCEPTION BREAKAWAY vs BOBBLE/CHECK vs ONE-TIMER SHOT & SAVE/GOAL!
    const postT = clamp01((phase - 0.56) / 0.44);
    if (!world.phaseSfxTriggered.arrival) {
      world.phaseSfxTriggered.arrival = true;
      if (isIntercept) {
        playInterceptSfx();
        spawnBurstParticles(world, receivePos[0], receivePos[1], '#fde047', 14);
        world.floatingTag = { x: receivePos[0], y: receivePos[1], text: 'INTERCEPTED!', bg: '#fde047', fg: '#0f172a', age: 0 };
      } else if (isBobble) {
        playHitContactSfx();
        spawnBurstParticles(world, receivePos[0], receivePos[1], '#e2e8f0', 14);
        world.floatingTag = { x: receivePos[0], y: receivePos[1], text: 'BOBBLED & HIT!', bg: '#e11d48', fg: '#ffffff', age: 0 };
      } else {
        playCatchSfx();
        spawnBurstParticles(world, receivePos[0], receivePos[1], '#ffffff', 8);
      }
    }

    if (isIntercept) {
      const counterSkater = defActors[1];
      const breakGoalX = userAtk ? leftGoalX + 28 : rightGoalX - 28;
      steerActor(counterSkater, breakGoalX, midY, 295, dt);
      puckX = postT < 0.72 ? counterSkater.x + (userAtk ? -16 : 16) : netPos[0];
      puckY = postT < 0.72 ? counterSkater.y + 3 : midY;
    } else if (isBobble) {
      steerActor(defActors[3], receivePos[0], receivePos[1], 255, dt);
      puckX = lerp(receivePos[0], netPos[0], postT);
      puckY = lerp(receivePos[1], netPos[1], postT);
    } else {
      // Skater receives pass cleanly & rips slap shot on net!
      const shooter = atkActors[targetIdx];
      shooter.armState = postT < 0.25 ? 'throw' : evt.playType === 'goal' && postT > 0.65 ? 'celebrate' : 'run';
      if (postT < 0.62) {
        const shotT = postT / 0.62;
        puckX = lerp(receivePos[0], netPos[0], shotT);
        puckY = lerp(receivePos[1], netPos[1], shotT);
      } else {
        if (evt.playType === 'goal') {
          puckX = netPos[0] + (userAtk ? 8 : -8);
          puckY = midY;
          world.referee.signal = 'out';
          world.referee.text = 'GOAL!';
        } else {
          // Kick-save rebound into the corner!
          const rebT = (postT - 0.62) / 0.38;
          if (!world.phaseSfxTriggered.whistle) {
            world.phaseSfxTriggered.whistle = true;
            playHitContactSfx();
            world.floatingTag = { x: netPos[0], y: midY, text: 'SAVED!', bg: '#0284c7', fg: '#ffffff', age: 0 };
          }
          puckX = lerp(netPos[0], netPos[0] + (userAtk ? -65 : 65), rebT);
          puckY = lerp(midY, rTop + 34, rebT);
        }
      }
    }
  }

  // Re-adjust goalies to final puckY
  steerActor(world.userActors[4], leftGoalX + 12, clamp(midY + (puckY - midY) * 0.35, midY - 18, midY + 18), 180, dt, true);
  steerActor(world.oppActors[4], rightGoalX - 12, clamp(midY + (puckY - midY) * 0.35, midY - 18, midY + 18), 180, dt, false);

  const targetCamX = clamp(puckX - VIEW_W * 0.5, 0, WORLD_W - VIEW_W);
  world.camX += (targetCamX - world.camX) * Math.min(1, dt * 5.5);

  ctx.save();
  ctx.translate(-world.camX, 0);

  drawStadiumGrandstand(
    ctx,
    WORLD_W,
    topH,
    world.camX,
    nowSec,
    teamColors,
    '★ CROWN LEAGUE ICE ARENA  •  RINK-SIDE BROADCAST  •  FROZEN CROWN SERIES ★'
  );

  // Plexiglass + Yellow Kickplate + Crisp White Ice
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, rTop, WORLD_W, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, rTop + 10, WORLD_W, rH - 10);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, rTop + 8, WORLD_W, 4);

  // Red & Blue Lines + Faceoff Circles
  ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
  ctx.fillRect(leftGoalX, rTop + 12, 2.5, rH - 12);
  ctx.fillRect(rightGoalX, rTop + 12, 2.5, rH - 12);
  ctx.fillRect(WORLD_W / 2 - 2.5, rTop + 12, 5, rH - 12);

  ctx.fillStyle = 'rgba(37, 99, 235, 0.72)';
  ctx.fillRect(WORLD_W * 0.35, rTop + 12, 5, rH - 12);
  ctx.fillRect(WORLD_W * 0.65, rTop + 12, 5, rH - 12);

  ctx.strokeStyle = 'rgba(220, 38, 38, 0.48)';
  ctx.lineWidth = 1.8;
  [
    [WORLD_W / 2, midY, 32],
    [WORLD_W * 0.2, rTop + rH * 0.33, 24],
    [WORLD_W * 0.2, rTop + rH * 0.75, 24],
    [WORLD_W * 0.8, rTop + rH * 0.33, 24],
    [WORLD_W * 0.8, rTop + rH * 0.75, 24]
  ].forEach(([cx, cy, rad]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Blue Creases & Nets
  ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.beginPath();
  ctx.arc(leftGoalX, midY, 22, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(rightGoalX, midY, 22, Math.PI / 2, Math.PI * 1.5);
  ctx.fill();

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3;
  ctx.strokeRect(leftGoalX - 18, midY - 17, 18, 34);
  ctx.strokeRect(rightGoalX, midY - 17, 18, 34);

  // Flashing Red Goal Lamp
  if (evt.goalLamp && phase > 0.72) {
    const lampX = evt.goalLamp === 'right' ? WORLD_W - 24 : 24;
    const g = ctx.createRadialGradient(lampX, midY, 3, lampX, midY, 58);
    g.addColorStop(0, 'rgba(239, 68, 68, 0.95)');
    g.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lampX, midY, 58, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFieldOfficial(ctx, world.referee, 'hockey');

  const q = [];
  for (let i = 0; i < 5; i++) {
    const st = starters[i] || { jersey: 9 + i, look: { skin: '#f5cfa0' } };
    q.push({
      y: world.userActors[i].y,
      fn: () => drawFluidAthlete(ctx, world.userActors[i], teamColors.primary, teamColors.secondary, st.look?.skin, st.jersey, 'hockey', { isGoalie: i === 4 })
    });
    q.push({
      y: world.oppActors[i].y,
      fn: () => drawFluidAthlete(ctx, world.oppActors[i], '#e11d48', '#ffffff', '#f1c27d', 14 + i * 6, 'hockey', { isGoalie: i === 4 })
    });
  }
  q.sort((a, b) => a.y - b.y).forEach((it) => it.fn());

  drawProjectileWithShadow(ctx, puckX, puckY, 0, 'hockey', Boolean(evt.impact));
  updateAndDrawParticles(ctx, world, dt);
  ctx.restore();

  if (phase > 0.62) drawCalloutPill(ctx, VIEW_W, evt.callout, Boolean(evt.impact));
}

// ===========================================================================
// 4. FLUID BASEBALL BALLPARK SIMULATION (Duel -> Diamond Cut, Catches, Errors & Relays!)
// ===========================================================================
function drawBaseballHudBug(ctx, viewW, evt) {
  const bases = evt.basesBefore || [false, false, false];
  const bx = viewW - 148;
  const by = 10;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, 136, 56, 12);
  ctx.fill();
  ctx.stroke();

  const dCx = bx + 32;
  const dCy = by + 30;
  [
    [dCx + 12, dCy, bases[0]],
    [dCx, dCy - 12, bases[1]],
    [dCx - 12, dCy, bases[2]]
  ].forEach(([x, y, on]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = on ? '#fbbf24' : '#334155';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.restore();
  });

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 10px Fredoka, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(evt.clockText || '▲ TOP 1', bx + 58, by + 17);

  const drawDots = (label, count, max, rowY, activeCol) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 9px Fredoka, sans-serif';
    ctx.fillText(label, bx + 58, rowY);
    for (let i = 0; i < max; i++) {
      ctx.fillStyle = i < count ? activeCol : '#334155';
      ctx.beginPath();
      ctx.arc(bx + 73 + i * 11, rowY - 3, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawDots('B', evt.balls ?? 1, 3, by + 30, '#4ade80');
  drawDots('S', evt.strikes ?? 1, 2, by + 41, '#facc15');
  drawDots('O', Math.min(2, evt.outs ?? 0), 2, by + 52, '#f43f5e');
  ctx.restore();
}

function stepAndDrawBaseball(ctx, world, evt, phase, dt, nowSec, teamColors, starters) {
  const userBatting = Boolean(evt.isBottom);
  const batColor = userBatting ? teamColors.primary : '#e11d48';
  const batTrim = userBatting ? teamColors.secondary : '#ffffff';
  const fieldColor = userBatting ? '#e11d48' : teamColors.primary;
  const fieldTrim = userBatting ? '#ffffff' : teamColors.secondary;

  const showDuelCamera = evt.cameraMode === 'duel-only' || phase < 0.36;

  if (showDuelCamera) {
    const duelT = evt.cameraMode === 'duel-only' ? smoothstep(phase) : clamp01(phase / 0.36);
    drawStadiumGrandstand(ctx, VIEW_W, 84, 0, nowSec, teamColors, '★ CROWN LEAGUE BALLPARK  •  CENTER-FIELD PITCH CAM  •  DAILY PENNANT ★');

    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 84, VIEW_W, VIEW_H - 84);

    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(VIEW_W * 0.5, 150, 118, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(VIEW_W * 0.5 - 10, 150, 20, 8);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_W * 0.5 - 13, 114, 26, 30);

    // Umpire + Catcher + Batter
    const ump = { x: VIEW_W * 0.5 + 14, y: 122, animCycle: nowSec * 3, signal: evt.playType === 'strikeout' && duelT > 0.82 ? 'out' : 'none', text: evt.playType === 'strikeout' && duelT > 0.82 ? 'STRIKE 3!' : '' };
    drawFieldOfficial(ctx, ump, 'baseball');

    const catcherActor = { x: VIEW_W * 0.5 - 4, y: 132, vx: 0, vy: 0, z: 0, animCycle: nowSec * 2, facingRight: true, armState: 'reach', lean: 0 };
    drawFluidAthlete(ctx, catcherActor, fieldColor, fieldTrim, '#f1c27d', 28, 'baseball', { scale: 0.94 });

    const batterCard = starters[1] || { jersey: 24, look: { skin: '#7a4b2a' } };
    const batterActor = {
      x: VIEW_W * 0.5 - 32,
      y: 152,
      vx: 0,
      vy: 0,
      z: 0,
      animCycle: nowSec * 2,
      facingRight: true,
      armState: duelT > 0.78 ? 'throw' : 'idle',
      lean: duelT > 0.78 ? 0.14 : 0
    };
    drawFluidAthlete(ctx, batterActor, batColor, batTrim, userBatting ? batterCard.look?.skin : '#c68642', userBatting ? batterCard.jersey : 44, 'baseball', { scale: 1.1, hasBat: true });

    // Foreground Mound + Pitcher Windup!
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(VIEW_W * 0.46, VIEW_H - 18, 95, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(VIEW_W * 0.46 - 14, VIEW_H - 22, 28, 5);

    const pitcherCard = starters[0] || { jersey: 34, look: { skin: '#f5cfa0' } };
    const pitcherActor = {
      x: VIEW_W * 0.46,
      y: VIEW_H - 24,
      vx: 0,
      vy: 0,
      z: 0,
      animCycle: duelT * 6,
      facingRight: true,
      armState: duelT > 0.18 && duelT < 0.45 ? 'throw' : 'idle',
      lean: duelT > 0.25 ? 0.12 : 0
    };
    drawFluidAthlete(ctx, pitcherActor, fieldColor, fieldTrim, !userBatting ? pitcherCard.look?.skin : '#f1c27d', !userBatting ? pitcherCard.jersey : 51, 'baseball', { scale: 1.3 });

    if (duelT > 0.2) {
      const pProg = (duelT - 0.2) / 0.8;
      const px = lerp(VIEW_W * 0.47, VIEW_W * 0.5, pProg) + Math.sin(pProg * Math.PI) * 14;
      const py = lerp(VIEW_H - 68, 132, pProg);
      drawProjectileWithShadow(ctx, px, py + 12, 12, 'baseball', Boolean(evt.impact));
      if (pProg > 0.92 && !world.phaseSfxTriggered.snap) {
        world.phaseSfxTriggered.snap = true;
        playHitContactSfx();
      }
    }
  } else {
    // --- PHASE 2: ELEVATED FULL DIAMOND CAMERA — FIELDERS TRACK, CATCH / DROP ERROR & THROW RELAY! ---
    const fieldT = clamp01((phase - 0.36) / 0.64);
    const dTop = 68;
    const dH = VIEW_H - dTop;

    drawStadiumGrandstand(ctx, VIEW_W, dTop, 0, nowSec, teamColors, '★ CROWN LEAGUE BALLPARK  •  DIAMOND OVERHEAD CAM  •  LIVE IN PLAY ★');

    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, dTop, VIEW_W, dH);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(38, dTop + 44);
    ctx.quadraticCurveTo(VIEW_W / 2, dTop - 8, VIEW_W - 38, dTop + 44);
    ctx.stroke();

    const home = [VIEW_W * 0.5, VIEW_H - 18];
    const b1 = [VIEW_W * 0.67, dTop + dH * 0.58];
    const b2 = [VIEW_W * 0.5, dTop + dH * 0.32];
    const b3 = [VIEW_W * 0.33, dTop + dH * 0.58];
    const mound = [VIEW_W * 0.5, dTop + dH * 0.58];

    // Foul lines + Dirt Diamond
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(home[0], home[1]);
    ctx.lineTo(68, dTop + 36);
    ctx.moveTo(home[0], home[1]);
    ctx.lineTo(VIEW_W - 68, dTop + 36);
    ctx.stroke();

    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(home[0], home[1] + 6);
    ctx.lineTo(b1[0] + 18, b1[1]);
    ctx.lineTo(b2[0], b2[1] - 18);
    ctx.lineTo(b3[0] - 18, b3[1]);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.moveTo(home[0], home[1] - 16);
    ctx.lineTo(b1[0] - 12, b1[1]);
    ctx.lineTo(b2[0], b2[1] + 12);
    ctx.lineTo(b3[0] + 12, b3[1]);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    [home, b1, b2, b3].forEach(([x, y]) => ctx.fillRect(x - 5, y - 5, 10, 10));

    const [lx, ly] = evt.hitLanding || [0.5, 0.25];
    const landX = VIEW_W * lx;
    const landY = dTop + dH * ly;
    const [rxN, ryN] = evt.relayTarget || [0.67, 0.58];
    const relayX = VIEW_W * rxN;
    const relayY = dTop + dH * ryN;

    // 5 Fielders (P, 1B, SS, CF, RF) — closest fielder steers fluidly to landX, landY!
    const baseFieldSpots = [
      mound,
      [b1[0] + 6, b1[1] - 6],
      [VIEW_W * 0.42, dTop + dH * 0.42],
      [VIEW_W * 0.5, dTop + dH * 0.17],
      [VIEW_W * 0.74, dTop + dH * 0.22]
    ];
    let closestIdx = 3;
    let bestD = 9999;
    baseFieldSpots.forEach(([sx, sy], i) => {
      const d = Math.hypot(sx - landX, sy - landY);
      if (d < bestD) { bestD = d; closestIdx = i; }
    });

    const fActors = userBatting ? world.oppActors : world.userActors;
    fActors.forEach((fa, i) => {
      fa.hasBall = false;
      fa.armState = 'run';
      fa.z = Math.max(0, fa.z - dt * 60);
      if (i === closestIdx && evt.playType !== 'homerun') {
        steerActor(fa, landX, landY, 240, dt);
        if (fieldT > 0.38 && fieldT < 0.62) fa.armState = 'reach';
        else if (fieldT >= 0.62 && fieldT < 0.78) fa.armState = 'throw';
      } else {
        steerActor(fa, baseFieldSpots[i][0], baseFieldSpots[i][1], 160, dt);
      }
      const st = starters[i] || { jersey: 2 + i, look: { skin: '#c68642' } };
      drawFluidAthlete(ctx, fa, fieldColor, fieldTrim, !userBatting ? st.look?.skin : '#e0a96d', !userBatting ? st.jersey : 10 + i, 'baseball', { scale: 0.82 });
    });

    // Batter-Runner Sprinting Fluidly Around the Basepaths!
    const runner = userBatting ? world.userActors[1] : world.oppActors[1];
    let rTarget = b1;
    if (evt.playType === 'double') {
      rTarget = fieldT < 0.48 ? b1 : b2;
    } else if (evt.playType === 'homerun') {
      const seg = Math.min(3, Math.floor(fieldT * 4));
      rTarget = [b1, b2, b3, home][seg];
    }
    if (fieldT < 0.08) {
      runner.x = home[0];
      runner.y = home[1];
    }
    steerActor(runner, rTarget[0], rTarget[1], 235, dt);
    const batCard = starters[1] || { jersey: 24, look: { skin: '#7a4b2a' } };
    drawFluidAthlete(ctx, runner, batColor, batTrim, userBatting ? batCard.look?.skin : '#c68642', userBatting ? batCard.jersey : 44, 'baseball', { scale: 0.86, highlightRing: '#fde047' });

    // Ball Flight -> Fielded Catch / Error Drop / Relay Throw to Base!
    let bx, by, bz;
    if (evt.playType === 'homerun') {
      bx = lerp(home[0], landX, fieldT);
      by = lerp(home[1], landY, fieldT);
      bz = Math.sin(fieldT * Math.PI) * 92;
      if (fieldT > 0.75 && !world.phaseSfxTriggered.arrival) {
        world.phaseSfxTriggered.arrival = true;
        spawnBurstParticles(world, landX, landY + 12, '#fde047', 18);
        world.floatingTag = { x: landX, y: landY + 45, text: 'HOME RUN!', bg: '#fde047', fg: '#0f172a', age: 0 };
      }
    } else if (fieldT < 0.52) {
      // Batted ball flying to landing spot
      const hitT = fieldT / 0.52;
      bx = lerp(home[0], landX, hitT);
      by = lerp(home[1], landY, hitT);
      bz = (evt.playType === 'ground-out' || evt.playType === 'double-play')
        ? Math.abs(Math.sin(hitT * Math.PI * 3)) * 10
        : Math.sin(hitT * Math.PI) * 56;
    } else {
      const afterT = (fieldT - 0.52) / 0.48;
      if (!world.phaseSfxTriggered.arrival) {
        world.phaseSfxTriggered.arrival = true;
        if (evt.passOutcome === 'dropped') {
          playDropClangSfx();
          spawnBurstParticles(world, landX, landY, '#f43f5e', 12);
          world.floatingTag = { x: landX, y: landY, text: 'DROPPED! ERROR!', bg: '#e11d48', fg: '#ffffff', age: 0 };
        } else {
          playCatchSfx();
          world.floatingTag = {
            x: landX,
            y: landY,
            text: evt.playType === 'fly-catch' || evt.playType === 'diving-catch' ? 'OUT! CAUGHT!' : 'GLOVED!',
            bg: '#16a34a',
            fg: '#ffffff',
            age: 0
          };
        }
      }

      if (evt.passOutcome === 'dropped') {
        bx = lerp(landX, landX + 28, afterT);
        by = lerp(landY, landY + 16, afterT);
        bz = Math.abs(Math.sin(afterT * Math.PI * 2)) * 14 * (1 - afterT);
      } else if (evt.playType === 'fly-catch' || evt.playType === 'diving-catch') {
        bx = fActors[closestIdx].x;
        by = fActors[closestIdx].y;
        bz = 14;
      } else {
        // Crisp Relay / Putout Throw Across the Diamond!
        bx = lerp(landX, relayX, afterT);
        by = lerp(landY, relayY, afterT);
        bz = 14 + Math.sin(afterT * Math.PI) * 20;
      }
    }

    drawProjectileWithShadow(ctx, bx, by, bz, 'baseball', Boolean(evt.impact));
    updateAndDrawParticles(ctx, world, dt);
  }

  drawBaseballHudBug(ctx, VIEW_W, evt);
  if (phase > 0.65) drawCalloutPill(ctx, VIEW_W, evt.callout, Boolean(evt.impact));
}

export function LiveMatchModal({
  matchResult,
  starters = [],
  equippedImpacts = [],
  teamColors = { primary: '#16a34a', secondary: '#facc15' },
  initialInstant = false,
  onFinishMatch
}) {
  const sport = SPORTS[matchResult.sportId];
  const totalEvents = matchResult.events.length;
  const [idx, setIdx] = useState(initialInstant ? totalEvents - 1 : 0);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(initialInstant);

  const canvasRef = useRef(null);
  const worldRef = useRef(null);
  if (!worldRef.current) {
    worldRef.current = createInitialWorld();
  }

  const curEvent = matchResult.events[Math.min(idx, totalEvents - 1)];

  const usedImpactIds = useMemo(() => {
    const used = new Set();
    for (let i = 0; i <= idx && i < totalEvents; i++) {
      const imp = matchResult.events[i]?.impact;
      if (imp?.instanceId) used.add(imp.instanceId);
    }
    return used;
  }, [idx, totalEvents, matchResult]);

  // Base duration per play ~3.4s at 1X so pre-snap, pass flight, catch/drop/INT & YAC breathe naturally!
  const playDurationMs = useMemo(() => {
    if (!curEvent) return 3200;
    const base = curEvent.impact ? 4000 : matchResult.sportId === 'baseball' ? 3500 : 3300;
    return Math.max(420, Math.round(base / speed));
  }, [curEvent, speed, matchResult.sportId]);

  useEffect(() => {
    // Reset per-play SFX triggers without resetting actor coordinates (so actors glide continuously!)
    if (worldRef.current) {
      worldRef.current.phaseSfxTriggered = { snap: false, arrival: false, whistle: false };
    }
  }, [idx]);

  useEffect(() => {
    if (finished || paused) return;
    if (idx >= totalEvents - 1) {
      setFinished(true);
      playScoreSfx(matchResult.userWon);
      return;
    }

    const evt = matchResult.events[idx];
    if (evt?.impact) playBigImpactSfx();
    else if (evt?.pointsDelta > 0) playScoreSfx(evt.team === 'user');

    const timer = setTimeout(() => setIdx((p) => p + 1), playDurationMs);
    return () => clearTimeout(timer);
  }, [idx, playDurationMs, paused, finished, totalEvents, matchResult]);

  useEffect(() => {
    let raf = null;
    const playStart = performance.now();
    let prevNow = playStart;

    const tick = (now) => {
      const c = canvasRef.current;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      const simDt = paused ? 0 : rawDt * Math.sqrt(speed);

      if (c && curEvent) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const targetW = Math.round(VIEW_W * dpr);
        const targetH = Math.round(VIEW_H * dpr);
        if (c.width !== targetW || c.height !== targetH) {
          c.width = targetW;
          c.height = targetH;
        }
        const ctx = c.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, VIEW_W, VIEW_H);

        const phase = finished ? 0.85 : clamp01((now - playStart) / playDurationMs);
        const nowSec = now / 1000;
        const wState = worldRef.current;

        if (matchResult.sportId === 'football') {
          stepAndDrawFootball(ctx, wState, curEvent, phase, simDt, nowSec, teamColors, starters);
        } else if (matchResult.sportId === 'basketball') {
          stepAndDrawBasketball(ctx, wState, curEvent, phase, simDt, nowSec, teamColors, starters);
        } else if (matchResult.sportId === 'hockey') {
          stepAndDrawHockey(ctx, wState, curEvent, phase, simDt, nowSec, teamColors, starters);
        } else {
          stepAndDrawBaseball(ctx, wState, curEvent, phase, simDt, nowSec, teamColors, starters);
        }
      }
      if (!finished) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [idx, speed, paused, finished, curEvent, playDurationMs, matchResult.sportId, teamColors, starters]);

  const starsEarned = matchResult.userWon
    ? matchResult.finalUserScore - matchResult.finalOppScore >= (matchResult.sportId === 'football' ? 7 : matchResult.sportId === 'basketball' ? 8 : 2)
      ? 3
      : 2
    : 1;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bw-panel overflow-hidden my-auto">
        {/* Top Broadcast TV Scorebug */}
        <div className="bg-slate-900 text-white px-4 sm:px-5 py-3 border-b-4 border-amber-400 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div
              style={{ backgroundColor: teamColors.primary, borderColor: teamColors.secondary }}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl border-2 flex items-center justify-center text-xl shadow"
            >
              {sport.emoji}
            </div>
            <div>
              <div className="font-bigwin text-sm sm:text-lg text-white flex items-center gap-1.5">
                <span>{matchResult.userTeamName}</span>
                {!finished && curEvent?.possession === 'user' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" title="Possession" />
                )}
              </div>
              <div className="text-xs font-bold text-amber-300">★ {matchResult.userOvr} OVR</div>
            </div>
            <div className="font-bigwin text-2xl sm:text-4xl text-amber-300 px-3 py-0.5 rounded-xl bg-slate-950 border border-slate-700">
              {finished ? matchResult.finalUserScore : curEvent?.userScore ?? 0}
            </div>
          </div>

          <div className="text-center space-y-0.5">
            <div className="px-3.5 py-1 rounded-xl bg-amber-300 text-slate-950 font-bigwin text-xs sm:text-sm shadow inline-block">
              {finished ? 'FINAL SCORE' : curEvent?.clockText}
            </div>
            {!finished && curEvent?.hudSub && (
              <div className="text-[11px] font-bold text-slate-300 tracking-wide">
                {curEvent.hudSub}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="font-bigwin text-2xl sm:text-4xl text-white px-3 py-0.5 rounded-xl bg-slate-950 border border-slate-700">
              {finished ? matchResult.finalOppScore : curEvent?.oppScore ?? 0}
            </div>
            <div className="text-right">
              <div className="font-bigwin text-sm sm:text-lg text-white flex items-center justify-end gap-1.5">
                {!finished && curEvent?.possession === 'opp' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" title="Possession" />
                )}
                <span>{matchResult.opponentName}</span>
              </div>
              <div className="text-xs font-bold text-rose-300">★ {matchResult.opponentOvr} OVR</div>
            </div>
          </div>
        </div>

        {/* Fluid 60fps Sporting Event Broadcast Viewport */}
        <div className="relative bg-slate-950">
          <canvas ref={canvasRef} width={VIEW_W} height={VIEW_H} className="w-full h-76 sm:h-88 block object-cover" />

          {/* Clutch Card Fly-In Overlay */}
          {!finished && curEvent?.impact && (
            <div className="absolute left-4 bottom-4 rounded-2xl bg-white text-slate-950 border-4 border-amber-400 p-3 shadow-2xl flex items-center gap-3 max-w-xs animate-bounce">
              <div className="w-12 h-12 rounded-xl bg-amber-300 flex items-center justify-center text-3xl shrink-0">
                {curEvent.impact.icon}
              </div>
              <div className="min-w-0">
                <div className="font-bigwin text-[11px] text-rose-700 uppercase">⚡ CLUTCH CARD PLAYED</div>
                <div className="font-bigwin text-base text-slate-950 truncate">{curEvent.impact.name}</div>
                <div className="text-xs font-medium text-slate-600 line-clamp-1">{curEvent.impact.desc}</div>
              </div>
            </div>
          )}

          {/* Play-by-Play Commentary Ticker + Watch Controls */}
          <div className="bg-white text-slate-900 border-y border-slate-200 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="font-bigwin text-sm sm:text-base text-slate-950 flex items-center gap-2 flex-wrap">
                {curEvent?.passOutcome && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${
                      curEvent.passOutcome === 'caught'
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : curEvent.passOutcome === 'intercepted'
                          ? 'bg-amber-200 text-slate-950 border border-amber-400'
                          : 'bg-rose-100 text-rose-900 border border-rose-300'
                    }`}
                  >
                    {curEvent.passOutcome}
                  </span>
                )}
                <span>{curEvent?.headline}</span>
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-600">{curEvent?.detail}</div>
            </div>

            {!finished ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => setPaused((p) => !p)}
                  className="bw-btn bw-btn-blue p-2"
                  title={paused ? 'Resume Broadcast' : 'Pause Broadcast'}
                >
                  {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
                {[1, 2, 4].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setPaused(false);
                      setSpeed(s);
                    }}
                    className={`bw-btn px-2.5 py-1.5 text-xs font-bigwin ${
                      speed === s ? 'bw-btn-gold' : 'bw-btn-blue'
                    }`}
                  >
                    {s}X
                  </button>
                ))}
                <button
                  onClick={() => setIdx((p) => Math.min(totalEvents - 1, p + 1))}
                  className="bw-btn bw-btn-blue px-2.5 py-1.5 text-xs font-bigwin inline-flex items-center gap-1"
                  title="Next Play"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setIdx(totalEvents - 1);
                    setFinished(true);
                    playScoreSfx(matchResult.userWon);
                  }}
                  className="bw-btn bw-btn-red px-3.5 py-1.5 text-xs font-bigwin inline-flex items-center gap-1"
                >
                  <FastForward className="w-3.5 h-3.5 fill-current" /> SKIP TO END
                </button>
              </div>
            ) : (
              <button
                onClick={() => onFinishMatch(matchResult)}
                className="bw-btn bw-btn-green px-6 py-2.5 text-sm font-bigwin"
              >
                COLLECT REWARDS ▶
              </button>
            )}
          </div>
        </div>

        {/* Bottom Tray: Equipped CLUTCH Cards (Live) OR Full Post-Game Box Score! */}
        {!finished ? (
          <div className="p-3.5 bg-slate-50 flex items-center justify-center gap-2.5 flex-wrap">
            <span className="font-bigwin text-xs text-slate-600 uppercase">Clutch Loadout:</span>
            {equippedImpacts.length === 0 ? (
              <span className="text-xs font-semibold text-slate-500">No Clutch cards equipped</span>
            ) : (
              equippedImpacts.map((imp) => {
                const firingNow = curEvent?.impact?.instanceId === imp.instanceId;
                const alreadyUsed = usedImpactIds.has(imp.instanceId) && !firingNow;
                return (
                  <div
                    key={imp.instanceId}
                    className={`px-3 py-1.5 rounded-xl border-2 flex items-center gap-2 transition ${
                      firingNow
                        ? 'bg-amber-300 text-slate-950 border-slate-950 scale-105 shadow-md'
                        : alreadyUsed
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                          : 'bg-white text-slate-900 border-slate-300'
                    }`}
                  >
                    <span className="text-lg">{imp.icon}</span>
                    <span className="font-bigwin text-xs">{imp.name}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-900/10">
                      {firingNow ? 'ACTIVE!' : alreadyUsed ? '✓ PLAYED' : 'READY'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="p-5 bg-slate-50 space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`w-8 h-8 ${
                        n <= starsEarned ? 'text-amber-500 fill-amber-400' : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
                <div>
                  <div className="font-bigwin text-2xl text-slate-950">
                    {matchResult.userWon ? 'CROWN VICTORY!' : 'FINAL BUZZER'}
                  </div>
                  <div className="text-sm font-semibold text-slate-600">
                    ★ Game MVP: <span className="text-slate-950 font-bold">{matchResult.mvpName}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="px-4 py-2 rounded-xl bg-amber-100 border border-amber-400 font-bigwin text-sm text-amber-950">
                  🪙 +{matchResult.userWon ? '650' : '260'} COINS
                </div>
                <div className="px-4 py-2 rounded-xl bg-emerald-100 border border-emerald-400 font-bigwin text-sm text-emerald-950">
                  💎 +{matchResult.userWon ? '12' : '4'} CROWN GEMS
                </div>
              </div>
            </div>

            {/* Official Broadcast Box Score Stats */}
            {matchResult.boxStats && matchResult.boxStats.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200">
                {matchResult.boxStats.map((st) => (
                  <div key={st.label} className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-center">
                    <div className="text-[11px] font-bold text-slate-500 uppercase">{st.label}</div>
                    <div className="font-bigwin text-sm text-slate-950 mt-0.5">
                      <span className="text-emerald-700">{st.user}</span>
                      <span className="text-slate-400 mx-1.5">vs</span>
                      <span className="text-rose-700">{st.opp}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
