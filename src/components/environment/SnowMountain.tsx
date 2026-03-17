import React, { useMemo } from 'react';
import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';

const noise3D = createNoise3D();

function makeMountainGeo(radius: number, detail: number, heightScale: number, noiseStrength: number, season: string) {
  const base = new THREE.IcosahedronGeometry(radius, detail);
  const geo = base.toNonIndexed();
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const color = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    
    // 形态：更宽厚的底部，柔和拉伸顶部
    if (y > 0) y *= heightScale;
    else {
      // 底部散开，使其更好地融入地形
      x *= 1.2;
      z *= 1.2;
      y *= 0.15;
    }

    // Noise扰动，水平扰动减小，纵向起伏稍大
    const n = noise3D(x * 0.12, y * 0.1, z * 0.12) + noise3D(x * 0.3, y * 0.2, z * 0.3) * 0.4;
    x += x * n * (noiseStrength * 0.1); 
    y += Math.abs(y * n * (noiseStrength * 1.2)); // 保证山体始终向上生长
    z += z * n * (noiseStrength * 0.1);
    
    pos.setXYZ(i, x, y, z);

    // 顶点着色 - 自然过渡：雪顶 -> 冰岩 -> 底部灰岩 (与岛屿主体的 #2B2D42 融合)
    // 所有季节都保持雪顶，冬季雪线更低
    const snowLine = season === 'winter' ? 1.5 : 4.0;
    const peakLine = season === 'winter' ? 3.0 : 6.0;

    if (y > peakLine) {
      color.set('#F9FAFB'); // 纯白雪顶
    } else if (y > snowLine) {
      // 雪线到山峰的插值过渡 (浅灰到纯白)
      const t = (y - snowLine) / (peakLine - snowLine);
      color.lerpColors(new THREE.Color('#9CA3AF'), new THREE.Color('#F9FAFB'), t);
    } else if (y > 0.5) {
      // 底部基座到雪线的插值 (深灰到浅灰)
      const t = (y - 0.5) / (snowLine - 0.5);
      color.lerpColors(new THREE.Color('#374151'), new THREE.Color('#9CA3AF'), t);
    } else {
      // 根部直接融入岛屿岩石色
      color.set('#2B2D42'); 
    }

    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export const SnowMountain = ({ position = [-16, 0, -14] as [number, number, number], season }: { position?: [number, number, number]; season: string }) => {
  // 极致放大山峰，形成宏伟的背景墙
  const geos = useMemo(() => ({
    main:  makeMountainGeo(12.0, 6, 2.5,  0.45, season),   // 主峰横向大幅拓宽，高度拉伸
    sec:   makeMountainGeo(8.5, 5, 2.0,  0.40, season),    // 次峰
    spur:  makeMountainGeo(6.0, 4, 1.8,  0.35, season),    // 岩角过渡
    trans1: makeMountainGeo(7.0, 4, 1.2, 0.40, season),
    trans2: makeMountainGeo(6.5, 4, 1.0, 0.45, season),
    trans3: makeMountainGeo(8.0, 4, 0.8, 0.35, season),
  }), [season]);

  const footRocks = [
    [8, 0.2, 10, 1.5, 0.5], [-10, 0.2, 8, 1.2, 1.4],
    [12, 0.2, -4, 1.8, 2.1], [-8, 0.2, -8, 1.1, 0.8],
    [3, 0.2, 12, 1.4, 1.9], [-12, 0.2, 0, 1.6, 3.0],
  ] as [number, number, number, number, number][];

  return (
    <group position={position}>
      {/* 核心巨脉 */}
      <mesh castShadow receiveShadow geometry={geos.main}>
        <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0.1} />
      </mesh>
      <mesh castShadow receiveShadow geometry={geos.sec} position={[10, 0, 6]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0.1} />
      </mesh>
      <mesh castShadow receiveShadow geometry={geos.spur} position={[-8, 0, -5]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0.1} />
      </mesh>
      
      {/* 根基巨石 */}
      {footRocks.map(([x, y, z, s, ry], i) => (
        <mesh key={i} castShadow receiveShadow position={[x, y, z]} rotation={[0, ry, 0]}>
          <icosahedronGeometry args={[s, 1]} />
          <meshStandardMaterial color="#222527" flatShading roughness={0.9} />
        </mesh>
      ))}
      
      {/* 过渡丘脊 */}
      <mesh castShadow receiveShadow geometry={geos.trans1} position={[-10, -0.5, 8]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow geometry={geos.trans2} position={[12, -0.5, -3]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow geometry={geos.trans3} position={[2, -0.5, 10]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
    </group>
  );
};
