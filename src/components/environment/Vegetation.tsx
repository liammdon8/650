import React, { useMemo } from 'react';
import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

// --- Flyweight Geometry Cache ---
// 提升内存效率：全局缓存植物几何体，避免每个实例重复计算 (Flyweight Pattern)
const noise3D = createNoise3D();
const GEO_CACHE: Record<string, THREE.BufferGeometry> = {};

function makeLeafGeo(
  baseGeo: THREE.BufferGeometry,
  noiseScale: number,
  noiseStrength: number,
  loHex: string,
  hiHex: string
) {
  const geo = baseGeo.toNonIndexed();
  baseGeo.dispose(); // Free memory of intermediate geometry
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const color = new THREE.Color();
  const lo = new THREE.Color(loHex);
  const hi = new THREE.Color(hiHex);

  geo.computeBoundingBox();
  const minY = geo.boundingBox!.min.y;
  const height = geo.boundingBox!.max.y - minY || 1;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    
    const n = noise3D(x * noiseScale, y * noiseScale, z * noiseScale) * noiseStrength;
    x += x * n;
    y += y * n;
    z += z * n;
    pos.setXYZ(i, x, y, z);

    const t = Math.max(0, Math.min(1, (y - minY) / height));
    color.lerpColors(lo, hi, t);
    colors.push(color.r, color.g, color.b);
  }
  
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// 工厂方法：获取或生成共享的几何体
function getGeo(type: string, season: string): THREE.BufferGeometry | null {
  const key = `${type}_${season}`;
  if (GEO_CACHE[key]) return GEO_CACHE[key];

  let geo: THREE.BufferGeometry | null = null;

  switch (type) {
    case 'broadleaf_lo': {
      // 降低春季粉色的饱和度，改为莫兰迪灰粉色
      const lo = season === 'spring' ? '#D89EAD' : season === 'summer' ? '#5A9452' : season === 'autumn' ? '#D97A2F' : null;
      const hi = season === 'spring' ? '#E8C1CC' : season === 'summer' ? '#8BD66E' : season === 'autumn' ? '#E66C36' : null;
      if (lo && hi) geo = makeLeafGeo(new THREE.IcosahedronGeometry(0.85, 3), 0.9, 0.28, lo, hi);
      break;
    }
    case 'broadleaf_hi': {
      // 降低春季粉色的饱和度，改为莫兰迪灰粉色
      const lo = season === 'spring' ? '#C48293' : season === 'summer' ? '#4A8040' : season === 'autumn' ? '#C86820' : null;
      const hi = season === 'spring' ? '#DFB1BD' : season === 'summer' ? '#72C058' : season === 'autumn' ? '#F2934F' : null;
      if (lo && hi) geo = makeLeafGeo(new THREE.IcosahedronGeometry(0.65, 3), 0.9, 0.28, lo, hi);
      break;
    }
    case 'pine_layer': {
      // 降低饱和度，深绿色松树契合极简高级感
      const lo = season === 'winter' ? '#D2D8E0' : season === 'spring' ? '#2F4F2F' : season === 'summer' ? '#1B3320' : '#4A4228';
      const hi = season === 'winter' ? '#F0F4F8' : season === 'spring' ? '#4C704C' : season === 'summer' ? '#2E5035' : '#736333';
      // Low poly cone: 6 radial segments gives a nice hexagonal shape
      geo = makeLeafGeo(new THREE.ConeGeometry(1.0, 1.6, 6, 2), 1.2, 0.15, lo, hi);
      break;
    }
    case 'birch_leaf': {
      const lo = season === 'spring' ? '#9DBA64' : season === 'summer' ? '#7CA642' : season === 'autumn' ? '#D4B848' : null;
      const hi = season === 'spring' ? '#C5E086' : season === 'summer' ? '#A2CC5A' : season === 'autumn' ? '#FCE05B' : null;
      if (lo && hi) geo = makeLeafGeo(new THREE.IcosahedronGeometry(0.6, 2), 1.5, 0.3, lo, hi);
      break;
    }
    case 'shrub_main': {
      // 调整为偏灰褐/暗绿色调，融入极简氛围
      const lo = season === 'spring' ? '#8A9A5B' : season === 'summer' ? '#4A5D23' : season === 'autumn' ? '#A0522D' : null;
      const hi = season === 'spring' ? '#A9BA73' : season === 'summer' ? '#6B8E23' : season === 'autumn' ? '#CD853F' : null;
      if (lo && hi) geo = makeLeafGeo(new THREE.IcosahedronGeometry(0.58, 2), 1.3, 0.22, lo, hi);
      break;
    }
  }

  if (geo) GEO_CACHE[key] = geo;
  return geo;
}

export type FloraSpecies = 'broadleaf' | 'pine' | 'birch' | 'shrub';

// 多态植物组件：基于传入的 type 渲染不同的外观，但底层复用几何体数据
export const Flora = ({ type, position, scale = 1, season }: { type: FloraSpecies, position: [number, number, number], scale?: number, season: string }) => {
  // 实例特有的确定性随机扰动，保证即使几何体相同，每棵树姿态也不同
  const variant = useMemo(() => ({
    yRot: Math.random() * Math.PI * 2,
    leanX: (Math.random() - 0.5) * 0.15,
    leanZ: (Math.random() - 0.5) * 0.15,
    lo_dx: (Math.random() - 0.5) * 0.2,
    hi_dx: (Math.random() - 0.5) * 0.2,
    branchAngles: Array.from({ length: 4 }, () => ({
      rotX: (Math.random() - 0.5) * 0.8,
      rotZ: (Math.random() - 0.5) * 0.8,
      length: 0.4 + Math.random() * 0.3,
      dy: 0.8 + Math.random() * 0.3,
    })),
  }), []);

  return (
    <group position={position} scale={scale} rotation={[variant.leanX, variant.yRot, variant.leanZ]}>
      {/* 1. Broadleaf (阔叶树：原版圆顶树) */}
      {type === 'broadleaf' && (
        <>
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.20, 1.2, 5]} />
            <meshStandardMaterial color={season === 'winter' ? '#5E544A' : '#8A6D3B'} flatShading />
          </mesh>
          {season !== 'winter' && getGeo('broadleaf_lo', season) && (
            <>
              <mesh position={[variant.lo_dx, 1.55, 0]} geometry={getGeo('broadleaf_lo', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.85} />
              </mesh>
              <mesh position={[variant.hi_dx, 2.3, 0.1]} geometry={getGeo('broadleaf_hi', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.85} />
              </mesh>
            </>
          )}
          {season === 'winter' && variant.branchAngles.map((b, i) => (
            <mesh key={i} castShadow position={[0, b.dy, 0]} rotation={[b.rotX, 0, b.rotZ]}>
              <cylinderGeometry args={[0.04, 0.02, b.length, 3]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#FFFFFF' : '#7A6248'} flatShading />
            </mesh>
          ))}
        </>
      )}

      {/* 2. Pine (针叶松：宝塔状，冬季常绿积雪) */}
      {type === 'pine' && (
        <>
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.25, 1.2, 5]} />
            <meshStandardMaterial color="#3E2723" flatShading />
          </mesh>
          {getGeo('pine_layer', season) && (
            <>
              <mesh position={[0, 1.2, 0]} geometry={getGeo('pine_layer', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.9} />
              </mesh>
              <mesh position={[0, 2.0, 0]} scale={0.75} geometry={getGeo('pine_layer', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.9} />
              </mesh>
              <mesh position={[0, 2.6, 0]} scale={0.5} geometry={getGeo('pine_layer', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.9} />
              </mesh>
            </>
          )}
        </>
      )}

      {/* 3. Birch (白桦树：白色树干，稀疏叶片) */}
      {type === 'birch' && (
        <>
          <mesh position={[0, 0.8, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.12, 1.6, 5]} />
            <meshStandardMaterial color="#E5E7EB" flatShading roughness={0.9} />
          </mesh>
          {season !== 'winter' && getGeo('birch_leaf', season) && (
            <>
              <mesh position={[0.1, 1.8, -0.1]} geometry={getGeo('birch_leaf', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.8} transparent opacity={0.9} />
              </mesh>
              <mesh position={[-0.15, 2.2, 0.1]} scale={0.8} geometry={getGeo('birch_leaf', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.8} transparent opacity={0.9} />
              </mesh>
            </>
          )}
          {season === 'winter' && variant.branchAngles.map((b, i) => (
            <mesh key={i} castShadow position={[0, b.dy, 0]} rotation={[b.rotX, 0, b.rotZ]}>
              <cylinderGeometry args={[0.02, 0.01, b.length, 3]} />
              <meshStandardMaterial color="#D1D5DB" flatShading />
            </mesh>
          ))}
        </>
      )}

      {/* 4. Shrub (灌木：贴地矮簇) */}
      {type === 'shrub' && (
        <>
          <mesh position={[0, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.13, 0.20, 5]} />
            <meshStandardMaterial color={(season === 'winter' || season === 'spring') ? '#7A6248' : '#8A6D3B'} flatShading />
          </mesh>
          {season !== 'winter' && getGeo('shrub_main', season) && (
            <>
              <mesh position={[0, 0.45, 0]} geometry={getGeo('shrub_main', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.9} />
              </mesh>
              <mesh position={[-0.4, 0.3, 0.1]} scale={0.6} geometry={getGeo('shrub_main', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.9} />
              </mesh>
              <mesh position={[0.4, 0.25, -0.1]} scale={0.5} geometry={getGeo('shrub_main', season)!} castShadow>
                <meshStandardMaterial vertexColors flatShading roughness={0.9} />
              </mesh>
              {season === 'spring' && (
                <>
                  <mesh position={[-0.5, 0.4, 0.2]}>
                    <icosahedronGeometry args={[0.15, 0]} />
                    <meshStandardMaterial color="#D8A7B1" flatShading />
                  </mesh>
                  <mesh position={[0.5, 0.3, -0.2]}>
                    <icosahedronGeometry args={[0.15, 0]} />
                    <meshStandardMaterial color="#BCA8C9" flatShading />
                  </mesh>
                </>
              )}
            </>
          )}
          {season === 'winter' && (
            <>
              <mesh castShadow position={[0.1, 0.3, 0]} rotation={[0, 0, -0.6]}>
                <cylinderGeometry args={[0.03, 0.01, 0.35, 3]} />
                <meshStandardMaterial color="#7A6248" flatShading />
              </mesh>
              <mesh castShadow position={[-0.1, 0.25, 0]} rotation={[0, 0, 0.6]}>
                <cylinderGeometry args={[0.03, 0.01, 0.35, 3]} />
                <meshStandardMaterial color="#FFFFFF" flatShading />
              </mesh>
            </>
          )}
        </>
      )}
    </group>
  );
};

// ==========================================
// 数据驱动的植被配置清单 (Data-Driven Placement)
// 解耦植被实例和渲染逻辑，完全消灭魔法数字硬编码
// ==========================================
export const VEGETATION_CONFIG: { id: string, type: FloraSpecies, posKey: string, fb: [number, number, number], scale: number }[] = [
  // --- 完美还原：雪山底部的高低错落乔木与衔接灌木群 ---
  // 山前与左侧的拥簇树林
  { id: 'p_base1', type: 'pine', posKey: 'p_base1', fb: [-13, 0, -5], scale: 3.5 },
  { id: 'p_base2', type: 'pine', posKey: 'p_base2', fb: [-10, 0, -8], scale: 4.8 }, // 巨大主树
  { id: 'p_base3', type: 'pine', posKey: 'p_base3', fb: [-8, 0, -10], scale: 3.2 },
  { id: 'p_base4', type: 'pine', posKey: 'p_base4', fb: [-16, 0, -3], scale: 2.8 },
  { id: 'p_base5', type: 'pine', posKey: 'p_base5', fb: [-12, 0, -12], scale: 4.2 },

  // 山体右侧的延伸森林 (在房子后方包裹)
  { id: 'p_base6', type: 'pine', posKey: 'p_base6', fb: [-5, 0, -14], scale: 3.8 },
  { id: 'p_base7', type: 'pine', posKey: 'p_base7', fb: [-1, 0, -12], scale: 2.9 },
  { id: 'p_base8', type: 'pine', posKey: 'p_base8', fb: [-8, 0, -15], scale: 4.0 },

  // 底部过渡用的高低灌木 (错落分布在树林脚下和山体缝隙)
  { id: 's_base1', type: 'shrub', posKey: 's_base1', fb: [-14, 0, -2], scale: 2.0 },
  { id: 's_base2', type: 'shrub', posKey: 's_base2', fb: [-11, 0, -5], scale: 1.5 },
  { id: 's_base3', type: 'shrub', posKey: 's_base3', fb: [-7, 0, -8], scale: 1.8 },
  { id: 's_base4', type: 'shrub', posKey: 's_base4', fb: [-9, 0, -13], scale: 2.2 },
  { id: 's_base5', type: 'shrub', posKey: 's_base5', fb: [-3, 0, -11], scale: 1.6 },

  // --- 其他区域的植被 ---
  // 房子周围
  { id: 'p1', type: 'pine', posKey: 'p1', fb: [-1, 0, -2], scale: 3.5 },
  { id: 's1', type: 'shrub', posKey: 's1', fb: [1, 0, -1], scale: 1.5 },

  // 右侧湖畔平原稀疏点缀 (阔叶与白桦)
  { id: 'b1', type: 'broadleaf', posKey: 'b1', fb: [8, 0, 5], scale: 2.5 },
  { id: 'b2', type: 'birch', posKey: 'b2', fb: [13, 0, -2], scale: 2.2 },
  { id: 'b3', type: 'broadleaf', posKey: 'b3', fb: [5, 0, 12], scale: 1.8 },
  { id: 'p_lake', type: 'pine', posKey: 'p_lake', fb: [14, 0, 14], scale: 2.8 },
  
  // 零星点缀灌木
  { id: 's_lake1', type: 'shrub', posKey: 's_lake1', fb: [10, 0, 8], scale: 1.5 },
  { id: 's_lake2', type: 'shrub', posKey: 's_lake2', fb: [15, 0, -4], scale: 1.8 },
  { id: 's_front', type: 'shrub', posKey: 's_front', fb: [2, 0, 10], scale: 1.4 },
];
