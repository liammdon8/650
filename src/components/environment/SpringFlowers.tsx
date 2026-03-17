import React, { useMemo } from 'react';

export const SpringFlowers = ({ season }: { season: string }) => {
  const flowers = useMemo(() => {
    return Array.from({ length: 100 }, () => ({
      x: (Math.random() - 0.5) * 46,
      z: (Math.random() - 0.5) * 46,
      color: ['#ffeb3b', '#f48fb1', '#ce93d8', '#81d4fa', '#ffcc80'][Math.floor(Math.random() * 5)],
      scale: 0.4 + Math.random() * 0.6,
      ry: Math.random() * Math.PI
    })).filter(f => Math.sqrt(f.x*f.x + f.z*f.z) < 24);
  }, []);
  if (season !== 'spring') return null;
  return (
    <group position={[0, 0.1, 0]}>
      {flowers.map((f, i) => (
        <mesh key={i} position={[f.x, 0, f.z]} rotation={[0, f.ry, 0]} scale={f.scale} castShadow>
          <dodecahedronGeometry args={[0.15, 0]} />
          <meshStandardMaterial color={f.color} flatShading />
        </mesh>
      ))}
    </group>
  );
};
