import React, { useState } from 'react';
import {
  Castle,
  Check,
  Coins,
  Crosshair,
  Crown,
  Flame,
  Gem,
  Hammer,
  Map as MapIcon,
  PlayCircle,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import {
  ARMOR_CATALOG,
  ARROW_CATALOG,
  computeEffectiveArrowDamage,
  HERO_CATALOG,
  WEAPON_CATALOG,
  ZONE_CATALOG,
} from '../game/catalog';
import {
  getArrowCount,
  getUpgradeCost,
  type HudSnapshot,
  type ShopTabId,
  type UpgradeId,
} from '../game/types';

interface UpgradeShopDrawerProps {
  open: boolean;
  hud: HudSnapshot;
  initialTab?: ShopTabId;
  onBuyUpgrade: (id: UpgradeId) => void;
  onBuyOrEquipItem: (
    category: 'hero' | 'weapon' | 'arrow' | 'armor' | 'zone',
    itemId: string,
    currency: 'gold' | 'diamonds',
  ) => void;
  onExchangeDiamonds: () => void;
  onWatchAdForGold: () => void;
  adLoading: boolean;
  adFeedback: { kind: 'success' | 'error'; text: string } | null;
  onClose: () => void;
}

const SHOP_TABS: Array<{ id: ShopTabId; label: string }> = [
  { id: 'castle', label: 'Castle' },
  { id: 'heroes', label: 'Heroes' },
  { id: 'weapons', label: 'Weapons' },
  { id: 'arrows', label: 'Arrows' },
  { id: 'armor', label: 'Armor' },
  { id: 'zones', label: 'Zones' },
];

export const UpgradeShopDrawer: React.FC<UpgradeShopDrawerProps> = ({
  open,
  hud,
  initialTab,
  onBuyUpgrade,
  onBuyOrEquipItem,
  onExchangeDiamonds,
  onWatchAdForGold,
  adLoading,
  adFeedback,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTabId>(
    initialTab || (hud.phase === 'playing' ? 'castle' : 'heroes'),
  );

  React.useEffect(() => {
    if (open) {
      if (initialTab) setActiveTab(initialTab);
      else if (hud.phase !== 'playing' && activeTab === 'castle') setActiveTab('heroes');
    }
  }, [open, initialTab, hud.phase]);

  if (!open) return null;

  const isPlaying = hud.phase === 'playing';
  const powerCost = getUpgradeCost('power', hud.upgrades);
  const multiCost = getUpgradeCost('multishot', hud.upgrades);
  const repairCost = getUpgradeCost('repair', hud.upgrades);
  const turretCost = getUpgradeCost('turrets', hud.upgrades);
  const barricadeCost = getUpgradeCost('barricade', hud.upgrades);

  const nextDamage = computeEffectiveArrowDamage(hud.upgrades.powerLevel + 1, hud.inventory.loadout);
  const isMaxMulti = hud.upgrades.multishotLevel >= 5;
  const nextArrows = getArrowCount(hud.upgrades.multishotLevel + 1);
  const repairHeal = Math.round((hud.castleMaxHp + 45) * 0.44);

  const renderDualBuyControls = (
    category: 'hero' | 'weapon' | 'arrow' | 'armor' | 'zone',
    itemId: string,
    owned: boolean,
    equipped: boolean,
    goldCost: number,
    diamondCost: number,
  ) => {
    if (equipped) {
      return (
        <span className="min-h-[40px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
          <Check className="w-3.5 h-3.5" />
          Equipped
        </span>
      );
    }

    if (owned) {
      return (
        <button
          type="button"
          onClick={() => onBuyOrEquipItem(category, itemId, 'gold')}
          className="min-h-[42px] px-4 rounded-xl bg-white hover:bg-slate-200 text-slate-950 text-xs font-bold shrink-0 whitespace-nowrap active:scale-[0.97] transition-all"
        >
          Equip
        </button>
      );
    }

    const canGold = hud.gold >= goldCost;
    const canDiamond = hud.diamonds >= diamondCost;

    return (
      <div className="flex items-center gap-1.5 shrink-0">
        {isPlaying && (
          <button
            type="button"
            onClick={() => onBuyOrEquipItem(category, itemId, 'gold')}
            disabled={!canGold}
            className={`min-h-[42px] px-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
              canGold
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 active:scale-[0.97]'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span className="font-mono-num">{goldCost}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onBuyOrEquipItem(category, itemId, 'diamonds')}
          disabled={!canDiamond}
          className={`min-h-[42px] px-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
            canDiamond
              ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 active:scale-[0.97]'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Gem className="w-3.5 h-3.5" />
          <span className="font-mono-num">{diamondCost}</span>
        </button>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 px-2.5 pb-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86dvh] flex flex-col rounded-2xl bg-[#0f1623] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Gold & Diamonds Balances */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-white tracking-wide">
              Royal Armory & Market
            </h2>
            <div className="mt-0.5 flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 text-amber-300 font-mono-num font-bold">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                {hud.gold} Gold
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-cyan-300 font-mono-num font-bold">
                <Gem className="w-3.5 h-3.5 text-cyan-400" />
                {hud.diamonds} Diamonds
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Royal Shop"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/12 text-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Category Tabs */}
        <div className="px-3 pt-2.5 pb-2 border-b border-white/10 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1 min-w-max">
            {SHOP_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Tab Content */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {/* AdsGram Rewarded Video Bar */}
          <div className="rounded-xl bg-[#142034] border border-emerald-400/30 p-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
                  <PlayCircle className="w-5 h-5 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    Free Battle Gold
                  </div>
                  <div className="text-xs text-emerald-300 font-mono-num">
                    Watch short video · +100 Gold
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onWatchAdForGold}
                disabled={adLoading}
                className="min-h-[42px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap active:scale-[0.97] transition-all"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>{adLoading ? 'Loading Ad...' : 'Watch Ad (+100 Gold)'}</span>
              </button>
            </div>
            {adFeedback && (
              <div
                className={`rounded-lg px-2.5 py-1.5 text-xs ${
                  adFeedback.kind === 'success'
                    ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/30'
                    : 'bg-rose-950/80 text-rose-200 border border-rose-500/30'
                }`}
              >
                {adFeedback.text}
              </div>
            )}
          </div>

          {activeTab === 'castle' && (
            <>
              {!isPlaying && (
                <div className="rounded-xl bg-amber-950/60 border border-amber-500/30 p-3 text-xs text-amber-200">
                  Start a battle to fortify the castle wall, upgrade multi-shot, and build watchtower
                  auto-ballistas. Browse Heroes, Weapons, Arrows, Armor, and Zones anytime!
                </div>
              )}

              {/* Diamond to Gold Exchange */}
              {isPlaying && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#142336] border border-cyan-400/25 p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center shrink-0">
                      <Gem className="w-5 h-5 text-cyan-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">War Chest Exchange</div>
                      <div className="text-xs text-cyan-200 font-mono-num">
                        Convert 3 Diamonds → +160 Gold
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onExchangeDiamonds}
                    disabled={hud.diamonds < 3}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap ${
                      hud.diamonds >= 3
                        ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Gem className="w-3.5 h-3.5" />
                    <span className="font-mono-num">3</span>
                  </button>
                </div>
              )}

              {/* Arrow Power */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Arrow Power · Lv {hud.upgrades.powerLevel}
                    </div>
                    <div className="text-xs text-slate-300 font-mono-num">
                      {hud.arrowDamage} → {nextDamage} DMG per shot
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onBuyUpgrade('power')}
                  disabled={!isPlaying || hud.gold < powerCost}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                    isPlaying && hud.gold >= powerCost
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span className="font-mono-num">{powerCost}g</span>
                </button>
              </div>

              {/* Multi-Shot */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0">
                    <Crosshair className="w-5 h-5 text-sky-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Multi-Shot · Lv {hud.upgrades.multishotLevel}/5
                    </div>
                    <div className="text-xs text-slate-300 font-mono-num">
                      {isMaxMulti
                        ? `Max volley (${hud.arrowCount} arrows)`
                        : `${hud.arrowCount} → ${nextArrows} arrows per volley`}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onBuyUpgrade('multishot')}
                  disabled={!isPlaying || isMaxMulti || hud.gold < multiCost}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                    isPlaying && !isMaxMulti && hud.gold >= multiCost
                      ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isMaxMulti ? (
                    <span>MAX</span>
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" />
                      <span className="font-mono-num">{multiCost}g</span>
                    </>
                  )}
                </button>
              </div>

              {/* Watchtower Auto-Ballistas */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center shrink-0">
                    <Castle className="w-5 h-5 text-indigo-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Tower Auto-Ballistas · Lv {hud.upgrades.turretLevel}/4
                    </div>
                    <div className="text-xs text-slate-300">
                      {hud.upgrades.turretLevel === 0
                        ? 'Build left tower auto-firing crossbow turret'
                        : hud.upgrades.turretLevel === 1
                          ? 'Unlock 2nd watchtower turret & higher DMG'
                          : hud.upgrades.turretLevel >= 4
                            ? 'Both watchtowers firing at max cadence'
                            : 'Boost twin-tower fire rate & bolt damage'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onBuyUpgrade('turrets')}
                  disabled={!isPlaying || hud.upgrades.turretLevel >= 4 || hud.gold < turretCost}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                    isPlaying && hud.upgrades.turretLevel < 4 && hud.gold >= turretCost
                      ? 'bg-indigo-400 hover:bg-indigo-300 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {hud.upgrades.turretLevel >= 4 ? (
                    <span>MAX</span>
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" />
                      <span className="font-mono-num">{turretCost}g</span>
                    </>
                  )}
                </button>
              </div>

              {/* Iron Gate Spikes & Wall Armor */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-500/20 border border-slate-400/30 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 text-slate-200" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Spiked Gate Barricade · Lv {hud.upgrades.barricadeLevel}/5
                    </div>
                    <div className="text-xs text-slate-300">
                      Reduces gate damage, +35 Max HP & reflects melee spikes
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onBuyUpgrade('barricade')}
                  disabled={!isPlaying || hud.upgrades.barricadeLevel >= 5 || hud.gold < barricadeCost}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                    isPlaying && hud.upgrades.barricadeLevel < 5 && hud.gold >= barricadeCost
                      ? 'bg-slate-200 hover:bg-white text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {hud.upgrades.barricadeLevel >= 5 ? (
                    <span>MAX</span>
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" />
                      <span className="font-mono-num">{barricadeCost}g</span>
                    </>
                  )}
                </button>
              </div>

              {/* Castle Repair */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                    <Hammer className="w-5 h-5 text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Castle Repair & Fortify</div>
                    <div className="text-xs text-slate-300 font-mono-num">
                      +{repairHeal} HP & +45 Max HP ({hud.castleHp}/{hud.castleMaxHp})
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onBuyUpgrade('repair')}
                  disabled={!isPlaying || hud.gold < repairCost}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                    isPlaying && hud.gold >= repairCost
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span className="font-mono-num">{repairCost}g</span>
                </button>
              </div>
            </>
          )}

          {activeTab === 'heroes' &&
            HERO_CATALOG.map((hero) => {
              const owned = hud.inventory.unlockedHeroes.includes(hero.id);
              const equipped = hud.inventory.loadout.hero === hero.id;
              return (
                <div
                  key={hero.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border border-white/15 flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: `${hero.accentHex}22` }}
                    >
                      <Crown className="w-5 h-5" style={{ color: hero.accentHex }} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">
                        {hero.name} · <span className="text-xs text-slate-400">{hero.role}</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-snug mt-0.5">
                        {hero.description}
                      </p>
                      <div className="mt-1 text-[11px] font-mono-num text-slate-400">
                        DMG ×{hero.damageMult.toFixed(2)} · Crit {Math.round(hero.critChance * 100)}%
                      </div>
                    </div>
                  </div>
                  {renderDualBuyControls(
                    'hero',
                    hero.id,
                    owned,
                    equipped,
                    hero.goldCost,
                    hero.diamondCost,
                  )}
                </div>
              );
            })}

          {activeTab === 'weapons' &&
            WEAPON_CATALOG.map((weapon) => {
              const owned = hud.inventory.unlockedWeapons.includes(weapon.id);
              const equipped = hud.inventory.loadout.weapon === weapon.id;
              return (
                <div
                  key={weapon.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5">
                      <Swords className="w-5 h-5 text-amber-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">
                        {weapon.name} ·{' '}
                        <span className="text-xs text-slate-400">
                          {weapon.kind === 'crossbow' ? 'Crossbow' : 'Bow'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-snug mt-0.5">
                        {weapon.description}
                      </p>
                    </div>
                  </div>
                  {renderDualBuyControls(
                    'weapon',
                    weapon.id,
                    owned,
                    equipped,
                    weapon.goldCost,
                    weapon.diamondCost,
                  )}
                </div>
              );
            })}

          {activeTab === 'arrows' &&
            ARROW_CATALOG.map((arrow) => {
              const owned = hud.inventory.unlockedArrows.includes(arrow.id);
              const equipped = hud.inventory.loadout.arrow === arrow.id;
              return (
                <div
                  key={arrow.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border border-white/15 flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: `${arrow.accentHex}22` }}
                    >
                      {arrow.id === 'lightning' ? (
                        <Zap className="w-5 h-5" style={{ color: arrow.accentHex }} />
                      ) : arrow.id === 'fire' ? (
                        <Flame className="w-5 h-5" style={{ color: arrow.accentHex }} />
                      ) : (
                        <Sparkles className="w-5 h-5" style={{ color: arrow.accentHex }} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{arrow.name}</div>
                      <p className="text-xs text-slate-300 leading-snug mt-0.5">
                        {arrow.description}
                      </p>
                      <div className="mt-1 text-[11px] font-mono-num text-slate-400">
                        Power ×{arrow.damageMult.toFixed(2)}
                      </div>
                    </div>
                  </div>
                  {renderDualBuyControls(
                    'arrow',
                    arrow.id,
                    owned,
                    equipped,
                    arrow.goldCost,
                    arrow.diamondCost,
                  )}
                </div>
              );
            })}

          {activeTab === 'armor' &&
            ARMOR_CATALOG.map((armor) => {
              const owned = hud.inventory.unlockedArmor.includes(armor.id);
              const equipped = hud.inventory.loadout.armor === armor.id;
              return (
                <div
                  key={armor.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-500/20 border border-white/15 flex items-center justify-center shrink-0 mt-0.5">
                      <Shield className="w-5 h-5 text-amber-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{armor.name}</div>
                      <p className="text-xs text-slate-300 leading-snug mt-0.5">
                        {armor.description}
                      </p>
                    </div>
                  </div>
                  {renderDualBuyControls(
                    'armor',
                    armor.id,
                    owned,
                    equipped,
                    armor.goldCost,
                    armor.diamondCost,
                  )}
                </div>
              );
            })}

          {activeTab === 'zones' &&
            ZONE_CATALOG.map((zone) => {
              const owned = hud.inventory.unlockedZones.includes(zone.id);
              const equipped = hud.inventory.loadout.zone === zone.id;
              return (
                <div
                  key={zone.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#162033] border border-white/10 p-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border border-white/15 flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: `${zone.accentHex}22` }}
                    >
                      <MapIcon className="w-5 h-5" style={{ color: zone.accentHex }} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{zone.name}</div>
                      <p className="text-xs text-slate-300 leading-snug mt-0.5">
                        {zone.description}
                      </p>
                    </div>
                  </div>
                  {renderDualBuyControls(
                    'zone',
                    zone.id,
                    owned,
                    equipped,
                    zone.goldCost,
                    zone.diamondCost,
                  )}
                </div>
              );
            })}
        </div>

        {/* Footer CTA */}
        <div className="px-4 py-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] rounded-xl bg-white text-slate-950 font-semibold text-sm hover:bg-slate-100 active:scale-[0.99] transition-all"
          >
            {isPlaying ? 'Back to Battle' : 'Done Customizing'}
          </button>
        </div>
      </div>
    </div>
  );
};
