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
  sphereInnerHalo: THREE.Mesh;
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
    innerVolMat: THREE.ShaderMaterial;
    swirlMat: THREE.ShaderMaterial;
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
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.56)');
  grad.addColorStop(0.52, 'rgba(255, 255, 255, 0.20)');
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
  haloSprite.scale.set(6.4, 6.4, 1);
  haloSprite.position.set(0, 0, -4.6);
  root.add(haloSprite);
  disposables.push(haloTex, haloMat);

  // =========================================================================
  // MODE 1: 能量水晶球 (Energy Crystal Orb matching theme color)
  // =========================================================================
  const sphereModeGroup = new THREE.Group();
  root.add(sphereModeGroup);

  // 1A. 能量核心 (Pulsing Energy Core at center)
  const coreGeo = new THREE.SphereGeometry(0.62, 36, 28);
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
      uniform float uTime;
      uniform float uCharge;

      void main() {
        vPos = position;
        float pulse = sin(position.x * 5.0 + uTime * 3.5) * cos(position.y * 5.0 - uTime * 3.0) * (0.015 + uCharge * 0.04);
        vec3 displaced = position + normal * pulse;
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vNormal = normalize(normalMatrix * normal);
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

      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
        float coreCenter = pow(ndv, 0.75);
        float rimGlow = pow(1.0 - ndv, 2.2);
        float turb = 0.5 + 0.5 * sin(vPos.y * 7.0 - uTime * 4.2 + sin(vPos.x * 6.0 + uTime * 2.5));

        vec3 col = mix(uCoreColor, uGoldColor, coreCenter * 0.72 + turb * 0.22);
        col = mix(col, uHighlightColor, pow(coreCenter, 2.4) * 0.55 + rimGlow * 0.25);
        float boost = 0.85 + uCharge * 0.55;
        gl_FragColor = vec4(col * boost, 1.0);
      }
    `,
  });
  const sphereCoreMesh = new THREE.Mesh(coreGeo, plasmaMat);
  sphereCoreMesh.renderOrder = 1;
  sphereModeGroup.add(sphereCoreMesh);
  disposables.push(coreGeo, plasmaMat);

  // Core Halo Ring surrounding the golden orb
  const innerHaloGeo = new THREE.TorusGeometry(0.92, 0.02, 14, 72);
  const sphereInnerHalo = new THREE.Mesh(innerHaloGeo, emissiveTrimMat);
  sphereInnerHalo.renderOrder = 2;
  sphereModeGroup.add(sphereInnerHalo);
  disposables.push(innerHaloGeo);

  // Soft Additive Core Glow Sprite directly over the center sun
  const coreGlowMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: new THREE.Color(initialTheme.metalPrimaryHex),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreGlowSprite = new THREE.Sprite(coreGlowMat);
  coreGlowSprite.scale.set(2.15, 2.15, 1);
  coreGlowSprite.renderOrder = 2;
  sphereModeGroup.add(coreGlowSprite);
  disposables.push(coreGlowMat);

  // 1B. 内部旋转能量星云壳 (Volumetric Energy Swirl Nebula inside the crystal)
  const swirlGeo = new THREE.SphereGeometry(1.56, 32, 24);
  const swirlMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uColorA: { value: new THREE.Color(initialTheme.crystalColors[0]) },
      uColorB: { value: new THREE.Color(initialTheme.coreInnerHex) },
      uColorC: { value: new THREE.Color(initialTheme.crystalColors[2]) },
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
        float swirl1 = sin(p.x * 6.0 + p.y * 5.0 - uTime * (1.6 + uCharge * 3.0) + sin(p.z * 5.0 + uTime));
        float swirl2 = cos(p.z * 7.0 - p.y * 4.5 + uTime * (1.3 + uCharge * 2.5));
        float ribbons = pow(max(0.0, swirl1 * swirl2), 1.6);

        float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewDir))), 1.6);
        vec3 gradCol = mix(uColorA, uColorC, p.x * 0.5 + 0.5);
        gradCol = mix(gradCol, uColorB, ribbons * 0.85);

        float alpha = (ribbons * 0.52 + fresnel * 0.14) * (0.65 + uCharge * 0.55);
        gl_FragColor = vec4(gradCol * (1.2 + uCharge * 0.7), alpha);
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

  // Inner Floating Micro Energy Bubbles inside crystal
  const innerBubbles: THREE.Mesh[] = [];
  const bubbleGeo = new THREE.SphereGeometry(0.085, 14, 14);
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFBEB'),
    emissive: new THREE.Color(initialTheme.metalPrimaryHex),
    emissiveIntensity: 0.9,
    roughness: 0.08,
    metalness: 0.1,
    iridescence: 1.0,
    transparent: true,
    opacity: 0.9,
  });
  disposables.push(bubbleGeo, bubbleMat);
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(bubbleGeo, bubbleMat);
    const a = (i / 8) * Math.PI * 2;
    b.position.set(Math.cos(a) * 1.15, ((i % 3) - 1) * 0.45, Math.sin(a) * 1.15);
    b.scale.setScalar(0.65 + (i % 3) * 0.35);
    b.renderOrder = 3;
    sphereModeGroup.add(b);
    innerBubbles.push(b);
  }

  // Inner Translucent Theme-Tinted Mist Refraction Volume (prevents any "hollow" look!)
  const innerVolGeo = new THREE.SphereGeometry(1.9, 36, 28);
  const innerVolMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uColor1: { value: new THREE.Color(initialTheme.crystalColors[0]) },
      uColor2: { value: new THREE.Color(initialTheme.crystalColors[1]) },
      uColor3: { value: new THREE.Color(initialTheme.crystalColors[2]) },
      uColor4: { value: new THREE.Color(initialTheme.crystalColors[3]) },
      uCoreGlowColor: { value: new THREE.Color(initialTheme.coreInnerHex) },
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

      vec3 themeGrad(float t) {
        float s = fract(t) * 4.0;
        if (s < 1.0) return mix(uColor1, uColor2, s);
        if (s < 2.0) return mix(uColor2, uColor3, s - 1.0);
        if (s < 3.0) return mix(uColor3, uColor4, s - 2.0);
        return mix(uColor4, uColor1, s - 3.0);
      }

      void main() {
        float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float rim = pow(1.0 - ndv, 1.45);
        vec3 dir = normalize(vLocalPos);
        float phase = dir.x * 0.32 + dir.y * 0.22 + dir.z * 0.18 + 0.45 + uTime * 0.03;
        vec3 mistCol = themeGrad(phase);
        mistCol = mix(uCoreGlowColor, mistCol, 0.68 + rim * 0.32);
        mistCol = mix(mistCol, uDarkTint, uObsidianFactor * 0.65);
        float alpha = clamp(0.18 + rim * 0.34 + uObsidianFactor * 0.16 + uCharge * 0.1, 0.0, 0.68);
        gl_FragColor = vec4(mistCol * (0.76 + uCharge * 0.24), alpha);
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

  // 1C. 水晶外壳 (Solid-Translucent 92-Facet Pentagon/Hexagon Theme-Colored Crystal Shell)
  const sphereCageMesh = new THREE.Group();
  sphereModeGroup.add(sphereCageMesh);

  const crystalShellGeo = createCrystalOrbPolyhedron(2.04, 2);

  const crystalTintMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uColor1: { value: new THREE.Color(initialTheme.crystalColors[0]) },
      uColor2: { value: new THREE.Color(initialTheme.crystalColors[1]) },
      uColor3: { value: new THREE.Color(initialTheme.crystalColors[2]) },
      uColor4: { value: new THREE.Color(initialTheme.crystalColors[3]) },
      uCoreGlowColor: { value: new THREE.Color(initialTheme.coreInnerHex) },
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

      vec3 themeCrystalPalette(float t) {
        float s = fract(t) * 4.0;
        if (s < 1.0) return mix(uColor1, uColor2, s);
        if (s < 2.0) return mix(uColor2, uColor3, s - 1.0);
        if (s < 3.0) return mix(uColor3, uColor4, s - 2.0);
        return mix(uColor4, uColor1, s - 3.0);
      }

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);

        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 1.75);

        // Multi-key directional specular glints on each crystal facet
        vec3 L1 = normalize(vec3(0.55, 0.75, 0.65));
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(0.0, dot(N, H1)), 32.0);

        vec3 L2 = normalize(vec3(-0.65, 0.45, 0.55));
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(0.0, dot(N, H2)), 24.0);

        // Theme-driven facet chromatic refraction across facets, view angle & world position
        float colorShift =
          vWorldPos.x * 0.22 +
          vWorldPos.y * 0.16 +
          (1.0 - ndv) * 0.28 +
          vFaceSeed * 0.18 +
          uTime * 0.04;
        vec3 facetCol = themeCrystalPalette(colorShift);

        // Blend shadow/body facets with theme dark tint (keeps crystal facets rich & never blown out white)
        float centerLook = pow(ndv, 1.6);
        vec3 bodyCol = mix(facetCol, uDarkTint, uObsidianFactor * (0.72 - fresnel * 0.35));
        vec3 baseCrystal = mix(bodyCol, uCoreGlowColor, centerLook * (0.18 - uObsidianFactor * 0.08) + uCharge * 0.18);

        // Embedded luminous jewel-cut polygon seam glow
        float seam = smoothstep(0.095, 0.0, vEdgeDist);
        vec3 seamColor = mix(facetCol * 1.15, uCoreGlowColor, 0.42);

        vec3 finalCol =
          baseCrystal * (0.58 + fresnel * 0.68 + uCharge * 0.28) +
          seamColor * seam * (0.58 + uCharge * 0.35) +
          vec3(1.0, 0.98, 0.96) * (spec1 * 0.68 + spec2 * 0.38);

        float alpha = clamp(
          0.32 + fresnel * 0.44 + uObsidianFactor * 0.22 + seam * 0.24 + (spec1 + spec2) * 0.18 + uCharge * 0.12,
          0.0,
          0.90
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

  // Physical Iridescent Clearcoat Specular Glaze over the 92 facets
  const crystalGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.03,
    metalness: 0.05,
    transparent: true,
    opacity: 0.16,
    flatShading: true,
    iridescence: 1.0,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [180, 620],
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.6,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const crystalGlassMesh = new THREE.Mesh(crystalShellGeo, crystalGlassMat);
  crystalGlassMesh.renderOrder = 6;
  sphereCageMesh.add(crystalGlassMesh);

  // Kept for interface compatibility (used in opacity modulation)
  const crystalEdgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#FFF3C4'),
    transparent: true,
    opacity: 0.55,
  });

  disposables.push(crystalShellGeo, crystalGlassMat, crystalTintMat, crystalEdgeMat);

  // 1D. 悬浮碎晶 (8 Orbiting Solid Translucent 5-Color Rainbow Crystal Shards)
  const floatingShards: THREE.Group[] = [];
  const shardGeo = createCrystalOrbPolyhedron(0.28, 1);
  shardGeo.scale(0.86, 1.24, 0.86);

  const shardGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.05,
    metalness: 0.08,
    flatShading: true,
    iridescence: 1.0,
    iridescenceIOR: 1.45,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shardCoreGeo = new THREE.OctahedronGeometry(0.11, 0);
  disposables.push(shardGeo, shardGlassMat, shardCoreGeo);

  const shardCount = 8;
  for (let i = 0; i < shardCount; i++) {
    const a = (i / shardCount) * Math.PI * 2;
    const shardGrp = new THREE.Group();
    const r = 2.7 + (i % 3) * 0.25;
    shardGrp.position.set(
      Math.cos(a) * r,
      ((i % 4) - 1.5) * 0.72,
      Math.sin(a) * r
    );

    const shardTint = new THREE.Mesh(shardGeo, crystalTintMat);
    shardTint.renderOrder = 5;
    const shardGlaze = new THREE.Mesh(shardGeo, shardGlassMat);
    shardGlaze.renderOrder = 6;
    const shardCore = new THREE.Mesh(shardCoreGeo, innerPrismMat);
    shardCore.renderOrder = 4;
    shardGrp.add(shardCore, shardTint, shardGlaze);

    const s = 0.78 + (i % 3) * 0.22;
    shardGrp.scale.setScalar(s);
    sphereModeGroup.add(shardGrp);
    floatingShards.push(shardGrp);
  }

  // 1E. 充能光环 (Bottom Charge Ring + Rising Golden Light Motes)
  const chargeRingGroup = new THREE.Group();
  chargeRingGroup.position.set(0, -2.38, 0);
  sphereModeGroup.add(chargeRingGroup);

  const cRingGeo = new THREE.TorusGeometry(2.08, 0.025, 14, 96);
  cRingGeo.rotateX(Math.PI / 2);
  const chargeRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialTheme.metalPrimaryHex),
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cRingMesh = new THREE.Mesh(cRingGeo, chargeRingMat);
  chargeRingGroup.add(cRingMesh);

  const cAuraGeo = new THREE.RingGeometry(1.45, 2.65, 64);
  cAuraGeo.rotateX(-Math.PI / 2);
  const cAuraMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialTheme.coreCrystalHex),
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cAuraMesh = new THREE.Mesh(cAuraGeo, cAuraMat);
  chargeRingGroup.add(cAuraMesh);
  disposables.push(cRingGeo, chargeRingMat, cAuraGeo, cAuraMat);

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

    swirlMat.uniforms.uColorA.value.set(theme.crystalColors[0]);
    swirlMat.uniforms.uColorB.value.set(theme.coreInnerHex);
    swirlMat.uniforms.uColorC.value.set(theme.crystalColors[2]);

    coreGlowMat.color.set(theme.coreInnerHex);
    bubbleMat.emissive.set(theme.metalPrimaryHex);
    chargeSparksMat.uniforms.uColor.value.set(theme.coreInnerHex);
    chargeRingMat.color.set(theme.metalPrimaryHex);
    cAuraMat.color.set(theme.coreCrystalHex);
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
    sphereInnerHalo,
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
      innerVolMat,
      swirlMat,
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
