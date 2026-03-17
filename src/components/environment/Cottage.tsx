import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const Cottage = ({
  position = [-16, 0, -5] as [number, number, number],
  scale = 0.8,
  season,
  timeOfDay,
}: {
  position?: [number, number, number];
  scale?: number;
  season: string;
  timeOfDay: number;
}) => {
  const windowMatRef1 = useRef<THREE.MeshStandardMaterial>(null);
  const windowMatRef2 = useRef<THREE.MeshStandardMaterial>(null);

  // Window glow at night
  const isNight = timeOfDay >= 19 || timeOfDay < 6;

  useFrame((_, delta) => {
    const targetEmissive = isNight ? 0.8 : 0;
    if (windowMatRef1.current) {
      windowMatRef1.current.emissiveIntensity = THREE.MathUtils.lerp(
        windowMatRef1.current.emissiveIntensity, targetEmissive, delta * 2
      );
    }
    if (windowMatRef2.current) {
      windowMatRef2.current.emissiveIntensity = THREE.MathUtils.lerp(
        windowMatRef2.current.emissiveIntensity, targetEmissive, delta * 2
      );
    }
  });

  const wallColor = season === 'winter' ? '#8d7b6b' : '#8d6e63';
  const roofColor = season === 'winter' ? '#eceff1' : '#6d4c41';
  const windowColor = season === 'winter' ? '#e0f7fa' : '#81d4fa';

  return (
    <group position={position} scale={scale}>
      {/* Main cabin body */}
      <mesh castShadow receiveShadow position={[0, 1, 0]}>
        <boxGeometry args={[3, 2, 2.5]} />
        <meshStandardMaterial color={wallColor} flatShading />
      </mesh>

      {/* Roof */}
      <mesh castShadow receiveShadow position={[0, 2.6, 0]} rotation={[0, Math.PI / 4, 0]}>
        <cylinderGeometry args={[0, 2.8, 1.6, 4]} />
        <meshStandardMaterial color={roofColor} flatShading />
      </mesh>

      {/* Chimney */}
      <mesh castShadow receiveShadow position={[1.0, 2.2, -0.4]}>
        <boxGeometry args={[0.5, 2.2, 0.5]} />
        <meshStandardMaterial color="#4e342e" flatShading />
      </mesh>

      {/* Door (front face, +z direction) */}
      <mesh position={[0, 0.65, 1.26]}>
        <boxGeometry args={[0.6, 1.3, 0.05]} />
        <meshStandardMaterial color="#3e2723" flatShading />
      </mesh>

      {/* Door handle */}
      <mesh position={[0.2, 0.65, 1.3]}>
        <boxGeometry args={[0.06, 0.06, 0.06]} />
        <meshStandardMaterial color="#ffb300" flatShading />
      </mesh>

      {/* Window left */}
      <mesh position={[-0.8, 1.2, 1.26]}>
        <boxGeometry args={[0.5, 0.5, 0.06]} />
        <meshStandardMaterial
          ref={windowMatRef1}
          color={windowColor}
          emissive="#ff9800"
          emissiveIntensity={0}
          flatShading
        />
      </mesh>

      {/* Window right */}
      <mesh position={[0.8, 1.2, 1.26]}>
        <boxGeometry args={[0.5, 0.5, 0.06]} />
        <meshStandardMaterial
          ref={windowMatRef2}
          color={windowColor}
          emissive="#ff9800"
          emissiveIntensity={0}
          flatShading
        />
      </mesh>

      {/* Window glow light */}
      {isNight && (
        <pointLight position={[0, 1.2, 1.8]} color="#ffcc80" intensity={0.8} distance={5} />
      )}

      {/* Small step at door */}
      <mesh receiveShadow position={[0, 0.05, 1.6]}>
        <boxGeometry args={[1, 0.1, 0.4]} />
        <meshStandardMaterial color={season === 'winter' ? '#b0bec5' : '#9e9e9e'} flatShading />
      </mesh>
    </group>
  );
};
