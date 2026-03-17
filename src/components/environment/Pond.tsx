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
  const isSummer = season === 'summer';
  // 调整为深孔雀蓝，压住阵脚，增加幽深感
  const waterColor = isWinter ? '#A8C8D8' : '#1A5F7A';
  // 降低透明度（提高 opacity 值），使其具有深不可测的质感
  const waterOpacity = isWinter ? 0.95 : 0.92;

  // 基于巨大陨石坑计算的理想生态散布半径
  const WATER_RADIUS = 13.0; // 足够侵入坑壁泥土，无缝融合

  // 预生成夏季荷花/荷叶位置数据（覆盖整个巨大湖面）
  const lotuses = useMemo(() => {
    const items = [];
    const count = 40; // 大湖泊需要更多荷叶生态
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 11.5; // 水面内任意分布，稍微避开贴岸部分
      const size = 0.35 + Math.random() * 0.45;
      const hasFlower = Math.random() > 0.65; // 35% 概率开花
      items.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        size,
        ry: Math.random() * Math.PI * 2,
        hasFlower,
      });
    }
    return items;
  }, []);

  // 环湖石头也调整至陨石坑的边缘（真实水位线），采用正圆散布算法，加入强烈随机抖动
  const edgeStones = useMemo(() => {
    const stones: Array<{ x: number; z: number; size: number; ry: number }> = [];
    const count = 35; // 石头数量对应大湖泊
    for (let i = 0; i < count; i++) {
      // 随机扰动角度分布，打破“项链”感
      const angle = (i / count) * Math.PI * 2 + (Math.random() * 0.2 - 0.1);
      // 大幅度随机抖动散布半径
      const radius = 10.5 + (Math.random() * 2.5 - 1.25); 
      stones.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        // 拉大尺寸差异化
        size: 0.2 + Math.random() * 0.7, 
        ry: Math.random() * Math.PI * 2,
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
    const geo = waterRef.current.geometry as THREE.CircleGeometry;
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
        <circleGeometry args={[11.0, 16]} />
        <meshStandardMaterial color={season === 'winter' ? '#6890A0' : '#0B3D50'} flatShading />
      </mesh>

      {/* Water surface - 16边形，契合Low-Poly风格 */}
      <mesh ref={waterRef} receiveShadow position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[11.5, 16]} />
        <meshStandardMaterial
          color={waterColor}
          transparent
          opacity={waterOpacity}
          roughness={0.1}
          metalness={0.8}
          flatShading
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Ice surface in winter */}
      {isWinter && (
        <mesh receiveShadow position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[11.5, 16]} /> 
          <meshStandardMaterial
            color="#E8F4F8"
            roughness={0.15}
            metalness={0.1}
            transparent={false} 
            flatShading
          />
        </mesh>
      )}

      {/* Summer Lotuses */}
      {isSummer && lotuses.map((lotus, i) => (
        <group key={`lotus-${i}`} position={[lotus.x, 0.06, lotus.z]} rotation={[0, lotus.ry, 0]}>
          {/* 荷叶 (Pacman style circle) */}
          <mesh receiveShadow castShadow rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[lotus.size, 16, 0, Math.PI * 1.8]} /> 
            <meshStandardMaterial color="#4A8040" roughness={0.9} flatShading />
          </mesh>
          {/* 荷花 */}
          {lotus.hasFlower && (
            <mesh position={[0.08, 0.15, 0.08]} castShadow>
              <coneGeometry args={[0.1, 0.3, 5]} />
              <meshStandardMaterial color="#FF99CC" roughness={0.5} flatShading />
            </mesh>
          )}
        </group>
      ))}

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
