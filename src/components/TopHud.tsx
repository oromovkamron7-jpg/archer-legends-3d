import React from 'react';
import {
  BookMarked,
  Coins,
  Gem,
  Pause,
  Play,
  Shield,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getHeroDef } from '../game/catalog';
import type { HudSnapshot } from '../game/types';

interface TopHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onOpenNotes: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onTogglePause,
  onOpenNotes,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.castleHp / Math.max(1, hud.castleMaxHp)) * 100));
  const hpCritical = hpPct <= 30;
  const hpWarning = hpPct <= 58 && hpPct > 30;
  const activeHero = getHeroDef(hud.inventory.loadout.hero);

  return (
    <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex flex-col items-center px-3 pt-2.5 sm:pt-3">
      <div className="pointer-events-auto w-full max-w-lg rounded-xl bg-[#0c121e]/92 border border-white/12 px-3 py-2 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          {/* Castle Health, Wave, Gold & Diamonds */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-slate-200 mb-1 gap-2">
              <div className="flex items-center gap-1.5 font-medium truncate">
                <Shield
                  className={`w-3.5 h-3.5 shrink-0 ${
                    hpCritical
                      ? 'text-rose-400'
                      : hpWarning
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                />
                <span className="font-mono-num font-semibold text-white">
                  {hud.castleHp}/{hud.castleMaxHp}
                </span>
                <span className="text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="text-amber-300 font-semibold whitespace-nowrap">
                  Wave {hud.wave}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-xs">
                <span className="inline-flex items-center gap-1 text-amber-300 font-mono-num font-bold">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  {hud.gold}
                </span>
                <span className="inline-flex items-center gap-1 text-cyan-300 font-mono-num font-bold">
                  <Gem className="w-3.5 h-3.5 text-cyan-400" />
                  {hud.diamonds}
                </span>
              </div>
            </div>

            {/* Castle HP Bar */}
            <div className="h-2 w-full rounded-full bg-slate-800/95 overflow-hidden">
              <div
                className={`h-full transition-transform duration-150 origin-left ${
                  hpCritical ? 'bg-rose-500' : hpWarning ? 'bg-amber-400' : 'bg-emerald-500'
                }`}
                style={{ transform: `scaleX(${hpPct / 100})` }}
              />
            </div>

            {/* Secondary inline metadata */}
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 gap-2">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-slate-300 truncate">{activeHero.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{hud.enemiesRemaining} left</span>
                {hud.combo >= 3 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num font-semibold text-amber-300">
                      {hud.combo}x
                    </span>
                  </>
                )}
              </div>
              <span className="font-mono-num text-slate-300 shrink-0">
                DMG {hud.arrowDamage} ×{hud.arrowCount}
              </span>
            </div>
          </div>

          {/* Right Functional Controls */}
          <div className="flex items-center gap-0.5 shrink-0 pl-1 border-l border-white/10">
            <button
              type="button"
              onClick={onOpenNotes}
              aria-label="Battle Chronicles & Google Keep"
              title="Battle Chronicles (Google Keep)"
              className="min-h-[44px] min-w-[38px] flex items-center justify-center rounded-lg text-amber-300 hover:bg-white/10 active:bg-white/15 transition-colors"
            >
              <BookMarked className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
              title={muted ? 'Unmute Sound' : 'Mute Sound'}
              className="min-h-[44px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 active:bg-white/15 transition-colors"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={hud.paused ? 'Resume Game' : 'Pause Game'}
              title={hud.paused ? 'Resume' : 'Pause'}
              className="min-h-[44px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 active:bg-white/15 transition-colors"
            >
              {hud.paused ? (
                <Play className="w-4 h-4 text-amber-300" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Boss Health Bar */}
      {hud.bossOverlay && (
        <div className="mt-2 w-full max-w-md rounded-xl bg-[#1a0d12]/92 border border-rose-500/40 px-3 py-2 shadow-lg">
          <div className="flex items-center justify-between text-xs mb-1">
            <div className="flex items-center gap-1.5 font-display font-bold text-rose-200 tracking-wide">
              <Skull className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="truncate">{hud.bossOverlay.name}</span>
            </div>
            <span className="font-mono-num font-semibold text-rose-200">
              {Math.ceil(hud.bossOverlay.hp)} / {hud.bossOverlay.maxHp}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-rose-950 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-600 to-amber-500 transition-transform duration-150 origin-left"
              style={{
                transform: `scaleX(${Math.max(
                  0,
                  Math.min(1, hud.bossOverlay.hp / Math.max(1, hud.bossOverlay.maxHp)),
                )})`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
