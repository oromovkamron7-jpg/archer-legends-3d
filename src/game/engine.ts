import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  computeEffectiveArrowDamage,
  computeFireCooldown,
  DEFAULT_INVENTORY,
  getArmorDef,
  getArrowDef,
  getHeroDef,
  getWeaponDef,
  getZoneDef,
} from './catalog';
import {
  applyZonePaletteToEnvironment,
  createBattlefieldEnvironment,
  createCastleFortress,
  createEnemyModel,
  createGlowingArrowMesh,
  createHeroModel,
  type ArcherRig,
  type BattlefieldEnvironmentRig,
  type CastleRig,
  type EnemyModelRig,
} from './models';
import {
  createProceduralTextures,
  createZoneTerrainTexture,
  type ProceduralTextureSet,
} from './textures';
import {
  getArrowCount,
  getUpgradeCost,
  type ArmorId,
  type ArrowTypeId,
  type EnemyHealthOverlay,
  type EnemyType,
  type FloatingTextEvent,
  type GamePhase,
  type HeroId,
  type HudSnapshot,
  type PlayerInventory,
  type SkillId,
  type UpgradeId,
  type UpgradeState,
  type WaveBanner,
  type WeaponId,
  type ZoneId,
} from './types';

interface ActiveEnemy {
  id: number;
  type: EnemyType;
  label: string;
  rig: EnemyModelRig;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  goldReward: number;
  diamondChance: number;
  diamondGuarantee: number;
  scoreReward: number;
  stopZ: number;
  isRanged: boolean;
  attackCooldown: number;
  attackTimer: number;
  frozenTimer: number;
  burnTimer: number;
  burnTickAccum: number;
  burnDps: number;
  hitFlashTimer: number;
  animPhase: number;
  dead: boolean;
}

interface ActiveArrow {
  mesh: THREE.Group;
  velocity: THREE.Vector3;
  damage: number;
  arrowType: ArrowTypeId;
  pierceLeft: number;
  hitIds: Set<number>;
  age: number;
  stuck: boolean;
  stuckTimer: number;
  fromTurret: boolean;
}

interface ActiveEnemyBolt {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  damage: number;
  age: number;
}

interface ActiveParticle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  startScale: number;
}

interface ActiveMeteor {
  mesh: THREE.Group;
  targetPos: THREE.Vector3;
  velocity: THREE.Vector3;
  delay: number;
  damage: number;
}

interface ActiveShockwave {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxRadius: number;
}

interface ActiveLightningArc {
  line: THREE.Line;
  material: THREE.LineBasicMaterial;
  age: number;
  duration: number;
}

interface QueuedSpawn {
  type: EnemyType;
  delay: number;
  laneX: number;
  bossName?: string;
}

// Pre-allocated math helpers outside render loop (Zero GC)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.95);
const _intersectPt = new THREE.Vector3();

const GRAVITY = 26.5;
const CASTLE_Z = 11.2;
const GATE_STOP_Z = 8.95;
const BOW_ORIGIN = new THREE.Vector3(0, 6.42, CASTLE_Z - 1.05);
const STORAGE_BEST_WAVE = 'archer_legends_best_wave_v1';
const STORAGE_BEST_SCORE = 'archer_legends_best_score_v1';
const STORAGE_INVENTORY = 'archer_legends_inventory_v2';

const BOSS_NAMES = [
  'Ironhorn Warlord',
  'Grimjaw Siegebreaker',
  'Obsidian Dreadking',
  'Valkor the Crusher',
  'Ashen Titan',
];

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function loadInventory(): PlayerInventory {
  try {
    const raw = localStorage.getItem(STORAGE_INVENTORY);
    if (!raw) return structuredClone(DEFAULT_INVENTORY);
    const parsed = JSON.parse(raw) as Partial<PlayerInventory>;
    return {
      diamonds: typeof parsed.diamonds === 'number' ? Math.max(0, parsed.diamonds) : DEFAULT_INVENTORY.diamonds,
      unlockedHeroes: Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length > 0
        ? parsed.unlockedHeroes
        : [...DEFAULT_INVENTORY.unlockedHeroes],
      unlockedWeapons: Array.isArray(parsed.unlockedWeapons) && parsed.unlockedWeapons.length > 0
        ? parsed.unlockedWeapons
        : [...DEFAULT_INVENTORY.unlockedWeapons],
      unlockedArrows: Array.isArray(parsed.unlockedArrows) && parsed.unlockedArrows.length > 0
        ? parsed.unlockedArrows
        : [...DEFAULT_INVENTORY.unlockedArrows],
      unlockedArmor: Array.isArray(parsed.unlockedArmor) && parsed.unlockedArmor.length > 0
        ? parsed.unlockedArmor
        : [...DEFAULT_INVENTORY.unlockedArmor],
      unlockedZones: Array.isArray(parsed.unlockedZones) && parsed.unlockedZones.length > 0
        ? parsed.unlockedZones
        : [...DEFAULT_INVENTORY.unlockedZones],
      loadout: {
        hero: parsed.loadout?.hero || 'ranger',
        weapon: parsed.loadout?.weapon || 'recurve_bow',
        arrow: parsed.loadout?.arrow || 'gold',
        armor: parsed.loadout?.armor || 'tunic',
        zone: parsed.loadout?.zone || 'twilight_valley',
      },
    };
  } catch {
    return structuredClone(DEFAULT_INVENTORY);
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFloatingText: (event: FloatingTextEvent) => void;
  onContextLost?: (lost: boolean) => void;
}

export class ArcherGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private sound = new SoundEngine();

  private sunKey: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private flashLight: THREE.PointLight;
  private environmentRig: BattlefieldEnvironmentRig;
  private castle: CastleRig;
  private archer: ArcherRig;

  // Aim visualization
  private reticleGroup: THREE.Group;
  private trajectoryDots: THREE.Mesh[] = [];
  private aimWorldPoint = new THREE.Vector3(0, 0.95, -10);
  private isPointerDown = false;
  private activePointerId: number | null = null;
  private fireTimer = 0;
  private turretFireTimer = 0.8;
  private bowDrawAmount = 0;
  private bowRecoil = 0;

  // Dynamic entities
  private enemies: ActiveEnemy[] = [];
  private arrows: ActiveArrow[] = [];
  private enemyBolts: ActiveEnemyBolt[] = [];
  private particles: ActiveParticle[] = [];
  private meteors: ActiveMeteor[] = [];
  private shockwaves: ActiveShockwave[] = [];
  private lightningArcs: ActiveLightningArc[] = [];
  private spawnQueue: QueuedSpawn[] = [];
  private nextEntityId = 1;
  private nextFloatId = 1;

  private particleGeo = new THREE.DodecahedronGeometry(0.16, 0);
  private enemyBoltGeo = new THREE.OctahedronGeometry(0.24, 0);

  // Persistent Inventory & Loadout
  private inventory: PlayerInventory;

  // Game state
  private phase: GamePhase = 'title';
  private paused = false;
  private wave = 1;
  private totalWaveEnemies = 0;
  private defeatedInWave = 0;
  private waveClearDelay = 0;
  private waveBanner: WaveBanner | null = null;
  private waveBannerTimer = 0;

  private gold = 110;
  private score = 0;
  private kills = 0;
  private combo = 0;
  private comboTimer = 0;
  private bestWave = 1;
  private bestScore = 0;

  private castleHp = 240;
  private castleMaxHp = 240;
  private gateFlashTimer = 0;

  private upgrades: UpgradeState = {
    powerLevel: 1,
    multishotLevel: 1,
    repairCount: 0,
    turretLevel: 0,
    barricadeLevel: 0,
  };

  private freezeCooldown = 0;
  private readonly freezeMaxCooldown = 14;
  private freezeActiveRemaining = 0;
  private meteorCooldown = 0;
  private readonly meteorMaxCooldown = 18;

  // 4D Camera Choreography
  private camPosTarget = new THREE.Vector3(0, 12.2, 22.8);
  private camLookCurrent = new THREE.Vector3(0, 2.8, -6.5);
  private camLookTarget = new THREE.Vector3(0, 2.2, -9.0);
  private baseFov = 50;
  private fovKick = 0;
  private cameraShake = 0;
  private elapsedTime = 0;

  // Loop & lifecycle
  private lastTickMs = 0;
  private frameId = 0;
  private hudEmitAccum = 0;
  private disposed = false;

  // Bound event listeners
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.inventory = loadInventory();

    try {
      this.bestWave = Math.max(1, Number(localStorage.getItem(STORAGE_BEST_WAVE) || '1'));
      this.bestScore = Math.max(0, Number(localStorage.getItem(STORAGE_BEST_SCORE) || '0'));
    } catch {
      // ignore
    }

    const activeZone = getZoneDef(this.inventory.loadout.zone);

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.className = 'block w-full h-full touch-canvas';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(activeZone.skyColor);
    this.scene.fog = new THREE.FogExp2(activeZone.fogColor, activeZone.fogDensity);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    // 3. Camera
    this.baseFov = this.computeFov(width, height);
    this.camera = new THREE.PerspectiveCamera(this.baseFov, width / height, 0.3, 180);
    this.camera.position.set(11, 12.5, 22);
    this.camera.lookAt(0, 3.2, 6);

    // 4. Lighting Rig + Dynamic 4D Impact Flash Light
    this.hemiLight = new THREE.HemisphereLight(activeZone.hemiSky, activeZone.hemiGround, 0.88);
    this.scene.add(this.hemiLight);

    this.sunKey = new THREE.DirectionalLight(activeZone.sunColor, activeZone.sunIntensity);
    this.sunKey.position.set(18, 28, 16);
    this.sunKey.castShadow = !this.isSoftwareGl;
    this.sunKey.shadow.mapSize.set(1024, 1024);
    this.sunKey.shadow.camera.near = 4;
    this.sunKey.shadow.camera.far = 75;
    this.sunKey.shadow.camera.left = -26;
    this.sunKey.shadow.camera.right = 26;
    this.sunKey.shadow.camera.top = 28;
    this.sunKey.shadow.camera.bottom = -28;
    this.sunKey.shadow.bias = -0.0005;
    this.sunKey.shadow.normalBias = 0.02;
    this.scene.add(this.sunKey);

    const rimLight = new THREE.DirectionalLight(0x69a4ff, 0.72);
    rimLight.position.set(-16, 14, -26);
    this.scene.add(rimLight);

    this.flashLight = new THREE.PointLight(0xffaa44, 0, 38, 1.4);
    this.flashLight.position.set(0, 9, -6);
    this.scene.add(this.flashLight);

    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffefd2, fog: false }),
    );
    moon.position.set(-22, 34, -85);
    this.scene.add(moon);

    // 5. Procedural World, Castle & Hero
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso, activeZone);

    this.environmentRig = createBattlefieldEnvironment(this.textures, activeZone);
    this.scene.add(this.environmentRig.group);

    this.castle = createCastleFortress(this.textures);
    this.castle.group.position.set(0, 0, CASTLE_Z);
    this.scene.add(this.castle.group);

    this.archer = createHeroModel(this.inventory.loadout);
    this.archer.group.position.set(0, 4.76, CASTLE_Z - 0.32);
    this.scene.add(this.archer.group);

    // 6. Reticle & Trajectory Preview
    this.reticleGroup = this.createReticleAndTrajectory();
    this.reticleGroup.visible = false;
    this.scene.add(this.reticleGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 7. Listeners
    this.boundResize = this.handleResize.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost?.(true);
    };
    this.boundContextRestored = () => {
      this.callbacks.onContextLost?.(false);
    };

    window.addEventListener('resize', this.boundResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.boundPointerDown, { passive: false });
    window.addEventListener('pointermove', this.boundPointerMove, { passive: false });
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerUp);
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.emitHud();
    this.lastTickMs = performance.now();
    this.startLoop();
  }

  private saveInventory(): void {
    try {
      localStorage.setItem(STORAGE_INVENTORY, JSON.stringify(this.inventory));
    } catch {
      // ignore storage quota errors
    }
  }

  private rebuildHeroMesh(): void {
    const prevYaw = this.archer.upperBody.rotation.y;
    this.disposeObjectGroup(this.archer.group);
    this.scene.remove(this.archer.group);

    this.archer = createHeroModel(this.inventory.loadout);
    this.archer.group.position.set(0, 4.76, CASTLE_Z - 0.32);
    this.archer.upperBody.rotation.y = prevYaw;
    this.scene.add(this.archer.group);

    // Update reticle & trajectory dot colors to match equipped arrow!
    const arrowDef = getArrowDef(this.inventory.loadout.arrow);
    this.reticleGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.color.setHex(arrowDef.coreColor);
      }
    });
    for (const dot of this.trajectoryDots) {
      (dot.material as THREE.MeshBasicMaterial).color.setHex(arrowDef.coreColor);
    }
  }

  private applyZoneTheme(zoneId: ZoneId): void {
    const zone = getZoneDef(zoneId);
    this.scene.background = new THREE.Color(zone.skyColor);
    this.scene.fog = new THREE.FogExp2(zone.fogColor, zone.fogDensity);
    this.sunKey.color.setHex(zone.sunColor);
    this.sunKey.intensity = zone.sunIntensity;
    this.hemiLight.color.setHex(zone.hemiSky);
    this.hemiLight.groundColor.setHex(zone.hemiGround);

    const newTerrainTex = createZoneTerrainTexture(
      zone,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    const oldTex = this.environmentRig.groundMaterial.map;
    this.environmentRig.groundMaterial.map = newTerrainTex;
    this.environmentRig.groundMaterial.needsUpdate = true;
    oldTex?.dispose();
    this.textures.terrainAlbedo = newTerrainTex;

    applyZonePaletteToEnvironment(this.environmentRig, zone);
  }

  private syncCastleVisualUpgrades(): void {
    this.castle.barricadeGroup.visible = this.upgrades.barricadeLevel >= 1;
    this.castle.barricadeGroup.scale.set(
      1,
      0.85 + Math.min(4, this.upgrades.barricadeLevel) * 0.12,
      1,
    );
    if (this.castle.turretHeads[0]) {
      this.castle.turretHeads[0].visible = this.upgrades.turretLevel >= 1;
    }
    if (this.castle.turretHeads[1]) {
      this.castle.turretHeads[1].visible = this.upgrades.turretLevel >= 2;
    }
  }

  private computeFov(width: number, height: number): number {
    const aspect = width / Math.max(1, height);
    if (aspect < 0.72) return 58;
    if (aspect < 1.0) return 52;
    return 44;
  }

  private createReticleAndTrajectory(): THREE.Group {
    const group = new THREE.Group();
    const arrowDef = getArrowDef(this.inventory.loadout.arrow);

    const ringMat = new THREE.MeshBasicMaterial({
      color: arrowDef.coreColor,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.94, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);

    const inner = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.3, 16), ringMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.09;
    group.add(inner);

    const dotGeo = new THREE.SphereGeometry(0.11, 7, 7);
    const dotMat = new THREE.MeshBasicMaterial({
      color: arrowDef.coreColor,
      transparent: true,
      opacity: 0.78,
    });
    for (let i = 0; i < 12; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.visible = false;
      this.scene.add(dot);
      this.trajectoryDots.push(dot);
    }

    return group;
  }

  public startGame(): void {
    this.sound.unlock();
    this.clearDynamicEntities();

    this.phase = 'playing';
    this.paused = false;
    this.wave = 1;
    this.gold = 110;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.castleMaxHp = 240;
    this.castleHp = 240;
    this.upgrades = {
      powerLevel: 1,
      multishotLevel: 1,
      repairCount: 0,
      turretLevel: 0,
      barricadeLevel: 0,
    };
    this.freezeCooldown = 0;
    this.freezeActiveRemaining = 0;
    this.meteorCooldown = 0;
    this.waveClearDelay = 0;
    this.syncCastleVisualUpgrades();

    this.startWave(1);
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase !== 'playing') return;
    this.paused = paused;
    if (paused) {
      this.isPointerDown = false;
      this.activePointerId = null;
      this.hideAimGuides();
    }
    this.emitHud();
  }

  public toggleMute(): boolean {
    this.sound.unlock();
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    return next;
  }

  public toggleHaptics(): boolean {
    const next = !this.sound.isHapticsEnabled();
    this.sound.setHapticsEnabled(next);
    if (next) this.sound.triggerHaptic('light');
    this.emitHud();
    return next;
  }

  public buyUpgrade(id: UpgradeId): boolean {
    if (this.phase !== 'playing') return false;
    this.sound.unlock();
    const cost = getUpgradeCost(id, this.upgrades);
    if (cost <= 0 || this.gold < cost) return false;

    if (id === 'multishot' && this.upgrades.multishotLevel >= 5) return false;
    if (id === 'turrets' && this.upgrades.turretLevel >= 4) return false;
    if (id === 'barricade' && this.upgrades.barricadeLevel >= 5) return false;

    this.gold -= cost;
    if (id === 'power') {
      this.upgrades = { ...this.upgrades, powerLevel: this.upgrades.powerLevel + 1 };
      this.spawnBurst(BOW_ORIGIN, 0xffd24c, 14, 4.8);
    } else if (id === 'multishot') {
      this.upgrades = { ...this.upgrades, multishotLevel: this.upgrades.multishotLevel + 1 };
      this.spawnBurst(BOW_ORIGIN, 0x5ce8ff, 16, 5.2);
    } else if (id === 'repair') {
      this.upgrades = { ...this.upgrades, repairCount: this.upgrades.repairCount + 1 };
      this.castleMaxHp += 45;
      const healAmount = Math.round(this.castleMaxHp * 0.44);
      this.castleHp = Math.min(this.castleMaxHp, this.castleHp + healAmount);
      this.spawnBurst(new THREE.Vector3(0, 2.4, CASTLE_Z - 1.7), 0x4ade80, 20, 6);
      this.emitFloatingTextAtWorld(
        new THREE.Vector3(0, 4.2, CASTLE_Z - 1.5),
        `+${healAmount} WALL HP`,
        'heal',
      );
    } else if (id === 'turrets') {
      this.upgrades = { ...this.upgrades, turretLevel: this.upgrades.turretLevel + 1 };
      this.syncCastleVisualUpgrades();
      this.spawnBurst(new THREE.Vector3(-7, 6.2, CASTLE_Z - 1.5), 0x38bdf8, 16, 5.5);
      this.spawnBurst(new THREE.Vector3(7, 6.2, CASTLE_Z - 1.5), 0x38bdf8, 16, 5.5);
    } else if (id === 'barricade') {
      this.upgrades = { ...this.upgrades, barricadeLevel: this.upgrades.barricadeLevel + 1 };
      this.castleMaxHp += 35;
      this.castleHp = Math.min(this.castleMaxHp, this.castleHp + 35);
      this.syncCastleVisualUpgrades();
      this.spawnBurst(new THREE.Vector3(0, 1.4, CASTLE_Z - 2.3), 0x94a3b8, 18, 5.2);
    }

    this.sound.playUpgrade();
    this.emitHud();
    return true;
  }

  public purchaseOrEquipItem(
    category: 'hero' | 'weapon' | 'arrow' | 'armor' | 'zone',
    itemId: string,
    currency: 'gold' | 'diamonds',
  ): boolean {
    this.sound.unlock();

    if (category === 'hero') {
      const id = itemId as HeroId;
      const def = getHeroDef(id);
      const owned = this.inventory.unlockedHeroes.includes(id);
      if (!owned) {
        if (currency === 'gold') {
          if (this.gold < def.goldCost) return false;
          this.gold -= def.goldCost;
        } else {
          if (this.inventory.diamonds < def.diamondCost) return false;
          this.inventory.diamonds -= def.diamondCost;
        }
        this.inventory.unlockedHeroes = [...this.inventory.unlockedHeroes, id];
      }
      this.inventory.loadout = { ...this.inventory.loadout, hero: id };
      this.rebuildHeroMesh();
      this.spawnBurst(BOW_ORIGIN, def.trimColor, 18, 5.5);
    } else if (category === 'weapon') {
      const id = itemId as WeaponId;
      const def = getWeaponDef(id);
      const owned = this.inventory.unlockedWeapons.includes(id);
      if (!owned) {
        if (currency === 'gold') {
          if (this.gold < def.goldCost) return false;
          this.gold -= def.goldCost;
        } else {
          if (this.inventory.diamonds < def.diamondCost) return false;
          this.inventory.diamonds -= def.diamondCost;
        }
        this.inventory.unlockedWeapons = [...this.inventory.unlockedWeapons, id];
      }
      this.inventory.loadout = { ...this.inventory.loadout, weapon: id };
      this.rebuildHeroMesh();
      this.spawnBurst(BOW_ORIGIN, def.metalColor, 16, 5.0);
    } else if (category === 'arrow') {
      const id = itemId as ArrowTypeId;
      const def = getArrowDef(id);
      const owned = this.inventory.unlockedArrows.includes(id);
      if (!owned) {
        if (currency === 'gold') {
          if (this.gold < def.goldCost) return false;
          this.gold -= def.goldCost;
        } else {
          if (this.inventory.diamonds < def.diamondCost) return false;
          this.inventory.diamonds -= def.diamondCost;
        }
        this.inventory.unlockedArrows = [...this.inventory.unlockedArrows, id];
      }
      this.inventory.loadout = { ...this.inventory.loadout, arrow: id };
      this.rebuildHeroMesh();
      this.spawnBurst(BOW_ORIGIN, def.coreColor, 16, 5.2);
    } else if (category === 'armor') {
      const id = itemId as ArmorId;
      const def = getArmorDef(id);
      const owned = this.inventory.unlockedArmor.includes(id);
      if (!owned) {
        if (currency === 'gold') {
          if (this.gold < def.goldCost) return false;
          this.gold -= def.goldCost;
        } else {
          if (this.inventory.diamonds < def.diamondCost) return false;
          this.inventory.diamonds -= def.diamondCost;
        }
        this.inventory.unlockedArmor = [...this.inventory.unlockedArmor, id];
      }
      this.inventory.loadout = { ...this.inventory.loadout, armor: id };
      this.rebuildHeroMesh();
      this.spawnBurst(BOW_ORIGIN, def.trimColor, 18, 5.2);
    } else if (category === 'zone') {
      const id = itemId as ZoneId;
      const def = getZoneDef(id);
      const owned = this.inventory.unlockedZones.includes(id);
      if (!owned) {
        if (currency === 'gold') {
          if (this.gold < def.goldCost) return false;
          this.gold -= def.goldCost;
        } else {
          if (this.inventory.diamonds < def.diamondCost) return false;
          this.inventory.diamonds -= def.diamondCost;
        }
        this.inventory.unlockedZones = [...this.inventory.unlockedZones, id];
      }
      this.inventory.loadout = { ...this.inventory.loadout, zone: id };
      this.applyZoneTheme(id);
    }

    this.saveInventory();
    this.sound.playUpgrade();
    this.emitHud();
    return true;
  }

  public exchangeDiamondsForGold(): boolean {
    if (this.inventory.diamonds < 3) return false;
    this.sound.unlock();
    this.inventory.diamonds -= 3;
    this.gold += 160;
    this.saveInventory();
    this.sound.playDiamondPickup();
    this.emitHud();
    return true;
  }

  public grantAdGoldReward(amount = 100): void {
    this.sound.unlock();
    this.gold += amount;
    this.sound.playUpgrade();
    this.spawnBurst(BOW_ORIGIN, 0xffd23f, 20, 6.2);
    this.emitFloatingTextAtWorld(
      new THREE.Vector3(0, 5.8, CASTLE_Z - 1.4),
      `+${amount}g AD REWARD`,
      'gold',
    );
    this.emitHud();
  }

  public reviveCastleFromAd(bonusGold = 100): boolean {
    if (this.phase !== 'gameover') return false;
    this.sound.unlock();

    this.phase = 'playing';
    this.paused = false;
    this.castleHp = Math.max(1, Math.round(this.castleMaxHp * 0.7));
    this.gold += bonusGold;

    // Clear enemy projectiles and knock back melee attackers away from the gate
    for (const b of this.enemyBolts) {
      this.scene.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    }
    this.enemyBolts = [];

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.rig.group.position.z > -4) {
        e.rig.group.position.z = Math.max(-24, e.rig.group.position.z - 12);
      }
      e.frozenTimer = Math.max(e.frozenTimer, 2.5);
      e.rig.iceShell.visible = true;
    }

    this.triggerImpactFlash(0xffd24c, 9);
    this.spawnShockwave(new THREE.Vector3(0, 0.3, CASTLE_Z - 2.0), 0xffd24c, 36, 0.85);
    this.spawnBurst(new THREE.Vector3(0, 3.0, CASTLE_Z - 1.8), 0x4ade80, 26, 7.2);
    this.sound.playWaveClear();
    this.emitFloatingTextAtWorld(
      new THREE.Vector3(0, 5.2, CASTLE_Z - 1.5),
      `REVIVED +${bonusGold}g!`,
      'heal',
    );
    this.emitHud();
    return true;
  }

  public triggerSkill(id: SkillId): boolean {
    if (this.phase !== 'playing' || this.paused) return false;
    this.sound.unlock();

    if (id === 'freeze') {
      if (this.freezeCooldown > 0) return false;
      this.freezeCooldown = this.freezeMaxCooldown;
      this.freezeActiveRemaining = 6.0;
      this.sound.playFreezeSkill();
      this.triggerImpactFlash(0x60d5ff, 8);
      this.fovKick = 2.6;

      this.spawnShockwave(new THREE.Vector3(0, 0.25, CASTLE_Z - 2.0), 0x7be8ff, 44, 0.9);

      const freezeDamage = Math.round(
        computeEffectiveArrowDamage(this.upgrades.powerLevel, this.inventory.loadout) * 0.85,
      );
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        enemy.frozenTimer = 6.0;
        enemy.rig.iceShell.visible = true;
        this.damageEnemy(enemy, freezeDamage, false, false);
        this.spawnBurst(
          _vec3A.set(enemy.rig.group.position.x, enemy.rig.height * 0.6, enemy.rig.group.position.z),
          0x8ef0ff,
          10,
          4.2,
        );
      }
      this.emitFloatingTextAtWorld(new THREE.Vector3(0, 4.6, 2), 'FREEZE WAVE!', 'skill');
      this.emitHud();
      return true;
    }

    if (id === 'meteor') {
      if (this.meteorCooldown > 0) return false;
      this.meteorCooldown = this.meteorMaxCooldown;
      this.sound.playMeteorCast();
      this.fovKick = 4.2;

      const liveEnemies = this.enemies.filter((e) => !e.dead);
      const meteorDamage = Math.round(
        computeEffectiveArrowDamage(this.upgrades.powerLevel, this.inventory.loadout) * 3.0 +
          this.wave * 20,
      );

      for (let i = 0; i < 10; i++) {
        let tx: number;
        let tz: number;
        if (liveEnemies.length > 0 && i < liveEnemies.length * 2) {
          const target = liveEnemies[i % liveEnemies.length];
          tx = target.rig.group.position.x + (Math.random() - 0.5) * 2.8;
          tz = target.rig.group.position.z + (Math.random() - 0.5) * 3.0;
        } else {
          tx = (Math.random() - 0.5) * 14;
          tz = -24 + Math.random() * 28;
        }
        tx = THREE.MathUtils.clamp(tx, -9.5, 9.5);
        tz = THREE.MathUtils.clamp(tz, -34, 7.5);
        this.spawnMeteor(new THREE.Vector3(tx, 0, tz), i * 0.15, meteorDamage);
      }

      this.emitFloatingTextAtWorld(new THREE.Vector3(0, 5.2, -2), 'METEOR RAIN!', 'skill');
      this.emitHud();
      return true;
    }

    return false;
  }

  private triggerImpactFlash(hex: number, intensity: number): void {
    this.flashLight.color.setHex(hex);
    this.flashLight.intensity = intensity;
  }

  private startWave(waveNum: number): void {
    this.wave = waveNum;
    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
      try {
        localStorage.setItem(STORAGE_BEST_WAVE, String(this.bestWave));
      } catch {
        // ignore
      }
    }

    const isBossWave = waveNum % 3 === 0;
    const bossName = BOSS_NAMES[Math.floor((waveNum / 3 - 1) % BOSS_NAMES.length)];

    this.waveBanner = {
      wave: waveNum,
      title: isBossWave
        ? `Boss Siege: ${bossName}`
        : waveNum === 1
          ? 'Defend the Gate'
          : waveNum === 2
            ? 'Orcs & Knights Advance'
            : 'Siege Assault Incoming',
      isBossWave,
    };
    this.waveBannerTimer = 2.6;

    if (isBossWave) {
      this.sound.playBossHorn();
      this.cameraShake = Math.max(this.cameraShake, 0.35);
    }

    this.spawnQueue = [];
    this.defeatedInWave = 0;

    const goblinCount = 4 + waveNum * 2;
    const orcCount = waveNum >= 2 ? Math.floor(1 + waveNum * 0.65) : 0;
    const knightCount = waveNum >= 2 ? Math.floor(waveNum * 0.9) : 0;
    const skeletonCount = waveNum >= 3 ? Math.floor(1 + (waveNum - 2) * 0.6) : 0;
    const wyvernCount = waveNum >= 3 ? Math.floor(1 + (waveNum - 2) * 0.55) : 0;

    let timeCursor = 0.65;
    const baseGap = Math.max(0.38, 1.32 - waveNum * 0.068);

    const pool: EnemyType[] = [];
    for (let i = 0; i < goblinCount; i++) pool.push('goblin');
    for (let i = 0; i < orcCount; i++) pool.push('orc');
    for (let i = 0; i < knightCount; i++) pool.push('knight');
    for (let i = 0; i < skeletonCount; i++) pool.push('skeleton');
    for (let i = 0; i < wyvernCount; i++) pool.push('wyvern');

    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    for (const type of pool) {
      const laneX = (Math.random() - 0.5) * 14.5;
      this.spawnQueue.push({ type, delay: timeCursor, laneX });
      timeCursor += baseGap * (0.65 + Math.random() * 0.62);
    }

    if (isBossWave) {
      this.spawnQueue.push({
        type: 'boss',
        delay: Math.min(3.2, timeCursor * 0.4),
        laneX: (Math.random() - 0.5) * 4.2,
        bossName,
      });
    }

    this.spawnQueue.sort((a, b) => a.delay - b.delay);
    this.totalWaveEnemies = this.spawnQueue.length;
  }

  private spawnEnemy(entry: QueuedSpawn): void {
    const rig = createEnemyModel(entry.type, this.textures.contactShadow);
    const spawnZ = -37 - Math.random() * 4;
    rig.group.position.set(entry.laneX, 0, spawnZ);
    this.scene.add(rig.group);

    const waveScale = 1 + (this.wave - 1) * 0.24;
    let hp: number;
    let speed: number;
    let damage: number;
    let goldReward: number;
    let diamondChance = 0;
    let diamondGuarantee = 0;
    let scoreReward: number;
    let label: string;
    let stopZ = GATE_STOP_Z;
    let isRanged = false;
    let attackCooldown = 1.05;

    if (entry.type === 'goblin') {
      hp = Math.round(46 * waveScale);
      speed = 4.3 + Math.min(2.2, this.wave * 0.14);
      damage = Math.round(7 + this.wave * 1.2);
      goldReward = 12 + Math.floor(this.wave * 1.5);
      diamondChance = 0.05;
      scoreReward = 45;
      label = 'Goblin';
      attackCooldown = 0.92;
    } else if (entry.type === 'orc') {
      hp = Math.round(115 * waveScale);
      speed = 3.25 + Math.min(1.5, this.wave * 0.1);
      damage = Math.round(18 + this.wave * 2.4);
      goldReward = 24 + Math.floor(this.wave * 2.4);
      diamondChance = 0.14;
      scoreReward = 105;
      label = 'Orc Berserker';
      attackCooldown = 1.08;
    } else if (entry.type === 'knight') {
      hp = Math.round(150 * waveScale);
      speed = 2.35 + Math.min(1.0, this.wave * 0.07);
      damage = Math.round(15 + this.wave * 2.2);
      goldReward = 28 + Math.floor(this.wave * 2.6);
      diamondChance = 0.18;
      scoreReward = 125;
      label = 'Armored Knight';
      attackCooldown = 1.25;
    } else if (entry.type === 'skeleton') {
      hp = Math.round(88 * waveScale);
      speed = 2.75 + Math.min(1.0, this.wave * 0.08);
      damage = Math.round(12 + this.wave * 1.8);
      goldReward = 26 + Math.floor(this.wave * 2.2);
      diamondChance = 0.2;
      scoreReward = 135;
      label = 'Skeleton Mage';
      stopZ = -11 + Math.random() * 5.5;
      isRanged = true;
      attackCooldown = 2.25;
    } else if (entry.type === 'wyvern') {
      hp = Math.round(108 * waveScale);
      speed = 3.8 + Math.min(1.8, this.wave * 0.12);
      damage = Math.round(16 + this.wave * 2.1);
      goldReward = 34 + Math.floor(this.wave * 2.8);
      diamondChance = 0.26;
      scoreReward = 165;
      label = 'Shadow Wyvern';
      stopZ = GATE_STOP_Z - 1.2;
      attackCooldown = 1.35;
    } else {
      hp = Math.round(
        560 * Math.pow(1.32, Math.floor(this.wave / 3) - 1) * (1 + this.wave * 0.1),
      );
      speed = 1.55 + Math.min(0.65, this.wave * 0.04);
      damage = Math.round(32 + this.wave * 4.2);
      goldReward = 135 + this.wave * 22;
      diamondGuarantee = 5 + Math.floor(this.wave / 3) * 2;
      scoreReward = 620;
      label = entry.bossName || 'Siege Warlord';
      attackCooldown = 1.55;
    }

    this.enemies.push({
      id: this.nextEntityId++,
      type: entry.type,
      label,
      rig,
      hp,
      maxHp: hp,
      speed,
      damage,
      goldReward,
      diamondChance,
      diamondGuarantee,
      scoreReward,
      stopZ,
      isRanged,
      attackCooldown,
      attackTimer: 0.45,
      frozenTimer: this.freezeActiveRemaining > 1.2 ? this.freezeActiveRemaining * 0.6 : 0,
      burnTimer: 0,
      burnTickAccum: 0,
      burnDps: 0,
      hitFlashTimer: 0,
      animPhase: Math.random() * Math.PI * 2,
      dead: false,
    });

    if (this.freezeActiveRemaining > 1.2) {
      rig.iceShell.visible = true;
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.phase !== 'playing' || this.paused) return;
    if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;

    e.preventDefault();
    this.sound.unlock();
    this.activePointerId = e.pointerId;
    this.isPointerDown = true;

    this.updateAimFromClientPoint(e.clientX, e.clientY);
    this.reticleGroup.visible = true;

    if (this.fireTimer <= 0) {
      this.fireVolley();
      this.fireTimer = computeFireCooldown(this.inventory.loadout);
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.isPointerDown || this.activePointerId !== e.pointerId) return;
    if (this.phase !== 'playing' || this.paused) return;
    e.preventDefault();
    this.updateAimFromClientPoint(e.clientX, e.clientY);
  }

  private handlePointerUp(e: PointerEvent): void {
    if (this.activePointerId !== e.pointerId) return;
    this.isPointerDown = false;
    this.activePointerId = null;
    this.hideAimGuides();
  }

  private hideAimGuides(): void {
    this.reticleGroup.visible = false;
    for (const dot of this.trajectoryDots) {
      dot.visible = false;
    }
  }

  private updateAimFromClientPoint(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    _raycaster.setFromCamera(_pointerNdc, this.camera);

    // Check screen-space proximity to airborne Wyverns first so players can shoot flying foes effortlessly!
    let bestEnemy: ActiveEnemy | null = null;
    let bestScreenDist = 54; // px magnetic lock radius for flyers
    for (const enemy of this.enemies) {
      if (enemy.dead || !enemy.rig.isFlying) continue;
      const proj = this.projectToScreen(
        _vec3B.set(enemy.rig.group.position.x, 3.25, enemy.rig.group.position.z),
      );
      if (!proj) continue;
      const d = Math.hypot(proj.x - (clientX - rect.left), proj.y - (clientY - rect.top));
      if (d < bestScreenDist) {
        bestScreenDist = d;
        bestEnemy = enemy;
      }
    }

    let tx = 0;
    let ty = 0.95;
    let tz = -10;

    if (bestEnemy) {
      const speedMul = bestEnemy.frozenTimer > 0 ? 0.25 : 1;
      tx = bestEnemy.rig.group.position.x;
      tz = Math.min(bestEnemy.stopZ, bestEnemy.rig.group.position.z + bestEnemy.speed * speedMul * 0.2);
      ty = 3.25;
    } else {
      const hit = _raycaster.ray.intersectPlane(_aimPlane, _intersectPt);
      if (!hit) return;

      tx = THREE.MathUtils.clamp(_intersectPt.x, -11.5, 11.5);
      tz = THREE.MathUtils.clamp(_intersectPt.z, -38.5, 8.6);
      ty = 0.95;

      // Ground magnetic aim assist
      let bestDistSq = 2.75 * 2.75;
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.rig.isFlying) continue;
        const dx = enemy.rig.group.position.x - tx;
        const dz = enemy.rig.group.position.z - tz;
        const distSq = dx * dx + dz * dz;
        const assistR = enemy.rig.hitRadius + 1.4;
        if (distSq < assistR * assistR && distSq < bestDistSq) {
          bestDistSq = distSq;
          bestEnemy = enemy;
        }
      }

      if (bestEnemy) {
        const speedMul = bestEnemy.frozenTimer > 0 ? 0.25 : 1;
        const leadZ = Math.min(
          bestEnemy.stopZ,
          bestEnemy.rig.group.position.z + bestEnemy.speed * speedMul * 0.2,
        );
        tx = THREE.MathUtils.lerp(tx, bestEnemy.rig.group.position.x, 0.65);
        tz = THREE.MathUtils.lerp(tz, leadZ, 0.65);
        ty = bestEnemy.rig.height * 0.58;
      }
    }

    this.aimWorldPoint.set(tx, ty, tz);
    this.reticleGroup.position.set(tx, bestEnemy?.rig.isFlying ? 3.2 : 0.04, tz);
    this.updateTrajectoryPreview();
  }

  private computeArrowVelocity(
    origin: THREE.Vector3,
    target: THREE.Vector3,
    out: THREE.Vector3,
    speedFactor = 39.5,
  ): number {
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const dz = target.z - origin.z;
    const horizDist = Math.hypot(dx, dz);
    const flightTime = THREE.MathUtils.clamp(horizDist / speedFactor, 0.19, 0.88);

    out.set(
      dx / flightTime,
      (dy + 0.5 * GRAVITY * flightTime * flightTime) / flightTime,
      dz / flightTime,
    );
    return flightTime;
  }

  private updateTrajectoryPreview(): void {
    if (!this.isPointerDown || this.phase !== 'playing' || this.paused) {
      this.hideAimGuides();
      return;
    }

    const weapon = getWeaponDef(this.inventory.loadout.weapon);
    const speedFactor = weapon.kind === 'crossbow' ? 46 : 39.5;
    const flightTime = this.computeArrowVelocity(BOW_ORIGIN, this.aimWorldPoint, _vec3A, speedFactor);
    const count = this.trajectoryDots.length;
    for (let i = 0; i < count; i++) {
      const t = ((i + 1) / (count + 1)) * flightTime;
      const dot = this.trajectoryDots[i];
      dot.position.set(
        BOW_ORIGIN.x + _vec3A.x * t,
        BOW_ORIGIN.y + _vec3A.y * t - 0.5 * GRAVITY * t * t,
        BOW_ORIGIN.z + _vec3A.z * t,
      );
      dot.scale.setScalar(1.0 - (i / count) * 0.45);
      dot.visible = true;
    }
  }

  private fireVolley(): void {
    const count = getArrowCount(this.upgrades.multishotLevel);
    const damage = computeEffectiveArrowDamage(this.upgrades.powerLevel, this.inventory.loadout);
    const arrowDef = getArrowDef(this.inventory.loadout.arrow);
    const weapon = getWeaponDef(this.inventory.loadout.weapon);
    const hero = getHeroDef(this.inventory.loadout.hero);
    const isCrossbow = weapon.kind === 'crossbow';
    const speedFactor = isCrossbow ? 46 : 39.5;

    this.sound.playBowShoot(count, isCrossbow);
    this.bowRecoil = 1.0;
    this.fovKick = Math.max(this.fovKick, isCrossbow ? 1.0 : 0.6);

    const pierceCount =
      arrowDef.id === 'diamond' ? 3 : hero.innateEffect === 'pierce' ? 2 : 1;

    for (let i = 0; i < count; i++) {
      const offsetIndex = i - (count - 1) / 2;
      const spreadX = offsetIndex * 1.15;
      const spreadZ = Math.abs(offsetIndex) * 0.34;

      _vec3B.set(
        this.aimWorldPoint.x + spreadX,
        this.aimWorldPoint.y,
        this.aimWorldPoint.z + spreadZ,
      );

      const velocity = new THREE.Vector3();
      this.computeArrowVelocity(BOW_ORIGIN, _vec3B, velocity, speedFactor);

      const mesh = createGlowingArrowMesh(arrowDef, isCrossbow);
      mesh.position.copy(BOW_ORIGIN);
      mesh.position.x += offsetIndex * 0.14;
      _vec3C.copy(mesh.position).add(velocity);
      mesh.lookAt(_vec3C);
      this.scene.add(mesh);

      this.arrows.push({
        mesh,
        velocity,
        damage,
        arrowType: arrowDef.id,
        pierceLeft: pierceCount,
        hitIds: new Set<number>(),
        age: 0,
        stuck: false,
        stuckTimer: 0,
        fromTurret: false,
      });
    }

    this.spawnBurst(BOW_ORIGIN, arrowDef.coreColor, 5, 3.0);
  }

  private fireWatchtowerTurrets(): void {
    if (this.upgrades.turretLevel <= 0) return;
    const live = this.enemies.filter((e) => !e.dead);
    if (live.length === 0) return;

    // Pick closest enemy to castle gate
    live.sort((a, b) => b.rig.group.position.z - a.rig.group.position.z);
    const activeCount = this.upgrades.turretLevel >= 2 ? 2 : 1;
    const turretDamage = Math.round(
      26 + this.upgrades.turretLevel * 18 + this.upgrades.powerLevel * 8,
    );
    const arrowDef = getArrowDef(this.inventory.loadout.arrow);

    for (let t = 0; t < activeCount; t++) {
      const target = live[t % live.length];
      const turretX = t === 0 ? -7.0 : 7.0;
      const origin = new THREE.Vector3(turretX, 5.8, CASTLE_Z - 1.5);
      const aimPos = new THREE.Vector3(
        target.rig.group.position.x,
        target.rig.isFlying ? 3.2 : target.rig.height * 0.55,
        Math.min(target.stopZ, target.rig.group.position.z + 1.0),
      );

      const turretObj = this.castle.turretHeads[t];
      if (turretObj) {
        turretObj.lookAt(aimPos.x, 5.8, aimPos.z);
      }

      const velocity = new THREE.Vector3();
      this.computeArrowVelocity(origin, aimPos, velocity, 44);

      const mesh = createGlowingArrowMesh(arrowDef, true);
      mesh.position.copy(origin);
      mesh.scale.setScalar(0.85);
      _vec3C.copy(origin).add(velocity);
      mesh.lookAt(_vec3C);
      this.scene.add(mesh);

      this.arrows.push({
        mesh,
        velocity,
        damage: turretDamage,
        arrowType: arrowDef.id,
        pierceLeft: 1,
        hitIds: new Set<number>(),
        age: 0,
        stuck: false,
        stuckTimer: 0,
        fromTurret: true,
      });
    }

    this.sound.playTurretFire();
  }

  private spawnEnemyArcaneBolt(enemy: ActiveEnemy): void {
    const startPos = new THREE.Vector3(
      enemy.rig.group.position.x,
      1.8,
      enemy.rig.group.position.z + 0.6,
    );
    const targetPos = new THREE.Vector3((Math.random() - 0.5) * 3.5, 2.2, CASTLE_Z - 1.5);
    const dir = targetPos.sub(startPos).normalize();

    const mat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    const mesh = new THREE.Mesh(this.enemyBoltGeo, mat);
    mesh.position.copy(startPos);
    this.scene.add(mesh);

    this.enemyBolts.push({
      mesh,
      velocity: dir.multiplyScalar(15.5),
      damage: enemy.damage,
      age: 0,
    });
  }

  private spawnLightningArc(from: THREE.Vector3, to: THREE.Vector3): void {
    const pts: THREE.Vector3[] = [];
    const segments = 6;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      if (i > 0 && i < segments) {
        p.x += (Math.random() - 0.5) * 0.9;
        p.y += (Math.random() - 0.5) * 0.8;
        p.z += (Math.random() - 0.5) * 0.9;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0xe9d5ff,
      transparent: true,
      opacity: 1,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.lightningArcs.push({ line, material: mat, age: 0, duration: 0.24 });
  }

  private spawnMeteor(targetPos: THREE.Vector3, delay: number, damage: number): void {
    const meteorGroup = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({
        color: 0x3b1a14,
        emissive: new THREE.Color(0xff4e00),
        emissiveIntensity: 2.2,
        roughness: 0.4,
      }),
    );
    meteorGroup.add(core);

    const flameTail = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 3.8, 8),
      new THREE.MeshBasicMaterial({
        color: 0xff8c1a,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    flameTail.position.set(0.7, 2.2, -0.7);
    flameTail.rotation.set(0.32, 0, -0.32);
    meteorGroup.add(flameTail);

    const startPos = new THREE.Vector3(targetPos.x + 8, 28, targetPos.z - 8);
    meteorGroup.position.copy(startPos);
    meteorGroup.visible = false;
    this.scene.add(meteorGroup);

    const dir = targetPos.clone().sub(startPos).normalize();
    this.meteors.push({
      mesh: meteorGroup,
      targetPos,
      velocity: dir.multiplyScalar(39),
      delay,
      damage,
    });
  }

  private spawnShockwave(
    pos: THREE.Vector3,
    hexColor: number,
    maxRadius: number,
    duration: number,
  ): void {
    const geo = new THREE.RingGeometry(0.72, 1.0, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(pos);
    this.scene.add(mesh);

    this.shockwaves.push({
      mesh,
      material: mat,
      age: 0,
      duration,
      maxRadius,
    });
  }

  private spawnBurst(
    origin: THREE.Vector3,
    hexColor: number,
    count: number,
    speed: number,
    gravity = 16,
  ): void {
    const maxTotal = this.isSoftwareGl ? 70 : 165;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= maxTotal) break;
      const mat = new THREE.MeshBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(origin);
      const startScale = 0.55 + Math.random() * 0.9;
      mesh.scale.setScalar(startScale);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const elev = 0.35 + Math.random() * 0.95;
      const spd = speed * (0.45 + Math.random() * 0.85);

      this.particles.push({
        mesh,
        material: mat,
        velocity: new THREE.Vector3(Math.cos(angle) * spd, elev * spd, Math.sin(angle) * spd),
        life: 0,
        maxLife: 0.34 + Math.random() * 0.36,
        gravity,
        startScale,
      });
    }
  }

  private applyElementalArrowEffect(
    arrowType: ArrowTypeId,
    primaryEnemy: ActiveEnemy,
    impactPos: THREE.Vector3,
    baseDamage: number,
  ): void {
    const hero = getHeroDef(this.inventory.loadout.hero);

    // Fire AoE Splash + Burn
    if (arrowType === 'fire' || hero.innateEffect === 'burn') {
      this.sound.playFireSplash();
      this.spawnBurst(impactPos, 0xff5a1f, 10, 6.0);
      this.spawnShockwave(
        new THREE.Vector3(impactPos.x, 0.2, impactPos.z),
        0xff6b1a,
        3.6,
        0.34,
      );
      const splashDmg = Math.round(baseDamage * 0.42);
      for (const other of this.enemies) {
        if (other.dead) continue;
        const d = Math.hypot(
          other.rig.group.position.x - impactPos.x,
          other.rig.group.position.z - impactPos.z,
        );
        if (d <= 3.6 + other.rig.hitRadius) {
          other.burnTimer = 3.2;
          other.burnDps = Math.max(other.burnDps, Math.round(baseDamage * 0.22));
          other.rig.burnGlow.visible = true;
          if (other.id !== primaryEnemy.id) {
            this.damageEnemy(other, splashDmg, false, false);
          }
        }
      }
    }

    // Frost Chill Slow
    if (arrowType === 'frost' || hero.innateEffect === 'slow') {
      primaryEnemy.frozenTimer = Math.max(primaryEnemy.frozenTimer, 3.0);
      primaryEnemy.rig.iceShell.visible = true;
      this.spawnBurst(impactPos, 0x7beeff, 7, 4.2);
    }

    // Chain Lightning to 2 nearby enemies
    if (arrowType === 'lightning') {
      this.sound.playLightningZap();
      this.triggerImpactFlash(0xc084fc, 5.5);
      const candidates = this.enemies
        .filter((e) => !e.dead && e.id !== primaryEnemy.id)
        .map((e) => ({
          enemy: e,
          dist: Math.hypot(
            e.rig.group.position.x - primaryEnemy.rig.group.position.x,
            e.rig.group.position.z - primaryEnemy.rig.group.position.z,
          ),
        }))
        .filter((c) => c.dist <= 9.5)
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 2);

      let prevPoint = impactPos.clone();
      const chainDmg = Math.round(baseDamage * 0.62);
      for (const c of candidates) {
        const nextPt = new THREE.Vector3(
          c.enemy.rig.group.position.x,
          c.enemy.rig.isFlying ? 3.2 : c.enemy.rig.height * 0.65,
          c.enemy.rig.group.position.z,
        );
        this.spawnLightningArc(prevPoint, nextPt);
        this.spawnBurst(nextPt, 0xd8b4fe, 7, 4.8);
        this.damageEnemy(c.enemy, chainDmg, false, false, 'lightning');
        prevPoint = nextPt;
      }
    }
  }

  private damageEnemy(
    enemy: ActiveEnemy,
    amount: number,
    isCrit: boolean,
    playSound = true,
    overrideFloatKind?: FloatingTextEvent['kind'],
  ): void {
    if (enemy.dead) return;

    enemy.hp -= amount;
    enemy.hitFlashTimer = 0.12;
    for (const mat of enemy.rig.flashMaterials) {
      mat.emissive.setHex(isCrit ? 0xffaa22 : 0x883322);
      mat.emissiveIntensity = 0.85;
    }

    const hitY = enemy.rig.isFlying ? 3.25 : enemy.rig.height * 0.72;
    const hitPos = _vec3C.set(enemy.rig.group.position.x, hitY, enemy.rig.group.position.z);

    if (playSound) {
      this.sound.playEnemyHit(enemy.type === 'knight' || enemy.type === 'boss', isCrit);
    }

    this.emitFloatingTextAtWorld(
      hitPos,
      isCrit ? `${amount}!` : `${amount}`,
      overrideFloatKind || (isCrit ? 'crit' : 'damage'),
    );

    if (enemy.hp <= 0) {
      enemy.dead = true;
      this.defeatedInWave += 1;
      this.kills += 1;
      this.combo += 1;
      this.comboTimer = 2.8;

      const armor = getArmorDef(this.inventory.loadout.armor);
      const comboBonus = Math.min(12, Math.floor(this.combo / 5));
      const goldGain = Math.round((enemy.goldReward + comboBonus) * (1 + armor.goldBonusPct));
      this.gold += goldGain;
      this.score += enemy.scoreReward + this.combo * 8;

      // Diamond Drop check!
      let diamondDrop = enemy.diamondGuarantee;
      if (diamondDrop === 0 && Math.random() < enemy.diamondChance) {
        diamondDrop = 1;
      }
      if (diamondDrop > 0) {
        this.inventory.diamonds += diamondDrop;
        this.saveInventory();
        this.sound.playDiamondPickup();
        this.spawnBurst(hitPos, 0x38bdf8, 12, 7.0, 14);
        this.emitFloatingTextAtWorld(
          new THREE.Vector3(enemy.rig.group.position.x, hitY + 1.0, enemy.rig.group.position.z),
          `+${diamondDrop} 💎`,
          'diamond',
        );
      }

      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        try {
          localStorage.setItem(STORAGE_BEST_SCORE, String(this.bestScore));
        } catch {
          // ignore
        }
      }

      const burstColor =
        enemy.type === 'boss'
          ? 0xff5a1f
          : enemy.type === 'wyvern'
            ? 0xa855f7
            : enemy.type === 'skeleton'
              ? 0xe2e8f0
              : enemy.type === 'knight'
                ? 0x94a3b8
                : 0x56c74b;
      this.spawnBurst(hitPos, burstColor, enemy.type === 'boss' ? 32 : 12, enemy.type === 'boss' ? 9 : 5.5);
      this.spawnBurst(hitPos, 0xffd23f, enemy.type === 'boss' ? 18 : 6, 6.2, 19);

      if (enemy.type === 'boss') {
        this.cameraShake = Math.max(this.cameraShake, 0.8);
        this.triggerImpactFlash(0xff7722, 9);
        this.spawnShockwave(
          new THREE.Vector3(enemy.rig.group.position.x, 0.2, enemy.rig.group.position.z),
          0xff7722,
          12,
          0.65,
        );
      }

      this.sound.playEnemyDefeat(enemy.type === 'boss');
      this.emitFloatingTextAtWorld(
        _vec3B.set(enemy.rig.group.position.x, hitY + 0.55, enemy.rig.group.position.z),
        `+${goldGain}g`,
        'gold',
      );

      this.disposeObjectGroup(enemy.rig.group);
      this.scene.remove(enemy.rig.group);
    }
  }

  private damageCastle(rawAmount: number, attacker?: ActiveEnemy): void {
    if (this.phase !== 'playing') return;

    const armor = getArmorDef(this.inventory.loadout.armor);
    const barricadeReduction = Math.min(0.42, this.upgrades.barricadeLevel * 0.085);
    const totalReduction = Math.min(0.65, armor.castleArmorPct + barricadeReduction);
    const amount = Math.max(1, Math.round(rawAmount * (1 - totalReduction)));

    // Iron Barricade reflects spike damage back to melee attackers!
    if (attacker && !attacker.isRanged && !attacker.rig.isFlying && this.upgrades.barricadeLevel > 0) {
      const spikeDmg = 10 + this.upgrades.barricadeLevel * 9;
      this.damageEnemy(attacker, spikeDmg, false, false);
    }

    this.castleHp = Math.max(0, this.castleHp - amount);
    this.gateFlashTimer = 0.22;
    this.cameraShake = Math.max(this.cameraShake, 0.44);
    this.sound.playCastleHit();
    this.spawnBurst(new THREE.Vector3((Math.random() - 0.5) * 3, 1.8, CASTLE_Z - 1.9), 0xd98a4a, 8, 4.4);
    this.emitFloatingTextAtWorld(new THREE.Vector3(0, 3.6, CASTLE_Z - 1.8), `-${amount}`, 'gate');

    if (this.castleHp <= 0) {
      this.phase = 'gameover';
      this.paused = false;
      this.isPointerDown = false;
      this.activePointerId = null;
      this.hideAimGuides();
      this.sound.playGameOver();
      this.emitHud();
    }
  }

  private emitFloatingTextAtWorld(
    worldPos: THREE.Vector3,
    text: string,
    kind: FloatingTextEvent['kind'],
  ): void {
    const projected = this.projectToScreen(worldPos);
    if (!projected) return;
    this.callbacks.onFloatingText({
      id: this.nextFloatId++,
      text,
      screenX: projected.x,
      screenY: projected.y,
      kind,
    });
  }

  private projectToScreen(worldPos: THREE.Vector3): { x: number; y: number } | null {
    _vec3A.copy(worldPos).project(this.camera);
    if (_vec3A.z > 1) return null;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    return {
      x: (_vec3A.x + 1) * 0.5 * width,
      y: (-_vec3A.y + 1) * 0.5 * height,
    };
  }

  private updateAmbientWeather(dt: number): void {
    const zone = getZoneDef(this.inventory.loadout.zone);
    const posAttr = this.environmentRig.weatherPoints.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const vel = this.environmentRig.weatherVelocities;

    for (let i = 0; i < arr.length / 3; i++) {
      const ix = i * 3;
      const iy = ix + 1;
      const iz = ix + 2;

      if (zone.weatherKind === 'snow') {
        arr[ix] += Math.sin(this.elapsedTime * 1.4 + i) * dt * 0.9;
        arr[iy] -= vel[iy] * dt * 2.2;
        if (arr[iy] < 0.3) arr[iy] = 17;
      } else if (zone.weatherKind === 'embers') {
        arr[ix] += Math.cos(this.elapsedTime * 2.1 + i) * dt * 1.1;
        arr[iy] += vel[iy] * dt * 2.4;
        if (arr[iy] > 18) arr[iy] = 0.6;
      } else {
        arr[ix] += Math.sin(this.elapsedTime * 1.1 + i * 0.7) * dt * 0.65;
        arr[iy] += Math.cos(this.elapsedTime * 1.3 + i * 0.5) * dt * 0.45;
        arr[iz] += vel[iz] * dt * 0.35;
        if (arr[iz] > 18) arr[iz] = -40;
        if (arr[iz] < -42) arr[iz] = 16;
      }
    }
    posAttr.needsUpdate = true;
  }

  private updateSimulation(dt: number): void {
    this.elapsedTime += dt;

    // 1. Live Torch Flicker, Banners, Hero Floating Orb, Impact Flash & 3D Weather
    const flicker =
      4.0 + Math.sin(this.elapsedTime * 15) * 0.65 + Math.cos(this.elapsedTime * 23) * 0.4;
    this.castle.brazierLight.intensity = flicker;
    for (let i = 0; i < this.castle.flames.length; i++) {
      this.castle.flames[i].scale.set(
        1,
        0.9 + Math.sin(this.elapsedTime * 18 + i * 2.1) * 0.16,
        1,
      );
    }
    for (let i = 0; i < this.castle.banners.length; i++) {
      this.castle.banners[i].rotation.x = Math.sin(this.elapsedTime * 2.8 + i) * 0.08;
    }
    if (this.archer.floatingOrb) {
      this.archer.floatingOrb.rotation.y += dt * 2.6;
      this.archer.floatingOrb.rotation.x += dt * 1.5;
    }
    if (this.flashLight.intensity > 0.05) {
      this.flashLight.intensity = THREE.MathUtils.damp(this.flashLight.intensity, 0, 10, dt);
    }
    this.updateAmbientWeather(dt);

    if (this.gateFlashTimer > 0) {
      this.gateFlashTimer = Math.max(0, this.gateFlashTimer - dt);
      this.castle.gateMaterial.emissive.setHex(0x991b1b);
      this.castle.gateMaterial.emissiveIntensity = (this.gateFlashTimer / 0.22) * 1.4;
    } else {
      this.castle.gateMaterial.emissiveIntensity = 0;
    }

    // 2. 4D Reactive Camera Choreography (Parallax sway + dynamic FOV kick + shake)
    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      Math.max(1, this.container.clientHeight || window.innerHeight);

    if (this.phase === 'title') {
      const angle = Math.sin(this.elapsedTime * 0.26) * 0.48;
      this.camPosTarget.set(Math.sin(angle) * 14, 11.4, 21.5 + Math.cos(angle) * 2.5);
      this.camLookTarget.set(0, 3.6, 4.5);
      this.archer.upperBody.rotation.y = Math.sin(this.elapsedTime * 0.7) * 0.35;
    } else {
      const portraitOffset = aspect < 0.78 ? 2.4 : 0;
      const aimParallaxX = this.isPointerDown ? THREE.MathUtils.clamp(this.aimWorldPoint.x * 0.11, -1.2, 1.2) : 0;
      const aimParallaxZ = this.isPointerDown ? THREE.MathUtils.clamp((this.aimWorldPoint.z + 10) * 0.03, -0.7, 0.7) : 0;
      this.camPosTarget.set(
        aimParallaxX,
        13.6 + portraitOffset * 0.7,
        22.8 + portraitOffset + aimParallaxZ,
      );
      this.camLookTarget.set(aimParallaxX * 0.45, 1.5, -8.5);
    }

    const camLambda = 4.4;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camPosTarget.x, camLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camPosTarget.y, camLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camPosTarget.z, camLambda, dt);

    this.camLookCurrent.x = THREE.MathUtils.damp(this.camLookCurrent.x, this.camLookTarget.x, camLambda, dt);
    this.camLookCurrent.y = THREE.MathUtils.damp(this.camLookCurrent.y, this.camLookTarget.y, camLambda, dt);
    this.camLookCurrent.z = THREE.MathUtils.damp(this.camLookCurrent.z, this.camLookTarget.z, camLambda, dt);

    if (this.fovKick > 0.01) {
      this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 7.5, dt);
      this.camera.fov = this.baseFov + this.fovKick;
      this.camera.updateProjectionMatrix();
    } else if (Math.abs(this.camera.fov - this.baseFov) > 0.05) {
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.cameraShake > 0.002) {
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.75;
    }
    this.camera.lookAt(this.camLookCurrent);

    if (this.phase !== 'playing' || this.paused) {
      this.updateParticles(dt);
      this.updateShockwaves(dt);
      this.updateLightningArcs(dt);
      return;
    }

    // 3. Cooldowns & Timers
    if (this.freezeCooldown > 0) this.freezeCooldown = Math.max(0, this.freezeCooldown - dt);
    if (this.freezeActiveRemaining > 0) {
      this.freezeActiveRemaining = Math.max(0, this.freezeActiveRemaining - dt);
    }
    if (this.meteorCooldown > 0) this.meteorCooldown = Math.max(0, this.meteorCooldown - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }

    // Auto-Ballista Watchtower Turrets
    if (this.upgrades.turretLevel > 0) {
      this.turretFireTimer -= dt;
      if (this.turretFireTimer <= 0) {
        this.fireWatchtowerTurrets();
        this.turretFireTimer = Math.max(0.55, 1.45 - this.upgrades.turretLevel * 0.22);
      }
    }

    // 4. Archer Aiming, Bowstring Flex & Auto-Volley Cadence
    const aimYaw = Math.atan2(
      -(this.aimWorldPoint.x - this.archer.group.position.x),
      -(this.aimWorldPoint.z - this.archer.group.position.z),
    );
    this.archer.upperBody.rotation.y = THREE.MathUtils.damp(
      this.archer.upperBody.rotation.y,
      THREE.MathUtils.clamp(aimYaw, -1.15, 1.15),
      16,
      dt,
    );

    if (this.fireTimer > 0) this.fireTimer -= dt;
    if (this.isPointerDown) {
      this.reticleGroup.rotation.y += dt * 2.6;
      this.bowDrawAmount = THREE.MathUtils.damp(this.bowDrawAmount, 1, 14, dt);
      if (this.fireTimer <= 0) {
        this.fireVolley();
        this.fireTimer = computeFireCooldown(this.inventory.loadout);
      }
      this.updateTrajectoryPreview();
    } else {
      this.bowDrawAmount = THREE.MathUtils.damp(this.bowDrawAmount, 0, 12, dt);
    }

    this.bowRecoil = THREE.MathUtils.damp(this.bowRecoil, 0, 16, dt);
    const pull = Math.max(0, this.bowDrawAmount - this.bowRecoil * 0.85);
    this.archer.nockedArrow.position.z = pull * 0.34;
    this.archer.bowStringTop.rotation.x = pull * 0.34;
    this.archer.bowStringBottom.rotation.x = -pull * 0.34;

    // 5. Spawn Queue
    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      this.spawnQueue[i].delay -= dt;
      if (this.spawnQueue[i].delay <= 0) {
        const entry = this.spawnQueue.splice(i, 1)[0];
        this.spawnEnemy(entry);
      }
    }

    // 6. Update Enemies (Ground, Ranged Skeletons, Airborne Wyverns & Bosses)
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          for (const mat of e.rig.flashMaterials) {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
      }

      // Burn DoT ticks
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTickAccum += dt;
        e.rig.burnGlow.rotation.y += dt * 8;
        if (e.burnTickAccum >= 0.65) {
          e.burnTickAccum = 0;
          this.damageEnemy(e, Math.max(6, e.burnDps), false, false);
          if (e.dead) {
            this.enemies.splice(i, 1);
            continue;
          }
        }
        if (e.burnTimer <= 0) {
          e.rig.burnGlow.visible = false;
        }
      }

      let speedMul = 1;
      if (e.frozenTimer > 0) {
        e.frozenTimer -= dt;
        speedMul = 0.22;
        if (e.frozenTimer <= 0) {
          e.rig.iceShell.visible = false;
        }
      }

      const pos = e.rig.group.position;
      if (pos.z < e.stopZ) {
        const step = e.speed * speedMul * dt;
        pos.z = Math.min(e.stopZ, pos.z + step);
        if (pos.z > -4 && Math.abs(pos.x) > 4.4) {
          pos.x = THREE.MathUtils.damp(pos.x, Math.sign(pos.x) * 3.8, 0.9 * speedMul, dt);
        }

        const strideRate =
          e.type === 'wyvern' ? 10 : e.type === 'goblin' ? 12 : e.type === 'orc' ? 8.5 : e.type === 'knight' ? 6.5 : 4.2;
        e.animPhase += dt * strideRate * speedMul;
        const swing = Math.sin(e.animPhase);

        if (e.rig.isFlying) {
          e.rig.bodyGroup.position.y = 3.25 + Math.sin(e.animPhase * 0.65) * 0.42;
          if (e.rig.leftWing) e.rig.leftWing.rotation.z = swing * 0.62;
          if (e.rig.rightWing) e.rig.rightWing.rotation.z = -swing * 0.62;
        } else {
          e.rig.leftLeg.rotation.x = swing * 0.58;
          e.rig.rightLeg.rotation.x = -swing * 0.58;
          e.rig.leftArm.rotation.x = -swing * 0.4;
          e.rig.rightArm.rotation.x = swing * 0.45;
          e.rig.bodyGroup.position.y = Math.abs(swing) * (e.type === 'boss' ? 0.22 : 0.1);
        }
      } else {
        if (e.rig.isFlying) {
          e.animPhase += dt * 9 * speedMul;
          const flap = Math.sin(e.animPhase);
          if (e.rig.leftWing) e.rig.leftWing.rotation.z = flap * 0.62;
          if (e.rig.rightWing) e.rig.rightWing.rotation.z = -flap * 0.62;
          e.rig.bodyGroup.position.y = 3.25 + flap * 0.35;
        } else {
          e.rig.leftLeg.rotation.x = 0;
          e.rig.rightLeg.rotation.x = 0;
        }

        e.attackTimer -= dt * speedMul;
        const attackSwing = Math.max(0, 1 - e.attackTimer / e.attackCooldown);
        e.rig.rightArm.rotation.x = -Math.sin(attackSwing * Math.PI) * 1.45;

        if (e.attackTimer <= 0) {
          e.attackTimer = e.attackCooldown;
          if (e.isRanged) {
            this.spawnEnemyArcaneBolt(e);
          } else {
            this.damageCastle(e.damage, e);
          }
        }
      }
    }

    // 7. Update Enemy Arcane Bolts
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      b.age += dt;
      b.mesh.position.addScaledVector(b.velocity, dt);
      b.mesh.rotation.y += dt * 8;
      if (b.mesh.position.z >= CASTLE_Z - 1.65 || b.age > 3.5) {
        if (b.mesh.position.z >= CASTLE_Z - 1.65) {
          this.damageCastle(b.damage);
        }
        this.scene.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.enemyBolts.splice(i, 1);
      }
    }

    // 8. Update Arrows & Collisions (Supports Piercing, Elemental Splash, Crit Roll)
    const heroDef = getHeroDef(this.inventory.loadout.hero);
    const armorDef = getArmorDef(this.inventory.loadout.armor);
    const totalCritChance = Math.min(0.75, heroDef.critChance + armorDef.critBonus);

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.age += dt;

      if (a.stuck) {
        a.stuckTimer -= dt;
        if (a.stuckTimer <= 0) {
          this.disposeObjectGroup(a.mesh);
          this.scene.remove(a.mesh);
          this.arrows.splice(i, 1);
        }
        continue;
      }

      a.velocity.y -= GRAVITY * dt;
      a.mesh.position.addScaledVector(a.velocity, dt);
      _vec3A.copy(a.mesh.position).add(a.velocity);
      a.mesh.lookAt(_vec3A);

      let consumed = false;
      for (const e of this.enemies) {
        if (e.dead || a.hitIds.has(e.id)) continue;
        const ep = e.rig.group.position;
        const dx = a.mesh.position.x - ep.x;
        const dz = a.mesh.position.z - ep.z;
        const r = e.rig.hitRadius + 0.36;
        const minY = e.rig.isFlying ? 1.8 : -0.2;
        const maxY = e.rig.isFlying ? 4.8 : e.rig.height + 0.45;

        if (
          dx * dx + dz * dz <= r * r &&
          a.mesh.position.y >= minY &&
          a.mesh.position.y <= maxY
        ) {
          a.hitIds.add(e.id);
          const headshot = !e.rig.isFlying && a.mesh.position.y >= e.rig.height * 0.65;
          const isCrit = headshot || Math.random() < totalCritChance;
          const finalDmg = isCrit ? Math.round(a.damage * 1.65) : a.damage;

          const arrowDef = getArrowDef(a.arrowType);
          this.spawnBurst(a.mesh.position, isCrit ? 0xffe45c : arrowDef.coreColor, isCrit ? 9 : 5, 4.4);
          this.damageEnemy(e, finalDmg, isCrit);
          if (!a.fromTurret) {
            this.applyElementalArrowEffect(a.arrowType, e, a.mesh.position.clone(), finalDmg);
          }

          a.pierceLeft -= 1;
          if (a.pierceLeft <= 0) {
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        this.disposeObjectGroup(a.mesh);
        this.scene.remove(a.mesh);
        this.arrows.splice(i, 1);
        continue;
      }

      if (a.mesh.position.y <= 0.12 || a.age > 3.2) {
        a.mesh.position.y = 0.12;
        a.stuck = true;
        a.stuckTimer = 0.72;
        this.spawnBurst(a.mesh.position, 0x9b8362, 3, 2.2);
      }
    }

    // 9. Update Meteors
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (m.delay > 0) {
        m.delay -= dt;
        if (m.delay <= 0) m.mesh.visible = true;
        continue;
      }

      m.mesh.position.addScaledVector(m.velocity, dt);
      m.mesh.rotation.x += dt * 4.5;
      m.mesh.rotation.z += dt * 3.2;

      if (m.mesh.position.y <= 0.55) {
        const impactPos = _vec3B.set(m.mesh.position.x, 0.25, m.mesh.position.z);
        this.sound.playMeteorImpact();
        this.cameraShake = Math.max(this.cameraShake, 0.56);
        this.triggerImpactFlash(0xff6b1a, 8.5);
        this.spawnBurst(impactPos, 0xff6b1a, 16, 8.8);
        this.spawnBurst(impactPos, 0xffe066, 8, 6.2);
        this.spawnShockwave(impactPos, 0xff621a, 6.5, 0.55);

        const blastRadius = 6.4;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dist = Math.hypot(
            e.rig.group.position.x - impactPos.x,
            e.rig.group.position.z - impactPos.z,
          );
          if (dist <= blastRadius + e.rig.hitRadius) {
            this.damageEnemy(e, m.damage, false, false);
          }
        }

        this.disposeObjectGroup(m.mesh);
        this.scene.remove(m.mesh);
        this.meteors.splice(i, 1);
      }
    }

    // 10. Particles, Shockwaves & Lightning Arcs
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    this.updateLightningArcs(dt);

    // 11. Wave Completion + Gold & Diamond Milestone Reward
    if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      if (this.waveClearDelay <= 0) {
        this.waveClearDelay = 2.0;
        const waveGoldBonus = 32 + this.wave * 14;
        const waveDiamondBonus = 2 + Math.floor(this.wave / 2);
        this.gold += waveGoldBonus;
        this.inventory.diamonds += waveDiamondBonus;
        this.saveInventory();
        this.score += this.wave * 160;
        this.sound.playWaveClear();
        this.emitFloatingTextAtWorld(
          new THREE.Vector3(0, 5.4, 2),
          `WAVE ${this.wave} CLEAR +${waveGoldBonus}g`,
          'gold',
        );
        this.emitFloatingTextAtWorld(
          new THREE.Vector3(0, 6.6, 2),
          `+${waveDiamondBonus} 💎`,
          'diamond',
        );
      } else {
        this.waveClearDelay -= dt;
        if (this.waveClearDelay <= 0) {
          this.startWave(this.wave + 1);
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      p.velocity.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      if (p.mesh.position.y < 0.08) {
        p.mesh.position.y = 0.08;
        p.velocity.y *= -0.35;
      }
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.startScale * ratio);
      p.material.opacity = ratio;
    }
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.duration) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = sw.age / sw.duration;
      const eased = 1 - Math.pow(1 - t, 3);
      sw.mesh.scale.setScalar(1 + eased * sw.maxRadius);
      sw.material.opacity = (1 - t) * 0.82;
    }
  }

  private updateLightningArcs(dt: number): void {
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.age += dt;
      if (arc.age >= arc.duration) {
        this.scene.remove(arc.line);
        arc.line.geometry.dispose();
        arc.material.dispose();
        this.lightningArcs.splice(i, 1);
        continue;
      }
      arc.material.opacity = 1 - arc.age / arc.duration;
    }
  }

  private emitHud(): void {
    const enemyBars: EnemyHealthOverlay[] = [];
    let bossOverlay: HudSnapshot['bossOverlay'] = null;

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.type === 'boss') {
        bossOverlay = { name: e.label, hp: Math.max(0, e.hp), maxHp: e.maxHp };
      }
      if (e.hp < e.maxHp || e.type === 'boss' || e.frozenTimer > 0 || e.burnTimer > 0) {
        const barY = e.rig.isFlying ? 4.4 : e.rig.height + 0.58;
        const pos = this.projectToScreen(
          _vec3B.set(e.rig.group.position.x, barY, e.rig.group.position.z),
        );
        if (pos) {
          enemyBars.push({
            id: e.id,
            type: e.type,
            label: e.label,
            hp: Math.max(0, e.hp),
            maxHp: e.maxHp,
            screenX: pos.x,
            screenY: pos.y,
            frozen: e.frozenTimer > 0,
            burning: e.burnTimer > 0,
          });
        }
      }
    }

    const total = Math.max(1, this.totalWaveEnemies);
    const snapshot: HudSnapshot = {
      phase: this.phase,
      paused: this.paused,
      wave: this.wave,
      waveProgress: THREE.MathUtils.clamp(this.defeatedInWave / total, 0, 1),
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      gold: this.gold,
      diamonds: this.inventory.diamonds,
      score: this.score,
      bestWave: this.bestWave,
      bestScore: this.bestScore,
      kills: this.kills,
      castleHp: this.castleHp,
      castleMaxHp: this.castleMaxHp,
      upgrades: { ...this.upgrades },
      inventory: {
        ...this.inventory,
        loadout: { ...this.inventory.loadout },
      },
      skills: {
        freezeRemaining: this.freezeCooldown,
        freezeDuration: this.freezeMaxCooldown,
        freezeActiveRemaining: this.freezeActiveRemaining,
        meteorRemaining: this.meteorCooldown,
        meteorDuration: this.meteorMaxCooldown,
      },
      bossOverlay,
      enemyBars,
      waveBanner: this.waveBanner,
      arrowDamage: computeEffectiveArrowDamage(this.upgrades.powerLevel, this.inventory.loadout),
      arrowCount: getArrowCount(this.upgrades.multishotLevel),
      combo: this.combo,
      hapticsEnabled: this.sound.isHapticsEnabled(),
    };

    this.callbacks.onHudUpdate(snapshot);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTickMs) / 1000));
      this.lastTickMs = now;

      this.updateSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.baseFov = this.computeFov(width, height);
    this.camera.fov = this.baseFov + this.fovKick;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  private clearDynamicEntities(): void {
    for (const e of this.enemies) {
      this.disposeObjectGroup(e.rig.group);
      this.scene.remove(e.rig.group);
    }
    this.enemies = [];

    for (const a of this.arrows) {
      this.disposeObjectGroup(a.mesh);
      this.scene.remove(a.mesh);
    }
    this.arrows = [];

    for (const b of this.enemyBolts) {
      this.scene.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    }
    this.enemyBolts = [];

    for (const m of this.meteors) {
      this.disposeObjectGroup(m.mesh);
      this.scene.remove(m.mesh);
    }
    this.meteors = [];

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.material.dispose();
    }
    this.particles = [];

    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      sw.material.dispose();
    }
    this.shockwaves = [];

    for (const arc of this.lightningArcs) {
      this.scene.remove(arc.line);
      arc.line.geometry.dispose();
      arc.material.dispose();
    }
    this.lightningArcs = [];

    this.spawnQueue = [];
    this.hideAimGuides();
  }

  private disposeObjectGroup(group: THREE.Object3D): void {
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.boundResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('pointercancel', this.boundPointerUp);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.clearDynamicEntities();
    this.particleGeo.dispose();
    this.enemyBoltGeo.dispose();
    this.textures.dispose();
    this.envRenderTarget?.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (dom.parentElement) {
      dom.parentElement.removeChild(dom);
    }
  }
}
