import React, { useRef, useEffect, useMemo, Suspense, Component, ReactNode } from 'react';
import { useGLTF, useAnimations } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { SkeletonUtils } from 'three-stdlib';
import * as THREE from 'three';
import { getGroundY, calculateSteering, isPositionSafe } from '../../utils/physics';

const FOX_URL = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Fox/glTF-Binary/Fox.glb';

// Zero-allocation pre-allocated vectors for math operations
const _moveDir = new THREE.Vector3();
const _faceDir = new THREE.Vector3();
const _exploreTarget = new THREE.Vector3();

const FOX_FIRE_POS = new THREE.Vector3(14.5, 0, 10.5);
const FIRE_POS = new THREE.Vector3(15, 0, 12);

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
  const behaviorState = useRef<FoxBehaviorState>('Follow');
  const currentPos    = useRef(new THREE.Vector3(...position));
  const prevState     = useRef<string | null>(null);
  
  // Timers and targets
  const exploreTimer  = useRef(0);
  const exploreTarget = useRef(new THREE.Vector3());
  const idleTimer     = useRef(0);
  const stuckTimer    = useRef(0);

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
    a.reset().fadeIn(0.3).play();
  };

  useFrame((_, delta) => {
    if (!groupRef.current) return;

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
        exploreTimer.current -= delta;
        if (exploreTimer.current <= 0 && targetPosRef && targetPosRef.current) {
          // Time to explore! Pick a random point 5-8 meters around XBot
          let foundSafe = false;
          for (let i = 0; i < 5; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 5.0 + Math.random() * 3.0;
            const tx = targetPosRef.current.x + Math.cos(angle) * dist;
            const tz = targetPosRef.current.z + Math.sin(angle) * dist;
            if (isPositionSafe(tx, tz, groundMesh)) {
              exploreTarget.current.set(tx, 0, tz);
              foundSafe = true;
              break;
            }
          }

          if (foundSafe) {
            behaviorState.current = 'Explore';
            idleTimer.current = 2.0 + Math.random() * 3.0; // Idle duration at explore target
            stuckTimer.current = 0;
          } else {
            // Retry later if no safe spot found
            exploreTimer.current = 2.0; 
          }
        }
      } else if (behaviorState.current === 'Explore') {
        // Handled in execution phase
      }
    }

    // 2. Behavior Execution
    let activeTarget: THREE.Vector3 | null = null;
    let preferredDistance = 0.0;
    
    if (behaviorState.current === 'Campfire') {
      activeTarget = FOX_FIRE_POS;
      preferredDistance = 0.5; // very close to assigned spot
    } else if (behaviorState.current === 'Explore') {
      activeTarget = exploreTarget.current;
      preferredDistance = 0.5;
    } else if (behaviorState.current === 'Follow') {
      activeTarget = targetPosRef?.current ?? null;
      preferredDistance = 2.5 + Math.sin(exploreTimer.current) * 0.5; // loose distance 2~3m
    }

    if (activeTarget) {
      const dist = currentPos.current.distanceTo(activeTarget);

      // Explore mode logic: stay and survey if reached target
      if (behaviorState.current === 'Explore' && dist <= preferredDistance) {
        nextAnim = 'Survey';
        idleTimer.current -= delta;
        if (idleTimer.current <= 0) {
          behaviorState.current = 'Follow';
          exploreTimer.current = 10.0 + Math.random() * 10.0; // Next explore in 10-20s
        }
      } 
      // Campfire mode logic: face fire if reached spot
      else if (behaviorState.current === 'Campfire' && dist <= preferredDistance) {
        nextAnim = 'Survey';
        _faceDir.subVectors(FIRE_POS, currentPos.current);
        if (_faceDir.lengthSq() > 0.01) {
          const currentRot = groupRef.current.rotation.y;
          const targetRot = Math.atan2(_faceDir.x, _faceDir.z);
          let diff = targetRot - currentRot;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          groupRef.current.rotation.y += diff * 0.05;
        }
      }
      // General movement logic
      else {
        if (dist > preferredDistance + 2.5) nextAnim = 'Run';
        else if (dist > preferredDistance) nextAnim = 'Walk';
        else nextAnim = 'Survey';

        if (nextAnim === 'Walk' || nextAnim === 'Run') {
          const baseSpeed = nextAnim === 'Run' ? 2.0 * delta : 0.8 * delta;
          
          const inDangerZone = calculateSteering(
            currentPos.current,
            activeTarget,
            _moveDir,
            baseSpeed,
            groundMesh
          );

          if (inDangerZone) {
            stuckTimer.current += delta;
            if (stuckTimer.current > 3.0) {
              // Pet Stuck Recovery Mechanism
              if (behaviorState.current === 'Explore') {
                behaviorState.current = 'Follow'; // Give up exploring
                exploreTimer.current = 10.0;
              } else if (behaviorState.current === 'Follow') {
                // Teleport near master
                const tpx = activeTarget.x + (Math.random() - 0.5) * 3.0;
                const tpz = activeTarget.z + (Math.random() - 0.5) * 3.0;
                const tGround = getGroundY(tpx, tpz, groundMesh);
                if (tGround.hit) {
                  currentPos.current.set(tpx, tGround.y, tpz);
                }
              }
              stuckTimer.current = 0;
            }
          } else {
            stuckTimer.current = 0;
          }

          currentPos.current.addScaledVector(_moveDir, Math.min(baseSpeed, dist - preferredDistance));
          
          // Ground snapping using centralized physics service
          const ground = getGroundY(currentPos.current.x, currentPos.current.z, groundMesh);
          if (ground.hit) currentPos.current.y = ground.y;
          groupRef.current.position.copy(currentPos.current);

          // Smoothly rotate towards movement direction
          const currentRot = groupRef.current.rotation.y;
          const targetRot = Math.atan2(_moveDir.x, _moveDir.z);
          let diff = targetRot - currentRot;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          groupRef.current.rotation.y += diff * 0.1;
        } else {
          // Stand still and face the target
          _faceDir.subVectors(activeTarget, currentPos.current);
          if (_faceDir.lengthSq() > 0.01) {
            const currentRot = groupRef.current.rotation.y;
            const targetRot = Math.atan2(_faceDir.x, _faceDir.z);
            let diff = targetRot - currentRot;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            groupRef.current.rotation.y += diff * 0.1;
          }
        }
      }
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