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
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _bgColor = new THREE.Color();

const REST_CAMERA_POS: [number, number, number] = [0, 0.45, 9.6];
const REST_CAMERA_LOOK: [number, number, number] = [0, 0, 0];

const PARTICIPANT_BADGE_STYLES = [
  { bg: 'linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)', border: '#FCA5A5', glow: 'rgba(239, 68, 68, 0.55)' },
  { bg: 'linear-gradient(135deg, #F59E0B 0%, #B45309 100%)', border: '#FDE68A', glow: 'rgba(245, 158, 11, 0.55)' },
  { bg: 'linear-gradient(135deg, #EC4899 0%, #9D174D 100%)', border: '#F9A8D4', glow: 'rgba(236, 72, 153, 0.55)' },
  { bg: 'linear-gradient(135deg, #10B981 0%, #047857 100%)', border: '#6EE7B7', glow: 'rgba(16, 185, 129, 0.55)' },
  { bg: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)', border: '#93C5FD', glow: 'rgba(59, 130, 246, 0.55)' },
  { bg: 'linear-gradient(135deg, #8B5CF6 0%, #5B21B6 100%)', border: '#C4B5FD', glow: 'rgba(139, 92, 246, 0.55)' },
  { bg: 'linear-gradient(135deg, #F97316 0%, #C2410C 100%)', border: '#FDBA74', glow: 'rgba(249, 115, 22, 0.55)' },
  { bg: 'linear-gradient(135deg, #06B6D4 0%, #0E7490 100%)', border: '#67E8F9', glow: 'rgba(6, 182, 212, 0.55)' },
];

export const LotteryCanvas = forwardRef<LotteryCanvasHandle, LotteryCanvasProps>(
  ({ themeId, drawMode, phase, chargeProgress, candidates, rollingCandidate }, ref) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const nameTagRefs = useRef<(HTMLDivElement | null)[]>([]);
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

    const stateRef = useRef({
      themeId,
      drawMode,
      phase,
      chargeProgress,
      resetRequested: false,
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
      viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 720,
    });

    stateRef.current.themeId = themeId;
    stateRef.current.drawMode = drawMode;
    stateRef.current.phase = phase;
    stateRef.current.chargeProgress = chargeProgress;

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

      const particles = buildParticleSystems(initialTheme, maxAniso);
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
        bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.48, 0.56, 0.78);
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

        // Mode 1: Sphere + Wireframe Cage + Astrolabe Rings
        const tremor =
          curPhase === 'drawing'
            ? (Math.random() - 0.5) * (isSuspenseLock ? 0.075 : 0.04)
            : curPhase === 'charging'
            ? (Math.random() - 0.5) * 0.018 * curCharge
            : 0;
        const floatY = Math.sin(elapsed * 1.4) * 0.08;

        stage.sphereModeGroup.position.set(tremor, floatY, tremor);
        stage.sphereCageMesh.rotation.y += dt * 0.32 * speedMultSmooth;
        stage.sphereCageMesh.rotation.x = Math.sin(elapsed * 0.4) * 0.16;
        stage.sphereCoreMesh.rotation.y -= dt * 0.42 * speedMultSmooth;
        stage.sphereInnerHalo.rotation.z += dt * 0.5 * speedMultSmooth;

        stage.astrolabeOuter.rotation.y += dt * 0.45 * speedMultSmooth;
        stage.astrolabeOuter.rotation.z += dt * 0.18 * speedMultSmooth;
        stage.astrolabeMid.rotation.y -= dt * 0.62 * speedMultSmooth;
        stage.astrolabeMid.rotation.x += dt * 0.25 * speedMultSmooth;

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

        const haloSize = 9.2 + chargeSmooth * 4.5 + (isRevealed ? 3.0 : 0);
        stage.haloSprite.scale.set(haloSize, haloSize, 1);
        (stage.haloSprite.material as THREE.SpriteMaterial).opacity =
          0.45 + chargeSmooth * 0.45 + (isRevealed ? 0.2 : 0);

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
            const badgeStyle = PARTICIPANT_BADGE_STYLES[idx % PARTICIPANT_BADGE_STYLES.length];

            return (
              <div
                key={`${person.id}-${idx}`}
                ref={(el) => {
                  nameTagRefs.current[idx] = el;
                }}
                className="absolute top-0 left-0 px-4 py-1.5 rounded-full border text-xs sm:text-sm font-bold tracking-wide whitespace-nowrap select-none text-white"
                style={{
                  opacity: 0,
                  background: badgeStyle.bg,
                  borderColor: isHighlighted ? '#FEF08A' : badgeStyle.border,
                  boxShadow: isHighlighted
                    ? `0 0 24px #FDE047, 0 0 12px ${badgeStyle.glow}, inset 0 1px 0 rgba(255,255,255,0.45)`
                    : `0 6px 18px rgba(0, 0, 0, 0.5), 0 0 12px ${badgeStyle.glow}, inset 0 1px 0 rgba(255,255,255,0.32)`,
                }}
              >
                {person.name}
              </div>
            );
          })}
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
