import React, { useRef, useEffect, useMemo, Suspense, Component, ReactNode } from 'react';
import { useGLTF, useAnimations } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { SkeletonUtils } from 'three-stdlib';
import * as THREE from 'three';
import { getGroundY } from '../../utils/physics';
import { CharacterController } from '../../utils/CharacterController';

const XBOT_URL = 'https://threejs.org/examples/models/gltf/Xbot.glb';

// Campfire position — must match Scene.tsx
const FIRE_POS = new THREE.Vector3(2, 0.075, 6);
// Sitting spot: slightly offset from fire, facing it
const SIT_POS  = new THREE.Vector3(0.2, -0.75, 7.5);

// 彻底清洗后的安全巡逻路点，确保没有任何点陷入了障碍物禁区（特别是房屋）
const PATROL_PTS = [
  new THREE.Vector3( 2,  0,   4),  // 房子前方安全区
  new THREE.Vector3( 9,  0,  -1),  // 房屋右后方
  new THREE.Vector3(11,  0,   4),  // 岛屿右侧空地
  new THREE.Vector3( 8,  0,  10),  // 右前台地，避开池塘(16, 10)
  new THREE.Vector3( 5,  0,  13),  // 中前
  new THREE.Vector3(-1,  0,  10),  // 左前，避开房子(-4, 0)
];

type BotState = 'patrol' | 'sit';

const XBotLoader = ({ position, scale, timeOfDay, islandMesh, currentPosRef }: {
  position: [number, number, number];
  scale: number;
  timeOfDay: number;
  islandMesh?: React.RefObject<THREE.Mesh>;
  currentPosRef?: React.MutableRefObject<THREE.Vector3>;
}) => {
  const groupRef  = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(XBOT_URL);
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { actions } = useAnimations(animations, groupRef);

  const botState      = useRef<BotState>('patrol');
  const targetIdx     = useRef(0);
  const prevState     = useRef<BotState | null>(null);
  const animState     = useRef<string | null>(null);
  const scaleVec      = useRef(new THREE.Vector3(scale, scale, scale));
  
  // Initialize unified physics controller
  const controller = useRef<CharacterController | null>(null);
  if (!controller.current) {
    controller.current = new CharacterController(new THREE.Vector3(...position));
  }

  useEffect(() => {
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          metalness: 0.0,
          roughness: 0.55,
          flatShading: true,
        });
      }
    });
  }, [clone]);

  const playAnim = (name: string, loop = true) => {
    if (!actions) return;
    Object.values(actions).forEach(a => a?.fadeOut(0.3));
    const walkFallback = name === 'walk'
      ? (actions['walk'] ?? actions['Walk'] ?? actions['run'] ?? actions['Run'])
      : null;
    const a = walkFallback ?? actions[name] ?? Object.values(actions)[0];
    if (!a) return;
    a.reset().fadeIn(0.3).play();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    
    // Scale animation speed to match world velocity (walkSpeed is 0.85/sec)
    if (name === 'walk' || walkFallback) {
      a.setEffectiveTimeScale(0.9);
    } else {
      a.setEffectiveTimeScale(1.0);
    }
  };

  useFrame((_, delta) => {
    if (!groupRef.current) return;

    // Limit delta to avoid huge physics steps
    const dt = Math.min(delta, 0.1);
    const groundMesh = islandMesh?.current ?? null;

    const isNight = timeOfDay >= 19 || timeOfDay < 6;
    const nextState: BotState = isNight ? 'sit' : 'patrol';

    // ── 1. 状态机与动画意图 ──
    if (nextState !== prevState.current) {
      botState.current = nextState;
      prevState.current = nextState;
      // When sitting, we instantly play idle. For patrol, we'll let physics decide.
      if (nextState === 'sit') {
        playAnim('idle');
      }
    }

    // ── 2. 休息逻辑 ──
    if (botState.current === 'sit') {
      const ground = getGroundY(SIT_POS.x, SIT_POS.z, groundMesh);
      const sitTarget = new THREE.Vector3(SIT_POS.x, ground.y - 0.75, SIT_POS.z);
      
      controller.current.position.lerp(sitTarget, dt * 2.0);
      groupRef.current.position.copy(controller.current.position);
      if (currentPosRef) currentPosRef.current.copy(controller.current.position);

      scaleVec.current.y = THREE.MathUtils.lerp(scaleVec.current.y, scale * 0.7, dt * 2.0);
      scaleVec.current.x = scale;
      scaleVec.current.z = scale;
      groupRef.current.scale.copy(scaleVec.current);

      groupRef.current.rotation.y = controller.current.getRotation(
        groupRef.current.rotation.y, 
        dt, 
        FIRE_POS
      );
      return;
    }

    // ── 3. 巡逻逻辑与势场避障 ──
    scaleVec.current.lerp(new THREE.Vector3(scale, scale, scale), dt * 2.0);
    groupRef.current.scale.copy(scaleVec.current);

    const target = PATROL_PTS[targetIdx.current];
    const walkSpeed = 0.5; // XBot 步行目标速度
    
    // DECOUPLED ARCHITECTURE: Calculate physics and actual outcomes
    // XBot uses snapToGround = true for absolute constraint, but let's try smooth (false) 
    // to match Fox, unless snap is strictly needed to avoid void abyss.
    const nav = controller.current.update(
      dt,
      target,
      walkSpeed,
      0.4, // stop distance
      groundMesh,
      true // snapToGround
    );

    // ── 4. 逻辑处理与动画派发 ──
    if (nav.reached) {
      targetIdx.current = (targetIdx.current + 1) % PATROL_PTS.length;
    } else if (controller.current.stuckTimer > 4.0) {
      // 卡死自愈（Stuck Recovery）: 强制跳过路点
      targetIdx.current = (targetIdx.current + 1) % PATROL_PTS.length;
      controller.current.stuckTimer = 0;
    }

    // ANIMATION RESOLUTION based on physical displacement
    const targetAnim = nav.actualSpeed > 0.1 ? 'walk' : 'idle';
    if (targetAnim !== animState.current) {
        animState.current = targetAnim;
        playAnim(targetAnim);
    }

    groupRef.current.position.copy(controller.current.position);
    if (currentPosRef) currentPosRef.current.copy(controller.current.position);

    // 平滑转向逻辑
    groupRef.current.rotation.y = controller.current.getRotation(
        groupRef.current.rotation.y, 
        dt
    );
  });

  return (
    <group ref={groupRef} position={position}>
      <primitive object={clone} />
    </group>
  );
};

class XBotErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export const XBotCharacter = ({ position = [10, 0, 5], scale = 1.0, timeOfDay = 12, islandMesh, currentPosRef }: {
  position?:  [number, number, number];
  scale?:     number;
  timeOfDay?: number;
  islandMesh?: React.RefObject<THREE.Mesh>;
  currentPosRef?: React.MutableRefObject<THREE.Vector3>;
}) => (
  <XBotErrorBoundary>
    <Suspense fallback={null}>
      <XBotLoader position={position as [number, number, number]} scale={scale} timeOfDay={timeOfDay} islandMesh={islandMesh} currentPosRef={currentPosRef} />
    </Suspense>
  </XBotErrorBoundary>
);

useGLTF.preload(XBOT_URL);
