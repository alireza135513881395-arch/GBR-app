import {
  ISLAND_MARGIN,
  ITEMS,
  STRUCTURES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../data/gameData';
import {
  GameState,
  InteractionTarget,
  MilestoneBanner,
  ResourceNode,
  StructureType,
  WorldAnimal,
} from '../types/game';

export interface DayNightInfo {
  phaseName: 'Dawn' | 'Noon' | 'Dusk' | 'Night';
  isNight: boolean;
  darknessAlpha: number;
}

export function getDayNightInfo(timeOfDay: number): DayNightInfo {
  if (timeOfDay < 0.14) {
    return { phaseName: 'Dawn', isNight: false, darknessAlpha: Math.max(0, (0.14 - timeOfDay) * 2.2) };
  }
  if (timeOfDay < 0.58) {
    return { phaseName: 'Noon', isNight: false, darknessAlpha: 0 };
  }
  if (timeOfDay < 0.72) {
    return { phaseName: 'Dusk', isNight: false, darknessAlpha: ((timeOfDay - 0.58) / 0.14) * 0.45 };
  }
  return { phaseName: 'Night', isNight: true, darknessAlpha: 0.62 };
}

export function isWaterAt(x: number, y: number): boolean {
  // Island is an organic rounded landmass inside WORLD_WIDTH x WORLD_HEIGHT
  const cx = WORLD_WIDTH / 2;
  const cy = WORLD_HEIGHT / 2;
  const rx = WORLD_WIDTH / 2 - ISLAND_MARGIN;
  const ry = WORLD_HEIGHT / 2 - ISLAND_MARGIN;
  const nx = (x - cx) / rx;
  const ny = (y - cy) / ry;
  const dist = nx * nx + ny * ny;
  if (dist > 1.0) return true;
  return false;
}

export function isBeachAt(x: number, y: number): boolean {
  const cx = WORLD_WIDTH / 2;
  const cy = WORLD_HEIGHT / 2;
  const rx = WORLD_WIDTH / 2 - ISLAND_MARGIN;
  const ry = WORLD_HEIGHT / 2 - ISLAND_MARGIN;
  const nx = (x - cx) / rx;
  const ny = (y - cy) / ry;
  const dist = nx * nx + ny * ny;
  return dist > 0.74 && dist <= 1.0;
}

export function checkPlayerCollision(x: number, y: number, state: GameState, radius = 18): boolean {
  if (isWaterAt(x, y)) return true;

  for (const node of state.nodes) {
    if (node.hp <= 0 || node.type === 'berry_bush' || node.type === 'herb_patch' || node.type === 'ruin_relic') {
      continue;
    }
    if (node.type === 'shore_dock') continue;
    const dx = x - node.x;
    const dy = y - node.y;
    const minDist = radius + node.radius * 0.72;
    if (dx * dx + dy * dy < minDist * minDist) return true;
  }

  for (const st of state.structures) {
    if (st.type === 'farm') continue;
    const def = STRUCTURES[st.type];
    const halfW = def.width * 0.42;
    const halfH = def.height * 0.36;
    if (Math.abs(x - st.x) < halfW + radius && Math.abs(y - st.y) < halfH + radius) {
      return true;
    }
  }

  return false;
}

export function canPlaceStructure(
  type: StructureType,
  x: number,
  y: number,
  state: GameState
): { valid: boolean; reason: string } {
  const def = STRUCTURES[type];

  // Check material costs
  for (const cost of def.costs) {
    if ((state.inventory[cost.itemId] || 0) < cost.qty) {
      return { valid: false, reason: `Need ${cost.qty} ${ITEMS[cost.itemId].name}` };
    }
  }

  // Check water / beach
  if (isWaterAt(x, y) || isWaterAt(x - def.width / 2, y) || isWaterAt(x + def.width / 2, y)) {
    return { valid: false, reason: 'Blocked • Cannot build in ocean' };
  }

  // Check distance to player (must not trap player inside solid structure)
  if (type !== 'farm') {
    const pdx = Math.abs(x - state.player.x);
    const pdy = Math.abs(y - state.player.y);
    if (pdx < def.width * 0.48 && pdy < def.height * 0.48) {
      return { valid: false, reason: 'Blocked • Move slightly away from spot' };
    }
  }

  // Check overlap with nodes
  for (const node of state.nodes) {
    if (node.hp <= 0) continue;
    const dx = Math.abs(x - node.x);
    const dy = Math.abs(y - node.y);
    if (dx < def.width * 0.5 + node.radius && dy < def.height * 0.5 + node.radius) {
      return { valid: false, reason: 'Blocked • Overlaps Tree, Rock, or Water' };
    }
  }

  // Check overlap with existing structures
  for (const st of state.structures) {
    const oDef = STRUCTURES[st.type];
    if (
      Math.abs(x - st.x) < (def.width + oDef.width) * 0.48 &&
      Math.abs(y - st.y) < (def.height + oDef.height) * 0.48
    ) {
      return { valid: false, reason: 'Blocked • Overlaps existing structure' };
    }
  }

  return { valid: true, reason: 'Clear Ground • Ready to Build' };
}

export function grantXp(
  state: GameState,
  amount: number
): { state: GameState; leveledUpTo: number | null } {
  let xp = state.player.xp + amount;
  let level = state.player.level;
  let xpToNext = state.player.xpToNext;
  let skillPoints = state.player.skillPoints;
  let leveledUpTo: number | null = null;

  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    xpToNext = Math.round(xpToNext * 1.35);
    skillPoints += 1;
    leveledUpTo = level;
  }

  return {
    state: {
      ...state,
      player: {
        ...state.player,
        xp,
        level,
        xpToNext,
        skillPoints,
      },
    },
    leveledUpTo,
  };
}

export function findNearestInteraction(state: GameState): InteractionTarget | null {
  const px = state.player.x;
  const py = state.player.y;
  let best: { dist: number; target: InteractionTarget } | null = null;

  const consider = (dist: number, target: InteractionTarget) => {
    if (!best || dist < best.dist) {
      best = { dist, target };
    }
  };

  for (const node of state.nodes) {
    if (node.hp <= 0) continue;
    const d = Math.hypot(node.x - px, node.y - py) - node.radius;
    if (d <= 56) {
      if (node.type === 'oak_tree' || node.type === 'pine_tree') {
        consider(d, { kind: 'node', id: node.id, label: 'Island Tree', actionLabel: 'Chop', icon: 'axe', x: node.x, y: node.y });
      } else if (node.type === 'stone_rock') {
        consider(d, { kind: 'node', id: node.id, label: 'Stone Boulder', actionLabel: 'Mine', icon: 'pick', x: node.x, y: node.y });
      } else if (node.type === 'metal_vein') {
        consider(d, { kind: 'node', id: node.id, label: 'Metal Ore Vein', actionLabel: 'Mine', icon: 'pick', x: node.x, y: node.y });
      } else if (node.type === 'berry_bush') {
        consider(d, { kind: 'node', id: node.id, label: 'Berry Bush', actionLabel: 'Pick', icon: 'hand', x: node.x, y: node.y });
      } else if (node.type === 'herb_patch') {
        consider(d, { kind: 'node', id: node.id, label: 'Wild Herbs', actionLabel: 'Gather', icon: 'hand', x: node.x, y: node.y });
      } else if (node.type === 'fresh_pond') {
        consider(d, { kind: 'node', id: node.id, label: 'Freshwater Pond', actionLabel: 'Drink', icon: 'water', x: node.x, y: node.y });
      } else if (node.type === 'ruin_relic') {
        consider(d, {
          kind: 'node',
          id: node.id,
          label: node.bookId ? 'Ancient Book' : 'Story Clue',
          actionLabel: 'Inspect',
          icon: 'book',
          x: node.x,
          y: node.y,
        });
      } else if (node.type === 'shore_dock') {
        consider(d, {
          kind: 'node',
          id: node.id,
          label: state.boatBuilt ? 'Boat Dock (Ready)' : 'Southern Boat Dock',
          actionLabel: state.boatBuilt ? 'Voyage' : 'Dock',
          icon: 'boat',
          x: node.x,
          y: node.y,
        });
      }
    }
  }

  for (const animal of state.animals) {
    const d = Math.hypot(animal.x - px, animal.y - py);
    if (d <= 62) {
      consider(d, {
        kind: 'animal',
        id: animal.id,
        label: animal.tamed ? `${animal.name} (Tamed)` : `Wild ${animal.name}`,
        actionLabel: animal.tamed ? 'Care' : 'Tame',
        icon: 'heart',
        x: animal.x,
        y: animal.y,
      });
    }
  }

  for (const st of state.structures) {
    const d = Math.hypot(st.x - px, st.y - py) - 24;
    if (d <= 60) {
      const labelMap: Record<StructureType, string> = {
        campfire: 'Campfire',
        house: 'Shelter House',
        workshop: 'Workshop',
        storage: 'Storage Barn',
        farm: 'Farm Plot',
        wall: 'Timber Wall',
        watchtower: 'Watchtower',
      };
      const actionMap: Record<StructureType, string> = {
        campfire: 'Rest',
        house: 'Rest',
        workshop: 'Craft',
        storage: 'Bag',
        farm: 'Farm',
        wall: 'Check',
        watchtower: 'Scout',
      };
      consider(d, {
        kind: 'structure',
        id: st.id,
        label: labelMap[st.type],
        actionLabel: actionMap[st.type],
        icon: 'home',
        x: st.x,
        y: st.y,
      });
    }
  }

  return best ? (best as { dist: number; target: InteractionTarget }).target : null;
}

export function getDiscoveredZoneAt(x: number, y: number): string | null {
  if (y > 1580) return 'Southern Beach';
  if (x > 2050 && y > 560 && y < 1450) return 'Eastern Wild Coast';
  if (y < 500 && x > 900 && x < 1750) return 'Northern Stone Ruins';
  if (x > 1450 && y > 760 && y < 1320) return 'Freshwater Pond';
  if (x < 760 && y < 1450) return 'Western Pine Woods';
  if (x > 1750 && y < 700) return 'Highland Ore Ridge';
  if (y < 720) return 'Northern Cliffs';
  if (x < 850 && y > 1450) return 'Southwestern Dunes';
  return 'Base Clearing';
}

export function buildDiscoveryMilestone(clueTitle: string): MilestoneBanner {
  return {
    title: 'Memory Fragment Found!',
    subtitle: `Added "${clueTitle}" to your Story Clues journal.`,
    kind: 'clue',
  };
}
