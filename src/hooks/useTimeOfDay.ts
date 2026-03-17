import { useState, useRef, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const useTimeOfDay = () => {
  // Time state: 0 to 24 hours, start at 10.0 (Bright morning/Midday)
  const [timeOfDay, setTimeOfDay] = useState(10.0);
  
  // 零分配平滑插值引擎：完全静止与长按加速
  // 默认完全静止 (0)，加速时每秒流逝 3 小时游戏时间
  const currentSpeedMultiplier = useRef(0);
  const targetSpeedMultiplier = useRef(0);

  // 提供给外部控制的接口，解耦全局事件
  const setFastForward = useCallback((isFastForwarding: boolean) => {
    targetSpeedMultiplier.current = isFastForwarding ? 3.0 : 0;
  }, []);

  useFrame((state, delta) => {
    // 平滑插值流速（Delta Lerp）
    currentSpeedMultiplier.current = THREE.MathUtils.lerp(
      currentSpeedMultiplier.current, 
      targetSpeedMultiplier.current, 
      delta * 4
    );
    
    if (currentSpeedMultiplier.current > 0.001) {
      setTimeOfDay(prev => (prev + delta * currentSpeedMultiplier.current) % 24);
    }
  });

  return { timeOfDay, setFastForward };
};
