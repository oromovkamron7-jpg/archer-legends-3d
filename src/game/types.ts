export type GamePhase = 'title' | 'playing' | 'gameover';

export type EnemyType = 'goblin' | 'orc' | 'knight' | 'skeleton' | 'wyvern' | 'boss';

export type HeroId = 'ranger' | 'fire_mage' | 'frost_archer' | 'crossbowman' | 'elven_sniper';

export type WeaponId = 'recurve_bow' | 'sun_warbow' | 'siege_crossbow' | 'dragon_repeater';

export type ArrowTypeId = 'gold' | 'fire' | 'frost' | 'lightning' | 'diamond';

export type ArmorId = 'tunic' | 'shadow_cloak' | 'paladin_plate' | 'dragonlord';

export type ZoneId = 'twilight_valley' | 'frozen_citadel' | 'volcanic_badlands' | 'mystic_grove';

export type UpgradeId = 'power' | 'multishot' | 'repair' | 'turrets' | 'barricade';

export type SkillId = 'freeze' | 'meteor';

export type ShopTabId = 'castle' | 'heroes' | 'weapons' | 'arrows' | 'armor' | 'zones';

export interface UpgradeState {
  powerLevel: number;
  multishotLevel: number;
  repairCount: number;
  turretLevel: number;
  barricadeLevel: number;
}

export interface PlayerLoadout {
  hero: HeroId;
  weapon: WeaponId;
  arrow: ArrowTypeId;
  armor: ArmorId;
  zone: ZoneId;
}

export interface PlayerInventory {
  diamonds: number;
  unlockedHeroes: HeroId[];
  unlockedWeapons: WeaponId[];
  unlockedArrows: ArrowTypeId[];
  unlockedArmor: ArmorId[];
  unlockedZones: ZoneId[];
  loadout: PlayerLoadout;
}

export interface SkillCooldowns {
  freezeRemaining: number;
  freezeDuration: number;
  freezeActiveRemaining: number;
  meteorRemaining: number;
  meteorDuration: number;
}

export interface EnemyHealthOverlay {
  id: number;
  type: EnemyType;
  label: string;
  hp: number;
  maxHp: number;
  screenX: number;
  screenY: number;
  frozen: boolean;
  burning: boolean;
}

export interface FloatingTextEvent {
  id: number;
  text: string;
  screenX: number;
  screenY: number;
  kind: 'damage' | 'crit' | 'gold' | 'diamond' | 'skill' | 'heal' | 'gate' | 'lightning';
}

export interface WaveBanner {
  wave: number;
  title: string;
  isBossWave: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  paused: boolean;
  wave: number;
  waveProgress: number;
  enemiesRemaining: number;
  gold: number;
  diamonds: number;
  score: number;
  bestWave: number;
  bestScore: number;
  kills: number;
  castleHp: number;
  castleMaxHp: number;
  upgrades: UpgradeState;
  inventory: PlayerInventory;
  skills: SkillCooldowns;
  bossOverlay: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  enemyBars: EnemyHealthOverlay[];
  waveBanner: WaveBanner | null;
  arrowDamage: number;
  arrowCount: number;
  combo: number;
  hapticsEnabled: boolean;
}

export interface BattleChronicleNote {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  source: 'keep' | 'local';
  keepName?: string;
}

export function getUpgradeCost(id: UpgradeId, upgrades: UpgradeState): number {
  switch (id) {
    case 'power':
      return Math.round(45 * Math.pow(1.46, upgrades.powerLevel - 1));
    case 'multishot':
      return upgrades.multishotLevel >= 5
        ? 0
        : Math.round(90 * Math.pow(1.82, upgrades.multishotLevel - 1));
    case 'repair':
      return Math.round(55 + upgrades.repairCount * 28);
    case 'turrets':
      return upgrades.turretLevel >= 4
        ? 0
        : Math.round(110 * Math.pow(1.75, upgrades.turretLevel));
    case 'barricade':
      return upgrades.barricadeLevel >= 5
        ? 0
        : Math.round(75 * Math.pow(1.62, upgrades.barricadeLevel));
  }
}

export function getArrowCount(multishotLevel: number): number {
  return Math.min(5, Math.max(1, multishotLevel));
}
