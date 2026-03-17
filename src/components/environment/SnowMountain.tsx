import React, { useMemo } from 'react';
import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';

const noise3D = createNoise3D();

function makeMountainGeo(radius: number, detail: number, heightScale: number, noiseStrength: number, season: string) {
  // 保持极低的细分数（detail=3或4），以展现极致的尖锐多面美学
  const base = new THREE.IcosahedronGeometry(radius, detail);
  const geo = base.toNonIndexed();
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const color = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    
    // 形态：彻底抛弃“平滑过渡”，采用绝对暴力的纵向拉伸，创造险峻孤峰
    if (y > 0) {
      y *= heightScale * 1.5; 
    } else {
      // 底部散开，向外极度膨胀形成宽广的底座
      x *= 1.8;
      z *= 1.8;
      y *= 0.1;
    }

    // Noise扰动：克制高频噪波，恢复巨大的多边形切面光影
    const n = noise3D(x * 0.15, y * 0.15, z * 0.15) * 0.8 + noise3D(x * 0.4, y * 0.4, z * 0.4) * 0.3;
    
    x += x * n * noiseStrength; 
    // 纵向撕裂感拉回，避免过度碎裂的“玻璃渣”感
    if (y > 0) {
      y += y * n * (noiseStrength * 1.2);
    }
    z += z * n * noiseStrength;
    
    pos.setXYZ(i, x, y, z);

    // 颜色渲染逻辑：恢复大面积极简白雪风格
    const snowLine = season === 'winter' ? -1.0 : 2.5; // 雪线大幅下调，让白雪覆盖更广
    const peakLine = season === 'winter' ? 0.0 : 4.0;

    if (y > peakLine) {
      color.set('#F9FAFB'); // 纯白雪顶
    } else if (y > snowLine) {
      const t = (y - snowLine) / (peakLine - snowLine);
      color.lerpColors(new THREE.Color('#9CA3AF'), new THREE.Color('#F9FAFB'), t);
    } else if (y > -2.0) {
      const t = (y - -2.0) / (snowLine - -2.0);
      color.lerpColors(new THREE.Color('#2B2D42'), new THREE.Color('#9CA3AF'), t);
    } else {
      color.set('#2B2D42'); // 根部深色岩层
    }

    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export const SnowMountain = ({ position = [-16, 0, -14] as [number, number, number], season }: { position?: [number, number, number]; season: string }) => {
  // 恢复硬朗美学：极低细节度 (detail=3)，极高拉伸比
  const geos = useMemo(() => ({
    main:   makeMountainGeo(10.0, 3, 2.8, 0.6, season),   // 主峰：如刺天长剑
    sec1:   makeMountainGeo(7.5,  3, 2.2, 0.5, season),   // 左侧次峰
    sec2:   makeMountainGeo(6.0,  3, 2.0, 0.6, season),   // 右前次峰
    base1:  makeMountainGeo(8.0,  3, 0.6, 0.7, season),   // 宽阔的垫脚石
    base2:  makeMountainGeo(9.0,  3, 0.4, 0.8, season),   // 后方包裹石
  }), [season]);

  return (
    <group position={position}>
      {/* 核心巨脉 - 互相交错堆叠，形成多面刺状结构 */}
      <mesh castShadow receiveShadow geometry={geos.main} position={[0, 0, 0]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0.1} />
      </mesh>
      
      <mesh castShadow receiveShadow geometry={geos.sec1} position={[-4, 0, 4]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0.1} />
      </mesh>

      <mesh castShadow receiveShadow geometry={geos.sec2} position={[5, 0, 2]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0.1} />
      </mesh>
      
      <mesh castShadow receiveShadow geometry={geos.base1} position={[6, -1, 5]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>

      <mesh castShadow receiveShadow geometry={geos.base2} position={[-7, -1, -5]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
    </group>
  );
};
