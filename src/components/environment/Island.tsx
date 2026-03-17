import React, { useMemo, useEffect, forwardRef, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { createNoise3D } from 'simplex-noise';
import * as THREE from 'three';

const noise3D = createNoise3D();

export const TERRAIN_MODIFIERS = [
  { id: 'lake', x: 16, z: 10, radius: 14.0, type: 'depression', factor: 0.6 }, // 巨大的湖泊在右侧
  { id: 'house_base', x: -4, z: 0, radius: 10, type: 'plateau', factor: 2.5 }, // 别墅平缓地基
  { id: 'mountain_base', x: -16, z: -14, radius: 18, type: 'plateau', factor: 4.5 }, // 左后方巨大的雪山基座
  { id: 'front_plains', x: 8, z: -4, radius: 12, type: 'plateau', factor: 1.5 }, // 门前平原
];

const SEASON_PALETTES = {
  // 诗意极简主义 (Poetic Minimalism) 四季情绪色盘
  spring: { grass: '#8DB872', rock: '#3A4B40', dirt: '#5C5440', tint: '#B5D19E' },
  summer: { grass: '#5DBB63', rock: '#1A241D', dirt: '#2A241D', tint: '#78C87A' }, // 浅绿且生机
  autumn: { grass: '#D4AF37', rock: '#4A3D36', dirt: '#73503C', tint: '#E6D270' }, // 褪去橙色，偏向金黄
  winter: { grass: '#F4F7F9', rock: '#526A7A', dirt: '#8C9EAB', tint: '#DCE8F0' },
};

export const Island = forwardRef<THREE.Mesh, { season: string }>(({ season }, ref) => {
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const targetColorsRef = useRef<Float32Array | null>(null);
  const targetTintRef = useRef<THREE.Color>(new THREE.Color(SEASON_PALETTES.summer.tint));
  const isInitialized = useRef(false);

  const { geometry, vertexTypes, randomOffsets } = useMemo(() => {
    // 增加细分数至 32，使庞大地形更加细腻
    const baseGeo = new THREE.IcosahedronGeometry(28, 32);
    const geo = baseGeo.toNonIndexed();
    const posAttr = geo.attributes.position;
    
    const vTypes = new Uint8Array(posAttr.count);
    const rOffsets = new Float32Array(posAttr.count);
    const colors = new Float32Array(posAttr.count * 3);

    for (let i = 0; i < posAttr.count; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i);
      let z = posAttr.getZ(i);

      x *= 1.35;

      if (y > 0) {
        y *= 0.18; // 顶部压得更平缓
      } else {
        const depth = Math.abs(y);
        if (depth < 3.5) {
          const shrink = 1 - depth * 0.015;
          x *= shrink; z *= shrink;
        } else {
          const normalizedDepth = (depth - 3.5) / 18.5;
          const shrink = Math.cos(normalizedDepth * Math.PI * 0.5); 
          x *= shrink; z *= shrink;
          y *= 0.75;
        }
      }

      const noiseVal = noise3D(x * 0.1, y * 0.1, z * 0.1) + noise3D(x * 0.3, y * 0.3, z * 0.3) * 0.3;
      x += x * noiseVal * 0.05;
      z += z * noiseVal * 0.05;
      y += 28 * noiseVal * 0.05;

      TERRAIN_MODIFIERS.forEach(mod => {
        const dist = Math.hypot(x - mod.x, z - mod.z);
        if (y > -2 && dist < mod.radius) {
          if (mod.type === 'depression') {
            y -= (mod.radius - dist) * mod.factor;
          } else if (mod.type === 'plateau') {
            const t = Math.max(0, 1 - dist / mod.radius);
            y = Math.max(y, mod.factor * t * t * (3 - 2 * t));
          }
        }
      });

      posAttr.setXYZ(i, x, y, z);
      rOffsets[i] = Math.random() * 0.1;

      if (y > -0.2) vTypes[i] = 2; // 草地
      else if (y > -3.5 && noiseVal > 0.2) vTypes[i] = 1; // 岩石
      else vTypes[i] = 0; // 泥土
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    return { geometry: geo, vertexTypes: vTypes, randomOffsets: rOffsets };
  }, []);

  useEffect(() => {
    return () => { geometry.dispose(); };
  }, [geometry]);

  // Target Color Calculation (Runs only on season change, highly efficient)
  useEffect(() => {
    const palette = SEASON_PALETTES[season as keyof typeof SEASON_PALETTES] || SEASON_PALETTES.summer;
    const targetColors = new Float32Array(vertexTypes.length * 3);
    
    const grassColor = new THREE.Color(palette.grass);
    const rockColor = new THREE.Color(palette.rock);
    const dirtColor = new THREE.Color(palette.dirt);
    const tempColor = new THREE.Color();
    const grassHighlight = new THREE.Color('#ffffff');
    const dirtShadow = new THREE.Color('#000000');

    for (let i = 0; i < vertexTypes.length; i++) {
      const type = vertexTypes[i];
      const offset = randomOffsets[i];
      
      if (type === 2) {
        tempColor.copy(grassColor).lerp(grassHighlight, offset * 0.8);
      } else if (type === 1) {
        tempColor.copy(rockColor).lerp(grassHighlight, offset * 0.5);
      } else {
        tempColor.copy(dirtColor).lerp(dirtShadow, offset * 1.5);
      }
      
      targetColors[i * 3] = tempColor.r;
      targetColors[i * 3 + 1] = tempColor.g;
      targetColors[i * 3 + 2] = tempColor.b;
    }
    
    targetTintRef.current.set(palette.tint);
    targetColorsRef.current = targetColors;

    // Instant copy on first render to prevent black flash
    if (!isInitialized.current) {
      const colorAttr = geometry.attributes.color;
      const currentColors = colorAttr.array as Float32Array;
      currentColors.set(targetColors);
      colorAttr.needsUpdate = true;
      
      if (materialRef.current) {
        materialRef.current.color.copy(targetTintRef.current);
      }
      isInitialized.current = true;
    }

  }, [season, geometry, vertexTypes, randomOffsets]);

  // Zero-Allocation Lerp Engine
  useFrame((_, delta) => {
    if (!targetColorsRef.current) return;
    
    const colorAttr = geometry.attributes.color;
    const currentColors = colorAttr.array as Float32Array;
    const targetColors = targetColorsRef.current;
    let needsUpdate = false;
    
    // Frame-rate independent lerp factor
    const lerpFactor = 1 - Math.exp(-3.5 * delta);

    for (let i = 0; i < currentColors.length; i++) {
      const diff = targetColors[i] - currentColors[i];
      if (Math.abs(diff) > 0.005) {
        currentColors[i] += diff * lerpFactor;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      colorAttr.needsUpdate = true;
    }

    if (materialRef.current) {
      materialRef.current.color.lerp(targetTintRef.current, lerpFactor);
    }
  });

  return (
    <mesh ref={ref} castShadow receiveShadow geometry={geometry}>
      <meshStandardMaterial ref={materialRef} vertexColors={true} flatShading={true} roughness={0.9} />
    </mesh>
  );
});

Island.displayName = 'Island';
