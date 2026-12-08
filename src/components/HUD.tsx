import React, { useRef, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Compass,
  Hammer,
  Heart,
  Droplets,
  Flame,
  Hand,
  Map as MapIcon,
  Pause,
  Save,
  Settings,
  Sprout,
  Sun,
  Moon,
  Swords,
  CheckCircle2,
  X,
  Utensils,
  Zap,
} from 'lucide-react';
import { ITEMS, STRUCTURES } from '../data/gameData';
import {
  GameSettings,
  GameState,
  InteractionTarget,
  ItemId,
  OverlayId,
  StructureType,
} from '../types/game';
import { canPlaceStructure, getDayNightInfo } from '../utils/gameSimulation';
import { ItemIcon, StructureIcon } from './GameIcons';

interface HUDProps {
  gameState: GameState;
  settings: GameSettings;
  nearestTarget: InteractionTarget | null;
  autosaveNotice: string | null;
  buildModeStructure: StructureType | null;
  buildPreviewPos: { x: number; y: number };
  onJoystickMove: (vec: { x: number; y: number }) => void;
  onSelectHotbar: (index: number) => void;
  onOpenOverlay: (overlay: OverlayId) => void;
  onInteract: () => void;
  onAttack: () => void;
  onSelectBuildStructure: (type: StructureType) => void;
  onConfirmBuild: () => void;
  onCancelBuild: () => void;
  onToggleDayNightPreview?: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  gameState,
  settings,
  nearestTarget,
  autosaveNotice,
  buildModeStructure,
  buildPreviewPos,
  onJoystickMove,
  onSelectHotbar,
  onOpenOverlay,
  onInteract,
  onAttack,
  onSelectBuildStructure,
  onConfirmBuild,
  onCancelBuild,
  onToggleDayNightPreview,
}) => {
  const { meters, player, inventory, day, timeOfDay } = gameState;
  const dayInfo = getDayNightInfo(timeOfDay);
  const foodTotal = (inventory.berries || 0) + (inventory.carrots || 0) + (inventory.stew || 0) + (inventory.egg || 0);

  // Virtual Joystick state
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const activePointerRef = useRef<number | null>(null);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 2 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: kx, y: ky });
    onJoystickMove({
      x: maxR > 0 ? kx / maxR : 0,
      y: maxR > 0 ? ky / maxR : 0,
    });
  };

  const resetJoystick = () => {
    activePointerRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove({ x: 0, y: 0 });
  };

  if (buildModeStructure) {
    const check = canPlaceStructure(buildModeStructure, buildPreviewPos.x, buildPreviewPos.y, gameState);
    const structureList: StructureType[] = [
      'house',
      'storage',
      'farm',
      'workshop',
      'wall',
      'watchtower',
      'campfire',
    ];

    return (
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between safe-hud">
        <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-dark-surface/90 border-2 border-wood-border shadow-lg">
            <Hammer className="w-5 h-5 text-gold shrink-0" />
            <div>
              <h2 className="font-headline text-xl leading-tight text-dark-on-surface">Build Mode</h2>
              <p className="text-xs text-dark-primary">
                Tap world ground or move to position • {check.reason}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancelBuild}
            className="inline-flex items-center gap-1.5 px-4 min-h-11 rounded-xl bg-light-error text-light-on-error border-2 border-wood-border border-b-4 shadow-lg active:translate-y-0.5 transition-transform"
          >
            <X className="w-4 h-4" />
            <span className="font-label text-sm whitespace-nowrap">Cancel</span>
          </button>
        </header>

        <footer className="pointer-events-auto flex flex-wrap items-end justify-between gap-3">
          <nav
            aria-label="Base structures"
            className="flex items-center gap-1.5 p-2 rounded-2xl bg-light-surface-container text-light-on-surface border-4 border-wood-border shadow-2xl overflow-x-auto max-w-full"
          >
            {structureList.map((stType) => {
              const def = STRUCTURES[stType];
              const selected = buildModeStructure === stType;
              const canAfford = def.costs.every((c) => (inventory[c.itemId] || 0) >= c.qty);
              return (
                <button
                  key={stType}
                  type="button"
                  onClick={() => onSelectBuildStructure(stType)}
                  className={`min-w-[74px] px-2 py-1.5 rounded-xl border-2 flex flex-col items-center gap-0.5 transition-transform active:translate-y-0.5 ${
                    selected
                      ? 'bg-light-primary-container text-light-on-primary border-gold shadow'
                      : canAfford
                      ? 'bg-light-surface-container-low text-light-on-surface border-wood-border'
                      : 'bg-light-surface-dim text-light-on-surface-variant border-light-outline-variant opacity-75'
                  }`}
                >
                  <StructureIcon type={stType} className="w-7 h-7" />
                  <span className="font-label text-[11px] whitespace-nowrap">{def.name.split(' ')[0]}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-90">
                    {def.costs.map((c) => `${c.qty}${c.itemId[0].toUpperCase()}`).join(' ')}
                  </span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            disabled={!check.valid}
            onClick={onConfirmBuild}
            className={`inline-flex items-center justify-center gap-2 px-5 min-h-12 rounded-xl border-2 border-wood-border border-b-4 shadow-xl transition-transform ${
              check.valid
                ? 'bg-light-primary-container text-light-on-primary active:translate-y-0.5'
                : 'bg-dark-surface-container-high text-dark-on-surface-variant opacity-60 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-label text-sm whitespace-nowrap">Confirm Placement</span>
          </button>
        </footer>
      </div>
    );
  }

  const meterTrackClass = settings.highContrastMeters
    ? 'bg-black border-2 border-white'
    : 'bg-dark-surface-container-lowest border border-wood-border';

  const joySize = settings.largeControls ? 'w-32 h-32 sm:w-36 sm:h-36' : 'w-28 h-28 sm:w-32 sm:h-32';
  const interactSize = settings.largeControls ? 'w-20 h-20 sm:w-24 sm:h-24' : 'w-18 h-18 sm:w-20 sm:h-20';
  const attackSize = settings.largeControls ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-14 h-14 sm:w-16 sm:h-16';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between safe-hud">
      {/* TOP HUD ROW */}
      <header className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Explorer Portrait + Level + 4 Survival Meters */}
        <section
          aria-label="Player survival status"
          className="pointer-events-auto flex items-center gap-2.5 sm:gap-3 p-2 rounded-2xl bg-dark-surface/85 border-2 border-wood-border shadow-lg"
        >
          <button
            type="button"
            onClick={() => onOpenOverlay('skills')}
            aria-label="Open Skills and Progression"
            className="relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-gold active:scale-95 transition-transform"
          >
            <img
              src="/assets/game/explorer_portrait.png"
              alt="Explorer"
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border-2 border-wood-highlight bg-light-surface"
            />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-gold text-on-gold border-2 border-wood-border font-mono text-xs font-bold tabular-nums">
              {player.level}
            </span>
          </button>

          <div className="w-32 sm:w-44 flex flex-col gap-1">
            {[
              { label: 'Health', val: meters.health, color: 'bg-health', icon: <Heart className="w-3.5 h-3.5 text-health fill-health" /> },
              { label: 'Hunger', val: meters.hunger, color: 'bg-hunger', icon: <Utensils className="w-3.5 h-3.5 text-hunger" /> },
              { label: 'Thirst', val: meters.thirst, color: 'bg-thirst', icon: <Droplets className="w-3.5 h-3.5 text-thirst fill-thirst" /> },
              { label: 'Energy', val: meters.energy, color: 'bg-energy', icon: <Zap className="w-3.5 h-3.5 text-energy fill-energy" /> },
            ].map((m) => (
              <div key={m.label} className="flex items-center gap-1.5">
                <span className="shrink-0">{m.icon}</span>
                <div
                  className={`flex-1 h-2.5 rounded-full overflow-hidden ${meterTrackClass}`}
                  role="progressbar"
                  aria-label={m.label}
                  aria-valuenow={Math.round(m.val)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={`h-full ${m.color} rounded-full transition-all duration-200 ${
                      m.val < 22 ? 'animate-pulse' : ''
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, m.val))}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] text-dark-on-surface w-7 text-right tabular-nums">
                  {Math.round(m.val)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Top-Center: Resource Counters + Day/Night Pill */}
        <section
          aria-label="Resources and time of day"
          className="pointer-events-auto hidden md:flex flex-wrap items-center justify-center gap-2"
        >
          <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-dark-surface/85 border-2 border-wood-border shadow-lg">
            <div className="flex items-center gap-1.5" title="Wood">
              <ItemIcon id="wood" className="w-5 h-5" />
              <span className="font-mono text-sm text-dark-on-surface tabular-nums">{inventory.wood || 0}</span>
            </div>
            <div className="w-px h-4 bg-wood-highlight/40" />
            <div className="flex items-center gap-1.5" title="Stone">
              <ItemIcon id="stone" className="w-5 h-5" />
              <span className="font-mono text-sm text-dark-on-surface tabular-nums">{inventory.stone || 0}</span>
            </div>
            <div className="w-px h-4 bg-wood-highlight/40" />
            <div className="flex items-center gap-1.5" title="Food">
              <ItemIcon id="berries" className="w-5 h-5" />
              <span className="font-mono text-sm text-dark-on-surface tabular-nums">{foodTotal}</span>
            </div>
            <div className="w-px h-4 bg-wood-highlight/40" />
            <div className="flex items-center gap-1.5" title="Metal Ore">
              <ItemIcon id="metal" className="w-5 h-5" />
              <span className="font-mono text-sm text-dark-on-surface tabular-nums">{inventory.metal || 0}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleDayNightPreview}
            title="Time of Day (tap to advance phase)"
            className="inline-flex items-center gap-1.5 px-3.5 min-h-10 rounded-full bg-dark-surface/85 text-dark-on-surface border-2 border-wood-border shadow-lg active:translate-y-0.5 transition-transform"
          >
            {dayInfo.isNight ? (
              <Moon className="w-4 h-4 text-dark-tertiary" />
            ) : (
              <Sun className="w-4 h-4 text-gold" />
            )}
            <span className="font-label text-xs whitespace-nowrap">
              Day {day} · {dayInfo.phaseName}
            </span>
          </button>
        </section>

        {/* Top-Right: Quick Navigation + Pause/Settings */}
        <nav aria-label="Game menus" className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onOpenOverlay('farming')}
            aria-label="Farming and Animal Care"
            title="Farming & Animals"
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 shadow-lg active:translate-y-0.5"
          >
            <Sprout className="w-5 h-5 text-dark-primary" />
          </button>
          <button
            type="button"
            onClick={() => onOpenOverlay('building')}
            aria-label="Build Mode"
            title="Build Structures"
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 shadow-lg active:translate-y-0.5"
          >
            <Hammer className="w-5 h-5 text-gold" />
          </button>
          <button
            type="button"
            onClick={() => onOpenOverlay('map')}
            aria-label="Island Map"
            title="Island Map"
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 shadow-lg active:translate-y-0.5"
          >
            <MapIcon className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenOverlay('missions')}
            aria-label="Story Clues & Missions"
            title="Journal & Clues"
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 shadow-lg active:translate-y-0.5"
          >
            <BookOpen className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenOverlay('pause_settings')}
            aria-label="Pause and Settings"
            title="Pause & Settings"
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 shadow-lg active:translate-y-0.5"
          >
            <Settings className="w-5 h-5" />
          </button>
        </nav>
      </header>

      {/* MIDDLE CONTEXTUAL PROXIMITY & AUTOSAVE FEEDBACK */}
      <div className="flex items-center justify-between gap-2 px-1">
        {nearestTarget ? (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-dark-surface/85 text-dark-on-surface border border-gold/70 shadow">
            <Compass className="w-4 h-4 text-gold shrink-0" />
            <span className="font-label text-xs whitespace-nowrap">
              {nearestTarget.label} in range · Tap {nearestTarget.actionLabel}
            </span>
          </div>
        ) : (
          <div className="md:hidden inline-flex items-center gap-2 px-3 py-1 rounded-full bg-dark-surface/75 text-dark-on-surface border border-wood-border text-xs font-mono tabular-nums">
            <span>W:{inventory.wood || 0}</span>
            <span>S:{inventory.stone || 0}</span>
            <span>F:{foodTotal}</span>
            <span>· D{day} {dayInfo.phaseName}</span>
          </div>
        )}

        {autosaveNotice && (
          <div className="ml-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-dark-surface/85 text-dark-primary border border-wood-border shadow">
            <Save className="w-3.5 h-3.5" />
            <span className="font-label text-xs whitespace-nowrap">{autosaveNotice}</span>
          </div>
        )}
      </div>

      {/* BOTTOM CONTROLS ROW */}
      <footer className="flex items-end justify-between gap-2 sm:gap-4">
        {/* Bottom-Left: Touch Virtual Joystick */}
        <div
          ref={joyBaseRef}
          aria-label="Movement joystick"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            activePointerRef.current = e.pointerId;
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointerRef.current === e.pointerId) {
              updateJoystick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={(e) => {
            if (activePointerRef.current === e.pointerId) {
              resetJoystick();
            }
          }}
          onPointerCancel={resetJoystick}
          className={`pointer-events-auto relative ${joySize} rounded-full bg-dark-surface/60 border-2 border-light-surface/45 flex items-center justify-center shadow-lg touch-none select-none shrink-0`}
        >
          <span className="absolute top-1.5 text-[10px] text-dark-on-surface/70 font-bold">▲</span>
          <span className="absolute bottom-1.5 text-[10px] text-dark-on-surface/70 font-bold">▼</span>
          <span className="absolute left-2 text-[10px] text-dark-on-surface/70 font-bold">◀</span>
          <span className="absolute right-2 text-[10px] text-dark-on-surface/70 font-bold">▶</span>
          <div
            style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-light-surface/90 border-2 border-wood-border shadow-md pointer-events-none"
          />
        </div>

        {/* Bottom-Center: Hotbar + Inventory + Crafting */}
        <nav
          aria-label="Quick hotbar"
          className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 p-1.5 sm:p-2 rounded-2xl bg-dark-surface/85 border-2 border-wood-border shadow-xl overflow-x-auto max-w-[54vw] sm:max-w-none"
        >
          {player.hotbar.map((itemId, idx) => {
            const active = player.activeHotbarIndex === idx;
            const count = itemId ? inventory[itemId] || 0 : 0;
            const itemDef = itemId ? ITEMS[itemId] : null;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectHotbar(idx)}
                aria-label={itemDef ? itemDef.name : `Empty slot ${idx + 1}`}
                aria-pressed={active}
                className={`relative w-11 h-11 sm:w-13 sm:h-13 rounded-xl border-2 flex items-center justify-center shrink-0 transition-transform active:scale-95 ${
                  active
                    ? 'bg-light-primary-container text-light-on-primary border-gold shadow'
                    : 'bg-light-surface-container-high text-light-on-surface border-wood-border'
                }`}
              >
                {itemId && count > 0 ? (
                  <>
                    <ItemIcon id={itemId} className="w-7 h-7 sm:w-8 sm:h-8" />
                    {itemDef && !itemDef.equipSlot && (
                      <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-gold text-on-gold border border-wood-border font-mono text-[10px] font-bold tabular-nums">
                        {count}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="w-2 h-2 rounded-full bg-wood-border/25" />
                )}
              </button>
            );
          })}

          <div className="w-px h-8 bg-wood-highlight/40 mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() => onOpenOverlay('inventory')}
            aria-label="Open Inventory"
            title="Inventory"
            className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 flex items-center justify-center shrink-0 shadow active:translate-y-0.5"
          >
            <Backpack className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={() => onOpenOverlay('crafting')}
            aria-label="Open Crafting"
            title="Crafting"
            className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 flex items-center justify-center shrink-0 shadow active:translate-y-0.5"
          >
            <Flame className="w-6 h-6 text-gold" />
          </button>
        </nav>

        {/* Bottom-Right: Attack + Context-Sensitive Interact */}
        <div className="pointer-events-auto flex items-end gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onAttack}
            aria-label="Attack"
            className={`${attackSize} rounded-full bg-light-secondary text-light-on-secondary border-4 border-wood-border shadow-xl flex flex-col items-center justify-center gap-0.5 active:translate-y-0.5 transition-transform`}
          >
            <Swords className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="font-label text-[10px] sm:text-xs leading-none">Attack</span>
          </button>

          <button
            type="button"
            onClick={onInteract}
            aria-label={nearestTarget ? nearestTarget.actionLabel : 'Interact'}
            className={`${interactSize} rounded-full border-4 shadow-xl flex flex-col items-center justify-center gap-0.5 active:translate-y-0.5 transition-transform ${
              nearestTarget
                ? 'bg-light-primary-container text-light-on-primary border-gold'
                : 'bg-dark-surface-container-high text-dark-on-surface-variant border-wood-border opacity-80'
            }`}
          >
            <Hand className="w-6 h-6 sm:w-7 sm:h-7" />
            <span className="font-label text-[11px] sm:text-xs leading-none">
              {nearestTarget ? nearestTarget.actionLabel : 'Interact'}
            </span>
          </button>
        </div>
      </footer>

      {/* Hidden unused icon check safety */}
      <span className="hidden">
        <Pause />
      </span>
    </div>
  );
};
