import * as THREE from 'three';
import type { FestiveThemeConfig } from './festiveThemes';
import { createRedEnvelopeTexture } from './proceduralTextures';
import type { DrawPhase, PrizeTier } from '../types/lottery';

// Pre-allocated math helpers for zero-GC per-frame updates
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface ParticleSystemsRig {
  group: THREE.Group;
  update: (dt: number, elapsed: number, phase: DrawPhase, chargeProgress: number) => void;
  triggerClimaxExplosion: (theme: FestiveThemeConfig, tier: PrizeTier) => void;
  launchSingleFirework: (theme: FestiveThemeConfig) => void;
  applyTheme: (theme: FestiveThemeConfig) => void;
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

function createFestiveBalloonGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.46),
    new THREE.Vector2(0.055, -0.45),
    new THREE.Vector2(0.022, -0.40),
    new THREE.Vector2(0.11, -0.32),
    new THREE.Vector2(0.24, -0.18),
    new THREE.Vector2(0.34, -0.02),
    new THREE.Vector2(0.37, 0.13),
    new THREE.Vector2(0.34, 0.27),
    new THREE.Vector2(0.24, 0.39),
    new THREE.Vector2(0.11, 0.45),
    new THREE.Vector2(0.0, 0.47),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

export function buildParticleSystems(
  initialTheme: FestiveThemeConfig,
  maxAnisotropy: number
): ParticleSystemsRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  let currentTheme = initialTheme;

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

        // Radiate outward from the central core surface (r ~ 1.6 -> 5.6)
        float r = mix(1.45, 5.4 + uSurge * 2.2, t);
        vec3 pos = vec3(
          sin(phi) * cos(theta) * r,
          cos(phi) * r * 0.85 + t * (0.4 + uSurge * 0.8),
          sin(phi) * sin(theta) * r
        );
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

        float edgeFade = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.55, 1.0, t));
        vAlpha = edgeFade * (0.58 + uSurge * 0.42);

        gl_PointSize = aParam.w * (30.0 + uSurge * 24.0) * uPixelRatio / max(1.0, -mvPosition.z);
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

        float baseRadius = mix(4.1, 2.35, uCharge);
        float profile = sin(hFrac * 3.14159);
        float radius = baseRadius * aParam.z * (0.65 + 0.55 * profile);
        float y = (hFrac - 0.5) * mix(5.2, 7.6, uCharge);

        vec3 pos = vec3(cos(angle) * radius, y, sin(angle) * radius);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

        vAlpha = profile * (0.38 + uCharge * 0.6);

        gl_PointSize = (24.0 + uCharge * 28.0) * uPixelRatio / max(1.0, -mvPosition.z);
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
  // 4. Floating 3D Colorful Festive Balloons (彩色庆典气球 + 金色丝带)
  // =========================================================================
  const balloonCount = 26;
  const balloonGeo = createFestiveBalloonGeometry();
  const balloonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: new THREE.Color('#2A060B'),
    emissiveIntensity: 0.28,
  });
  const balloonMesh = new THREE.InstancedMesh(balloonGeo, balloonMat, balloonCount);
  balloonMesh.frustumCulled = false;

  const stringGeo = new THREE.CylinderGeometry(0.008, 0.006, 0.72, 6);
  const stringMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialTheme.metalPrimaryHex),
    emissive: new THREE.Color(initialTheme.metalPrimaryHex),
    emissiveIntensity: 0.4,
    roughness: 0.25,
    metalness: 0.88,
  });
  const balloonStringMesh = new THREE.InstancedMesh(stringGeo, stringMat, balloonCount);
  balloonStringMesh.frustumCulled = false;

  const BALLOON_PALETTE = [
    '#EF4444',
    '#FBBF24',
    '#FB7185',
    '#38BDF8',
    '#34D399',
    '#FB923C',
    '#C084FC',
    '#FDE047',
  ];

  const balloonMeta = Array.from({ length: balloonCount }, (_, i) => {
    _color.set(BALLOON_PALETTE[i % BALLOON_PALETTE.length]);
    balloonMesh.setColorAt(i, _color);
    return {
      angle: (i / balloonCount) * Math.PI * 2 + Math.random() * 0.25,
      radius: 10.5 + (i % 4) * 2.8,
      yBase: -3.2 + (i % 6) * 1.65,
      driftSpeed: 0.06 + (i % 3) * 0.022,
      bobPhase: Math.random() * Math.PI * 2,
      scale: 0.78 + (i % 3) * 0.2,
    };
  });
  if (balloonMesh.instanceColor) balloonMesh.instanceColor.needsUpdate = true;

  group.add(balloonMesh);
  group.add(balloonStringMesh);
  disposables.push(balloonGeo, balloonMat, stringGeo, stringMat);

  // =========================================================================
  // 5. Orbiting & Bursting Chinese Gold Coins (3D 方孔金币)
  // =========================================================================
  const coinCount = 56;
  const coinGeo = createChineseGoldCoinGeometry();
  const coinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FBBF24'),
    emissive: new THREE.Color('#B45309'),
    emissiveIntensity: 0.35,
    roughness: 0.16,
    metalness: 0.96,
    clearcoat: 0.6,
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
  // 6. Floating & Bursting 3D Red Envelopes (3D 烫金红包)
  // =========================================================================
  const envCount = 26;
  const envTex = createRedEnvelopeTexture(maxAnisotropy);
  const envGeo = new THREE.BoxGeometry(0.4, 0.58, 0.042);
  const envMat = new THREE.MeshStandardMaterial({
    map: envTex,
    emissive: new THREE.Color('#991B1B'),
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.25,
  });
  const envMesh = new THREE.InstancedMesh(envGeo, envMat, envCount);
  envMesh.frustumCulled = false;

  const envMeta = Array.from({ length: envCount }, (_, i) => ({
    angle: (i / envCount) * Math.PI * 2 + 0.12,
    radius: 5.5 + (i % 3) * 0.9,
    yBase: ((i % 5) - 2) * 0.85,
    speed: 0.3 + (i % 4) * 0.09,
    scale: 0.82 + (i % 3) * 0.16,
    burstVelY: 0,
    burstVelR: 0,
    burstOffsetY: 0,
    burstOffsetR: 0,
  }));

  group.add(envMesh);
  disposables.push(envTex, envGeo, envMat);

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

    for (let i = 0; i < coinCount; i++) {
      coinOrbitMeta[i].burstVelY = (Math.random() - 0.15) * 7.5;
      coinOrbitMeta[i].burstVelR = 3.2 + Math.random() * 4.2;
    }
    for (let i = 0; i < envCount; i++) {
      envMeta[i].burstVelY = (Math.random() - 0.1) * 6.0;
      envMeta[i].burstVelR = 2.6 + Math.random() * 3.5;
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
    stringMat.color.set(theme.metalPrimaryHex);
    stringMat.emissive.set(theme.metalPrimaryHex);
    coinMat.color.set(theme.metalPrimaryHex);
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

    // Floating 3D Colorful Festive Balloons (彩色庆典气球)
    for (let i = 0; i < balloonCount; i++) {
      const b = balloonMeta[i];
      const ang = b.angle + elapsed * b.driftSpeed * (1 + chargeSmooth * 1.4);
      const y = b.yBase + Math.sin(elapsed * 1.05 + b.bobPhase) * 0.55 + chargeSmooth * 0.45;
      const bx = Math.cos(ang) * b.radius;
      const bz = Math.sin(ang) * b.radius;
      const tiltX = Math.sin(elapsed * 0.9 + i) * 0.1;
      const tiltZ = Math.cos(elapsed * 0.8 + i) * 0.1;

      _dummy.position.set(bx, y, bz);
      _dummy.rotation.set(tiltX, ang, tiltZ);
      _dummy.scale.setScalar(b.scale * (1 + chargeSmooth * 0.12));
      _dummy.updateMatrix();
      balloonMesh.setMatrixAt(i, _dummy.matrix);

      // Dangling golden ribbon below each balloon
      _dummy.position.set(bx, y - 0.8 * b.scale, bz);
      _dummy.rotation.set(tiltX * 0.6, ang, tiltZ * 0.6);
      _dummy.scale.setScalar(b.scale);
      _dummy.updateMatrix();
      balloonStringMesh.setMatrixAt(i, _dummy.matrix);
    }
    balloonMesh.instanceMatrix.needsUpdate = true;
    balloonStringMesh.instanceMatrix.needsUpdate = true;

    // Update 3D Chinese Gold Coins (方孔金币)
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

    // Update 3D Red Envelopes (烫金红包)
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
        Math.sin(elapsed * 1.4 + i) * 0.22,
        -m.angle + Math.PI / 2,
        Math.cos(elapsed * 1.6 + i) * 0.18
      );
      _dummy.scale.setScalar(m.scale);
      _dummy.updateMatrix();
      envMesh.setMatrixAt(i, _dummy.matrix);
    }
    envMesh.instanceMatrix.needsUpdate = true;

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
    dispose,
  };
}
