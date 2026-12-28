import React, { useEffect, useRef } from 'react';
import { THEMES } from '../themes';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpHex(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const c = clamp(t, 0, 1);
  const r = Math.round(lerp(r1, r2, c));
  const g = Math.round(lerp(g1, g2, c));
  const b = Math.round(lerp(b1, b2, c));
  return `rgb(${r}, ${g}, ${b})`;
}

// Pre-rendered offscreen glow orb sprites to avoid expensive per-leaf ctx.shadowBlur
const glowSpriteCache = new Map();
function getGlowOrbSprite(hexColor) {
  const cached = glowSpriteCache.get(hexColor);
  if (cached) return cached;

  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const half = size / 2;
  const [r, g, b] = hexToRgb(hexColor);

  const halo = octx.createRadialGradient(half, half, 2, half, half, half);
  halo.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.95)`);
  halo.addColorStop(0.38, `rgba(${r}, ${g}, ${b}, 0.72)`);
  halo.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.22)`);
  halo.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  octx.fillStyle = halo;
  octx.fillRect(0, 0, size, size);

  // Subtle bright inner highlight
  octx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  octx.beginPath();
  octx.arc(half - 4, half - 4, 5, 0, Math.PI * 2);
  octx.fill();

  glowSpriteCache.set(hexColor, off);
  return off;
}

/**
 * Generates a deterministic organic tree skeleton with rich branching & leaf clusters.
 * Nodes carry a `densityCutoff` in [0, 1] so adjusting the TOTAL slider dynamically
 * adds or trims lush outer branches & leaves without resetting the tree.
 */
function buildTreeModel(seed) {
  const rand = createRng(seed);
  const branches = [];
  const leaves = [];
  const grass = [];
  const stars = [];

  for (let i = 0; i < 90; i++) {
    stars.push({
      x: rand(),
      y: rand() * 0.62,
      r: 0.7 + rand() * 1.7,
      phase: rand() * Math.PI * 2,
      speed: 0.8 + rand() * 2.0
    });
  }

  for (let i = 0; i < 75; i++) {
    const spread = (rand() - 0.5) * 1.35;
    grass.push({
      offsetX: spread,
      height: 10 + rand() * 22,
      lean: (rand() - 0.5) * 0.45,
      hasFlower: rand() < 0.24,
      flowerColorIdx: Math.floor(rand() * 3),
      appearAt: 0.08 + rand() * 0.5,
      phase: rand() * Math.PI * 2
    });
  }

  const maxDepth = 6;
  let nextBranchId = 0;

  function addBranch({
    parentId,
    attachT,
    depth,
    relAngle,
    length,
    thickness,
    curve,
    startGrowth,
    endGrowth,
    densityCutoff
  }) {
    const id = nextBranchId++;
    branches.push({
      id,
      parentId,
      attachT,
      depth,
      relAngle,
      length,
      thickness,
      curve,
      startGrowth,
      endGrowth,
      densityCutoff,
      swayPhase: rand() * Math.PI * 2,
      swayAmp: 0.012 + depth * 0.011
    });

    if (depth >= 2) {
      const clusterCount = depth >= 4 ? 7 : depth === 3 ? 4 : 2;
      for (let i = 0; i < clusterCount; i++) {
        const along = depth >= 4 ? 0.25 + rand() * 0.82 : 0.5 + rand() * 0.5;
        const spreadAngle = (rand() - 0.5) * Math.PI * 2;
        const spreadDist = (depth >= 5 ? 24 : 18) * rand();
        const leafDensityCutoff =
          depth <= 3
            ? 0
            : clamp((depth - 3) * 0.22 + (i / clusterCount) * 0.55 - 0.15, 0, 0.96);

        leaves.push({
          branchId: id,
          t: along,
          offsetX: Math.cos(spreadAngle) * spreadDist,
          offsetY: Math.sin(spreadAngle) * spreadDist,
          size: (depth >= 5 ? 11 : 14) + rand() * 11,
          angle: rand() * Math.PI * 2,
          colorIdx: Math.floor(rand() * 5),
          witherIdx: Math.floor(rand() * 4),
          appearAt: clamp(endGrowth - 0.05 + rand() * 0.14, 0.1, 0.99),
          densityCutoff: Math.max(densityCutoff, leafDensityCutoff),
          willowLength: 22 + rand() * 38,
          shed: false,
          regrowDelay: 0,
          wobblePhase: rand() * Math.PI * 2
        });
      }
    }

    if (depth >= maxDepth) return;

    const childCount = depth === 0 ? 3 : depth <= 2 ? (rand() < 0.55 ? 3 : 2) : 2;
    const baseSpread = depth === 0 ? 0.52 : depth === 1 ? 0.56 : 0.62;

    for (let i = 0; i < childCount; i++) {
      const slot = childCount === 1 ? 0 : (i / (childCount - 1)) * 2 - 1;
      const jitter = (rand() - 0.5) * 0.26;
      const childRelAngle = slot * baseSpread + jitter;
      const lengthScale = (0.68 + rand() * 0.16) * (depth === 0 && i === 1 ? 1.06 : 1);
      const childLength = length * lengthScale;
      const childThickness = thickness * (0.62 + rand() * 0.09);
      const childAttach = depth === 0 ? 0.72 + (i === 1 ? 0.28 : rand() * 0.22) : 0.72 + rand() * 0.28;

      const span = 0.14 + (maxDepth - depth) * 0.012;
      const childStart = clamp(endGrowth - 0.05 + (1 - childAttach) * -0.02, 0.04, 0.88);
      const childEnd = clamp(childStart + span, childStart + 0.08, 0.98);

      const childDensity =
        depth < 3
          ? 0
          : clamp(densityCutoff + (depth === 3 ? 0.12 : depth === 4 ? 0.28 : 0.45) + (i === 2 ? 0.2 : 0), 0, 0.94);

      addBranch({
        parentId: id,
        attachT: childAttach,
        depth: depth + 1,
        relAngle: childRelAngle,
        length: childLength,
        thickness: childThickness,
        curve: (rand() - 0.5) * 0.34,
        startGrowth: childStart,
        endGrowth: childEnd,
        densityCutoff: childDensity
      });
    }
  }

  addBranch({
    parentId: -1,
    attachT: 1,
    depth: 0,
    relAngle: (rand() - 0.5) * 0.06,
    length: 145,
    thickness: 27,
    curve: (rand() - 0.5) * 0.14,
    startGrowth: 0.02,
    endGrowth: 0.22,
    densityCutoff: 0
  });

  return { branches, leaves, grass, stars, seed };
}

function getStageLabel(growth, status) {
  if (status === 'dead') return 'Withered';
  if (growth < 0.08) return 'Seed';
  if (growth < 0.28) return 'Sprout';
  if (growth < 0.56) return 'Sapling';
  if (growth < 0.86) return 'Young Tree';
  if (growth < 0.995) return 'Mature Tree';
  return 'Full Bloom';
}

export function TreeCanvas({
  themeId,
  total,
  sensitivity,
  micActive,
  simEnabled,
  simLevel,
  simBurstNonce,
  spaceNoiseActive,
  noiseAlertEnabled,
  noiseAlertMode,
  soundEngineRef,
  replantNonce,
  sidebarOpen,
  onTelemetry
}) {
  const canvasRef = useRef(null);
  const propsRef = useRef({
    themeId,
    total,
    sensitivity,
    micActive,
    simEnabled,
    simLevel,
    spaceNoiseActive,
    noiseAlertEnabled,
    noiseAlertMode,
    sidebarOpen,
    onTelemetry
  });

  propsRef.current = {
    themeId,
    total,
    sensitivity,
    micActive,
    simEnabled,
    simLevel,
    spaceNoiseActive,
    noiseAlertEnabled,
    noiseAlertMode,
    sidebarOpen,
    onTelemetry
  };

  const simRef = useRef(null);

  // Manual replant resets tree cleanly (including clearing active alert banner)
  useEffect(() => {
    if (replantNonce === 0 || !simRef.current) return;
    const sim = simRef.current;
    sim.tree = buildTreeModel(Date.now() ^ Math.floor(Math.random() * 999999));
    sim.growth = 0.03;
    sim.health = 1.0;
    sim.status = 'growing';
    sim.tooNoisyTimer = 0;
    sim.deadQuietTimer = 0;
    sim.bloomCelebrated = false;
    sim.fallingLeaves = [];
  }, [replantNonce]);

  // Trigger a quick Clap! burst in the simulator
  useEffect(() => {
    if (simBurstNonce === 0 || !simRef.current) return;
    simRef.current.burstTimer = 0.65;
  }, [simBurstNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (!simRef.current) {
      const initialAmbient = [];
      for (let i = 0; i < 34; i++) {
        initialAmbient.push({
          x: Math.random(),
          y: Math.random() * 0.85,
          vx: 0.008 + Math.random() * 0.015,
          vy: (Math.random() - 0.5) * 0.01,
          size: 2 + Math.random() * 3.5,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.35 + Math.random() * 0.65
        });
      }

      simRef.current = {
        tree: buildTreeModel(421987),
        growth: 0.34,
        health: 1.0,
        status: 'growing',
        treesGrown: 0,
        bloomCelebrated: false,
        stormFactor: 0,
        windStrength: 0,
        windPhase: 0,
        leafPhase: 0,
        tooNoisyTimer: 0,
        deadQuietTimer: 0,
        burstTimer: 0,
        smoothedSimNoise: 0,
        fallingLeaves: [],
        ambient: initialAmbient,
        branchWorld: new Map(),
        lastTelemetryAt: 0
      };
    }

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawLeafCluster = (ctx2, theme, x, y, radius, angle, color, health, healthyHex) => {
      if (theme.leafShape === 'glow') {
        // Fast cached sprite glow (zero shadowBlur overhead)
        if (health > 0.25) {
          const sprite = getGlowOrbSprite(healthyHex);
          const drawSize = radius * (2.2 + health * 0.9);
          ctx2.save();
          ctx2.globalAlpha = clamp(health * 1.05, 0.25, 1);
          ctx2.drawImage(sprite, x - drawSize * 0.5, y - drawSize * 0.5, drawSize, drawSize);
          ctx2.restore();
        } else {
          ctx2.fillStyle = color;
          ctx2.beginPath();
          ctx2.arc(x, y, radius * 0.68, 0, Math.PI * 2);
          ctx2.fill();
        }
        return;
      }

      ctx2.save();
      ctx2.translate(x, y);
      ctx2.rotate(angle);
      ctx2.fillStyle = color;

      if (theme.leafShape === 'blossom') {
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx2.beginPath();
          ctx2.ellipse(
            Math.cos(a) * radius * 0.42,
            Math.sin(a) * radius * 0.42,
            radius * 0.42,
            radius * 0.27,
            a,
            0,
            Math.PI * 2
          );
          ctx2.fill();
        }
        ctx2.fillStyle = 'rgba(255, 232, 163, 0.9)';
        ctx2.beginPath();
        ctx2.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
        ctx2.fill();
      } else if (theme.leafShape === 'maple') {
        ctx2.beginPath();
        ctx2.moveTo(0, -radius * 0.95);
        ctx2.quadraticCurveTo(radius * 0.45, -radius * 0.4, radius * 0.9, -radius * 0.15);
        ctx2.quadraticCurveTo(radius * 0.4, radius * 0.25, radius * 0.55, radius * 0.72);
        ctx2.quadraticCurveTo(0, radius * 0.42, -radius * 0.55, radius * 0.72);
        ctx2.quadraticCurveTo(-radius * 0.4, radius * 0.25, -radius * 0.9, -radius * 0.15);
        ctx2.quadraticCurveTo(-radius * 0.45, -radius * 0.4, 0, -radius * 0.95);
        ctx2.fill();
      } else {
        ctx2.beginPath();
        ctx2.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
        ctx2.arc(-radius * 0.42, radius * 0.14, radius * 0.52, 0, Math.PI * 2);
        ctx2.arc(radius * 0.42, radius * 0.1, radius * 0.5, 0, Math.PI * 2);
        ctx2.fill();
      }

      ctx2.restore();
    };

    const drawWillowStrand = (ctx2, x, y, length, sway, color, droopFactor) => {
      ctx2.save();
      ctx2.strokeStyle = color;
      ctx2.lineWidth = 2.1;
      ctx2.lineCap = 'round';
      ctx2.beginPath();
      ctx2.moveTo(x, y);
      const len = length * (0.75 + droopFactor * 0.4);
      const cpX = x + sway * 16;
      const cpY = y + len * 0.55;
      const endX = x + sway * 26;
      const endY = y + len;
      ctx2.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx2.stroke();

      ctx2.fillStyle = color;
      const steps = 4;
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 0.5);
        const lx = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cpX + t * t * endX;
        const ly = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cpY + t * t * endY;
        ctx2.beginPath();
        ctx2.ellipse(lx + (i % 2 === 0 ? 3 : -3), ly, 4.2, 2.0, (i % 2 === 0 ? 0.5 : -0.5) + sway * 0.3, 0, Math.PI * 2);
        ctx2.fill();
      }
      ctx2.restore();
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const {
        themeId: currentThemeId,
        total: totalSetting,
        sensitivity: sensSetting,
        micActive: isMicOn,
        simEnabled: isSimOn,
        simLevel: simLevelSetting,
        spaceNoiseActive: isSpaceNoise,
        noiseAlertEnabled: alertEnabled,
        noiseAlertMode: alertMode,
        sidebarOpen: isSidebarOpen,
        onTelemetry: reportTelemetry
      } = propsRef.current;

      const theme = THEMES[currentThemeId] || THEMES.oak;
      const sim = simRef.current;
      const width = window.innerWidth;
      const height = window.innerHeight;
      const timeSec = now * 0.001;

      const sidebarWidth = isSidebarOpen ? 236 : 0;
      const visibleWidth = Math.max(260, width - sidebarWidth);
      const sceneCenterX = sidebarWidth + visibleWidth * 0.5;
      const groundY = height * 0.80;

      // 1) Sample sound level from real mic, Noise Simulator, Clap burst, or Spacebar
      let noiseLevel = 0;
      if (isMicOn && soundEngineRef.current) {
        noiseLevel = soundEngineRef.current.sampleLevel(sensSetting);
      }

      // Sensitivity multiplier for simulator: at default sensitivity=72, multiplier ≈ 1.0
      const simSensFactor = 0.35 + (clamp(sensSetting, 0, 100) / 72) * 0.65;
      let targetSim = 0;

      if (isSimOn) {
        const base = clamp(simLevelSetting / 100, 0, 1);
        const flutter =
          base > 0.01 ? (Math.sin(timeSec * 11.5) * 0.035 + Math.cos(timeSec * 19.2) * 0.025) : 0;
        targetSim = clamp((base + flutter) * simSensFactor, 0, 1);
      }

      if (sim.burstTimer > 0) {
        sim.burstTimer = Math.max(0, sim.burstTimer - dt);
        const burstEnv = Math.sin((sim.burstTimer / 0.65) * Math.PI);
        targetSim = Math.max(targetSim, clamp(0.88 * burstEnv * Math.max(0.75, simSensFactor), 0, 1));
      }

      if (isSpaceNoise) {
        const pulse = 0.78 + Math.sin(timeSec * 16) * 0.09;
        targetSim = Math.max(targetSim, clamp(pulse, 0, 1));
      }

      const simAlpha = targetSim > sim.smoothedSimNoise ? 0.32 : 0.14;
      sim.smoothedSimNoise += (targetSim - sim.smoothedSimNoise) * simAlpha;
      noiseLevel = Math.max(noiseLevel, sim.smoothedSimNoise);

      const noiseThreshold = 0.48;
      const isLoud = noiseLevel >= noiseThreshold;
      const excessNoise = isLoud ? (noiseLevel - noiseThreshold) / (1 - noiseThreshold) : 0;
      const activeSession = isMicOn || isSimOn || isSpaceNoise || sim.burstTimer > 0;

      // 2) Update tree growth, health & calm gradual withering physics
      if (sim.status === 'dead') {
        sim.stormFactor += ((isLoud ? 0.65 : 0.25) - sim.stormFactor) * dt * 1.4;
        sim.windStrength += ((isLoud ? 0.45 : 0.1) - sim.windStrength) * dt * 1.8;

        if (!isLoud && activeSession) {
          sim.deadQuietTimer += dt;
          if (sim.deadQuietTimer >= 2.6) {
            sim.tree = buildTreeModel(Date.now() ^ Math.floor(Math.random() * 999999));
            sim.growth = 0.025;
            sim.health = 1.0;
            sim.status = 'growing';
            sim.deadQuietTimer = 0;
            sim.bloomCelebrated = false;
          }
        } else if (isLoud) {
          sim.deadQuietTimer = Math.max(0, sim.deadQuietTimer - dt * 1.5);
        }
      } else if (isLoud) {
        sim.tooNoisyTimer = 1.0;
        // Gentle overcast shift and steady breeze (no violent jitter)
        sim.stormFactor += (clamp(0.35 + excessNoise * 0.45, 0, 0.8) - sim.stormFactor) * dt * 1.8;
        sim.windStrength += ((0.42 + excessNoise * 0.48) - sim.windStrength) * dt * 2.0;

        const drainRate = 0.10 + excessNoise * 0.18;
        sim.health = clamp(sim.health - drainRate * dt, 0, 1);

        // Detach leaves at a calm, readable pace so they drift gently downward
        const totalRatio = clamp(totalSetting / 100, 0.08, 1);
        const shedChance = (0.14 + excessNoise * 0.36) * (dt * 60);
        const shedTargetCount = Math.random() < shedChance ? (excessNoise > 0.65 ? 2 : 1) : 0;
        let shedThisFrame = 0;
        const allLeaves = sim.tree.leaves;
        for (let attempt = 0; attempt < 24 && shedThisFrame < shedTargetCount; attempt++) {
          const idx = Math.floor(Math.random() * allLeaves.length);
          const leaf = allLeaves[idx];
          if (
            !leaf.shed &&
            leaf.densityCutoff <= totalRatio &&
            sim.growth >= leaf.appearAt
          ) {
            const world = sim.branchWorld.get(leaf.branchId);
            if (world) {
              leaf.shed = true;
              leaf.regrowDelay = 2.0 + Math.random() * 3.5;
              const lx = lerp(world.x1, world.x2, leaf.t) + leaf.offsetX * world.scale;
              const ly = lerp(world.y1, world.y2, leaf.t) + leaf.offsetY * world.scale;
              const healthyHex = theme.leaves[leaf.colorIdx % theme.leaves.length];
              const dryHex = theme.witherLeaves[leaf.witherIdx % theme.witherLeaves.length];
              sim.fallingLeaves.push({
                x: lx,
                y: ly,
                vx: 10 + Math.random() * 28 + sim.windStrength * 26,
                vy: 6 + Math.random() * 18,
                rot: leaf.angle,
                vRot: (Math.random() - 0.5) * 2.2,
                size: leaf.size * world.scale * 0.85,
                color: lerpHex(dryHex, healthyHex, clamp(sim.health, 0, 1)),
                alpha: 1,
                flutterPhase: Math.random() * Math.PI * 2
              });
              shedThisFrame++;
            }
          }
        }

        if (alertEnabled && soundEngineRef.current && excessNoise > 0.08) {
          soundEngineRef.current.triggerAlert(alertMode);
        }

        if (sim.health <= 0.001) {
          sim.health = 0;
          sim.status = 'dead';
          sim.deadQuietTimer = 0;
          // Gently release remaining leaves
          for (const leaf of allLeaves) {
            if (!leaf.shed && leaf.densityCutoff <= totalRatio && sim.growth >= leaf.appearAt) {
              leaf.shed = true;
              const world = sim.branchWorld.get(leaf.branchId);
              if (world && sim.fallingLeaves.length < 140) {
                const lx = lerp(world.x1, world.x2, leaf.t) + leaf.offsetX * world.scale;
                const ly = lerp(world.y1, world.y2, leaf.t) + leaf.offsetY * world.scale;
                sim.fallingLeaves.push({
                  x: lx,
                  y: ly,
                  vx: 12 + Math.random() * 38,
                  vy: 4 + Math.random() * 22,
                  rot: leaf.angle,
                  vRot: (Math.random() - 0.5) * 2.6,
                  size: leaf.size * world.scale * 0.85,
                  color: theme.witherLeaves[leaf.witherIdx % theme.witherLeaves.length],
                  alpha: 1,
                  flutterPhase: Math.random() * Math.PI * 2
                });
              }
            }
          }
        }
      } else {
        sim.tooNoisyTimer = Math.max(0, sim.tooNoisyTimer - dt);
        sim.stormFactor += (0 - sim.stormFactor) * dt * 1.4;
        sim.windStrength += (0.1 - sim.windStrength) * dt * 1.8;

        if (activeSession) {
          sim.health = clamp(sim.health + 0.12 * dt, 0, 1);

          if (sim.health > 0.35) {
            for (const leaf of sim.tree.leaves) {
              if (leaf.shed) {
                leaf.regrowDelay -= dt * (0.7 + sim.health * 0.8);
                if (leaf.regrowDelay <= 0) {
                  leaf.shed = false;
                }
              }
            }
          }

          const quietBonus = 1 - noiseLevel / noiseThreshold;
          const growthSpeed = 0.017 + quietBonus * 0.013;
          sim.growth = clamp(sim.growth + growthSpeed * dt, 0, 1);

          if (sim.growth >= 0.999) {
            sim.growth = 1;
            sim.status = 'blooming';
            if (!sim.bloomCelebrated) {
              sim.bloomCelebrated = true;
              sim.treesGrown += 1;
            }
          } else {
            sim.status = 'growing';
          }
        }
      }

      // Advance integrated phases smoothly so wind speed changes never cause phase jumps
      sim.windPhase += dt * (1.2 + sim.windStrength * 1.2);
      sim.leafPhase += dt * (1.9 + sim.windStrength * 1.4);

      // 3) Render sky background
      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, lerpHex(theme.skyTop, theme.stormTop, sim.stormFactor));
      skyGrad.addColorStop(0.55, lerpHex(theme.skyMid, theme.stormMid, sim.stormFactor));
      skyGrad.addColorStop(1, lerpHex(theme.skyBottom, theme.stormBottom, sim.stormFactor));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      if (theme.stars) {
        const starAlphaBase = 1 - sim.stormFactor * 0.7;
        for (const s of sim.tree.stars) {
          const twinkle = 0.45 + 0.55 * Math.sin(timeSec * s.speed + s.phase);
          ctx.fillStyle = `rgba(225, 240, 255, ${(twinkle * starAlphaBase).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const celestialX = sidebarWidth + visibleWidth * 0.78;
      const celestialY = height * 0.2;
      const celestialAlpha = 1 - sim.stormFactor * 0.78;
      if (celestialAlpha > 0.05) {
        ctx.save();
        ctx.globalAlpha = celestialAlpha;
        const glowR = Math.min(width, height) * 0.19;
        const sunHalo = ctx.createRadialGradient(celestialX, celestialY, 8, celestialX, celestialY, glowR);
        sunHalo.addColorStop(0, theme.sunGlow);
        sunHalo.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sunHalo;
        ctx.beginPath();
        ctx.arc(celestialX, celestialY, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = theme.sunColor;
        ctx.beginPath();
        ctx.arc(celestialX, celestialY, Math.min(width, height) * 0.04, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      const cloudColor = lerpHex('#ffffff', '#3f4752', sim.stormFactor * 0.85);
      ctx.fillStyle = cloudColor;
      ctx.globalAlpha = theme.stars ? 0.14 + sim.stormFactor * 0.25 : 0.32 + sim.stormFactor * 0.35;
      for (let c = 0; c < 4; c++) {
        const cx = ((c * 0.31 + timeSec * 0.008) % 1.35 - 0.18) * width;
        const cy = height * (0.14 + (c % 2) * 0.11);
        const cr = 34 + (c % 3) * 14;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.arc(cx + cr * 0.9, cy - cr * 0.18, cr * 0.8, 0, Math.PI * 2);
        ctx.arc(cx + cr * 1.75, cy + cr * 0.05, cr * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const drawHill = (yBase, amp, freq, phase, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width + 40; x += 36) {
          const y =
            yBase +
            Math.sin(x * freq + phase) * amp +
            Math.cos(x * freq * 0.55 - phase) * (amp * 0.45);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();
      };

      drawHill(groundY - height * 0.15, 28, 0.0032, 0.7, lerpHex(theme.farHill, '#363d47', sim.stormFactor * 0.55));
      drawHill(groundY - height * 0.08, 22, 0.0044, 2.4, lerpHex(theme.midHill, '#2e353d', sim.stormFactor * 0.55));

      if (theme.water) {
        const lakeGrad = ctx.createLinearGradient(0, groundY - 26, 0, groundY + 12);
        lakeGrad.addColorStop(0, 'rgba(165, 224, 226, 0.42)');
        lakeGrad.addColorStop(1, 'rgba(56, 108, 118, 0.25)');
        ctx.fillStyle = lakeGrad;
        ctx.fillRect(0, groundY - 24, width, 34);
      }

      const groundGrad = ctx.createLinearGradient(0, groundY - 20, 0, height);
      groundGrad.addColorStop(0, lerpHex(theme.groundTop, '#2d3330', sim.stormFactor * 0.55));
      groundGrad.addColorStop(1, lerpHex(theme.groundBottom, '#1c201e', sim.stormFactor * 0.55));
      ctx.fillStyle = groundGrad;
      ctx.beginPath();
      ctx.moveTo(0, groundY + 8);
      ctx.quadraticCurveTo(sceneCenterX, groundY - 28, width, groundY + 10);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // 4) Compute & draw procedural tree
      const treeScale = clamp(Math.min(visibleWidth * 0.82, height * 0.76) / 560, 0.48, 1.28);
      const totalRatio = clamp(totalSetting / 100, 0.08, 1);
      const scaleWithTotal = treeScale * (0.78 + totalRatio * 0.34);
      const droopFactor = sim.status === 'dead' ? 0.55 : (1 - sim.health) * 0.38;
      const baseX = sceneCenterX;
      const baseY = groundY - 4;

      ctx.fillStyle = theme.soilColor;
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + 4, 42 * scaleWithTotal, 11 * scaleWithTotal, 0, 0, Math.PI * 2);
      ctx.fill();

      if (sim.growth < 0.12) {
        const seedAlpha = clamp(1 - (sim.growth - 0.05) / 0.07, 0, 1);
        ctx.save();
        ctx.globalAlpha = seedAlpha;
        ctx.fillStyle = '#8b5e34';
        ctx.beginPath();
        ctx.ellipse(baseX, baseY - 2, 7.5, 5.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5c3a1e';
        ctx.beginPath();
        ctx.arc(baseX - 4, baseY - 4, 4.5, Math.PI * 0.6, Math.PI * 1.8);
        ctx.fill();
        ctx.restore();
      }

      sim.branchWorld.clear();
      const barkMain = lerpHex(theme.deadBark, theme.barkDark, sim.status === 'dead' ? 0 : clamp(sim.health, 0, 1));
      const barkHighlight = lerpHex(theme.deadBark, theme.barkLight, sim.status === 'dead' ? 0 : clamp(sim.health, 0, 1));

      if (sim.growth > 0.14) {
        const rootScale = easeOutCubic((sim.growth - 0.14) / 0.5) * scaleWithTotal;
        ctx.strokeStyle = barkMain;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, 10 * rootScale);
        ctx.beginPath();
        ctx.moveTo(baseX - 6 * rootScale, baseY - 6 * rootScale);
        ctx.quadraticCurveTo(baseX - 18 * rootScale, baseY + 2, baseX - 30 * rootScale, baseY + 6);
        ctx.moveTo(baseX + 6 * rootScale, baseY - 6 * rootScale);
        ctx.quadraticCurveTo(baseX + 18 * rootScale, baseY + 2, baseX + 30 * rootScale, baseY + 6);
        ctx.stroke();
      }

      for (const b of sim.tree.branches) {
        if (b.densityCutoff > totalRatio) continue;
        const localProgress = easeOutCubic((sim.growth - b.startGrowth) / (b.endGrowth - b.startGrowth));
        if (localProgress <= 0.005) continue;

        let x1 = baseX;
        let y1 = baseY;
        let parentAngle = -Math.PI / 2;

        if (b.parentId !== -1) {
          const parent = sim.branchWorld.get(b.parentId);
          if (!parent) continue;
          const tAttach = Math.min(b.attachT, parent.progress);
          const tt = tAttach / Math.max(0.001, parent.progress);
          const inv = 1 - tt;
          x1 = inv * inv * parent.x1 + 2 * inv * tt * parent.cpx + tt * tt * parent.x2;
          y1 = inv * inv * parent.y1 + 2 * inv * tt * parent.cpy + tt * tt * parent.y2;
          parentAngle = parent.angle;
        }

        const windSway =
          Math.sin(sim.windPhase + b.swayPhase) * b.swayAmp * (0.85 + sim.windStrength * 1.15) +
          sim.windStrength * 0.032 * b.depth;

        let angle = parentAngle + b.relAngle + windSway;
        if (b.depth >= 1 && droopFactor > 0.01) {
          const sideSign = Math.cos(angle) >= 0 ? 1 : -1;
          angle += sideSign * droopFactor * (0.2 + b.depth * 0.08);
        }

        const maturityScale = 0.32 + 0.68 * easeOutCubic(sim.growth);
        const len = b.length * localProgress * scaleWithTotal * maturityScale;
        const thickBase = Math.max(1.2, b.thickness * (0.4 + 0.6 * easeOutCubic(sim.growth)) * scaleWithTotal * (0.45 + 0.55 * localProgress));
        const thickTip = Math.max(0.9, thickBase * 0.6);

        const x2 = x1 + Math.cos(angle) * len;
        const y2 = y1 + Math.sin(angle) * len;
        const midX = (x1 + x2) * 0.5;
        const midY = (y1 + y2) * 0.5;
        const perpX = -Math.sin(angle);
        const perpY = Math.cos(angle);
        const cpx = midX + perpX * len * b.curve;
        const cpy = midY + perpY * len * b.curve;

        sim.branchWorld.set(b.id, {
          x1,
          y1,
          cpx,
          cpy,
          x2,
          y2,
          angle,
          progress: localProgress,
          scale: scaleWithTotal * maturityScale
        });

        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, barkMain);
        grad.addColorStop(1, barkHighlight);
        ctx.strokeStyle = grad;
        ctx.lineWidth = (thickBase + thickTip) * 0.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(cpx, cpy, x2, y2);
        ctx.stroke();
      }

      if (sim.status !== 'dead') {
        const healthColorT = clamp(sim.health, 0, 1);
        for (const leaf of sim.tree.leaves) {
          if (leaf.shed || leaf.densityCutoff > totalRatio) continue;
          const bloomT = easeOutCubic((sim.growth - leaf.appearAt) / 0.14);
          if (bloomT <= 0.02) continue;

          const world = sim.branchWorld.get(leaf.branchId);
          if (!world) continue;

          const inv = 1 - leaf.t;
          const bx = inv * inv * world.x1 + 2 * inv * leaf.t * world.cpx + leaf.t * leaf.t * world.x2;
          const by = inv * inv * world.y1 + 2 * inv * leaf.t * world.cpy + leaf.t * leaf.t * world.y2;

          const flutter =
            Math.sin(sim.leafPhase + leaf.wobblePhase) * (1.1 + sim.windStrength * 1.9);

          const lx = bx + leaf.offsetX * world.scale + flutter;
          const ly = by + leaf.offsetY * world.scale + droopFactor * 14;

          const healthyHex = theme.leaves[leaf.colorIdx % theme.leaves.length];
          const dryHex = theme.witherLeaves[leaf.witherIdx % theme.witherLeaves.length];
          const leafColor = lerpHex(dryHex, healthyHex, healthColorT);

          if (theme.leafShape === 'willow') {
            drawWillowStrand(
              ctx,
              lx,
              ly,
              leaf.willowLength * bloomT * world.scale,
              Math.sin(sim.windPhase + leaf.wobblePhase) * (0.2 + sim.windStrength * 0.25) + sim.windStrength * 0.25,
              leafColor,
              droopFactor
            );
          } else {
            const radius = leaf.size * bloomT * world.scale * (0.78 + healthColorT * 0.22);
            drawLeafCluster(
              ctx,
              theme,
              lx,
              ly,
              radius,
              leaf.angle + flutter * 0.05,
              leafColor,
              sim.health,
              healthyHex
            );
          }
        }
      }

      const grassSpreadWidth = Math.min(visibleWidth, 640) * 0.65;
      for (const g of sim.tree.grass) {
        const gProg = easeOutCubic((sim.growth - g.appearAt) / 0.22);
        if (gProg <= 0.02) continue;
        const gx = sceneCenterX + g.offsetX * grassSpreadWidth;
        const gy = groundY + 4 + Math.abs(g.offsetX) * 14;
        const gh = g.height * gProg * (0.65 + sim.health * 0.35);
        const sway = Math.sin(sim.windPhase * 1.15 + g.phase) * (2.0 + sim.windStrength * 3.5) + sim.windStrength * 4;
        const tipX = gx + g.lean * 12 + sway;
        const tipY = gy - gh;

        ctx.strokeStyle = lerpHex('#665d46', theme.leaves[0], sim.status === 'dead' ? 0 : sim.health);
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + sway * 0.4, gy - gh * 0.55, tipX, tipY);
        ctx.stroke();

        if (g.hasFlower && sim.status !== 'dead' && sim.health > 0.45 && gProg > 0.7) {
          ctx.fillStyle = theme.flowerColors[g.flowerColorIdx % theme.flowerColors.length];
          ctx.beginPath();
          ctx.arc(tipX, tipY, 3.2 * gProg, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (let i = sim.fallingLeaves.length - 1; i >= 0; i--) {
        const fl = sim.fallingLeaves[i];
        fl.vx += (sim.windStrength * 34 - fl.vx * 0.9) * dt;
        fl.vy += 58 * dt;
        fl.vy = Math.min(fl.vy, 95);
        fl.x += (fl.vx + Math.sin(sim.leafPhase * 1.3 + fl.flutterPhase) * 18) * dt;
        fl.y += fl.vy * dt;
        fl.rot += fl.vRot * dt;

        if (fl.y > groundY + 24) {
          fl.alpha -= dt * 1.4;
          fl.vy = 0;
          fl.vx *= 0.8;
        }
        if (fl.alpha <= 0.02 || fl.x < -80 || fl.x > width + 80) {
          sim.fallingLeaves.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = clamp(fl.alpha, 0, 1);
        ctx.translate(fl.x, fl.y);
        ctx.rotate(fl.rot);
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, fl.size * 0.65, fl.size * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (sim.status !== 'dead' && sim.growth > 0.25) {
        const ambientVisibility = clamp((sim.growth - 0.25) / 0.4, 0, 1) * sim.health;
        for (const p of sim.ambient) {
          p.x += (p.vx * (0.6 + sim.windStrength * 1.8)) * dt;
          p.y += (p.vy + (theme.ambientType === 'petal' || theme.ambientType === 'leaf' ? 0.022 : -0.008)) * dt;
          if (p.x > 1.05) p.x = -0.05;
          if (p.y > 0.88) p.y = 0.05;
          if (p.y < 0.04) p.y = 0.84;

          const px = p.x * width;
          const py = p.y * height + Math.sin(timeSec * 2 + p.phase) * 8;
          const pulse = 0.55 + 0.45 * Math.sin(timeSec * 3.1 + p.phase);

          ctx.save();
          ctx.globalAlpha = p.alpha * pulse * ambientVisibility;
          ctx.fillStyle = theme.ambientColor;
          if (theme.ambientType === 'firefly' || theme.ambientType === 'wisp') {
            ctx.globalAlpha = p.alpha * pulse * ambientVisibility * 0.26;
            ctx.beginPath();
            ctx.arc(px, py, p.size * 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = p.alpha * pulse * ambientVisibility;
            ctx.beginPath();
            ctx.arc(px, py, p.size * 0.85, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.translate(px, py);
            ctx.rotate(timeSec + p.phase);
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.72, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (now - sim.lastTelemetryAt > 65) {
        sim.lastTelemetryAt = now;
        reportTelemetry?.({
          noiseLevel,
          noiseThreshold,
          isLoud,
          growth: sim.growth,
          health: sim.health,
          status: sim.status,
          stageLabel: getStageLabel(sim.growth, sim.status),
          treesGrown: sim.treesGrown,
          replantProgress: sim.status === 'dead' ? clamp(sim.deadQuietTimer / 2.6, 0, 1) : 0,
          showTooNoisy: sim.tooNoisyTimer > 0 && alertEnabled
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [soundEngineRef]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 block h-full w-full select-none"
      aria-label="Interactive tree that grows with silence and withers when noisy"
    />
  );
}
