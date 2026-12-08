import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw, WifiOff } from 'lucide-react';
import { GameCanvas } from './components/GameCanvas';
import { HUD } from './components/HUD';
import {
  MainMenuScreen,
  SplashScreen,
  StoryIntroScreen,
  TutorialScreen,
} from './components/MetaScreens';
import {
  CraftingModal,
  DefeatRecoveryScreen,
  FarmingModal,
  InventoryModal,
  MapModal,
  MilestoneToast,
  MissionsModal,
  PauseSettingsModal,
  SkillsModal,
} from './components/Modals';
import {
  ITEMS,
  RECIPES,
  STRUCTURES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  createNewGameState,
} from './data/gameData';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  FloatingText,
  GameSettings,
  GameState,
  ItemId,
  MilestoneBanner,
  OverlayId,
  Particle,
  ScreenId,
  SkillLevels,
  StructureType,
} from './types/game';
import { soundEngine } from './utils/audio';
import {
  buildDiscoveryMilestone,
  canPlaceStructure,
  checkPlayerCollision,
  findNearestInteraction,
  getDayNightInfo,
  getDiscoveredZoneAt,
  grantXp,
} from './utils/gameSimulation';
import {
  hasLocalSave,
  loadGameState,
  loadSettings,
  saveGameState,
  saveSettings,
} from './utils/storage';

export default function App() {
  const isOnline = useOnlineStatus();
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [overlay, setOverlay] = useState<OverlayId>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [gameState, setGameState] = useState<GameState>(() => loadGameState() || createNewGameState());
  const [saveExists, setSaveExists] = useState<boolean>(() => hasLocalSave());
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [buildModeStructure, setBuildModeStructure] = useState<StructureType | null>(null);
  const [buildPreviewPos, setBuildPreviewPos] = useState({ x: 1090, y: 840 });

  const [milestone, setMilestone] = useState<MilestoneBanner | null>(null);
  const [autosaveNotice, setAutosaveNotice] = useState<string | null>(null);
  const [lostSummary, setLostSummary] = useState<string>('');

  const [particles, setParticles] = useState<Particle[]>([]);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);

  // Portrait helper banner (dismissible)
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissPortraitTip, setDismissPortraitTip] = useState(false);

  // Input refs
  const joystickRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const stateRef = useRef(gameState);
  stateRef.current = gameState;

  // Sync audio volumes
  useEffect(() => {
    soundEngine.setVolumes(settings.musicVolume, settings.sfxVolume);
  }, [settings.musicVolume, settings.sfxVolume]);

  // Check mobile portrait orientation for preview-only helper
  useEffect(() => {
    const checkOrient = () => {
      setIsPortraitMobile(window.innerHeight > window.innerWidth && window.innerWidth < 680);
    };
    checkOrient();
    window.addEventListener('resize', checkOrient);
    return () => window.removeEventListener('resize', checkOrient);
  }, []);

  // Keyboard movement + action shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
      if (screen !== 'gameplay') return;
      if (e.key === 'Escape') {
        if (buildModeStructure) {
          setBuildModeStructure(null);
        } else if (overlay) {
          setOverlay(null);
        } else {
          setOverlay('pause_settings');
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen, overlay, buildModeStructure]);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 8) => {
    const burst: Particle[] = Array.from({ length: count }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 90;
      return {
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: 2.5 + Math.random() * 2.5,
        life: 0.55 + Math.random() * 0.25,
      };
    });
    setParticles((prev) => [...prev.slice(-60), ...burst]);
  }, []);

  const spawnFloat = useCallback((x: number, y: number, text: string, color = '#FFFFFF') => {
    const ft: FloatingText = {
      id: `${Date.now()}_${Math.random()}`,
      x,
      y: y - 24,
      text,
      color,
      life: 1.0,
    };
    setFloatingTexts((prev) => [...prev.slice(-16), ft]);
  }, []);

  const persistSave = useCallback((nextState: GameState, silent = false) => {
    const stamped = saveGameState(nextState);
    setGameState(stamped);
    setSaveExists(true);
    setHasUnsavedChanges(false);
    if (!silent) {
      setAutosaveNotice('Saved locally');
      window.setTimeout(() => setAutosaveNotice(null), 2200);
    }
    return stamped;
  }, []);

  // Periodic local autosave during gameplay
  useEffect(() => {
    if (screen !== 'gameplay') return;
    const id = window.setInterval(() => {
      const stamped = saveGameState(stateRef.current);
      setGameState(stamped);
      setSaveExists(true);
      setHasUnsavedChanges(false);
      setAutosaveNotice('Autosaved locally');
      window.setTimeout(() => setAutosaveNotice(null), 2000);
    }, 25000);
    return () => window.clearInterval(id);
  }, [screen]);

  // Core 60fps simulation loop
  useEffect(() => {
    if (screen !== 'gameplay' || overlay !== null) return;

    let animId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // Update transient particles & floating texts
      setParticles((prev) =>
        prev
          .map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, life: p.life - dt * 1.4 }))
          .filter((p) => p.life > 0)
      );
      setFloatingTexts((prev) =>
        prev
          .map((f) => ({ ...f, y: f.y - 26 * dt, life: f.life - dt * 0.9 }))
          .filter((f) => f.life > 0)
      );

      setGameState((prev) => {
        let next = prev;
        const diffMult = settings.difficulty === 'easy' ? 0.65 : settings.difficulty === 'hard' ? 1.45 : 1.0;

        // Movement input (joystick + keyboard)
        let mx = joystickRef.current.x;
        let my = joystickRef.current.y;
        const k = keysRef.current;
        if (k['w'] || k['arrowup']) my -= 1;
        if (k['s'] || k['arrowdown']) my += 1;
        if (k['a'] || k['arrowleft']) mx -= 1;
        if (k['d'] || k['arrowright']) mx += 1;

        const mag = Math.hypot(mx, my);
        let px = prev.player.x;
        let py = prev.player.y;
        let facingX = prev.player.facingX;
        let facingY = prev.player.facingY;
        let walkPhase = prev.player.walkPhase;

        if (mag > 0.12) {
          const nx = mx / Math.max(1, mag);
          const ny = my / Math.max(1, mag);
          const speed = 175 * Math.min(1, mag);
          const candX = Math.max(90, Math.min(WORLD_WIDTH - 90, px + nx * speed * dt));
          const candY = Math.max(90, Math.min(WORLD_HEIGHT - 90, py + ny * speed * dt));
          if (!checkPlayerCollision(candX, py, prev)) px = candX;
          if (!checkPlayerCollision(px, candY, prev)) py = candY;
          facingX = nx;
          facingY = ny;
          walkPhase += dt * 11;
        }

        // Zone discovery
        const zone = getDiscoveredZoneAt(px, py);
        let discoveredZones = prev.discoveredZones;
        if (zone && !discoveredZones.includes(zone)) {
          discoveredZones = [...discoveredZones, zone];
        }

        // Day/night advance (~140s full day)
        let timeOfDay = prev.timeOfDay + dt / 140;
        let day = prev.day;
        if (timeOfDay >= 1) {
          timeOfDay -= 1;
          day += 1;
        }
        const dayInfo = getDayNightInfo(timeOfDay);

        // Survival meters
        let hunger = Math.max(0, prev.meters.hunger - 0.36 * diffMult * dt);
        let thirst = Math.max(0, prev.meters.thirst - 0.48 * diffMult * dt);
        let energy = prev.meters.energy;
        let health = prev.meters.health;

        // Near campfire/house passive energy recovery
        const nearWarmth = prev.structures.some(
          (s) => (s.type === 'campfire' || s.type === 'house') && Math.hypot(s.x - px, s.y - py) < 110
        );
        if (nearWarmth) {
          energy = Math.min(100, energy + 2.2 * dt);
        } else if (mag > 0.2) {
          energy = Math.max(0, energy - 0.28 * diffMult * dt);
        } else {
          energy = Math.min(100, energy + 0.55 * dt);
        }

        if (hunger <= 0 || thirst <= 0) {
          health = Math.max(0, health - 2.2 * diffMult * dt);
        } else if (hunger > 65 && thirst > 65) {
          health = Math.min(100, health + 0.5 * dt);
        }

        // Crop plot growth & node respawn
        const plots = prev.plots.map((pl) => {
          if (pl.state !== 'growing') return pl;
          const nextProg = pl.progress + dt * 4.5;
          if (nextProg >= 100) {
            return { ...pl, state: 'ready' as const, progress: 100 };
          }
          return { ...pl, progress: nextProg };
        });

        const nodes = prev.nodes.map((n) => {
          let shake = Math.max(0, n.hitShake - dt * 5);
          if (n.hp <= 0 && n.respawnTimer > 0) {
            const rt = n.respawnTimer - dt;
            if (rt <= 0) {
              return { ...n, hp: n.maxHp, respawnTimer: 0, hitShake: 0 };
            }
            return { ...n, respawnTimer: rt, hitShake: shake };
          }
          return shake !== n.hitShake ? { ...n, hitShake: shake } : n;
        });

        // Animal gentle roaming & produce
        const animals = prev.animals.map((a) => {
          let moveTimer = a.moveTimer - dt;
          let vx = a.vx;
          let vy = a.vy;
          if (moveTimer <= 0) {
            moveTimer = 1.6 + Math.random() * 2.4;
            if (Math.random() < 0.45) {
              vx = 0;
              vy = 0;
            } else {
              const ang = Math.random() * Math.PI * 2;
              vx = Math.cos(ang) * 28;
              vy = Math.sin(ang) * 28;
            }
          }
          const anchorX = a.tamed ? 1160 : a.x;
          const anchorY = a.tamed ? 920 : a.y;
          let nx = a.x + vx * dt;
          let ny = a.y + vy * dt;
          if (a.tamed && Math.hypot(nx - anchorX, ny - anchorY) > 150) {
            nx = a.x;
            ny = a.y;
            vx = -vx;
            vy = -vy;
          }
          if (checkPlayerCollision(nx, ny, prev, 12)) {
            nx = a.x;
            ny = a.y;
            vx = 0;
            vy = 0;
          }
          let produceTimer = a.produceTimer;
          let produceReady = a.produceReady;
          if (a.tamed && !produceReady) {
            produceTimer -= dt;
            if (produceTimer <= 0) {
              produceReady = true;
              produceTimer = 28;
            }
          }
          return { ...a, x: nx, y: ny, vx, vy, moveTimer, produceTimer, produceReady };
        });

        // Enemy AI (day/night sensitivity)
        let hurtFlash = Math.max(0, prev.player.hurtFlash - dt * 3);
        const armorMitigation = prev.player.equippedArmor ? 1 - (ITEMS[prev.player.equippedArmor].defenseBonus || 0) : 1;

        const enemies = prev.enemies.map((en) => {
          if (en.hp <= 0 || en.respawnTimer > 0) {
            const rt = en.respawnTimer - dt;
            if (rt <= 0) {
              return { ...en, x: en.homeX, y: en.homeY, hp: en.maxHp, respawnTimer: 0, aggro: false };
            }
            return { ...en, respawnTimer: rt };
          }
          if (en.nightOnly && !dayInfo.isNight) {
            return { ...en, aggro: false };
          }
          const distToPlayer = Math.hypot(px - en.x, py - en.y);
          const detectRange = dayInfo.isNight ? 245 : 175;
          const aggro = distToPlayer < detectRange && distToPlayer > 10;
          let ex = en.x;
          let ey = en.y;
          let cooldown = Math.max(0, en.attackCooldown - dt);
          const hitFlash = Math.max(0, en.hitFlash - dt * 5);

          if (aggro) {
            const spd = en.speed * (dayInfo.isNight ? 1.12 : 1.0);
            const ux = (px - en.x) / distToPlayer;
            const uy = (py - en.y) / distToPlayer;
            const candEx = ex + ux * spd * dt;
            const candEy = ey + uy * spd * dt;
            if (!checkPlayerCollision(candEx, ey, prev, 14)) ex = candEx;
            if (!checkPlayerCollision(ex, candEy, prev, 14)) ey = candEy;

            if (distToPlayer < 36 && cooldown <= 0) {
              const dmg = Math.round(en.damage * diffMult * armorMitigation);
              health = Math.max(0, health - dmg);
              hurtFlash = 1;
              cooldown = 1.25;
              soundEngine.play('hit');
            }
          } else if (Math.hypot(en.homeX - ex, en.homeY - ey) > 16) {
            const dh = Math.hypot(en.homeX - ex, en.homeY - ey);
            ex += ((en.homeX - ex) / dh) * 45 * dt;
            ey += ((en.homeY - ey) / dh) * 45 * dt;
          }

          return { ...en, x: ex, y: ey, aggro, attackCooldown: cooldown, hitFlash };
        });

        const swingTimer = Math.max(0, prev.player.swingTimer - dt * 3.5);

        next = {
          ...prev,
          day,
          timeOfDay,
          discoveredZones,
          meters: { health, hunger, thirst, energy },
          player: {
            ...prev.player,
            x: px,
            y: py,
            facingX,
            facingY,
            walkPhase,
            swingTimer,
            hurtFlash,
          },
          plots,
          nodes,
          animals,
          enemies,
        };

        return next;
      });

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [screen, overlay, settings.difficulty]);

  // Check defeat condition
  useEffect(() => {
    if (screen === 'gameplay' && gameState.meters.health <= 0) {
      // Drop 30% of loose carried raw resources; preserve tools, structures, skills, clues
      const inv = { ...gameState.inventory };
      const lostLines: string[] = [];
      (['wood', 'stone', 'metal', 'berries'] as ItemId[]).forEach((id) => {
        const have = inv[id] || 0;
        const drop = Math.floor(have * 0.3);
        if (drop > 0) {
          inv[id] = have - drop;
          lostLines.push(`${drop} ${ITEMS[id].name}`);
        }
      });
      setLostSummary(
        lostLines.length > 0
          ? `Dropped ${lostLines.join(', ')} while retreating to base.`
          : 'You kept your gear intact while retreating to shelter.'
      );
      setGameState((prev) => ({ ...prev, inventory: inv }));
      setOverlay(null);
      setBuildModeStructure(null);
      setScreen('defeat_recovery');
    }
  }, [screen, gameState.meters.health, gameState.inventory]);

  const nearestTarget = useMemo(() => findNearestInteraction(gameState), [gameState]);

  // Handle Context-Sensitive Interact
  const handleInteract = useCallback(() => {
    soundEngine.unlockAndStartAmbient();
    const gs = stateRef.current;
    const target = findNearestInteraction(gs);
    if (!target) {
      soundEngine.play('tap');
      return;
    }
    setHasUnsavedChanges(true);

    if (target.kind === 'node') {
      const node = gs.nodes.find((n) => n.id === target.id);
      if (!node) return;

      if (node.type === 'fresh_pond') {
        soundEngine.play('drink');
        spawnBurst(node.x, node.y, '#64B5F6', 10);
        spawnFloat(gs.player.x, gs.player.y, '+40 Thirst', '#64B5F6');
        setGameState((prev) => ({
          ...prev,
          meters: { ...prev.meters, thirst: Math.min(100, prev.meters.thirst + 40) },
        }));
        return;
      }

      if (node.type === 'shore_dock') {
        if ((gs.inventory.boat_kit || 0) > 0 && !gs.boatBuilt) {
          soundEngine.play('milestone');
          setGameState((prev) => {
            const inv = { ...prev.inventory, boat_kit: Math.max(0, (prev.inventory.boat_kit || 0) - 1) };
            const res = grantXp({ ...prev, inventory: inv, boatBuilt: true, mistReefUnlocked: true }, 80);
            return res.state;
          });
          setMilestone({
            title: 'Mist Reef Unlocked!',
            subtitle: 'Your Outrigger Boat is moored at the dock and ready for outer island voyages.',
            kind: 'island',
          });
        } else {
          setOverlay('map');
        }
        return;
      }

      if (node.type === 'ruin_relic') {
        soundEngine.play('milestone');
        spawnBurst(node.x, node.y, '#F5B82E', 14);
        if (node.clueId) {
          const clueObj = gs.clues.find((c) => c.id === node.clueId);
          setGameState((prev) => {
            const clues = prev.clues.map((c) => (c.id === node.clueId ? { ...c, discovered: true } : c));
            const nodes = prev.nodes.map((n) => (n.id === node.id ? { ...n, hp: 0, respawnTimer: 0 } : n));
            const res = grantXp({ ...prev, clues, nodes }, 40);
            return res.state;
          });
          if (clueObj) setMilestone(buildDiscoveryMilestone(clueObj.title));
        } else if (node.bookId) {
          const bookObj = gs.books.find((b) => b.id === node.bookId);
          setGameState((prev) => {
            const books = prev.books.map((b) => (b.id === node.bookId ? { ...b, discovered: true } : b));
            const nodes = prev.nodes.map((n) => (n.id === node.id ? { ...n, hp: 0, respawnTimer: 0 } : n));
            const nextSkills = bookObj
              ? { ...prev.skills, [bookObj.skillKey]: Math.min(5, prev.skills[bookObj.skillKey] + 1) }
              : prev.skills;
            const res = grantXp({ ...prev, books, nodes, skills: nextSkills }, 45);
            return res.state;
          });
          if (bookObj) {
            setMilestone({
              title: `Found: ${bookObj.title}`,
              subtitle: bookObj.bonusText,
              kind: 'book',
            });
          }
        }
        return;
      }

      // Resource node gathering (Trees, Rocks, Metal, Bushes, Herbs)
      const tool = ITEMS[gs.player.equippedTool];
      const gatherBonus = 1 + (gs.skills.gathering - 1) * 0.25;
      const isTree = node.type === 'oak_tree' || node.type === 'pine_tree';
      const isRock = node.type === 'stone_rock' || node.type === 'metal_vein';
      const power = isTree
        ? (tool.toolPower?.chop || 14) * gatherBonus
        : isRock
        ? (tool.toolPower?.mine || 10) * gatherBonus
        : 20;

      soundEngine.play(isTree ? 'chop' : isRock ? 'mine' : 'pickup');
      spawnBurst(node.x, node.y, isTree ? '#A05A2C' : isRock ? '#B0BEC5' : '#66BB6A', 7);

      const newHp = node.hp - power;
      const felled = newHp <= 0;
      let yieldId: ItemId = 'wood';
      let yieldQty = isTree ? (felled ? 4 : 1) : isRock ? (felled ? 3 : 1) : 2;
      if (node.type === 'stone_rock') yieldId = 'stone';
      if (node.type === 'metal_vein') yieldId = 'metal';
      if (node.type === 'berry_bush') {
        yieldId = 'berries';
        yieldQty = 3;
      }
      if (node.type === 'herb_patch') {
        yieldId = 'plants';
        yieldQty = 2;
      }

      spawnFloat(node.x, node.y, `+${yieldQty} ${ITEMS[yieldId].name}`, '#F5B82E');

      setGameState((prev) => {
        const inv = { ...prev.inventory, [yieldId]: (prev.inventory[yieldId] || 0) + yieldQty };
        const nodes = prev.nodes.map((n) =>
          n.id === node.id
            ? {
                ...n,
                hp: Math.max(0, newHp),
                respawnTimer: felled ? 55 : 0,
                hitShake: 1,
              }
            : n
        );
        const res = grantXp(
          {
            ...prev,
            inventory: inv,
            nodes,
            meters: { ...prev.meters, energy: Math.max(0, prev.meters.energy - 1.5) },
            player: { ...prev.player, swingTimer: 1 },
          },
          felled ? 14 : 4
        );
        if (res.leveledUpTo) {
          setMilestone({
            title: `Level ${res.leveledUpTo} Reached!`,
            subtitle: 'You earned +1 Skill Point. Tap your portrait to upgrade skills.',
            kind: 'level',
          });
        }
        return res.state;
      });
    } else if (target.kind === 'animal') {
      const animal = gs.animals.find((a) => a.id === target.id);
      if (!animal) return;
      if (!animal.tamed) {
        const treatId: ItemId | null =
          (gs.inventory.carrots || 0) > 0
            ? 'carrots'
            : (gs.inventory.berries || 0) > 0
            ? 'berries'
            : (gs.inventory.plants || 0) > 0
            ? 'plants'
            : null;
        if (!treatId) {
          spawnFloat(animal.x, animal.y, 'Need Berries or Herbs!', '#FFB4AB');
          return;
        }
        soundEngine.play('milestone');
        spawnBurst(animal.x, animal.y, '#FF8A80', 10);
        spawnFloat(animal.x, animal.y, 'Tamed!', '#88D982');
        setGameState((prev) => {
          const inv = { ...prev.inventory, [treatId]: prev.inventory[treatId] - 1 };
          const animals = prev.animals.map((a) =>
            a.id === animal.id ? { ...a, tamed: true, happy: true, hunger: 100 } : a
          );
          const res = grantXp(
            {
              ...prev,
              inventory: inv,
              animals,
              stats: { ...prev.stats, animalsTamed: prev.stats.animalsTamed + 1 },
            },
            30
          );
          return res.state;
        });
      } else {
        setOverlay('farming');
      }
    } else if (target.kind === 'structure') {
      const st = gs.structures.find((s) => s.id === target.id);
      if (!st) return;
      if (st.type === 'campfire' || st.type === 'house') {
        soundEngine.play('eat');
        spawnFloat(gs.player.x, gs.player.y, 'Rested! +Energy +HP', '#88D982');
        setGameState((prev) => ({
          ...prev,
          meters: {
            ...prev.meters,
            energy: Math.min(100, prev.meters.energy + 35),
            health: st.type === 'house' ? Math.min(100, prev.meters.health + 25) : prev.meters.health,
          },
        }));
      } else if (st.type === 'workshop') {
        setOverlay('crafting');
      } else if (st.type === 'storage') {
        setOverlay('inventory');
      } else if (st.type === 'farm') {
        setOverlay('farming');
      } else {
        setOverlay('map');
      }
    }
  }, [spawnBurst, spawnFloat]);

  // Handle Combat Attack
  const handleAttack = useCallback(() => {
    soundEngine.unlockAndStartAmbient();
    const gs = stateRef.current;
    soundEngine.play('slash');
    setHasUnsavedChanges(true);

    const tool = ITEMS[gs.player.equippedTool];
    const baseDmg = tool.toolPower?.attack || 14;
    const combatMult = 1 + (gs.skills.combat - 1) * 0.25;
    const dmg = Math.round(baseDmg * combatMult);

    const { isNight } = getDayNightInfo(gs.timeOfDay);
    const hitEnemies = gs.enemies.filter(
      (en) =>
        en.hp > 0 &&
        en.respawnTimer <= 0 &&
        (!en.nightOnly || isNight) &&
        Math.hypot(en.x - gs.player.x, en.y - gs.player.y) <= 78
    );

    if (hitEnemies.length === 0) {
      setGameState((prev) => ({
        ...prev,
        player: { ...prev.player, swingTimer: 1 },
      }));
      return;
    }

    let defeatedCount = 0;
    const lootDrops: Partial<Record<ItemId, number>> = {};

    const updatedEnemies = gs.enemies.map((en) => {
      if (!hitEnemies.some((h) => h.id === en.id)) return en;
      const nextHp = en.hp - dmg;
      spawnBurst(en.x, en.y, '#FF5252', 9);
      spawnFloat(en.x, en.y, `-${dmg}`, '#FFB4AB');
      if (nextHp <= 0) {
        defeatedCount += 1;
        lootDrops.plants = (lootDrops.plants || 0) + 1;
        if (en.species === 'goblin' || en.species === 'shadow_beast') {
          lootDrops.metal = (lootDrops.metal || 0) + 1;
        }
        return { ...en, hp: 0, respawnTimer: 75, aggro: false, hitFlash: 1 };
      }
      // Knockback
      const d = Math.max(1, Math.hypot(en.x - gs.player.x, en.y - gs.player.y));
      return {
        ...en,
        hp: nextHp,
        x: en.x + ((en.x - gs.player.x) / d) * 20,
        y: en.y + ((en.y - gs.player.y) / d) * 20,
        hitFlash: 1,
      };
    });

    setGameState((prev) => {
      const inv = { ...prev.inventory };
      (Object.keys(lootDrops) as ItemId[]).forEach((id) => {
        inv[id] = (inv[id] || 0) + (lootDrops[id] || 0);
      });
      const res = grantXp(
        {
          ...prev,
          inventory: inv,
          enemies: updatedEnemies,
          stats: { ...prev.stats, enemiesDefeated: prev.stats.enemiesDefeated + defeatedCount },
          meters: { ...prev.meters, energy: Math.max(0, prev.meters.energy - 2) },
          player: { ...prev.player, swingTimer: 1 },
        },
        defeatedCount * 24 + 5
      );
      if (res.leveledUpTo) {
        setMilestone({
          title: `Level ${res.leveledUpTo} Reached!`,
          subtitle: 'You earned +1 Skill Point from combat experience.',
          kind: 'level',
        });
      }
      return res.state;
    });
  }, [spawnBurst, spawnFloat]);

  const handleSelectHotbar = (index: number) => {
    const itemId = gameState.player.hotbar[index];
    if (!itemId) {
      setGameState((prev) => ({ ...prev, player: { ...prev.player, activeHotbarIndex: index } }));
      return;
    }
    const def = ITEMS[itemId];
    if (def.equipSlot === 'tool') {
      soundEngine.play('tap');
      setGameState((prev) => ({
        ...prev,
        player: { ...prev.player, activeHotbarIndex: index, equippedTool: itemId },
      }));
    } else if (def.edible && (gameState.inventory[itemId] || 0) > 0) {
      handleUseOrEat(itemId);
    } else {
      setGameState((prev) => ({ ...prev, player: { ...prev.player, activeHotbarIndex: index } }));
    }
  };

  const handleUseOrEat = (id: ItemId) => {
    const def = ITEMS[id];
    if (!def.edible || (gameState.inventory[id] || 0) <= 0) return;
    soundEngine.play('eat');
    setHasUnsavedChanges(true);
    spawnFloat(gameState.player.x, gameState.player.y, `Ate ${def.name}`, '#88D982');
    setGameState((prev) => ({
      ...prev,
      inventory: { ...prev.inventory, [id]: prev.inventory[id] - 1 },
      meters: {
        health: Math.min(100, prev.meters.health + (def.edible?.health || 0)),
        hunger: Math.min(100, prev.meters.hunger + (def.edible?.hunger || 0)),
        thirst: Math.min(100, prev.meters.thirst + (def.edible?.thirst || 0)),
        energy: Math.min(100, prev.meters.energy + (def.edible?.energy || 0)),
      },
    }));
  };

  const handleEquip = (id: ItemId) => {
    const def = ITEMS[id];
    if (!def.equipSlot) return;
    soundEngine.play('tap');
    setHasUnsavedChanges(true);
    setGameState((prev) => ({
      ...prev,
      player: {
        ...prev.player,
        equippedTool: def.equipSlot === 'tool' ? id : prev.player.equippedTool,
        equippedArmor: def.equipSlot === 'armor' ? id : prev.player.equippedArmor,
      },
    }));
  };

  const handlePinToHotbar = (id: ItemId) => {
    soundEngine.play('tap');
    setGameState((prev) => {
      if (prev.player.hotbar.includes(id)) return prev;
      const nextHotbar = [...prev.player.hotbar];
      const replaceIdx = nextHotbar.findIndex((x) => x === null);
      nextHotbar[replaceIdx >= 0 ? replaceIdx : nextHotbar.length - 1] = id;
      return { ...prev, player: { ...prev.player, hotbar: nextHotbar } };
    });
  };

  const handleCraft = (recipeId: string) => {
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r) return;
    soundEngine.play('craft');
    setHasUnsavedChanges(true);
    setGameState((prev) => {
      const inv = { ...prev.inventory };
      for (const ing of r.ingredients) {
        if ((inv[ing.itemId] || 0) < ing.qty) return prev;
      }
      for (const ing of r.ingredients) {
        inv[ing.itemId] -= ing.qty;
      }
      inv[r.outputId] = (inv[r.outputId] || 0) + r.outputQty;
      const craftBonus = Math.round(r.xpReward * (1 + (prev.skills.crafting - 1) * 0.15));
      const res = grantXp(
        {
          ...prev,
          inventory: inv,
          stats: { ...prev.stats, itemsCrafted: prev.stats.itemsCrafted + 1 },
        },
        craftBonus
      );
      if (res.leveledUpTo) {
        setMilestone({
          title: `Level ${res.leveledUpTo} Reached!`,
          subtitle: 'You earned +1 Skill Point from crafting.',
          kind: 'level',
        });
      }
      return res.state;
    });
  };

  const handleOpenOverlay = (nextOverlay: OverlayId) => {
    soundEngine.unlockAndStartAmbient();
    soundEngine.play('tap');
    if (nextOverlay === 'building') {
      setOverlay(null);
      setBuildModeStructure('workshop');
      setBuildPreviewPos({
        x: gameState.player.x + gameState.player.facingX * 85,
        y: gameState.player.y + gameState.player.facingY * 85,
      });
      return;
    }
    setOverlay(nextOverlay);
  };

  const handleConfirmBuild = () => {
    if (!buildModeStructure) return;
    const def = STRUCTURES[buildModeStructure];
    const check = canPlaceStructure(buildModeStructure, buildPreviewPos.x, buildPreviewPos.y, gameState);
    if (!check.valid) return;

    soundEngine.play('build');
    setHasUnsavedChanges(true);
    spawnBurst(buildPreviewPos.x, buildPreviewPos.y, '#F5B82E', 12);

    setGameState((prev) => {
      const inv = { ...prev.inventory };
      for (const c of def.costs) {
        inv[c.itemId] -= c.qty;
      }
      const nextStructures = [
        ...prev.structures,
        {
          id: `st_${Date.now()}`,
          type: buildModeStructure,
          x: buildPreviewPos.x,
          y: buildPreviewPos.y,
          hp: 150,
          maxHp: 150,
        },
      ];
      const nextPlots =
        buildModeStructure === 'farm'
          ? [
              ...prev.plots,
              {
                id: `plot_${Date.now()}`,
                name: `Plot ${prev.plots.length + 1}`,
                cropId: null,
                state: 'empty' as const,
                progress: 0,
              },
            ]
          : prev.plots;

      const res = grantXp(
        { ...prev, inventory: inv, structures: nextStructures, plots: nextPlots },
        def.xpReward
      );
      return persistSave(res.state, true);
    });
    setBuildModeStructure(null);
  };

  const handlePlantPlot = (plotId: string, crop: 'carrots' | 'berries' | 'wheat') => {
    const seedKey: ItemId =
      crop === 'carrots' ? 'carrot_seed' : crop === 'berries' ? 'berry_seed' : 'wheat_seed';
    if ((gameState.inventory[seedKey] || 0) <= 0) return;
    soundEngine.play('pickup');
    setHasUnsavedChanges(true);
    setGameState((prev) => ({
      ...prev,
      inventory: { ...prev.inventory, [seedKey]: prev.inventory[seedKey] - 1 },
      plots: prev.plots.map((pl) =>
        pl.id === plotId ? { ...pl, cropId: crop, state: 'needs_water', progress: 5 } : pl
      ),
    }));
  };

  const handleWaterPlot = (plotId: string) => {
    soundEngine.play('drink');
    setHasUnsavedChanges(true);
    setGameState((prev) => ({
      ...prev,
      plots: prev.plots.map((pl) =>
        pl.id === plotId ? { ...pl, state: 'growing', progress: Math.max(15, pl.progress) } : pl
      ),
    }));
  };

  const handleHarvestPlot = (plotId: string) => {
    const plot = gameState.plots.find((p) => p.id === plotId);
    if (!plot || !plot.cropId || plot.state !== 'ready') return;
    const cropId = plot.cropId;
    const seedId: ItemId =
      cropId === 'carrots' ? 'carrot_seed' : cropId === 'berries' ? 'berry_seed' : 'wheat_seed';
    const qty = 2 + Math.floor((gameState.skills.farming - 1) * 0.6);

    soundEngine.play('pickup');
    setHasUnsavedChanges(true);
    setGameState((prev) => {
      const inv = {
        ...prev.inventory,
        [cropId]: (prev.inventory[cropId] || 0) + qty,
        [seedId]: (prev.inventory[seedId] || 0) + 1,
      };
      const plots = prev.plots.map((pl) =>
        pl.id === plotId ? { ...pl, cropId: null, state: 'empty' as const, progress: 0 } : pl
      );
      const res = grantXp(
        {
          ...prev,
          inventory: inv,
          plots,
          stats: { ...prev.stats, cropsHarvested: prev.stats.cropsHarvested + 1 },
        },
        22
      );
      return res.state;
    });
  };

  const handleFeedAnimal = (animalId: string) => {
    const feedId: ItemId | null =
      (gameState.inventory.carrots || 0) > 0
        ? 'carrots'
        : (gameState.inventory.wheat || 0) > 0
        ? 'wheat'
        : (gameState.inventory.berries || 0) > 0
        ? 'berries'
        : null;
    if (!feedId) return;
    soundEngine.play('eat');
    setHasUnsavedChanges(true);
    setGameState((prev) => ({
      ...prev,
      inventory: { ...prev.inventory, [feedId]: prev.inventory[feedId] - 1 },
      animals: prev.animals.map((a) =>
        a.id === animalId ? { ...a, hunger: 100, happy: true, produceReady: true } : a
      ),
    }));
  };

  const handleCollectAnimal = (animalId: string) => {
    const animal = gameState.animals.find((a) => a.id === animalId);
    if (!animal || !animal.produceReady) return;
    const rewardId: ItemId = animal.species === 'sheep' ? 'wool' : animal.species === 'hen' ? 'egg' : 'carrots';
    soundEngine.play('pickup');
    setHasUnsavedChanges(true);
    setGameState((prev) => ({
      ...prev,
      inventory: { ...prev.inventory, [rewardId]: (prev.inventory[rewardId] || 0) + 2 },
      animals: prev.animals.map((a) =>
        a.id === animalId ? { ...a, produceReady: false, produceTimer: 28 } : a
      ),
    }));
  };

  const handleUpgradeSkill = (key: keyof SkillLevels) => {
    if (gameState.player.skillPoints <= 0 || gameState.skills[key] >= 5) return;
    soundEngine.play('milestone');
    setHasUnsavedChanges(true);
    setGameState((prev) => ({
      ...prev,
      player: { ...prev.player, skillPoints: prev.player.skillPoints - 1 },
      skills: { ...prev.skills, [key]: prev.skills[key] + 1 },
    }));
  };

  const handleLaunchBoat = () => {
    soundEngine.play('milestone');
    setGameState((prev) => {
      const hasKit = (prev.inventory.boat_kit || 0) > 0;
      const inv = hasKit ? { ...prev.inventory, boat_kit: prev.inventory.boat_kit - 1 } : prev.inventory;
      return persistSave({ ...prev, inventory: inv, boatBuilt: true, mistReefUnlocked: true }, true);
    });
    setMilestone({
      title: 'Mist Reef Unlocked!',
      subtitle: 'Your Outrigger Boat is ready at the Southern Dock for your next voyage.',
      kind: 'island',
    });
  };

  const handleRecoverAtBase = () => {
    soundEngine.play('tap');
    const house = gameState.structures.find((s) => s.type === 'house');
    const nextState: GameState = {
      ...gameState,
      meters: { health: 80, hunger: 65, thirst: 65, energy: 90 },
      player: {
        ...gameState.player,
        x: house ? house.x : 1090,
        y: house ? house.y + 68 : 920,
        hurtFlash: 0,
      },
    };
    persistSave(nextState, true);
    setScreen('gameplay');
  };

  const handleStartNewGame = () => {
    soundEngine.unlockAndStartAmbient();
    soundEngine.play('tap');
    const fresh = createNewGameState();
    setGameState(fresh);
    setHasUnsavedChanges(false);
    setScreen('story_intro');
  };

  const handleContinueGame = () => {
    soundEngine.unlockAndStartAmbient();
    soundEngine.play('tap');
    const loaded = loadGameState();
    if (loaded) setGameState(loaded);
    setScreen('gameplay');
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  return (
    <div className="relative w-full h-full bg-dark-surface overflow-hidden">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-2 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-dark-surface/90 text-gold border border-wood-border shadow pointer-events-none">
          <WifiOff className="w-3.5 h-3.5" />
          <span className="font-label text-[11px]">Offline Mode · Local Save Active</span>
        </div>
      )}

      {/* Portrait Mobile Preview Helper (Only if device is narrow portrait) */}
      {isPortraitMobile && !dismissPortraitTip && screen === 'gameplay' && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-sm rounded-xl bg-dark-surface/95 text-dark-on-surface border-2 border-gold p-2.5 shadow-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RotateCw className="w-4 h-4 text-gold shrink-0" />
            <span className="font-label text-xs">Rotate phone to landscape for best thumb reach</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissPortraitTip(true)}
            className="px-2 py-1 rounded bg-light-primary-container text-light-on-primary font-label text-xs shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {screen === 'splash' && <SplashScreen onDone={() => setScreen('main_menu')} />}

      {screen === 'main_menu' && (
        <>
          <MainMenuScreen
            hasSave={saveExists}
            savedDay={gameState.day}
            savedLevel={gameState.player.level}
            onContinue={handleContinueGame}
            onNewGame={handleStartNewGame}
            onSettings={() => setOverlay('pause_settings')}
            onQuitToSplash={() => setScreen('splash')}
          />
          {overlay === 'pause_settings' && (
            <PauseSettingsModal
              inActiveGame={false}
              lastSavedAt={gameState.lastSavedAt}
              hasUnsavedChanges={false}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onManualSave={() => {}}
              onClose={() => setOverlay(null)}
              onReturnToMainMenu={() => setOverlay(null)}
            />
          )}
        </>
      )}

      {screen === 'story_intro' && (
        <StoryIntroScreen
          onContinue={() => setScreen('tutorial')}
          onSkip={() => setScreen('tutorial')}
        />
      )}

      {screen === 'tutorial' && (
        <TutorialScreen
          onStartIsland={() => {
            persistSave(gameState, true);
            setScreen('gameplay');
          }}
        />
      )}

      {screen === 'gameplay' && (
        <main className="relative w-full h-full overflow-hidden">
          <GameCanvas
            gameState={gameState}
            buildModeStructure={buildModeStructure}
            buildPreviewPos={buildPreviewPos}
            onMoveBuildPreview={setBuildPreviewPos}
            nearestTarget={nearestTarget}
            particles={particles}
            floatingTexts={floatingTexts}
            onCanvasTapWorld={() => {
              soundEngine.unlockAndStartAmbient();
              if (nearestTarget) handleInteract();
            }}
          />

          <HUD
            gameState={gameState}
            settings={settings}
            nearestTarget={nearestTarget}
            autosaveNotice={autosaveNotice}
            buildModeStructure={buildModeStructure}
            buildPreviewPos={buildPreviewPos}
            onJoystickMove={(vec) => {
              joystickRef.current = vec;
            }}
            onSelectHotbar={handleSelectHotbar}
            onOpenOverlay={handleOpenOverlay}
            onInteract={handleInteract}
            onAttack={handleAttack}
            onSelectBuildStructure={(st) => setBuildModeStructure(st)}
            onConfirmBuild={handleConfirmBuild}
            onCancelBuild={() => setBuildModeStructure(null)}
            onToggleDayNightPreview={() => {
              soundEngine.play('tap');
              setGameState((prev) => ({
                ...prev,
                timeOfDay: prev.timeOfDay > 0.65 ? 0.25 : 0.78,
              }));
            }}
          />

          {overlay === 'inventory' && (
            <InventoryModal
              gameState={gameState}
              onClose={() => setOverlay(null)}
              onOpenCrafting={() => setOverlay('crafting')}
              onUseOrEat={handleUseOrEat}
              onEquip={handleEquip}
              onPinToHotbar={handlePinToHotbar}
            />
          )}

          {overlay === 'crafting' && (
            <CraftingModal
              gameState={gameState}
              onClose={() => setOverlay(null)}
              onOpenInventory={() => setOverlay('inventory')}
              onCraft={handleCraft}
            />
          )}

          {overlay === 'farming' && (
            <FarmingModal
              gameState={gameState}
              onClose={() => setOverlay(null)}
              onPlantPlot={handlePlantPlot}
              onWaterPlot={handleWaterPlot}
              onHarvestPlot={handleHarvestPlot}
              onFeedAnimal={handleFeedAnimal}
              onCollectAnimal={handleCollectAnimal}
            />
          )}

          {overlay === 'map' && (
            <MapModal
              gameState={gameState}
              onClose={() => setOverlay(null)}
              onLaunchBoat={handleLaunchBoat}
            />
          )}

          {overlay === 'skills' && (
            <SkillsModal
              gameState={gameState}
              onClose={() => setOverlay(null)}
              onUpgradeSkill={handleUpgradeSkill}
            />
          )}

          {overlay === 'missions' && (
            <MissionsModal gameState={gameState} onClose={() => setOverlay(null)} />
          )}

          {overlay === 'pause_settings' && (
            <PauseSettingsModal
              inActiveGame={true}
              lastSavedAt={gameState.lastSavedAt}
              hasUnsavedChanges={hasUnsavedChanges}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onManualSave={() => persistSave(gameState, false)}
              onClose={() => setOverlay(null)}
              onReturnToMainMenu={() => {
                setOverlay(null);
                setBuildModeStructure(null);
                setScreen('main_menu');
              }}
            />
          )}

          {milestone && <MilestoneToast banner={milestone} onDismiss={() => setMilestone(null)} />}
        </main>
      )}

      {screen === 'defeat_recovery' && (
        <DefeatRecoveryScreen lostSummary={lostSummary} onRecover={handleRecoverAtBase} />
      )}
    </div>
  );
}
