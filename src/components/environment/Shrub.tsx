import React, { useMemo } from 'react';
import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';

const noise3D = createNoise3D();

function makeShrubGeo(radius: number, detail: number, loHex: string, hiHex: string) {
  const base = new THREE.IcosahedronGeometry(radius, detail);
  const geo = base.toNonIndexed();
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const color = new THREE.Color();
  const lo = new THREE.Color(loHex);
  const hi = new THREE.Color(hiHex);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = noise3D(x * 1.3, y * 1.3, z * 1.3) * 0.22;
    x += x * n * 0.5; // 限制横向尖刺
    y += y * n * 0.8; 
    z += z * n * 0.5;
    pos.setXYZ(i, x, y, z);
    const t = Math.max(0, Math.min(1, (y + radius) / (radius * 2)));
    color.lerpColors(lo, hi, t);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export const Shrub = ({ position, scale = 1, season }: { position: [number, number, number], scale?: number, season: string }) => {
  // 挂载时生成一次随机参数，固定不变
  const shrubVariant = useMemo(() => ({
    yRot: Math.random() * Math.PI * 2,
    leanX: (Math.random() - 0.5) * 0.12,
    leanZ: (Math.random() - 0.5) * 0.12,
    ball1_dx: (Math.random() - 0.5) * 0.25,
    ball1_dy: (Math.random() - 0.5) * 0.15,
    ball2_dx: (Math.random() - 0.5) * 0.25,
    ball2_dy: (Math.random() - 0.5) * 0.15,
  }), []);

  const mainGeo = useMemo(() => {
    if (season === 'spring') return makeShrubGeo(0.58, 2, '#B9E97A', '#D4F0A0');
    if (season === 'summer') return makeShrubGeo(0.58, 2, '#5A9452', '#8BD66E');
    if (season === 'autumn') return makeShrubGeo(0.48, 2, '#D97A2F', '#E66C36');
    return null;
  }, [season]);

  const trunkColor = (season === 'winter' || season === 'spring') ? '#7A6248' : '#8A6D3B';

  return (
    <group position={position} scale={scale} rotation={[shrubVariant.leanX, shrubVariant.yRot, shrubVariant.leanZ]}>
      {/* 短树干 - 所有季节都显示 */}
      <mesh castShadow receiveShadow position={[0, 0.10, 0]}>
        <cylinderGeometry args={[0.09, 0.13, 0.20, 5]} />
        <meshStandardMaterial color={trunkColor} flatShading />
      </mesh>

      {/* 春季：稀疏嫩绿叶团 + 粉色/紫色点缀 */}
      {season === 'spring' && mainGeo && (
        <>
          <mesh castShadow receiveShadow position={[0, 0.45, 0]} geometry={mainGeo}>
            <meshStandardMaterial vertexColors flatShading roughness={0.9} />
          </mesh>
          <mesh castShadow receiveShadow position={[-0.5 + shrubVariant.ball1_dx, 0.32 + shrubVariant.ball1_dy, 0.15]}>
            <icosahedronGeometry args={[0.40, 0]} />
            <meshStandardMaterial color="#F4B3C1" flatShading />
          </mesh>
          <mesh castShadow receiveShadow position={[0.48 + shrubVariant.ball2_dx, 0.28 + shrubVariant.ball2_dy, -0.12]}>
            <icosahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial color="#D4BEE2" flatShading />
          </mesh>
          {([
            [0.3, 0.6, 0.2], [-0.3, 0.5, 0.3], [0.1, 0.8, -0.3], [-0.2, 0.65, 0.1],
          ] as [number, number, number][]).map((p, i) => (
            <mesh key={i} castShadow position={p}>
              <icosahedronGeometry args={[0.18, 0]} />
              <meshStandardMaterial color="#B9E97A" flatShading />
            </mesh>
          ))}
        </>
      )}

      {/* 夏季：蓬松三球 */}
      {season === 'summer' && mainGeo && (
        <>
          <mesh castShadow receiveShadow position={[0, 0.45, 0]} geometry={mainGeo}>
            <meshStandardMaterial vertexColors flatShading roughness={0.9} />
          </mesh>
          <mesh castShadow receiveShadow position={[-0.5 + shrubVariant.ball1_dx, 0.32 + shrubVariant.ball1_dy, 0.15]}>
            <icosahedronGeometry args={[0.40, 0]} />
            <meshStandardMaterial color="#7CC471" flatShading />
          </mesh>
          <mesh castShadow receiveShadow position={[0.48 + shrubVariant.ball2_dx, 0.28 + shrubVariant.ball2_dy, -0.12]}>
            <icosahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial color="#4A8040" flatShading />
          </mesh>
        </>
      )}

      {/* 秋季：橙红稀疏球 */}
      {season === 'autumn' && mainGeo && (
        <>
          <mesh castShadow receiveShadow position={[0, 0.45, 0]} geometry={mainGeo}>
            <meshStandardMaterial vertexColors flatShading roughness={0.9} />
          </mesh>
          <mesh castShadow receiveShadow position={[-0.5 + shrubVariant.ball1_dx, 0.32 + shrubVariant.ball1_dy, 0.15]}>
            <icosahedronGeometry args={[0.40, 0]} />
            <meshStandardMaterial color="#F2934F" flatShading />
          </mesh>
          <mesh castShadow receiveShadow position={[0.48 + shrubVariant.ball2_dx, 0.28 + shrubVariant.ball2_dy, -0.12]}>
            <icosahedronGeometry args={[0.36, 0]} />
            <meshStandardMaterial color="#E6D760" flatShading />
          </mesh>
        </>
      )}

      {/* 冬季：只剩短树干枝桠 */}
      {season === 'winter' && (
        <>
          <mesh castShadow position={[0.2, 0.55, 0]} rotation={[0, 0, -0.6]}>
            <cylinderGeometry args={[0.03, 0.01, 0.35, 3]} />
            <meshStandardMaterial color="#7A6248" flatShading />
          </mesh>
          <mesh castShadow position={[-0.2, 0.45, 0]} rotation={[0, 0, 0.6]}>
            <cylinderGeometry args={[0.03, 0.01, 0.35, 3]} />
            <meshStandardMaterial color="#FFFFFF" flatShading />
          </mesh>
        </>
      )}
    </group>
  );
};
