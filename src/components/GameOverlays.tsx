import React from 'react';
import {
  BookMarked,
  Gem,
  Play,
  PlayCircle,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Swords,
  Trophy,
} from 'lucide-react';
import { getArrowDef, getHeroDef, getWeaponDef, getZoneDef } from '../game/catalog';
import type { FloatingTextEvent, HudSnapshot } from '../game/types';

interface GameOverlaysProps {
  hud: HudSnapshot;
  floatingTexts: FloatingTextEvent[];
  onStart: () => void;
  onResume: () => void;
  onOpenShop: () => void;
  onOpenNotes: () => void;
  onWatchAdRevive: () => void;
  adLoading: boolean;
  adFeedback: { kind: 'success' | 'error'; text: string } | null;
}

export const GameOverlays: React.FC<GameOverlaysProps> = ({
  hud,
  floatingTexts,
  onStart,
  onResume,
  onOpenShop,
  onOpenNotes,
  onWatchAdRevive,
  adLoading,
  adFeedback,
}) => {
  const hero = getHeroDef(hud.inventory.loadout.hero);
  const weapon = getWeaponDef(hud.inventory.loadout.weapon);
  const arrow = getArrowDef(hud.inventory.loadout.arrow);
  const zone = getZoneDef(hud.inventory.loadout.zone);

  return (
    <>
      {/* 3D-Projected Enemy Health Bars & Floating Combat Text */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {hud.enemyBars.map((bar) => {
            const pct = Math.max(0, Math.min(100, (bar.hp / Math.max(1, bar.maxHp)) * 100));
            const width = bar.type === 'boss' ? 84 : bar.type === 'knight' || bar.type === 'orc' ? 54 : 42;
            return (
              <div
                key={bar.id}
                className="absolute -translate-x-1/2 -translate-y-full"
                style={{
                  left: `${bar.screenX}px`,
                  top: `${bar.screenY}px`,
                  width: `${width}px`,
                }}
              >
                <div className="h-1.5 w-full rounded-full bg-slate-950/90 border border-white/20 overflow-hidden">
                  <div
                    className={`h-full origin-left ${
                      bar.frozen
                        ? 'bg-sky-400'
                        : bar.burning
                          ? 'bg-orange-500'
                          : bar.type === 'boss'
                            ? 'bg-rose-500'
                            : bar.type === 'wyvern'
                              ? 'bg-purple-400'
                              : bar.type === 'knight' || bar.type === 'orc'
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                    }`}
                    style={{ transform: `scaleX(${pct / 100})` }}
                  />
                </div>
              </div>
            );
          })}

          {floatingTexts.map((ft) => {
            const colorClass =
              ft.kind === 'crit'
                ? 'text-amber-300 text-base font-extrabold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
                : ft.kind === 'diamond'
                  ? 'text-cyan-300 text-base font-extrabold drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]'
                  : ft.kind === 'lightning'
                    ? 'text-purple-300 text-sm font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
                    : ft.kind === 'gold'
                      ? 'text-yellow-300 text-sm font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
                      : ft.kind === 'skill'
                        ? 'text-sky-200 text-base font-display font-bold tracking-wider drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]'
                        : ft.kind === 'heal'
                          ? 'text-emerald-300 text-sm font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
                          : ft.kind === 'gate'
                            ? 'text-rose-400 text-base font-extrabold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
                            : 'text-white text-xs font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]';
            return (
              <div
                key={ft.id}
                className={`absolute font-mono-num whitespace-nowrap animate-float-up ${colorClass}`}
                style={{ left: `${ft.screenX}px`, top: `${ft.screenY}px` }}
              >
                {ft.text}
              </div>
            );
          })}
        </div>
      )}

      {/* Wave Announcement Banner */}
      {hud.phase === 'playing' && !hud.paused && hud.waveBanner && (
        <div className="pointer-events-none fixed top-24 left-0 right-0 z-20 flex justify-center px-4">
          <div
            className={`rounded-xl px-5 py-2.5 text-center border shadow-xl ${
              hud.waveBanner.isBossWave
                ? 'bg-[#250e15]/92 border-rose-500/50 text-rose-100'
                : 'bg-[#0e1626]/90 border-amber-400/35 text-amber-100'
            }`}
          >
            <div className="font-display text-lg sm:text-xl font-bold tracking-wide">
              Wave {hud.waveBanner.wave}
            </div>
            <div className="text-xs font-medium text-slate-200">{hud.waveBanner.title}</div>
          </div>
        </div>
      )}

      {/* Title Screen Overlay over live animated 3D castle scene */}
      {hud.phase === 'title' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-between px-5 py-8 sm:py-10 bg-gradient-to-b from-[#090e18]/75 via-transparent to-[#090e18]/92">
          <div className="text-center max-w-md pt-2">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-white tracking-wider drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] [text-wrap:balance]">
              ARCHER LEGENDS 3D
            </h1>
            <p className="mt-2 text-sm text-slate-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {zone.name} · {hero.name} · {weapon.name}
            </p>
          </div>

          <div className="w-full max-w-sm space-y-2.5 pb-1">
            {/* Active Loadout & Records */}
            <div className="rounded-2xl bg-[#0c121e]/92 border border-white/15 p-3.5 space-y-2 shadow-2xl">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
                  <Trophy className="w-4 h-4" />
                  Best Wave {hud.bestWave}
                </span>
                <span className="inline-flex items-center gap-1 font-mono-num font-bold text-cyan-300">
                  <Gem className="w-3.5 h-3.5 text-cyan-400" />
                  {hud.diamonds} Diamonds
                </span>
              </div>
              <div className="h-px bg-white/10" />
              <div className="text-xs text-slate-300 leading-relaxed">
                Armed with <span className="text-white font-semibold">{arrow.name}</span>. Tap or
                drag anywhere to unleash 3D arrow volleys against goblins, orcs, knights, skeleton
                mages, flying wyverns, and siege bosses.
              </div>
            </div>

            <button
              type="button"
              onClick={onStart}
              className="w-full min-h-[54px] rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-extrabold text-base tracking-wider shadow-xl inline-flex items-center justify-center gap-2.5 transition-all"
            >
              <Swords className="w-5 h-5" />
              <span>Start Defense</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenShop}
                className="min-h-[46px] rounded-xl bg-[#142034]/95 hover:bg-[#1b2b45] border border-amber-400/35 text-amber-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4 text-amber-400" />
                <span>Heroes & Shop</span>
              </button>

              <button
                type="button"
                onClick={onOpenNotes}
                className="min-h-[46px] rounded-xl bg-[#0c121e]/92 hover:bg-[#162033] border border-white/15 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <BookMarked className="w-4 h-4 text-amber-400" />
                <span>Keep Notes</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud.phase === 'playing' && hud.paused && (
        <div className="fixed inset-0 z-25 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-xs rounded-2xl bg-[#0f1623] border border-white/15 p-5 text-center space-y-4 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
            <p className="text-xs text-slate-400 font-mono-num">
              Wave {hud.wave} · {hud.gold}g · {hud.diamonds} 💎
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>Resume Defense</span>
              </button>
              <button
                type="button"
                onClick={onOpenShop}
                className="w-full min-h-[44px] rounded-xl bg-[#162033] hover:bg-[#1e2c45] border border-white/15 text-amber-200 font-medium text-sm inline-flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Open Royal Shop</span>
              </button>
              <button
                type="button"
                onClick={onStart}
                className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-medium text-sm inline-flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Run</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over / Restart Screen */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0f1623] border border-rose-500/35 p-6 text-center space-y-5 shadow-2xl">
            <div className="space-y-1.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6 text-rose-400" />
              </div>
              <h2 className="font-display text-3xl font-extrabold text-white tracking-wide">
                Castle Fallen
              </h2>
              <p className="text-xs text-slate-400">
                The gate was breached on Wave {hud.wave} · {zone.name}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-left">
              <div className="rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">Wave Reached</div>
                <div className="font-mono-num text-xl font-bold text-amber-300">{hud.wave}</div>
              </div>
              <div className="rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">Final Score</div>
                <div className="font-mono-num text-xl font-bold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">Enemies Slain</div>
                <div className="font-mono-num text-lg font-semibold text-slate-100 inline-flex items-center gap-1.5">
                  <Skull className="w-4 h-4 text-rose-400" />
                  {hud.kills}
                </div>
              </div>
              <div className="rounded-xl bg-[#162033] border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">Diamonds Vault</div>
                <div className="font-mono-num text-lg font-semibold text-cyan-300 inline-flex items-center gap-1.5">
                  <Gem className="w-4 h-4 text-cyan-400" />
                  {hud.diamonds}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onWatchAdRevive}
                disabled={adLoading}
                className="w-full min-h-[52px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 active:scale-[0.98] text-slate-950 font-bold text-sm tracking-wide inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap px-3"
              >
                <PlayCircle className="w-5 h-5 shrink-0" />
                <span>
                  {adLoading ? 'Loading Rewarded Ad...' : 'Watch Ad (+100 Gold / Revive)'}
                </span>
              </button>

              {adFeedback && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs text-left ${
                    adFeedback.kind === 'success'
                      ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/35'
                      : 'bg-rose-950/80 text-rose-200 border border-rose-500/35'
                  }`}
                >
                  {adFeedback.text}
                </div>
              )}

              <button
                type="button"
                onClick={onStart}
                className="w-full min-h-[50px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-extrabold text-base tracking-wide inline-flex items-center justify-center gap-2 transition-all"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Defend Again</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="min-h-[46px] rounded-xl bg-[#162033] hover:bg-[#1e2c45] border border-amber-400/30 text-amber-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <ShoppingBag className="w-4 h-4 text-amber-400" />
                  <span>Royal Shop</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenNotes}
                  className="min-h-[46px] rounded-xl bg-[#162033] hover:bg-[#1e2c45] border border-white/15 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <BookMarked className="w-4 h-4 text-amber-400" />
                  <span>Save to Keep</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
