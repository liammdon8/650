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

  // 采用业界标准的双击检测：直接使用原生 onDoubleClick，它天生能过滤掉拖拽（Pan/Rotate）操作。
  // 对于触摸设备，我们通过记录 onClick 的时间戳来实现“无拖拽”的安全双击判定。
  const lastClickTime = useRef(0);
  const handleSafeDoubleClick = () => {
    triggerSeasonChange.current?.();
  };

  const handleMobileDoubleTap = () => {
    const now = Date.now();
    if (now - lastClickTime.current < 400) {
      handleSafeDoubleClick();
      lastClickTime.current = 0;
    } else {
      lastClickTime.current = now;
    }
  };

  return (
    <div 
      id="app-bg" 
      className="w-full h-screen select-none transition-colors duration-1000"
      onDoubleClick={handleSafeDoubleClick}
      onClick={handleMobileDoubleTap} // onClick 只在没有发生拖拽时触发，完美避免了 OrbitControls 旋转时的误触
    >
      <Canvas
        shadows
        camera={{ position: [38, 48, 120], fov: 45 }}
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
