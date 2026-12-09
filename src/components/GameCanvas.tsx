import React, { useEffect, useRef } from 'react';
import {
  ISLAND_MARGIN,
  ITEMS,
  STRUCTURES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../data/gameData';
import {
  FloatingText,
  GameState,
  InteractionTarget,
  Particle,
  ResourceNode,
  StructureType,
  WorldAnimal,
  WorldEnemy,
} from '../types/game';
import { canPlaceStructure, getDayNightInfo } from '../utils/gameSimulation';

interface GameCanvasProps {
  gameState: GameState;
  buildModeStructure: StructureType | null;
  buildPreviewPos: { x: number; y: number };
  onMoveBuildPreview: (pos: { x: number; y: number }) => void;
  nearestTarget: InteractionTarget | null;
  particles: Particle[];
  floatingTexts: FloatingText[];
  onCanvasTapWorld?: (worldX: number, worldY: number) => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  buildModeStructure,
  buildPreviewPos,
  onMoveBuildPreview,
  nearestTarget,
  particles,
  floatingTexts,
  onCanvasTapWorld,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef({ x: gameState.player.x, y: gameState.player.y });
  const latestRef = useRef({
    gameState,
    buildModeStructure,
    buildPreviewPos,
    nearestTarget,
    particles,
    floatingTexts,
  });

  latestRef.current = {
    gameState,
    buildModeStructure,
    buildPreviewPos,
    nearestTarget,
    particles,
    floatingTexts,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let startTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
    };

    const render = (now: number) => {
      resize();
      const t = (now - startTime) / 1000;
      const {
        gameState: gs,
        buildModeStructure: bStruct,
        buildPreviewPos: bPos,
        nearestTarget: target,
        particles: parts,
        floatingTexts: floats,
      } = latestRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewW = canvas.width / dpr;
      const viewH = canvas.height / dpr;

      // Scale so vertical visible world height is ~620 units on phones and ~760 on larger tablets/desktop
      const scale = Math.max(0.82, Math.min(1.35, viewH / 680));

      // Smooth camera follow
      cameraRef.current.x += (gs.player.x - cameraRef.current.x) * 0.14;
      cameraRef.current.y += (gs.player.y - cameraRef.current.y) * 0.14;
      const camX = cameraRef.current.x;
      const camY = cameraRef.current.y;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Deep Ocean Background
      ctx.fillStyle = '#0D6FB8';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(viewW / 2, viewH / 2);
      ctx.scale(scale, scale);
      ctx.translate(-camX, -camY);

      // Ocean wave glints
      ctx.strokeStyle = 'rgba(130, 224, 255, 0.25)';
      ctx.lineWidth = 3;
      for (let wy = 80; wy < WORLD_HEIGHT; wy += 120) {
        for (let wx = 80; wx < WORLD_WIDTH; wx += 220) {
          const offset = Math.sin(t * 1.4 + wy * 0.02 + wx * 0.01) * 14;
          ctx.beginPath();
          ctx.moveTo(wx + offset, wy);
          ctx.quadraticCurveTo(wx + 24 + offset, wy - 7, wx + 48 + offset, wy);
          ctx.stroke();
        }
      }

      // 2. Island Shoreline Foam, Beach Sand, and Lush Meadow
      const cx = WORLD_WIDTH / 2;
      const cy = WORLD_HEIGHT / 2;
      const rx = WORLD_WIDTH / 2 - ISLAND_MARGIN;
      const ry = WORLD_HEIGHT / 2 - ISLAND_MARGIN;

      // Shallow turquoise reef halo
      ctx.fillStyle = '#2BB5E8';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 58 + Math.sin(t * 1.8) * 5, ry + 52 + Math.sin(t * 1.8) * 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // White surf foam
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 12 + Math.sin(t * 2.2) * 4, ry + 10 + Math.sin(t * 2.2) * 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden sandy beach
      ctx.fillStyle = '#F2CF7E';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lush grass island interior
      ctx.fillStyle = '#6DB33F';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deeper forest grass patch
      ctx.fillStyle = '#5CA232';
      ctx.beginPath();
      ctx.ellipse(cx - 320, cy - 110, 310, 230, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + 420, cy - 140, 260, 210, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Rocky northern highland floor
      ctx.fillStyle = '#8F9B8C';
      ctx.beginPath();
      ctx.ellipse(1150, 360, 240, 125, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A7B2A3';
      ctx.fillRect(1040, 290, 220, 120);
      ctx.strokeStyle = '#687366';
      ctx.lineWidth = 3;
      ctx.strokeRect(1040, 290, 220, 120);

      // Dirt footpaths connecting Base -> Pond -> Ruins -> Dock
      ctx.strokeStyle = '#C9A46B';
      ctx.lineWidth = 34;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(1120, 1340);
      ctx.quadraticCurveTo(1090, 1100, 1100, 910);
      ctx.quadraticCurveTo(1230, 880, 1320, 845);
      ctx.moveTo(1100, 910);
      ctx.quadraticCurveTo(1080, 620, 1140, 410);
      ctx.stroke();

      // Subtle grass tufts & pebbles
      ctx.fillStyle = '#4B8B26';
      for (let gx = 420; gx < 1780; gx += 130) {
        for (let gy = 420; gy < 1220; gy += 115) {
          if ((gx + gy) % 3 === 0) {
            ctx.beginPath();
            ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
            ctx.arc(gx + 8, gy + 3, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Expanded-world biomes: eastern wild coast, northern cliffs and southern dunes.
      // These are terrain layers only; gameplay bounds and collision use the same world ellipse.
      ctx.fillStyle = '#477F39';
      ctx.beginPath();
      ctx.ellipse(2240, 1010, 390, 520, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#82958A';
      ctx.beginPath();
      ctx.ellipse(1420, 250, 520, 155, 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D8B978';
      ctx.beginPath();
      ctx.ellipse(980, 1690, 720, 180, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#315F32';
      for (let i = 0; i < 34; i++) {
        const x = 1980 + (i % 6) * 92 + Math.sin(i * 2.1) * 24;
        const y = 700 + Math.floor(i / 6) * 132 + Math.cos(i * 1.7) * 20;
        ctx.beginPath();
        ctx.arc(x, y, 22 + (i % 3) * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Extended trails encourage exploration beyond the original central clearing.
      ctx.strokeStyle = '#C9A46B';
      ctx.lineWidth = 30;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(1330, 900);
      ctx.quadraticCurveTo(1680, 850, 1960, 980);
      ctx.quadraticCurveTo(2190, 1110, 2380, 1280);
      ctx.moveTo(1120, 1340);
      ctx.quadraticCurveTo(1050, 1540, 980, 1680);
      ctx.stroke();

      // Starter base farm plots visual indicator near clearing
      drawBaseFarmRows(ctx, gs);

      // 3. Draw Structures & Resource Nodes & Entities sorted by Y for proper 2.5D top-down depth
      type Drawable = { y: number; draw: () => void };
      const drawables: Drawable[] = [];

      for (const node of gs.nodes) {
        if (node.hp <= 0) continue;
        drawables.push({
          y: node.type === 'fresh_pond' || node.type === 'shore_dock' ? node.y - 80 : node.y,
          draw: () => drawNode(ctx, node, t, gs.boatBuilt, target?.kind === 'node' && target.id === node.id),
        });
      }

      for (const st of gs.structures) {
        drawables.push({
          y: st.type === 'farm' ? st.y - 40 : st.y,
          draw: () => drawStructure(ctx, st.type, st.x, st.y, t, target?.kind === 'structure' && target.id === st.id),
        });
      }

      for (const animal of gs.animals) {
        drawables.push({
          y: animal.y,
          draw: () => drawAnimal(ctx, animal, t, target?.kind === 'animal' && target.id === animal.id),
        });
      }

      const { isNight } = getDayNightInfo(gs.timeOfDay);
      for (const enemy of gs.enemies) {
        if (enemy.hp <= 0 || enemy.respawnTimer > 0) continue;
        if (enemy.nightOnly && !isNight) continue;
        drawables.push({
          y: enemy.y,
          draw: () => drawEnemy(ctx, enemy, t),
        });
      }

      drawables.push({
        y: gs.player.y,
        draw: () => drawPlayer(ctx, gs),
      });

      drawables.sort((a, b) => a.y - b.y);
      for (const d of drawables) {
        d.draw();
      }

      // 4. Build Mode Placement Footprint Preview
      if (bStruct) {
        const def = STRUCTURES[bStruct];
        const check = canPlaceStructure(bStruct, bPos.x, bPos.y, gs);
        ctx.save();
        ctx.translate(bPos.x, bPos.y);
        ctx.fillStyle = check.valid ? 'rgba(46, 125, 50, 0.35)' : 'rgba(186, 26, 26, 0.42)';
        ctx.strokeStyle = check.valid ? '#88D982' : '#FFB4AB';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.roundRect(-def.width / 2, -def.height / 2, def.width, def.height, 10);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 13px Capriola, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(def.name, 0, -def.height / 2 - 10);
        ctx.restore();
      }

      // 5. Particles
      for (const p of parts) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 6. Floating Feedback Texts
      for (const ft of floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life));
        ctx.font = 'bold 16px "Sometype Mono", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#241910';
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // 7. Day/Night Atmospheric Lighting Overlay (with warm lantern/campfire light pools)
      const dayInfo = getDayNightInfo(gs.timeOfDay);
      if (dayInfo.darknessAlpha > 0.02) {
        ctx.save();
        // Screen-space darkness with radial light cutouts
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const lightCanvas = document.createElement('canvas');
        lightCanvas.width = Math.max(1, Math.floor(viewW));
        lightCanvas.height = Math.max(1, Math.floor(viewH));
        const lctx = lightCanvas.getContext('2d');
        if (lctx) {
          lctx.fillStyle = `rgba(9, 24, 48, ${dayInfo.darknessAlpha})`;
          lctx.fillRect(0, 0, viewW, viewH);

          lctx.globalCompositeOperation = 'destination-out';
          const punchLight = (wx: number, wy: number, radiusWorld: number) => {
            const sx = (wx - camX) * scale + viewW / 2;
            const sy = (wy - camY) * scale + viewH / 2;
            const r = radiusWorld * scale;
            const grad = lctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
            grad.addColorStop(0, 'rgba(0,0,0,1)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            lctx.fillStyle = grad;
            lctx.beginPath();
            lctx.arc(sx, sy, r, 0, Math.PI * 2);
            lctx.fill();
          };

          const torchEquipped = gs.player.equippedTool === 'torch';
          punchLight(gs.player.x, gs.player.y, torchEquipped ? 255 : 135);
          for (const st of gs.structures) {
            if (st.type === 'campfire') punchLight(st.x, st.y, 195 + Math.sin(t * 7) * 8);
            if (st.type === 'watchtower' || st.type === 'house') punchLight(st.x, st.y, 210);
          }
          ctx.drawImage(lightCanvas, 0, 0);
        }
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const viewW = rect.width;
    const viewH = rect.height;
    const scale = Math.max(0.82, Math.min(1.35, viewH / 680));
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const worldX = (sx - viewW / 2) / scale + cameraRef.current.x;
    const worldY = (sy - viewH / 2) / scale + cameraRef.current.y;

    if (buildModeStructure) {
      onMoveBuildPreview({
        x: Math.max(120, Math.min(WORLD_WIDTH - 120, worldX)),
        y: Math.max(120, Math.min(WORLD_HEIGHT - 120, worldY)),
      });
    } else if (onCanvasTapWorld) {
      onCanvasTapWorld(worldX, worldY);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      className="absolute inset-0 w-full h-full block cursor-crosshair"
    />
  );
};

function drawBaseFarmRows(ctx: CanvasRenderingContext2D, gs: GameState) {
  const startX = 1150;
  const startY = 980;
  ctx.save();
  ctx.fillStyle = '#754927';
  ctx.strokeStyle = '#4C2700';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(startX - 58, startY - 42, 116, 84, 8);
  ctx.fill();
  ctx.stroke();

  gs.plots.slice(0, 4).forEach((plot, idx) => {
    const px = startX - 32 + (idx % 2) * 64;
    const py = startY - 18 + Math.floor(idx / 2) * 36;
    ctx.fillStyle = plot.state === 'needs_water' ? '#9C683D' : '#5D361B';
    ctx.fillRect(px - 22, py - 10, 44, 20);
    if (plot.cropId) {
      const stage = plot.state === 'ready' ? 1 : 0.65;
      ctx.fillStyle = plot.cropId === 'berries' ? '#E53935' : plot.cropId === 'carrots' ? '#FB8C00' : '#F5B82E';
      ctx.beginPath();
      ctx.arc(px - 10, py, 4.5 * stage, 0, Math.PI * 2);
      ctx.arc(px + 10, py, 4.5 * stage, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#43A047';
      ctx.beginPath();
      ctx.arc(px - 10, py - 5, 5 * stage, 0, Math.PI * 2);
      ctx.arc(px + 10, py - 5, 5 * stage, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawNode(
  ctx: CanvasRenderingContext2D,
  node: ResourceNode,
  t: number,
  boatBuilt: boolean,
  isTarget: boolean
) {
  ctx.save();
  const shakeX = node.hitShake > 0 ? Math.sin(t * 55) * 4 * node.hitShake : 0;
  ctx.translate(node.x + shakeX, node.y);

  if (isTarget) {
    ctx.strokeStyle = '#F5B82E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 6, node.radius + 10, (node.radius + 10) * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (node.type === 'fresh_pond') {
    ctx.fillStyle = '#788875';
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E88E5';
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 43, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-10, -4, 24 + Math.sin(t * 2) * 3, 12 + Math.sin(t * 2) * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (node.type === 'shore_dock') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-34, -22, 68, 96);
    ctx.fillStyle = '#9C5A25';
    ctx.strokeStyle = '#4C2700';
    ctx.lineWidth = 3;
    for (let py = -22; py <= 58; py += 16) {
      ctx.fillRect(-34, py, 68, 13);
      ctx.strokeRect(-34, py, 68, 13);
    }
    if (boatBuilt) {
      ctx.save();
      ctx.translate(46, 36 + Math.sin(t * 2.5) * 3);
      ctx.fillStyle = '#A05A2C';
      ctx.strokeStyle = '#3E2009';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 14, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF8E1';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(16, -4);
      ctx.lineTo(0, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (node.type === 'oak_tree') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 30, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#79451E';
    ctx.strokeStyle = '#3B1E08';
    ctx.lineWidth = 3;
    ctx.fillRect(-9, -16, 18, 28);
    ctx.strokeRect(-9, -16, 18, 28);
    const sway = Math.sin(t * 1.6 + node.x * 0.01) * 1.5;
    ctx.fillStyle = '#2E7D32';
    ctx.beginPath();
    ctx.arc(sway - 12, -26, 22, 0, Math.PI * 2);
    ctx.arc(sway + 12, -26, 22, 0, Math.PI * 2);
    ctx.arc(sway, -40, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#43A047';
    ctx.beginPath();
    ctx.arc(sway - 4, -42, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.type === 'pine_tree') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6D3B17';
    ctx.strokeStyle = '#3B1E08';
    ctx.lineWidth = 3;
    ctx.fillRect(-7, -10, 14, 22);
    ctx.strokeRect(-7, -10, 14, 22);
    const sway = Math.sin(t * 1.8 + node.y * 0.01) * 1.5;
    for (let layer = 0; layer < 3; layer++) {
      const yOff = -8 - layer * 16;
      const w = 30 - layer * 6;
      ctx.fillStyle = layer === 2 ? '#43A047' : '#1B6D24';
      ctx.beginPath();
      ctx.moveTo(sway, yOff - 24);
      ctx.lineTo(w, yOff);
      ctx.lineTo(-w, yOff);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (node.type === 'stone_rock' || node.type === 'metal_vein') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = node.type === 'metal_vein' ? '#546E7A' : '#8C939A';
    ctx.strokeStyle = '#263238';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, 8);
    ctx.lineTo(-16, -14);
    ctx.lineTo(4, -20);
    ctx.lineTo(22, -6);
    ctx.lineTo(18, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (node.type === 'metal_vein') {
      ctx.fillStyle = '#90CAF9';
      ctx.fillRect(-8, -10, 8, 7);
      ctx.fillRect(4, -4, 7, 6);
    }
  } else if (node.type === 'berry_bush') {
    ctx.fillStyle = '#2E7D32';
    ctx.strokeStyle = '#143D17';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E53935';
    [[-6, -4], [5, -6], [2, 4], [-5, 5]].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (node.type === 'herb_patch') {
    ctx.fillStyle = '#43A047';
    ctx.strokeStyle = '#1B4D1E';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 6, -2, 6, 10, i * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (node.type === 'ruin_relic') {
    const pulse = 1 + Math.sin(t * 4) * 0.14;
    ctx.fillStyle = 'rgba(245, 184, 46, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = node.bookId ? '#8D5122' : '#F5B82E';
    ctx.strokeStyle = '#4C2700';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-12, -10, 24, 20, 4);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawStructure(
  ctx: CanvasRenderingContext2D,
  type: StructureType,
  x: number,
  y: number,
  t: number,
  isTarget: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  const def = STRUCTURES[type];

  if (isTarget) {
    ctx.strokeStyle = '#F5B82E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-def.width / 2 - 6, -def.height / 2 - 6, def.width + 12, def.height + 12, 12);
    ctx.stroke();
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, def.height * 0.35, def.width * 0.45, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  if (type === 'campfire') {
    ctx.fillStyle = '#78909C';
    ctx.strokeStyle = '#263238';
    ctx.lineWidth = 2.5;
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 14, Math.sin(ang) * 9 + 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const flicker = Math.sin(t * 14) * 3;
    ctx.fillStyle = '#FF6D00';
    ctx.beginPath();
    ctx.moveTo(0, -22 + flicker);
    ctx.quadraticCurveTo(14, -4, 0, 6);
    ctx.quadraticCurveTo(-14, -4, 0, -22 + flicker);
    ctx.fill();
    ctx.fillStyle = '#FFEB3B';
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'house') {
    ctx.fillStyle = '#E3B57E';
    ctx.strokeStyle = '#4C2700';
    ctx.lineWidth = 3;
    ctx.fillRect(-52, -16, 104, 60);
    ctx.strokeRect(-52, -16, 104, 60);
    ctx.fillStyle = '#D84315';
    ctx.beginPath();
    ctx.moveTo(-62, -14);
    ctx.lineTo(0, -56);
    ctx.lineTo(62, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5D3A1A';
    ctx.fillRect(-14, 12, 28, 32);
    ctx.strokeRect(-14, 12, 28, 32);
  } else if (type === 'workshop') {
    ctx.fillStyle = '#90A4AE';
    ctx.strokeStyle = '#263238';
    ctx.lineWidth = 3;
    ctx.fillRect(-46, -14, 92, 54);
    ctx.strokeRect(-46, -14, 92, 54);
    ctx.fillStyle = '#A05A2C';
    ctx.beginPath();
    ctx.moveTo(-54, -12);
    ctx.lineTo(0, -48);
    ctx.lineTo(54, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF6D00';
    ctx.beginPath();
    ctx.arc(0, 20, 14, Math.PI, 0);
    ctx.lineTo(14, 40);
    ctx.lineTo(-14, 40);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'storage') {
    ctx.fillStyle = '#BC7A3E';
    ctx.strokeStyle = '#4C2700';
    ctx.lineWidth = 3;
    ctx.fillRect(-44, -22, 88, 58);
    ctx.strokeRect(-44, -22, 88, 58);
    ctx.fillStyle = '#D84315';
    ctx.fillRect(-48, -32, 96, 16);
    ctx.strokeRect(-48, -32, 96, 16);
  } else if (type === 'farm') {
    ctx.fillStyle = '#6D4C41';
    ctx.strokeStyle = '#3E2723';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-48, -34, 96, 68, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#43A047';
    for (let fx = -28; fx <= 28; fx += 28) {
      ctx.beginPath();
      ctx.arc(fx, -8, 7, 0, Math.PI * 2);
      ctx.arc(fx, 14, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'wall') {
    ctx.fillStyle = '#9C5A25';
    ctx.strokeStyle = '#4C2700';
    ctx.lineWidth = 2.5;
    for (let wx = -42; wx <= 30; wx += 14) {
      ctx.beginPath();
      ctx.moveTo(wx, 18);
      ctx.lineTo(wx, -14);
      ctx.lineTo(wx + 6, -22);
      ctx.lineTo(wx + 12, -14);
      ctx.lineTo(wx + 12, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (type === 'watchtower') {
    ctx.fillStyle = '#8D5122';
    ctx.strokeStyle = '#4C2700';
    ctx.lineWidth = 3;
    ctx.fillRect(-26, -24, 52, 58);
    ctx.strokeRect(-26, -24, 52, 58);
    ctx.fillStyle = '#D84315';
    ctx.beginPath();
    ctx.moveTo(-34, -24);
    ctx.lineTo(0, -56);
    ctx.lineTo(34, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawAnimal(ctx: CanvasRenderingContext2D, animal: WorldAnimal, t: number, isTarget: boolean) {
  ctx.save();
  const bob = Math.abs(Math.sin(t * 5 + animal.x)) * 2;
  ctx.translate(animal.x, animal.y - bob);

  if (isTarget) {
    ctx.strokeStyle = '#F5B82E';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 2, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 10 + bob, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (animal.species === 'hen') {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#3E2009';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 11, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(7, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E53935';
    ctx.beginPath();
    ctx.arc(7, -12, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (animal.species === 'sheep') {
    ctx.fillStyle = '#FFFDF8';
    ctx.strokeStyle = '#3E2009';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D7B290';
    ctx.beginPath();
    ctx.arc(12, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#CFD8DC';
    ctx.strokeStyle = '#37474F';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(4, -14, 3, 8);
    ctx.fillRect(8, -14, 3, 8);
  }

  if (animal.tamed) {
    ctx.fillStyle = '#E53935';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♥', 0, -18);
  }

  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, enemy: WorldEnemy, t: number) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = enemy.hitFlash > 0;
  const bodyColor = flash
    ? '#FFFFFF'
    : enemy.species === 'wolf'
    ? '#78909C'
    : enemy.species === 'bear'
    ? '#79451E'
    : enemy.species === 'goblin'
    ? '#43A047'
    : '#6A1B9A';

  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#1B1108';
  ctx.lineWidth = 2.5;
  const r = enemy.species === 'bear' ? 19 : 14;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes
  ctx.fillStyle = enemy.aggro ? '#FF5252' : '#FFE082';
  ctx.beginPath();
  ctx.arc(-4, -3, 2.5, 0, Math.PI * 2);
  ctx.arc(4, -3, 2.5, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.aggro) {
    ctx.fillStyle = '#FF5252';
    ctx.font = 'bold 15px Boogaloo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -r - 8 + Math.sin(t * 10) * 2);
  }

  if (enemy.hp < enemy.maxHp) {
    ctx.fillStyle = '#1B1108';
    ctx.fillRect(-18, -r - 10, 36, 5);
    ctx.fillStyle = '#E53935';
    ctx.fillRect(-17, -r - 9, 34 * (enemy.hp / enemy.maxHp), 3);
  }

  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, gs: GameState) {
  const { player } = gs;
  ctx.save();
  ctx.translate(player.x, player.y);

  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const walkBob = Math.abs(Math.sin(player.walkPhase)) * 3;
  ctx.translate(0, -walkBob);

  // Legs / Boots
  const legOffset = Math.sin(player.walkPhase) * 4;
  ctx.fillStyle = '#5D361B';
  ctx.strokeStyle = '#241910';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-8, 6 + legOffset * 0.4, 6, 10, 2);
  ctx.roundRect(2, 6 - legOffset * 0.4, 6, 10, 2);
  ctx.fill();
  ctx.stroke();

  // Explorer shirt & torso (or Reinforced Vest if equipped)
  ctx.fillStyle = player.hurtFlash > 0 ? '#FF8A80' : player.equippedArmor ? '#8D5122' : '#F2E4CE';
  ctx.beginPath();
  ctx.roundRect(-11, -10, 22, 19, 6);
  ctx.fill();
  ctx.stroke();

  // Backpack
  ctx.fillStyle = '#A05A2C';
  ctx.beginPath();
  ctx.roundRect(-14, -9, 6, 14, 3);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = player.hurtFlash > 0 ? '#FFAB91' : '#FAD0AC';
  ctx.beginPath();
  ctx.arc(0, -18, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tousled brown hair
  ctx.fillStyle = '#6E3512';
  ctx.beginPath();
  ctx.arc(0, -22, 12, Math.PI * 0.9, Math.PI * 2.1);
  ctx.lineTo(10, -18);
  ctx.lineTo(-10, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes facing direction
  const ex = player.facingX * 3;
  const ey = player.facingY * 1.5;
  ctx.fillStyle = '#241910';
  ctx.beginPath();
  ctx.arc(-4 + ex, -17 + ey, 1.8, 0, Math.PI * 2);
  ctx.arc(4 + ex, -17 + ey, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Tool swing arc & held tool
  const toolDef = ITEMS[player.equippedTool];
  const angleBase = Math.atan2(player.facingY, player.facingX);
  const swingAngle = player.swingTimer > 0 ? Math.sin(player.swingTimer * Math.PI * 4) * 1.1 : 0;

  ctx.save();
  ctx.rotate(angleBase + swingAngle);
  ctx.strokeStyle = '#6D3B17';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 4);
  ctx.lineTo(24, 4);
  ctx.stroke();

  if (player.equippedTool === 'torch') {
    ctx.fillStyle = '#FF9800';
    ctx.beginPath();
    ctx.arc(25, 4, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (toolDef.id.includes('spear')) {
    ctx.fillStyle = toolDef.id === 'iron_spear' ? '#B0BEC5' : '#EFEBE9';
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.lineTo(34, 4);
    ctx.lineTo(23, 8);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#B0BEC5';
    ctx.fillRect(20, -2, 7, 10);
  }

  if (player.swingTimer > 0) {
    ctx.strokeStyle = 'rgba(255, 248, 225, 0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 32, -0.7, 0.7);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}
