import * as THREE from 'three';
import type { ZoneDef } from './catalog';

export interface ProceduralTextureSet {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  terrainAlbedo: THREE.CanvasTexture;
  woodGateAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(
  maxAnisotropy: number,
  initialZone: ZoneDef,
): ProceduralTextureSet {
  const stoneAlbedo = createStoneMasonryTexture(false, maxAnisotropy);
  const stoneBump = createStoneMasonryTexture(true, maxAnisotropy);
  const terrainAlbedo = createZoneTerrainTexture(initialZone, maxAnisotropy);
  const woodGateAlbedo = createWoodGateTexture(maxAnisotropy);
  const contactShadow = createRadialSoftTexture('#000000', 0.72);
  const particleGlow = createRadialSoftTexture('#ffffff', 1.0);

  return {
    stoneAlbedo,
    stoneBump,
    terrainAlbedo,
    woodGateAlbedo,
    contactShadow,
    particleGlow,
    dispose: () => {
      stoneAlbedo.dispose();
      stoneBump.dispose();
      terrainAlbedo.dispose();
      woodGateAlbedo.dispose();
      contactShadow.dispose();
      particleGlow.dispose();
    },
  };
}

function createStoneMasonryTexture(isBump: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isBump ? '#202020' : '#4a4f5a';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);

    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const shade = 0.78 + rand() * 0.34;
      if (isBump) {
        const v = Math.round(160 * shade);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
      } else {
        const cr = Math.round(112 * shade + (rand() - 0.5) * 10);
        const cg = Math.round(115 * shade + (rand() - 0.5) * 8);
        const cb = Math.round(122 * shade + (rand() - 0.5) * 8);
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      }

      const pad = 4;
      ctx.fillRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);

      ctx.fillStyle = isBump ? 'rgba(255,255,255,0.22)' : 'rgba(255,245,230,0.12)';
      ctx.fillRect(x + pad, y + pad, colW - pad * 2, 4);
      ctx.fillStyle = isBump ? 'rgba(0,0,0,0.35)' : 'rgba(18,22,30,0.22)';
      ctx.fillRect(x + pad, y + rowH - pad - 4, colW - pad * 2, 4);
    }
  }

  for (let i = 0; i < 2200; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const alpha = 0.04 + rand() * 0.08;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(10,12,18,${alpha})`;
    ctx.fillRect(gx, gy, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isBump ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createZoneTerrainTexture(
  zone: ZoneDef,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = zone.grassBase;
  ctx.fillRect(0, 0, size, size);

  let seed = 1337 + zone.id.length * 73;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 8 + rand() * 26;
    ctx.fillStyle = rand() > 0.45 ? zone.grassPatchA : zone.grassPatchB;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Volcanic lava cracks for volcanic_badlands
  if (zone.id === 'volcanic_badlands') {
    ctx.strokeStyle = 'rgba(255, 96, 20, 0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rand() - 0.5) * 70, sy + (rand() - 0.5) * 70);
      ctx.lineTo(sx + (rand() - 0.5) * 110, sy + (rand() - 0.5) * 110);
      ctx.stroke();
    }
  }

  // Central siege approach road
  const roadGrad = ctx.createLinearGradient(size * 0.34, 0, size * 0.66, 0);
  roadGrad.addColorStop(0, 'rgba(0,0,0,0)');
  roadGrad.addColorStop(0.18, zone.roadColorA);
  roadGrad.addColorStop(0.5, zone.roadColorB);
  roadGrad.addColorStop(0.82, zone.roadColorA);
  roadGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(size * 0.32, 0, size * 0.36, size);

  for (let i = 0; i < 850; i++) {
    const x = size * 0.38 + rand() * size * 0.24;
    const y = rand() * size;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(20, 18, 16, 0.22)';
    ctx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 3);
  }

  ctx.fillStyle = 'rgba(20, 18, 16, 0.18)';
  ctx.fillRect(size * 0.44, 0, 7, size);
  ctx.fillRect(size * 0.55, 0, 7, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWoodGateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4e3320';
  ctx.fillRect(0, 0, size, size);

  const planks = 6;
  const pw = size / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#5c3c24' : '#4a2f1c';
    ctx.fillRect(i * pw + 2, 0, pw - 4, size);
    ctx.fillStyle = '#2a1a0f';
    ctx.fillRect(i * pw, 0, 2, size);
  }

  ctx.fillStyle = '#2c323b';
  ctx.fillRect(0, size * 0.24, size, 16);
  ctx.fillRect(0, size * 0.72, size, 16);

  ctx.fillStyle = '#d4a64a';
  for (let i = 0; i < planks; i++) {
    const cx = i * pw + pw * 0.5;
    ctx.beginPath();
    ctx.arc(cx, size * 0.24 + 8, 3.5, 0, Math.PI * 2);
    ctx.arc(cx, size * 0.72 + 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRadialSoftTexture(hex: string, maxAlpha: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.5,
  );
  const c = new THREE.Color(hex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);

  grad.addColorStop(0, `rgba(${r},${g},${b},${maxAlpha})`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},${maxAlpha * 0.45})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
