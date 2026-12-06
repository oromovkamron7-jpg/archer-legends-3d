import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomActionDock } from './components/BottomActionDock';
import { GameOverlays } from './components/GameOverlays';
import { KeepNotesDrawer } from './components/KeepNotesDrawer';
import { TopHud } from './components/TopHud';
import { UpgradeShopDrawer } from './components/UpgradeShopDrawer';
import { DEFAULT_INVENTORY } from './game/catalog';
import { ArcherGameEngine } from './game/engine';
import type { FloatingTextEvent, HudSnapshot, ShopTabId, SkillId, UpgradeId } from './game/types';
import {
  formatAdsgramError,
  getAdsgramController,
  showAdsgramRewardedAd,
} from './services/adsgram';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  paused: false,
  wave: 1,
  waveProgress: 0,
  enemiesRemaining: 0,
  gold: 110,
  diamonds: DEFAULT_INVENTORY.diamonds,
  score: 0,
  bestWave: 1,
  bestScore: 0,
  kills: 0,
  castleHp: 240,
  castleMaxHp: 240,
  upgrades: {
    powerLevel: 1,
    multishotLevel: 1,
    repairCount: 0,
    turretLevel: 0,
    barricadeLevel: 0,
  },
  inventory: DEFAULT_INVENTORY,
  skills: {
    freezeRemaining: 0,
    freezeDuration: 14,
    freezeActiveRemaining: 0,
    meteorRemaining: 0,
    meteorDuration: 18,
  },
  bossOverlay: null,
  enemyBars: [],
  waveBanner: null,
  arrowDamage: 28,
  arrowCount: 1,
  combo: 0,
  hapticsEnabled: true,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ArcherGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [floatingTexts, setFloatingTexts] = useState<FloatingTextEvent[]>([]);
  const [muted, setMuted] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopInitialTab, setShopInitialTab] = useState<ShopTabId | undefined>(undefined);
  const [notesOpen, setNotesOpen] = useState(false);
  const [manualPause, setManualPause] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [adLoading, setAdLoading] = useState(false);
  const [adFeedback, setAdFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Telegram Mini App integration (safe no-op outside Telegram)
  useEffect(() => {
    const tg = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            ready?: () => void;
            expand?: () => void;
            setHeaderColor?: (hex: string) => void;
            setBackgroundColor?: (hex: string) => void;
          };
        };
      }
    ).Telegram?.WebApp;

    if (tg) {
      tg.ready?.();
      tg.expand?.();
      tg.setHeaderColor?.('#0b0f17');
      tg.setBackgroundColor?.('#0b0f17');
    }

    // Pre-initialize AdsGram controller with Block ID "63856" when script is ready
    getAdsgramController();
  }, []);

  // Mount Three.js engine once in isolated ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new ArcherGameEngine(container, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onFloatingText: (evt) => {
        setFloatingTexts((prev) => [...prev.slice(-15), evt]);
        window.setTimeout(() => {
          setFloatingTexts((prev) => prev.filter((item) => item.id !== evt.id));
        }, 860);
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (hud.phase === 'playing') {
      engine.setPaused(manualPause || shopOpen || notesOpen);
    }
  }, [manualPause, shopOpen, notesOpen, hud.phase]);

  const handleStart = useCallback(() => {
    setShopOpen(false);
    setNotesOpen(false);
    setManualPause(false);
    setFloatingTexts([]);
    engineRef.current?.startGame();
  }, []);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setMuted(engine.toggleMute());
  }, []);

  const handleTogglePause = useCallback(() => {
    setShopOpen(false);
    setNotesOpen(false);
    setManualPause((prev) => !prev);
  }, []);

  const handleResume = useCallback(() => {
    setManualPause(false);
    setShopOpen(false);
    setNotesOpen(false);
  }, []);

  const handleOpenShop = useCallback((tab?: ShopTabId) => {
    setNotesOpen(false);
    setShopInitialTab(tab);
    setShopOpen(true);
  }, []);

  const handleBuyUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.buyUpgrade(id);
  }, []);

  const handleBuyOrEquipItem = useCallback(
    (
      category: 'hero' | 'weapon' | 'arrow' | 'armor' | 'zone',
      itemId: string,
      currency: 'gold' | 'diamonds',
    ) => {
      engineRef.current?.purchaseOrEquipItem(category, itemId, currency);
    },
    [],
  );

  const handleExchangeDiamonds = useCallback(() => {
    engineRef.current?.exchangeDiamondsForGold();
  }, []);

  const handleWatchAdForGold = useCallback(() => {
    if (adLoading) return;
    setAdLoading(true);
    setAdFeedback(null);

    showAdsgramRewardedAd()
      .then((result) => {
        if (result && !result.error) {
          engineRef.current?.grantAdGoldReward(100);
          setAdFeedback({ kind: 'success', text: 'Reward claimed: +100 Gold added!' });
        } else {
          setAdFeedback({
            kind: 'error',
            text: result?.description || 'Ad did not complete. No reward granted.',
          });
        }
      })
      .catch((err: unknown) => {
        setAdFeedback({ kind: 'error', text: formatAdsgramError(err) });
      })
      .finally(() => {
        setAdLoading(false);
      });
  }, [adLoading]);

  const handleWatchAdRevive = useCallback(() => {
    if (adLoading) return;
    setAdLoading(true);
    setAdFeedback(null);

    showAdsgramRewardedAd()
      .then((result) => {
        if (result && !result.error) {
          setShopOpen(false);
          setNotesOpen(false);
          setManualPause(false);
          engineRef.current?.reviveCastleFromAd(100);
        } else {
          setAdFeedback({
            kind: 'error',
            text: result?.description || 'Ad did not complete. Castle was not revived.',
          });
        }
      })
      .catch((err: unknown) => {
        setAdFeedback({ kind: 'error', text: formatAdsgramError(err) });
      })
      .finally(() => {
        setAdLoading(false);
      });
  }, [adLoading]);

  const handleUseSkill = useCallback((id: SkillId) => {
    engineRef.current?.triggerSkill(id);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === '1') {
        engineRef.current?.triggerSkill('freeze');
      } else if (e.key === '2') {
        engineRef.current?.triggerSkill('meteor');
      } else if (e.key === 'u' || e.key === 'U') {
        setNotesOpen(false);
        setShopOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (shopOpen) setShopOpen(false);
        else if (notesOpen) setNotesOpen(false);
        else if (hud.phase === 'playing') setManualPause((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, shopOpen, notesOpen]);

  const effectiveHudForOverlays: HudSnapshot = {
    ...hud,
    paused: hud.paused && !shopOpen && !notesOpen,
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b0f17] select-none">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="Archer Legends 3D Battlefield"
      />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f17]/95 p-6 text-center">
          <div className="max-w-xs space-y-2">
            <h2 className="font-display text-xl font-bold text-white">Restoring 3D View</h2>
            <p className="text-xs text-slate-400">
              Graphics context was interrupted. Waiting for WebGL recovery.
            </p>
          </div>
        </div>
      )}

      {hud.phase === 'playing' && (
        <>
          <TopHud
            hud={hud}
            muted={muted}
            onToggleMute={handleToggleMute}
            onTogglePause={handleTogglePause}
            onOpenNotes={() => {
              setShopOpen(false);
              setNotesOpen(true);
            }}
          />

          <BottomActionDock
            hud={hud}
            onUseSkill={handleUseSkill}
            onOpenShop={() => handleOpenShop('castle')}
          />
        </>
      )}

      <GameOverlays
        hud={effectiveHudForOverlays}
        floatingTexts={floatingTexts}
        onStart={() => {
          setAdFeedback(null);
          handleStart();
        }}
        onResume={handleResume}
        onOpenShop={() => {
          setAdFeedback(null);
          handleOpenShop(hud.phase === 'playing' ? 'castle' : 'heroes');
        }}
        onOpenNotes={() => {
          setShopOpen(false);
          setNotesOpen(true);
        }}
        onWatchAdRevive={handleWatchAdRevive}
        adLoading={adLoading}
        adFeedback={adFeedback}
      />

      <UpgradeShopDrawer
        open={shopOpen}
        hud={hud}
        initialTab={shopInitialTab}
        onBuyUpgrade={handleBuyUpgrade}
        onBuyOrEquipItem={handleBuyOrEquipItem}
        onExchangeDiamonds={handleExchangeDiamonds}
        onWatchAdForGold={handleWatchAdForGold}
        adLoading={adLoading}
        adFeedback={adFeedback}
        onClose={() => {
          setAdFeedback(null);
          setShopOpen(false);
        }}
      />

      <KeepNotesDrawer
        open={notesOpen}
        hud={hud}
        onClose={() => setNotesOpen(false)}
      />
    </main>
  );
}
