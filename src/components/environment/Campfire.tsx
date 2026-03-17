import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const Campfire = ({ position, timeOfDay }: { position: [number, number, number], timeOfDay: number }) => {
  const fireRef = useRef<THREE.Mesh>(null);

  let nightFactor = 0;
  if (timeOfDay >= 17 && timeOfDay < 19) {
    nightFactor = (timeOfDay - 17) / 2;
  } else if (timeOfDay >= 19 || timeOfDay < 5) {
    nightFactor = 1;
  } else if (timeOfDay >= 5 && timeOfDay < 7) {
    nightFactor = 1 - (timeOfDay - 5) / 2;
  }

  // 创建火焰几何体 - 用 useMemo 只算一次
  const fireGeo = useMemo(() => {
    const base = new THREE.IcosahedronGeometry(0.22, 1);
    const geo = base.toNonIndexed();
    const pos = geo.attributes.position;
    const colors: number[] = [];
    const color = new THREE.Color();
    const bot = new THREE.Color('#ff4500');
    const top = new THREE.Color('#ffcc00');
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      y *= 2.0; // 拉高
      pos.setXYZ(i, x, y, z);
      const t = Math.max(0, Math.min(1, (y / 0.44 + 1) / 2));
      color.lerpColors(bot, top, t);
      colors.push(color.r, color.g, color.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  useFrame(({ clock }) => {
    if (fireRef.current && nightFactor > 0) {
      fireRef.current.scale.y = (1 + Math.sin(clock.elapsedTime * 10) * 0.2) * nightFactor;
      fireRef.current.scale.x = (1 + Math.sin(clock.elapsedTime * 10 + 1) * 0.1) * nightFactor;
      fireRef.current.scale.z = (1 + Math.sin(clock.elapsedTime * 10 + 2) * 0.1) * nightFactor;
    }
  });

  return (
    <group position={position} scale={1.5}>
      {/* 底部灰烬层垫底 */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <cylinderGeometry args={[0.3, 0.35, 0.04, 8]} />
        <meshStandardMaterial color="#2a2a2a" flatShading />
      </mesh>
      
      {/* 8块围石：用 IcosahedronGeometry(0.12, 0)，深灰色 */}
      {[...Array(8)].map((_, i) => (
        <mesh key={i} castShadow receiveShadow
          position={[Math.cos((i / 8) * Math.PI * 2) * 0.4, 0.05, Math.sin((i / 8) * Math.PI * 2) * 0.4]}>
          <icosahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color="#555B61" flatShading />
        </mesh>
      ))}
      
      {/* 交叉堆叠的原木（井字或锥形） */}
      <mesh position={[0, 0.08, 0]} rotation={[0, 0, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.5, 5]} />
        <meshStandardMaterial color="#3e2723" flatShading />
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.5, 5]} />
        <meshStandardMaterial color="#3e2723" flatShading />
      </mesh>
      <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 6, Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.4, 5]} />
        <meshStandardMaterial color="#3e2723" flatShading />
      </mesh>
      <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 6, -Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.4, 5]} />
        <meshStandardMaterial color="#3e2723" flatShading />
      </mesh>

      {/* 火焰mesh */}
      <mesh ref={fireRef} castShadow position={[0, 0.25, 0]} geometry={fireGeo} visible={nightFactor > 0}>
        <meshStandardMaterial vertexColors flatShading emissive="#ff5722" emissiveIntensity={0.5 * nightFactor} />
      </mesh>
      {nightFactor > 0 && (
        <pointLight position={[0, 0.5, 0]} color="#ff9800" intensity={3.5 * nightFactor} distance={15} decay={1.5} />
      )}
    </group>
  );
};
