import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const House = ({ barkTex, thatchTex, season, timeOfDay, houseState, position = [10, 0, 8] as [number, number, number] }: { barkTex: THREE.CanvasTexture, thatchTex: THREE.CanvasTexture, season: string, timeOfDay: number, houseState: React.MutableRefObject<{ inside: number, nearDoor: number }>, position?: [number, number, number] }) => {
  const doorGroupRef = useRef<THREE.Group>(null);
  const windowMatRef1 = useRef<THREE.MeshStandardMaterial>(null);
  const windowMatRef2 = useRef<THREE.MeshStandardMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const baseColor = useMemo(() => new THREE.Color('#111827'), []); // 深色玻璃
  const onColor = useMemo(() => new THREE.Color('#ffcc80'), []);

  useFrame((state, delta) => {
    const targetDoorAngle = houseState.current.nearDoor > 0 ? -Math.PI / 2 : 0;
    if (doorGroupRef.current) {
      doorGroupRef.current.rotation.y = THREE.MathUtils.lerp(doorGroupRef.current.rotation.y, targetDoorAngle, delta * 5);
    }
    const shouldLightBeOn = houseState.current.inside > 0 && ((timeOfDay >= 20 && timeOfDay < 23.5) || (timeOfDay >= 5 && timeOfDay < 6.5));
    const targetIntensity = shouldLightBeOn ? 1 : 0;
    
    if (lightRef.current) {
      lightRef.current.intensity = THREE.MathUtils.lerp(lightRef.current.intensity, targetIntensity * 2.0, delta * 2);
    }
    
    if (windowMatRef1.current && windowMatRef2.current) {
      const currentEmissive = windowMatRef1.current.emissiveIntensity;
      const newEmissive = THREE.MathUtils.lerp(currentEmissive, targetIntensity, delta * 2);
      windowMatRef1.current.emissiveIntensity = newEmissive;
      windowMatRef2.current.emissiveIntensity = newEmissive;
      
      windowMatRef1.current.color.lerpColors(baseColor, onColor, newEmissive);
      windowMatRef2.current.color.lerpColors(baseColor, onColor, newEmissive);
    }
  });

  const wallColor = season === 'winter' ? '#6B7280' : '#8B8C89'; // 石灰墙面
  const roofColor = season === 'winter' ? '#E5E7EB' : '#374151'; // 深石板瓦
  const woodColor = '#4B3E31'; // 深色原木
  const foundationColor = '#4B5563'; // 坚固石砌地基

  return (
    <group position={position} scale={1.6}>
      {/* --- 石砌地基 (Stone Foundation) --- */}
      <mesh castShadow receiveShadow position={[0, 0.4, 0]}>
        <boxGeometry args={[6.8, 0.8, 4.2]} />
        <meshStandardMaterial color={foundationColor} flatShading />
      </mesh>

      {/* --- 主楼 (Main Wing) --- */}
      <mesh castShadow receiveShadow position={[0, 2.0, -0.5]}>
        <boxGeometry args={[3.2, 2.4, 2.8]} />
        <meshStandardMaterial map={barkTex} color={wallColor} flatShading />
      </mesh>
      {/* 主楼深色坡顶 */}
      <mesh castShadow receiveShadow position={[0, 3.8, -0.5]} rotation={[0, Math.PI / 4, 0]}>
        <cylinderGeometry args={[0, 2.6, 1.8, 4]} />
        <meshStandardMaterial color={roofColor} flatShading />
      </mesh>

      {/* --- 左侧翼楼 (Left Wing) --- */}
      <mesh castShadow receiveShadow position={[-2.4, 1.6, 0]}>
        <boxGeometry args={[2.0, 1.6, 2.2]} />
        <meshStandardMaterial map={barkTex} color={wallColor} flatShading />
      </mesh>
      <mesh castShadow receiveShadow position={[-2.4, 2.8, 0]} rotation={[0, Math.PI / 4, 0]}>
        <cylinderGeometry args={[0, 1.8, 1.0, 4]} />
        <meshStandardMaterial color={roofColor} flatShading />
      </mesh>

      {/* --- 右侧阳光房 (Right Glasshouse Wing) --- */}
      <mesh castShadow receiveShadow position={[2.4, 1.5, 0.2]}>
        <boxGeometry args={[2.0, 1.4, 2.0]} />
        <meshStandardMaterial color={woodColor} flatShading />
      </mesh>
      <mesh castShadow receiveShadow position={[2.4, 2.6, 0.2]} rotation={[0, Math.PI / 4, 0]}>
        <cylinderGeometry args={[0, 1.8, 0.8, 4]} />
        <meshStandardMaterial color={roofColor} flatShading />
      </mesh>

      {/* --- 巨型砖石烟囱 (Massive Chimney) --- */}
      <mesh castShadow receiveShadow position={[-1.2, 2.8, -1.8]}>
        <boxGeometry args={[0.8, 4.0, 0.8]} />
        <meshStandardMaterial color={foundationColor} flatShading />
      </mesh>
      <mesh castShadow receiveShadow position={[-1.2, 4.9, -1.8]}>
        <boxGeometry args={[1.0, 0.2, 1.0]} />
        <meshStandardMaterial color="#1F2937" flatShading />
      </mesh>

      {/* --- 大面积落地窗 (Emissive Windows) --- */}
      <mesh position={[0, 1.8, 0.91]}>
        <boxGeometry args={[1.6, 1.2, 0.1]} />
        <meshStandardMaterial ref={windowMatRef1} color="#111827" emissive="#ffb74d" emissiveIntensity={0} flatShading />
      </mesh>
      <mesh position={[-2.4, 1.6, 1.11]}>
        <boxGeometry args={[0.8, 0.8, 0.1]} />
        <meshStandardMaterial ref={windowMatRef2} color="#111827" emissive="#ffb74d" emissiveIntensity={0} flatShading />
      </mesh>
      {/* 阳光房玻璃 */}
      <mesh position={[2.4, 1.5, 1.21]}>
        <boxGeometry args={[1.6, 1.0, 0.1]} />
        <meshStandardMaterial color="#111827" transparent opacity={0.6} flatShading />
      </mesh>
      
      {/* --- 门廊与大门 (Porch & Door) --- */}
      <mesh castShadow receiveShadow position={[0, 0.8, 1.6]}>
        <boxGeometry args={[2.4, 0.1, 1.2]} />
        <meshStandardMaterial color={woodColor} flatShading />
      </mesh>
      <group position={[-0.4, 1.4, 0.92]} ref={doorGroupRef}>
        <mesh position={[0.4, 0, 0]}>
          <boxGeometry args={[0.8, 1.4, 0.1]} />
          <meshStandardMaterial color="#3E2723" flatShading />
        </mesh>
      </group>

      {/* 门前厚重石阶 */}
      {Array.from({ length: 4 }).map((_, i) => (
        <mesh castShadow receiveShadow position={[0, 0.7 - i * 0.2, 2.4 + i * 0.3]} key={`stair-${i}`}>
          <boxGeometry args={[1.6, 0.2, 0.4]} />
          <meshStandardMaterial color={foundationColor} flatShading />
        </mesh>
      ))}

      <pointLight ref={lightRef} position={[0, 2.0, 1.5]} color="#ffcc80" intensity={0} distance={15} />
    </group>
  );
};
