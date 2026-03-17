import React from 'react';
import { useFrame, useThree } from '@react-three/fiber';

export const CameraController = () => {
  const { controls } = useThree();

  useFrame(() => {
    if (!controls) return;
    const ctrl = controls as any;
    const target = ctrl.target;

    // 1. Clamp target to be strictly inside a reasonable radius
    const targetR = Math.sqrt(target.x * target.x + target.z * target.z);
    if (targetR > 15) {
      target.x = (target.x / targetR) * 15;
      target.z = (target.z / targetR) * 15;
    }

    // 2. Allow slight vertical panning (up to 2, down to -5)
    if (target.y > 2) target.y = 2;
    if (target.y < -5) target.y = -5;
  });

  return null;
};
