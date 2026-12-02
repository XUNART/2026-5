import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FESTIVE_THEMES } from '../three/festiveThemes';
import { buildCeremonialStage, type CeremonialStageRig } from '../three/stageBuilder';
import { buildParticleSystems, type ParticleSystemsRig } from '../three/particleSystems';
import type {
  DrawMode,
  DrawPhase,
  FestiveThemeId,
  FloatingElementType,
  Participant,
  PrizeTier,
} from '../types/lottery';

export interface LotteryCanvasHandle {
  triggerClimax: (tier: PrizeTier) => void;
  launchFirework: () => void;
  resetCamera: () => void;
}

interface LotteryCanvasProps {
  themeId: FestiveThemeId;
  drawMode: DrawMode;
  phase: DrawPhase;
  chargeProgress: number;
  candidates: Participant[];
  rollingCandidate: Participant | null;
  brandName: string;
  floatingElements: FloatingElementType[];
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _bgColor = new THREE.Color();

const REST_CAMERA_POS: [number, number, number] = [0, 0.45, 9.6];
const REST_CAMERA_LOOK: [number, number, number] = [0, 0, 0];

const PARTICIPANT_TEXT_COLORS = [
  '#FDE047', // 鎏金黄
  '#FB7185', // 珊瑚粉
  '#38BDF8', // 天空蓝
  '#34D399', // 翡翠绿
  '#C084FC', // 星辰紫
  '#FB923C', // 琥珀橙
  '#22D3EE', // 碧海青
  '#F472B6', // 蔷薇粉
  '#A3E635', // 青柠绿
  '#60A5FA', // 晴空蓝
  '#FBBF24', // 耀阳金
  '#E879F9', // 幻彩紫
];

const BRAND_FLUID_GRADIENTS: Record<FestiveThemeId, string> = {
  lunar: [
    'radial-gradient(ellipse 52% 68% at 50% 50%, rgba(255, 251, 235, 0.96) 0%, rgba(254, 240, 138, 0.48) 38%, rgba(255, 251, 235, 0) 72%)',
    'radial-gradient(ellipse 62% 48% at 50% 50%, rgba(251, 113, 133, 0.88) 0%, rgba(239, 68, 68, 0.36) 42%, rgba(251, 113, 133, 0) 74%)',
    'linear-gradient(90deg, #DC2626 0%, #F97316 24%, #FBBF24 50%, #FB7185 76%, #DC2626 100%)',
  ].join(', '),
  aurora: [
    'radial-gradient(ellipse 52% 68% at 50% 50%, rgba(240, 249, 255, 0.96) 0%, rgba(165, 243, 252, 0.48) 38%, rgba(240, 249, 255, 0) 72%)',
    'radial-gradient(ellipse 62% 48% at 50% 50%, rgba(99, 102, 241, 0.88) 0%, rgba(34, 211, 238, 0.36) 42%, rgba(99, 102, 241, 0) 74%)',
    'linear-gradient(90deg, #1D4ED8 0%, #06B6D4 25%, #7DD3FC 50%, #6366F1 75%, #1D4ED8 100%)',
  ].join(', '),
  carnival: [
    'radial-gradient(ellipse 52% 68% at 50% 50%, rgba(253, 244, 255, 0.96) 0%, rgba(240, 171, 252, 0.48) 38%, rgba(253, 244, 255, 0) 72%)',
    'radial-gradient(ellipse 62% 48% at 50% 50%, rgba(236, 72, 153, 0.88) 0%, rgba(129, 140, 248, 0.38) 42%, rgba(236, 72, 153, 0) 74%)',
    'linear-gradient(90deg, #7E22CE 0%, #EC4899 25%, #E9D5FF 50%, #6366F1 75%, #7E22CE 100%)',
  ].join(', '),
  sakura: [
    'radial-gradient(ellipse 52% 68% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(253, 224, 71, 0.5) 38%, rgba(255, 255, 255, 0) 72%)',
    'radial-gradient(ellipse 62% 48% at 50% 50%, rgba(245, 158, 11, 0.88) 0%, rgba(148, 163, 184, 0.42) 42%, rgba(245, 158, 11, 0) 74%)',
    'linear-gradient(90deg, #64748B 0%, #FBBF24 26%, #F8FAFC 52%, #CBD5E1 76%, #64748B 100%)',
  ].join(', '),
};

export const LotteryCanvas = forwardRef<LotteryCanvasHandle, LotteryCanvasProps>(
  ({ themeId, drawMode, phase, chargeProgress, candidates, rollingCandidate, brandName, floatingElements }, ref) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const nameTagRefs = useRef<(HTMLDivElement | null)[]>([]);
    const brandRef = useRef<HTMLDivElement>(null);
    const [contextLost, setContextLost] = useState(false);

    const theme = FESTIVE_THEMES[themeId];

    // Pick 12 representative candidates to orbit the 3D sphere
    const orbitingNames = useMemo(() => {
      if (candidates.length === 0) return [];
      const count = 12;
      const list: Participant[] = [];
      for (let i = 0; i < count; i++) {
        list.push(candidates[i % candidates.length]);
      }
      return list;
    }, [candidates]);

    const nameColors = useMemo(() => {
      const palette = [...PARTICIPANT_TEXT_COLORS];
      for (let i = palette.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [palette[i], palette[j]] = [palette[j], palette[i]];
      }
      return orbitingNames.map((_, idx) => palette[idx % palette.length]);
    }, [orbitingNames]);

    const stateRef = useRef({
      themeId,
      drawMode,
      phase,
      chargeProgress,
      floatingElements,
      resetRequested: false,
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
      viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 720,
    });

    stateRef.current.themeId = themeId;
    stateRef.current.drawMode = drawMode;
    stateRef.current.phase = phase;
    stateRef.current.chargeProgress = chargeProgress;
    stateRef.current.floatingElements = floatingElements;

    const stageRef = useRef<CeremonialStageRig | null>(null);
    const particlesRef = useRef<ParticleSystemsRig | null>(null);
    const sceneObjectsRef = useRef<{
      scene: THREE.Scene;
      keyLight: THREE.DirectionalLight;
      hemiLight: THREE.HemisphereLight;
      rimLight: THREE.DirectionalLight;
      coreLight: THREE.PointLight;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      triggerClimax: (tier: PrizeTier) => {
        const curTheme = FESTIVE_THEMES[stateRef.current.themeId];
        particlesRef.current?.triggerClimaxExplosion(curTheme, tier);
      },
      launchFirework: () => {
        const curTheme = FESTIVE_THEMES[stateRef.current.themeId];
        particlesRef.current?.launchSingleFirework(curTheme);
      },
      resetCamera: () => {
        stateRef.current.resetRequested = true;
      },
    }));

    // Sync Draw Mode visibility
    useEffect(() => {
      stageRef.current?.setMode(drawMode);
    }, [drawMode]);

    // Sync Theme Palette
    useEffect(() => {
      const nextTheme = FESTIVE_THEMES[themeId];
      stageRef.current?.applyTheme(nextTheme);
      particlesRef.current?.applyTheme(nextTheme);

      if (sceneObjectsRef.current) {
        const { scene, keyLight, hemiLight, rimLight, coreLight } = sceneObjectsRef.current;
        _bgColor.set(nextTheme.backgroundHex);
        scene.background = _bgColor.clone();
        keyLight.color.set(nextTheme.keyLightHex);
        keyLight.intensity = nextTheme.keyIntensity;
        hemiLight.color.set(nextTheme.hemiSkyHex);
        hemiLight.groundColor.set(nextTheme.hemiGroundHex);
        hemiLight.intensity = nextTheme.hemiIntensity;
        rimLight.color.set(nextTheme.rimLightHex);
        rimLight.intensity = nextTheme.rimIntensity;
        coreLight.color.set(nextTheme.coreInnerHex);
      }
    }, [themeId]);

    // Sync Active Floating 3D Elements
    useEffect(() => {
      particlesRef.current?.setEnabledElements(floatingElements);
    }, [floatingElements]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const initialTheme = FESTIVE_THEMES[stateRef.current.themeId];
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      stateRef.current.viewportWidth = width;
      stateRef.current.viewportHeight = height;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(initialTheme.backgroundHex);

      const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 200);
      camera.position.set(...REST_CAMERA_POS);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();

      // Lighting Rig centered on (0,0,0)
      const hemiLight = new THREE.HemisphereLight(
        initialTheme.hemiSkyHex,
        initialTheme.hemiGroundHex,
        initialTheme.hemiIntensity
      );
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(initialTheme.keyLightHex, initialTheme.keyIntensity);
      keyLight.position.set(7, 10, 9);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(initialTheme.rimLightHex, initialTheme.rimIntensity);
      rimLight.position.set(-8, 6, -9);
      scene.add(rimLight);

      const coreLight = new THREE.PointLight(initialTheme.coreInnerHex, 4.5, 22, 1.4);
      coreLight.position.set(0, 0, 0);
      scene.add(coreLight);

      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
        const softLeft = new THREE.RectAreaLight(0xfff4d6, 3.2, 5, 3);
        softLeft.position.set(-6, 2.5, 5);
        softLeft.lookAt(0, 0, 0);
        scene.add(softLeft);

        const softRight = new THREE.RectAreaLight(0xfecdd3, 2.8, 5, 3);
        softRight.position.set(6, 2.5, 5);
        softRight.lookAt(0, 0, 0);
        scene.add(softRight);
      }

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const stage = buildCeremonialStage(initialTheme, isSoftwareGl, maxAniso);
      stage.setMode(stateRef.current.drawMode);
      scene.add(stage.root);
      stageRef.current = stage;

      const particles = buildParticleSystems(initialTheme, maxAniso, stateRef.current.floatingElements);
      scene.add(particles.group);
      particlesRef.current = particles;

      sceneObjectsRef.current = { scene, keyLight, hemiLight, rimLight, coreLight };

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...REST_CAMERA_LOOK);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.minDistance = 5.0;
      controls.maxDistance = 17.5;
      controls.minPolarAngle = 0.2;
      controls.maxPolarAngle = Math.PI * 0.85;
      controls.enablePan = false;

      controls.addEventListener('start', () => {
        stateRef.current.resetRequested = false;
      });

      let composer: EffectComposer | null = null;
      let bloomPass: UnrealBloomPass | null = null;
      if (!isSoftwareGl) {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.28, 0.35, 0.88);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
      }
      renderer.compile(scene, camera);

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        stateRef.current.viewportWidth = w;
        stateRef.current.viewportHeight = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (composer) {
          composer.setSize(w, h);
          bloomPass?.resolution.set(w, h);
        }
      };
      window.addEventListener('resize', handleResize);

      const clock = new THREE.Clock();
      let frameId = 0;
      let disposed = false;
      let chargeSmooth = 0;
      let speedMultSmooth = 1.0;
      let turntableSpeedSmooth = 0.4;
      let trophyScaleSmooth = 0.01;
      let heroScaleSmooth = 1.0;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function tick() {
        if (disposed) return;

        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();
        const { phase: curPhase, chargeProgress: curCharge, drawMode: curMode } = stateRef.current;

        // Smooth shader & charge uniforms
        const targetCharge =
          curPhase === 'charging'
            ? curCharge * 0.75
            : curPhase === 'drawing'
            ? 0.75 + (curCharge - 0.35) * 0.45
            : curPhase === 'climax'
            ? 1.0
            : curPhase === 'revealed'
            ? 0.4
            : 0.0;
        chargeSmooth = THREE.MathUtils.damp(chargeSmooth, targetCharge, 4.5, dt);

        stage.materials.skyMat.uniforms.uTime.value = elapsed;
        stage.materials.plasmaMat.uniforms.uTime.value = elapsed;
        stage.materials.plasmaMat.uniforms.uCharge.value = chargeSmooth;
        stage.materials.crystalTintMat.uniforms.uTime.value = elapsed;
        stage.materials.crystalTintMat.uniforms.uCharge.value = chargeSmooth;
        stage.materials.innerVolMat.uniforms.uTime.value = elapsed;
        stage.materials.innerVolMat.uniforms.uCharge.value = chargeSmooth;
        stage.materials.swirlMat.uniforms.uTime.value = elapsed;
        stage.materials.swirlMat.uniforms.uCharge.value = chargeSmooth;
        stage.materials.chargeSparksMat.uniforms.uTime.value = elapsed;
        stage.materials.chargeSparksMat.uniforms.uCharge.value = chargeSmooth;
        stage.materials.crystalEdgeMat.opacity = 0.4 + chargeSmooth * 0.52;
        stage.materials.chargeRingMat.opacity = 0.72 + chargeSmooth * 0.28;

        // 10+ second 3-Stage Kinematics:
        // 0..0.35 charging -> 0.35..0.84 hyper spin -> 0.84..1.0 suspense lock-in deceleration
        const isSuspenseLock = curPhase === 'drawing' && curCharge > 0.84;
        const lockFactor = isSuspenseLock ? 1 - (curCharge - 0.84) / 0.16 : 1;

        const targetSpeedMult =
          curPhase === 'charging'
            ? 1.8 + (curCharge / 0.35) * 5.2
            : curPhase === 'drawing'
            ? isSuspenseLock
              ? 2.2 + lockFactor * 10.5
              : 7.0 + ((curCharge - 0.35) / 0.49) * 6.5
            : curPhase === 'climax'
            ? 8.5
            : curPhase === 'revealed'
            ? 1.3
            : 1.0;
        speedMultSmooth = THREE.MathUtils.damp(speedMultSmooth, targetSpeedMult, 4.5, dt);

        // Mode 1: 能量水晶球 (Faceted Crystal Shell + Golden Core + Shards + Charge Ring + Overload Arcs)
        const tremor =
          curPhase === 'drawing'
            ? (Math.random() - 0.5) * (isSuspenseLock ? 0.075 : 0.04)
            : curPhase === 'charging'
            ? (Math.random() - 0.5) * 0.018 * curCharge
            : 0;
        const floatY = Math.sin(elapsed * 1.4) * 0.09;

        stage.sphereModeGroup.position.set(tremor, floatY, tremor);
        stage.sphereCageMesh.rotation.y += dt * 0.24 * speedMultSmooth;
        stage.sphereCageMesh.rotation.x = Math.sin(elapsed * 0.4) * 0.14;
        stage.sphereCoreMesh.rotation.y -= dt * 0.45 * speedMultSmooth;
        stage.sphereCoreMesh.scale.setScalar(1.0 + chargeSmooth * 0.18 + Math.sin(elapsed * 3.5) * 0.03);
        stage.crystalSwirlMesh.rotation.y -= dt * 0.62 * speedMultSmooth;
        stage.crystalSwirlMesh.rotation.z += dt * 0.22 * speedMultSmooth;

        stage.sphereInnerHalo.rotation.z += dt * 0.55 * speedMultSmooth;
        stage.sphereInnerHalo.rotation.x = Math.PI * 0.36 + Math.sin(elapsed * 0.8) * 0.22;

        // Inner micro energy bubbles orbiting inside the crystal shell
        stage.innerBubbles.forEach((b, idx) => {
          const a = elapsed * (0.65 + (idx % 3) * 0.18) * (1 + chargeSmooth * 1.6) + (idx / 8) * Math.PI * 2;
          const r = 1.08 + (idx % 2) * 0.22;
          b.position.set(Math.cos(a) * r, Math.sin(elapsed * 1.4 + idx) * 0.62, Math.sin(a) * r);
        });

        // Orbiting Floating Crystal Shards (悬浮碎晶)
        stage.floatingShards.forEach((shard, idx) => {
          const a = elapsed * (0.35 + (idx % 3) * 0.12) * (1 + chargeSmooth * 2.2) + (idx / 8) * Math.PI * 2;
          const r = 2.65 + (idx % 3) * 0.22 - chargeSmooth * 0.18;
          shard.position.set(
            Math.cos(a) * r,
            ((idx % 4) - 1.5) * 0.62 + Math.sin(elapsed * 1.8 + idx) * 0.24,
            Math.sin(a) * r
          );
          shard.rotation.y += dt * (0.9 + chargeSmooth * 2.5);
          shard.rotation.x += dt * 0.55;
        });

        // Bottom Charge Ring subtle breath & spin
        const ringPulse = 1 + chargeSmooth * 0.16 + Math.sin(elapsed * 2.8) * 0.025;
        stage.chargeRingGroup.scale.set(ringPulse, 1, ringPulse);
        stage.chargeRingGroup.rotation.y = elapsed * 0.4;

        // Overload Electric Arcs when chargeSmooth > 0.62 (满充/过载态)
        if (chargeSmooth > 0.62) {
          stage.materials.arcMat.opacity = Math.min(0.95, (chargeSmooth - 0.62) * 2.5);
          stage.overloadArcs.forEach((line, lineIdx) => {
            const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
            const arr = posAttr.array as Float32Array;
            const count = posAttr.count;
            for (let j = 0; j < count; j++) {
              const t = (j / (count - 1)) * Math.PI * 2;
              const jitter = (Math.random() - 0.5) * 0.26;
              const r = 2.08 + jitter;
              arr[j * 3] = Math.cos(t) * r;
              arr[j * 3 + 1] = Math.sin(t * 2.0 + elapsed * 14 + lineIdx) * 0.22 + jitter;
              arr[j * 3 + 2] = Math.sin(t) * r;
            }
            posAttr.needsUpdate = true;
            line.rotation.y += dt * 2.8;
          });
        } else {
          stage.materials.arcMat.opacity = 0;
        }

        // Orbiting 3D Participant Name Ring
        stage.nameAnchorGroup.rotation.y += dt * 0.28 * speedMultSmooth;
        stage.nameAnchorGroup.rotation.x = Math.sin(elapsed * 0.35) * 0.14;

        // Mode 2: 命运转盘
        const targetWheelSpeed =
          curPhase === 'charging'
            ? 1.6 + (curCharge / 0.35) * 6.0
            : curPhase === 'drawing'
            ? isSuspenseLock
              ? 2.0 + lockFactor * 11.5
              : 7.6 + ((curCharge - 0.35) / 0.49) * 6.4
            : curPhase === 'climax'
            ? 3.2
            : 0.45;
        turntableSpeedSmooth = THREE.MathUtils.damp(turntableSpeedSmooth, targetWheelSpeed, 4.5, dt);
        stage.turntableGroup.rotation.y += dt * turntableSpeedSmooth;

        const chaseIdx = Math.floor(elapsed * (curPhase === 'drawing' ? 18 : 6)) % stage.turntableBeacons.length;
        stage.turntableBeacons.forEach((b, idx) => {
          const mat = b.material as THREE.MeshStandardMaterial;
          const lit = idx === chaseIdx || (idx + 6) % 12 === chaseIdx;
          mat.emissiveIntensity = lit ? 3.8 : 0.85;
        });

        // Mode 3: 惊喜盲盒
        stage.blindboxModeGroup.rotation.y += dt * 0.42 * speedMultSmooth;
        stage.blindboxCubes.forEach((box, idx) => {
          box.rotation.x += dt * 0.75 * (1 + chargeSmooth * 1.5);
          box.rotation.y += dt * 0.9 * (1 + chargeSmooth * 1.5);
          box.position.y = Math.sin(elapsed * 2.1 + idx * 0.9) * 0.42;
        });

        // Core Golden Aura Halo + Trophy Unfold on Reveal
        const isRevealed = curPhase === 'revealed' || curPhase === 'climax';
        const targetTrophyScale = isRevealed ? 1.55 : 0.01;
        const targetHeroScale = isRevealed ? 0.01 : 1.0 + chargeSmooth * 0.08;

        trophyScaleSmooth = THREE.MathUtils.damp(trophyScaleSmooth, targetTrophyScale, 6.2, dt);
        heroScaleSmooth = THREE.MathUtils.damp(heroScaleSmooth, targetHeroScale, 7.0, dt);

        stage.trophyGroup.visible = trophyScaleSmooth > 0.05;
        stage.trophyGroup.scale.setScalar(trophyScaleSmooth);
        stage.trophyGroup.rotation.y = elapsed * 1.15;
        stage.trophyGroup.position.y = Math.sin(elapsed * 1.8) * 0.1;

        stage.sphereModeGroup.scale.setScalar(heroScaleSmooth);
        stage.wheelModeGroup.scale.setScalar(heroScaleSmooth);
        stage.blindboxModeGroup.scale.setScalar(heroScaleSmooth);

        const haloSize = 6.4 + chargeSmooth * 3.0 + (isRevealed ? 2.2 : 0);
        stage.haloSprite.scale.set(haloSize, haloSize, 1);
        (stage.haloSprite.material as THREE.SpriteMaterial).opacity =
          0.22 + chargeSmooth * 0.32 + (isRevealed ? 0.16 : 0);

        coreLight.intensity = THREE.MathUtils.damp(
          coreLight.intensity,
          curPhase === 'drawing' ? 14.0 : curPhase === 'charging' ? 6.0 + curCharge * 7.0 : isRevealed ? 10.5 : 4.5,
          5.0,
          dt
        );

        particles.update(dt, elapsed, curPhase, curCharge);

        // Camera Push-in Choreography centered on (0,0,0)
        const targetFov =
          curPhase === 'drawing' ? 52 : curPhase === 'charging' ? 46 + curCharge * 3 : 46;
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.2, dt);
          camera.updateProjectionMatrix();
        }

        if (curPhase === 'charging') {
          const p = curCharge / 0.35;
          _targetPos.set(Math.sin(elapsed * 0.45) * 0.9, 0.45 - p * 0.25, 9.6 - p * 2.0);
          _targetLook.set(0, 0, 0);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 3.0, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 3.0, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 3.0, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 3.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 3.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 3.5, dt);
        } else if (curPhase === 'drawing') {
          const angle = Math.sin(elapsed * 0.85) * 0.4;
          _targetPos.set(Math.sin(angle) * 7.2, 0.35 + Math.cos(elapsed * 0.7) * 0.35, Math.cos(angle) * 7.2);
          _targetLook.set(0, 0, 0);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 3.6, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 3.6, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 3.6, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 4.0, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 4.0, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 4.0, dt);
        } else if (curPhase === 'climax' || curPhase === 'revealed') {
          _targetPos.set(0, 0.55, 10.2);
          _targetLook.set(0, 0, 0);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 3.2, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 3.2, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 3.2, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 3.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 3.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 3.5, dt);
        } else if (stateRef.current.resetRequested) {
          _targetPos.set(...REST_CAMERA_POS);
          _targetLook.set(...REST_CAMERA_LOOK);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 5.0, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 5.0, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 5.0, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 5.0, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 5.0, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 5.0, dt);
          if (camera.position.distanceTo(_targetPos) < 0.05) {
            stateRef.current.resetRequested = false;
          }
        }

        controls.update();

        // Update 3D-projected floating participant name tags in Sphere mode
        const showTags = curMode === 'sphere' && !isRevealed && heroScaleSmooth > 0.2;
        const vw = stateRef.current.viewportWidth;
        const vh = stateRef.current.viewportHeight;

        if (showTags) {
          camera.updateMatrixWorld();
          stage.root.updateMatrixWorld();

          if (brandRef.current) {
            _projVec.set(0, 0, 0).project(camera);
            const bx = (_projVec.x * 0.5 + 0.5) * vw;
            const by = (-_projVec.y * 0.5 + 0.5) * vh;
            brandRef.current.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0) translate(-50%, -50%)`;
          }

          for (let i = 0; i < stage.nameAnchors.length; i++) {
            const el = nameTagRefs.current[i];
            if (!el) continue;
            stage.nameAnchors[i].getWorldPosition(_projVec);
            _projVec.project(camera);

            // Check if behind camera
            if (_projVec.z > 1) {
              el.style.opacity = '0';
              continue;
            }

            const sx = (_projVec.x * 0.5 + 0.5) * vw;
            const sy = (-_projVec.y * 0.5 + 0.5) * vh;
            // Normalized depth factor (~0.75..0.95 -> front vs back)
            const frontness = THREE.MathUtils.clamp((0.915 - _projVec.z) / 0.14, 0, 1);
            const scale = 0.82 + frontness * 0.26;

            el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
            el.style.opacity = '1';
            el.style.zIndex = frontness > 0.45 ? '14' : '4';
          }
        } else {
          for (let i = 0; i < stage.nameAnchors.length; i++) {
            const el = nameTagRefs.current[i];
            if (el) el.style.opacity = '0';
          }
        }

        if (composer && !isSoftwareGl) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }

      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        controls.dispose();
        stage.dispose();
        particles.dispose();
        envRT.dispose();
        composer?.dispose();
        renderer.dispose();
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    return (
      <div className="relative w-full h-full overflow-hidden">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* 3D Orbiting Participant Name Badges (Projected at 60fps via refs, zero backdrop-blur) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {orbitingNames.map((person, idx) => {
            const isHighlighted =
              rollingCandidate &&
              rollingCandidate.id === person.id &&
              (phase === 'charging' || phase === 'drawing');
            const sizeClass =
              person.name.length >= 4
                ? 'text-xs sm:text-sm'
                : 'text-[13px] sm:text-[15px]';
            const textColor = isHighlighted
              ? '#FFFBEB'
              : nameColors[idx] ?? '#FDE047';

            return (
              <div
                key={`${person.id}-${idx}`}
                ref={(el) => {
                  nameTagRefs.current[idx] = el;
                }}
                className="absolute top-0 left-0 flex items-center justify-center select-none pointer-events-none"
                style={{
                  opacity: 0,
                }}
              >
                <span
                  className={`relative z-10 font-display font-extrabold text-center leading-tight whitespace-nowrap px-1 transition-transform duration-150 ${sizeClass} ${
                    isHighlighted ? 'scale-125' : ''
                  }`}
                  style={{
                    color: textColor,
                    textShadow: '0 1px 2px rgba(0, 0, 0, 0.35)',
                  }}
                >
                  {person.name}
                </span>
              </div>
            );
          })}

          {/* Centered Brand Name inside Energy Crystal Orb (Stationary glyphs with internal fluid flow) */}
          {brandName.trim().length > 0 && (
            <div
              ref={brandRef}
              className={`absolute top-0 left-0 z-10 pointer-events-none select-none transition-opacity duration-300 ${
                drawMode === 'sphere' && phase === 'idle' ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                transform: 'translate3d(50vw, 50vh, 0) translate(-50%, -50%)',
              }}
            >
              <span
                className="block font-display text-lg sm:text-2xl font-black tracking-normal whitespace-nowrap animate-brand-fluid"
                style={{
                  backgroundImage: BRAND_FLUID_GRADIENTS[themeId],
                }}
              >
                {brandName.trim()}
              </span>
            </div>
          )}
        </div>

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1A0206]/90 text-white z-40">
            <div className="text-center px-6 py-4 rounded-xl border border-white/15 bg-black/60">
              <p className="font-display text-lg font-semibold">3D 渲染上下文正在恢复中…</p>
              <p className="text-sm text-white/70 mt-1">请稍候，场景将自动重新加载。</p>
            </div>
          </div>
        )}
      </div>
    );
  }
);

LotteryCanvas.displayName = 'LotteryCanvas';
