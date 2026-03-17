import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const Pond = ({
  position = [-4, -0.1, 2] as [number, number, number],
  season,
}: {
  position?: [number, number, number];
  season: string;
}) => {
  const waterRef = useRef<THREE.Mesh>(null);

  const isWinter = season === 'winter';
  const waterColor = isWinter ? '#C8DCE8' : '#00E5FF'; // 泛着青蓝色（Cyan）
  const waterOpacity = isWinter ? 0.9 : 0.75; // 半透明效果

  const edgeStones = useMemo(() => {
    const stones: Array<{ x: number; z: number; size: number; ry: number }> = [];
    const count = 20;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const rx = 4.8 + (i % 3) * 0.5;
      const rz = 3.8 + (i % 4) * 0.4;
      stones.push({
        x: Math.cos(angle) * rx,
        z: Math.sin(angle) * rz,
        size: 0.25 + (i % 5) * 0.12,
        ry: i * 0.9,
      });
    }
    return stones;
  }, []);

  const stoneGeos = useMemo(() => {
    return edgeStones.map((stone) => {
      const base = new THREE.IcosahedronGeometry(stone.size, 0);
      const geo = base.toNonIndexed();
      const pos = geo.attributes.position;
      const colors: number[] = [];
      const dark = new THREE.Color(season === 'winter' ? '#A8AAAD' : '#A8AAAD');
      const lite = new THREE.Color(season === 'winter' ? '#C6C8CB' : '#C6C8CB');
      const color = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = Math.max(0, Math.min(1, (y / stone.size + 1) / 2));
        color.lerpColors(dark, lite, t);
        colors.push(color.r, color.g, color.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      return geo;
    });
  }, [season, edgeStones]);

  useFrame(({ clock }) => {
    if (!waterRef.current || isWinter) return;
    const geo = waterRef.current.geometry as THREE.PlaneGeometry;
    const posAttr = geo.attributes.position;
    const time = clock.elapsedTime;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const wave = Math.sin(x * 1.5 + time * 1.5) * 0.05 + Math.cos(y * 2.0 + time * 1.2) * 0.04;
      posAttr.setZ(i, wave);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  });

  return (
    <group position={position}>
      {/* Pond bottom */}
      <mesh receiveShadow position={[0, -0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 7]} />
        <meshStandardMaterial color={season === 'winter' ? '#6890A0' : '#0097A7'} flatShading />
      </mesh>

      {/* Water surface - larger, more subdivisions */}
      <mesh ref={waterRef} receiveShadow position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 7, 10, 8]} />
        <meshStandardMaterial
          color={waterColor}
          transparent
          opacity={waterOpacity}
          flatShading
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Ice surface in winter */}
      {isWinter && (
        <mesh receiveShadow position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[8.8, 6.8]} /> 
          <meshStandardMaterial
            color="#E8F4F8"
            roughness={0.15}
            metalness={0.1}
            transparent={false} 
            flatShading
          />
        </mesh>
      )}

      {/* Edge stones */}
      {edgeStones.map((stone, i) => (
        <mesh key={i} castShadow receiveShadow
          position={[stone.x, stone.size * 0.3, stone.z]}
          rotation={[0, stone.ry, 0]}
          geometry={stoneGeos[i]}>
          <meshStandardMaterial vertexColors flatShading />
        </mesh>
      ))}
    </group>
  );
};
