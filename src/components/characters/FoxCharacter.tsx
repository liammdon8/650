import React, { useRef, useEffect, useMemo, Suspense, Component, ReactNode } from 'react';
import { useGLTF, useAnimations } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { SkeletonUtils } from 'three-stdlib';
import * as THREE from 'three';
import { getGroundY, isPositionSafe } from '../../utils/physics';
import { CharacterController } from '../../utils/CharacterController';

const FOX_URL = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Fox/glTF-Binary/Fox.glb';

const FOX_FIRE_POS = new THREE.Vector3(3.5, 0, 4.5);
const FIRE_POS = new THREE.Vector3(2, 0, 6);

// 狐狸的专属外围探索航点（避开死胡同和中心建筑）
const FOX_EXPLORE_WAYPOINTS = [
  new THREE.Vector3( 10,  0,  -8),  // 右后方外围
  new THREE.Vector3( -2,  0, -12),  // 房子后方外围
  new THREE.Vector3(-12,  0,  -4),  // 左侧森林外围
  new THREE.Vector3(  8,  0,  12),  // 前方空地外围
  new THREE.Vector3( 10,  0,   4),  // 湖泊左侧安全平原
];

type FoxBehaviorState = 'Follow' | 'Explore' | 'Campfire';

const FoxLoader = ({ position, scale, islandMesh, targetPosRef, timeOfDay }: {
  position: [number, number, number];
  scale: number;
  islandMesh?: React.RefObject<THREE.Mesh>;
  targetPosRef?: React.MutableRefObject<THREE.Vector3>;
  timeOfDay?: number;
}) => {
  const groupRef  = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(FOX_URL);
  
  // Clone scene so multiple foxes could theoretically exist without sharing materials improperly
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { actions } = useAnimations(animations, groupRef);

  const animState     = useRef<'Survey' | 'Walk' | 'Run'>('Survey');
  // 一开始即设置为 Explore，让狐狸先去外围跑动一圈
  const behaviorState = useRef<FoxBehaviorState>('Explore');
  const prevState     = useRef<string | null>(null);
  
  // Timers and targets
  const exploreTimer  = useRef(5.0); 
  const exploreMissionsLeft = useRef(2); // 初始跑动 2 个外围点
  const exploreTarget = useRef(FOX_EXPLORE_WAYPOINTS[Math.floor(Math.random() * FOX_EXPLORE_WAYPOINTS.length)].clone());
  const idleTimer     = useRef(2.0);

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
      }
    });
  }, [clone]);

  const playAnim = (name: string) => {
    if (!actions) return;
    Object.values(actions).forEach(a => a?.fadeOut(0.3));
    const a = actions[name];
    if (!a) return;
    
    // Scale animation speed to match world velocity smoothly
    a.reset().fadeIn(0.3).play();
    if (name === 'Walk') {
      a.setEffectiveTimeScale(0.8);
    } else if (name === 'Run') {
      a.setEffectiveTimeScale(1.2);
    } else {
      a.setEffectiveTimeScale(1.0);
    }
  };

  useFrame((_, delta) => {
    if (!groupRef.current) return;

    // Cap delta to prevent massive jumps when tab is inactive
    const dt = Math.min(delta, 0.1);

    const groundMesh = islandMesh?.current ?? null;
    let nextAnim: 'Survey' | 'Walk' | 'Run' = 'Survey';

    const isNight = timeOfDay !== undefined && (timeOfDay >= 19 || timeOfDay < 6);
    
    // 1. Behavior State Transition
    if (isNight) {
      behaviorState.current = 'Campfire';
    } else if (behaviorState.current === 'Campfire') {
      behaviorState.current = 'Follow';
    }

    // Explore / Follow transitions in Day mode
    if (!isNight) {
      if (behaviorState.current === 'Follow') {
        exploreTimer.current -= dt;
        if (exploreTimer.current <= 0 && targetPosRef && targetPosRef.current) {
          // 探索时间到，去外围随机安全点跑一圈
          exploreMissionsLeft.current = 1; // 日常单次探索
          const randPt = FOX_EXPLORE_WAYPOINTS[Math.floor(Math.random() * FOX_EXPLORE_WAYPOINTS.length)];
          exploreTarget.current.copy(randPt);
          behaviorState.current = 'Explore';
          idleTimer.current = 2.0 + Math.random() * 3.0; // 在目标点发呆的时间
          if (controller.current) controller.current.stuckTimer = 0;
        }
      }
    }

    // 2. Behavior Execution (Kinematic Update)
    let activeTarget: THREE.Vector3 | null = null;
    let preferredDistance = 0.0;
    let idleFaceTarget: THREE.Vector3 | null = null;
    let isIdling = false;
    
    if (behaviorState.current === 'Campfire') {
      activeTarget = FOX_FIRE_POS;
      preferredDistance = 0.5; // very close to assigned spot
      idleFaceTarget = FIRE_POS;
    } else if (behaviorState.current === 'Explore') {
      activeTarget = exploreTarget.current;
      preferredDistance = 1.0;
    } else if (behaviorState.current === 'Follow') {
      activeTarget = targetPosRef?.current ?? null;
      // Dynamic preferred distance based on state to avoid micro-adjustments
      preferredDistance = 3.0; 
      idleFaceTarget = activeTarget;
    }

    if (activeTarget && controller.current) {
      // Hysteresis threshold to prevent stuttering between Idle/Walk
      const stopDist = preferredDistance;
      const startDist = preferredDistance + 1.0;
      
      const isMovingState = animState.current === 'Walk' || animState.current === 'Run';
      // Calculate dist2D directly without relying on controller since we need it for intent
      const dist2D = Math.sqrt(
        Math.pow(controller.current.position.x - activeTarget.x, 2) + 
        Math.pow(controller.current.position.z - activeTarget.z, 2)
      );

      const shouldMoveIntent = isMovingState ? dist2D > stopDist : dist2D > startDist;

      if (behaviorState.current === 'Explore' && dist2D <= preferredDistance) {
        // 到达探索点，原地休息四处张望 (Survey)
        isIdling = true;
        idleTimer.current -= dt;
        if (idleTimer.current <= 0) {
          exploreMissionsLeft.current -= 1;
          if (exploreMissionsLeft.current > 0) {
            // 继续去下一个外围点
            const randPt = FOX_EXPLORE_WAYPOINTS[Math.floor(Math.random() * FOX_EXPLORE_WAYPOINTS.length)];
            exploreTarget.current.copy(randPt);
            idleTimer.current = 2.0 + Math.random() * 3.0;
          } else {
            // 探索结束，开心地跑回 XBot 身边
            behaviorState.current = 'Follow';
            exploreTimer.current = 15.0 + Math.random() * 10.0; // 下次探索倒计时 15-25 秒
          }
        }
      } else if (behaviorState.current === 'Campfire' && dist2D <= preferredDistance) {
        // Stand and face fire
        isIdling = true;
      }

      const targetSpeed = shouldMoveIntent && !isIdling ? (dist2D > preferredDistance + 4.0 ? 3.5 : 1.2) : 0;
      
      // DECOUPLED ARCHITECTURE: Calculate physics and actual outcomes
      const nav = controller.current.update(
        dt, 
        isIdling ? null : activeTarget, 
        targetSpeed, 
        stopDist, 
        groundMesh, 
        false
      );

      // ANIMATION RESOLUTION based on physical displacement
      if (nav.actualSpeed > 2.0) {
        nextAnim = 'Run';
      } else if (nav.actualSpeed > 0.2) {
        nextAnim = 'Walk';
      } else {
        nextAnim = 'Survey'; // Safely stand still if physically blocked!
      }

      // Stuck Recovery Mechanism
      if (controller.current.stuckTimer > 3.0) {
        if (behaviorState.current === 'Explore') {
          behaviorState.current = 'Follow'; // Give up exploring
          exploreTimer.current = 10.0;
        } else if (behaviorState.current === 'Follow') {
          // Teleport only if ridiculously far and completely stuck
          if (dist2D > 10.0) {
            const tpx = activeTarget.x + (Math.random() - 0.5) * 3.0;
            const tpz = activeTarget.z + (Math.random() - 0.5) * 3.0;
            const tGround = getGroundY(tpx, tpz, groundMesh);
            if (tGround.hit && tGround.y > -0.1) {
              controller.current.position.set(tpx, tGround.y, tpz);
            }
          }
        }
        controller.current.stuckTimer = 0;
      }

      // Smooth Rotation
      groupRef.current.rotation.y = controller.current.getRotation(
        groupRef.current.rotation.y, 
        dt, 
        idleFaceTarget
      );
      
      // Assign physical position
      groupRef.current.position.copy(controller.current.position);
    }

    if (nextAnim !== prevState.current) {
        animState.current = nextAnim;
        prevState.current = nextAnim;
        playAnim(nextAnim);
    }
  });

  return (
    <group ref={groupRef} position={position} scale={scale}>
      <primitive object={clone} />
    </group>
  );
};

class FoxErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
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

export const FoxCharacter = (props: any) => (
  <FoxErrorBoundary>
    <Suspense fallback={null}>
      <FoxLoader {...props} />
    </Suspense>
  </FoxErrorBoundary>
);

useGLTF.preload(FOX_URL);