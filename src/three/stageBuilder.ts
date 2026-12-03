import * as THREE from 'three';
import type { FestiveThemeConfig } from './festiveThemes';
import { createTurntableTexture } from './proceduralTextures';
import type { DrawMode } from '../types/lottery';

export interface CeremonialStageRig {
  root: THREE.Group;
  skyMesh: THREE.Mesh;
  // Mode 1: 能量水晶球 (Faceted Iridescent Crystal Orb + Golden Core + Shards + Charge Ring)
  sphereModeGroup: THREE.Group;
  sphereCoreMesh: THREE.Mesh;
  sphereCageMesh: THREE.Group;
  crystalSwirlMesh: THREE.Mesh;
  innerBubbles: THREE.Mesh[];
  floatingShards: THREE.Group[];
  chargeRingGroup: THREE.Group;
  overloadArcs: THREE.Line[];
  nameAnchorGroup: THREE.Group;
  nameAnchors: THREE.Object3D[];
  // Mode 2: 命运转盘 (3D Neon-Gold Lucky Wheel suspended in space)
  wheelModeGroup: THREE.Group;
  turntableGroup: THREE.Group;
  turntableBeacons: THREE.Mesh[];
  // Mode 3: 惊喜盲盒 (3D Floating Red-Gold Mystery Gift Carousel)
  blindboxModeGroup: THREE.Group;
  blindboxCubes: THREE.Group[];
  // Shared Reveal Crown Trophy
  trophyGroup: THREE.Group;
  // Volumetric Core Halo Rays
  haloSprite: THREE.Sprite;
  materials: {
    skyMat: THREE.ShaderMaterial;
    plasmaMat: THREE.ShaderMaterial;
    crystalTintMat: THREE.ShaderMaterial;
    miniCoreOuterMat: THREE.ShaderMaterial;
    innerVolMat: THREE.ShaderMaterial;
    swirlMat: THREE.ShaderMaterial;
    chargePoolMat: THREE.ShaderMaterial;
    chargeVeilMat: THREE.ShaderMaterial;
    chargeSparksMat: THREE.ShaderMaterial;
    crystalEdgeMat: THREE.LineBasicMaterial;
    chargeRingMat: THREE.MeshBasicMaterial;
    arcMat: THREE.LineBasicMaterial;
    goldMat: THREE.MeshPhysicalMaterial;
    lacquerMat: THREE.MeshPhysicalMaterial;
    emissiveTrimMat: THREE.MeshStandardMaterial;
    innerPrismMat: THREE.MeshStandardMaterial;
    turntableMat: THREE.MeshStandardMaterial;
  };
  setMode: (mode: DrawMode) => void;
  setParticipantNames: (items: { name: string; color: string }[]) => void;
  updateNameSprites: (
    camera: THREE.Camera,
    highlightedIndices: Set<number>,
    showNames: boolean,
    elapsed: number
  ) => void;
  applyTheme: (theme: FestiveThemeConfig) => void;
  dispose: () => void;
}

function createHaloGlowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.49);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.5)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.8, 'rgba(255, 255, 255, 0.03)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createParticipantNameTexture(
  name: string,
  colorHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 512;
  const height = 160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const cx = width / 2;
  const cy = height / 2;

  ctx.clearRect(0, 0, width, height);

  // Soft cosmic radial starlight halo behind the glyphs (zero box/border)
  const col = new THREE.Color(colorHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 210);
  aura.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.24)`);
  aura.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.08)`);
  aura.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  const fontSize = name.length >= 5 ? 54 : name.length === 4 ? 62 : 70;
  ctx.font = `800 ${fontSize}px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Crisp subtle dark separation shadow so names stay legible over bright core bloom
  ctx.shadowColor = 'rgba(4, 6, 16, 0.78)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 2;

  // Luminous top-lit gradient fill so glyphs feel embedded in 3D space
  const textGrad = ctx.createLinearGradient(0, cy - fontSize * 0.55, 0, cy + fontSize * 0.55);
  textGrad.addColorStop(0, '#FFFFFF');
  textGrad.addColorStop(0.32, colorHex);
  textGrad.addColorStop(1, colorHex);

  ctx.fillStyle = textGrad;
  ctx.fillText(name, cx, cy + 2);

  // Subtle colored outer light bloom stroke
  ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.55)`;
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 0;
  ctx.fillText(name, cx, cy + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Builds a true flat-shaded Pentagon/Hexagon Dual Polyhedron (Goldberg Crystal Orb)
// with per-face normals, edge-seam distance (aEdgeDist), and per-facet seed (aFaceSeed).
function createCrystalOrbPolyhedron(radius: number, detail: number): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(1, detail);
  const posAttr = base.getAttribute('position');
  const triCount = posAttr.count / 3;

  const vertMap = new Map<string, { pos: THREE.Vector3; tris: number[] }>();
  const centroids: THREE.Vector3[] = [];
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();

  const keyOf = (v: THREE.Vector3) =>
    `${Math.round(v.x * 10000)}_${Math.round(v.y * 10000)}_${Math.round(v.z * 10000)}`;

  for (let t = 0; t < triCount; t++) {
    p0.fromBufferAttribute(posAttr, t * 3);
    p1.fromBufferAttribute(posAttr, t * 3 + 1);
    p2.fromBufferAttribute(posAttr, t * 3 + 2);

    const c = new THREE.Vector3().add(p0).add(p1).add(p2).normalize().multiplyScalar(radius);
    centroids.push(c);

    for (const p of [p0, p1, p2]) {
      const k = keyOf(p);
      let entry = vertMap.get(k);
      if (!entry) {
        entry = { pos: p.clone().normalize(), tris: [] };
        vertMap.set(k, entry);
      }
      entry.tris.push(t);
    }
  }
  base.dispose();

  const positions: number[] = [];
  const normals: number[] = [];
  const edgeDists: number[] = [];
  const faceSeeds: number[] = [];

  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  const refUp = new THREE.Vector3(0, 1, 0);
  const refAlt = new THREE.Vector3(1, 0, 0);
  const eA = new THREE.Vector3();
  const eB = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();

  let faceIndex = 0;
  vertMap.forEach((v) => {
    const n = v.pos;
    const up = Math.abs(n.y) < 0.9 ? refUp : refAlt;
    t1.crossVectors(up, n).normalize();
    t2.crossVectors(n, t1).normalize();

    const ring = v.tris
      .map((ti) => {
        const c = centroids[ti];
        return { c, ang: Math.atan2(c.dot(t2), c.dot(t1)) };
      })
      .sort((a, b) => a.ang - b.ang);

    const len = ring.length;
    if (len < 3) return;

    const center = new THREE.Vector3();
    for (let k = 0; k < len; k++) {
      center.add(ring[k].c);
    }
    center.divideScalar(len);

    eA.subVectors(ring[0].c, center);
    eB.subVectors(ring[1].c, center);
    faceNormal.crossVectors(eA, eB).normalize();
    if (faceNormal.dot(n) < 0) {
      faceNormal.negate();
    }

    const seed = (faceIndex * 0.6180339887) % 1;
    faceIndex++;

    for (let k = 0; k < len; k++) {
      const a = ring[k].c;
      const b = ring[(k + 1) % len].c;

      // Ensure outward winding matching faceNormal
      eA.subVectors(a, center);
      eB.subVectors(b, center);
      const crossDot = eA.clone().cross(eB).dot(faceNormal);
      const v1 = crossDot >= 0 ? a : b;
      const v2 = crossDot >= 0 ? b : a;

      positions.push(center.x, center.y, center.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
      normals.push(
        faceNormal.x,
        faceNormal.y,
        faceNormal.z,
        faceNormal.x,
        faceNormal.y,
        faceNormal.z,
        faceNormal.x,
        faceNormal.y,
        faceNormal.z
      );
      edgeDists.push(1.0, 0.0, 0.0);
      faceSeeds.push(seed, seed, seed);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('aEdgeDist', new THREE.Float32BufferAttribute(edgeDists, 1));
  geo.setAttribute('aFaceSeed', new THREE.Float32BufferAttribute(faceSeeds, 1));
  return geo;
}

export function buildCeremonialStage(
  initialTheme: FestiveThemeConfig,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): CeremonialStageRig {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 0. Seamless 360° Cosmic Red-Gold Nebula Sky Dome
  const skyGeo = new THREE.SphereGeometry(95, 40, 32);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(initialTheme.skyTopHex) },
      uMidColor: { value: new THREE.Color(initialTheme.skyMidHex) },
      uAuraColor: { value: new THREE.Color(initialTheme.skyAuraHex) },
      uGoldTint: { value: new THREE.Color(initialTheme.metalPrimaryHex) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uAuraColor;
      uniform vec3 uGoldTint;
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec3(0.12, -0.08, 0.15);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float n1 = fbm(d * 2.4 + vec3(uTime * 0.015, 0.0, -uTime * 0.01));
        float n2 = fbm(d * 4.8 - vec3(0.0, uTime * 0.02, 0.0));

        vec3 col = mix(uTopColor, uMidColor, smoothstep(0.18, 0.78, n1));
        float ribbon = smoothstep(0.36, 0.84, n1 * 0.65 + n2 * 0.45);
        col += uAuraColor * ribbon * 0.75;

        float centerGlow = pow(max(0.0, 1.0 - abs(d.y) * 1.15), 2.0);
        col += uAuraColor * centerGlow * 0.22;

        float goldVeins = pow(smoothstep(0.55, 0.92, n2), 2.2);
        col += uGoldTint * goldVeins * 0.28;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  root.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  // Shared Calibrated PBR Materials
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialTheme.metalPrimaryHex),
    roughness: 0.15,
    metalness: 0.96,
    anisotropy: 0.85,
    clearcoat: 0.65,
    clearcoatRoughness: 0.1,
  });
  const lacquerMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialTheme.pillarLacquerHex),
    roughness: 0.22,
    metalness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const emissiveTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialTheme.metalPrimaryHex),
    emissive: new THREE.Color(initialTheme.metalPrimaryHex),
    emissiveIntensity: 2.1,
    roughness: 0.22,
    metalness: 0.2,
  });
  const innerPrismMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialTheme.coreInnerHex),
    emissive: new THREE.Color(initialTheme.coreInnerHex),
    emissiveIntensity: 2.5,
    roughness: 0.15,
    metalness: 0.65,
  });
  disposables.push(goldMat, lacquerMat, emissiveTrimMat, innerPrismMat);

  // Soft Volumetric Golden Aura Sprite behind central hero
  const haloTex = createHaloGlowTexture();
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: new THREE.Color(initialTheme.skyAuraHex),
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.scale.set(7.8, 7.8, 1);
  haloSprite.position.set(0, 0, -5.2);
  root.add(haloSprite);
  disposables.push(haloTex, haloMat);

  // =========================================================================
  // MODE 1: 能量水晶球 (Energy Crystal Orb matching theme color)
  // =========================================================================
  const sphereModeGroup = new THREE.Group();
  root.add(sphereModeGroup);

  // 1A. 能量核心 (High-Luminance White-Body Irregular Organic Fluid Core, Borderless)
  const coreGeo = new THREE.SphereGeometry(0.64, 64, 48);
  const plasmaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uCoreColor: { value: new THREE.Color(initialTheme.metalSecondaryHex) },
      uGoldColor: { value: new THREE.Color(initialTheme.metalPrimaryHex) },
      uHighlightColor: { value: new THREE.Color(initialTheme.coreInnerHex) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      varying float vFluidHeight;
      uniform float uTime;
      uniform float uCharge;

      float fluidDisp(vec3 p, float t, float ch) {
        vec3 n = normalize(p);
        float w1 = sin(n.x * 4.1 + t * 2.2 + cos(n.y * 3.3 - t * 1.5));
        float w2 = cos(n.y * 4.7 - t * 2.6 + sin(n.z * 3.8 + t * 1.9));
        float w3 = sin(n.z * 5.2 + t * 2.9 - cos(n.x * 4.4 + t * 1.3));
        float w4 = sin((n.x * 0.7 - n.y * 0.9 + n.z * 0.6) * 5.6 - t * 3.4);
        float amp = 0.088 + ch * 0.068;
        return (w1 * 0.34 + w2 * 0.28 + w3 * 0.22 + w4 * 0.16) * amp;
      }

      void main() {
        vec3 n = normalize(position);
        float t = uTime * (1.0 + uCharge * 0.85);
        float d0 = fluidDisp(n, t, uCharge);

        // Compute tangent frame to estimate smooth perturbed normal on irregular fluid lobes
        vec3 upRef = abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tangent = normalize(cross(upRef, n));
        vec3 bitangent = normalize(cross(n, tangent));
        float eps = 0.035;
        vec3 nT = normalize(n + tangent * eps);
        vec3 nB = normalize(n + bitangent * eps);
        float dT = fluidDisp(nT, t, uCharge);
        float dB = fluidDisp(nB, t, uCharge);

        vec3 p0 = position + n * d0;
        vec3 pT = (nT * length(position)) + nT * dT;
        vec3 pB = (nB * length(position)) + nB * dB;
        vec3 displacedNormal = normalize(cross(pT - p0, pB - p0));
        if (dot(displacedNormal, n) < 0.0) {
          displacedNormal = -displacedNormal;
        }

        vPos = p0;
        vFluidHeight = d0;
        vec4 mvPos = modelViewMatrix * vec4(p0, 1.0);
        vNormal = normalize(normalMatrix * displacedNormal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCharge;
      uniform vec3 uCoreColor;
      uniform vec3 uGoldColor;
      uniform vec3 uHighlightColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      varying float vFluidHeight;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewDir);
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        // Liquid subsurface waves & bright fluid crests inside a luminous white body
        float flow1 = sin(vPos.x * 7.5 + uTime * 3.2 + cos(vPos.y * 6.5 - uTime * 2.4));
        float flow2 = cos(vPos.z * 8.0 - uTime * 2.8 + sin(vPos.x * 5.5 + uTime * 2.1));
        float fluidBand = 0.5 + 0.5 * (flow1 * 0.55 + flow2 * 0.45);
        float crest = smoothstep(-0.04, 0.09, vFluidHeight);

        vec3 pearlValley = vec3(0.84, 0.93, 1.0);
        vec3 pureWhite   = vec3(1.0, 1.0, 1.0);

        float centerLum = pow(ndv, 0.55);
        float rimGlow = pow(1.0 - ndv, 2.1);

        // Subtle pearlescent liquid shading in valleys so irregular fluid motion reads sharply,
        // while keeping the body unmistakably bright incandescent white
        vec3 col = mix(pearlValley, pureWhite, clamp(centerLum * 0.72 + crest * 0.35 + fluidBand * 0.25, 0.0, 1.0));
        col += pureWhite * rimGlow * 0.42;
        float boost = 1.18 + uCharge * 0.48 + crest * 0.14;
        gl_FragColor = vec4(col * boost, 1.0);
      }
    `,
  });
  const sphereCoreMesh = new THREE.Mesh(coreGeo, plasmaMat);
  sphereCoreMesh.renderOrder = 1;
  sphereModeGroup.add(sphereCoreMesh);
  disposables.push(coreGeo, plasmaMat);

  // Soft Pure-White Additive Core Glow Sprite framing the irregular white fluid core (no border ring)
  const coreGlowMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: new THREE.Color('#FFFFFF'),
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreGlowSprite = new THREE.Sprite(coreGlowMat);
  coreGlowSprite.scale.set(1.88, 1.88, 1);
  coreGlowSprite.renderOrder = 2;
  sphereModeGroup.add(coreGlowSprite);
  disposables.push(coreGlowMat);

  // 1B. 内部旋转能量星云壳 (Subtle Iridescent Stardust Filaments inside the crystal)
  const swirlGeo = new THREE.SphereGeometry(1.52, 36, 28);
  const swirlMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uColorA: { value: new THREE.Color('#38BDF8') },
      uColorB: { value: new THREE.Color('#FFFFFF') },
      uColorC: { value: new THREE.Color('#E879F9') },
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCharge;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vec3 p = normalize(vPos);
        float ang = atan(p.z, p.x);
        float spiralA = sin(ang * 3.0 + p.y * 5.5 - uTime * (1.8 + uCharge * 3.2) + sin(p.x * 5.0));
        float spiralB = cos(ang * 2.0 - p.y * 6.5 + uTime * (1.4 + uCharge * 2.6));
        float ribbons = pow(max(0.0, spiralA * spiralB), 2.6);
        float sparks = pow(max(0.0, sin(p.x * 18.0 + uTime * 2.0) * cos(p.y * 17.0 - uTime * 1.7) * sin(p.z * 16.0)), 6.0);

        float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewDir))), 2.2);
        vec3 gradCol = mix(uColorA, uColorC, p.x * 0.5 + 0.5);
        gradCol = mix(gradCol, uColorB, clamp(ribbons * 0.95 + sparks, 0.0, 1.0));

        float alpha = (ribbons * 0.34 + sparks * 0.65 + fresnel * 0.05) * (0.62 + uCharge * 0.52);
        gl_FragColor = vec4(gradCol * (1.1 + uCharge * 0.55), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const crystalSwirlMesh = new THREE.Mesh(swirlGeo, swirlMat);
  crystalSwirlMesh.renderOrder = 3;
  sphereModeGroup.add(crystalSwirlMesh);
  disposables.push(swirlGeo, swirlMat);

  // Kept empty so only the 3 uniform spherical mini-cores orbit cleanly outside the orb
  const innerBubbles: THREE.Mesh[] = [];

  // Inner Prismatic Refraction Volume (Flowing prism rim mist, keeping center clear for white fluid core)
  const innerVolGeo = new THREE.SphereGeometry(1.9, 36, 28);
  const innerVolMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uColor1: { value: new THREE.Color('#FF5E8A') },
      uColor2: { value: new THREE.Color('#C048F7') },
      uColor3: { value: new THREE.Color('#2DD4BF') },
      uColor4: { value: new THREE.Color('#38BDF8') },
      uCoreGlowColor: { value: new THREE.Color('#FFFFFF') },
      uDarkTint: { value: new THREE.Color(initialTheme.crystalDarkTintHex) },
      uObsidianFactor: { value: initialTheme.obsidianFactor },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCharge;
      uniform vec3 uColor1;
      uniform vec3 uColor2;
      uniform vec3 uColor3;
      uniform vec3 uColor4;
      uniform vec3 uCoreGlowColor;
      uniform vec3 uDarkTint;
      uniform float uObsidianFactor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      vec3 rainbowPrism(vec3 viewN, float t) {
        vec3 roseCoral = vec3(1.0, 0.35, 0.56);
        vec3 magenta   = vec3(0.86, 0.25, 0.85);
        vec3 violet    = vec3(0.58, 0.32, 0.96);
        vec3 aquaMint  = vec3(0.16, 0.88, 0.78);
        vec3 skyCyan   = vec3(0.22, 0.76, 0.98);

        float horiz = clamp(viewN.x * 0.5 + 0.5 + 0.14 * sin(t * 0.45), 0.0, 1.0);
        float vert  = clamp(viewN.y * 0.5 + 0.5 + 0.14 * cos(t * 0.38), 0.0, 1.0);
        vec3 leftSide = mix(violet, mix(magenta, roseCoral, vert), clamp(vert * 1.15, 0.0, 1.0));
        vec3 rightSide = mix(aquaMint, skyCyan, vert);
        return mix(leftSide, rightSide, smoothstep(0.22, 0.78, horiz));
      }

      void main() {
        vec3 N = normalize(vNormal);
        float ndv = abs(dot(N, normalize(vViewDir)));
        float rim = pow(1.0 - ndv, 1.45);
        vec3 prismCol = rainbowPrism(N, uTime * (1.0 + uCharge * 1.4));
        prismCol = mix(prismCol, uDarkTint, uObsidianFactor * 0.28);
        float alpha = clamp(0.08 + rim * 0.34 + uCharge * 0.06, 0.0, 0.48);
        gl_FragColor = vec4(prismCol * (0.86 + uCharge * 0.24), alpha);
      }
    `,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const innerVolumeMesh = new THREE.Mesh(innerVolGeo, innerVolMat);
  innerVolumeMesh.renderOrder = 4;
  sphereModeGroup.add(innerVolumeMesh);
  disposables.push(innerVolGeo, innerVolMat);

  // 1C. 水晶外壳 (92-Facet Pentagon/Hexagon Rainbow Prism Crystal Shell — Strict Concept Art Match)
  const sphereCageMesh = new THREE.Group();
  sphereModeGroup.add(sphereCageMesh);

  const crystalShellGeo = createCrystalOrbPolyhedron(2.04, 2);

  const crystalTintMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uColor1: { value: new THREE.Color('#FF5E8A') },
      uColor2: { value: new THREE.Color('#C048F7') },
      uColor3: { value: new THREE.Color('#2DD4BF') },
      uColor4: { value: new THREE.Color('#38BDF8') },
      uCoreGlowColor: { value: new THREE.Color('#FBBF24') },
      uDarkTint: { value: new THREE.Color(initialTheme.crystalDarkTintHex) },
      uObsidianFactor: { value: initialTheme.obsidianFactor },
    },
    vertexShader: `
      attribute float aEdgeDist;
      attribute float aFaceSeed;
      varying float vEdgeDist;
      varying float vFaceSeed;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;

      void main() {
        vEdgeDist = aEdgeDist;
        vFaceSeed = aFaceSeed;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCharge;
      uniform vec3 uColor1;
      uniform vec3 uColor2;
      uniform vec3 uColor3;
      uniform vec3 uColor4;
      uniform vec3 uCoreGlowColor;
      uniform vec3 uDarkTint;
      uniform float uObsidianFactor;
      varying float vEdgeDist;
      varying float vFaceSeed;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;

      vec3 prismSpectrum(float h) {
        float x = fract(h) * 6.0;
        vec3 c0 = vec3(1.00, 0.30, 0.52); // Coral Rose
        vec3 c1 = vec3(0.92, 0.22, 0.82); // Orchid Magenta
        vec3 c2 = vec3(0.54, 0.26, 0.98); // Amethyst Violet
        vec3 c3 = vec3(0.20, 0.56, 1.00); // Electric Blue
        vec3 c4 = vec3(0.12, 0.90, 0.86); // Aqua Cyan
        vec3 c5 = vec3(0.22, 0.92, 0.64); // Mint Emerald
        if (x < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, x));
        if (x < 2.0) return mix(c1, c2, smoothstep(0.0, 1.0, x - 1.0));
        if (x < 3.0) return mix(c2, c3, smoothstep(0.0, 1.0, x - 2.0));
        if (x < 4.0) return mix(c3, c4, smoothstep(0.0, 1.0, x - 3.0));
        if (x < 5.0) return mix(c4, c5, smoothstep(0.0, 1.0, x - 4.0));
        return mix(c5, c0, smoothstep(0.0, 1.0, x - 5.0));
      }

      vec3 conceptPrismColor(vec3 viewN, float seed, float t) {
        vec3 coralRose = vec3(1.0, 0.36, 0.55);
        vec3 orchidMag = vec3(0.88, 0.26, 0.84);
        vec3 violet    = vec3(0.56, 0.28, 0.98);
        vec3 mintAqua  = vec3(0.18, 0.92, 0.76);
        vec3 skyCyan   = vec3(0.20, 0.78, 1.0);

        float horiz = clamp(viewN.x * 0.55 + 0.5 + 0.16 * sin(t * 0.42 + seed * 3.1), 0.0, 1.0);
        float vert  = clamp(viewN.y * 0.55 + 0.5 + 0.14 * cos(t * 0.36 - seed * 2.4), 0.0, 1.0);

        vec3 leftCol  = mix(violet, mix(orchidMag, coralRose, smoothstep(0.32, 0.86, vert)), smoothstep(0.15, 0.85, vert));
        vec3 rightCol = mix(mintAqua, skyCyan, smoothstep(0.25, 0.85, vert));
        return mix(leftCol, rightCol, smoothstep(0.24, 0.78, horiz));
      }

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);

        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 1.55);

        // Tight jewel specular glints tinted by the flowing facet hue
        vec3 L1 = normalize(vec3(0.55, 0.75, 0.65));
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(0.0, dot(N, H1)), 48.0);

        vec3 L2 = normalize(vec3(-0.65, 0.45, 0.55));
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(0.0, dot(N, H2)), 36.0);

        // Independent per-hexagon/pentagon random hue drift + traveling spatial color flow wave
        float flowSpeed = 1.0 + uCharge * 2.4;
        float facetDriftRate = 0.09 + fract(vFaceSeed * 17.31) * 0.16;
        float waveShift = 0.14 * sin(vWorldPos.x * 1.15 - vWorldPos.y * 0.95 + vWorldPos.z * 1.05 - uTime * (0.85 + uCharge * 2.1));
        float randomFacetHue = fract(vFaceSeed * 5.73 + uTime * facetDriftRate * flowSpeed + waveShift);
        vec3 flowingFacetCol = prismSpectrum(randomFacetHue);

        // Blend independent per-hexagon flowing colors with shifting prism harmony
        vec3 basePrism = conceptPrismColor(N, vFaceSeed, uTime * flowSpeed);
        vec3 facetCol = mix(basePrism, flowingFacetCol, 0.72);

        // Subtle per-hexagon shimmering pulse so neighboring hexagons cascade naturally
        float facetPulse = 0.88 + 0.22 * sin(uTime * (1.25 + fract(vFaceSeed * 9.37) * 1.6) * flowSpeed + vFaceSeed * 6.28318);
        facetCol *= facetPulse;

        // Subtle theme mood harmony while keeping saturated flowing rainbow facets
        vec3 themeMood = mix(uColor1, uColor3, clamp(N.x * 0.5 + 0.5, 0.0, 1.0));
        facetCol = mix(facetCol, themeMood, 0.12);
        facetCol = mix(facetCol, uDarkTint, uObsidianFactor * 0.16);

        // Crisp luminous polygonal facet seam glow matching the flowing facet color
        float seam = smoothstep(0.068, 0.0, vEdgeDist);
        vec3 seamColor = mix(facetCol * 1.48 + vec3(0.18), vec3(0.96, 0.98, 1.0), 0.36);

        // Keep center translucent so the pure white irregular fluid core shines crisply inside
        vec3 finalCol =
          facetCol * (0.78 + fresnel * 0.62 + uCharge * 0.28) +
          seamColor * seam * (0.82 + uCharge * 0.44) +
          mix(facetCol, vec3(1.0), 0.52) * (spec1 * 0.34 + spec2 * 0.2);

        float alpha = clamp(
          0.18 + fresnel * 0.52 + seam * 0.34 + (spec1 + spec2) * 0.12 + uCharge * 0.1,
          0.0,
          0.86
        );

        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const crystalTintMesh = new THREE.Mesh(crystalShellGeo, crystalTintMat);
  crystalTintMesh.renderOrder = 5;
  sphereCageMesh.add(crystalTintMesh);

  // Kept for interface compatibility (used in opacity modulation)
  const crystalEdgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#FDE047'),
    transparent: true,
    opacity: 0.55,
  });

  disposables.push(crystalShellGeo, crystalTintMat, crystalEdgeMat);

  // 1D. 环绕小核心 (3 Uniform Spherical Luminous Mini-Cores orbiting the Energy Orb)
  const floatingShards: THREE.Group[] = [];
  const miniCoreOuterGeo = new THREE.SphereGeometry(0.28, 36, 28);
  const miniCoreInnerGeo = new THREE.SphereGeometry(0.15, 28, 22);
  const miniCoreInnerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
  });
  const miniCoreOuterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uColor1: { value: new THREE.Color(initialTheme.crystalColors[0]) },
      uColor3: { value: new THREE.Color(initialTheme.crystalColors[2]) },
      uDarkTint: { value: new THREE.Color(initialTheme.crystalDarkTintHex) },
      uObsidianFactor: { value: initialTheme.obsidianFactor },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCharge;
      uniform vec3 uColor1;
      uniform vec3 uColor3;
      uniform vec3 uDarkTint;
      uniform float uObsidianFactor;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      vec3 spectrumHue(float h) {
        float x = fract(h) * 6.0;
        vec3 c0 = vec3(1.00, 0.34, 0.56);
        vec3 c1 = vec3(0.90, 0.28, 0.86);
        vec3 c2 = vec3(0.54, 0.30, 0.98);
        vec3 c3 = vec3(0.22, 0.58, 1.00);
        vec3 c4 = vec3(0.14, 0.90, 0.86);
        vec3 c5 = vec3(0.24, 0.92, 0.68);
        if (x < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, x));
        if (x < 2.0) return mix(c1, c2, smoothstep(0.0, 1.0, x - 1.0));
        if (x < 3.0) return mix(c2, c3, smoothstep(0.0, 1.0, x - 2.0));
        if (x < 4.0) return mix(c3, c4, smoothstep(0.0, 1.0, x - 3.0));
        if (x < 5.0) return mix(c4, c5, smoothstep(0.0, 1.0, x - 4.0));
        return mix(c5, c0, smoothstep(0.0, 1.0, x - 5.0));
      }

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 1.65);

        vec3 L = normalize(vec3(0.55, 0.78, 0.68));
        vec3 H = normalize(L + V);
        float spec = pow(max(0.0, dot(N, H)), 56.0);

        float hueShift = fract(uTime * (0.12 + uCharge * 0.28) + N.x * 0.25 + N.y * 0.2);
        vec3 iris = spectrumHue(hueShift);
        vec3 themeBlend = mix(uColor1, uColor3, clamp(N.x * 0.5 + 0.5, 0.0, 1.0));
        vec3 col = mix(iris, themeBlend, 0.18);
        col = mix(col, uDarkTint, uObsidianFactor * 0.14);

        vec3 outCol = col * (0.85 + fresnel * 0.85 + uCharge * 0.32) + vec3(1.0) * spec * 0.42;
        float alpha = clamp(0.16 + fresnel * 0.62 + spec * 0.16 + uCharge * 0.08, 0.0, 0.88);
        gl_FragColor = vec4(outCol, alpha);
      }
    `,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  disposables.push(miniCoreOuterGeo, miniCoreInnerGeo, miniCoreInnerMat, miniCoreOuterMat);

  const shardCount = 3;
  for (let i = 0; i < shardCount; i++) {
    const a = (i / shardCount) * Math.PI * 2;
    const miniCoreGrp = new THREE.Group();
    const r = 2.76;
    miniCoreGrp.position.set(
      Math.cos(a) * r,
      Math.sin(a) * 0.42,
      Math.sin(a) * r
    );

    const innerMesh = new THREE.Mesh(miniCoreInnerGeo, miniCoreInnerMat);
    innerMesh.renderOrder = 4;
    const outerMesh = new THREE.Mesh(miniCoreOuterGeo, miniCoreOuterMat);
    outerMesh.renderOrder = 5;
    miniCoreGrp.add(innerMesh, outerMesh);

    miniCoreGrp.scale.setScalar(1.0);
    sphereModeGroup.add(miniCoreGrp);
    floatingShards.push(miniCoreGrp);
  }

  // 1E. 充能光池与柔和投影 (Seamless Feathered Cosmic Light Pool & Veil matched to Sky Background)
  const chargeRingGroup = new THREE.Group();
  chargeRingGroup.position.set(0, -2.38, 0);
  sphereModeGroup.add(chargeRingGroup);

  const cPoolGeo = new THREE.CircleGeometry(4.6, 64);
  cPoolGeo.rotateX(-Math.PI / 2);
  const chargePoolMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uAuraColor: { value: new THREE.Color(initialTheme.skyAuraHex) },
      uAccentColor: { value: new THREE.Color(initialTheme.metalPrimaryHex) },
      uHighlightColor: { value: new THREE.Color(initialTheme.coreInnerHex) },
      uObsidianFactor: { value: initialTheme.obsidianFactor },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCharge;
      uniform vec3 uAuraColor;
      uniform vec3 uAccentColor;
      uniform vec3 uHighlightColor;
      uniform float uObsidianFactor;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Ultra-smooth Gaussian-style radial envelope reaching exact 0 before geometry edge
        float outerFade = smoothstep(0.98, 0.14, r);
        float centerPool = exp(-r * r * 5.8);
        float softBand = exp(-pow((r - 0.45) * 6.2, 2.0));

        float ang = atan(p.y, p.x);
        float rippleA = 0.5 + 0.5 * sin(r * 14.0 - uTime * (1.4 + uCharge * 2.4) + sin(ang * 2.0 + uTime * 0.6));
        float rippleB = 0.5 + 0.5 * cos(ang * 3.0 + r * 9.0 + uTime * (1.1 + uCharge * 1.8));
        float mist = mix(0.65, 1.15, rippleA * 0.6 + rippleB * 0.4);

        vec3 baseCol = mix(uAuraColor, uAccentColor, softBand * 0.48 + rippleA * 0.16);
        baseCol = mix(baseCol, uHighlightColor, centerPool * 0.25 + softBand * uCharge * 0.28);

        float alpha = (centerPool * 0.22 + softBand * (0.24 + uCharge * 0.24)) * outerFade * mist;
        alpha *= mix(1.0, 0.72, uObsidianFactor);
        gl_FragColor = vec4(baseCol * (0.88 + uCharge * 0.42), clamp(alpha, 0.0, 0.62));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cPoolMesh = new THREE.Mesh(cPoolGeo, chargePoolMat);
  cPoolMesh.renderOrder = 1;
  chargeRingGroup.add(cPoolMesh);

  // Subtle gossamer orbital light thread inside the feathered mist pool
  const cRingGeo = new THREE.TorusGeometry(2.06, 0.011, 16, 96);
  cRingGeo.rotateX(Math.PI / 2);
  const chargeRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialTheme.skyAuraHex).lerp(new THREE.Color(initialTheme.metalPrimaryHex), 0.48),
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cRingMesh = new THREE.Mesh(cRingGeo, chargeRingMat);
  cRingMesh.renderOrder = 2;
  chargeRingGroup.add(cRingMesh);

  // Soft vertical atmospheric veil connecting the orb radiance down into the mist pool
  const cVeilGeo = new THREE.CylinderGeometry(1.38, 2.38, 1.75, 48, 1, true);
  const chargeVeilMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uAuraColor: { value: new THREE.Color(initialTheme.skyAuraHex) },
      uAccentColor: { value: new THREE.Color(initialTheme.metalPrimaryHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCharge;
      uniform vec3 uAuraColor;
      uniform vec3 uAccentColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float vertFade = pow(sin(vUv.y * 3.1415926), 1.8);
        float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float sideFade = pow(ndv, 1.35);
        float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.8495 - uTime * (1.2 + uCharge * 2.2));
        vec3 col = mix(uAuraColor, uAccentColor, vUv.y * 0.45);
        float alpha = vertFade * sideFade * shimmer * (0.045 + uCharge * 0.085);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cVeilMesh = new THREE.Mesh(cVeilGeo, chargeVeilMat);
  cVeilMesh.position.y = 0.86;
  cVeilMesh.renderOrder = 1;
  chargeRingGroup.add(cVeilMesh);

  disposables.push(cPoolGeo, chargePoolMat, cRingGeo, chargeRingMat, cVeilGeo, chargeVeilMat);

  // Rising Light Points from Bottom Charge Ring up into the Crystal Orb
  const sparkCount = 48;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkParams = new Float32Array(sparkCount * 3); // angle, phase, size
  for (let i = 0; i < sparkCount; i++) {
    sparkParams[i * 3] = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.2;
    sparkParams[i * 3 + 1] = Math.random();
    sparkParams[i * 3 + 2] = 0.7 + Math.random() * 1.1;
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aParam', new THREE.BufferAttribute(sparkParams, 3));

  const chargeSparksMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uColor: { value: new THREE.Color(initialTheme.coreInnerHex) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aParam;
      varying float vAlpha;
      uniform float uTime;
      uniform float uCharge;
      uniform float uPixelRatio;

      void main() {
        float h = fract(aParam.y + uTime * (0.28 + uCharge * 0.75));
        float ang = aParam.x + uTime * (0.4 + uCharge * 1.8) + h * 1.2;
        float r = mix(2.08, 1.15, h * 0.65);
        float y = -2.38 + h * 3.1;

        vec3 pos = vec3(cos(ang) * r, y, sin(ang) * r);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vAlpha = sin(h * 3.14159) * (0.55 + uCharge * 0.45);
        gl_PointSize = aParam.z * (26.0 + uCharge * 22.0) * uPixelRatio / max(1.0, -mvPos.z);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float d = distance(gl_PointCoord, vec2(0.5));
        if (d > 0.5) discard;
        float g = pow(1.0 - d * 2.0, 2.0);
        gl_FragColor = vec4(uColor * 1.5, g * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const chargeSparks = new THREE.Points(sparkGeo, chargeSparksMat);
  chargeSparks.frustumCulled = false;
  sphereModeGroup.add(chargeSparks);
  disposables.push(sparkGeo, chargeSparksMat);

  // 1F. 过载电弧 (Overload Electric Lightning Arcs around shell during peak draw)
  const overloadArcs: THREE.Line[] = [];
  const arcMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(initialTheme.coreInnerHex),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(arcMat);

  const arcSegments = 24;
  for (let a = 0; a < 4; a++) {
    const pts = new Float32Array((arcSegments + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const line = new THREE.Line(geo, arcMat);
    line.rotation.set(a * 0.9, a * 1.3, a * 0.6);
    sphereModeGroup.add(line);
    overloadArcs.push(line);
    disposables.push(geo);
  }

  // 1G. 12 Orbiting 3D Spatial Name Sprites inside the Energy Crystal Sphere Corona
  const nameAnchorGroup = new THREE.Group();
  sphereModeGroup.add(nameAnchorGroup);

  const nameAnchors: THREE.Object3D[] = [];
  const nameSprites: THREE.Sprite[] = [];
  const nameTextures: (THREE.CanvasTexture | null)[] = [];
  const anchorCount = 12;

  for (let i = 0; i < anchorCount; i++) {
    const angle = (i / anchorCount) * Math.PI * 2;
    const radialTier = 3.12 + (i % 3) * 0.34;
    const heightWave = ((i % 4) - 1.5) * 0.88 + Math.sin(angle * 2.0) * 0.34;
    const anchor = new THREE.Object3D();
    anchor.position.set(
      Math.cos(angle) * radialTier,
      heightWave,
      Math.sin(angle) * radialTier
    );

    const spriteMat = new THREE.SpriteMaterial({
      color: new THREE.Color('#FFFFFF'),
      transparent: true,
      opacity: 0.95,
      depthTest: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(1.85, 0.58, 1);
    sprite.visible = false;
    anchor.add(sprite);

    nameAnchorGroup.add(anchor);
    nameAnchors.push(anchor);
    nameSprites.push(sprite);
    nameTextures.push(null);
    disposables.push(spriteMat);
  }

  // =========================================================================
  // MODE 2: 命运转盘 (3D Neon-Gold Fortune Wheel suspended in cosmos)
  // =========================================================================
  const wheelModeGroup = new THREE.Group();
  wheelModeGroup.visible = false;
  wheelModeGroup.rotation.x = Math.PI * 0.36;
  root.add(wheelModeGroup);

  const turntableGroup = new THREE.Group();
  wheelModeGroup.add(turntableGroup);

  let turntableTex = createTurntableTexture(
    initialTheme.metalPrimaryHex,
    initialTheme.metalSecondaryHex,
    maxAnisotropy
  );
  const turntableMat = new THREE.MeshStandardMaterial({
    map: turntableTex,
    emissive: new THREE.Color(initialTheme.lanternGlowHex),
    emissiveMap: turntableTex,
    emissiveIntensity: 0.65,
    roughness: 0.22,
    metalness: 0.45,
  });
  const discGeo = new THREE.CylinderGeometry(2.65, 2.75, 0.22, 48);
  const discMesh = new THREE.Mesh(discGeo, [goldMat, turntableMat, lacquerMat]);
  turntableGroup.add(discMesh);
  disposables.push(turntableMat, discGeo);

  const neonRimGeo = new THREE.TorusGeometry(2.76, 0.055, 14, 72);
  neonRimGeo.rotateX(Math.PI / 2);
  const neonRimMesh = new THREE.Mesh(neonRimGeo, emissiveTrimMat);
  neonRimMesh.position.y = 0.06;
  turntableGroup.add(neonRimMesh);
  disposables.push(neonRimGeo);

  const turntableBeacons: THREE.Mesh[] = [];
  const beaconGeo = new THREE.SphereGeometry(0.095, 14, 14);
  disposables.push(beaconGeo);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialTheme.metalPrimaryHex),
      emissive: new THREE.Color(initialTheme.metalPrimaryHex),
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const beacon = new THREE.Mesh(beaconGeo, bMat);
    beacon.position.set(Math.cos(a) * 2.58, 0.14, Math.sin(a) * 2.58);
    turntableGroup.add(beacon);
    turntableBeacons.push(beacon);
    disposables.push(bMat);
  }

  const pointerShape = new THREE.Shape();
  pointerShape.moveTo(-0.26, 0.44);
  pointerShape.lineTo(0.26, 0.44);
  pointerShape.lineTo(0, -0.2);
  pointerShape.closePath();
  const pointerGeo = new THREE.ExtrudeGeometry(pointerShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  pointerGeo.center();
  const pointerMesh = new THREE.Mesh(pointerGeo, goldMat);
  pointerMesh.position.set(0, 0.24, -2.92);
  pointerMesh.rotation.x = Math.PI / 2;
  wheelModeGroup.add(pointerMesh);
  disposables.push(pointerGeo);

  // =========================================================================
  // MODE 3: 惊喜盲盒 (3D Floating Red-Gold Mystery Gift Carousel)
  // =========================================================================
  const blindboxModeGroup = new THREE.Group();
  blindboxModeGroup.visible = false;
  root.add(blindboxModeGroup);

  const blindboxCubes: THREE.Group[] = [];
  const boxBodyGeo = new THREE.BoxGeometry(0.68, 0.68, 0.68);
  const ribbonVGeo = new THREE.BoxGeometry(0.71, 0.71, 0.14);
  const ribbonHGeo = new THREE.BoxGeometry(0.14, 0.71, 0.71);
  const lidGeo = new THREE.BoxGeometry(0.74, 0.14, 0.74);
  disposables.push(boxBodyGeo, ribbonVGeo, ribbonHGeo, lidGeo);

  const boxCount = 8;
  for (let i = 0; i < boxCount; i++) {
    const a = (i / boxCount) * Math.PI * 2;
    const boxGrp = new THREE.Group();
    boxGrp.position.set(Math.cos(a) * 2.65, Math.sin(a * 2) * 0.35, Math.sin(a) * 2.65);

    const body = new THREE.Mesh(boxBodyGeo, lacquerMat);
    const ribV = new THREE.Mesh(ribbonVGeo, goldMat);
    const ribH = new THREE.Mesh(ribbonHGeo, goldMat);
    const lid = new THREE.Mesh(lidGeo, goldMat);
    lid.position.y = 0.36;

    boxGrp.add(body, ribV, ribH, lid);
    blindboxModeGroup.add(boxGrp);
    blindboxCubes.push(boxGrp);
  }

  const bbCoreGeo = new THREE.OctahedronGeometry(0.85, 0);
  const bbCore = new THREE.Mesh(bbCoreGeo, innerPrismMat);
  blindboxModeGroup.add(bbCore);
  disposables.push(bbCoreGeo);

  // =========================================================================
  // Reveal Golden Imperial Crown Trophy (Emerges on Winner Reveal)
  // =========================================================================
  const trophyGroup = new THREE.Group();
  trophyGroup.scale.setScalar(0.01);
  trophyGroup.visible = false;
  root.add(trophyGroup);

  const crownBaseGeo = new THREE.CylinderGeometry(0.62, 0.48, 0.26, 24);
  const crownBase = new THREE.Mesh(crownBaseGeo, goldMat);
  crownBase.position.y = -0.35;
  trophyGroup.add(crownBase);
  disposables.push(crownBaseGeo);

  const spikeShape = new THREE.Shape();
  spikeShape.moveTo(-0.15, 0);
  spikeShape.lineTo(0.15, 0);
  spikeShape.lineTo(0, 0.62);
  spikeShape.closePath();
  const spikeGeo = new THREE.ExtrudeGeometry(spikeShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  spikeGeo.center();
  disposables.push(spikeGeo);

  const crownGemGeo = new THREE.OctahedronGeometry(0.12, 0);
  disposables.push(crownGemGeo);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spikePivot = new THREE.Group();
    spikePivot.rotation.y = a;

    const spike = new THREE.Mesh(spikeGeo, goldMat);
    spike.position.set(0, 0.02, 0.48);
    spike.rotation.x = -0.18;
    spikePivot.add(spike);

    const tipGem = new THREE.Mesh(crownGemGeo, innerPrismMat);
    tipGem.position.set(0, 0.36, 0.54);
    spikePivot.add(tipGem);

    trophyGroup.add(spikePivot);
  }

  const trophyCenterGemGeo = new THREE.OctahedronGeometry(0.32, 1);
  const trophyCenterGem = new THREE.Mesh(trophyCenterGemGeo, innerPrismMat);
  trophyCenterGem.position.y = 0.08;
  trophyGroup.add(trophyCenterGem);
  disposables.push(trophyCenterGemGeo);

  const setMode = (mode: DrawMode) => {
    sphereModeGroup.visible = mode === 'sphere';
    wheelModeGroup.visible = mode === 'wheel';
    blindboxModeGroup.visible = mode === 'blindbox';
  };

  const applyTheme = (theme: FestiveThemeConfig) => {
    skyMat.uniforms.uTopColor.value.set(theme.skyTopHex);
    skyMat.uniforms.uMidColor.value.set(theme.skyMidHex);
    skyMat.uniforms.uAuraColor.value.set(theme.skyAuraHex);
    skyMat.uniforms.uGoldTint.value.set(theme.metalPrimaryHex);

    plasmaMat.uniforms.uCoreColor.value.set(theme.metalSecondaryHex);
    plasmaMat.uniforms.uGoldColor.value.set(theme.metalPrimaryHex);
    plasmaMat.uniforms.uHighlightColor.value.set(theme.coreInnerHex);

    crystalTintMat.uniforms.uColor1.value.set(theme.crystalColors[0]);
    crystalTintMat.uniforms.uColor2.value.set(theme.crystalColors[1]);
    crystalTintMat.uniforms.uColor3.value.set(theme.crystalColors[2]);
    crystalTintMat.uniforms.uColor4.value.set(theme.crystalColors[3]);
    crystalTintMat.uniforms.uCoreGlowColor.value.set(theme.coreInnerHex);
    crystalTintMat.uniforms.uDarkTint.value.set(theme.crystalDarkTintHex);
    crystalTintMat.uniforms.uObsidianFactor.value = theme.obsidianFactor;

    innerVolMat.uniforms.uColor1.value.set(theme.crystalColors[0]);
    innerVolMat.uniforms.uColor2.value.set(theme.crystalColors[1]);
    innerVolMat.uniforms.uColor3.value.set(theme.crystalColors[2]);
    innerVolMat.uniforms.uColor4.value.set(theme.crystalColors[3]);
    innerVolMat.uniforms.uCoreGlowColor.value.set(theme.coreInnerHex);
    innerVolMat.uniforms.uDarkTint.value.set(theme.crystalDarkTintHex);
    innerVolMat.uniforms.uObsidianFactor.value = theme.obsidianFactor;

    miniCoreOuterMat.uniforms.uColor1.value.set(theme.crystalColors[0]);
    miniCoreOuterMat.uniforms.uColor3.value.set(theme.crystalColors[2]);
    miniCoreOuterMat.uniforms.uDarkTint.value.set(theme.crystalDarkTintHex);
    miniCoreOuterMat.uniforms.uObsidianFactor.value = theme.obsidianFactor;

    swirlMat.uniforms.uColorA.value.set('#38BDF8');
    swirlMat.uniforms.uColorB.value.set('#FFFFFF');
    swirlMat.uniforms.uColorC.value.set('#E879F9');

    coreGlowMat.color.set('#FFFFFF');
    chargePoolMat.uniforms.uAuraColor.value.set(theme.skyAuraHex);
    chargePoolMat.uniforms.uAccentColor.value.set(theme.metalPrimaryHex);
    chargePoolMat.uniforms.uHighlightColor.value.set(theme.coreInnerHex);
    chargePoolMat.uniforms.uObsidianFactor.value = theme.obsidianFactor;

    chargeVeilMat.uniforms.uAuraColor.value.set(theme.skyAuraHex);
    chargeVeilMat.uniforms.uAccentColor.value.set(theme.metalPrimaryHex);

    chargeSparksMat.uniforms.uColor.value.set(theme.coreInnerHex);
    chargeRingMat.color
      .set(theme.skyAuraHex)
      .lerp(new THREE.Color(theme.metalPrimaryHex), 0.48);
    arcMat.color.set(theme.coreInnerHex);

    haloMat.color.set(theme.skyAuraHex);
    goldMat.color.set(theme.metalPrimaryHex);
    lacquerMat.color.set(theme.pillarLacquerHex);
    emissiveTrimMat.color.set(theme.metalPrimaryHex);
    emissiveTrimMat.emissive.set(theme.metalPrimaryHex);
    innerPrismMat.color.set(theme.coreInnerHex);
    innerPrismMat.emissive.set(theme.coreInnerHex);
    turntableMat.emissive.set(theme.lanternGlowHex);

    const newTurntableTex = createTurntableTexture(
      theme.metalPrimaryHex,
      theme.metalSecondaryHex,
      maxAnisotropy
    );
    turntableMat.map = newTurntableTex;
    turntableMat.emissiveMap = newTurntableTex;
    turntableMat.needsUpdate = true;
    turntableTex.dispose();
    turntableTex = newTurntableTex;
  };

  const setParticipantNames = (items: { name: string; color: string }[]) => {
    for (let i = 0; i < nameSprites.length; i++) {
      const item = items[i];
      const sprite = nameSprites[i];
      const mat = sprite.material as THREE.SpriteMaterial;
      const prevTex = nameTextures[i];
      if (!item) {
        sprite.visible = false;
        continue;
      }
      const nextTex = createParticipantNameTexture(item.name, item.color, maxAnisotropy);
      mat.map = nextTex;
      mat.needsUpdate = true;
      nameTextures[i] = nextTex;
      if (prevTex) prevTex.dispose();
    }
  };

  const _wPos = new THREE.Vector3();
  const updateNameSprites = (
    camera: THREE.Camera,
    highlightedIndices: Set<number>,
    showNames: boolean,
    elapsed: number
  ) => {
    camera.updateMatrixWorld();
    nameAnchorGroup.updateMatrixWorld(true);
    const originDist = camera.position.length();
    for (let i = 0; i < nameSprites.length; i++) {
      const sprite = nameSprites[i];
      const hasTex = Boolean(nameTextures[i]);
      if (!showNames || !hasTex) {
        sprite.visible = false;
        continue;
      }
      sprite.visible = true;
      nameAnchors[i].getWorldPosition(_wPos);
      const distToCam = _wPos.distanceTo(camera.position);
      const isBack = distToCam > originDist + 0.15;
      const frontFactor = THREE.MathUtils.clamp((originDist - distToCam + 2.1) / 4.4, 0, 1);
      const isHighlighted = highlightedIndices.has(i);

      // Behind the orb (renderOrder 4) renders behind crystal glass (5,6); in front (renderOrder 8) renders crisp while still depth-tested against coins/fish/butterflies/meteors!
      sprite.renderOrder = isBack && !isHighlighted ? 4 : 8;

      const mat = sprite.material as THREE.SpriteMaterial;
      mat.opacity = isHighlighted ? 1.0 : 0.4 + frontFactor * 0.6;
      if (isHighlighted) {
        mat.color.set('#FFFBEB');
      } else {
        mat.color.set('#FFFFFF');
      }

      const scaleMult = isHighlighted
        ? 1.24 + Math.sin(elapsed * 14) * 0.08
        : 0.84 + frontFactor * 0.24;
      sprite.scale.set(1.85 * scaleMult, 0.58 * scaleMult, 1);
    }
  };

  const dispose = () => {
    turntableTex.dispose();
    nameTextures.forEach((t) => t?.dispose());
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    skyMesh,
    sphereModeGroup,
    sphereCoreMesh,
    sphereCageMesh,
    crystalSwirlMesh,
    innerBubbles,
    floatingShards,
    chargeRingGroup,
    overloadArcs,
    nameAnchorGroup,
    nameAnchors,
    wheelModeGroup,
    turntableGroup,
    turntableBeacons,
    blindboxModeGroup,
    blindboxCubes,
    trophyGroup,
    haloSprite,
    materials: {
      skyMat,
      plasmaMat,
      crystalTintMat,
      miniCoreOuterMat,
      innerVolMat,
      swirlMat,
      chargePoolMat,
      chargeVeilMat,
      chargeSparksMat,
      crystalEdgeMat,
      chargeRingMat,
      arcMat,
      goldMat,
      lacquerMat,
      emissiveTrimMat,
      innerPrismMat,
      turntableMat,
    },
    setMode,
    setParticipantNames,
    updateNameSprites,
    applyTheme,
    dispose,
  };
}
