import React, { useMemo } from 'react';

export const StonePath = ({
  start,
  end,
  count = 10,
  season,
}: {
  start: [number, number, number];
  end: [number, number, number];
  count?: number;
  season: string;
}) => {
  const rockColor = season === 'winter' ? '#cfd8dc' : '#9e9e9e';

  const stones = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1);
      // Slight random offset perpendicular to path
      const dx = end[0] - start[0];
      const dz = end[2] - start[2];
      const len = Math.sqrt(dx * dx + dz * dz);
      const nx = -dz / len;
      const nz = dx / len;
      const offset = (Math.random() - 0.5) * 0.6;

      return {
        x: start[0] + dx * t + nx * offset,
        y: start[1] + (end[1] - start[1]) * t,
        z: start[2] + dz * t + nz * offset,
        w: 0.6 + Math.random() * 0.3,
        d: 0.5 + Math.random() * 0.3,
        ry: Math.random() * Math.PI,
      };
    });
  }, [start, end, count]);

  return (
    <group>
      {stones.map((s, i) => (
        <mesh
          key={i}
          position={[s.x, s.y + 0.025, s.z]}
          rotation={[0, s.ry, 0]}
          receiveShadow
        >
          <boxGeometry args={[s.w, 0.05, s.d]} />
          <meshStandardMaterial color={rockColor} flatShading />
        </mesh>
      ))}
    </group>
  );
};
