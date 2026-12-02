import * as THREE from 'three';
import type { FestiveThemeConfig } from './festiveThemes';
import { createRedEnvelopeTexture } from './proceduralTextures';
import type { DrawPhase, FloatingElementType, PrizeTier } from '../types/lottery';

// Pre-allocated math helpers for zero-GC per-frame updates
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface ParticleSystemsRig {
  group: THREE.Group;
  update: (dt: number, elapsed: number, phase: DrawPhase, chargeProgress: number) => void;
  triggerClimaxExplosion: (theme: FestiveThemeConfig, tier: PrizeTier) => void;
  launchSingleFirework: (theme: FestiveThemeConfig) => void;
  applyTheme: (theme: FestiveThemeConfig) => void;
  setEnabledElements: (elements: FloatingElementType[]) => void;
  dispose: () => void;
}

function createChineseGoldCoinGeometry(): THREE.ExtrudeGeometry {
  const outerR = 0.22;
  const coinShape = new THREE.Shape();
  coinShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);

  const holeHalf = 0.062;
  const squareHole = new THREE.Path();
  squareHole.moveTo(-holeHalf, -holeHalf);
  squareHole.lineTo(holeHalf, -holeHalf);
  squareHole.lineTo(holeHalf, holeHalf);
  squareHole.lineTo(-holeHalf, holeHalf);
  squareHole.closePath();
  coinShape.holes.push(squareHole);

  const geo = new THREE.ExtrudeGeometry(coinShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.011,
    bevelSize: 0.011,
    bevelSegments: 2,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

// 3 Distinct 3D Fish Silhouettes (+X nose -> -X forked tail)
function createFishGeometry(variant: 0 | 1 | 2): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  if (variant === 0) {
    // Variant 0: Sleek Koi / 流光锦鲤
    s.moveTo(0.32, 0.0);
    s.bezierCurveTo(0.22, 0.14, 0.05, 0.16, -0.08, 0.08);
    s.lineTo(-0.24, 0.15);
    s.quadraticCurveTo(-0.34, 0.12, -0.27, 0.0);
    s.quadraticCurveTo(-0.34, -0.12, -0.24, -0.15);
    s.lineTo(-0.08, -0.07);
    s.bezierCurveTo(0.06, -0.13, 0.22, -0.11, 0.32, 0.0);
  } else if (variant === 1) {
    // Variant 1: Graceful Angelfish / 星海神仙鱼
    s.moveTo(0.24, 0.0);
    s.bezierCurveTo(0.14, 0.14, 0.02, 0.28, -0.1, 0.24);
    s.quadraticCurveTo(-0.06, 0.1, -0.14, 0.04);
    s.lineTo(-0.28, 0.11);
    s.quadraticCurveTo(-0.23, 0.0, -0.28, -0.11);
    s.lineTo(-0.14, -0.04);
    s.quadraticCurveTo(-0.06, -0.1, -0.1, -0.24);
    s.bezierCurveTo(0.02, -0.26, 0.14, -0.13, 0.24, 0.0);
  } else {
    // Variant 2: Reef Tropical Butterflyfish / 珊瑚小鱼
    s.moveTo(0.26, 0.01);
    s.bezierCurveTo(0.16, 0.19, -0.02, 0.2, -0.13, 0.08);
    s.lineTo(-0.25, 0.16);
    s.bezierCurveTo(-0.3, 0.06, -0.3, -0.06, -0.25, -0.16);
    s.lineTo(-0.13, -0.08);
    s.bezierCurveTo(-0.02, -0.19, 0.16, -0.16, 0.26, 0.01);
  }
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 18,
  });
  geo.center();
  return geo;
}

// 3 Distinct 3D Butterfly Silhouettes (symmetric around X=0, +Z forward after rotateX)
function createButterflyGeometry(variant: 0 | 1 | 2): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  if (variant === 0) {
    // Variant 0: Swallowtail / 凤尾蝶
    s.moveTo(0.0, 0.14);
    s.bezierCurveTo(0.12, 0.32, 0.38, 0.34, 0.38, 0.12);
    s.bezierCurveTo(0.36, -0.02, 0.22, -0.04, 0.15, -0.05);
    s.bezierCurveTo(0.27, -0.12, 0.26, -0.28, 0.14, -0.34);
    s.lineTo(0.08, -0.23);
    s.quadraticCurveTo(0.03, -0.24, 0.0, -0.18);
    s.quadraticCurveTo(-0.03, -0.24, -0.08, -0.23);
    s.lineTo(-0.14, -0.34);
    s.bezierCurveTo(-0.26, -0.28, -0.27, -0.12, -0.15, -0.05);
    s.bezierCurveTo(-0.22, -0.04, -0.36, -0.02, -0.38, 0.12);
    s.bezierCurveTo(-0.38, 0.34, -0.12, 0.32, 0.0, 0.14);
  } else if (variant === 1) {
    // Variant 1: Royal Morpho / 皇室闪蝶
    s.moveTo(0.0, 0.12);
    s.bezierCurveTo(0.16, 0.3, 0.4, 0.26, 0.36, 0.04);
    s.bezierCurveTo(0.33, -0.06, 0.22, -0.06, 0.18, -0.07);
    s.bezierCurveTo(0.29, -0.14, 0.24, -0.3, 0.08, -0.25);
    s.quadraticCurveTo(0.02, -0.21, 0.0, -0.16);
    s.quadraticCurveTo(-0.02, -0.21, -0.08, -0.25);
    s.bezierCurveTo(-0.24, -0.3, -0.29, -0.14, -0.18, -0.07);
    s.bezierCurveTo(-0.22, -0.06, -0.33, -0.06, -0.36, 0.04);
    s.bezierCurveTo(-0.4, 0.26, -0.16, 0.3, 0.0, 0.12);
  } else {
    // Variant 2: Fairy Lacewing / 星璇仙蝶
    s.moveTo(0.0, 0.11);
    s.bezierCurveTo(0.15, 0.34, 0.42, 0.32, 0.34, 0.07);
    s.bezierCurveTo(0.27, -0.02, 0.16, -0.03, 0.12, -0.04);
    s.bezierCurveTo(0.24, -0.1, 0.21, -0.24, 0.07, -0.22);
    s.lineTo(0.0, -0.15);
    s.lineTo(-0.07, -0.22);
    s.bezierCurveTo(-0.21, -0.24, -0.24, -0.1, -0.12, -0.04);
    s.bezierCurveTo(-0.16, -0.03, -0.27, -0.02, -0.34, 0.07);
    s.bezierCurveTo(-0.42, 0.32, -0.15, 0.34, 0.0, 0.11);
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted 3D Double-Sided Faceted Celestial Star (4-point / 5-point / 8-point)
function createFacetedStarGeometry(
  points: number,
  outerR: number,
  innerR: number,
  depth: number,
  alternateLong = false
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];

  const frontApex = new THREE.Vector3(0, 0, depth);
  const backApex = new THREE.Vector3(0, 0, -depth);
  const ring: THREE.Vector3[] = [];
  const totalVerts = points * 2;

  for (let i = 0; i < totalVerts; i++) {
    const a = (i / totalVerts) * Math.PI * 2 + Math.PI / 2;
    const isOuter = i % 2 === 0;
    let r = isOuter ? outerR : innerR;
    if (alternateLong && isOuter && (i / 2) % 2 === 1) {
      r *= 0.72;
    }
    ring.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }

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
  };

  for (let i = 0; i < totalVerts; i++) {
    const next = (i + 1) % totalVerts;
    pushTri(frontApex, ring[i], ring[next]);
    pushTri(backApex, ring[next], ring[i]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

export function buildParticleSystems(
  initialTheme: FestiveThemeConfig,
  maxAnisotropy: number,
  initialElements: FloatingElementType[] = initialTheme.defaultFloatingElements
): ParticleSystemsRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  let currentTheme = initialTheme;
  const activeElements = new Set<FloatingElementType>(initialElements);
  const sharedTimeUniform = { value: 0 };

  const fillPaletteColors = (arr: Float32Array, count: number, palette: string[]) => {
    for (let i = 0; i < count; i++) {
      _color.set(palette[i % palette.length]);
      arr[i * 3] = _color.r;
      arr[i * 3 + 1] = _color.g;
      arr[i * 3 + 2] = _color.b;
    }
  };

  // =========================================================================
  // 1. Central Core Radiating Golden Light Embers (核心金芒外溢粒子)
  // Emerges directly from (0,0,0) core outward in 3D spirals
  // =========================================================================
  const fountainCount = 620;
  const fountainGeo = new THREE.BufferGeometry();
  const fountainPos = new Float32Array(fountainCount * 3);
  const fountainParams = new Float32Array(fountainCount * 4); // theta, phiSeed, phaseOffset, size

  for (let i = 0; i < fountainCount; i++) {
    fountainParams[i * 4] = Math.random() * Math.PI * 2;
    fountainParams[i * 4 + 1] = Math.acos(2 * Math.random() - 1);
    fountainParams[i * 4 + 2] = Math.random();
    fountainParams[i * 4 + 3] = 0.7 + Math.random() * 1.4;
  }

  fountainGeo.setAttribute('position', new THREE.BufferAttribute(fountainPos, 3));
  fountainGeo.setAttribute('aParam', new THREE.BufferAttribute(fountainParams, 4));

  const fountainMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
      uGoldColor: { value: new THREE.Color(initialTheme.metalPrimaryHex) },
      uCoreColor: { value: new THREE.Color(initialTheme.coreInnerHex) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec4 aParam;
      varying float vAlpha;
      varying float vRadial;
      uniform float uTime;
      uniform float uSurge;
      uniform float uPixelRatio;

      void main() {
        float t = fract(aParam.z + uTime * (0.14 + uSurge * 0.48));
        vRadial = t;

        float theta = aParam.x + uTime * (0.35 + uSurge * 2.1) + t * 2.2;
        float phi = aParam.y + sin(uTime * 0.6 + aParam.x) * 0.15;

        // Radiate outward hugging the central crystal orb (r ~ 1.25 -> 2.85)
        float r = mix(1.25, 2.85 + uSurge * 1.4, t);
        vec3 pos = vec3(
          sin(phi) * cos(theta) * r,
          cos(phi) * r * 0.85 + t * (0.3 + uSurge * 0.6),
          sin(phi) * sin(theta) * r
        );
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

        float edgeFade = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.55, 1.0, t));
        vAlpha = edgeFade * (0.42 + uSurge * 0.38);

        gl_PointSize = aParam.w * (24.0 + uSurge * 20.0) * uPixelRatio / max(1.0, -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uGoldColor;
      uniform vec3 uCoreColor;
      varying float vAlpha;
      varying float vRadial;

      void main() {
        float d = distance(gl_PointCoord, vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        vec3 col = mix(uCoreColor, uGoldColor, vRadial);
        gl_FragColor = vec4(col * 1.45, glow * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const fountainPoints = new THREE.Points(fountainGeo, fountainMat);
  fountainPoints.frustumCulled = false;
  group.add(fountainPoints);
  disposables.push(fountainGeo, fountainMat);

  // =========================================================================
  // 2. Smooth Circular Cosmic Bokeh Stardust (Zero Square Pixels!)
  // =========================================================================
  const dustCount = 1350;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount * 3);

  for (let i = 0; i < dustCount; i++) {
    const radius = 4.2 + Math.random() * 26;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    dustPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    dustPositions[i * 3 + 1] = Math.cos(phi) * radius * 0.72;
    dustPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;

    dustSeeds[i * 3] = Math.random() * Math.PI * 2;
    dustSeeds[i * 3 + 1] = 0.65 + Math.random() * 1.65;
    dustSeeds[i * 3 + 2] = 0.3 + Math.random() * 0.85;
  }
  fillPaletteColors(dustColors, dustCount, initialTheme.particlePalette);

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustColors, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeeds, 3));

  const dustMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uChargeBoost: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute vec3 aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uChargeBoost;

      void main() {
        vColor = aColor;
        float speed = aSeed.z * (0.04 + uChargeBoost * 0.16);
        float angle = uTime * speed;
        float c = cos(angle);
        float s = sin(angle);
        vec3 pos = vec3(
          position.x * c - position.z * s,
          position.y + sin(uTime * 0.6 + aSeed.x) * 0.35,
          position.x * s + position.z * c
        );

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float twinkle = 0.5 + 0.5 * sin(uTime * 2.2 + aSeed.x * 3.0);
        vAlpha = twinkle * (0.58 + uChargeBoost * 0.42);

        gl_PointSize = aSeed.y * (42.0 + uChargeBoost * 16.0) * uPixelRatio / max(1.0, -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float d = distance(gl_PointCoord, vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.3);
        gl_FragColor = vec4(vColor * (1.05 + glow * 0.6), glow * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);
  disposables.push(dustGeo, dustMat);

  // =========================================================================
  // 3. 3D Cosmic Orbital Vortex Helix around (0, 0, 0)
  // =========================================================================
  const vortexCount = 850;
  const vortexGeo = new THREE.BufferGeometry();
  const vortexParams = new Float32Array(vortexCount * 3);
  const vortexColors = new Float32Array(vortexCount * 3);
  const vortexPos = new Float32Array(vortexCount * 3);

  for (let i = 0; i < vortexCount; i++) {
    vortexParams[i * 3] = Math.random() * Math.PI * 2;
    vortexParams[i * 3 + 1] = Math.random();
    vortexParams[i * 3 + 2] = 0.8 + Math.random() * 0.5;
  }
  fillPaletteColors(vortexColors, vortexCount, initialTheme.particlePalette);

  vortexGeo.setAttribute('position', new THREE.BufferAttribute(vortexPos, 3));
  vortexGeo.setAttribute('aParam', new THREE.BufferAttribute(vortexParams, 3));
  vortexGeo.setAttribute('aColor', new THREE.BufferAttribute(vortexColors, 3));

  const vortexMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aParam;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uCharge;
      uniform float uPixelRatio;

      void main() {
        vColor = aColor;
        float hFrac = fract(aParam.y + uTime * (0.08 + uCharge * 0.48));
        float angle = aParam.x + uTime * (0.75 + uCharge * 4.5) + hFrac * (3.5 + uCharge * 5.0);

        float baseRadius = mix(2.65, 2.05, uCharge);
        float profile = sin(hFrac * 3.14159);
        float radius = baseRadius * aParam.z * (0.62 + 0.42 * profile);
        float y = (hFrac - 0.5) * mix(4.2, 6.4, uCharge);

        vec3 pos = vec3(cos(angle) * radius, y, sin(angle) * radius);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

        vAlpha = profile * (0.28 + uCharge * 0.55);

        gl_PointSize = (20.0 + uCharge * 24.0) * uPixelRatio / max(1.0, -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float d = distance(gl_PointCoord, vec2(0.5));
        if (d > 0.5) discard;
        float core = pow(1.0 - d * 2.0, 1.85);
        gl_FragColor = vec4(vColor * 1.35, core * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const vortexPoints = new THREE.Points(vortexGeo, vortexMat);
  vortexPoints.frustumCulled = false;
  group.add(vortexPoints);
  disposables.push(vortexGeo, vortexMat);

  // =========================================================================
  // 5. Orbiting & Bursting Chinese Gold Coins (3D 方孔金币)
  // =========================================================================
  const coinCount = 56;
  const coinGeo = createChineseGoldCoinGeometry();
  const coinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FBBF24'),
    emissive: new THREE.Color('#B45309'),
    emissiveIntensity: 0.28,
    roughness: 0.14,
    metalness: 0.96,
    clearcoat: 0.75,
  });
  const coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, coinCount);
  coinMesh.frustumCulled = false;

  const coinOrbitMeta = Array.from({ length: coinCount }, (_, i) => ({
    angle: (i / coinCount) * Math.PI * 2,
    radius: 4.15 + (i % 4) * 0.75,
    yBase: ((i % 7) - 3) * 0.65,
    tilt: ((i % 3) - 1) * 0.25,
    speed: 0.45 + (i % 5) * 0.12,
    scale: 0.75 + (i % 3) * 0.2,
    burstVelY: 0,
    burstVelR: 0,
    burstOffsetY: 0,
    burstOffsetR: 0,
  }));

  group.add(coinMesh);
  disposables.push(coinGeo, coinMat);

  // =========================================================================
  // 6. Floating & Bursting 3D Red Envelopes (3D 福字烫金红包)
  // =========================================================================
  const envCount = 26;
  const envTex = createRedEnvelopeTexture(maxAnisotropy);
  const envGeo = new THREE.BoxGeometry(0.48, 0.68, 0.036);
  const envFaceMat = new THREE.MeshStandardMaterial({
    map: envTex,
    emissiveMap: envTex,
    emissive: new THREE.Color('#FFDCA8'),
    emissiveIntensity: 0.42,
    roughness: 0.28,
    metalness: 0.22,
  });
  const envEdgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F59E0B'),
    emissive: new THREE.Color('#92400E'),
    emissiveIntensity: 0.28,
    roughness: 0.24,
    metalness: 0.82,
  });
  const envMesh = new THREE.InstancedMesh(
    envGeo,
    [envEdgeMat, envEdgeMat, envEdgeMat, envEdgeMat, envFaceMat, envFaceMat],
    envCount
  );
  envMesh.frustumCulled = false;

  const envMeta = Array.from({ length: envCount }, (_, i) => ({
    angle: (i / envCount) * Math.PI * 2 + 0.12,
    radius: 5.5 + (i % 3) * 0.9,
    yBase: ((i % 5) - 2) * 0.85,
    speed: 0.28 + (i % 4) * 0.08,
    scale: 0.88 + (i % 3) * 0.16,
    burstVelY: 0,
    burstVelR: 0,
    burstOffsetY: 0,
    burstOffsetR: 0,
  }));

  group.add(envMesh);
  disposables.push(envTex, envGeo, envFaceMat, envEdgeMat);

  // =========================================================================
  // 6B. Orbiting 3D Luminous Fish School (星海灵动游鱼 — 3种鱼型)
  // =========================================================================
  const FISH_COLORS = ['#38BDF8', '#22D3EE', '#60A5FA', '#818CF8', '#34D399', '#F472B6', '#FBBF24', '#A5F3FC'];
  const fishMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    emissive: new THREE.Color('#0EA5E9'),
    emissiveIntensity: 0.16,
    roughness: 0.12,
    metalness: 0.36,
    iridescence: 1.0,
    clearcoat: 0.95,
  });
  fishMat.customProgramCacheKey = () => 'fish_swim_wave_v1';
  fishMat.onBeforeCompile = (shader) => {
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
        float swimWave = sin(uTime * 6.8 + instPhase - transformed.x * 8.5) * smoothstep(0.12, -0.32, transformed.x) * 0.075;
        transformed.z += swimWave;`
      );
  };
  disposables.push(fishMat);

  const fishPerVariant = 12;
  const fishGeos = [createFishGeometry(0), createFishGeometry(1), createFishGeometry(2)];
  const fishMeshes: THREE.InstancedMesh[] = [];
  const fishMeta: {
    variant: number;
    idxInMesh: number;
    angle: number;
    radius: number;
    yBase: number;
    speed: number;
    scale: number;
    phase: number;
    burstVelY: number;
    burstVelR: number;
    burstOffsetY: number;
    burstOffsetR: number;
  }[] = [];

  fishGeos.forEach((geo, vIdx) => {
    const mesh = new THREE.InstancedMesh(geo, fishMat, fishPerVariant);
    mesh.frustumCulled = false;
    for (let i = 0; i < fishPerVariant; i++) {
      const globalIdx = vIdx * fishPerVariant + i;
      _color.set(FISH_COLORS[globalIdx % FISH_COLORS.length]);
      mesh.setColorAt(i, _color);
      fishMeta.push({
        variant: vIdx,
        idxInMesh: i,
        angle: (globalIdx / (fishPerVariant * 3)) * Math.PI * 2,
        radius: 4.1 + (globalIdx % 5) * 0.58,
        yBase: ((globalIdx % 7) - 3) * 0.68,
        speed: 0.42 + (globalIdx % 4) * 0.11,
        scale: 0.78 + (globalIdx % 3) * 0.22,
        phase: globalIdx * 0.85,
        burstVelY: 0,
        burstVelR: 0,
        burstOffsetY: 0,
        burstOffsetR: 0,
      });
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    fishMeshes.push(mesh);
    disposables.push(geo);
  });

  // =========================================================================
  // 6C. Orbiting 3D Fluttering Iridescent Butterflies (幻境翩跹彩蝶 — 3种蝶型)
  // =========================================================================
  const BUTTERFLY_COLORS = ['#E879F9', '#C084FC', '#A855F7', '#F472B6', '#818CF8', '#38BDF8', '#FDE047', '#FB7185'];
  const butterflyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    emissive: new THREE.Color('#A855F7'),
    emissiveIntensity: 0.18,
    roughness: 0.16,
    metalness: 0.38,
    iridescence: 1.0,
    clearcoat: 0.92,
    side: THREE.DoubleSide,
  });
  butterflyMat.customProgramCacheKey = () => 'butterfly_wing_flap_v1';
  butterflyMat.onBeforeCompile = (shader) => {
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
        float flap = sin(uTime * 11.5 + instPhase);
        float wingSpan = abs(transformed.x);
        float flapFactor = smoothstep(0.025, 0.24, wingSpan);
        float flapAngle = flap * 0.66 * flapFactor;
        transformed.x = transformed.x * cos(flapAngle);
        transformed.y = transformed.y + wingSpan * sin(flapAngle) * 0.88;`
      );
  };
  disposables.push(butterflyMat);

  const bflyPerVariant = 12;
  const bflyGeos = [createButterflyGeometry(0), createButterflyGeometry(1), createButterflyGeometry(2)];
  const butterflyMeshes: THREE.InstancedMesh[] = [];
  const butterflyMeta: {
    variant: number;
    idxInMesh: number;
    angle: number;
    radius: number;
    yBase: number;
    speed: number;
    scale: number;
    phase: number;
    burstVelY: number;
    burstVelR: number;
    burstOffsetY: number;
    burstOffsetR: number;
  }[] = [];

  bflyGeos.forEach((geo, vIdx) => {
    const mesh = new THREE.InstancedMesh(geo, butterflyMat, bflyPerVariant);
    mesh.frustumCulled = false;
    for (let i = 0; i < bflyPerVariant; i++) {
      const globalIdx = vIdx * bflyPerVariant + i;
      _color.set(BUTTERFLY_COLORS[globalIdx % BUTTERFLY_COLORS.length]);
      mesh.setColorAt(i, _color);
      butterflyMeta.push({
        variant: vIdx,
        idxInMesh: i,
        angle: (globalIdx / (bflyPerVariant * 3)) * Math.PI * 2 + 0.2,
        radius: 4.15 + (globalIdx % 4) * 0.62,
        yBase: ((globalIdx % 6) - 2.5) * 0.72,
        speed: 0.36 + (globalIdx % 5) * 0.09,
        scale: 0.82 + (globalIdx % 3) * 0.2,
        phase: globalIdx * 1.1,
        burstVelY: 0,
        burstVelR: 0,
        burstOffsetY: 0,
        burstOffsetR: 0,
      });
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    butterflyMeshes.push(mesh);
    disposables.push(geo);
  });

  // =========================================================================
  // 6D. Orbiting 3D Faceted Celestial Stars (玄曜璀璨星辰 — 四芒/五角/八角星)
  // =========================================================================
  const STAR_COLORS = ['#FDE047', '#F8FAFC', '#FBBF24', '#CBD5E1', '#38BDF8', '#E879F9', '#FB7185'];
  const starMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    emissive: new THREE.Color('#FDE047'),
    emissiveIntensity: 0.16,
    roughness: 0.1,
    metalness: 0.92,
    iridescence: 0.5,
    clearcoat: 0.95,
    flatShading: true,
  });
  disposables.push(starMat);

  const starPerVariant = 16;
  const starGeos = [
    createFacetedStarGeometry(4, 0.33, 0.095, 0.085, false),
    createFacetedStarGeometry(5, 0.29, 0.125, 0.085, false),
    createFacetedStarGeometry(8, 0.31, 0.125, 0.075, true),
  ];
  const starMeshes: THREE.InstancedMesh[] = [];
  const starMeta: {
    variant: number;
    idxInMesh: number;
    angle: number;
    radius: number;
    yBase: number;
    speed: number;
    scale: number;
    phase: number;
    burstVelY: number;
    burstVelR: number;
    burstOffsetY: number;
    burstOffsetR: number;
  }[] = [];

  starGeos.forEach((geo, vIdx) => {
    const mesh = new THREE.InstancedMesh(geo, starMat, starPerVariant);
    mesh.frustumCulled = false;
    for (let i = 0; i < starPerVariant; i++) {
      const globalIdx = vIdx * starPerVariant + i;
      _color.set(STAR_COLORS[globalIdx % STAR_COLORS.length]);
      mesh.setColorAt(i, _color);
      starMeta.push({
        variant: vIdx,
        idxInMesh: i,
        angle: (globalIdx / (starPerVariant * 3)) * Math.PI * 2,
        radius: 4.05 + (globalIdx % 5) * 0.62,
        yBase: ((globalIdx % 7) - 3) * 0.74,
        speed: 0.32 + (globalIdx % 4) * 0.09,
        scale: 0.72 + (globalIdx % 3) * 0.24,
        phase: globalIdx * 0.75,
        burstVelY: 0,
        burstVelR: 0,
        burstOffsetY: 0,
        burstOffsetR: 0,
      });
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    starMeshes.push(mesh);
    disposables.push(geo);
  });

  const syncElementVisibility = () => {
    coinMesh.visible = activeElements.has('coins');
    envMesh.visible = activeElements.has('envelopes');
    const showFish = activeElements.has('fish');
    fishMeshes.forEach((m) => {
      m.visible = showFish;
    });
    const showButterflies = activeElements.has('butterflies');
    butterflyMeshes.forEach((m) => {
      m.visible = showButterflies;
    });
    const showStars = activeElements.has('stars');
    starMeshes.forEach((m) => {
      m.visible = showStars;
    });
  };
  syncElementVisibility();

  const setEnabledElements = (elements: FloatingElementType[]) => {
    activeElements.clear();
    elements.forEach((el) => activeElements.add(el));
    syncElementVisibility();
  };

  // =========================================================================
  // 7. Multi-Stage 3D Fireworks Engine
  // =========================================================================
  const fwCount = 1800;
  const fwPositions = new Float32Array(fwCount * 3);
  const fwVelocities = new Float32Array(fwCount * 3);
  const fwColors = new Float32Array(fwCount * 3);
  const fwLife = new Float32Array(fwCount);
  const fwMaxLife = new Float32Array(fwCount);
  const fwSizes = new Float32Array(fwCount);

  const fwGeo = new THREE.BufferGeometry();
  const fwPosAttr = new THREE.BufferAttribute(fwPositions, 3);
  const fwColorAttr = new THREE.BufferAttribute(fwColors, 3);
  const fwLifeAttr = new THREE.BufferAttribute(fwLife, 1);
  const fwMaxLifeAttr = new THREE.BufferAttribute(fwMaxLife, 1);
  const fwSizeAttr = new THREE.BufferAttribute(fwSizes, 1);

  fwGeo.setAttribute('position', fwPosAttr);
  fwGeo.setAttribute('aColor', fwColorAttr);
  fwGeo.setAttribute('aLife', fwLifeAttr);
  fwGeo.setAttribute('aMaxLife', fwMaxLifeAttr);
  fwGeo.setAttribute('aSize', fwSizeAttr);

  const fwMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aLife;
      attribute float aMaxLife;
      attribute float aSize;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;

      void main() {
        vColor = aColor;
        float t = clamp(aLife / max(0.001, aMaxLife), 0.0, 1.0);
        vAlpha = aLife > 0.0 ? pow(t, 0.75) : 0.0;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (aLife > 0.0 ? aSize * (0.45 + 0.55 * t) : 0.0) * uPixelRatio * 95.0 / max(1.0, -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.01) discard;
        float d = distance(gl_PointCoord, vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 1.75);
        gl_FragColor = vec4(vColor * 1.5, glow * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const fwPoints = new THREE.Points(fwGeo, fwMat);
  fwPoints.frustumCulled = false;
  group.add(fwPoints);
  disposables.push(fwGeo, fwMat);

  let fwCursor = 0;

  const spawnFireworkBurstAt = (
    cx: number,
    cy: number,
    cz: number,
    sparkCount: number,
    speedBase: number,
    palette: string[],
    ringMode = false
  ) => {
    const primaryHex = palette[Math.floor(Math.random() * palette.length)];
    const secondaryHex = palette[Math.floor(Math.random() * palette.length)];

    for (let i = 0; i < sparkCount; i++) {
      const idx = fwCursor;
      fwCursor = (fwCursor + 1) % fwCount;

      fwPositions[idx * 3] = cx;
      fwPositions[idx * 3 + 1] = cy;
      fwPositions[idx * 3 + 2] = cz;

      let vx: number, vy: number, vz: number;
      if (ringMode && i % 2 === 0) {
        const theta = (i / sparkCount) * Math.PI * 2;
        const spd = speedBase * (0.9 + Math.random() * 0.25);
        vx = Math.cos(theta) * spd;
        vy = (Math.random() - 0.5) * 1.6;
        vz = Math.sin(theta) * spd;
      } else {
        const u = Math.random();
        const v = Math.random();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const spd = speedBase * (0.55 + Math.random() * 0.65);
        vx = Math.sin(phi) * Math.cos(theta) * spd;
        vy = Math.cos(phi) * spd + 1.0;
        vz = Math.sin(phi) * Math.sin(theta) * spd;
      }

      fwVelocities[idx * 3] = vx;
      fwVelocities[idx * 3 + 1] = vy;
      fwVelocities[idx * 3 + 2] = vz;

      const usePrimary = i % 3 !== 0;
      _color.set(usePrimary ? primaryHex : secondaryHex);
      fwColors[idx * 3] = _color.r;
      fwColors[idx * 3 + 1] = _color.g;
      fwColors[idx * 3 + 2] = _color.b;

      const life = 1.45 + Math.random() * 1.25;
      fwLife[idx] = life;
      fwMaxLife[idx] = life;
      fwSizes[idx] = 0.8 + Math.random() * 0.9;
    }

    fwPosAttr.needsUpdate = true;
    fwColorAttr.needsUpdate = true;
    fwLifeAttr.needsUpdate = true;
    fwMaxLifeAttr.needsUpdate = true;
    fwSizeAttr.needsUpdate = true;
  };

  // =========================================================================
  // 8. 3D Tumbling Metallic Confetti (No Floor Bounce — Fades past y < -12)
  // =========================================================================
  const confettiCount = 420;
  const confettiGeo = new THREE.PlaneGeometry(0.16, 0.26);
  const confettiMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.82,
    side: THREE.DoubleSide,
  });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
  confettiMesh.frustumCulled = false;

  const confPos = new Float32Array(confettiCount * 3);
  const confVel = new Float32Array(confettiCount * 3);
  const confRot = new Float32Array(confettiCount * 3);
  const confSpin = new Float32Array(confettiCount * 3);
  const confActive = new Uint8Array(confettiCount);

  for (let i = 0; i < confettiCount; i++) {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    confettiMesh.setMatrixAt(i, _dummy.matrix);
    _color.set(initialTheme.confettiPalette[i % initialTheme.confettiPalette.length]);
    confettiMesh.setColorAt(i, _color);
  }
  confettiMesh.instanceMatrix.needsUpdate = true;
  if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  group.add(confettiMesh);
  disposables.push(confettiGeo, confettiMat);

  const launchConfetti = (palette: string[]) => {
    for (let i = 0; i < confettiCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 2.2;
      confPos[i * 3] = Math.cos(a) * r;
      confPos[i * 3 + 1] = (Math.random() - 0.3) * 1.8;
      confPos[i * 3 + 2] = Math.sin(a) * r;

      const outSpeed = 2.8 + Math.random() * 7.2;
      confVel[i * 3] = Math.cos(a) * outSpeed;
      confVel[i * 3 + 1] = 4.8 + Math.random() * 7.5;
      confVel[i * 3 + 2] = Math.sin(a) * outSpeed;

      confRot[i * 3] = Math.random() * Math.PI * 2;
      confRot[i * 3 + 1] = Math.random() * Math.PI * 2;
      confRot[i * 3 + 2] = Math.random() * Math.PI * 2;

      confSpin[i * 3] = (Math.random() - 0.5) * 10;
      confSpin[i * 3 + 1] = (Math.random() - 0.5) * 10;
      confSpin[i * 3 + 2] = (Math.random() - 0.5) * 10;

      confActive[i] = 1;

      _color.set(palette[i % palette.length]);
      confettiMesh.setColorAt(i, _color);
    }
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  };

  // =========================================================================
  // 9. Expanding Climax Shockwave Ring at (0, 0, 0)
  // =========================================================================
  const shockGeo = new THREE.RingGeometry(0.45, 1.05, 64);
  const shockMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialTheme.metalPrimaryHex),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shockMesh = new THREE.Mesh(shockGeo, shockMat);
  shockMesh.position.set(0, 0, 0);
  group.add(shockMesh);
  disposables.push(shockGeo, shockMat);

  let shockProgress = 1.0;

  const pendingBursts: { delay: number; x: number; y: number; z: number; count: number; ring: boolean }[] = [];

  const launchSingleFirework = (theme: FestiveThemeConfig) => {
    const angle = Math.random() * Math.PI * 2;
    const dist = 4.2 + Math.random() * 5.2;
    spawnFireworkBurstAt(
      Math.cos(angle) * dist,
      1.2 + Math.random() * 3.8,
      Math.sin(angle) * dist - 2.0,
      190,
      7.4,
      theme.fireworkPalette,
      Math.random() > 0.45
    );
  };

  const triggerClimaxExplosion = (theme: FestiveThemeConfig, tier: PrizeTier) => {
    currentTheme = theme;
    shockProgress = 0;
    shockMat.color.set(theme.metalPrimaryHex);

    if (activeElements.has('coins')) {
      for (let i = 0; i < coinCount; i++) {
        coinOrbitMeta[i].burstVelY = (Math.random() - 0.15) * 7.5;
        coinOrbitMeta[i].burstVelR = 3.2 + Math.random() * 4.2;
      }
    }
    if (activeElements.has('envelopes')) {
      for (let i = 0; i < envCount; i++) {
        envMeta[i].burstVelY = (Math.random() - 0.1) * 6.0;
        envMeta[i].burstVelR = 2.6 + Math.random() * 3.5;
      }
    }
    if (activeElements.has('fish')) {
      for (let i = 0; i < fishMeta.length; i++) {
        fishMeta[i].burstVelY = (Math.random() - 0.2) * 6.5;
        fishMeta[i].burstVelR = 3.0 + Math.random() * 4.0;
      }
    }
    if (activeElements.has('butterflies')) {
      for (let i = 0; i < butterflyMeta.length; i++) {
        butterflyMeta[i].burstVelY = 1.5 + Math.random() * 6.0;
        butterflyMeta[i].burstVelR = 2.8 + Math.random() * 3.8;
      }
    }
    if (activeElements.has('stars')) {
      for (let i = 0; i < starMeta.length; i++) {
        starMeta[i].burstVelY = (Math.random() - 0.15) * 7.2;
        starMeta[i].burstVelR = 3.4 + Math.random() * 4.2;
      }
    }

    spawnFireworkBurstAt(0, 0.2, 0, 280, 9.2, theme.fireworkPalette, true);
    launchConfetti(theme.confettiPalette);

    const burstCount = tier === 'grand' ? 6 : tier === 'first' ? 4 : 3;
    for (let i = 0; i < burstCount; i++) {
      const a = (i / burstCount) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 4.8 + Math.random() * 4.2;
      pendingBursts.push({
        delay: 0.16 + i * 0.24,
        x: Math.cos(a) * dist,
        y: (Math.random() - 0.25) * 4.2 + 1.2,
        z: Math.sin(a) * dist - 1.5,
        count: tier === 'grand' ? 220 : 170,
        ring: i % 2 === 0,
      });
    }
  };

  const applyTheme = (theme: FestiveThemeConfig) => {
    currentTheme = theme;
    fillPaletteColors(dustColors, dustCount, theme.particlePalette);
    (dustGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;

    fillPaletteColors(vortexColors, vortexCount, theme.particlePalette);
    (vortexGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;

    fountainMat.uniforms.uGoldColor.value.set(theme.metalPrimaryHex);
    fountainMat.uniforms.uCoreColor.value.set(theme.coreInnerHex);
    shockMat.color.set(theme.metalPrimaryHex);
  };

  let chargeSmooth = 0;

  const update = (dt: number, elapsed: number, phase: DrawPhase, chargeProgress: number) => {
    const safeDt = Math.min(dt, 0.05);
    const targetCharge =
      phase === 'charging'
        ? chargeProgress * 0.7
        : phase === 'drawing'
        ? 0.7 + (chargeProgress - 0.35) * 0.46
        : phase === 'climax'
        ? 1.0
        : phase === 'revealed'
        ? 0.35
        : 0.0;
    chargeSmooth = THREE.MathUtils.damp(chargeSmooth, targetCharge, 4.5, safeDt);

    fountainMat.uniforms.uTime.value = elapsed;
    fountainMat.uniforms.uSurge.value = chargeSmooth;

    dustMat.uniforms.uTime.value = elapsed;
    dustMat.uniforms.uChargeBoost.value = chargeSmooth;

    vortexMat.uniforms.uTime.value = elapsed;
    vortexMat.uniforms.uCharge.value = chargeSmooth;

    sharedTimeUniform.value = elapsed;

    // Update 3D Chinese Gold Coins (方孔金币)
    if (activeElements.has('coins')) {
      for (let i = 0; i < coinCount; i++) {
        const m = coinOrbitMeta[i];
        m.angle += safeDt * m.speed * (1 + chargeSmooth * 5.8);

        m.burstOffsetY += m.burstVelY * safeDt;
        m.burstVelY *= Math.pow(0.18, safeDt);
        m.burstOffsetY = THREE.MathUtils.damp(m.burstOffsetY, 0, 2.2, safeDt);

        m.burstOffsetR += m.burstVelR * safeDt;
        m.burstVelR *= Math.pow(0.2, safeDt);
        m.burstOffsetR = THREE.MathUtils.damp(m.burstOffsetR, 0, 2.5, safeDt);

        const radialPull = 1 - chargeSmooth * 0.32;
        const r = m.radius * radialPull + m.burstOffsetR;
        const y = m.yBase + Math.sin(elapsed * 1.9 + i) * 0.35 + m.burstOffsetY;

        _dummy.position.set(
          Math.cos(m.angle) * r,
          y + Math.sin(m.angle) * m.tilt * r * 0.28,
          Math.sin(m.angle) * r
        );
        _dummy.rotation.set(elapsed * 1.8 + i, m.angle + elapsed * 1.2, elapsed * 0.9);
        _dummy.scale.setScalar(m.scale * (1 + chargeSmooth * 0.22));
        _dummy.updateMatrix();
        coinMesh.setMatrixAt(i, _dummy.matrix);
      }
      coinMesh.instanceMatrix.needsUpdate = true;
    }

    // Update 3D Red Envelopes (烫金红包)
    if (activeElements.has('envelopes')) {
      for (let i = 0; i < envCount; i++) {
        const m = envMeta[i];
        m.angle -= safeDt * m.speed * (1 + chargeSmooth * 3.8);

        m.burstOffsetY += m.burstVelY * safeDt;
        m.burstVelY *= Math.pow(0.18, safeDt);
        m.burstOffsetY = THREE.MathUtils.damp(m.burstOffsetY, 0, 2.2, safeDt);

        m.burstOffsetR += m.burstVelR * safeDt;
        m.burstVelR *= Math.pow(0.22, safeDt);
        m.burstOffsetR = THREE.MathUtils.damp(m.burstOffsetR, 0, 2.5, safeDt);

        const radialPull = 1 - chargeSmooth * 0.26;
        const r = m.radius * radialPull + m.burstOffsetR;
        const y = m.yBase + Math.cos(elapsed * 1.5 + i * 0.8) * 0.38 + m.burstOffsetY;

        _dummy.position.set(Math.cos(m.angle) * r, y, Math.sin(m.angle) * r);
        _dummy.rotation.set(
          Math.sin(elapsed * 1.4 + i) * 0.18,
          -m.angle + Math.PI / 2 + Math.sin(elapsed * 1.1 + i) * 0.28,
          Math.cos(elapsed * 1.6 + i) * 0.14
        );
        _dummy.scale.setScalar(m.scale);
        _dummy.updateMatrix();
        envMesh.setMatrixAt(i, _dummy.matrix);
      }
      envMesh.instanceMatrix.needsUpdate = true;
    }

    // Update 3D Swimming Fish (星海游鱼)
    if (activeElements.has('fish')) {
      for (let i = 0; i < fishMeta.length; i++) {
        const m = fishMeta[i];
        m.angle += safeDt * m.speed * (1 + chargeSmooth * 4.5);

        m.burstOffsetY += m.burstVelY * safeDt;
        m.burstVelY *= Math.pow(0.18, safeDt);
        m.burstOffsetY = THREE.MathUtils.damp(m.burstOffsetY, 0, 2.2, safeDt);

        m.burstOffsetR += m.burstVelR * safeDt;
        m.burstVelR *= Math.pow(0.2, safeDt);
        m.burstOffsetR = THREE.MathUtils.damp(m.burstOffsetR, 0, 2.5, safeDt);

        const radialPull = 1 - chargeSmooth * 0.28;
        const r = m.radius * radialPull + Math.sin(elapsed * 1.6 + m.phase) * 0.25 + m.burstOffsetR;
        const diveSlope = Math.cos(elapsed * 1.8 + m.phase) * 0.45;
        const y = m.yBase + Math.sin(elapsed * 1.8 + m.phase) * 0.45 + m.burstOffsetY;

        _dummy.position.set(Math.cos(m.angle) * r, y, Math.sin(m.angle) * r);
        // Orient +X head along counterclockwise orbital tangent (-sin, 0, cos)
        _dummy.rotation.set(0.08 * Math.sin(elapsed * 2 + m.phase), -m.angle - Math.PI / 2, diveSlope * 0.35);
        _dummy.scale.setScalar(m.scale * (1 + chargeSmooth * 0.18));
        _dummy.updateMatrix();
        fishMeshes[m.variant].setMatrixAt(m.idxInMesh, _dummy.matrix);
      }
      fishMeshes.forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
      });
    }

    // Update 3D Fluttering Butterflies (幻境蝴蝶)
    if (activeElements.has('butterflies')) {
      for (let i = 0; i < butterflyMeta.length; i++) {
        const m = butterflyMeta[i];
        m.angle -= safeDt * m.speed * (1 + chargeSmooth * 4.2);

        m.burstOffsetY += m.burstVelY * safeDt;
        m.burstVelY *= Math.pow(0.18, safeDt);
        m.burstOffsetY = THREE.MathUtils.damp(m.burstOffsetY, 0, 2.2, safeDt);

        m.burstOffsetR += m.burstVelR * safeDt;
        m.burstVelR *= Math.pow(0.2, safeDt);
        m.burstOffsetR = THREE.MathUtils.damp(m.burstOffsetR, 0, 2.5, safeDt);

        const radialPull = 1 - chargeSmooth * 0.28;
        const r = m.radius * radialPull + Math.cos(elapsed * 1.9 + m.phase) * 0.3 + m.burstOffsetR;
        const y = m.yBase + Math.sin(elapsed * 2.6 + m.phase) * 0.48 + m.burstOffsetY;

        _dummy.position.set(Math.cos(m.angle) * r, y, Math.sin(m.angle) * r);
        // Orient +Z head along clockwise tangent (sin, 0, -cos) with graceful bank tilt
        _dummy.rotation.set(
          -0.25 + Math.sin(elapsed * 2.4 + m.phase) * 0.18,
          -m.angle + Math.PI,
          Math.cos(elapsed * 2.1 + m.phase) * 0.22
        );
        _dummy.scale.setScalar(m.scale * (1 + chargeSmooth * 0.2));
        _dummy.updateMatrix();
        butterflyMeshes[m.variant].setMatrixAt(m.idxInMesh, _dummy.matrix);
      }
      butterflyMeshes.forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
      });
    }

    // Update 3D Faceted Celestial Stars (璀璨星星)
    if (activeElements.has('stars')) {
      for (let i = 0; i < starMeta.length; i++) {
        const m = starMeta[i];
        m.angle += safeDt * m.speed * (1 + chargeSmooth * 5.0);

        m.burstOffsetY += m.burstVelY * safeDt;
        m.burstVelY *= Math.pow(0.18, safeDt);
        m.burstOffsetY = THREE.MathUtils.damp(m.burstOffsetY, 0, 2.2, safeDt);

        m.burstOffsetR += m.burstVelR * safeDt;
        m.burstVelR *= Math.pow(0.2, safeDt);
        m.burstOffsetR = THREE.MathUtils.damp(m.burstOffsetR, 0, 2.5, safeDt);

        const radialPull = 1 - chargeSmooth * 0.3;
        const r = m.radius * radialPull + m.burstOffsetR;
        const y = m.yBase + Math.sin(elapsed * 1.5 + m.phase) * 0.4 + m.burstOffsetY;
        const twinkle = 0.84 + 0.26 * Math.sin(elapsed * 3.8 + m.phase * 2.0);

        _dummy.position.set(Math.cos(m.angle) * r, y, Math.sin(m.angle) * r);
        _dummy.rotation.set(elapsed * 0.9 + m.phase, elapsed * 1.35 + m.angle, elapsed * 0.75);
        _dummy.scale.setScalar(m.scale * twinkle * (1 + chargeSmooth * 0.24));
        _dummy.updateMatrix();
        starMeshes[m.variant].setMatrixAt(m.idxInMesh, _dummy.matrix);
      }
      starMeshes.forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
      });
    }

    // Pending firework bursts
    for (let i = pendingBursts.length - 1; i >= 0; i--) {
      pendingBursts[i].delay -= safeDt;
      if (pendingBursts[i].delay <= 0) {
        const b = pendingBursts[i];
        spawnFireworkBurstAt(b.x, b.y, b.z, b.count, 8.0, currentTheme.fireworkPalette, b.ring);
        pendingBursts.splice(i, 1);
      }
    }

    // Active firework sparks
    let anyFwAlive = false;
    const drag = Math.pow(0.28, safeDt);
    for (let i = 0; i < fwCount; i++) {
      if (fwLife[i] > 0) {
        anyFwAlive = true;
        fwLife[i] -= safeDt;
        if (fwLife[i] <= 0) {
          fwLife[i] = 0;
          continue;
        }
        fwVelocities[i * 3] *= drag;
        fwVelocities[i * 3 + 1] = fwVelocities[i * 3 + 1] * drag - 3.2 * safeDt;
        fwVelocities[i * 3 + 2] *= drag;

        fwPositions[i * 3] += fwVelocities[i * 3] * safeDt;
        fwPositions[i * 3 + 1] += fwVelocities[i * 3 + 1] * safeDt;
        fwPositions[i * 3 + 2] += fwVelocities[i * 3 + 2] * safeDt;
      }
    }
    if (anyFwAlive) {
      fwPosAttr.needsUpdate = true;
      fwLifeAttr.needsUpdate = true;
    }

    // Confetti (no floor bounce, falls gracefully into cosmic depth)
    let anyConfAlive = false;
    for (let i = 0; i < confettiCount; i++) {
      if (confActive[i] === 0) continue;
      anyConfAlive = true;
      confVel[i * 3] *= Math.pow(0.45, safeDt);
      confVel[i * 3 + 2] *= Math.pow(0.45, safeDt);
      confVel[i * 3 + 1] = Math.max(-2.6, confVel[i * 3 + 1] - 6.4 * safeDt);

      confPos[i * 3] += (confVel[i * 3] + Math.sin(elapsed * 4.5 + i) * 0.65) * safeDt;
      confPos[i * 3 + 1] += confVel[i * 3 + 1] * safeDt;
      confPos[i * 3 + 2] += (confVel[i * 3 + 2] + Math.cos(elapsed * 3.8 + i) * 0.65) * safeDt;

      confRot[i * 3] += confSpin[i * 3] * safeDt;
      confRot[i * 3 + 1] += confSpin[i * 3 + 1] * safeDt;
      confRot[i * 3 + 2] += confSpin[i * 3 + 2] * safeDt;

      if (confPos[i * 3 + 1] <= -12.0) {
        confActive[i] = 0;
        _dummy.scale.setScalar(0.001);
      } else {
        _dummy.scale.setScalar(1.0);
      }
      _dummy.position.set(confPos[i * 3], confPos[i * 3 + 1], confPos[i * 3 + 2]);
      _dummy.rotation.set(confRot[i * 3], confRot[i * 3 + 1], confRot[i * 3 + 2]);
      _dummy.updateMatrix();
      confettiMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyConfAlive) {
      confettiMesh.instanceMatrix.needsUpdate = true;
    }

    // Shockwave ring
    if (shockProgress < 1.0) {
      shockProgress = Math.min(1.0, shockProgress + safeDt * 1.35);
      const ease = 1 - Math.pow(1 - shockProgress, 3);
      shockMesh.scale.setScalar(0.5 + ease * 14.0);
      shockMat.opacity = (1 - shockProgress) * 0.9;
    } else {
      shockMat.opacity = 0;
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    update,
    triggerClimaxExplosion,
    launchSingleFirework,
    applyTheme,
    setEnabledElements,
    dispose,
  };
}
