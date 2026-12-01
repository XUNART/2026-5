import * as THREE from 'three';
import type { FestiveThemeConfig } from './festiveThemes';
import { createTurntableTexture } from './proceduralTextures';
import type { DrawMode } from '../types/lottery';

export interface CeremonialStageRig {
  root: THREE.Group;
  skyMesh: THREE.Mesh;
  // Mode 1: 星球点名 (Celestial Plasma Core + Golden Geodesic Wireframe + Rings + Orbiting Anchor Points)
  sphereModeGroup: THREE.Group;
  sphereCoreMesh: THREE.Mesh;
  sphereCageMesh: THREE.Mesh;
  sphereInnerHalo: THREE.Mesh;
  astrolabeOuter: THREE.Group;
  astrolabeMid: THREE.Group;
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
    cageMat: THREE.MeshStandardMaterial;
    goldMat: THREE.MeshPhysicalMaterial;
    lacquerMat: THREE.MeshPhysicalMaterial;
    emissiveTrimMat: THREE.MeshStandardMaterial;
    innerPrismMat: THREE.MeshStandardMaterial;
    turntableMat: THREE.MeshStandardMaterial;
  };
  setMode: (mode: DrawMode) => void;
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
  grad.addColorStop(0, 'rgba(255, 240, 180, 0.92)');
  grad.addColorStop(0.22, 'rgba(251, 191, 36, 0.48)');
  grad.addColorStop(0.5, 'rgba(220, 38, 38, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildCeremonialStage(
  initialTheme: FestiveThemeConfig,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): CeremonialStageRig {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 0. Seamless 360° Cosmic Red-Gold Nebula Sky Dome (ZERO floor, ZERO horizon line!)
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

      // Smooth 3D value noise for organic nebula clouds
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

        // Base deep velvet crimson cosmos
        vec3 col = mix(uTopColor, uMidColor, smoothstep(0.25, 0.82, n1));

        // Swirling festive crimson-gold nebula ribbons
        float ribbon = smoothstep(0.42, 0.85, n1 * 0.65 + n2 * 0.45);
        col += uAuraColor * ribbon * 0.55;

        // Soft warm golden shimmer in the deeper nebula
        float goldVeins = pow(smoothstep(0.55, 0.92, n2), 2.2);
        col += uGoldTint * goldVeins * 0.24;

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
  const cageMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialTheme.metalPrimaryHex),
    emissive: new THREE.Color(initialTheme.metalPrimaryHex),
    emissiveIntensity: 0.85,
    wireframe: true,
    roughness: 0.2,
    metalness: 0.9,
  });
  disposables.push(goldMat, lacquerMat, emissiveTrimMat, innerPrismMat, cageMat);

  // Soft Volumetric Golden Aura Sprite behind central hero
  const haloTex = createHaloGlowTexture();
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: new THREE.Color(initialTheme.metalPrimaryHex),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.scale.set(9.5, 9.5, 1);
  haloSprite.position.set(0, 0, -1.2);
  root.add(haloSprite);
  disposables.push(haloTex, haloMat);

  // =========================================================================
  // MODE 1: 星球点名 (3D Celestial Energy Sphere + Wireframe Cage + Name Anchors)
  // =========================================================================
  const sphereModeGroup = new THREE.Group();
  root.add(sphereModeGroup);

  // Glowing animated plasma/crimson-gold core sphere
  const sphereCoreGeo = new THREE.IcosahedronGeometry(1.75, isSoftwareGl ? 3 : 5);
  const plasmaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uCoreColor: { value: new THREE.Color(initialTheme.coreCrystalHex) },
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
        float pulse = sin(position.x * 3.5 + uTime * 2.2) * cos(position.y * 3.5 - uTime * 1.8) * (0.025 + uCharge * 0.055);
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
        float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewDir))), 2.2);
        float wave = 0.5 + 0.5 * sin(vPos.y * 4.0 - uTime * 3.0 + sin(vPos.x * 3.0 + uTime));
        vec3 inner = mix(uCoreColor, uGoldColor, wave * 0.68 + uCharge * 0.25);
        vec3 col = mix(inner, uHighlightColor, fresnel * 0.85);
        gl_FragColor = vec4(col * (1.05 + uCharge * 0.45), 0.96);
      }
    `,
  });
  const sphereCoreMesh = new THREE.Mesh(sphereCoreGeo, plasmaMat);
  sphereModeGroup.add(sphereCoreMesh);
  disposables.push(sphereCoreGeo, plasmaMat);

  // Outer Geodesic Golden Wireframe Cage (matches & elevates the reference silhouette!)
  const cageGeo = new THREE.IcosahedronGeometry(2.12, 2);
  const sphereCageMesh = new THREE.Mesh(cageGeo, cageMat);
  sphereModeGroup.add(sphereCageMesh);
  disposables.push(cageGeo);

  // Inner Glowing Equatorial Ring Halo
  const innerHaloGeo = new THREE.TorusGeometry(2.38, 0.032, 12, 84);
  innerHaloGeo.rotateX(Math.PI / 2);
  const sphereInnerHalo = new THREE.Mesh(innerHaloGeo, emissiveTrimMat);
  sphereModeGroup.add(sphereInnerHalo);
  disposables.push(innerHaloGeo);

  // 2 Diagonal Celestial Gold Gimbal Rings around the Sphere
  const createGimbalRing = (radius: number, tube: number, jewelCount: number) => {
    const grp = new THREE.Group();
    const rGeo = new THREE.TorusGeometry(radius, tube, 14, 84);
    const rMesh = new THREE.Mesh(rGeo, goldMat);
    grp.add(rMesh);
    disposables.push(rGeo);

    const jGeo = new THREE.OctahedronGeometry(tube * 1.7, 0);
    disposables.push(jGeo);
    for (let i = 0; i < jewelCount; i++) {
      const a = (i / jewelCount) * Math.PI * 2;
      const jewel = new THREE.Mesh(jGeo, innerPrismMat);
      jewel.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      grp.add(jewel);
    }
    return grp;
  };

  const astrolabeOuter = createGimbalRing(2.68, 0.04, 12);
  astrolabeOuter.rotation.set(0.45, 0.2, 0.15);
  sphereModeGroup.add(astrolabeOuter);

  const astrolabeMid = createGimbalRing(2.48, 0.03, 8);
  astrolabeMid.rotation.set(-0.55, 0.75, -0.2);
  sphereModeGroup.add(astrolabeMid);

  // 12 Fibonacci Sphere Anchor Points for Floating 3D Participant Name Tags
  const nameAnchors: THREE.Object3D[] = [];
  const anchorCount = 12;
  const goldenRatio = (1 + Math.sqrt(5)) / 2;
  const anchorRadius = 2.95;

  for (let i = 0; i < anchorCount; i++) {
    const theta = (2 * Math.PI * i) / goldenRatio;
    const phi = Math.acos(1 - (2 * (i + 0.5)) / anchorCount);
    const anchor = new THREE.Object3D();
    anchor.position.set(
      Math.sin(phi) * Math.cos(theta) * anchorRadius,
      Math.cos(phi) * anchorRadius * 0.85,
      Math.sin(phi) * Math.sin(theta) * anchorRadius
    );
    sphereCageMesh.add(anchor);
    nameAnchors.push(anchor);
  }

  // =========================================================================
  // MODE 2: 命运转盘 (3D Neon-Gold Fortune Wheel tilted dramatically in cosmos)
  // =========================================================================
  const wheelModeGroup = new THREE.Group();
  wheelModeGroup.visible = false;
  wheelModeGroup.rotation.x = Math.PI * 0.36; // Tilted toward viewer for clean reading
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

  // Stationary Golden Pointer at Top Edge of Tilted Wheel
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

  // Center jewel inside blindbox carousel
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

    plasmaMat.uniforms.uCoreColor.value.set(theme.coreCrystalHex);
    plasmaMat.uniforms.uGoldColor.value.set(theme.metalPrimaryHex);
    plasmaMat.uniforms.uHighlightColor.value.set(theme.coreInnerHex);

    cageMat.color.set(theme.metalPrimaryHex);
    cageMat.emissive.set(theme.metalPrimaryHex);
    haloMat.color.set(theme.metalPrimaryHex);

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

  const dispose = () => {
    turntableTex.dispose();
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    skyMesh,
    sphereModeGroup,
    sphereCoreMesh,
    sphereCageMesh,
    sphereInnerHalo,
    astrolabeOuter,
    astrolabeMid,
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
      cageMat,
      goldMat,
      lacquerMat,
      emissiveTrimMat,
      innerPrismMat,
      turntableMat,
    },
    setMode,
    applyTheme,
    dispose,
  };
}
