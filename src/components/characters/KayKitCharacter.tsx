import React, { useRef, useMemo, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';
import { CHARACTER_MODELS, WALK_ANIMS, type AnimState } from '../../constants/characters';

export const KayKitCharacter = ({
  scale = 0.6, timeOfDay, role, houseState
}: {
  scale?: number, timeOfDay: number, role: 'cook' | 'farm' | 'patrol', houseState: React.MutableRefObject<{ inside: number, nearDoor: number }>
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const wasNearDoor = useRef(false);
  const wasInside = useRef(false);

  // State for character logic
  const [pos, setPos] = useState(new THREE.Vector3(0, 0, 0));
  const [target, setTarget] = useState(new THREE.Vector3(0, 0, 0));
  const [actionTimer, setActionTimer] = useState(0);

  // Animation state machine
  const [animState, setAnimState] = useState<AnimState>('idle');
  const prevAnimState = useRef<AnimState>('idle');
  const idleTimer = useRef(0);
  const hasPlayedArrival = useRef(false);

  // Load KayKit model and animations
  const modelUrl = CHARACTER_MODELS[role];
  const { scene, animations } = useGLTF(modelUrl);
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { actions } = useAnimations(animations, groupRef);

  // Enable shadows on the model
  useEffect(() => {
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
  }, [clone]);

  // Define key locations
  const locations = useMemo(() => ({
    houseInside: new THREE.Vector3(-5, 0, -5),
    houseDoor: new THREE.Vector3(-5, 0, -2.5),
    campfire: new THREE.Vector3(3, 0, 3),
    farm: new THREE.Vector3(6, 0, -4),
    forest: new THREE.Vector3(-6, 0, 6),
    patrolPoints: [
      new THREE.Vector3(18, 0, 0),
      new THREE.Vector3(0, 0, 18),
      new THREE.Vector3(-18, 0, 0),
      new THREE.Vector3(0, 0, -18),
      new THREE.Vector3(-16, 0, -5),   // Cottage area
      new THREE.Vector3(-12, 0, 3),    // Pond area
      new THREE.Vector3(-8, 0, 6),     // New campfire
    ]
  }), []);

  // Animation state machine - handles transitions between all states
  useEffect(() => {
    if (!actions) return;
    const prev = prevAnimState.current;
    if (prev === animState) return;

    // Map animation states to KayKit animation clip names
    const animMap: Record<AnimState, string> = {
      idle: 'Idle',
      walking: WALK_ANIMS[role],
      sitting: 'Sit_Floor_Idle',
      interact: 'Interact',
      use_item: 'Use_Item',
      cheer: 'Cheer',
    };

    const prevClipName = animMap[prev];
    const nextClipName = animMap[animState];
    const prevAction = actions[prevClipName];
    const nextAction = actions[nextClipName];

    // For one-shot animations (interact, use_item, cheer), don't loop
    const oneShot = ['interact', 'use_item', 'cheer'].includes(animState);

    if (nextAction) {
      nextAction.reset().fadeIn(0.3).play();
      if (oneShot) {
        nextAction.clampWhenFinished = true;
        nextAction.setLoop(THREE.LoopOnce, 1);
      } else {
        nextAction.setLoop(THREE.LoopRepeat, Infinity);
      }
    }
    if (prevAction) {
      prevAction.fadeOut(0.3);
    }

    prevAnimState.current = animState;
  }, [animState, actions, role]);

  // Handle one-shot animation completion -> return to idle or sitting
  useEffect(() => {
    if (!actions) return;
    const oneShotAnims = ['Interact', 'Use_Item', 'Cheer'];
    const handlers: Array<() => void> = [];

    oneShotAnims.forEach(name => {
      const action = actions[name];
      if (action) {
        const mixer = action.getMixer();
        const handler = (e: { action: THREE.AnimationAction }) => {
          if (e.action === action) {
            setAnimState('idle');
          }
        };
        mixer.addEventListener('finished', handler);
        handlers.push(() => mixer.removeEventListener('finished', handler));
      }
    });

    return () => handlers.forEach(h => h());
  }, [actions]);

  // Logic update loop
  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // 1. Determine Target based on Time and Role
    if (timeOfDay >= 18 && timeOfDay < 21) {
      // Evening: Everyone gathers around campfire
      if (role === 'cook') setTarget(new THREE.Vector3(locations.campfire.x - 1.8, 0, locations.campfire.z + 0.8));
      else if (role === 'farm') setTarget(new THREE.Vector3(locations.campfire.x + 1.8, 0, locations.campfire.z + 0.8));
      else setTarget(new THREE.Vector3(locations.campfire.x, 0, locations.campfire.z - 1.8));
    } else if (timeOfDay >= 21 || timeOfDay < 6) {
      // Late night: Cook and Farm go to house, Patrol stays at campfire
      if (role === 'patrol') {
        setTarget(new THREE.Vector3(locations.campfire.x, 0, locations.campfire.z - 1.8));
      } else {
        setTarget(locations.houseInside);
      }
    } else {
      // Day time: Perform tasks
      setActionTimer(prev => prev - delta);
      if (actionTimer <= 0) {
        if (role === 'cook') {
          setTarget(Math.random() > 0.5 ? locations.houseInside : locations.campfire);
          setActionTimer(5 + Math.random() * 5);
        } else if (role === 'farm') {
          setTarget(Math.random() > 0.5 ? locations.farm : locations.forest);
          setActionTimer(8 + Math.random() * 5);
        } else if (role === 'patrol') {
          const nextPoint = locations.patrolPoints[Math.floor(Math.random() * locations.patrolPoints.length)];
          setTarget(nextPoint);
          setActionTimer(2 + Math.random() * 3);
        }
        hasPlayedArrival.current = false;
      }
    }

    // 2. Waypoint Logic
    let actualTarget = target.clone();
    const currentPos = groupRef.current.position;
    const isInsideHouse = currentPos.z < -3.5 && currentPos.x < -3.0;
    const isTargetInside = target.equals(locations.houseInside);

    if (isInsideHouse && !isTargetInside && currentPos.distanceTo(locations.houseDoor) > 0.8) {
      actualTarget = locations.houseDoor.clone();
    } else if (!isInsideHouse && isTargetInside && currentPos.distanceTo(locations.houseDoor) > 0.8) {
      actualTarget = locations.houseDoor.clone();
    }

    actualTarget.y = currentPos.y;
    const distance = currentPos.distanceTo(actualTarget);

    // Door state updates
    const isNearDoor = currentPos.distanceTo(locations.houseDoor) < 1.5;
    if (isNearDoor && !wasNearDoor.current) { houseState.current.nearDoor++; wasNearDoor.current = true; }
    if (!isNearDoor && wasNearDoor.current) { houseState.current.nearDoor--; wasNearDoor.current = false; }

    const isInside = currentPos.distanceTo(locations.houseInside) < 1.0;
    if (isInside && !wasInside.current) { houseState.current.inside++; wasInside.current = true; }
    if (!isInside && wasInside.current) { houseState.current.inside--; wasInside.current = false; }

    // Determine if near campfire
    const nearCampfire = currentPos.distanceTo(locations.campfire) < 3.5;
    const isEvening = timeOfDay >= 18 && timeOfDay < 21;
    const isLateNight = timeOfDay >= 21 || timeOfDay < 6;

    // Movement & Animation State
    if (distance > 0.1) {
      setAnimState('walking');
      hasPlayedArrival.current = false;
      idleTimer.current = 0;
      const speed = 2.0 * delta;

      const dir = new THREE.Vector3().subVectors(actualTarget, currentPos).normalize();
      currentPos.add(dir.multiplyScalar(speed));

      const targetAngle = Math.atan2(dir.x, dir.z);
      let diff = targetAngle - groupRef.current.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      groupRef.current.rotation.y += diff * 0.1;

      groupRef.current.visible = true;
    } else {
      // Arrived at destination
      if (isTargetInside && actualTarget.equals(locations.houseInside)) {
        groupRef.current.visible = false;
        setAnimState('idle');
      } else {
        groupRef.current.visible = true;

        // Face campfire when gathered in evening/night
        if ((isEvening || (isLateNight && role === 'patrol')) && nearCampfire) {
          const dirToFire = new THREE.Vector3().subVectors(locations.campfire, currentPos).normalize();
          const targetAngle = Math.atan2(dirToFire.x, dirToFire.z);
          let diff = targetAngle - groupRef.current.rotation.y;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          groupRef.current.rotation.y += diff * 0.1;
        }

        // Contextual idle animations
        if (!hasPlayedArrival.current) {
          hasPlayedArrival.current = true;
          idleTimer.current = 0;

          // Sit by campfire in the evening
          if (nearCampfire && (isEvening || isLateNight)) {
            setAnimState('sitting');
          } else if (role === 'cook' && !isTargetInside) {
            // Cook does interact at campfire during day
            setAnimState('interact');
          } else if (role === 'farm') {
            // Farmer uses item at farm/forest
            setAnimState('use_item');
          } else if (role === 'patrol') {
            setAnimState('idle');
          } else {
            setAnimState('idle');
          }
        }

        // Periodic ambient actions while idle
        idleTimer.current += delta;
        if (idleTimer.current > 4 + Math.random() * 3) {
          idleTimer.current = 0;
          if (animState === 'idle' || animState === 'sitting') {
            // Occasionally do something while waiting
            if (role === 'patrol' && Math.random() < 0.3) {
              setAnimState('cheer');
            } else if (role === 'cook' && !nearCampfire && Math.random() < 0.4) {
              setAnimState('interact');
            }
          }
        }
      }
    }
  });

  return (
    <group ref={groupRef} position={pos} scale={scale}>
      <primitive object={clone} />
    </group>
  );
};

useGLTF.preload(CHARACTER_MODELS.cook);
useGLTF.preload(CHARACTER_MODELS.farm);
useGLTF.preload(CHARACTER_MODELS.patrol);
