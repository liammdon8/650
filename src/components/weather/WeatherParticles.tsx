import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const WeatherParticles = ({ season }: { season: string }) => {
  const count = 250;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(() => {
    return Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 55,
      y: Math.random() * 20,
      z: (Math.random() - 0.5) * 55,
      speed: 0.02 + Math.random() * 0.05,
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      rs: 0.01 + Math.random() * 0.03
    }));
  }, []);

  useFrame(() => {
    if (!meshRef.current || (season !== 'winter' && season !== 'autumn')) return;
    particles.forEach((p, i) => {
      p.y -= p.speed;
      if (season === 'autumn') {
        p.rx += p.rs;
        p.ry += p.rs;
      }
      if (p.y < -5) p.y = 15;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, 0);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (season !== 'winter' && season !== 'autumn') return null;
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} castShadow>
      {season === 'winter' ? (
        <dodecahedronGeometry args={[0.1, 0]} />
      ) : (
        <boxGeometry args={[0.2, 0.02, 0.2]} />
      )}
      <meshStandardMaterial color={season === 'winter' ? '#ffffff' : '#ffb300'} flatShading />
    </instancedMesh>
  );
};
