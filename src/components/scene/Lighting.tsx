import React from 'react';
import * as THREE from 'three';

export const Lighting = ({ timeOfDay, season, sunAngle }: { timeOfDay: number, season: string, sunAngle: number }) => {
  const sunX = Math.cos(sunAngle) * 50;
  const sunY = Math.sin(sunAngle) * 50;
  const sunZ = Math.sin(sunAngle) * 20; // Slight tilt

  const elevation = Math.sin(sunAngle);

  // Smooth lighting transitions
  const lightColor = new THREE.Color();
  const ambientColor = new THREE.Color();

  if (timeOfDay >= 4 && timeOfDay < 6) { // Dawn (Blue hour to Sunrise)
    const t = (timeOfDay - 4) / 2;
    lightColor.lerpColors(new THREE.Color('#6888A8'), new THREE.Color('#E8C8A8'), t);
    ambientColor.lerpColors(new THREE.Color('#283848'), new THREE.Color('#C8B098'), t);
  } else if (timeOfDay >= 6 && timeOfDay < 8) { // Sunrise to Day
    const t = (timeOfDay - 6) / 2;
    lightColor.lerpColors(new THREE.Color('#E8C8A8'), new THREE.Color('#F8F4EE'), t);
    ambientColor.lerpColors(new THREE.Color('#C8B098'), new THREE.Color('#F0EDE8'), t);
  } else if (timeOfDay >= 8 && timeOfDay < 16) { // Day
    lightColor.set('#F8F4EE');
    ambientColor.set('#F0EDE8');
  } else if (timeOfDay >= 16 && timeOfDay < 18) { // Day to Sunset
    const t = (timeOfDay - 16) / 2;
    lightColor.lerpColors(new THREE.Color('#F8F4EE'), new THREE.Color('#E0B888'), t);
    ambientColor.lerpColors(new THREE.Color('#F0EDE8'), new THREE.Color('#5a3b2c'), t);
  } else if (timeOfDay >= 18 && timeOfDay < 19.5) { // Sunset to Blue hour
    const t = (timeOfDay - 18) / 1.5;
    lightColor.lerpColors(new THREE.Color('#E0B888'), new THREE.Color('#6888A8'), t);
    ambientColor.lerpColors(new THREE.Color('#5a3b2c'), new THREE.Color('#1a2b3c'), t);
  } else if (timeOfDay >= 19.5 && timeOfDay < 21) { // Blue hour to Night
    const t = (timeOfDay - 19.5) / 1.5;
    lightColor.lerpColors(new THREE.Color('#6888A8'), new THREE.Color('#051020'), t);
    ambientColor.lerpColors(new THREE.Color('#1a2b3c'), new THREE.Color('#101825'), t);
  } else { // Night
    lightColor.set('#051020');
    ambientColor.set('#101825'); // 避免死黑，使用深邃太空蓝
  }

  const sunLightIntensity = Math.max(0, elevation + 0.2) * 2.2; // 强化阳光直射，使切面光影更锐利

  return (
    <>
      <ambientLight intensity={0.6} color={ambientColor} /> {/* 稍微增加环境光，避免去掉薄雾后暗部过死 */}

      {/* Sun Light */}
      {sunLightIntensity > 0.01 && (
        <directionalLight
          position={[sunX, sunY, sunZ]}
          intensity={sunLightIntensity}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-far={100}
          shadow-camera-left={-35}
          shadow-camera-right={35}
          shadow-camera-top={35}
          shadow-camera-bottom={-35}
          shadow-bias={-0.001}
          color={lightColor}
        />
      )}

      {/* Moon Light: 强化月光存在感，投射清冷阴影 */}
      {elevation < 0.1 && (
        <directionalLight
          position={[-sunX, -sunY, -sunZ]}
          intensity={Math.max(0, -elevation) * 0.8}
          color="#a0c4ff"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-far={100}
          shadow-camera-left={-35}
          shadow-camera-right={35}
          shadow-camera-top={35}
          shadow-camera-bottom={-35}
          shadow-bias={-0.001}
        />
      )}
    </>
  );
};
