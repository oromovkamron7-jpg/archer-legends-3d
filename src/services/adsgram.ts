export const ADSGRAM_BLOCK_ID = '63856';

export interface AdsgramShowResult {
  done: boolean;
  description: string;
  state: 'load' | 'render' | 'playing' | 'destroy';
  error: boolean;
}

export interface AdsgramAdController {
  show: () => Promise<AdsgramShowResult>;
  destroy?: () => void;
}

interface AdsgramGlobal {
  init: (config: { blockId: string; debug?: boolean }) => AdsgramAdController;
}

declare global {
  interface Window {
    Adsgram?: AdsgramGlobal;
  }
}

let adController: AdsgramAdController | null = null;

export function getAdsgramController(): AdsgramAdController | null {
  if (typeof window === 'undefined' || !window.Adsgram?.init) {
    return null;
  }
  if (!adController) {
    adController = window.Adsgram.init({ blockId: ADSGRAM_BLOCK_ID });
  }
  return adController;
}

export function showAdsgramRewardedAd(): Promise<AdsgramShowResult> {
  const controller = getAdsgramController();
  if (!controller) {
    return Promise.reject(
      new Error('AdsGram is unavailable right now. Open the game inside Telegram to watch ads.'),
    );
  }
  return controller.show();
}

export function formatAdsgramError(err: unknown): string {
  if (err && typeof err === 'object') {
    const maybeResult = err as Partial<AdsgramShowResult> & { message?: string };
    if (maybeResult.description && typeof maybeResult.description === 'string') {
      return maybeResult.description;
    }
    if (maybeResult.message && typeof maybeResult.message === 'string') {
      return maybeResult.message;
    }
  }
  return 'Ad could not be completed. Please try again in a moment.';
}
