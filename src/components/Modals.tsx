import React, { useRef, useState } from 'react';
import {
  Anchor,
  Backpack,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  Droplets,
  Flame,
  Hammer,
  HeartCrack,
  HelpCircle,
  Home,
  Lock,
  LogOut,
  Map as MapIcon,
  MinusCircle,
  Play,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  Sprout,
  Swords,
  X,
} from 'lucide-react';
import { ITEMS, RECIPES } from '../data/gameData';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  Difficulty,
  GameSettings,
  GameState,
  ItemCategory,
  ItemId,
  MilestoneBanner,
  OverlayId,
  SkillLevels,
} from '../types/game';
import { AnimalIcon, ItemIcon } from './GameIcons';

const ModalShell: React.FC<{
  label: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ label, maxWidth = 'max-w-5xl', children }) => (
  <div
    role="dialog"
    aria-label={label}
    className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 safe-hud"
  >
    <section
      className={`w-full ${maxWidth} max-h-[92vh] rounded-2xl bg-light-surface-container text-light-on-surface border-4 border-wood-border shadow-2xl p-3.5 sm:p-5 flex flex-col gap-3 overflow-y-auto game-scroll`}
    >
      {children}
    </section>
  </div>
);

/* 1. INVENTORY MODAL */
export const InventoryModal: React.FC<{
  gameState: GameState;
  onClose: () => void;
  onOpenCrafting: () => void;
  onUseOrEat: (id: ItemId) => void;
  onEquip: (id: ItemId) => void;
  onPinToHotbar: (id: ItemId) => void;
}> = ({ gameState, onClose, onOpenCrafting, onUseOrEat, onEquip, onPinToHotbar }) => {
  const [tab, setTab] = useState<'all' | ItemCategory>('all');
  const ownedIds = (Object.keys(gameState.inventory) as ItemId[]).filter(
    (id) => (gameState.inventory[id] || 0) > 0
  );
  const filtered = ownedIds.filter((id) => tab === 'all' || ITEMS[id].category === tab);
  const [selectedId, setSelectedId] = useState<ItemId>(filtered[0] || 'wood');
  const activeItem = ITEMS[selectedId] || ITEMS.wood;
  const activeQty = gameState.inventory[activeItem.id] || 0;
  const isEquipped =
    gameState.player.equippedTool === activeItem.id ||
    gameState.player.equippedArmor === activeItem.id;
  const isPinned = gameState.player.hotbar.includes(activeItem.id);

  return (
    <ModalShell label="Inventory">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-light-outline-variant pb-2.5">
        <div className="flex items-center gap-2.5">
          <Backpack className="w-7 h-7 text-light-secondary" />
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl leading-none">Inventory</h1>
            <p className="font-label text-xs text-light-on-surface-variant">
              Stored locally on device · {ownedIds.length} item types carried
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenCrafting}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
          >
            <Hammer className="w-4 h-4" />
            <span>Crafting</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
          >
            <X className="w-4 h-4" />
            <span>Back to Game</span>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-8 flex flex-col gap-3">
          <div
            role="tablist"
            aria-label="Inventory categories"
            className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-light-surface-dim border-2 border-wood-border"
          >
            {(
              [
                ['all', 'All'],
                ['resources', 'Resources'],
                ['food', 'Food'],
                ['tools', 'Tools'],
                ['equipment', 'Gear'],
                ['seeds', 'Seeds'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`px-3 min-h-10 rounded-lg font-label text-xs sm:text-sm transition-colors ${
                  tab === key
                    ? 'bg-light-primary-container text-light-on-primary border border-wood-border'
                    : 'text-light-on-surface hover:bg-light-surface-container-high'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {filtered.map((id) => {
              const def = ITEMS[id];
              const qty = gameState.inventory[id] || 0;
              const selected = activeItem.id === id;
              const eq =
                gameState.player.equippedTool === id || gameState.player.equippedArmor === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedId(id)}
                  className={`relative p-2.5 rounded-xl border-2 flex flex-col items-center justify-center gap-1 min-h-22 transition-transform active:scale-95 ${
                    selected
                      ? 'bg-light-primary-container/15 border-light-primary'
                      : 'bg-light-surface-container-low border-wood-border hover:bg-light-surface-container-high'
                  }`}
                >
                  <ItemIcon id={id} className="w-9 h-9" />
                  <span className="font-label text-[11px] text-center leading-tight line-clamp-1">
                    {def.name}
                  </span>
                  <span className="absolute top-1.5 right-1.5 px-1.5 rounded-full bg-gold text-on-gold border border-wood-border font-mono text-[11px] font-bold tabular-nums">
                    {eq ? 'Eq' : qty}
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="col-span-full p-6 rounded-xl bg-light-surface-dim/50 border-2 border-dashed border-light-outline-variant text-center font-body text-sm text-light-on-surface-variant">
                No items in this category yet. Gather or craft items on the island!
              </div>
            )}
          </div>
        </div>

        <aside className="md:col-span-4 p-4 rounded-xl bg-light-surface-container-low border-2 border-wood-border shadow flex flex-col gap-3">
          <header className="flex items-center gap-3 border-b border-light-outline-variant pb-2.5">
            <div className="w-14 h-14 rounded-xl bg-light-surface-container-high border-2 border-wood-border flex items-center justify-center shrink-0">
              <ItemIcon id={activeItem.id} className="w-10 h-10" />
            </div>
            <div>
              <h2 className="font-headline text-xl leading-tight">{activeItem.name}</h2>
              <span className="font-label text-xs text-light-on-surface-variant capitalize">
                {activeItem.category} · Qty: {activeQty}
              </span>
            </div>
          </header>

          <p className="font-body text-xs sm:text-sm text-light-on-surface">{activeItem.description}</p>
          <div className="p-2.5 rounded-lg bg-light-surface-dim border border-light-outline-variant font-label text-xs text-light-on-surface-variant">
            {activeItem.usageNote}
          </div>

          <footer className="flex flex-col gap-2 pt-1">
            {activeItem.edible && activeQty > 0 && (
              <button
                type="button"
                onClick={() => onUseOrEat(activeItem.id)}
                className="w-full min-h-11 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
              >
                Eat {activeItem.name}
              </button>
            )}
            {activeItem.equipSlot && activeQty > 0 && (
              <button
                type="button"
                disabled={isEquipped}
                onClick={() => onEquip(activeItem.id)}
                className={`w-full min-h-11 rounded-xl border-2 border-wood-border border-b-4 font-label text-sm ${
                  isEquipped
                    ? 'bg-light-surface-dim text-light-on-surface-variant cursor-default'
                    : 'bg-light-primary-container text-light-on-primary active:translate-y-0.5'
                }`}
              >
                {isEquipped ? 'Currently Equipped' : `Equip ${activeItem.name}`}
              </button>
            )}
            <button
              type="button"
              onClick={() => onPinToHotbar(activeItem.id)}
              className="w-full min-h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
            >
              {isPinned ? 'Pinned on Hotbar' : 'Pin to Hotbar'}
            </button>
          </footer>
        </aside>
      </div>
    </ModalShell>
  );
};

/* 2. CRAFTING MODAL */
export const CraftingModal: React.FC<{
  gameState: GameState;
  onClose: () => void;
  onOpenInventory: () => void;
  onCraft: (recipeId: string) => void;
}> = ({ gameState, onClose, onOpenInventory, onCraft }) => {
  const [cat, setCat] = useState<'all' | 'tools' | 'camp_gear' | 'food'>('all');
  const [selectedId, setSelectedId] = useState<string>(RECIPES[0].id);
  const hasWorkshop = gameState.structures.some((s) => s.type === 'workshop');

  const filtered = RECIPES.filter((r) => cat === 'all' || r.category === cat);
  const activeRecipe = RECIPES.find((r) => r.id === selectedId) || filtered[0] || RECIPES[0];
  const outputDef = ITEMS[activeRecipe.outputId];

  const canCraftRecipe = (r: typeof activeRecipe) => {
    if (r.requiresWorkshop && !hasWorkshop) return false;
    return r.ingredients.every((ing) => (gameState.inventory[ing.itemId] || 0) >= ing.qty);
  };

  const activeReady = canCraftRecipe(activeRecipe);

  return (
    <ModalShell label="Crafting">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-light-outline-variant pb-2.5">
        <div className="flex items-center gap-2.5">
          <Hammer className="w-7 h-7 text-light-primary" />
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl leading-none">Crafting</h1>
            <p className="font-label text-xs text-light-on-surface-variant">
              {hasWorkshop
                ? 'Workshop built · Advanced recipes unlocked'
                : 'Craft tools & gear · Build a Workshop for advanced items'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenInventory}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
          >
            <Backpack className="w-4 h-4" />
            <span>Inventory</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
          >
            <X className="w-4 h-4" />
            <span>Back to Game</span>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-7 flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-light-surface-dim border-2 border-wood-border">
            {(
              [
                ['all', 'All Recipes'],
                ['tools', 'Tools'],
                ['camp_gear', 'Camp & Boat'],
                ['food', 'Food'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCat(k)}
                className={`px-3 min-h-9 rounded-lg font-label text-xs sm:text-sm ${
                  cat === k
                    ? 'bg-light-primary-container text-light-on-primary border border-wood-border'
                    : 'text-light-on-surface hover:bg-light-surface-container-high'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 max-h-[54vh] overflow-y-auto game-scroll pr-1">
            {filtered.map((r) => {
              const out = ITEMS[r.outputId];
              const ready = canCraftRecipe(r);
              const selected = activeRecipe.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full p-3 rounded-xl border-2 flex items-center justify-between gap-2 text-left transition-transform active:scale-[0.99] ${
                    selected
                      ? 'bg-light-primary-container/15 border-light-primary'
                      : ready
                      ? 'bg-light-surface-container-low border-wood-border'
                      : 'bg-light-surface-dim border-light-outline-variant opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ItemIcon id={r.outputId} className="w-9 h-9 shrink-0" />
                    <div>
                      <h2 className="font-title text-sm sm:text-base leading-tight">
                        {out.name} {r.outputQty > 1 ? `×${r.outputQty}` : ''}
                      </h2>
                      <p className="font-label text-xs text-light-on-surface-variant">
                        {r.ingredients.map((i) => `${ITEMS[i.itemId].name} ×${i.qty}`).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-label text-xs px-2.5 py-1 rounded-full ${
                      ready
                        ? 'bg-light-primary-container text-light-on-primary'
                        : r.requiresWorkshop && !hasWorkshop
                        ? 'bg-light-error-container text-light-on-error-container'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {ready ? 'Ready' : r.requiresWorkshop && !hasWorkshop ? 'Need Workshop' : 'Missing'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <aside className="md:col-span-5 p-4 rounded-xl bg-light-surface-container-low border-2 border-wood-border shadow flex flex-col gap-3">
          <header className="flex items-center gap-3 border-b border-light-outline-variant pb-2.5">
            <div className="w-14 h-14 rounded-xl bg-light-surface-container-high border-2 border-wood-border flex items-center justify-center shrink-0">
              <ItemIcon id={activeRecipe.outputId} className="w-10 h-10" />
            </div>
            <div>
              <h2 className="font-headline text-xl leading-tight">{outputDef.name}</h2>
              <span className="font-label text-xs text-light-on-surface-variant">
                +{activeRecipe.xpReward} Crafting XP
              </span>
            </div>
          </header>

          <p className="font-body text-xs sm:text-sm text-light-on-surface">{activeRecipe.description}</p>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-xs text-light-on-surface-variant">Required Materials</span>
            {activeRecipe.ingredients.map((ing) => {
              const have = gameState.inventory[ing.itemId] || 0;
              const enough = have >= ing.qty;
              return (
                <div
                  key={ing.itemId}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-light-surface-container border border-wood-border"
                >
                  <span className="font-body text-xs sm:text-sm">{ITEMS[ing.itemId].name}</span>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      enough ? 'text-light-primary' : 'text-light-error'
                    }`}
                  >
                    {have} / {ing.qty}
                  </span>
                </div>
              );
            })}
            {activeRecipe.requiresWorkshop && !hasWorkshop && (
              <div className="p-2 rounded-lg bg-light-error-container text-light-on-error-container font-label text-xs">
                Requires a built Workshop structure at your base.
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!activeReady}
            onClick={() => onCraft(activeRecipe.id)}
            className={`w-full inline-flex items-center justify-center gap-2 min-h-12 rounded-xl border-2 border-wood-border border-b-4 font-label text-sm transition-transform ${
              activeReady
                ? 'bg-light-primary-container text-light-on-primary active:translate-y-0.5'
                : 'bg-light-surface-dim text-light-on-surface-variant opacity-60 cursor-not-allowed'
            }`}
          >
            <Hammer className="w-4 h-4" />
            <span>Craft {outputDef.name}</span>
          </button>
        </aside>
      </div>
    </ModalShell>
  );
};

/* 3. FARMING & ANIMAL CARE MODAL */
export const FarmingModal: React.FC<{
  gameState: GameState;
  onClose: () => void;
  onPlantPlot: (plotId: string, crop: 'carrots' | 'berries' | 'wheat') => void;
  onWaterPlot: (plotId: string) => void;
  onHarvestPlot: (plotId: string) => void;
  onFeedAnimal: (animalId: string) => void;
  onCollectAnimal: (animalId: string) => void;
}> = ({
  gameState,
  onClose,
  onPlantPlot,
  onWaterPlot,
  onHarvestPlot,
  onFeedAnimal,
  onCollectAnimal,
}) => {
  const [selectedSeed, setSelectedSeed] = useState<'carrots' | 'berries' | 'wheat'>('carrots');
  const seedCounts = {
    carrots: gameState.inventory.carrot_seed || 0,
    berries: gameState.inventory.berry_seed || 0,
    wheat: gameState.inventory.wheat_seed || 0,
  };
  const tamedAnimals = gameState.animals.filter((a) => a.tamed);

  return (
    <ModalShell label="Farming and Animal Care">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-light-outline-variant pb-2.5">
        <div className="flex items-center gap-2.5">
          <Sprout className="w-7 h-7 text-hunger" />
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl leading-none">Farming &amp; Animal Care</h1>
            <p className="font-label text-xs text-light-on-surface-variant">
              Plant crops, water plots, and care for tamed base animals
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
        >
          <X className="w-4 h-4" />
          <span>Back to Game</span>
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-7 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-xl">Base Crop Plots</h2>
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['carrots', 'Carrots'],
                  ['berries', 'Berries'],
                  ['wheat', 'Wheat'],
                ] as const
              ).map(([crop, label]) => (
                <button
                  key={crop}
                  type="button"
                  onClick={() => setSelectedSeed(crop)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-label ${
                    selectedSeed === crop
                      ? 'bg-light-primary-container text-light-on-primary border-wood-border'
                      : 'bg-light-surface-container-low border-wood-border'
                  }`}
                >
                  {label} ({seedCounts[crop]})
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {gameState.plots.map((plot) => {
              const cropName =
                plot.cropId === 'carrots'
                  ? 'Carrots'
                  : plot.cropId === 'berries'
                  ? 'Berries'
                  : plot.cropId === 'wheat'
                  ? 'Wheat'
                  : 'Empty';

              return (
                <article
                  key={plot.id}
                  className={`p-3 rounded-xl border-2 flex flex-col gap-2 ${
                    plot.state === 'ready'
                      ? 'bg-light-surface-container-low border-light-primary'
                      : plot.state === 'needs_water'
                      ? 'bg-light-surface-container-low border-light-tertiary'
                      : plot.state === 'empty'
                      ? 'bg-light-surface-dim/60 border-dashed border-wood-border'
                      : 'bg-light-surface-container-low border-wood-border'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-title text-sm sm:text-base">
                      {plot.name} · {cropName}
                    </span>
                    <span
                      className={`font-label text-[11px] px-2 py-0.5 rounded-full ${
                        plot.state === 'ready'
                          ? 'bg-light-primary-container text-light-on-primary'
                          : plot.state === 'needs_water'
                          ? 'bg-light-tertiary text-light-on-tertiary'
                          : 'bg-light-surface-dim text-light-on-surface'
                      }`}
                    >
                      {plot.state === 'ready'
                        ? 'Ready'
                        : plot.state === 'needs_water'
                        ? 'Needs Water'
                        : plot.state === 'growing'
                        ? `${Math.round(plot.progress)}%`
                        : 'Empty'}
                    </span>
                  </div>

                  {plot.state === 'ready' && (
                    <button
                      type="button"
                      onClick={() => onHarvestPlot(plot.id)}
                      className="w-full min-h-10 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
                    >
                      Harvest {cropName}
                    </button>
                  )}

                  {plot.state === 'needs_water' && (
                    <button
                      type="button"
                      onClick={() => onWaterPlot(plot.id)}
                      className="w-full min-h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-light-tertiary text-light-on-tertiary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
                    >
                      <Droplets className="w-4 h-4" />
                      <span>Water Plot</span>
                    </button>
                  )}

                  {plot.state === 'growing' && (
                    <div className="w-full h-3 rounded-full bg-light-surface-dim border border-wood-border overflow-hidden">
                      <div
                        className="h-full bg-hunger transition-all"
                        style={{ width: `${plot.progress}%` }}
                      />
                    </div>
                  )}

                  {plot.state === 'empty' && (
                    <button
                      type="button"
                      disabled={seedCounts[selectedSeed] <= 0}
                      onClick={() => onPlantPlot(plot.id, selectedSeed)}
                      className={`w-full min-h-10 rounded-xl border-2 border-wood-border border-b-4 font-label text-sm ${
                        seedCounts[selectedSeed] > 0
                          ? 'bg-light-secondary text-light-on-secondary active:translate-y-0.5'
                          : 'bg-light-surface-dim text-light-on-surface-variant opacity-60 cursor-not-allowed'
                      }`}
                    >
                      {seedCounts[selectedSeed] > 0
                        ? `Plant ${selectedSeed}`
                        : `No ${selectedSeed} seeds`}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        <aside className="md:col-span-5 flex flex-col gap-2.5">
          <h2 className="font-headline text-xl">Tamed Animals at Base</h2>
          <div className="p-3.5 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex flex-col gap-3">
            {tamedAnimals.map((animal) => (
              <div
                key={animal.id}
                className="flex items-center justify-between gap-2 pb-2.5 border-b last:border-b-0 last:pb-0 border-light-outline-variant"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-12 h-12 rounded-xl bg-light-surface-container border-2 border-wood-border flex items-center justify-center shrink-0">
                    <AnimalIcon species={animal.species} className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="font-title text-sm sm:text-base">{animal.name}</h3>
                    <p className="font-label text-xs text-light-primary">
                      Tamed · {animal.produceReady ? 'Gift Ready!' : animal.happy ? 'Happy' : 'Hungry'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {animal.produceReady && (
                    <button
                      type="button"
                      onClick={() => onCollectAnimal(animal.id)}
                      className="px-3 min-h-10 rounded-xl bg-gold text-on-gold border-2 border-wood-border border-b-4 font-label text-xs active:translate-y-0.5"
                    >
                      Collect
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onFeedAnimal(animal.id)}
                    className="px-3 min-h-10 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-xs active:translate-y-0.5"
                  >
                    Feed
                  </button>
                </div>
              </div>
            ))}
            <p className="font-label text-xs text-light-on-surface-variant">
              Tip: Approach wild Sheep or Rabbits on the island with Berries, Carrots, or Herbs to tame them!
            </p>
          </div>
        </aside>
      </div>
    </ModalShell>
  );
};

/* 4. MAP & ISLAND DISCOVERY MODAL */
export const MapModal: React.FC<{
  gameState: GameState;
  onClose: () => void;
  onLaunchBoat: () => void;
}> = ({ gameState, onClose, onLaunchBoat }) => {
  const hasBoatKit = (gameState.inventory.boat_kit || 0) > 0;
  const pxPct = Math.max(8, Math.min(92, (gameState.player.x / 2200) * 100));
  const pyPct = Math.max(10, Math.min(90, (gameState.player.y / 1560) * 100));

  return (
    <ModalShell label="Map and Island Discovery">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-light-outline-variant pb-2.5">
        <div className="flex items-center gap-2.5">
          <MapIcon className="w-7 h-7 text-light-tertiary" />
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl leading-none">Map &amp; Island Discovery</h1>
            <p className="font-label text-xs text-light-on-surface-variant">
              Discovered {gameState.discoveredZones.length}/6 Island Zones · Build an Outrigger Boat to unlock Mist Reef
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
        >
          <X className="w-4 h-4" />
          <span>Back to Game</span>
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
        <div className="md:col-span-8 relative rounded-xl border-2 border-wood-border overflow-hidden bg-light-tertiary-container min-h-[260px] sm:min-h-[340px]">
          <svg viewBox="0 0 800 480" className="w-full h-full object-cover" aria-label="Archipelago map">
            <rect width="800" height="480" fill="#0D6FB8" />
            {/* Starter Island */}
            <ellipse cx="320" cy="250" rx="220" ry="165" fill="#2BB5E8" />
            <ellipse cx="320" cy="250" rx="195" ry="140" fill="#F2CF7E" />
            <ellipse cx="320" cy="245" rx="168" ry="118" fill="#5CA232" />
            {/* Northern Ruins */}
            <rect x="295" y="145" width="52" height="32" rx="6" fill="#90A4AE" stroke="#37474F" strokeWidth="2" />
            <text x="321" y="138" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="bold">Northern Ruins</text>
            {/* Pond */}
            <ellipse cx="395" cy="260" rx="26" ry="18" fill="#1E88E5" stroke="#FFFFFF" strokeWidth="1.5" />
            {/* Dock */}
            <rect x="305" y="375" width="32" height="22" rx="3" fill="#A05A2C" stroke="#4C2700" strokeWidth="2" />
            <text x="321" y="415" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="bold">Southern Dock</text>
            {/* Mist Reef (East) */}
            <g opacity={gameState.mistReefUnlocked ? 1 : 0.65}>
              <ellipse cx="660" cy="180" rx="88" ry="62" fill="#2BB5E8" />
              <ellipse cx="660" cy="180" rx="68" ry="44" fill="#F2CF7E" />
              <ellipse cx="660" cy="180" rx="52" ry="30" fill="#388E3C" />
              <text x="660" y="128" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="bold">
                Mist Reef {gameState.mistReefUnlocked ? '(Unlocked)' : '(Locked)'}
              </text>
            </g>
            {/* Sunken Spire (South-East) */}
            <g opacity="0.5">
              <ellipse cx="690" cy="370" rx="60" ry="42" fill="#2BB5E8" />
              <ellipse cx="690" cy="370" rx="40" ry="26" fill="#78909C" />
              <text x="690" y="336" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="bold">Sunken Spire</text>
            </g>
            {/* Dotted sailing route */}
            <path d="M335 385 Q520 330 615 215" stroke="#F5B82E" strokeWidth="3" strokeDasharray="8 6" fill="none" />
          </svg>

          {/* Live Player Pin on Starter Island */}
          <div
            style={{ left: `${pxPct * 0.65 + 7}%`, top: `${pyPct * 0.66 + 15}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
          >
            <img
              src="/assets/game/explorer_portrait.png"
              alt="You"
              className="w-8 h-8 rounded-full border-2 border-gold shadow-lg"
            />
            <span className="px-1.5 rounded bg-dark-surface/85 text-gold font-label text-[10px]">You</span>
          </div>
        </div>

        <aside className="md:col-span-4 flex flex-col gap-2.5">
          <article className="p-3 rounded-xl bg-light-surface-container-low border-2 border-light-primary">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-base">Starter Island</h2>
              <span className="font-label text-xs px-2 py-0.5 rounded-full bg-light-primary-container text-light-on-primary">
                Active
              </span>
            </div>
            <p className="mt-1 font-body text-xs text-light-on-surface-variant">
              Discovered: {gameState.discoveredZones.join(', ')}.
            </p>
          </article>

          <article
            className={`p-3 rounded-xl border-2 ${
              gameState.mistReefUnlocked
                ? 'bg-light-surface-container-low border-light-primary'
                : 'bg-light-surface-dim border-wood-border'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-base">Mist Reef</h2>
              {gameState.mistReefUnlocked ? (
                <CheckCircle2 className="w-5 h-5 text-light-primary" />
              ) : (
                <Lock className="w-4 h-4 text-light-on-surface-variant" />
              )}
            </div>
            <p className="mt-1 font-body text-xs text-light-on-surface-variant">
              {gameState.mistReefUnlocked
                ? 'Your Outrigger Boat is moored at the dock and Mist Reef is charted for expedition!'
                : 'Craft an Outrigger Boat Kit at your Workshop and launch from the Southern Dock.'}
            </p>
            {(hasBoatKit || gameState.boatBuilt) && !gameState.mistReefUnlocked && (
              <button
                type="button"
                onClick={onLaunchBoat}
                className="mt-2 w-full min-h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-xs"
              >
                <Anchor className="w-4 h-4" />
                <span>Launch Boat to Mist Reef</span>
              </button>
            )}
          </article>

          <article className="p-3 rounded-xl bg-light-surface-dim border-2 border-wood-border">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-base">Sunken Spire</h2>
              <Lock className="w-4 h-4 text-light-on-surface-variant" />
            </div>
            <p className="mt-1 font-body text-xs text-light-on-surface-variant">
              Future island destination beyond the outer reefs.
            </p>
          </article>
        </aside>
      </div>
    </ModalShell>
  );
};

/* 5. SKILLS & PROGRESSION MODAL */
export const SkillsModal: React.FC<{
  gameState: GameState;
  onClose: () => void;
  onUpgradeSkill: (key: keyof SkillLevels) => void;
}> = ({ gameState, onClose, onUpgradeSkill }) => {
  const { player, skills, books } = gameState;
  const xpPct = Math.min(100, Math.round((player.xp / player.xpToNext) * 100));

  const skillMeta: { key: keyof SkillLevels; title: string; desc: string }[] = [
    { key: 'gathering', title: 'Gathering', desc: 'Faster wood chopping and stone mining.' },
    { key: 'crafting', title: 'Crafting', desc: 'Sturdier builds & bonus crafting XP.' },
    { key: 'farming', title: 'Farming & Care', desc: 'Higher crop yield and happy animals.' },
    { key: 'combat', title: 'Combat', desc: 'Stronger axe & spear strikes against threats.' },
  ];

  return (
    <ModalShell label="Skills and Progression">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-light-outline-variant pb-2.5">
        <div className="flex items-center gap-3">
          <img
            src="/assets/game/explorer_portrait.png"
            alt="Explorer"
            className="w-12 h-12 rounded-full object-cover border-2 border-wood-border"
          />
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl leading-none">Skills &amp; Progression</h1>
            <p className="font-label text-xs text-light-on-surface-variant">
              Available Skill Points: <strong className="text-light-primary">{player.skillPoints}</strong>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
        >
          <X className="w-4 h-4" />
          <span>Back to Game</span>
        </button>
      </header>

      <div className="p-3 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-gold text-on-gold border-2 border-wood-border font-mono text-sm font-bold tabular-nums">
            LVL {player.level}
          </span>
          <span className="font-title text-sm sm:text-base">Island Survivor</span>
        </div>
        <div className="flex-1 min-w-[160px] h-4 rounded-full bg-light-surface-dim border-2 border-wood-border overflow-hidden">
          <div className="h-full bg-light-primary-container transition-all" style={{ width: `${xpPct}%` }} />
        </div>
        <span className="font-mono text-xs sm:text-sm font-bold tabular-nums">
          {player.xp} / {player.xpToNext} XP
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {skillMeta.map((s) => {
            const tier = skills[s.key];
            const canUpgrade = player.skillPoints > 0 && tier < 5;
            return (
              <article
                key={s.key}
                className="p-3 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-base">{s.title}</h2>
                  <span className="font-label text-xs px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary">
                    Tier {tier}
                  </span>
                </div>
                <p className="font-body text-xs text-light-on-surface-variant">{s.desc}</p>
                <button
                  type="button"
                  disabled={!canUpgrade}
                  onClick={() => onUpgradeSkill(s.key)}
                  className={`w-full min-h-10 rounded-xl border-2 border-b-4 font-label text-xs ${
                    canUpgrade
                      ? 'bg-light-primary-container text-light-on-primary border-wood-border active:translate-y-0.5'
                      : 'bg-light-surface-dim text-light-on-surface-variant border-light-outline-variant cursor-not-allowed'
                  }`}
                >
                  {tier >= 5 ? 'Max Tier' : canUpgrade ? 'Upgrade Skill (1 SP)' : 'Need Skill Point'}
                </button>
              </article>
            );
          })}
        </div>

        <aside className="md:col-span-5 p-3.5 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex flex-col gap-2.5">
          <div className="flex items-center gap-2 border-b border-light-outline-variant pb-2">
            <BookOpen className="w-5 h-5 text-light-secondary" />
            <h2 className="font-headline text-xl">Books &amp; Learning Items</h2>
          </div>
          {books.map((b) => (
            <div
              key={b.id}
              className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                b.discovered
                  ? 'bg-light-surface-container border-wood-border'
                  : 'bg-light-surface-dim border-light-outline-variant'
              }`}
            >
              <div>
                <h3 className="font-title text-sm">{b.title}</h3>
                <p className="font-label text-xs text-light-on-surface-variant">
                  {b.discovered ? `Discovered · ${b.bonusText}` : `Undiscovered · ${b.locationHint}`}
                </p>
              </div>
              {b.discovered ? (
                <CheckCircle2 className="w-5 h-5 text-light-primary shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-light-on-surface-variant shrink-0" />
              )}
            </div>
          ))}
        </aside>
      </div>
    </ModalShell>
  );
};

/* 6. MISSIONS & STORY CLUES MODAL */
export const MissionsModal: React.FC<{
  gameState: GameState;
  onClose: () => void;
}> = ({ gameState, onClose }) => {
  const hasShelterOrFire =
    gameState.structures.some((s) => s.type === 'house') &&
    gameState.structures.some((s) => s.type === 'campfire');

  const tasks = [
    {
      title: 'Build a Shelter & Campfire',
      desc: 'Establish a safe base with a Shelter House and Campfire.',
      done: hasShelterOrFire,
      badge: hasShelterOrFire ? 'Done' : 'In Progress',
    },
    {
      title: 'Harvest Your First Crop',
      desc: 'Plant, water, and harvest food at your base farm plot.',
      done: gameState.stats.cropsHarvested > 0,
      badge: gameState.stats.cropsHarvested > 0 ? 'Done' : 'In Progress',
    },
    {
      title: 'Tame Wild Island Animals',
      desc: 'Offer berries, carrots, or herbs to a wild sheep or rabbit.',
      done: gameState.stats.animalsTamed >= 2,
      badge: `${gameState.stats.animalsTamed}/2`,
    },
    {
      title: 'Prepare & Launch a Boat',
      desc: 'Craft an Outrigger Boat Kit and sail from the Southern Dock.',
      done: gameState.mistReefUnlocked,
      badge: gameState.mistReefUnlocked ? 'Unlocked' : 'Long-Term',
    },
  ];

  return (
    <ModalShell label="Journal and Story Clues">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-light-outline-variant pb-2.5">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-7 h-7 text-light-secondary" />
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl leading-none">Journal &amp; Story Clues</h1>
            <p className="font-label text-xs text-light-on-surface-variant">
              Piece together your lost past while surviving on the island
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
        >
          <X className="w-4 h-4" />
          <span>Back to Game</span>
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-6 flex flex-col gap-2.5">
          <h2 className="font-headline text-xl">Story Clues</h2>
          {gameState.clues.map((clue) =>
            clue.discovered ? (
              <article
                key={clue.id}
                className="p-3 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex flex-col gap-1"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-title text-sm sm:text-base">{clue.title}</h3>
                  <span className="font-label text-xs px-2 py-0.5 rounded-full bg-light-primary-container text-light-on-primary">
                    Clue #{clue.number}
                  </span>
                </div>
                <p className="font-body text-xs text-light-on-surface-variant">{clue.summary}</p>
              </article>
            ) : (
              <article
                key={clue.id}
                className="p-3 rounded-xl bg-light-surface-dim border-2 border-dashed border-light-outline-variant flex items-center justify-between gap-2"
              >
                <div>
                  <h3 className="font-title text-sm text-light-on-surface-variant">Unknown Memory Fragment</h3>
                  <p className="font-label text-xs text-light-on-surface-variant">{clue.locationHint}</p>
                </div>
                <HelpCircle className="w-5 h-5 text-light-on-surface-variant shrink-0" />
              </article>
            )
          )}
        </div>

        <div className="md:col-span-6 flex flex-col gap-2.5">
          <h2 className="font-headline text-xl">Exploration Tasks</h2>
          {tasks.map((task) => (
            <article
              key={task.title}
              className="p-3 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex items-center justify-between gap-2"
            >
              <div>
                <h3 className="font-title text-sm sm:text-base">{task.title}</h3>
                <p className="font-body text-xs text-light-on-surface-variant">{task.desc}</p>
              </div>
              {task.done ? (
                <CheckCircle2 className="w-6 h-6 text-light-primary shrink-0" />
              ) : (
                <span className="shrink-0 font-label text-xs px-2.5 py-1 rounded-full bg-gold text-on-gold border border-wood-border">
                  {task.badge}
                </span>
              )}
            </article>
          ))}
        </div>
      </div>
    </ModalShell>
  );
};

/* 7. PAUSE & SETTINGS MODAL */
export const PauseSettingsModal: React.FC<{
  inActiveGame: boolean;
  lastSavedAt: string | null;
  hasUnsavedChanges: boolean;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onManualSave: () => void;
  onClose: () => void;
  onReturnToMainMenu: () => void;
}> = ({
  inActiveGame,
  lastSavedAt,
  hasUnsavedChanges,
  settings,
  onUpdateSettings,
  onManualSave,
  onClose,
  onReturnToMainMenu,
}) => {
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement | null>(null);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const handleSave = () => {
    onManualSave();
    setSaveToast('Saved locally to device storage!');
  };

  const handleRequestLeave = () => {
    if (hasUnsavedChanges && confirmDialogRef.current) {
      confirmDialogRef.current.showModal();
    } else {
      onReturnToMainMenu();
    }
  };

  return (
    <ModalShell label="Paused and Settings" maxWidth="max-w-4xl">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-light-outline-variant pb-2.5">
        <div className="flex items-center gap-2.5">
          <Settings className="w-7 h-7 text-light-secondary" />
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl leading-none">
              {inActiveGame ? 'Paused & Settings' : 'Game Settings'}
            </h1>
            <p className="font-label text-xs text-light-on-surface-variant">
              Offline-first local storage · No account required
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-4 min-h-11 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{inActiveGame ? 'Resume Game' : 'Back'}</span>
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {inActiveGame && (
          <div className="md:col-span-5 flex flex-col gap-3">
            <div className="p-3.5 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex flex-col gap-2">
              <h2 className="font-headline text-xl">Local Save</h2>
              <p className="font-body text-xs text-light-on-surface-variant">
                {saveToast ||
                  (lastSavedAt
                    ? `Last saved locally at ${lastSavedAt}.`
                    : 'Progress is saved only on this device.')}
              </p>
              <button
                type="button"
                onClick={handleSave}
                className="w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
              >
                <Save className="w-4 h-4" />
                <span>Save Progress Locally</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex flex-col gap-2">
              <h2 className="font-headline text-xl">Exit Session</h2>
              <p className="font-body text-xs text-light-on-surface-variant">
                Return to the title screen. Unsaved changes prompt confirmation.
              </p>
              <button
                type="button"
                onClick={handleRequestLeave}
                className="w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-light-error text-light-on-error border-2 border-wood-border border-b-4 font-label text-sm active:translate-y-0.5"
              >
                <LogOut className="w-4 h-4" />
                <span>Return to Main Menu</span>
              </button>
            </div>
          </div>
        )}

        <div
          className={`${
            inActiveGame ? 'md:col-span-7' : 'md:col-span-12'
          } p-3.5 rounded-xl bg-light-surface-container-low border-2 border-wood-border flex flex-col gap-3`}
        >
          <div className="flex flex-col gap-1.5">
            <span className="font-title text-sm sm:text-base">Difficulty</span>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'normal', 'hard'] as Difficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, difficulty: diff })}
                  className={`min-h-10 rounded-xl border-2 border-wood-border font-label text-sm capitalize ${
                    settings.difficulty === diff
                      ? 'bg-light-primary-container text-light-on-primary'
                      : 'bg-light-surface-container text-light-on-surface'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-light-outline-variant pt-2.5">
            <span className="font-title text-sm sm:text-base">Audio</span>
            <label className="flex items-center justify-between gap-3">
              <span className="font-body text-xs sm:text-sm">Music Volume ({settings.musicVolume}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.musicVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })
                }
                className="w-40 accent-light-primary"
              />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="font-body text-xs sm:text-sm">Sound Effects ({settings.sfxVolume}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.sfxVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                }
                className="w-40 accent-light-primary"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2 border-t border-light-outline-variant pt-2.5">
            <span className="font-title text-sm sm:text-base">Display &amp; Accessibility</span>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="font-body text-xs sm:text-sm">Larger Touch Controls</span>
              <input
                type="checkbox"
                checked={settings.largeControls}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, largeControls: e.target.checked })
                }
                className="w-5 h-5 accent-light-primary"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="font-body text-xs sm:text-sm">High-Contrast Survival Meters</span>
              <input
                type="checkbox"
                checked={settings.highContrastMeters}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, highContrastMeters: e.target.checked })
                }
                className="w-5 h-5 accent-light-primary"
              />
            </label>
          </div>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="mt-1 w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-light-tertiary text-light-on-tertiary border-2 border-wood-border border-b-4 font-label text-sm"
            >
              <Download className="w-4 h-4" />
              <span>Install App for Offline Play</span>
            </button>
          )}
        </div>
      </div>

      <dialog
        ref={confirmDialogRef}
        className="w-full max-w-md p-5 rounded-2xl bg-light-surface-container text-light-on-surface border-4 border-wood-border shadow-2xl m-auto"
      >
        <div className="flex flex-col gap-3">
          <h2 className="font-headline text-2xl text-light-error">Return to Main Menu?</h2>
          <p className="font-body text-sm text-light-on-surface">
            Any progress made since your last local save will be lost.
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => confirmDialogRef.current?.close()}
              className="px-4 min-h-11 rounded-xl bg-light-secondary text-light-on-secondary border-2 border-wood-border border-b-4 font-label text-sm"
            >
              Stay
            </button>
            <button
              type="button"
              onClick={() => {
                confirmDialogRef.current?.close();
                onReturnToMainMenu();
              }}
              className="px-4 min-h-11 rounded-xl bg-light-error text-light-on-error border-2 border-wood-border border-b-4 font-label text-sm"
            >
              Leave
            </button>
          </div>
        </div>
      </dialog>
    </ModalShell>
  );
};

/* 8. DEFEAT & RECOVERY SCREEN */
export const DefeatRecoveryScreen: React.FC<{
  lostSummary: string;
  onRecover: () => void;
}> = ({ lostSummary, onRecover }) => (
  <main className="relative w-full h-full flex items-center justify-center safe-hud overflow-hidden bg-dark-surface">
    <img
      src="/assets/game/biome_night.png"
      alt="Night forest"
      className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
    />
    <div className="absolute inset-0 bg-dark-scrim/80 pointer-events-none" />

    <section
      aria-label="Defeat and Recovery"
      className="relative z-10 w-full max-w-xl rounded-2xl bg-light-surface-container text-light-on-surface border-4 border-wood-border shadow-2xl p-5 flex flex-col gap-4 text-center"
    >
      <header className="flex flex-col items-center gap-2 border-b-2 border-light-outline-variant pb-3">
        <div className="w-14 h-14 rounded-full bg-light-error-container text-light-on-error-container border-2 border-wood-border flex items-center justify-center">
          <HeartCrack className="w-7 h-7" />
        </div>
        <h1 className="font-headline text-3xl text-light-error">You Collapsed</h1>
        <p className="font-body text-xs sm:text-sm text-light-on-surface-variant">
          Exhaustion or island threats overwhelmed you, and you retreated back to your base shelter.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        <div className="p-3 rounded-xl bg-light-error-container border-2 border-wood-border flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-light-on-error-container">
            <MinusCircle className="w-4 h-4" />
            <h2 className="font-title text-sm">Carried Items Lost</h2>
          </div>
          <p className="font-body text-xs text-light-on-error-container">
            {lostSummary || 'A small portion of loose carried resources were dropped.'}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-light-surface-variant border-2 border-wood-border flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-light-primary">
            <ShieldCheck className="w-4 h-4" />
            <h2 className="font-title text-sm">Base &amp; Progress Safe</h2>
          </div>
          <p className="font-body text-xs text-light-on-surface">
            Your built structures, tools, skills, and discovered story clues remain completely intact.
          </p>
        </div>
      </div>

      <footer className="flex justify-center pt-1">
        <button
          type="button"
          onClick={onRecover}
          className="inline-flex items-center justify-center gap-2 px-7 min-h-12 rounded-xl bg-light-primary-container text-light-on-primary border-2 border-wood-border border-b-4 shadow-lg font-label text-base active:translate-y-0.5"
        >
          <Home className="w-5 h-5" />
          <span>Recover at Base</span>
        </button>
      </footer>
    </section>
  </main>
);

/* 9. MILESTONE / UNLOCK BANNER */
export const MilestoneToast: React.FC<{
  banner: MilestoneBanner;
  onDismiss: () => void;
}> = ({ banner, onDismiss }) => (
  <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md pointer-events-auto">
    <div className="rounded-2xl bg-light-surface-container text-light-on-surface border-4 border-gold shadow-2xl p-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-xl bg-gold text-on-gold border-2 border-wood-border flex items-center justify-center shrink-0">
          {banner.kind === 'island' ? (
            <Anchor className="w-5 h-5" />
          ) : banner.kind === 'clue' ? (
            <Compass className="w-5 h-5" />
          ) : (
            <Sparkles className="w-5 h-5" />
          )}
        </div>
        <div>
          <h3 className="font-headline text-lg leading-tight">{banner.title}</h3>
          <p className="font-body text-xs text-light-on-surface-variant">{banner.subtitle}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="px-3 min-h-9 rounded-lg bg-light-primary-container text-light-on-primary font-label text-xs shrink-0"
      >
        OK
      </button>
    </div>
  </div>
);

export type { OverlayId };
