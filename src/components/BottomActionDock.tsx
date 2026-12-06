import React from 'react';
import { Flame, ShoppingBag, Snowflake } from 'lucide-react';
import { getUpgradeCost, type HudSnapshot, type SkillId } from '../game/types';

interface BottomActionDockProps {
  hud: HudSnapshot;
  onUseSkill: (id: SkillId) => void;
  onOpenShop: () => void;
}

export const BottomActionDock: React.FC<BottomActionDockProps> = ({
  hud,
  onUseSkill,
  onOpenShop,
}) => {
  const freezeReady = hud.skills.freezeRemaining <= 0.05 && !hud.paused;
  const meteorReady = hud.skills.meteorRemaining <= 0.05 && !hud.paused;

  const powerCost = getUpgradeCost('power', hud.upgrades);
  const multiCost = getUpgradeCost('multishot', hud.upgrades);
  const repairCost = getUpgradeCost('repair', hud.upgrades);
  const turretCost = getUpgradeCost('turrets', hud.upgrades);
  const canAffordAny =
    hud.gold >= powerCost ||
    (multiCost > 0 && hud.gold >= multiCost) ||
    (turretCost > 0 && hud.gold >= turretCost) ||
    (hud.castleHp < hud.castleMaxHp && hud.gold >= repairCost);

  const freezeFill =
    1 - Math.min(1, hud.skills.freezeRemaining / Math.max(1, hud.skills.freezeDuration));
  const meteorFill =
    1 - Math.min(1, hud.skills.meteorRemaining / Math.max(1, hud.skills.meteorDuration));

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 flex justify-center px-3 pb-3 sm:pb-4">
      <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-[#0c121e]/92 border border-white/12 p-1.5 shadow-xl">
        <div className="grid grid-cols-3 gap-1.5">
          {/* Freeze Wave */}
          <button
            type="button"
            onClick={() => onUseSkill('freeze')}
            disabled={!freezeReady}
            className={`relative overflow-hidden min-h-[52px] rounded-xl px-2.5 py-2 flex items-center justify-center gap-2 text-left transition-colors whitespace-nowrap ${
              freezeReady
                ? 'bg-sky-950/90 hover:bg-sky-900/90 active:scale-[0.98] border border-sky-400/50 text-sky-100'
                : 'bg-slate-900/90 border border-white/10 text-slate-400 cursor-not-allowed'
            }`}
          >
            {!freezeReady && (
              <div
                className="absolute inset-0 bg-sky-500/15 origin-left pointer-events-none"
                style={{ transform: `scaleX(${freezeFill})` }}
              />
            )}
            <Snowflake
              className={`w-5 h-5 shrink-0 relative z-10 ${
                freezeReady ? 'text-sky-300' : 'text-slate-500'
              }`}
            />
            <div className="relative z-10 min-w-0 leading-tight">
              <div className="text-xs font-semibold truncate">Freeze</div>
              <div className="text-[11px] font-mono-num text-sky-300/90">
                {freezeReady ? 'Ready' : `${Math.ceil(hud.skills.freezeRemaining)}s`}
              </div>
            </div>
          </button>

          {/* Meteor Rain */}
          <button
            type="button"
            onClick={() => onUseSkill('meteor')}
            disabled={!meteorReady}
            className={`relative overflow-hidden min-h-[52px] rounded-xl px-2.5 py-2 flex items-center justify-center gap-2 text-left transition-colors whitespace-nowrap ${
              meteorReady
                ? 'bg-orange-950/90 hover:bg-orange-900/90 active:scale-[0.98] border border-orange-400/50 text-orange-100'
                : 'bg-slate-900/90 border border-white/10 text-slate-400 cursor-not-allowed'
            }`}
          >
            {!meteorReady && (
              <div
                className="absolute inset-0 bg-orange-500/15 origin-left pointer-events-none"
                style={{ transform: `scaleX(${meteorFill})` }}
              />
            )}
            <Flame
              className={`w-5 h-5 shrink-0 relative z-10 ${
                meteorReady ? 'text-orange-400' : 'text-slate-500'
              }`}
            />
            <div className="relative z-10 min-w-0 leading-tight">
              <div className="text-xs font-semibold truncate">Meteors</div>
              <div className="text-[11px] font-mono-num text-orange-300/90">
                {meteorReady ? 'Ready' : `${Math.ceil(hud.skills.meteorRemaining)}s`}
              </div>
            </div>
          </button>

          {/* Royal Shop / Armory */}
          <button
            type="button"
            onClick={onOpenShop}
            className={`min-h-[52px] rounded-xl px-2.5 py-2 flex items-center justify-center gap-2 text-left transition-colors whitespace-nowrap active:scale-[0.98] ${
              canAffordAny
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold border border-amber-300'
                : 'bg-slate-800/95 hover:bg-slate-700/95 text-slate-100 border border-white/15'
            }`}
          >
            <ShoppingBag className="w-5 h-5 shrink-0" />
            <div className="min-w-0 leading-tight">
              <div className="text-xs font-bold truncate">Shop</div>
              <div
                className={`text-[11px] font-mono-num ${
                  canAffordAny ? 'text-slate-900 font-semibold' : 'text-amber-300'
                }`}
              >
                {hud.gold}g · {hud.diamonds}💎
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
