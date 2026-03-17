import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';

const noise3D = createNoise3D();

function makeCloudGeo(radius: number, detail: number, flatness: number) {
  const base = new THREE.IcosahedronGeometry(radius, detail);
  const geo = base.toNonIndexed();
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const color = new THREE.Color();
  const top = new THREE.Color('#FFFFFF');
  const bot = new THREE.Color('#E8E8E0');

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    y *= flatness; // 压扁
    const n = noise3D(x * 0.45, y * 0.45, z * 0.45) * 0.38;
    x += x * n * 0.7; z += z * n * 0.7; y += y * n * 0.3;
    pos.setXYZ(i, x, y, z);
    const t = Math.max(0, Math.min(1, (y / radius + 1) / 2));
    color.lerpColors(bot, top, t);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export const Cloud = ({ position, scale = 1, orbitSpeed = 0.1, orbitRadius = 25 }: { position: [number, number, number], scale?: number, orbitSpeed?: number, orbitRadius?: number }) => {
  const groupRef = useRef<THREE.Group>(null);
  const startAngle = useRef(Math.atan2(position[2], position[0])); // 根据初始位置计算起始角度

  const geos = useMemo(() => ({
    main: makeCloudGeo(1.4, 1, 0.45),
    s1:   makeCloudGeo(1.0, 0, 0.50),
    s2:   makeCloudGeo(0.8, 0, 0.48),
  }), []);

  useFrame(({ clock }) => {
    if (groupRef.current) {
      const time = clock.elapsedTime;
      // 公转
      const currentAngle = startAngle.current + time * orbitSpeed;
      groupRef.current.position.x = Math.cos(currentAngle) * orbitRadius;
      groupRef.current.position.z = Math.sin(currentAngle) * orbitRadius;
      // 浮动与面向原点
      groupRef.current.position.y = position[1] + Math.sin(time * 0.5 + position[0]) * 0.5;
      groupRef.current.lookAt(0, position[1], 0);
    }
  });

  return (
    <group ref={groupRef} position={position} scale={scale}>
      <mesh castShadow geometry={geos.main}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
      <mesh castShadow geometry={geos.s1} position={[1.5, -0.25, 0.3]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
      <mesh castShadow geometry={geos.s2} position={[-1.2, -0.2, 0.4]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
    </group>
  );
};
