import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface CommercialMeshAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  disposables: { dispose: () => void }[];
}

function mergeNormalizedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g.clone();
    if (!nonIdx.getAttribute('normal')) {
      nonIdx.computeVertexNormals();
    }
    if (!nonIdx.getAttribute('uv')) {
      const count = nonIdx.getAttribute('position').count;
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes like color/tangent so mergeGeometries never fails on mismatch
    for (const key of Object.keys(nonIdx.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        nonIdx.deleteAttribute(key);
      }
    }
    g.dispose();
    return nonIdx;
  });

  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  if (!merged) {
    return new THREE.BoxGeometry(0.2, 0.2, 0.2);
  }
  return merged;
}

function normalizePlanarXYUvs(geo: THREE.BufferGeometry, halfSpan: number): void {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nz = norm ? norm.getZ(i) : 1;
    const u = (nz < -0.1 ? -x : x) / (halfSpan * 2) + 0.5;
    const v = y / (halfSpan * 2) + 0.5;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

// ============================================================================
// 1. Commercial Embossed Imperial Gold Coin (3D 浮雕招财进宝金币)
// ============================================================================
export function createCommercialGoldCoinAsset(maxAnisotropy: number): CommercialMeshAsset {
  const disposables: { dispose: () => void }[] = [];
  const outerR = 0.24;
  const holeHalf = 0.056;

  // Main coin body with beveled square center hole
  const coinShape = new THREE.Shape();
  coinShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const squareHole = new THREE.Path();
  squareHole.moveTo(-holeHalf, -holeHalf);
  squareHole.lineTo(holeHalf, -holeHalf);
  squareHole.lineTo(holeHalf, holeHalf);
  squareHole.lineTo(-holeHalf, holeHalf);
  squareHole.closePath();
  coinShape.holes.push(squareHole);

  const mainBody = new THREE.ExtrudeGeometry(coinShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 40,
  });
  mainBody.center();

  // Raised outer imperial rim collar
  const outerRimShape = new THREE.Shape();
  outerRimShape.absarc(0, 0, outerR + 0.004, 0, Math.PI * 2, false);
  const outerRimInner = new THREE.Path();
  outerRimInner.absarc(0, 0, outerR * 0.83, 0, Math.PI * 2, true);
  outerRimShape.holes.push(outerRimInner);

  const outerRim = new THREE.ExtrudeGeometry(outerRimShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 40,
  });
  outerRim.center();

  // Raised inner square hole collar
  const innerOuter = holeHalf + 0.017;
  const innerCollarShape = new THREE.Shape();
  innerCollarShape.moveTo(-innerOuter, -innerOuter);
  innerCollarShape.lineTo(innerOuter, -innerOuter);
  innerCollarShape.lineTo(innerOuter, innerOuter);
  innerCollarShape.lineTo(-innerOuter, innerOuter);
  innerCollarShape.closePath();
  const innerHolePath = new THREE.Path();
  innerHolePath.moveTo(-holeHalf, -holeHalf);
  innerHolePath.lineTo(holeHalf, -holeHalf);
  innerHolePath.lineTo(holeHalf, holeHalf);
  innerHolePath.lineTo(-holeHalf, holeHalf);
  innerHolePath.closePath();
  innerCollarShape.holes.push(innerHolePath);

  const innerCollar = new THREE.ExtrudeGeometry(innerCollarShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  innerCollar.center();

  const geometry = mergeNormalizedParts([mainBody, outerRim, innerCollar]);
  normalizePlanarXYUvs(geometry, outerR + 0.01);

  // 512x512 Minting Relief Textures (Albedo, Bump, Roughness)
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  // Base recessed coin field
  const bgGrad = actx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.49);
  bgGrad.addColorStop(0, '#F59E0B');
  bgGrad.addColorStop(0.55, '#D97706');
  bgGrad.addColorStop(0.82, '#FBBF24');
  bgGrad.addColorStop(1, '#FEF08A');
  actx.fillStyle = bgGrad;
  actx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#707070'; // Satin recessed field (~0.44 roughness)
  rctx.fillRect(0, 0, size, size);

  // Subtle brushed radial lathe lines in bump & roughness
  bctx.save();
  bctx.translate(cx, cy);
  rctx.save();
  rctx.translate(cx, cy);
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    bctx.strokeStyle = i % 2 === 0 ? 'rgba(130,130,130,0.22)' : 'rgba(70,70,70,0.22)';
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    bctx.moveTo(Math.cos(a) * 65, Math.sin(a) * 65);
    bctx.lineTo(Math.cos(a) * 212, Math.sin(a) * 212);
    bctx.stroke();

    rctx.strokeStyle = i % 2 === 0 ? 'rgba(95,95,95,0.2)' : 'rgba(130,130,130,0.2)';
    rctx.lineWidth = 1.5;
    rctx.beginPath();
    rctx.moveTo(Math.cos(a) * 65, Math.sin(a) * 65);
    rctx.lineTo(Math.cos(a) * 212, Math.sin(a) * 212);
    rctx.stroke();
  }
  bctx.restore();
  rctx.restore();

  // Polished raised rim & milled bead border
  actx.strokeStyle = '#FEF08A';
  actx.lineWidth = 28;
  actx.beginPath();
  actx.arc(cx, cy, 224, 0, Math.PI * 2);
  actx.stroke();

  bctx.strokeStyle = '#F0F0F0';
  bctx.lineWidth = 28;
  bctx.beginPath();
  bctx.arc(cx, cy, 224, 0, Math.PI * 2);
  bctx.stroke();

  rctx.strokeStyle = '#1E1E1E'; // Mirror rim (~0.12 roughness)
  rctx.lineWidth = 28;
  rctx.beginPath();
  rctx.arc(cx, cy, 224, 0, Math.PI * 2);
  rctx.stroke();

  // Inner auspicious bead ring
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const bx = cx + Math.cos(a) * 202;
    const by = cy + Math.sin(a) * 202;
    actx.fillStyle = '#FEF9C3';
    actx.beginPath();
    actx.arc(bx, by, 3.8, 0, Math.PI * 2);
    actx.fill();

    bctx.fillStyle = '#FFFFFF';
    bctx.beginPath();
    bctx.arc(bx, by, 4, 0, Math.PI * 2);
    bctx.fill();

    rctx.fillStyle = '#222222';
    rctx.beginPath();
    rctx.arc(bx, by, 4, 0, Math.PI * 2);
    rctx.fill();
  }

  // Embossed Calligraphy "招财进宝" around the square hole
  const glyphs: { char: string; x: number; y: number; rot: number }[] = [
    { char: '招', x: cx, y: cy - 134, rot: 0 },
    { char: '财', x: cx, y: cy + 134, rot: 0 },
    { char: '进', x: cx + 134, y: cy, rot: 0 },
    { char: '宝', x: cx - 134, y: cy, rot: 0 },
  ];

  glyphs.forEach((g) => {
    for (const [ctx, color] of [
      [actx, '#FEF9C3'],
      [bctx, '#FFFFFF'],
      [rctx, '#181818'],
    ] as [CanvasRenderingContext2D, string][]) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rot);
      ctx.fillStyle = color;
      ctx.font = 'bold 66px "KaiTi", "STKaiti", "Noto Serif SC", "PingFang SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.char, 0, 2);
      ctx.restore();
    }
  });

  // Raised square hole collar highlight
  for (const [ctx, color] of [
    [actx, '#FEF08A'],
    [bctx, '#EFEFEF'],
    [rctx, '#202020'],
  ] as [CanvasRenderingContext2D, string][]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 14;
    ctx.strokeRect(cx - 72, cy - 72, 144, 144);
  }

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = maxAnisotropy;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = maxAnisotropy;

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.anisotropy = maxAnisotropy;

  const material = new THREE.MeshPhysicalMaterial({
    map: albedoTex,
    bumpMap: bumpTex,
    bumpScale: 0.016,
    roughnessMap: roughTex,
    roughness: 1.0,
    metalness: 0.96,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
    emissive: new THREE.Color('#92400E'),
    emissiveIntensity: 0.22,
  });

  disposables.push(geometry, albedoTex, bumpTex, roughTex, material);
  return { geometry, material, disposables };
}

// ============================================================================
// 2. Commercial Pillowed Silk & Gold-Foil Red Envelope (3D 云锦烫金红包)
// ============================================================================
export function createCommercialRedEnvelopeAsset(maxAnisotropy: number): CommercialMeshAsset {
  const disposables: { dispose: () => void }[] = [];

  // Sculpted pillowed silk envelope body (10 x 14 x 2 subdivision box with organic pillow swell)
  const w = 0.48;
  const h = 0.68;
  const d = 0.032;
  const bodyGeo = new THREE.BoxGeometry(w, h, d, 10, 14, 2);
  const pos = bodyGeo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / (w * 0.5);
    const ny = y / (h * 0.5);
    // Subtle corner chamfer + center banknote pillow swell
    const edgePinch = Math.max(0.28, (1 - Math.pow(nx, 4)) * (1 - Math.pow(ny, 4)));
    const cornerPull = 1 - Math.pow(nx * nx * ny * ny, 2) * 0.035;
    pos.setX(i, x * cornerPull);
    pos.setY(i, y * cornerPull);
    pos.setZ(i, z * (0.45 + 1.15 * edgePinch));
  }
  bodyGeo.computeVertexNormals();

  // Subtle 3D raised gold clasp seal medallion on the front flap tip
  const claspGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.012, 24);
  claspGeo.rotateX(Math.PI / 2);
  claspGeo.translate(0, 0.17, 0.027);

  // Normalize clasp UVs to the gold foil corner of texture so it gleams pure gold
  const claspUv = claspGeo.getAttribute('uv');
  for (let i = 0; i < claspUv.count; i++) {
    claspUv.setXY(i, 0.5, 0.765);
  }
  claspUv.needsUpdate = true;

  const backClaspGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.01, 20);
  backClaspGeo.rotateX(Math.PI / 2);
  backClaspGeo.translate(0, 0.17, -0.025);
  const backUv = backClaspGeo.getAttribute('uv');
  for (let i = 0; i < backUv.count; i++) {
    backUv.setXY(i, 0.5, 0.765);
  }
  backUv.needsUpdate = true;

  const geometry = mergeNormalizedParts([bodyGeo, claspGeo, backClaspGeo]);

  // 512x768 Jacquard Silk + Metallic Gold-Foil Texture Set
  const texW = 512;
  const texH = 768;
  const cx = texW / 2;

  const albedoC = document.createElement('canvas');
  albedoC.width = texW;
  albedoC.height = texH;
  const actx = albedoC.getContext('2d')!;

  const bumpC = document.createElement('canvas');
  bumpC.width = texW;
  bumpC.height = texH;
  const bctx = bumpC.getContext('2d')!;

  const roughC = document.createElement('canvas');
  roughC.width = texW;
  roughC.height = texH;
  const rctx = roughC.getContext('2d')!;

  const metalC = document.createElement('canvas');
  metalC.width = texW;
  metalC.height = texH;
  const mctx = metalC.getContext('2d')!;

  // Crimson silk gradient
  const silkGrad = actx.createLinearGradient(0, 0, 0, texH);
  silkGrad.addColorStop(0, '#E11D48');
  silkGrad.addColorStop(0.38, '#C81E1E');
  silkGrad.addColorStop(0.75, '#991B1B');
  silkGrad.addColorStop(1, '#7F1D1D');
  actx.fillStyle = silkGrad;
  actx.fillRect(0, 0, texW, texH);

  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, texW, texH);

  rctx.fillStyle = '#8A8A8A'; // Satin silk (~0.54 roughness)
  rctx.fillRect(0, 0, texW, texH);

  mctx.fillStyle = '#121212'; // Non-metallic silk (~0.07 metalness)
  mctx.fillRect(0, 0, texW, texH);

  // Traditional cloud-circle jacquard pattern embossed into the silk
  actx.strokeStyle = 'rgba(254, 240, 138, 0.12)';
  actx.lineWidth = 2;
  bctx.strokeStyle = '#929292';
  bctx.lineWidth = 2.5;
  for (let y = 40; y < texH; y += 64) {
    for (let x = (y % 128 === 40 ? 0 : 32); x < texW + 40; x += 64) {
      actx.beginPath();
      actx.arc(x, y, 22, 0, Math.PI * 2);
      actx.stroke();
      bctx.beginPath();
      bctx.arc(x, y, 22, 0, Math.PI * 2);
      bctx.stroke();
    }
  }

  // Gold foil borders & corner frets
  const drawGoldStroke = (fn: (c: CanvasRenderingContext2D) => void) => {
    actx.strokeStyle = '#FDE047';
    bctx.strokeStyle = '#E8E8E8';
    rctx.strokeStyle = '#222222';
    mctx.strokeStyle = '#EDEDED';
    fn(actx);
    fn(bctx);
    fn(rctx);
    fn(mctx);
  };

  drawGoldStroke((c) => {
    c.lineWidth = 10;
    c.strokeRect(20, 20, texW - 40, texH - 40);
    c.lineWidth = 3;
    c.strokeRect(34, 34, texW - 68, texH - 68);
  });

  // Top curved flap
  const flapGrad = actx.createLinearGradient(0, 0, 0, 195);
  flapGrad.addColorStop(0, '#991B1B');
  flapGrad.addColorStop(1, '#DC2626');
  actx.fillStyle = flapGrad;
  actx.beginPath();
  actx.moveTo(20, 20);
  actx.lineTo(texW - 20, 20);
  actx.lineTo(texW - 20, 138);
  actx.quadraticCurveTo(cx, 224, 20, 138);
  actx.closePath();
  actx.fill();

  drawGoldStroke((c) => {
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(20, 138);
    c.quadraticCurveTo(cx, 224, texW - 20, 138);
    c.stroke();
  });

  // Top gold clasp area
  for (const [c, col] of [
    [actx, '#FEF08A'],
    [bctx, '#FFFFFF'],
    [rctx, '#181818'],
    [mctx, '#FFFFFF'],
  ] as [CanvasRenderingContext2D, string][]) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(cx, 180, 22, 0, Math.PI * 2);
    c.fill();
  }

  // Centerpiece diamond (斗方福)
  const cy = 435;
  const diamondHalf = 148;

  for (const [c, isFoil] of [
    [actx, true],
    [bctx, true],
    [rctx, true],
    [mctx, true],
  ] as [CanvasRenderingContext2D, boolean][]) {
    c.save();
    c.translate(cx, cy);
    c.rotate(Math.PI / 4);
    if (isFoil) {
      c.fillStyle =
        c === actx ? '#FBBF24' : c === bctx ? '#F0F0F0' : c === rctx ? '#202020' : '#F2F2F2';
      c.fillRect(-diamondHalf, -diamondHalf, diamondHalf * 2, diamondHalf * 2);

      const innerHalf = diamondHalf - 14;
      c.fillStyle =
        c === actx ? '#991B1B' : c === bctx ? '#6E6E6E' : c === rctx ? '#828282' : '#141414';
      c.fillRect(-innerHalf, -innerHalf, innerHalf * 2, innerHalf * 2);

      c.strokeStyle =
        c === actx ? '#FEF08A' : c === bctx ? '#E8E8E8' : c === rctx ? '#242424' : '#EBEBEB';
      c.lineWidth = 4;
      c.strokeRect(-innerHalf + 10, -innerHalf + 10, (innerHalf - 10) * 2, (innerHalf - 10) * 2);
    }
    c.restore();
  }

  // Bold golden 福 calligraphy embossed in gold foil
  for (const [c, col] of [
    [actx, '#FEF08A'],
    [bctx, '#FFFFFF'],
    [rctx, '#181818'],
    [mctx, '#FAFAFA'],
  ] as [CanvasRenderingContext2D, string][]) {
    c.save();
    c.fillStyle = col;
    c.font = 'bold 198px "KaiTi", "STKaiti", "Noto Serif SC", "Songti SC", "PingFang SC", serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('福', cx, cy + 6);
    c.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillText('鸿运大吉', cx, texH - 76);
    c.restore();
  }

  const albedoTex = new THREE.CanvasTexture(albedoC);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = maxAnisotropy;

  const bumpTex = new THREE.CanvasTexture(bumpC);
  bumpTex.anisotropy = maxAnisotropy;

  const roughTex = new THREE.CanvasTexture(roughC);
  roughTex.anisotropy = maxAnisotropy;

  const metalTex = new THREE.CanvasTexture(metalC);
  metalTex.anisotropy = maxAnisotropy;

  const material = new THREE.MeshPhysicalMaterial({
    map: albedoTex,
    bumpMap: bumpTex,
    bumpScale: 0.015,
    roughnessMap: roughTex,
    metalnessMap: metalTex,
    roughness: 1.0,
    metalness: 1.0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
    emissive: new THREE.Color('#7F1D1D'),
    emissiveIntensity: 0.25,
  });

  disposables.push(geometry, albedoTex, bumpTex, roughTex, metalTex, material);
  return { geometry, material, disposables };
}

// ============================================================================
// 3. Commercial Sculpted 3D Fish Assets (3 Species: 锦鲤 / 神仙斗鱼 / 珊瑚热带鱼)
// ============================================================================
function buildLoftedFishBody(
  bodyLen: number,
  profileFn: (t: number) => { rx: number; ryTop: number; ryBot: number }
): THREE.BufferGeometry {
  const segsU = 22;
  const segsV = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segsU; i++) {
    const t = i / segsU;
    const x = (0.5 - t) * bodyLen; // +bodyLen/2 (nose) -> -bodyLen/2 (peduncle)
    const { rx, ryTop, ryBot } = profileFn(t);

    for (let j = 0; j <= segsV; j++) {
      const phi = (j / segsV) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const ry = cosP >= 0 ? ryTop : ryBot;
      // Subtle fusiform taper along spine
      const y = cosP * ry;
      const z = sinP * rx;
      positions.push(x, y, z);

      // Map top half & bottom half symmetrically into v=[0.42..0.95], u=[0.04..0.78]
      const u = 0.04 + t * 0.74;
      const v = 0.42 + (0.5 + 0.5 * cosP) * 0.53;
      uvs.push(u, v);
    }
  }

  const stride = segsV + 1;
  for (let i = 0; i < segsU; i++) {
    for (let j = 0; j < segsV; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFinPatch(
  uSegs: number,
  vSegs: number,
  pointFn: (u: number, v: number) => [number, number, number],
  uvRect: [number, number, number, number]
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const [u0, v0, u1, v1] = uvRect;

  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const [x, y, z] = pointFn(u, v);
      positions.push(x, y, z);
      uvs.push(THREE.MathUtils.lerp(u0, u1, u), THREE.MathUtils.lerp(v0, v1, v));
    }
  }

  const stride = vSegs + 1;
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createFishSpeciesTextures(
  species: 0 | 1 | 2,
  maxAnisotropy: number
): { albedoTex: THREE.CanvasTexture; bumpTex: THREE.CanvasTexture } {
  const size = 512;
  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const actx = albedoC.getContext('2d')!;

  const bumpC = document.createElement('canvas');
  bumpC.width = size;
  bumpC.height = size;
  const bctx = bumpC.getContext('2d')!;

  bctx.fillStyle = '#7C7C7C';
  bctx.fillRect(0, 0, size, size);

  if (species === 0) {
    // Species 0: Imperial Kohaku / Sanke Koi (锦绣锦鲤)
    const bodyG = actx.createLinearGradient(0, size * 0.05, 0, size * 0.65);
    bodyG.addColorStop(0, '#EA580C'); // Dorsal warm vermilion-orange
    bodyG.addColorStop(0.32, '#FFF7ED'); // Porcelain pearl white flank
    bodyG.addColorStop(0.6, '#FFFFFF');
    bodyG.addColorStop(1, '#FDE68A');
    actx.fillStyle = bodyG;
    actx.fillRect(0, 0, size, size);

    // Organic koi vermilion & sumi ink blotches on body region (top half of UV: y < 0.60)
    const patches: [number, number, number, number, string][] = [
      [85, 95, 58, 42, '#EF4444'],
      [195, 78, 72, 48, '#F97316'],
      [295, 118, 48, 36, '#DC2626'],
      [152, 145, 30, 22, '#1E293B'],
      [250, 72, 26, 20, '#1E293B'],
      [348, 92, 42, 30, '#EA580C'],
    ];
    for (const [px, py, rx, ry, col] of patches) {
      actx.fillStyle = col;
      actx.beginPath();
      actx.ellipse(px, py, rx, ry, 0.25, 0, Math.PI * 2);
      actx.fill();
    }

    // Translucent silk fin band (bottom region v=[0..0.38] -> canvas y=[0.62*size..size])
    const finG = actx.createLinearGradient(0, size * 0.62, 0, size);
    finG.addColorStop(0, '#FED7AA');
    finG.addColorStop(0.55, '#FEF3C7');
    finG.addColorStop(1, '#FFFFFF');
    actx.fillStyle = finG;
    actx.fillRect(0, size * 0.62, size, size * 0.38);
  } else if (species === 1) {
    // Species 1: Celestial Sapphire Veil Betta / Angelfish (星海孔雀斗鱼)
    const bodyG = actx.createLinearGradient(0, 0, size * 0.8, size * 0.62);
    bodyG.addColorStop(0, '#1E3A8A');
    bodyG.addColorStop(0.45, '#0284C7');
    bodyG.addColorStop(0.8, '#22D3EE');
    bodyG.addColorStop(1, '#A5F3FC');
    actx.fillStyle = bodyG;
    actx.fillRect(0, 0, size, size);

    // Metallic iridescent turquoise-violet bands
    actx.fillStyle = 'rgba(129, 140, 248, 0.45)';
    for (let x = 90; x < 390; x += 65) {
      actx.fillRect(x, 0, 26, size * 0.6);
    }

    // Flowing silk fin gradient (sapphire -> electric cyan -> rose gold tip)
    const finG = actx.createLinearGradient(0, size * 0.62, 0, size);
    finG.addColorStop(0, '#1D4ED8');
    finG.addColorStop(0.5, '#06B6D4');
    finG.addColorStop(0.86, '#67E8F9');
    finG.addColorStop(1, '#FDE68A');
    actx.fillStyle = finG;
    actx.fillRect(0, size * 0.62, size, size * 0.38);
  } else {
    // Species 2: Tropical Coral Reef Butterflyfish / Tang (珊瑚蝶鱼)
    const bodyG = actx.createLinearGradient(0, 0, size * 0.8, 0);
    bodyG.addColorStop(0, '#0EA5E9');
    bodyG.addColorStop(0.35, '#22D3EE');
    bodyG.addColorStop(0.68, '#FACC15');
    bodyG.addColorStop(1, '#FB7185');
    actx.fillStyle = bodyG;
    actx.fillRect(0, 0, size, size);

    // Vertical dark reef stripes
    actx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    actx.fillRect(72, 0, 24, size * 0.62);
    actx.fillRect(285, 0, 22, size * 0.62);

    const finG = actx.createLinearGradient(0, size * 0.62, 0, size);
    finG.addColorStop(0, '#F59E0B');
    finG.addColorStop(0.6, '#38BDF8');
    finG.addColorStop(1, '#E0F2FE');
    actx.fillStyle = finG;
    actx.fillRect(0, size * 0.62, size, size * 0.38);
  }

  // Fish scales diamond relief across body region (y: 0..size*0.60)
  for (let row = 0; row < 16; row++) {
    const cy = row * 19;
    for (let col = 0; col < 18; col++) {
      const cx = col * 24 + (row % 2 === 0 ? 0 : 12);
      actx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      actx.lineWidth = 1.2;
      actx.beginPath();
      actx.arc(cx, cy, 11, -Math.PI * 0.42, Math.PI * 0.42);
      actx.stroke();

      bctx.strokeStyle = '#B8B8B8';
      bctx.lineWidth = 2;
      bctx.beginPath();
      bctx.arc(cx, cy, 11, -Math.PI * 0.42, Math.PI * 0.42);
      bctx.stroke();
    }
  }

  // Fin-ray striations in bottom fin band (y: size*0.62..size)
  for (let x = 0; x < size; x += 10) {
    actx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    actx.lineWidth = 1.5;
    actx.beginPath();
    actx.moveTo(x, size * 0.62);
    actx.lineTo(x + 4, size);
    actx.stroke();

    bctx.strokeStyle = '#C4C4C4';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.moveTo(x, size * 0.62);
    bctx.lineTo(x + 4, size);
    bctx.stroke();
  }

  // Glossy Eye patch at top-right corner of UV space (u ~ [0.82..0.99], v ~ [0.76..0.98] -> canvas x: 420..506, y: 10..120)
  const ex = 464;
  const ey = 64;
  actx.fillStyle = '#090D16';
  actx.fillRect(412, 0, 100, 128);
  actx.fillStyle = '#FDE047';
  actx.beginPath();
  actx.arc(ex, ey, 34, 0, Math.PI * 2);
  actx.fill();
  actx.fillStyle = '#030712';
  actx.beginPath();
  actx.arc(ex, ey, 22, 0, Math.PI * 2);
  actx.fill();
  actx.fillStyle = '#FFFFFF';
  actx.beginPath();
  actx.arc(ex - 7, ey - 8, 7, 0, Math.PI * 2);
  actx.fill();

  const albedoTex = new THREE.CanvasTexture(albedoC);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = maxAnisotropy;

  const bumpTex = new THREE.CanvasTexture(bumpC);
  bumpTex.anisotropy = maxAnisotropy;

  return { albedoTex, bumpTex };
}

function applyFishEyeUvs(eyeGeo: THREE.BufferGeometry, side: number): void {
  const norm = eyeGeo.getAttribute('normal');
  const uv = eyeGeo.getAttribute('uv');
  for (let k = 0; k < uv.count; k++) {
    // Project eye hemisphere outward along +/-Z (fish lateral axis)
    const nx = norm.getX(k);
    const ny = norm.getY(k);
    const nz = norm.getZ(k) * side;
    if (nz > -0.15) {
      uv.setXY(k, 0.906 + nx * 0.065, 0.875 + ny * 0.085);
    } else {
      uv.setXY(k, 0.906, 0.875);
    }
  }
  uv.needsUpdate = true;
}

export function createCommercialFishAssets(
  maxAnisotropy: number,
  sharedTimeUniform: { value: number }
): CommercialMeshAsset[] {
  const assets: CommercialMeshAsset[] = [];

  for (const species of [0, 1, 2] as const) {
    const disposables: { dispose: () => void }[] = [];
    const parts: THREE.BufferGeometry[] = [];

    if (species === 0) {
      // Imperial Koi
      const bodyLen = 0.56;
      parts.push(
        buildLoftedFishBody(bodyLen, (t) => {
          const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
          const taper = Math.max(0.015, env * (1 - 0.38 * t));
          return {
            rx: 0.068 * taper + 0.008 * (1 - t),
            ryTop: 0.088 * taper + 0.01 * (1 - t),
            ryBot: 0.072 * taper + 0.008 * (1 - t),
          };
        })
      );
      // Flowing forked caudal tail
      parts.push(
        buildFinPatch(
          8,
          10,
          (u, v) => {
            const x = -0.25 - u * 0.24;
            const spread = (v - 0.5) * 2;
            const flare = 0.03 + u * 0.145;
            const notch = 1 - Math.exp(-Math.pow(spread * 2.2, 2)) * u * 0.42;
            const y = spread * flare;
            const z = Math.sin(u * Math.PI * 0.8 + spread * 1.1) * 0.018 * u;
            return [x + (1 - notch) * 0.06, y, z];
          },
          [0.05, 0.04, 0.75, 0.34]
        )
      );
      // Dorsal crest fin
      parts.push(
        buildFinPatch(
          10,
          4,
          (u, v) => {
            const x = 0.06 - u * 0.22;
            const arch = Math.sin(u * Math.PI) * 0.075 + 0.015;
            const y = 0.048 + v * arch;
            const z = Math.sin(u * 4.0) * 0.006 * v;
            return [x, y, z];
          },
          [0.1, 0.06, 0.7, 0.34]
        )
      );
      // Pectoral fins (left & right)
      for (const side of [-1, 1]) {
        parts.push(
          buildFinPatch(
            6,
            6,
            (u, v) => {
              const x = 0.12 - u * 0.12 - v * 0.04;
              const y = -0.028 - v * 0.045;
              const z = side * (0.042 + v * 0.115 * Math.sin((0.25 + u * 0.75) * Math.PI * 0.85));
              return [x, y, z];
            },
            [0.15, 0.05, 0.68, 0.35]
          )
        );
      }
      // Left & Right 3D Eyes
      for (const side of [-1, 1]) {
        const eye = new THREE.SphereGeometry(0.018, 12, 10);
        applyFishEyeUvs(eye, side);
        eye.translate(0.185, 0.022, side * 0.036);
        parts.push(eye);
      }
    } else if (species === 1) {
      // Celestial Veil Angelfish / Betta
      const bodyLen = 0.42;
      parts.push(
        buildLoftedFishBody(bodyLen, (t) => {
          const env = Math.sin(Math.pow(t, 0.65) * Math.PI);
          return {
            rx: 0.052 * env + 0.008 * (1 - t),
            ryTop: 0.14 * env + 0.012 * (1 - t),
            ryBot: 0.125 * env + 0.012 * (1 - t),
          };
        })
      );
      // Sweeping ribbon veil caudal fin
      parts.push(
        buildFinPatch(
          10,
          12,
          (u, v) => {
            const x = -0.18 - u * 0.28;
            const spread = (v - 0.5) * 2;
            const flare = 0.04 + Math.pow(u, 0.72) * 0.19;
            const wave = Math.sin(u * Math.PI * 1.4 + spread * 2.2) * 0.022 * u;
            return [x, spread * flare, wave];
          },
          [0.05, 0.02, 0.85, 0.35]
        )
      );
      // Long sweeping dorsal plume
      parts.push(
        buildFinPatch(
          10,
          6,
          (u, v) => {
            const x = 0.04 - u * 0.28;
            const hFin = Math.pow(u, 0.65) * 0.145 * Math.sin((1 - u * 0.35) * Math.PI * 0.85);
            const y = 0.095 + v * hFin - u * 0.03;
            const z = Math.sin(u * 5.0) * 0.01 * v;
            return [x, y, z];
          },
          [0.12, 0.02, 0.82, 0.35]
        )
      );
      // Sweeping ventral veil fin
      parts.push(
        buildFinPatch(
          10,
          6,
          (u, v) => {
            const x = 0.02 - u * 0.27;
            const hFin = Math.pow(u, 0.6) * 0.14;
            const y = -0.088 - v * hFin + u * 0.025;
            const z = Math.cos(u * 4.5) * 0.01 * v;
            return [x, y, z];
          },
          [0.12, 0.02, 0.82, 0.35]
        )
      );
      for (const side of [-1, 1]) {
        parts.push(
          buildFinPatch(
            6,
            6,
            (u, v) => [0.09 - u * 0.1 - v * 0.03, -0.02 - v * 0.04, side * (0.032 + v * 0.095)],
            [0.2, 0.04, 0.75, 0.34]
          )
        );
        const eye = new THREE.SphereGeometry(0.018, 12, 10);
        applyFishEyeUvs(eye, side);
        eye.translate(0.135, 0.028, side * 0.028);
        parts.push(eye);
      }
    } else {
      // Reef Tropical Tang / Butterflyfish
      const bodyLen = 0.46;
      parts.push(
        buildLoftedFishBody(bodyLen, (t) => {
          const env = Math.sin(Math.pow(t, 0.68) * Math.PI);
          return {
            rx: 0.056 * env + 0.008 * (1 - t),
            ryTop: 0.115 * env + 0.01 * (1 - t),
            ryBot: 0.105 * env + 0.01 * (1 - t),
          };
        })
      );
      // Lunate crescent caudal fin
      parts.push(
        buildFinPatch(
          8,
          10,
          (u, v) => {
            const spread = (v - 0.5) * 2;
            const curveBack = Math.pow(Math.abs(spread), 1.6) * u * 0.08;
            const x = -0.2 - u * 0.18 - curveBack;
            const y = spread * (0.03 + u * 0.145);
            return [x, y, Math.sin(spread * 2.0) * 0.008 * u];
          },
          [0.05, 0.04, 0.8, 0.35]
        )
      );
      // Dorsal ridge fin
      parts.push(
        buildFinPatch(
          10,
          4,
          (u, v) => [0.05 - u * 0.22, 0.075 + v * 0.068 * Math.sin(u * Math.PI * 0.9), 0],
          [0.12, 0.04, 0.78, 0.34]
        )
      );
      for (const side of [-1, 1]) {
        parts.push(
          buildFinPatch(
            6,
            6,
            (u, v) => [0.1 - u * 0.095 - v * 0.03, -0.025 - v * 0.038, side * (0.034 + v * 0.092)],
            [0.2, 0.05, 0.72, 0.35]
          )
        );
        const eye = new THREE.SphereGeometry(0.018, 12, 10);
        applyFishEyeUvs(eye, side);
        eye.translate(0.155, 0.024, side * 0.031);
        parts.push(eye);
      }
    }

    const geometry = mergeNormalizedParts(parts);
    const { albedoTex, bumpTex } = createFishSpeciesTextures(species, maxAnisotropy);

    const material = new THREE.MeshPhysicalMaterial({
      map: albedoTex,
      bumpMap: bumpTex,
      bumpScale: 0.008,
      roughness: 0.14,
      metalness: 0.18,
      iridescence: 0.92,
      iridescenceIOR: 1.45,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      side: THREE.DoubleSide,
    });
    material.customProgramCacheKey = () => 'fish_swim_wave_v2';
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float instPhase = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2] * 2.3;
          #else
            float instPhase = 0.0;
          #endif
          float swimWave = sin(uTime * 7.2 + instPhase - transformed.x * 8.2) * smoothstep(0.16, -0.34, transformed.x) * 0.08;
          transformed.z += swimWave;`
        );
    };

    disposables.push(geometry, albedoTex, bumpTex, material);
    assets.push({ geometry, material, disposables });
  }

  return assets;
}

// ============================================================================
// 4. Commercial Sculpted 3D Butterfly Assets (3 Species: 蓝闪蝶 / 鎏金凤尾蝶 / 紫韵仙蝶)
// ============================================================================
function buildButterflyWingSurface(
  side: -1 | 1,
  wingSpan: number,
  wingLength: number
): THREE.BufferGeometry {
  const segX = 12;
  const segZ = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segX; i++) {
    const fx = i / segX; // 0 (thorax hinge) -> 1 (wing tip)
    const x = side * (0.016 + fx * wingSpan);
    // Natural wing camber arch
    const camberY = Math.sin(fx * Math.PI) * 0.022;

    for (let j = 0; j <= segZ; j++) {
      const fz = j / segZ; // 0 (tail edge) -> 1 (front edge)
      const z = (fz - 0.52) * wingLength;
      const chordCurve = Math.sin(fz * Math.PI) * 0.012 * fx;
      positions.push(x, camberY + chordCurve, z);

      // Symmetric UV around u=0.5 so left & right wings sample symmetric botanical wing art!
      const u = side === 1 ? 0.5 + fx * 0.48 : 0.5 - fx * 0.48;
      const v = 0.04 + fz * 0.92;
      uvs.push(u, v);
    }
  }

  const stride = segZ + 1;
  for (let i = 0; i < segX; i++) {
    for (let j = 0; j < segZ; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      if (side === 1) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildButterflyBodyParts(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];

  // Segmented Head + Plump Thorax + Tapered Abdomen along +Z (head) to -Z (tail)
  const segsZ = 16;
  const segsR = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segsZ; i++) {
    const t = i / segsZ; // 0 (+Z head) -> 1 (-Z abdomen tip)
    const z = (0.38 - t) * 0.36;
    let r = 0.012;
    if (t < 0.14) {
      r = 0.016 * Math.sin((t / 0.14) * Math.PI * 0.85 + 0.25); // Head
    } else if (t < 0.42) {
      r = 0.022 * Math.sin(((t - 0.14) / 0.28) * Math.PI * 0.75 + 0.35); // Thorax
    } else {
      const abT = (t - 0.42) / 0.58;
      r = 0.015 * Math.sin((1 - abT * 0.85) * Math.PI * 0.55); // Tapered segmented abdomen
    }

    for (let j = 0; j <= segsR; j++) {
      const a = (j / segsR) * Math.PI * 2;
      positions.push(Math.cos(a) * r, Math.sin(a) * r * 0.9, z);
      // Sample dark velvety body patch at center (u=0.5, v=0.5)
      uvs.push(0.5, 0.55);
    }
  }

  const stride = segsR + 1;
  for (let i = 0; i < segsZ; i++) {
    for (let j = 0; j < segsR; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bodyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bodyGeo.setIndex(indices);
  bodyGeo.computeVertexNormals();
  parts.push(bodyGeo);

  // Twin Delicate Curved Antennae
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.006, 0.012, 0.13),
      new THREE.Vector3(side * 0.024, 0.036, 0.185),
      new THREE.Vector3(side * 0.055, 0.054, 0.225),
    ]);
    const antGeo = new THREE.TubeGeometry(curve, 10, 0.0032, 6, false);
    const uv = antGeo.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.5, 0.55);
    parts.push(antGeo);
  }

  return parts;
}

function createButterflySpeciesTextures(
  species: 0 | 1 | 2,
  maxAnisotropy: number
): { albedoTex: THREE.CanvasTexture; alphaTex: THREE.CanvasTexture; bumpTex: THREE.CanvasTexture } {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const actx = albedoC.getContext('2d')!;

  const alphaC = document.createElement('canvas');
  alphaC.width = size;
  alphaC.height = size;
  const lctx = alphaC.getContext('2d')!;

  const bumpC = document.createElement('canvas');
  bumpC.width = size;
  bumpC.height = size;
  const bctx = bumpC.getContext('2d')!;

  actx.fillStyle = '#0F172A';
  actx.fillRect(0, 0, size, size);

  lctx.fillStyle = '#000000';
  lctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#686868';
  bctx.fillRect(0, 0, size, size);

  const palettes = [
    {
      // 0: Royal Blue Morpho
      inner: '#38BDF8',
      mid: '#2563EB',
      outer: '#1E1B4B',
      border: '#0B1120',
      spots: '#F8FAFC',
      vein: 'rgba(12, 18, 34, 0.78)',
    },
    {
      // 1: Imperial Golden Swallowtail
      inner: '#FEF08A',
      mid: '#F59E0B',
      outer: '#B45309',
      border: '#18181B',
      spots: '#FB7185',
      vein: 'rgba(20, 14, 10, 0.85)',
    },
    {
      // 2: Dream Purple Glasswing Fairy
      inner: '#F5D0FE',
      mid: '#C084FC',
      outer: '#7E22CE',
      border: '#2E1065',
      spots: '#67E8F9',
      vein: 'rgba(253, 224, 71, 0.68)',
    },
  ];
  const pal = palettes[species];

  // Helper to draw symmetric wing silhouettes on both sides
  const drawWingsMaskAndArt = (ctx: CanvasRenderingContext2D, isAlpha: boolean, isBump: boolean) => {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(side, 1);

      // Forewing silhouette (top half in canvas = -Y -> v near 1 after texture flipY=true)
      ctx.beginPath();
      ctx.moveTo(8, -22);
      ctx.bezierCurveTo(64, -158, 228, -225, 242, -112);
      ctx.bezierCurveTo(246, -42, 185, 8, 92, 12);
      ctx.closePath();

      if (isAlpha) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      } else if (isBump) {
        ctx.fillStyle = '#828282';
        ctx.fill();
      } else {
        const g = ctx.createRadialGradient(25, -45, 16, 125, -75, 225);
        g.addColorStop(0, pal.inner);
        g.addColorStop(0.55, pal.mid);
        g.addColorStop(0.84, pal.outer);
        g.addColorStop(1, pal.border);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 22;
        ctx.stroke();
      }

      // Hindwing silhouette (+Y in canvas) with optional swallowtail streamer
      ctx.beginPath();
      ctx.moveTo(8, 10);
      ctx.bezierCurveTo(108, 14, 198, 52, 178, 138);
      if (species === 1) {
        // Swallowtail streamer tail!
        ctx.bezierCurveTo(155, 188, 128, 215, 114, 244);
        ctx.lineTo(94, 232);
        ctx.bezierCurveTo(96, 198, 92, 176, 64, 168);
      } else {
        ctx.bezierCurveTo(154, 192, 92, 212, 46, 176);
      }
      ctx.bezierCurveTo(24, 144, 10, 96, 8, 10);
      ctx.closePath();

      if (isAlpha) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      } else if (isBump) {
        ctx.fillStyle = '#828282';
        ctx.fill();
      } else {
        const g = ctx.createRadialGradient(20, 62, 12, 92, 115, 185);
        g.addColorStop(0, pal.inner);
        g.addColorStop(0.52, pal.mid);
        g.addColorStop(0.84, pal.outer);
        g.addColorStop(1, pal.border);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 18;
        ctx.stroke();
      }

      // Wing veins & iridescent marginal jewel spots
      if (!isAlpha) {
        const veinAngles = [-0.95, -0.68, -0.44, -0.22, -0.04, 0.28, 0.56, 0.88, 1.15];
        for (const a of veinAngles) {
          const len = a < 0.1 ? 215 : 165;
          ctx.strokeStyle = isBump ? '#D4D4D4' : pal.vein;
          ctx.lineWidth = isBump ? 3.2 : 2.6;
          ctx.beginPath();
          ctx.moveTo(14, a < 0.1 ? -22 : 28);
          ctx.quadraticCurveTo(
            Math.cos(a) * len * 0.55,
            Math.sin(a) * len * 0.55 - (a < 0.1 ? 35 : 0),
            Math.cos(a) * len,
            Math.sin(a) * len - (a < 0.1 ? 35 : -20)
          );
          ctx.stroke();
        }

        // Outer border pearl/gem dots
        if (!isBump) {
          const spots: [number, number, number][] = [
            [212, -112, 7.5],
            [208, -78, 7],
            [188, -42, 6.5],
            [154, 115, 8],
            [126, 152, 8],
            [82, 165, 7],
          ];
          ctx.fillStyle = pal.spots;
          for (const [sx, sy, sr] of spots) {
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
          }

          // Central luminous wing ocellus (eyespots) on hindwing
          ctx.fillStyle = pal.border;
          ctx.beginPath();
          ctx.arc(98, 98, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pal.spots;
          ctx.beginPath();
          ctx.arc(98, 98, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  };

  drawWingsMaskAndArt(lctx, true, false);
  drawWingsMaskAndArt(bctx, false, true);
  drawWingsMaskAndArt(actx, false, false);

  // Dark velvety center strip for body & antennae
  actx.fillStyle = '#0F172A';
  actx.fillRect(cx - 14, 0, 28, size);
  lctx.fillStyle = '#FFFFFF';
  lctx.fillRect(cx - 14, 0, 28, size);

  const albedoTex = new THREE.CanvasTexture(albedoC);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = maxAnisotropy;

  const alphaTex = new THREE.CanvasTexture(alphaC);
  alphaTex.anisotropy = maxAnisotropy;

  const bumpTex = new THREE.CanvasTexture(bumpC);
  bumpTex.anisotropy = maxAnisotropy;

  return { albedoTex, alphaTex, bumpTex };
}

export function createCommercialButterflyAssets(
  maxAnisotropy: number,
  sharedTimeUniform: { value: number }
): CommercialMeshAsset[] {
  const assets: CommercialMeshAsset[] = [];

  for (const species of [0, 1, 2] as const) {
    const disposables: { dispose: () => void }[] = [];
    const wingSpan = species === 1 ? 0.37 : species === 0 ? 0.35 : 0.33;
    const wingLength = species === 1 ? 0.56 : 0.5;

    const parts: THREE.BufferGeometry[] = [
      ...buildButterflyBodyParts(),
      buildButterflyWingSurface(1, wingSpan, wingLength),
      buildButterflyWingSurface(-1, wingSpan, wingLength),
    ];

    const geometry = mergeNormalizedParts(parts);
    const { albedoTex, alphaTex, bumpTex } = createButterflySpeciesTextures(species, maxAnisotropy);

    const material = new THREE.MeshPhysicalMaterial({
      map: albedoTex,
      alphaMap: alphaTex,
      alphaTest: 0.38,
      bumpMap: bumpTex,
      bumpScale: 0.008,
      roughness: 0.22,
      metalness: 0.32,
      iridescence: 1.0,
      iridescenceIOR: 1.5,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      side: THREE.DoubleSide,
    });
    material.customProgramCacheKey = () => 'butterfly_wing_flap_v2';
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float instPhase = instanceMatrix[3][0] * 1.9 + instanceMatrix[3][2] * 2.1;
          #else
            float instPhase = 0.0;
          #endif
          float wingSpan = abs(transformed.x);
          float flapFactor = smoothstep(0.018, 0.26, wingSpan);
          float flap = sin(uTime * 11.2 + instPhase - wingSpan * 2.1);
          float flapAngle = flap * 0.68 * flapFactor;
          transformed.x = transformed.x * cos(flapAngle);
          transformed.y = transformed.y + wingSpan * sin(flapAngle) * 0.92;`
        );
    };

    disposables.push(geometry, albedoTex, alphaTex, bumpTex, material);
    assets.push({ geometry, material, disposables });
  }

  return assets;
}

// ============================================================================
// 5. Commercial Precision Jewelry-Cut Crystal Stars (3种高定宝石切面星星)
// ============================================================================
function buildBrilliantCutStarGeometry(
  points: number,
  outerR: number,
  innerR: number,
  tableR: number,
  tableZ: number,
  pavilionZ: number,
  alternateLong = false
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const total = points * 2;
  const girdleFront: THREE.Vector3[] = [];
  const girdleBack: THREE.Vector3[] = [];
  const tableFront: THREE.Vector3[] = [];
  const tableBack: THREE.Vector3[] = [];
  const girdleHalf = 0.012;

  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2 + Math.PI / 2;
    const isOuter = i % 2 === 0;
    let r = isOuter ? outerR : innerR;
    if (alternateLong && isOuter && (i / 2) % 2 === 1) {
      r *= 0.68;
    }
    const tr = isOuter ? tableR * 1.15 : tableR * 0.58;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    girdleFront.push(new THREE.Vector3(cosA * r, sinA * r, girdleHalf));
    girdleBack.push(new THREE.Vector3(cosA * r, sinA * r, -girdleHalf));
    tableFront.push(new THREE.Vector3(cosA * tr, sinA * tr, tableZ));
    tableBack.push(new THREE.Vector3(cosA * tr, sinA * tr, -tableZ));
  }

  const frontApex = new THREE.Vector3(0, 0, pavilionZ);
  const backApex = new THREE.Vector3(0, 0, -pavilionZ);
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const norm = new THREE.Vector3();
  const cent = new THREE.Vector3();

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    norm.crossVectors(ab, ac).normalize();
    cent.copy(a).add(b).add(c).divideScalar(3);

    let v1 = b;
    let v2 = c;
    if (norm.dot(cent) < 0) {
      v1 = c;
      v2 = b;
      norm.negate();
    }
    positions.push(a.x, a.y, a.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
    normals.push(norm.x, norm.y, norm.z, norm.x, norm.y, norm.z, norm.x, norm.y, norm.z);
    uvs.push(
      a.x / (outerR * 2) + 0.5,
      a.y / (outerR * 2) + 0.5,
      v1.x / (outerR * 2) + 0.5,
      v1.y / (outerR * 2) + 0.5,
      v2.x / (outerR * 2) + 0.5,
      v2.y / (outerR * 2) + 0.5
    );
  };

  for (let i = 0; i < total; i++) {
    const next = (i + 1) % total;
    // Crown bevel quads
    pushTri(tableFront[i], girdleFront[i], girdleFront[next]);
    pushTri(tableFront[i], girdleFront[next], tableFront[next]);
    // Front pavilion star table
    pushTri(frontApex, tableFront[i], tableFront[next]);

    // Back crown bevel quads
    pushTri(tableBack[i], girdleBack[next], girdleBack[i]);
    pushTri(tableBack[i], tableBack[next], girdleBack[next]);
    // Back pavilion star table
    pushTri(backApex, tableBack[next], tableBack[i]);

    // Crisp faceted girdle edge
    pushTri(girdleFront[i], girdleBack[i], girdleBack[next]);
    pushTri(girdleFront[i], girdleBack[next], girdleFront[next]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

export function createCommercialStarAssets(maxAnisotropy: number): CommercialMeshAsset[] {
  const disposables: { dispose: () => void }[] = [];

  // Shared micro-facet crystal sparkle bump texture
  const size = 256;
  const bumpC = document.createElement('canvas');
  bumpC.width = size;
  bumpC.height = size;
  const bctx = bumpC.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  const radial = bctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size * 0.48);
  radial.addColorStop(0, '#FFFFFF');
  radial.addColorStop(0.65, '#A0A0A0');
  radial.addColorStop(1, '#585858');
  bctx.fillStyle = radial;
  bctx.fillRect(0, 0, size, size);

  const bumpTex = new THREE.CanvasTexture(bumpC);
  bumpTex.anisotropy = maxAnisotropy;

  const starMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    bumpMap: bumpTex,
    bumpScale: 0.005,
    emissive: new THREE.Color('#FDE047'),
    emissiveIntensity: 0.14,
    roughness: 0.06,
    metalness: 0.94,
    iridescence: 0.85,
    iridescenceIOR: 1.4,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    flatShading: true,
  });

  disposables.push(bumpTex, starMat);

  const geos = [
    // Variant 0: Celestial 4-Point Cross Flare Star with diamond cut
    buildBrilliantCutStarGeometry(4, 0.34, 0.088, 0.09, 0.048, 0.072, false),
    // Variant 1: Sovereign 5-Point Jewelry Star
    buildBrilliantCutStarGeometry(5, 0.3, 0.125, 0.105, 0.048, 0.07, false),
    // Variant 2: Brilliant-Cut 8-Point Octagram Star
    buildBrilliantCutStarGeometry(8, 0.32, 0.115, 0.1, 0.044, 0.066, true),
  ];

  geos.forEach((g) => disposables.push(g));

  return geos.map((geometry, idx) => ({
    geometry,
    material: starMat,
    disposables: idx === 0 ? disposables : [],
  }));
}

// ============================================================================
// 6. Commercial 3D Shooting Meteors (黑曜鎏金流光彗星 / 星际流星雨)
// ============================================================================
export interface CommercialMeteorAssets {
  headAsset: CommercialMeshAsset;
  tailAsset: CommercialMeshAsset;
}

export function createCommercialMeteorAssets(
  maxAnisotropy: number,
  sharedTimeUniform: { value: number }
): CommercialMeteorAssets {
  const disposables: { dispose: () => void }[] = [];

  // 6A. Glowing Faceted Crystal Meteorite Nucleus (+X leading tip)
  const coreA = new THREE.OctahedronGeometry(0.075, 1);
  coreA.scale(1.45, 0.9, 0.9);
  const coreB = buildBrilliantCutStarGeometry(4, 0.15, 0.042, 0.04, 0.025, 0.04, false);
  coreB.rotateY(Math.PI / 2);
  const headGeo = mergeNormalizedParts([coreA, coreB]);

  const headMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    emissive: new THREE.Color('#FFFBEB'),
    emissiveIntensity: 1.65,
    roughness: 0.08,
    metalness: 0.45,
    clearcoat: 1.0,
    iridescence: 0.85,
  });

  // 6B. Volumetric Parabolic Comet Shroud + Orthogonal Plasma Ribbons (+X nose -> -X trailing tail)
  const tailParts: THREE.BufferGeometry[] = [];

  // 1) Parabolic tapered shroud along X: +0.14 (nose) -> -1.95 (tail tip)
  const segX = 18;
  const segR = 14;
  const shroudPos: number[] = [];
  const shroudUvs: number[] = [];
  const shroudIdx: number[] = [];

  for (let i = 0; i <= segX; i++) {
    const u = i / segX; // 0 = head nose, 1 = tail tip
    const x = 0.14 - u * 2.1;
    // Bulges gently right behind the head, then flares slightly outward like a comet coma tail
    const radius =
      u < 0.08
        ? Math.sin((u / 0.08) * (Math.PI / 2)) * 0.115
        : 0.115 * (1 - u * 0.42) + Math.pow(u, 1.5) * 0.06;

    for (let j = 0; j <= segR; j++) {
      const a = (j / segR) * Math.PI * 2;
      shroudPos.push(x, Math.cos(a) * radius, Math.sin(a) * radius);
      shroudUvs.push(u, j / segR);
    }
  }
  const stride = segR + 1;
  for (let i = 0; i < segX; i++) {
    for (let j = 0; j < segR; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      shroudIdx.push(a, b, d, b, c, d);
    }
  }
  const shroudGeo = new THREE.BufferGeometry();
  shroudGeo.setAttribute('position', new THREE.Float32BufferAttribute(shroudPos, 3));
  shroudGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shroudUvs, 2));
  shroudGeo.setIndex(shroudIdx);
  shroudGeo.computeVertexNormals();
  tailParts.push(shroudGeo);

  // 2) Orthogonal Cross-Fin Luminous Plasma Ribbons (visible from every angle)
  for (const planeRot of [0, Math.PI / 2]) {
    const ribSegX = 16;
    const ribPos: number[] = [];
    const ribUvs: number[] = [];
    const ribIdx: number[] = [];

    for (let i = 0; i <= ribSegX; i++) {
      const u = i / ribSegX;
      const x = 0.16 - u * 2.45;
      const halfH = u < 0.1 ? 0.04 + (u / 0.1) * 0.14 : 0.18 * (1 - u * 0.55);
      for (let j = 0; j <= 2; j++) {
        const v = j / 2;
        const y = (v - 0.5) * 2 * halfH;
        ribPos.push(x, y, 0);
        ribUvs.push(u, v);
      }
    }
    for (let i = 0; i < ribSegX; i++) {
      for (let j = 0; j < 2; j++) {
        const a = i * 3 + j;
        const b = (i + 1) * 3 + j;
        const c = (i + 1) * 3 + (j + 1);
        const d = i * 3 + (j + 1);
        ribIdx.push(a, b, d, b, c, d);
      }
    }
    const ribGeo = new THREE.BufferGeometry();
    ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribPos, 3));
    ribGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ribUvs, 2));
    ribGeo.setIndex(ribIdx);
    ribGeo.rotateX(planeRot);
    ribGeo.computeVertexNormals();
    tailParts.push(ribGeo);
  }

  const tailGeo = mergeNormalizedParts(tailParts);

  // 512x256 Comet Plasma & Stardust Streak Texture
  const texW = 512;
  const texH = 256;
  const albedoC = document.createElement('canvas');
  albedoC.width = texW;
  albedoC.height = texH;
  const actx = albedoC.getContext('2d')!;

  const alphaC = document.createElement('canvas');
  alphaC.width = texW;
  alphaC.height = texH;
  const lctx = alphaC.getContext('2d')!;

  // Note: u=0 (left edge of canvas) -> head; u=1 (right edge) -> tail tip
  const tailGrad = actx.createLinearGradient(0, 0, texW, 0);
  tailGrad.addColorStop(0.0, '#FFFFFF');
  tailGrad.addColorStop(0.14, '#FEF9C3');
  tailGrad.addColorStop(0.45, '#E2E8F0');
  tailGrad.addColorStop(0.82, '#94A3B8');
  tailGrad.addColorStop(1.0, '#000000');
  actx.fillStyle = tailGrad;
  actx.fillRect(0, 0, texW, texH);

  // Soft vertical edge falloff so ribbons never look sharp-edged
  const vMask = lctx.createLinearGradient(0, 0, 0, texH);
  vMask.addColorStop(0.0, '#000000');
  vMask.addColorStop(0.28, '#B0B0B0');
  vMask.addColorStop(0.5, '#FFFFFF');
  vMask.addColorStop(0.72, '#B0B0B0');
  vMask.addColorStop(1.0, '#000000');
  lctx.fillStyle = vMask;
  lctx.fillRect(0, 0, texW, texH);

  // Multiply longitudinal fade onto alpha map
  lctx.globalCompositeOperation = 'multiply';
  const hMask = lctx.createLinearGradient(0, 0, texW, 0);
  hMask.addColorStop(0.0, '#FFFFFF');
  hMask.addColorStop(0.18, '#E8E8E8');
  hMask.addColorStop(0.58, '#666666');
  hMask.addColorStop(0.88, '#1A1A1A');
  hMask.addColorStop(1.0, '#000000');
  lctx.fillStyle = hMask;
  lctx.fillRect(0, 0, texW, texH);
  lctx.globalCompositeOperation = 'source-over';

  // Glowing stardust filament streaks along the tail
  for (let i = 0; i < 36; i++) {
    const sy = 44 + ((i * 37) % (texH - 88));
    const sx = 12 + ((i * 53) % 140);
    const len = 110 + ((i * 71) % 240);
    const streakGrad = actx.createLinearGradient(sx, sy, sx + len, sy);
    streakGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
    streakGrad.addColorStop(1, 'rgba(255,255,255,0)');
    actx.strokeStyle = streakGrad;
    actx.lineWidth = 1.5 + (i % 3);
    actx.beginPath();
    actx.moveTo(sx, sy);
    actx.lineTo(sx + len, sy);
    actx.stroke();
  }

  const mapTex = new THREE.CanvasTexture(albedoC);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.anisotropy = maxAnisotropy;

  const alphaTex = new THREE.CanvasTexture(alphaC);
  alphaTex.anisotropy = maxAnisotropy;

  const tailMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
    map: mapTex,
    alphaMap: alphaTex,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  tailMat.customProgramCacheKey = () => 'meteor_plasma_tail_v1';
  tailMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedTimeUniform;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float plasmaShimmer = 0.78 + 0.28 * sin(vMapUv.x * 26.0 - uTime * 14.0 + vMapUv.y * 12.0);
        float headBoost = smoothstep(0.28, 0.0, vMapUv.x) * 0.65;
        diffuseColor.rgb *= (plasmaShimmer + headBoost);`
      );
  };

  disposables.push(headGeo, headMat, tailGeo, mapTex, alphaTex, tailMat);

  return {
    headAsset: {
      geometry: headGeo,
      material: headMat,
      disposables: [],
    },
    tailAsset: {
      geometry: tailGeo,
      material: tailMat,
      disposables,
    },
  };
}

