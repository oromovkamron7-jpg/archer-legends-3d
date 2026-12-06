import * as THREE from 'three';
import {
  getArmorDef,
  getArrowDef,
  getHeroDef,
  getWeaponDef,
  type ArrowDef,
  type ZoneDef,
} from './catalog';
import type { EnemyType, PlayerLoadout } from './types';
import type { ProceduralTextureSet } from './textures';

export interface CastleRig {
  group: THREE.Group;
  gateMesh: THREE.Mesh;
  gateMaterial: THREE.MeshStandardMaterial;
  flames: THREE.Mesh[];
  banners: THREE.Mesh[];
  brazierLight: THREE.PointLight;
  turretHeads: THREE.Group[];
  barricadeGroup: THREE.Group;
}

export interface ArcherRig {
  group: THREE.Group;
  upperBody: THREE.Group;
  bowGroup: THREE.Group;
  nockedArrow: THREE.Group;
  bowStringTop: THREE.Mesh;
  bowStringBottom: THREE.Mesh;
  glowTipMaterial: THREE.MeshStandardMaterial;
  floatingOrb?: THREE.Mesh;
}

export interface EnemyModelRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  iceShell: THREE.Mesh;
  burnGlow: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  height: number;
  hitRadius: number;
  isFlying: boolean;
}

export interface BattlefieldEnvironmentRig {
  group: THREE.Group;
  groundMaterial: THREE.MeshStandardMaterial;
  weatherPoints: THREE.Points;
  weatherVelocities: Float32Array;
  foliageLower: THREE.InstancedMesh;
  foliageUpper: THREE.InstancedMesh;
  rocks: THREE.InstancedMesh;
}

export function createCastleFortress(textures: ProceduralTextureSet): CastleRig {
  const group = new THREE.Group();
  const flames: THREE.Mesh[] = [];
  const banners: THREE.Mesh[] = [];
  const turretHeads: THREE.Group[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.14,
    roughness: 0.86,
    metalness: 0.06,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x3b404c,
    roughness: 0.72,
    metalness: 0.2,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b52,
    roughness: 0.52,
    metalness: 0.25,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe5b84b,
    roughness: 0.28,
    metalness: 0.88,
  });

  const woodDeckMat = new THREE.MeshStandardMaterial({
    color: 0x624229,
    roughness: 0.82,
    metalness: 0.05,
  });

  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xb9222e,
    roughness: 0.75,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const gateMaterial = new THREE.MeshStandardMaterial({
    map: textures.woodGateAlbedo,
    roughness: 0.74,
    metalness: 0.18,
    emissive: new THREE.Color(0x000000),
  });

  // 1. Main Stone Curtain Wall
  const wall = new THREE.Mesh(new THREE.BoxGeometry(16.4, 4.4, 2.8), stoneMat);
  wall.position.set(0, 2.2, 0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.36, 3.25), darkTrimMat);
  cornice.position.set(0, 4.42, 0);
  cornice.castShadow = true;
  cornice.receiveShadow = true;
  group.add(cornice);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.22, 2.5), woodDeckMat);
  deck.position.set(0, 4.65, 0.1);
  deck.receiveShadow = true;
  group.add(deck);

  const merlonGeo = new THREE.BoxGeometry(1.15, 0.92, 0.55);
  for (let i = -6; i <= 6; i += 2) {
    if (i === 0) continue;
    const merlon = new THREE.Mesh(merlonGeo, stoneMat);
    merlon.position.set(i * 1.08, 5.05, -1.32);
    merlon.castShadow = true;
    merlon.receiveShadow = true;
    group.add(merlon);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.66), darkTrimMat);
    cap.position.set(i * 1.08, 5.56, -1.32);
    cap.castShadow = true;
    group.add(cap);
  }

  const centerParapet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 0.55), stoneMat);
  centerParapet.position.set(0, 4.86, -1.32);
  centerParapet.castShadow = true;
  group.add(centerParapet);

  // 2. Iron-bound Gatehouse Archway
  const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.6, 0.65), darkTrimMat);
  gateFrame.position.set(0, 1.8, -1.45);
  gateFrame.castShadow = true;
  gateFrame.receiveShadow = true;
  group.add(gateFrame);

  const gateMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.1, 0.3), gateMaterial);
  gateMesh.position.set(0, 1.55, -1.68);
  gateMesh.receiveShadow = true;
  group.add(gateMesh);

  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), goldMat);
  crest.position.set(0, 3.72, -1.78);
  crest.scale.set(0.8, 1.2, 0.35);
  group.add(crest);

  // Upgradable Reinforced Spiked Iron Barricade in front of gate (hidden until upgraded)
  const barricadeGroup = new THREE.Group();
  barricadeGroup.position.set(0, 0, -2.35);
  const ironBarMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.85,
  });
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.38, 0.34), woodDeckMat);
  crossbar.position.y = 0.65;
  crossbar.castShadow = true;
  barricadeGroup.add(crossbar);

  for (let i = -3; i <= 3; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 6), ironBarMat);
    spike.position.set(i * 1.05, 0.72, -0.32);
    spike.rotation.x = -0.68;
    spike.castShadow = true;
    barricadeGroup.add(spike);
  }
  barricadeGroup.visible = false;
  group.add(barricadeGroup);

  // 3. Flanking Watchtowers + Auto-Ballista Turrets
  const towerPositions = [-8.4, 8.4];
  for (const tx of towerPositions) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(tx, 0, 0.15);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.3, 6.8, 14), stoneMat);
    shaft.position.y = 3.4;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    towerGroup.add(shaft);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.15, 0.55, 14), darkTrimMat);
    collar.position.y = 6.9;
    collar.castShadow = true;
    towerGroup.add(collar);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 3.6, 14), roofMat);
    roof.position.y = 8.95;
    roof.castShadow = true;
    towerGroup.add(roof);

    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.2, 8), goldMat);
    finial.position.y = 11.1;
    towerGroup.add(finial);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), goldMat);
    orb.position.y = 11.75;
    towerGroup.add(orb);

    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.6, 2, 4), bannerMat);
    banner.position.set(0, 4.9, -2.18);
    towerGroup.add(banner);
    banners.push(banner);

    const bannerTrim = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.14), goldMat);
    bannerTrim.position.set(0, 6.22, -2.16);
    towerGroup.add(bannerTrim);

    // Mounted Auto-Ballista Turret on front tower parapet ledge (visible when turretLevel >= 1)
    const turretPivot = new THREE.Group();
    turretPivot.position.set(tx > 0 ? -1.4 : 1.4, 5.2, -1.65);

    const basePed = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.45, 8), darkTrimMat);
    turretPivot.add(basePed);

    const turretHead = new THREE.Group();
    turretHead.position.y = 0.45;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 1.65), woodDeckMat);
    turretHead.add(stock);
    const prod = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.16), ironBarMat);
    prod.position.z = -0.58;
    turretHead.add(prod);
    const crystalCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 1.8,
      }),
    );
    crystalCore.position.set(0, 0.2, -0.2);
    turretHead.add(crystalCore);

    turretPivot.add(turretHead);
    turretPivot.visible = false;
    towerGroup.add(turretPivot);
    turretHeads.push(turretPivot);

    group.add(towerGroup);
  }

  // 4. Battlement Fire Braziers
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.45,
    metalness: 0.82,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa33 });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff0a8 });

  for (const bx of [-3.35, 3.35]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.9, 8), ironMat);
    stand.position.set(bx, 5.15, -1.05);
    group.add(stand);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.22, 0.34, 10), ironMat);
    bowl.position.set(bx, 5.65, -1.05);
    group.add(bowl);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 7), flameMat);
    flame.position.set(bx, 6.18, -1.05);
    group.add(flame);
    flames.push(flame);

    const core = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), flameCoreMat);
    core.position.set(bx, 6.08, -1.05);
    group.add(core);
  }

  const brazierLight = new THREE.PointLight(0xff8c2b, 4.5, 16, 1.6);
  brazierLight.position.set(0, 6.5, -1.4);
  group.add(brazierLight);

  return {
    group,
    gateMesh,
    gateMaterial,
    flames,
    banners,
    brazierLight,
    turretHeads,
    barricadeGroup,
  };
}

export function createHeroModel(loadout: PlayerLoadout): ArcherRig {
  const hero = getHeroDef(loadout.hero);
  const weapon = getWeaponDef(loadout.weapon);
  const arrowDef = getArrowDef(loadout.arrow);
  const armor = getArmorDef(loadout.armor);

  const group = new THREE.Group();

  // Blend hero identity with equipped armor outfit colors & sheen
  const primaryColor = loadout.armor === 'tunic' ? hero.cloakColor : armor.primaryColor;
  const trimColor = loadout.armor === 'tunic' ? hero.trimColor : armor.trimColor;

  const cloakMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: armor.metalness > 0.5 ? 0.34 : 0.74,
    metalness: armor.metalness,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x4b301c,
    roughness: 0.65,
    metalness: 0.14,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.25,
    metalness: 0.88,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: hero.skinColor,
    roughness: 0.68,
    metalness: 0.02,
  });
  const weaponWoodMat = new THREE.MeshStandardMaterial({
    color: weapon.woodColor,
    roughness: 0.44,
    metalness: 0.28,
  });
  const weaponMetalMat = new THREE.MeshStandardMaterial({
    color: weapon.metalColor,
    roughness: 0.26,
    metalness: 0.88,
  });
  const glowTipMaterial = new THREE.MeshStandardMaterial({
    color: arrowDef.coreColor,
    emissive: new THREE.Color(arrowDef.emissiveColor),
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.3,
  });

  // Boots & Legs
  const legGeo = new THREE.CylinderGeometry(0.14, 0.13, 0.75, 8);
  const leftLeg = new THREE.Mesh(legGeo, leatherMat);
  leftLeg.position.set(-0.2, 0.38, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, leatherMat);
  rightLeg.position.set(0.2, 0.38, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Rotating Upper Body
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.78, 0);
  group.add(upperBody);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.29, 0.88, 10), cloakMat);
  torso.position.y = 0.44;
  torso.castShadow = true;
  upperBody.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.14, 10), leatherMat);
  belt.position.y = 0.12;
  upperBody.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), trimMat);
  buckle.position.set(0, 0.12, -0.31);
  upperBody.add(buckle);

  // Flowing Hero Cape
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.04, 0.08), cloakMat);
  cape.position.set(0, 0.36, 0.32);
  cape.rotation.x = 0.18;
  cape.castShadow = true;
  upperBody.add(cape);

  // Quiver with glowing arrows
  const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.66, 8), leatherMat);
  quiver.position.set(0.24, 0.56, 0.36);
  quiver.rotation.z = -0.36;
  upperBody.add(quiver);

  for (let i = 0; i < 3; i++) {
    const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 5), glowTipMaterial);
    fletch.position.set(0.33 + (i - 1) * 0.045, 0.94, 0.35 + (i % 2) * 0.04);
    upperBody.add(fletch);
  }

  // Head + Unique Hero Headgear
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), skinMat);
  head.position.set(0, 1.08, -0.02);
  head.castShadow = true;
  upperBody.add(head);

  let floatingOrb: THREE.Mesh | undefined;

  if (hero.id === 'fire_mage') {
    // Pointed Arcane Wizard Hat + Floating Ember Orb
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.06, 12), cloakMat);
    brim.position.set(0, 1.26, 0);
    upperBody.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.68, 10), cloakMat);
    cone.position.set(0, 1.58, 0.04);
    cone.rotation.x = 0.18;
    upperBody.add(cone);

    floatingOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({
        color: 0xff9e2c,
        emissive: new THREE.Color(0xff4500),
        emissiveIntensity: 2.5,
      }),
    );
    floatingOrb.position.set(-0.62, 1.25, -0.1);
    upperBody.add(floatingOrb);
  } else if (hero.id === 'frost_archer') {
    // Glacial Crown + Floating Ice Crystal
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
      cloakMat,
    );
    hood.position.set(0, 1.11, 0.03);
    upperBody.add(hood);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x90e0ef,
      emissive: new THREE.Color(0x00b4d8),
      emissiveIntensity: 2.0,
    });
    for (let s = -1; s <= 1; s++) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 5), crystalMat);
      shard.position.set(s * 0.14, 1.4, -0.08);
      shard.rotation.z = -s * 0.28;
      upperBody.add(shard);
    }

    floatingOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), crystalMat);
    floatingOrb.position.set(0.62, 1.25, -0.1);
    upperBody.add(floatingOrb);
  } else if (hero.id === 'crossbowman') {
    // Royal Steel Helm + Golden Crest Plume
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.42, 10), weaponMetalMat);
    helm.position.set(0, 1.12, 0);
    upperBody.add(helm);
    const plume = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.28, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.6 }),
    );
    plume.position.set(0, 1.44, 0.04);
    upperBody.add(plume);
  } else if (hero.id === 'elven_sniper') {
    // Silver Elven Circlet + Pointed Ears + Arcane Halo Gem
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.035, 8, 16), trimMat);
    circlet.rotation.x = Math.PI / 2;
    circlet.position.set(0, 1.2, 0);
    upperBody.add(circlet);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 5), skinMat);
      ear.position.set(s * 0.28, 1.1, 0.02);
      ear.rotation.z = -s * 1.15;
      upperBody.add(ear);
    }
    floatingOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({
        color: 0xd8b4fe,
        emissive: new THREE.Color(0x9333ea),
        emissiveIntensity: 2.2,
      }),
    );
    floatingOrb.position.set(0, 1.62, 0);
    upperBody.add(floatingOrb);
  } else {
    // Forest Ranger Hood
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.275, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
      cloakMat,
    );
    hood.position.set(0, 1.11, 0.03);
    hood.rotation.x = 0.22;
    upperBody.add(hood);
  }

  // Pauldrons
  const pauldronSize = loadout.armor === 'paladin_plate' || loadout.armor === 'dragonlord' ? 0.22 : 0.16;
  const pauldronGeo = new THREE.SphereGeometry(pauldronSize, 8, 8);
  const leftPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  leftPauldron.position.set(-0.39, 0.78, 0);
  upperBody.add(leftPauldron);

  const rightPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  rightPauldron.position.set(0.39, 0.78, 0);
  upperBody.add(rightPauldron);

  // Weapon Group (Bow vs Crossbow 3D Model!)
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.74, -0.58);
  upperBody.add(bowGroup);

  const bowArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.56, 8), cloakMat);
  bowArm.rotation.x = Math.PI / 2;
  bowArm.position.set(-0.18, 0, 0.25);
  bowGroup.add(bowArm);

  const stringMat = new THREE.MeshBasicMaterial({ color: 0xf4ecd8 });
  let bowStringTop: THREE.Mesh;
  let bowStringBottom: THREE.Mesh;

  if (weapon.kind === 'crossbow') {
    // Heavy Horizontal 3D Crossbow Stock & Steel Prod
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.12), weaponWoodMat);
    stock.position.set(0, -0.02, -0.2);
    stock.castShadow = true;
    bowGroup.add(stock);

    const prodCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, 0.02, -0.22),
      new THREE.Vector3(-0.42, 0.02, -0.58),
      new THREE.Vector3(0, 0.02, -0.66),
      new THREE.Vector3(0.42, 0.02, -0.58),
      new THREE.Vector3(0.78, 0.02, -0.22),
    ]);
    const prod = new THREE.Mesh(
      new THREE.TubeGeometry(prodCurve, 16, 0.045, 7, false),
      weaponMetalMat,
    );
    prod.castShadow = true;
    bowGroup.add(prod);

    if (weapon.id === 'dragon_repeater') {
      // Twin-prod upper arc for Dragonfire Repeater
      const upperProd = prod.clone();
      upperProd.position.y = 0.14;
      upperProd.scale.set(0.86, 1, 0.86);
      bowGroup.add(upperProd);
    }

    const strGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.78, 5);
    bowStringTop = new THREE.Mesh(strGeo, stringMat);
    bowStringTop.rotation.z = Math.PI / 2;
    bowStringTop.position.set(-0.38, 0.02, -0.22);
    bowGroup.add(bowStringTop);

    bowStringBottom = new THREE.Mesh(strGeo, stringMat);
    bowStringBottom.rotation.z = Math.PI / 2;
    bowStringBottom.position.set(0.38, 0.02, -0.22);
    bowGroup.add(bowStringBottom);
  } else {
    // Classic Vertical Curved Recurve / Sunforged Warbow
    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.82, 0.22),
      new THREE.Vector3(0, -0.44, -0.14),
      new THREE.Vector3(0, 0, -0.24),
      new THREE.Vector3(0, 0.44, -0.14),
      new THREE.Vector3(0, 0.82, 0.22),
    ]);
    const bowLimb = new THREE.Mesh(
      new THREE.TubeGeometry(bowCurve, 18, 0.044, 7, false),
      weaponWoodMat,
    );
    bowLimb.castShadow = true;
    bowGroup.add(bowLimb);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.24, 8), weaponMetalMat);
    grip.position.set(0, 0, -0.24);
    bowGroup.add(grip);

    const strGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.82, 5);
    bowStringTop = new THREE.Mesh(strGeo, stringMat);
    bowStringTop.position.set(0, 0.41, 0.22);
    bowGroup.add(bowStringTop);

    bowStringBottom = new THREE.Mesh(strGeo, stringMat);
    bowStringBottom.position.set(0, -0.41, 0.22);
    bowGroup.add(bowStringBottom);
  }

  // Nocked Glowing Arrow
  const nockedArrow = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 1.08, 6),
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(arrowDef.emissiveColor),
      emissiveIntensity: 0.75,
    }),
  );
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.22;
  nockedArrow.add(shaft);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.24, 6), glowTipMaterial);
  tip.rotation.x = -Math.PI / 2;
  tip.position.z = -0.8;
  nockedArrow.add(tip);
  bowGroup.add(nockedArrow);

  return {
    group,
    upperBody,
    bowGroup,
    nockedArrow,
    bowStringTop,
    bowStringBottom,
    glowTipMaterial,
    floatingOrb,
  };
}

export function createGlowingArrowMesh(arrowDef: ArrowDef, isCrossbow: boolean): THREE.Group {
  const arrow = new THREE.Group();

  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: new THREE.Color(arrowDef.emissiveColor),
    emissiveIntensity: 1.0,
    roughness: 0.25,
  });

  const headMat = new THREE.MeshStandardMaterial({
    color: arrowDef.coreColor,
    emissive: new THREE.Color(arrowDef.emissiveColor),
    emissiveIntensity: 2.8,
    roughness: 0.12,
    metalness: arrowDef.id === 'diamond' ? 0.85 : 0.3,
  });

  const trailMat = new THREE.MeshBasicMaterial({
    color: arrowDef.coreColor,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const shaftLen = isCrossbow ? 1.12 : 1.4;
  const shaftRadius = isCrossbow ? 0.042 : 0.032;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(shaftRadius, shaftRadius * 0.9, shaftLen, 6),
    shaftMat,
  );
  shaft.rotation.x = Math.PI / 2;
  arrow.add(shaft);

  const headGeo =
    arrowDef.id === 'diamond'
      ? new THREE.OctahedronGeometry(0.14, 0)
      : new THREE.ConeGeometry(0.1, 0.34, 6);
  const head = new THREE.Mesh(headGeo, headMat);
  if (arrowDef.id !== 'diamond') head.rotation.x = Math.PI / 2;
  else head.scale.set(0.85, 0.85, 1.8);
  head.position.z = shaftLen * 0.5 + 0.14;
  arrow.add(head);

  const trail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.65, 6, 1, true), trailMat);
  trail.rotation.x = -Math.PI / 2;
  trail.position.z = -shaftLen * 0.55 - 0.15;
  arrow.add(trail);

  const finGeo = new THREE.BoxGeometry(0.24, 0.016, 0.3);
  const fin1 = new THREE.Mesh(finGeo, headMat);
  fin1.position.z = -shaftLen * 0.38;
  arrow.add(fin1);

  const fin2 = new THREE.Mesh(finGeo, headMat);
  fin2.rotation.z = Math.PI / 2;
  fin2.position.z = -shaftLen * 0.38;
  arrow.add(fin2);

  return arrow;
}

export function createEnemyModel(
  type: EnemyType,
  contactShadowTex: THREE.CanvasTexture,
): EnemyModelRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  const shadowSize =
    type === 'boss' ? 3.6 : type === 'orc' ? 2.1 : type === 'knight' ? 1.85 : 1.5;
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: type === 'wyvern' ? 0.38 : 0.6,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);

  let leftLeg: THREE.Object3D = new THREE.Group();
  let rightLeg: THREE.Object3D = new THREE.Group();
  let leftArm: THREE.Object3D = new THREE.Group();
  let rightArm: THREE.Object3D = new THREE.Group();
  let leftWing: THREE.Object3D | undefined;
  let rightWing: THREE.Object3D | undefined;
  let height = 1.6;
  let hitRadius = 0.85;
  const isFlying = type === 'wyvern';

  if (type === 'goblin') {
    height = 1.45;
    hitRadius = 0.85;

    const skinMat = new THREE.MeshStandardMaterial({ color: 0x4d8c38, roughness: 0.72 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5d3d22, roughness: 0.85 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xaab2bd, roughness: 0.3, metalness: 0.85 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd028 });
    flashMaterials.push(skinMat, leatherMat);

    const legGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.48, 7);
    leftLeg = new THREE.Mesh(legGeo, skinMat);
    leftLeg.position.set(-0.18, 0.24, 0);
    leftLeg.castShadow = true;
    bodyGroup.add(leftLeg);

    rightLeg = new THREE.Mesh(legGeo, skinMat);
    rightLeg.position.set(0.18, 0.24, 0);
    rightLeg.castShadow = true;
    bodyGroup.add(rightLeg);

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), leatherMat);
    torso.scale.set(1.0, 1.15, 0.88);
    torso.position.set(0, 0.72, 0.05);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.18, 0.14);
    bodyGroup.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), skinMat);
    head.scale.set(1.06, 0.92, 1.0);
    head.castShadow = true;
    headGroup.add(head);

    const earGeo = new THREE.ConeGeometry(0.09, 0.34, 5);
    const leftEar = new THREE.Mesh(earGeo, skinMat);
    leftEar.position.set(-0.32, 0.04, -0.02);
    leftEar.rotation.z = 1.2;
    headGroup.add(leftEar);
    const rightEar = new THREE.Mesh(earGeo, skinMat);
    rightEar.position.set(0.32, 0.04, -0.02);
    rightEar.rotation.z = -1.2;
    headGroup.add(rightEar);

    const eyeGeo = new THREE.SphereGeometry(0.05, 6, 6);
    const lEye = new THREE.Mesh(eyeGeo, eyeMat);
    lEye.position.set(-0.1, 0.04, 0.24);
    headGroup.add(lEye);
    const rEye = new THREE.Mesh(eyeGeo, eyeMat);
    rEye.position.set(0.1, 0.04, 0.24);
    headGroup.add(rEye);

    leftArm = new THREE.Group();
    leftArm.position.set(-0.38, 0.85, 0.06);
    const buckler = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.07, 10), leatherMat);
    buckler.rotation.x = Math.PI / 2;
    buckler.position.set(-0.08, -0.22, 0.2);
    leftArm.add(buckler);
    bodyGroup.add(leftArm);

    rightArm = new THREE.Group();
    rightArm.position.set(0.38, 0.85, 0.06);
    const dagger = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.48, 4), bladeMat);
    dagger.rotation.x = Math.PI / 2;
    dagger.position.set(0, -0.25, 0.28);
    rightArm.add(dagger);
    bodyGroup.add(rightArm);
  } else if (type === 'orc') {
    // Muscular Orc Berserker with Dual Battleaxes & Tusks
    height = 2.35;
    hitRadius = 1.22;

    const orcSkinMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.74 });
    const warpaintMat = new THREE.MeshStandardMaterial({ color: 0x8f1d24, roughness: 0.65 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x525c6b, roughness: 0.32, metalness: 0.84 });
    const tuskMat = new THREE.MeshStandardMaterial({ color: 0xede2c8, roughness: 0.5 });
    flashMaterials.push(orcSkinMat, warpaintMat);

    const legGeo = new THREE.CylinderGeometry(0.2, 0.17, 0.78, 8);
    leftLeg = new THREE.Mesh(legGeo, orcSkinMat);
    leftLeg.position.set(-0.3, 0.39, 0);
    leftLeg.castShadow = true;
    bodyGroup.add(leftLeg);

    rightLeg = new THREE.Mesh(legGeo, orcSkinMat);
    rightLeg.position.set(0.3, 0.39, 0);
    rightLeg.castShadow = true;
    bodyGroup.add(rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.05, 0.72), orcSkinMat);
    torso.position.set(0, 1.26, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const harness = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 0.76), warpaintMat);
    harness.position.set(0, 1.32, 0);
    harness.rotation.z = 0.28;
    bodyGroup.add(harness);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), orcSkinMat);
    head.position.set(0, 2.02, 0.1);
    head.castShadow = true;
    bodyGroup.add(head);

    for (const s of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 5), tuskMat);
      tusk.position.set(s * 0.14, 1.88, 0.42);
      tusk.rotation.x = -0.35;
      bodyGroup.add(tusk);
    }

    // Dual Battleaxes
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.72, 1.56, 0.06);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.72, 7), orcSkinMat);
      limb.position.y = -0.3;
      arm.add(limb);

      const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 6), warpaintMat);
      axeHandle.rotation.x = Math.PI / 2 - 0.3;
      axeHandle.position.set(0, -0.52, 0.42);
      arm.add(axeHandle);

      const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.38), ironMat);
      axeBlade.position.set(0, -0.32, 0.84);
      axeBlade.castShadow = true;
      arm.add(axeBlade);

      bodyGroup.add(arm);
      if (side < 0) leftArm = arm;
      else rightArm = arm;
    }
  } else if (type === 'skeleton') {
    // Undead Skeleton Mage / Archer (stops mid-field & shoots arcane bolts at castle!)
    height = 2.05;
    hitRadius = 0.96;

    const boneMat = new THREE.MeshStandardMaterial({ color: 0xe6dec8, roughness: 0.65 });
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x3b1e54, roughness: 0.78 });
    const arcaneMat = new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: new THREE.Color(0xa855f7),
      emissiveIntensity: 2.3,
    });
    flashMaterials.push(boneMat, robeMat);

    const legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.76, 6);
    leftLeg = new THREE.Mesh(legGeo, boneMat);
    leftLeg.position.set(-0.18, 0.38, 0);
    bodyGroup.add(leftLeg);

    rightLeg = new THREE.Mesh(legGeo, boneMat);
    rightLeg.position.set(0.18, 0.38, 0);
    bodyGroup.add(rightLeg);

    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.22, 8), robeMat);
    robe.position.set(0, 1.05, 0);
    robe.castShadow = true;
    bodyGroup.add(robe);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), boneMat);
    skull.position.set(0, 1.76, 0.04);
    skull.castShadow = true;
    bodyGroup.add(skull);

    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.54, 8), robeMat);
    hood.position.set(0, 1.98, -0.02);
    hood.rotation.x = -0.18;
    bodyGroup.add(hood);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), arcaneMat);
      eye.position.set(s * 0.09, 1.77, 0.23);
      bodyGroup.add(eye);
    }

    leftArm = new THREE.Group();
    leftArm.position.set(-0.38, 1.38, 0.08);
    bodyGroup.add(leftArm);

    rightArm = new THREE.Group();
    rightArm.position.set(0.42, 1.38, 0.14);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.85, 6), boneMat);
    staff.position.set(0, 0.05, 0.25);
    staff.rotation.x = 0.22;
    rightArm.add(staff);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), arcaneMat);
    orb.position.set(0, 0.96, 0.44);
    rightArm.add(orb);
    bodyGroup.add(rightArm);
  } else if (type === 'wyvern') {
    // Airborne Winged Shadow Wyvern swooping high above the siege road!
    height = 4.6;
    hitRadius = 1.42;

    const scaleMat = new THREE.MeshStandardMaterial({
      color: 0x312342,
      roughness: 0.44,
      metalness: 0.35,
    });
    const wingMembraneMat = new THREE.MeshStandardMaterial({
      color: 0x7c1d3e,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const glowEyeMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    flashMaterials.push(scaleMat, wingMembraneMat);

    bodyGroup.position.y = 3.2;

    const body = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.95, 8), scaleMat);
    body.rotation.x = Math.PI / 2;
    body.castShadow = true;
    bodyGroup.add(body);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 6), scaleMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.15, 1.15);
    bodyGroup.add(head);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), glowEyeMat);
      eye.position.set(s * 0.15, 0.22, 1.32);
      bodyGroup.add(eye);
    }

    // Articulated Flapping Wings
    leftWing = new THREE.Group();
    leftWing.position.set(-0.34, 0.12, 0.1);
    const lWingMesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.95), wingMembraneMat);
    lWingMesh.position.set(-0.95, 0, -0.1);
    lWingMesh.castShadow = true;
    leftWing.add(lWingMesh);
    bodyGroup.add(leftWing);

    rightWing = new THREE.Group();
    rightWing.position.set(0.34, 0.12, 0.1);
    const rWingMesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.95), wingMembraneMat);
    rWingMesh.position.set(0.95, 0, -0.1);
    rWingMesh.castShadow = true;
    rightWing.add(rWingMesh);
    bodyGroup.add(rightWing);
  } else if (type === 'knight') {
    height = 2.15;
    hitRadius = 1.05;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c687a, roughness: 0.28, metalness: 0.86 });
    const darkArmorMat = new THREE.MeshStandardMaterial({ color: 0x2a313d, roughness: 0.44, metalness: 0.72 });
    const plumeMat = new THREE.MeshStandardMaterial({ color: 0xc92a36, roughness: 0.68 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.25, metalness: 0.9 });
    flashMaterials.push(steelMat, darkArmorMat);

    const legGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.78, 8);
    leftLeg = new THREE.Mesh(legGeo, darkArmorMat);
    leftLeg.position.set(-0.22, 0.39, 0);
    leftLeg.castShadow = true;
    bodyGroup.add(leftLeg);

    rightLeg = new THREE.Mesh(legGeo, darkArmorMat);
    rightLeg.position.set(0.22, 0.39, 0);
    rightLeg.castShadow = true;
    bodyGroup.add(rightLeg);

    const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.92, 0.56), steelMat);
    cuirass.position.set(0, 1.18, 0);
    cuirass.castShadow = true;
    bodyGroup.add(cuirass);

    const pauldronGeo = new THREE.SphereGeometry(0.24, 10, 8);
    const lPauld = new THREE.Mesh(pauldronGeo, steelMat);
    lPauld.position.set(-0.52, 1.52, 0);
    bodyGroup.add(lPauld);
    const rPauld = new THREE.Mesh(pauldronGeo, steelMat);
    rPauld.position.set(0.52, 1.52, 0);
    bodyGroup.add(rPauld);

    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.48, 10), steelMat);
    helm.position.set(0, 1.86, 0.02);
    helm.castShadow = true;
    bodyGroup.add(helm);

    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.46), plumeMat);
    plume.position.set(0, 2.22, -0.06);
    bodyGroup.add(plume);

    leftArm = new THREE.Group();
    leftArm.position.set(-0.54, 1.38, 0.08);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.92, 0.1), darkArmorMat);
    shield.position.set(-0.08, -0.22, 0.28);
    shield.castShadow = true;
    leftArm.add(shield);
    const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.13), goldMat);
    shieldTrim.position.set(-0.08, -0.22, 0.28);
    leftArm.add(shieldTrim);
    bodyGroup.add(leftArm);

    rightArm = new THREE.Group();
    rightArm.position.set(0.54, 1.38, 0.08);
    const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.08, 0.04), steelMat);
    swordBlade.position.set(0.06, 0.12, 0.35);
    swordBlade.rotation.x = 0.55;
    rightArm.add(swordBlade);
    bodyGroup.add(rightArm);
  } else {
    // GIANT SIEGE BOSS
    height = 4.25;
    hitRadius = 2.0;

    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x241d29, roughness: 0.34, metalness: 0.78 });
    const crimsonPlateMat = new THREE.MeshStandardMaterial({ color: 0x6b1c26, roughness: 0.42, metalness: 0.55 });
    const moltenMat = new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: new THREE.Color(0xff4400),
      emissiveIntensity: 2.2,
    });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.62 });
    flashMaterials.push(obsidianMat, crimsonPlateMat);

    const legGeo = new THREE.CylinderGeometry(0.36, 0.32, 1.45, 9);
    leftLeg = new THREE.Mesh(legGeo, obsidianMat);
    leftLeg.position.set(-0.56, 0.72, 0);
    leftLeg.castShadow = true;
    bodyGroup.add(leftLeg);

    rightLeg = new THREE.Mesh(legGeo, obsidianMat);
    rightLeg.position.set(0.56, 0.72, 0);
    rightLeg.castShadow = true;
    bodyGroup.add(rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.85, 1.32), obsidianMat);
    torso.position.set(0, 2.25, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), moltenMat);
    core.position.set(0, 2.32, 0.62);
    bodyGroup.add(core);

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), crimsonPlateMat);
      p.position.set(side * 1.18, 2.95, 0);
      bodyGroup.add(p);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 6), hornMat);
      spike.position.set(side * 1.34, 3.55, 0);
      spike.rotation.z = -side * 0.4;
      bodyGroup.add(spike);
    }

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.88, 0.82), obsidianMat);
    head.position.set(0, 3.52, 0.12);
    head.castShadow = true;
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.92, 7), hornMat);
      horn.position.set(side * 0.56, 4.08, 0.08);
      horn.rotation.z = -side * 0.62;
      horn.rotation.x = 0.25;
      bodyGroup.add(horn);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.08), moltenMat);
      eye.position.set(side * 0.2, 3.58, 0.52);
      bodyGroup.add(eye);
    }

    leftArm = new THREE.Group();
    leftArm.position.set(-1.26, 2.65, 0.12);
    const lArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 1.38, 8), obsidianMat);
    lArmMesh.position.y = -0.58;
    leftArm.add(lArmMesh);
    bodyGroup.add(leftArm);

    rightArm = new THREE.Group();
    rightArm.position.set(1.26, 2.65, 0.12);
    const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 1.38, 8), obsidianMat);
    rArmMesh.position.y = -0.58;
    rightArm.add(rArmMesh);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 7), crimsonPlateMat);
    handle.rotation.x = Math.PI / 2 - 0.35;
    handle.position.set(0, -1.05, 0.85);
    rightArm.add(handle);

    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.95), obsidianMat);
    hammerHead.position.set(0, -0.55, 1.85);
    rightArm.add(hammerHead);
    const hammerRune = new THREE.Mesh(new THREE.BoxGeometry(0.89, 0.22, 0.35), moltenMat);
    hammerRune.position.set(0, -0.55, 1.85);
    rightArm.add(hammerRune);
    bodyGroup.add(rightArm);
  }

  // Translucent frost crystal encasement
  const iceRadius = type === 'boss' ? 1.85 : type === 'orc' ? 1.05 : 0.85;
  const iceShell = new THREE.Mesh(
    new THREE.DodecahedronGeometry(iceRadius, 0),
    new THREE.MeshStandardMaterial({
      color: 0x8ae8ff,
      emissive: new THREE.Color(0x1f82c4),
      emissiveIntensity: 0.65,
      roughness: 0.12,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  iceShell.scale.set(1, isFlying ? 1.0 : height / (iceRadius * 1.75), 1);
  iceShell.position.y = isFlying ? 3.2 : height * 0.48;
  iceShell.visible = false;
  group.add(iceShell);

  // Fiery burn aura shell
  const burnGlow = new THREE.Mesh(
    new THREE.ConeGeometry(iceRadius * 0.9, isFlying ? 1.6 : height * 0.85, 7),
    new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  burnGlow.position.y = isFlying ? 3.2 : height * 0.55;
  burnGlow.visible = false;
  group.add(burnGlow);

  return {
    group,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    leftWing,
    rightWing,
    iceShell,
    burnGlow,
    flashMaterials,
    height,
    hitRadius,
    isFlying,
  };
}

export function createBattlefieldEnvironment(
  textures: ProceduralTextureSet,
  zone: ZoneDef,
): BattlefieldEnvironmentRig {
  const env = new THREE.Group();

  const groundMaterial = new THREE.MeshStandardMaterial({
    map: textures.terrainAlbedo,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -28);
  ground.receiveShadow = true;
  env.add(ground);

  const treeCount = 68;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3321, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const foliageLowerGeo = new THREE.ConeGeometry(1.75, 3.2, 7);
  const foliageUpperGeo = new THREE.ConeGeometry(1.25, 2.6, 7);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });
  const foliageLower = new THREE.InstancedMesh(foliageLowerGeo, foliageMat, treeCount);
  const foliageUpper = new THREE.InstancedMesh(foliageUpperGeo, foliageMat, treeCount);
  foliageLower.castShadow = true;
  foliageUpper.castShadow = true;

  const dummy = new THREE.Object3D();
  let seed = 9001;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < treeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    let tx: number;
    let tz: number;
    if (i < 54) {
      tx = side * (11.8 + rand() * 24);
      tz = 8 - rand() * 56;
    } else {
      tx = (rand() - 0.5) * 48;
      tz = -44 - rand() * 20;
    }
    const sc = 0.85 + rand() * 0.42;

    dummy.position.set(tx, 1.1 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.0 * sc, tz);
    dummy.updateMatrix();
    foliageLower.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.7 * sc, tz);
    dummy.updateMatrix();
    foliageUpper.setMatrixAt(i, dummy.matrix);
  }

  trunks.instanceMatrix.needsUpdate = true;
  foliageLower.instanceMatrix.needsUpdate = true;
  foliageUpper.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  foliageLower.computeBoundingSphere();
  foliageUpper.computeBoundingSphere();
  env.add(trunks, foliageLower, foliageUpper);

  const rockCount = 34;
  const rockGeo = new THREE.DodecahedronGeometry(1.5, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.08,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.receiveShadow = true;

  for (let i = 0; i < rockCount; i++) {
    const isMountain = i >= 22;
    const side = i % 2 === 0 ? -1 : 1;
    const rx = isMountain ? (rand() - 0.5) * 84 : side * (10.5 + rand() * 18);
    const rz = isMountain ? -56 - rand() * 24 : 4 - rand() * 48;
    const sx = isMountain ? 4.5 + rand() * 5.5 : 0.7 + rand() * 1.4;
    const sy = isMountain ? 5.5 + rand() * 7.5 : 0.55 + rand() * 1.1;
    const sz = isMountain ? 3.5 + rand() * 4.5 : 0.7 + rand() * 1.4;

    dummy.position.set(rx, sy * 0.42, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  rocks.computeBoundingSphere();
  env.add(rocks);

  // Palisade stakes
  const stakeGeo = new THREE.ConeGeometry(0.14, 1.5, 6);
  const stakeMat = new THREE.MeshStandardMaterial({ color: 0x5d4129, roughness: 0.88 });
  const stakes = new THREE.InstancedMesh(stakeGeo, stakeMat, 24);
  stakes.castShadow = true;
  for (let i = 0; i < 24; i++) {
    const side = i < 12 ? -1 : 1;
    const idx = i % 12;
    dummy.position.set(side * (9.8 + idx * 0.68), 0.58, 8.4 - (idx % 3) * 0.3);
    dummy.scale.set(1, 0.9 + (idx % 3) * 0.12, 1);
    dummy.rotation.set(-0.32, 0, side * 0.12);
    dummy.updateMatrix();
    stakes.setMatrixAt(i, dummy.matrix);
  }
  stakes.instanceMatrix.needsUpdate = true;
  stakes.computeBoundingSphere();
  env.add(stakes);

  // Live 3D Ambient Weather Particle Field (fireflies / snow / volcanic embers / mystic spores)
  const weatherCount = 130;
  const positions = new Float32Array(weatherCount * 3);
  const weatherVelocities = new Float32Array(weatherCount * 3);
  for (let i = 0; i < weatherCount; i++) {
    positions[i * 3] = (rand() - 0.5) * 44;
    positions[i * 3 + 1] = 0.8 + rand() * 16;
    positions[i * 3 + 2] = 16 - rand() * 58;
    weatherVelocities[i * 3] = (rand() - 0.5) * 0.8;
    weatherVelocities[i * 3 + 1] = 0.6 + rand() * 1.4;
    weatherVelocities[i * 3 + 2] = (rand() - 0.5) * 0.8;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const weatherMat = new THREE.PointsMaterial({
    color: zone.weatherColor,
    size: 0.55,
    map: textures.particleGlow,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
  weatherPoints.frustumCulled = false;
  env.add(weatherPoints);

  const rig: BattlefieldEnvironmentRig = {
    group: env,
    groundMaterial,
    weatherPoints,
    weatherVelocities,
    foliageLower,
    foliageUpper,
    rocks,
  };

  applyZonePaletteToEnvironment(rig, zone);
  return rig;
}

export function applyZonePaletteToEnvironment(
  rig: BattlefieldEnvironmentRig,
  zone: ZoneDef,
): void {
  const color = new THREE.Color();
  let seed = 5511;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < rig.foliageLower.count; i++) {
    color.setHSL(
      zone.foliageHue + (rand() - 0.5) * 0.04,
      zone.foliageSat + rand() * 0.1,
      zone.foliageLight + rand() * 0.08,
    );
    rig.foliageLower.setColorAt(i, color);
    color.offsetHSL(0, 0.02, 0.05);
    rig.foliageUpper.setColorAt(i, color);
  }
  if (rig.foliageLower.instanceColor) rig.foliageLower.instanceColor.needsUpdate = true;
  if (rig.foliageUpper.instanceColor) rig.foliageUpper.instanceColor.needsUpdate = true;

  for (let i = 0; i < rig.rocks.count; i++) {
    const shade = 0.78 + rand() * 0.4;
    color.setRGB(
      zone.rockTint[0] * shade,
      zone.rockTint[1] * shade,
      zone.rockTint[2] * shade,
    );
    rig.rocks.setColorAt(i, color);
  }
  if (rig.rocks.instanceColor) rig.rocks.instanceColor.needsUpdate = true;

  (rig.weatherPoints.material as THREE.PointsMaterial).color.setHex(zone.weatherColor);
}
