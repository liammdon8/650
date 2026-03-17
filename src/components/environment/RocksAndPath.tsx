import React, { useMemo } from 'react';

export const RocksAndPath = ({ season }: { season: string }) => {
  const rockColor = season === 'winter' ? '#cfd8dc' : '#9e9e9e';
  const r = useMemo(() => Array.from({length: 10}, () => Math.random() * Math.PI), []);

  return (
    <group>
      <group position={[-2, 0.025, -2]}>
        <mesh position={[1, 0, 1]} rotation={[0, r[0], 0]} receiveShadow>
          <boxGeometry args={[0.8, 0.05, 0.6]} />
          <meshStandardMaterial color={rockColor} flatShading />
        </mesh>
        <mesh position={[2.5, 0, 2]} rotation={[0, r[1], 0]} receiveShadow>
          <boxGeometry args={[0.6, 0.05, 0.8]} />
          <meshStandardMaterial color={rockColor} flatShading />
        </mesh>
        <mesh position={[4, 0, 3.5]} rotation={[0, r[2], 0]} receiveShadow>
          <boxGeometry args={[0.8, 0.05, 0.6]} />
          <meshStandardMaterial color={rockColor} flatShading />
        </mesh>
        <mesh position={[5.5, 0, 5]} rotation={[0, r[3], 0]} receiveShadow>
          <boxGeometry args={[0.7, 0.05, 0.7]} />
          <meshStandardMaterial color={rockColor} flatShading />
        </mesh>
      </group>
      <mesh castShadow receiveShadow position={[-6, 0.4, 4]} rotation={[0.1, r[4], 0.3]}>
        <dodecahedronGeometry args={[0.6, 0]} />
        <meshStandardMaterial color={rockColor} flatShading />
      </mesh>
      <mesh castShadow receiveShadow position={[-7, 0.2, 3]} rotation={[0.4, r[5], 0.1]}>
        <dodecahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial color={season === 'winter' ? '#b0bec5' : '#757575'} flatShading />
      </mesh>
      <mesh castShadow receiveShadow position={[6, 0.5, -4]} rotation={[0.2, r[6], 0]}>
        <dodecahedronGeometry args={[0.8, 0]} />
        <meshStandardMaterial color={season === 'winter' ? '#eceff1' : '#bdbdbd'} flatShading />
      </mesh>
      <mesh position={[6, 0.4, 1]} castShadow receiveShadow>
        <cylinderGeometry args={[0.4, 0.5, 0.8, 6]} />
        <meshStandardMaterial color={season === 'winter' ? '#8d6e63' : '#5d4037'} flatShading />
      </mesh>
    </group>
  );
};
