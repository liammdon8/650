import React, { useState, Suspense, useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { Loader } from '@react-three/drei';
import * as THREE from 'three';
import { FastForward, RefreshCcw } from 'lucide-react';
import { SEASONS, SEASON_NAMES } from './constants/seasons';
import { Scene } from './components/scene/Scene';

export default function App() {
  const [seasonIndex, setSeasonIndex] = useState(0);
  const season = SEASONS[seasonIndex];

  // 存储 Scene 注册进来的旋转触发函数
  const triggerSeasonChange = useRef<(() => void) | null>(null);
  
  // 存储时间流速控制
  const timeControlRef = useRef<{ setFastForward: (val: boolean) => void } | null>(null);

  // 用 React 合成事件处理双击/双指点击（替代原来污染全局 window 的方式）
  const lastPointerDownTime = useRef(0);
  const handlePointerDown = () => {
    const now = Date.now();
    // 两次点击间隔小于 400ms 则判定为双击
    if (now - lastPointerDownTime.current < 400) {
      triggerSeasonChange.current?.();
      lastPointerDownTime.current = 0; // 重置
    } else {
      lastPointerDownTime.current = now;
    }
  };

  return (
    <div 
      id="app-bg" 
      className="w-full h-screen select-none transition-colors duration-1000"
      onPointerDown={handlePointerDown}
    >
      <Canvas
        shadows
        camera={{ position: [24, 36, 100], fov: 45 }}
        gl={{ alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
      >
        <Suspense fallback={null}>
          <Scene
            season={season}
            onRegisterTrigger={(fn) => { triggerSeasonChange.current = fn; }}
            onSeasonAdvance={() => setSeasonIndex((prev) => (prev + 1) % 4)}
            onRegisterTimeControl={(ctrl) => { timeControlRef.current = ctrl; }}
          />
        </Suspense>
      </Canvas>
      <Loader />

      {/* Lightweight UI Overlay */}
      <div className="absolute top-16 left-8 text-white/90 font-sans pointer-events-none">
        <h1 className="text-4xl font-light tracking-widest uppercase">650号小宇宙</h1>
        <p className="text-xs font-light tracking-wider opacity-70 mt-2">UNIVERSE 650</p>
        <div className="mt-6 flex items-center gap-3 text-xs font-light tracking-wide">
          <span className="w-8 h-[1px] bg-white/50"></span>
          <span>SEASON: {SEASON_NAMES[season].toUpperCase()}</span>
        </div>
      </div>

      {/* Nimble Control Buttons */}
      <div className="absolute bottom-10 left-10 flex gap-4 pointer-events-auto">
        <button
          className="group flex items-center justify-center w-12 h-12 rounded-full bg-white/5 backdrop-blur-md border border-white/10 hover:bg-white/20 transition-all active:scale-95 cursor-pointer"
          onPointerDown={(e) => {
            e.preventDefault(); // 阻止触发3D场景拖动
            e.stopPropagation();
            timeControlRef.current?.setFastForward(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            timeControlRef.current?.setFastForward(false);
          }}
          onPointerLeave={(e) => {
            e.stopPropagation();
            timeControlRef.current?.setFastForward(false);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          title="长按加速时间"
        >
          <FastForward className="w-5 h-5 text-white/70 group-hover:text-white transition-colors" />
        </button>

        <button
          className="group flex items-center justify-center w-12 h-12 rounded-full bg-white/5 backdrop-blur-md border border-white/10 hover:bg-white/20 transition-all active:scale-95 cursor-pointer"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerSeasonChange.current?.();
          }}
          title="切换季节"
        >
          <RefreshCcw className="w-5 h-5 text-white/70 group-hover:text-white transition-colors" />
        </button>
      </div>
    </div>
  );
}
