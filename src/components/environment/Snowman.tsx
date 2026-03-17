import React from 'react';

export const Snowman = ({ season, position = [2, 0, -3] as [number, number, number] }: { season: string, position?: [number, number, number] }) => {
  if (season !== 'winter') return null;
  return (
    <group position={position} scale={1.5}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.4, 1]} />
        <meshStandardMaterial color="#ffffff" flatShading />
      </mesh>
      <mesh position={[0, 1, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.3, 1]} />
        <meshStandardMaterial color="#ffffff" flatShading />
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.2, 1]} />
        <meshStandardMaterial color="#ffffff" flatShading />
      </mesh>
      <mesh position={[-0.08, 1.45, 0.18]}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
        <meshStandardMaterial color="#000000" />
      </mesh>
      <mesh position={[0.08, 1.45, 0.18]}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
        <meshStandardMaterial color="#000000" />
      </mesh>
      <mesh position={[0, 1.38, 0.2]} rotation={[Math.PI/2, 0, 0]}>
        <coneGeometry args={[0.04, 0.2, 4]} />
        <meshStandardMaterial color="#ff9800" flatShading />
      </mesh>
    </group>
  );
};
