import React, { useRef, useEffect, useMemo, Suspense, Component, ReactNode } from 'react';
import { useGLTF, useAnimations } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { SkeletonUtils } from 'three-stdlib';
import * as THREE from 'three';
import { getGroundY, calculateSteering } from '../../utils/physics';

const XBOT_URL = 'https://threejs.org/examples/models/gltf/Xbot.glb';

// Campfire position — must match Scene.tsx
const FIRE_POS = new THREE.Vector3(15, 0.075, 12);
// Sitting spot: slightly offset from fire, facing it
const SIT_POS  = new THREE.Vector3(13.2, -0.75, 13.5);

// 彻底清洗后的安全巡逻路点，确保没有任何点陷入了障碍物禁区（特别是房屋）
const PATROL_PTS = [
  new THREE.Vector3( 2,  0,   4),  // 房子前方安全区
  new THREE.Vector3( 9,  0,  -1),  // 房屋右后方
  new THREE.Vector3(11,  0,   4),  // 岛屿右侧空地
  new THREE.Vector3(13,  0,  10),  // 右前台地
  new THREE.Vector3( 5,  0,  13),  // 中前
  new THREE.Vector3(-1,  0,  10),  // 左前，避开湖泊(-6, 8)
];

type BotState = 'patrol' | 'sit';

// ── 性能优化：在渲染循环外预分配向量以防止 GC 抖动 (Zero-Allocation)
const _moveDir = new THREE.Vector3();
const _faceDir = new THREE.Vector3();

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
  const currentPos    = useRef(new THREE.Vector3(...position));
  const targetIdx     = useRef(0);
  const prevState     = useRef<BotState | null>(null);
  const scaleVec      = useRef(new THREE.Vector3(scale, scale, scale));
  const stuckTimer    = useRef(0);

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

    const groundMesh = islandMesh?.current ?? null;

    const isNight = timeOfDay >= 19 || timeOfDay < 6;
    const nextState: BotState = isNight ? 'sit' : 'patrol';

    // ── 1. 状态机与动画派发 ──
    if (nextState !== prevState.current) {
      botState.current = nextState;
      prevState.current = nextState;
      // 启用步行取代奔跑
      playAnim(nextState === 'sit' ? 'idle' : 'walk');
    }

    // ── 2. 休息逻辑 ──
    if (botState.current === 'sit') {
      const ground = getGroundY(SIT_POS.x, SIT_POS.z, groundMesh);
      const sitTarget = new THREE.Vector3(SIT_POS.x, ground.y - 0.75, SIT_POS.z);
      currentPos.current.lerp(sitTarget, delta * 2.0);
      groupRef.current.position.copy(currentPos.current);
      if (currentPosRef) currentPosRef.current.copy(currentPos.current);

      scaleVec.current.y = THREE.MathUtils.lerp(scaleVec.current.y, scale * 0.7, delta * 2.0);
      scaleVec.current.x = scale;
      scaleVec.current.z = scale;
      groupRef.current.scale.copy(scaleVec.current);

      _faceDir.subVectors(FIRE_POS, currentPos.current);
      if (_faceDir.lengthSq() > 0.01) {
        groupRef.current.rotation.y = Math.atan2(_faceDir.x, _faceDir.z);
      }
      return;
    }

    // ── 3. 巡逻逻辑与势场避障 ──
    scaleVec.current.lerp(new THREE.Vector3(scale, scale, scale), delta * 2.0);
    groupRef.current.scale.copy(scaleVec.current);

    const target = PATROL_PTS[targetIdx.current];
    const dist = currentPos.current.distanceTo(target);

    if (dist < 0.4) {
      targetIdx.current = (targetIdx.current + 1) % PATROL_PTS.length;
      stuckTimer.current = 0;
    } else {
      const walkSpeed = 0.5 * delta; // 降低步行速度，更加悠闲
      
      const inDangerZone = calculateSteering(
        currentPos.current, 
        target, 
        _moveDir, 
        walkSpeed,
        groundMesh
      );

      // 卡死自愈（Stuck Recovery）: 在阻力区或涉水区长久未能靠近目标，强制跳过路点
      if (inDangerZone) {
        stuckTimer.current += delta;
        if (stuckTimer.current > 4.0) {
          targetIdx.current = (targetIdx.current + 1) % PATROL_PTS.length;
          stuckTimer.current = 0;
        }
      } else {
        stuckTimer.current = 0;
      }

      currentPos.current.addScaledVector(_moveDir, Math.min(walkSpeed, dist));

      // ── 4. 强物理贴地约束（不使用Lerp平滑高度） ──
      const ground = getGroundY(currentPos.current.x, currentPos.current.z, groundMesh);
      if (!ground.hit) {
        // 如果前面是虚空深渊，回头
        targetIdx.current = (targetIdx.current + 1) % PATROL_PTS.length;
      } else {
        // 绝对贴地约束
        currentPos.current.y = ground.y;
      }

      groupRef.current.position.copy(currentPos.current);
      if (currentPosRef) currentPosRef.current.copy(currentPos.current);

      // 平滑转向逻辑
      const currentRot = groupRef.current.rotation.y;
      const targetRot = Math.atan2(_moveDir.x, _moveDir.z);
      // 处理 -PI 和 PI 的翻转跳跃问题
      let diff = targetRot - currentRot;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      groupRef.current.rotation.y += diff * 0.1;
    }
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
