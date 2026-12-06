import type {
  ArmorId,
  ArrowTypeId,
  HeroId,
  PlayerInventory,
  PlayerLoadout,
  WeaponId,
  ZoneId,
} from './types';

export interface HeroDef {
  id: HeroId;
  name: string;
  role: string;
  description: string;
  goldCost: number;
  diamondCost: number;
  damageMult: number;
  fireRateMult: number;
  critChance: number;
  accentHex: string;
  cloakColor: number;
  trimColor: number;
  skinColor: number;
  innateEffect: 'none' | 'burn' | 'slow' | 'pierce' | 'crit';
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  kind: 'bow' | 'crossbow';
  description: string;
  goldCost: number;
  diamondCost: number;
  damageBonus: number;
  fireRateMult: number;
  woodColor: number;
  metalColor: number;
}

export interface ArrowDef {
  id: ArrowTypeId;
  name: string;
  description: string;
  goldCost: number;
  diamondCost: number;
  damageMult: number;
  coreColor: number;
  emissiveColor: number;
  accentHex: string;
}

export interface ArmorDef {
  id: ArmorId;
  name: string;
  description: string;
  goldCost: number;
  diamondCost: number;
  damageMult: number;
  castleArmorPct: number;
  critBonus: number;
  goldBonusPct: number;
  primaryColor: number;
  trimColor: number;
  metalness: number;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  description: string;
  goldCost: number;
  diamondCost: number;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  grassBase: string;
  grassPatchA: string;
  grassPatchB: string;
  roadColorA: string;
  roadColorB: string;
  foliageHue: number;
  foliageSat: number;
  foliageLight: number;
  rockTint: [number, number, number];
  weatherKind: 'fireflies' | 'snow' | 'embers' | 'spores';
  weatherColor: number;
  accentHex: string;
}

export const HERO_CATALOG: HeroDef[] = [
  {
    id: 'ranger',
    name: 'Forest Ranger',
    role: 'Balanced Archer',
    description: 'Reliable defender with steady fire rate and balanced shots.',
    goldCost: 0,
    diamondCost: 0,
    damageMult: 1.0,
    fireRateMult: 1.0,
    critChance: 0.12,
    accentHex: '#34d399',
    cloakColor: 0x1e4d3a,
    trimColor: 0xebb948,
    skinColor: 0xe3b692,
    innateEffect: 'none',
  },
  {
    id: 'fire_mage',
    name: 'Pyro Arcanist',
    role: 'Fire Mage',
    description: 'Ignites targets on impact with scorching splash flames.',
    goldCost: 220,
    diamondCost: 8,
    damageMult: 1.24,
    fireRateMult: 0.96,
    critChance: 0.16,
    accentHex: '#fb923c',
    cloakColor: 0x8b1e24,
    trimColor: 0xffa62b,
    skinColor: 0xe5be9e,
    innateEffect: 'burn',
  },
  {
    id: 'frost_archer',
    name: 'Frost Marksman',
    role: 'Ice Ranger',
    description: 'Chills every struck foe, slowing their march toward the gate.',
    goldCost: 260,
    diamondCost: 10,
    damageMult: 1.16,
    fireRateMult: 1.08,
    critChance: 0.18,
    accentHex: '#38bdf8',
    cloakColor: 0x1b4965,
    trimColor: 0x90e0ef,
    skinColor: 0xead4c5,
    innateEffect: 'slow',
  },
  {
    id: 'crossbowman',
    name: 'Royal Crossbowman',
    role: 'Heavy Siege',
    description: 'Armor-piercing bolts punch straight through knights and bosses.',
    goldCost: 340,
    diamondCost: 14,
    damageMult: 1.38,
    fireRateMult: 1.12,
    critChance: 0.15,
    accentHex: '#facc15',
    cloakColor: 0x2b3648,
    trimColor: 0xf4c44e,
    skinColor: 0xddb18e,
    innateEffect: 'pierce',
  },
  {
    id: 'elven_sniper',
    name: 'Elven Sniper',
    role: 'Mythic Precision',
    description: 'Ultra-fast volleys with lethal 38% critical strike chance.',
    goldCost: 460,
    diamondCost: 20,
    damageMult: 1.32,
    fireRateMult: 1.28,
    critChance: 0.38,
    accentHex: '#c084fc',
    cloakColor: 0x3b2667,
    trimColor: 0xe2e8f0,
    skinColor: 0xf2dac4,
    innateEffect: 'crit',
  },
];

export const WEAPON_CATALOG: WeaponDef[] = [
  {
    id: 'recurve_bow',
    name: 'Oak Recurve Bow',
    kind: 'bow',
    description: 'Classic flexible war bow crafted for quick wall defense.',
    goldCost: 0,
    diamondCost: 0,
    damageBonus: 0,
    fireRateMult: 1.0,
    woodColor: 0x8a5428,
    metalColor: 0xebb948,
  },
  {
    id: 'sun_warbow',
    name: 'Sunforged Warbow',
    kind: 'bow',
    description: '+18 base DMG and +10% draw speed with gilded recurve limbs.',
    goldCost: 160,
    diamondCost: 6,
    damageBonus: 18,
    fireRateMult: 1.1,
    woodColor: 0xd99626,
    metalColor: 0xfff1a8,
  },
  {
    id: 'siege_crossbow',
    name: 'Iron Siege Crossbow',
    kind: 'crossbow',
    description: '+32 base DMG heavy steel crossbow with flat bolt trajectory.',
    goldCost: 280,
    diamondCost: 11,
    damageBonus: 32,
    fireRateMult: 1.16,
    woodColor: 0x4b3424,
    metalColor: 0x94a3b8,
  },
  {
    id: 'dragon_repeater',
    name: 'Dragonfire Repeater',
    kind: 'crossbow',
    description: '+52 base DMG and +26% rapid-fire twin-prod crossbow.',
    goldCost: 440,
    diamondCost: 18,
    damageBonus: 52,
    fireRateMult: 1.26,
    woodColor: 0x5c191e,
    metalColor: 0xffa726,
  },
];

export const ARROW_CATALOG: ArrowDef[] = [
  {
    id: 'gold',
    name: 'Sunlit Arrows',
    description: 'Glowing golden broadheads for reliable castle defense.',
    goldCost: 0,
    diamondCost: 0,
    damageMult: 1.0,
    coreColor: 0xffcf40,
    emissiveColor: 0xff9a00,
    accentHex: '#f59e0b',
  },
  {
    id: 'fire',
    name: 'Inferno Arrows',
    description: 'Explodes in fiery AoE splash on impact and burns enemies.',
    goldCost: 140,
    diamondCost: 5,
    damageMult: 1.18,
    coreColor: 0xff6b2b,
    emissiveColor: 0xff2e00,
    accentHex: '#f97316',
  },
  {
    id: 'frost',
    name: 'Glacier Arrows',
    description: 'Chills targets by 55% for 3 seconds with icy crystal shards.',
    goldCost: 170,
    diamondCost: 6,
    damageMult: 1.15,
    coreColor: 0x7beeff,
    emissiveColor: 0x00b4ff,
    accentHex: '#38bdf8',
  },
  {
    id: 'lightning',
    name: 'Stormbolt Arrows',
    description: 'Chains glowing lightning arcs to 2 nearby enemies on hit.',
    goldCost: 260,
    diamondCost: 10,
    damageMult: 1.26,
    coreColor: 0xd8b4fe,
    emissiveColor: 0x9333ea,
    accentHex: '#a855f7',
  },
  {
    id: 'diamond',
    name: 'Diamond Piercers',
    description: 'Pierces through up to 3 enemies in a line with +45% damage.',
    goldCost: 390,
    diamondCost: 16,
    damageMult: 1.45,
    coreColor: 0x67e8f9,
    emissiveColor: 0x22d3ee,
    accentHex: '#22d3ee',
  },
];

export const ARMOR_CATALOG: ArmorDef[] = [
  {
    id: 'tunic',
    name: 'Ranger Tunic',
    description: 'Light woven cloak offering standard mobility on the battlements.',
    goldCost: 0,
    diamondCost: 0,
    damageMult: 1.0,
    castleArmorPct: 0,
    critBonus: 0,
    goldBonusPct: 0,
    primaryColor: 0x1e4d3a,
    trimColor: 0xebb948,
    metalness: 0.08,
  },
  {
    id: 'shadow_cloak',
    name: 'Shadow Hunter Cloak',
    description: '+14% Critical Chance and +12% Gold earned per kill.',
    goldCost: 150,
    diamondCost: 6,
    damageMult: 1.08,
    castleArmorPct: 0.08,
    critBonus: 0.14,
    goldBonusPct: 0.12,
    primaryColor: 0x1f2433,
    trimColor: 0xa855f7,
    metalness: 0.25,
  },
  {
    id: 'paladin_plate',
    name: 'Royal Paladin Plate',
    description: '+18% DMG and fortifies castle gate with -18% enemy damage.',
    goldCost: 270,
    diamondCost: 11,
    damageMult: 1.18,
    castleArmorPct: 0.18,
    critBonus: 0.06,
    goldBonusPct: 0.15,
    primaryColor: 0x64748b,
    trimColor: 0xfacc15,
    metalness: 0.82,
  },
  {
    id: 'dragonlord',
    name: 'Dragonlord Regalia',
    description: '+32% DMG, -24% gate damage, +15% Crit & +25% Gold.',
    goldCost: 420,
    diamondCost: 18,
    damageMult: 1.32,
    castleArmorPct: 0.24,
    critBonus: 0.15,
    goldBonusPct: 0.25,
    primaryColor: 0x6b1420,
    trimColor: 0xffb703,
    metalness: 0.72,
  },
];

export const ZONE_CATALOG: ZoneDef[] = [
  {
    id: 'twilight_valley',
    name: 'Twilight Valley',
    description: 'Highland forest fortress bathed in golden twilight and fireflies.',
    goldCost: 0,
    diamondCost: 0,
    skyColor: 0x162135,
    fogColor: 0x162135,
    fogDensity: 0.0145,
    sunColor: 0xffd29d,
    sunIntensity: 2.15,
    hemiSky: 0x88b4e8,
    hemiGround: 0x3b3528,
    grassBase: '#3c5334',
    grassPatchA: 'rgba(72, 98, 55, 0.26)',
    grassPatchB: 'rgba(42, 58, 36, 0.26)',
    roadColorA: 'rgba(118, 96, 70, 0.92)',
    roadColorB: 'rgba(136, 111, 82, 0.98)',
    foliageHue: 0.32,
    foliageSat: 0.38,
    foliageLight: 0.2,
    rockTint: [0.44, 0.46, 0.52],
    weatherKind: 'fireflies',
    weatherColor: 0xffe484,
    accentHex: '#fbbf24',
  },
  {
    id: 'frozen_citadel',
    name: 'Frozen Citadel',
    description: 'Snow-swept northern glacier under aurora skies with falling snow.',
    goldCost: 180,
    diamondCost: 7,
    skyColor: 0x14263d,
    fogColor: 0x1a314d,
    fogDensity: 0.0155,
    sunColor: 0xd8f0ff,
    sunIntensity: 2.05,
    hemiSky: 0xaad9ff,
    hemiGround: 0x455a75,
    grassBase: '#b8cde0',
    grassPatchA: 'rgba(224, 240, 255, 0.45)',
    grassPatchB: 'rgba(148, 178, 206, 0.38)',
    roadColorA: 'rgba(122, 138, 158, 0.9)',
    roadColorB: 'rgba(150, 168, 190, 0.96)',
    foliageHue: 0.54,
    foliageSat: 0.28,
    foliageLight: 0.46,
    rockTint: [0.62, 0.72, 0.84],
    weatherKind: 'snow',
    weatherColor: 0xe6f7ff,
    accentHex: '#38bdf8',
  },
  {
    id: 'volcanic_badlands',
    name: 'Volcanic Badlands',
    description: 'Obsidian fortress amid glowing magma fissures and rising ash embers.',
    goldCost: 260,
    diamondCost: 11,
    skyColor: 0x261114,
    fogColor: 0x2b1214,
    fogDensity: 0.016,
    sunColor: 0xff8c42,
    sunIntensity: 2.25,
    hemiSky: 0xff6b3d,
    hemiGround: 0x3b1812,
    grassBase: '#2d2427',
    grassPatchA: 'rgba(255, 92, 26, 0.28)',
    grassPatchB: 'rgba(20, 14, 16, 0.42)',
    roadColorA: 'rgba(84, 52, 44, 0.92)',
    roadColorB: 'rgba(116, 62, 42, 0.96)',
    foliageHue: 0.05,
    foliageSat: 0.42,
    foliageLight: 0.16,
    rockTint: [0.28, 0.22, 0.24],
    weatherKind: 'embers',
    weatherColor: 0xff6b1a,
    accentHex: '#f97316',
  },
  {
    id: 'mystic_grove',
    name: 'Emerald Mystic Grove',
    description: 'Enchanted moonlit sanctuary filled with glowing arcane spores.',
    goldCost: 340,
    diamondCost: 15,
    skyColor: 0x10222b,
    fogColor: 0x122932,
    fogDensity: 0.015,
    sunColor: 0x9ef0d0,
    sunIntensity: 2.0,
    hemiSky: 0x67e8f9,
    hemiGround: 0x1f3a38,
    grassBase: '#1d4d42',
    grassPatchA: 'rgba(52, 211, 153, 0.24)',
    grassPatchB: 'rgba(17, 54, 58, 0.36)',
    roadColorA: 'rgba(88, 108, 102, 0.9)',
    roadColorB: 'rgba(118, 142, 134, 0.96)',
    foliageHue: 0.45,
    foliageSat: 0.48,
    foliageLight: 0.24,
    rockTint: [0.34, 0.52, 0.54],
    weatherKind: 'spores',
    weatherColor: 0x5eead4,
    accentHex: '#2dd4bf',
  },
];

export const DEFAULT_INVENTORY: PlayerInventory = {
  diamonds: 12,
  unlockedHeroes: ['ranger'],
  unlockedWeapons: ['recurve_bow'],
  unlockedArrows: ['gold'],
  unlockedArmor: ['tunic'],
  unlockedZones: ['twilight_valley'],
  loadout: {
    hero: 'ranger',
    weapon: 'recurve_bow',
    arrow: 'gold',
    armor: 'tunic',
    zone: 'twilight_valley',
  },
};

export function getHeroDef(id: HeroId): HeroDef {
  return HERO_CATALOG.find((h) => h.id === id) || HERO_CATALOG[0];
}

export function getWeaponDef(id: WeaponId): WeaponDef {
  return WEAPON_CATALOG.find((w) => w.id === id) || WEAPON_CATALOG[0];
}

export function getArrowDef(id: ArrowTypeId): ArrowDef {
  return ARROW_CATALOG.find((a) => a.id === id) || ARROW_CATALOG[0];
}

export function getArmorDef(id: ArmorId): ArmorDef {
  return ARMOR_CATALOG.find((a) => a.id === id) || ARMOR_CATALOG[0];
}

export function getZoneDef(id: ZoneId): ZoneDef {
  return ZONE_CATALOG.find((z) => z.id === id) || ZONE_CATALOG[0];
}

export function computeEffectiveArrowDamage(powerLevel: number, loadout: PlayerLoadout): number {
  const hero = getHeroDef(loadout.hero);
  const weapon = getWeaponDef(loadout.weapon);
  const arrow = getArrowDef(loadout.arrow);
  const armor = getArmorDef(loadout.armor);
  const base = 28 + (powerLevel - 1) * 16 + Math.pow(powerLevel - 1, 1.35) * 4 + weapon.damageBonus;
  return Math.round(base * hero.damageMult * arrow.damageMult * armor.damageMult);
}

export function computeFireCooldown(loadout: PlayerLoadout): number {
  const hero = getHeroDef(loadout.hero);
  const weapon = getWeaponDef(loadout.weapon);
  return Math.max(0.14, 0.25 / (hero.fireRateMult * weapon.fireRateMult));
}
