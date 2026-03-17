import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';

const noise3D = createNoise3D();

function makeRockGeo(radius: number, seed: number) {
  const base = new THREE.IcosahedronGeometry(radius, 4); // 提高分段使得石头更有体积感，而不是扎人的海胆
  const geo = base.toNonIndexed();
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const color = new THREE.Color();
  const dark = new THREE.Color('#4a3b32');
  const mid  = new THREE.Color('#6b5040');
  const lite = new THREE.Color('#8a6a55');

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = noise3D(x * 0.5 + seed, y * 0.5, z * 0.5 + seed) * 0.55;
    x += x * n * 0.4; // 削弱水平向外凸起
    y += y * n * 0.6; // 保留垂直感
    z += z * n * 0.4;
    pos.setXYZ(i, x, y, z);
    const t = Math.max(0, Math.min(1, (y / radius + 1) / 2));
    if (t > 0.65) color.copy(lite);
    else if (t > 0.35) color.copy(mid);
    else color.copy(dark);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export const FloatingRocks = () => {
  const groupRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => ({
    r1: makeRockGeo(1.4, 1.0),
    r2: makeRockGeo(1.0, 2.5),
    r3: makeRockGeo(1.8, 4.2),
  }), []);

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.05) * 0.1;
      groupRef.current.position.y = Math.sin(clock.elapsedTime * 0.3) * 0.5;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh position={[12, -4, 6]} castShadow geometry={geos.r1}>
        <meshStandardMaterial vertexColors flatShading roughness={0.95} />
      </mesh>
      <mesh position={[-10, -8, -8]} castShadow geometry={geos.r2}>
        <meshStandardMaterial vertexColors flatShading roughness={0.95} />
      </mesh>
      <mesh position={[8, -12, -10]} castShadow geometry={geos.r3}>
        <meshStandardMaterial vertexColors flatShading roughness={0.95} />
      </mesh>
    </group>
  );
};
