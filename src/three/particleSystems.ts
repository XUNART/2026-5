import * as THREE from 'three';
import type { FestiveThemeConfig } from './festiveThemes';
import {
  createCommercialButterflyAssets,
  createCommercialFishAssets,
  createCommercialGoldCoinAsset,
  createCommercialMeteorAssets,
  createCommercialRedEnvelopeAsset,
  createCommercialStarAssets,
} from './commercialAssets';
import type { DrawPhase, FloatingElementType, PrizeTier } from '../types/lottery';

// Pre-allocated math helpers for zero-GC per-frame updates
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _posNow = new THREE.Vector3();
const _posNext = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _xAxis = new THREE.Vector3(1, 0, 0);
const _quat = new THREE.Quaternion();

export interface ParticleSystemsRig {
  group: THREE.Group;
  update: (dt: number, elapsed: number, phase: DrawPhase, chargeProgress: number) => void;
  triggerClimaxExplosion: (theme: FestiveThemeConfig, tier: PrizeTier) => void;
  launchSingleFirework: (theme: FestiveThemeConfig) => void;
  applyTheme: (theme: FestiveThemeConfig) => void;
  setEnabledElements: (elements: FloatingElementType[]) => void;
  dispose: () => void;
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
  // 5. Orbiting & Bursting Commercial Embossed Gold Coins (3D 浮雕招财金币)
  // =========================================================================
  const coinCount = 56;
  const coinAsset = createCommercialGoldCoinAsset(maxAnisotropy);
  const coinMesh = new THREE.InstancedMesh(coinAsset.geometry, coinAsset.material, coinCount);
  coinMesh.frustumCulled = false;

  const coinOrbitMeta = Array.from({ length: coinCount }, (_, i) => ({
    angle: (i / coinCount) * Math.PI * 2,
    radius: 4.15 + (i % 4) * 0.75,
    yBase: ((i % 7) - 3) * 0.65,
    tilt: ((i % 3) - 1) * 0.25,
    speed: 0.45 + (i % 5) * 0.12,
    scale: 0.8 + (i % 3) * 0.2,
    burstVelY: 0,
    burstVelR: 0,
    burstOffsetY: 0,
    burstOffsetR: 0,
  }));

  group.add(coinMesh);
  disposables.push(...coinAsset.disposables);

  // =========================================================================
  // 6. Floating & Bursting 3D Pillowed Silk Red Envelopes (3D 云锦烫金红包)
  // =========================================================================
  const envCount = 26;
  const envAsset = createCommercialRedEnvelopeAsset(maxAnisotropy);
  const envMesh = new THREE.InstancedMesh(envAsset.geometry, envAsset.material, envCount);
  envMesh.frustumCulled = false;

  const envMeta = Array.from({ length: envCount }, (_, i) => ({
    angle: (i / envCount) * Math.PI * 2 + 0.12,
    radius: 5.5 + (i % 3) * 0.9,
    yBase: ((i % 5) - 2) * 0.85,
    speed: 0.28 + (i % 4) * 0.08,
    scale: 0.9 + (i % 3) * 0.16,
    burstVelY: 0,
    burstVelR: 0,
    burstOffsetY: 0,
    burstOffsetR: 0,
  }));

  group.add(envMesh);
  disposables.push(...envAsset.disposables);

  // =========================================================================
  // 6B. Orbiting 3D Sculpted Swimming Fish (锦鲤 / 孔雀斗鱼 / 珊瑚蝶鱼)
  // =========================================================================
  const FISH_TINTS = ['#FFFFFF', '#FFFDF7', '#F0F9FF', '#FEFCE8', '#FDF2F8', '#ECFEFF'];
  const fishAssets = createCommercialFishAssets(maxAnisotropy, sharedTimeUniform);
  const fishPerVariant = 12;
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

  fishAssets.forEach((asset, vIdx) => {
    const mesh = new THREE.InstancedMesh(asset.geometry, asset.material, fishPerVariant);
    mesh.frustumCulled = false;
    for (let i = 0; i < fishPerVariant; i++) {
      const globalIdx = vIdx * fishPerVariant + i;
      _color.set(FISH_TINTS[globalIdx % FISH_TINTS.length]);
      mesh.setColorAt(i, _color);
      fishMeta.push({
        variant: vIdx,
        idxInMesh: i,
        angle: (globalIdx / (fishPerVariant * 3)) * Math.PI * 2,
        radius: 4.1 + (globalIdx % 5) * 0.58,
        yBase: ((globalIdx % 7) - 3) * 0.68,
        speed: 0.42 + (globalIdx % 4) * 0.11,
        scale: 0.92 + (globalIdx % 3) * 0.22,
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
    disposables.push(...asset.disposables);
  });

  // =========================================================================
  // 6C. Orbiting 3D Anatomical Butterflies (蓝闪蝶 / 鎏金凤尾蝶 / 紫韵仙蝶)
  // =========================================================================
  const BUTTERFLY_TINTS = ['#FFFFFF', '#F8FAFC', '#FAF5FF', '#F0F9FF', '#FFFBEB'];
  const bflyAssets = createCommercialButterflyAssets(maxAnisotropy, sharedTimeUniform);
  const bflyPerVariant = 12;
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

  bflyAssets.forEach((asset, vIdx) => {
    const mesh = new THREE.InstancedMesh(asset.geometry, asset.material, bflyPerVariant);
    mesh.frustumCulled = false;
    for (let i = 0; i < bflyPerVariant; i++) {
      const globalIdx = vIdx * bflyPerVariant + i;
      _color.set(BUTTERFLY_TINTS[globalIdx % BUTTERFLY_TINTS.length]);
      mesh.setColorAt(i, _color);
      butterflyMeta.push({
        variant: vIdx,
        idxInMesh: i,
        angle: (globalIdx / (bflyPerVariant * 3)) * Math.PI * 2 + 0.2,
        radius: 4.15 + (globalIdx % 4) * 0.62,
        yBase: ((globalIdx % 6) - 2.5) * 0.72,
        speed: 0.36 + (globalIdx % 5) * 0.09,
        scale: 0.92 + (globalIdx % 3) * 0.22,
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
    disposables.push(...asset.disposables);
  });

  // =========================================================================
  // 6D. Orbiting 3D Jewelry-Cut Faceted Stars (钻石切面十字/五角/八芒星)
  // =========================================================================
  const STAR_COLORS = ['#FEF08A', '#F8FAFC', '#FBBF24', '#93C5FD', '#E2E8F0', '#F9A8D4', '#C4B5FD'];
  const starAssets = createCommercialStarAssets(maxAnisotropy);
  const starPerVariant = 16;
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

  starAssets.forEach((asset, vIdx) => {
    const mesh = new THREE.InstancedMesh(asset.geometry, asset.material, starPerVariant);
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
        scale: 0.8 + (globalIdx % 3) * 0.24,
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
    disposables.push(...asset.disposables);
  });

  // =========================================================================
  // 6E. Orbiting 3D Shooting Meteors (黑曜流光流星雨 — 倾斜星轨滑翔彗星)
  // =========================================================================
  const METEOR_COLORS = ['#FEF08A', '#F8FAFC', '#7DD3FC', '#FBBF24', '#E2E8F0', '#E879F9'];
  const meteorCount = 32;
  const meteorAssets = createCommercialMeteorAssets(maxAnisotropy, sharedTimeUniform);
  const meteorHeadMesh = new THREE.InstancedMesh(
    meteorAssets.headAsset.geometry,
    meteorAssets.headAsset.material,
    meteorCount
  );
  const meteorTailMesh = new THREE.InstancedMesh(
    meteorAssets.tailAsset.geometry,
    meteorAssets.tailAsset.material,
    meteorCount
  );
  meteorHeadMesh.frustumCulled = false;
  meteorTailMesh.frustumCulled = false;

  const meteorMeta = Array.from({ length: meteorCount }, (_, i) => {
    const isOuter = i % 3 === 0;
    const tiltX = ((i * 37) % 100) / 100 * 1.35 - 0.675;
    const tiltZ = ((i * 53) % 100) / 100 * 1.45 - 0.725;
    const euler = new THREE.Euler(tiltX, (i / meteorCount) * Math.PI * 2, tiltZ);
    const orbitBasis = new THREE.Matrix4().makeRotationFromEuler(euler);

    return {
      angle: (i / meteorCount) * Math.PI * 2 + (i % 5) * 0.3,
      radius: isOuter ? 6.4 + (i % 4) * 1.15 : 4.2 + (i % 4) * 0.58,
      speed: isOuter ? 1.15 + (i % 4) * 0.22 : 0.95 + (i % 5) * 0.18,
      scale: isOuter ? 0.95 + (i % 3) * 0.22 : 0.76 + (i % 3) * 0.16,
      orbitBasis,
      burstVelR: 0,
      burstOffsetR: 0,
    };
  });

  for (let i = 0; i < meteorCount; i++) {
    _color.set(METEOR_COLORS[i % METEOR_COLORS.length]);
    meteorHeadMesh.setColorAt(i, _color);
    meteorTailMesh.setColorAt(i, _color);
  }
  if (meteorHeadMesh.instanceColor) meteorHeadMesh.instanceColor.needsUpdate = true;
  if (meteorTailMesh.instanceColor) meteorTailMesh.instanceColor.needsUpdate = true;
  group.add(meteorTailMesh, meteorHeadMesh);
  disposables.push(...meteorAssets.tailAsset.disposables);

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
    const showMeteors = activeElements.has('meteors');
    meteorHeadMesh.visible = showMeteors;
    meteorTailMesh.visible = showMeteors;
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
    if (activeElements.has('meteors')) {
      for (let i = 0; i < meteorMeta.length; i++) {
        meteorMeta[i].burstVelR = 4.2 + Math.random() * 4.8;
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

    // Update 3D Shooting Meteors (黑曜流光流星雨)
    if (activeElements.has('meteors')) {
      const lookAhead = 0.04;
      for (let i = 0; i < meteorMeta.length; i++) {
        const m = meteorMeta[i];
        m.angle += safeDt * m.speed * (1 + chargeSmooth * 3.8);

        m.burstOffsetR += m.burstVelR * safeDt;
        m.burstVelR *= Math.pow(0.18, safeDt);
        m.burstOffsetR = THREE.MathUtils.damp(m.burstOffsetR, 0, 2.4, safeDt);

        const radialPull = 1 - chargeSmooth * 0.24;
        const r = m.radius * radialPull + m.burstOffsetR;

        _posNow.set(Math.cos(m.angle) * r, 0, Math.sin(m.angle) * r).applyMatrix4(m.orbitBasis);
        _posNext
          .set(Math.cos(m.angle + lookAhead) * r, 0, Math.sin(m.angle + lookAhead) * r)
          .applyMatrix4(m.orbitBasis);

        _dir.subVectors(_posNext, _posNow).normalize();
        _quat.setFromUnitVectors(_xAxis, _dir);

        _dummy.position.copy(_posNow);
        _dummy.quaternion.copy(_quat);
        const speedStretch = 1 + chargeSmooth * 0.55;
        _dummy.scale.set(m.scale * speedStretch, m.scale, m.scale);
        _dummy.updateMatrix();
        meteorTailMesh.setMatrixAt(i, _dummy.matrix);

        _dummy.scale.setScalar(m.scale * (1 + chargeSmooth * 0.25));
        _dummy.updateMatrix();
        meteorHeadMesh.setMatrixAt(i, _dummy.matrix);
      }
      meteorTailMesh.instanceMatrix.needsUpdate = true;
      meteorHeadMesh.instanceMatrix.needsUpdate = true;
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
