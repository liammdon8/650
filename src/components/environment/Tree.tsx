import React, { useMemo } from 'react';
import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';

const noise3D = createNoise3D();

function makeLeafGeo(radius: number, detail: number, loHex: string, hiHex: string) {
  const base = new THREE.IcosahedronGeometry(radius, detail);
  const geo = base.toNonIndexed();
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const color = new THREE.Color();
  const lo = new THREE.Color(loHex);
  const hi = new THREE.Color(hiHex);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = noise3D(x * 0.9, y * 0.9, z * 0.9) * 0.28;
    x += x * n * 0.6; // 柔和树冠横向扰动
    y += y * n * 0.8; 
    z += z * n * 0.6;
    pos.setXYZ(i, x, y, z);
    const t = Math.max(0, Math.min(1, (y + radius) / (radius * 2)));
    color.lerpColors(lo, hi, t);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export const Tree = ({ position, scale = 1, season }: { position: [number, number, number], scale?: number, season: string }) => {
  // 挂载时生成一次随机参数，固定不变
  const treeVariant = useMemo(() => ({
    // 整体轻微倾斜
    leanX: (Math.random() - 0.5) * 0.15,  // ±0.075 弧度
    leanZ: (Math.random() - 0.5) * 0.15,
    // Y轴随机旋转（让不同树冠朝向不同）
    yRot: Math.random() * Math.PI * 2,
    // 下层树冠位置偏移
    lo_dx: (Math.random() - 0.5) * 0.3,
    lo_dy: (Math.random() - 0.5) * 0.2,   // ±0.1 高度浮动
    lo_dz: (Math.random() - 0.5) * 0.3,
    // 上层树冠位置偏移
    hi_dx: (Math.random() - 0.5) * 0.4,
    hi_dy: (Math.random() - 0.5) * 0.25,
    hi_dz: (Math.random() - 0.5) * 0.4,
    // 冬季枝桠随机角度（4根枝桠各自独立方向）
    branchAngles: Array.from({ length: 4 }, () => ({
      rotX: (Math.random() - 0.5) * 0.8,   // ±0.4，收窄
      rotZ: (Math.random() - 0.5) * 0.8,   // ±0.4，收窄
      length: 0.4 + Math.random() * 0.3,   // 0.4~0.7，收短
      dx: (Math.random() - 0.5) * 0.3,     // ±0.15，收窄
      dy: 0.8 + Math.random() * 0.3,       // 0.8~1.1，降低，确保在树干内
      dz: (Math.random() - 0.5) * 0.3,     // ±0.15，收窄
    })),
  }), []); // 空依赖，只算一次

  // Summer/Autumn/Spring 大树冠
  const leafGeoLo = useMemo(() => {
    if (season === 'spring') return makeLeafGeo(0.85, 3, '#FFA6C9', '#FFF0F5');
    if (season === 'summer') return makeLeafGeo(0.88, 3, '#5A9452', '#8BD66E');
    if (season === 'autumn') return makeLeafGeo(0.78, 3, '#D97A2F', '#E66C36');
    return null;
  }, [season]);

  const leafGeoHi = useMemo(() => {
    if (season === 'spring') return makeLeafGeo(0.62, 3, '#F78FB3', '#FFD1DC');
    if (season === 'summer') return makeLeafGeo(0.65, 3, '#4A8040', '#72C058');
    if (season === 'autumn') return makeLeafGeo(0.55, 3, '#C86820', '#F2934F');
    return null;
  }, [season]);

  const trunkColor = season === 'winter' ? '#5E544A' : '#8A6D3B';

  return (
    <group position={position} scale={scale} rotation={[treeVariant.leanX, treeVariant.yRot, treeVariant.leanZ]}>
      {/* 树干 - 所有季节都显示 */}
      <mesh castShadow receiveShadow position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.13, 0.20, 1.2, 5]} />
        <meshStandardMaterial color={trunkColor} flatShading />
      </mesh>

      {/* 春/夏/秋季：两层大树冠 */}
      {(season === 'spring' || season === 'summer' || season === 'autumn') && leafGeoLo && leafGeoHi && (
        <>
          <mesh castShadow receiveShadow
            position={[treeVariant.lo_dx, 1.55 + treeVariant.lo_dy, treeVariant.lo_dz]}
            geometry={leafGeoLo}>
            <meshStandardMaterial vertexColors flatShading roughness={0.85} />
          </mesh>
          <mesh castShadow receiveShadow
            position={
              season === 'summer'
                ? [0.12 + treeVariant.hi_dx, 2.35 + treeVariant.hi_dy, 0.08 + treeVariant.hi_dz]
                : [-0.10 + treeVariant.hi_dx, 2.25 + treeVariant.hi_dy, 0.10 + treeVariant.hi_dz]
            }
            geometry={leafGeoHi}>
            <meshStandardMaterial vertexColors flatShading roughness={0.85} />
          </mesh>
          {/* 秋季：黄叶点缀 */}
          {season === 'autumn' && (
            <mesh castShadow position={[-0.3, 2.6, 0.2]}>
              <icosahedronGeometry args={[0.3, 0]} />
              <meshStandardMaterial color="#E6D760" flatShading />
            </mesh>
          )}
        </>
      )}

      {/* 冬季：枝桠（枯山水风格） */}
      {season === 'winter' && (
        <>
          {treeVariant.branchAngles.map((b, i) => (
            <mesh key={i} castShadow
              position={[b.dx, b.dy, b.dz]}
              rotation={[b.rotX, 0, b.rotZ]}>
              <cylinderGeometry args={[0.04, 0.02, b.length, 3]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#FFFFFF' : '#7A6248'} flatShading />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
};
