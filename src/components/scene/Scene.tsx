import React, { useRef, useEffect, useState, useMemo } from 'react';
import { OrbitControls, Sky } from '@react-three/drei';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useProceduralTextures } from '../../hooks/useProceduralTextures';
import { useTimeOfDay } from '../../hooks/useTimeOfDay';
import { Island } from '../environment/Island';
import { House } from '../environment/House';
import { Flora, VEGETATION_CONFIG } from '../environment/Vegetation';
import { Snowman } from '../environment/Snowman';
import { FloatingRocks } from '../environment/FloatingRocks';
import { Cloud } from '../environment/Cloud';
import { SnowMountain } from '../environment/SnowMountain';
import { Pond } from '../environment/Pond';
import { Campfire } from '../environment/Campfire';
import { WeatherParticles } from '../weather/WeatherParticles';
import { XBotCharacter } from '../characters/XBotCharacter';
import { FoxCharacter } from '../characters/FoxCharacter';
import { CameraController } from '../camera/CameraController';
import { Lighting } from './Lighting';

// ─── 粒子数据结构 ───────────────────────────────────────────────────────────────
interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  maxAge: number;
  scale: number;
}

// ─── ParticleSystem 内部组件 ────────────────────────────────────────────────────
const ParticleSystem = ({
  particlesRef,
  season,
}: {
  particlesRef: React.MutableRefObject<Particle[]>;
  season: string;
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const gravity = -9.8;

  const particleColor =
    season === 'spring' ? '#F4B3C1'
    : season === 'summer' ? '#8BD66E'
    : season === 'autumn' ? '#E6D760'
    : '#FFFFFF';

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const ps = particlesRef.current;
    if (ps.length === 0) {
      meshRef.current.count = 0;
      return;
    }

    let activeCount = 0;

    // Zero-Allocation: 原地突变，不使用 .filter() 产生垃圾回收
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.age > p.maxAge) continue; // 直接跳过死亡粒子

      p.age += delta;
      p.velocity.y += gravity * delta;
      p.position.addScaledVector(p.velocity, delta);

      const lifeRatio = p.age / p.maxAge;
      const currentScale = p.scale * (1 - lifeRatio * 0.8);
      const opacity = 1 - lifeRatio;

      dummy.position.copy(p.position);
      dummy.scale.setScalar(Math.max(0, currentScale * opacity));
      dummy.rotation.set(p.age * 2, p.age * 3, p.age * 1.5);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(activeCount, dummy.matrix);
      activeCount++;
    }

    meshRef.current.count = activeCount;
    if (activeCount > 0) {
      meshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, 80]}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={particleColor} flatShading />
    </instancedMesh>
  );
};

// ==========================================
// 1. 独立的环境控制器 (解决性能与越界问题)
// ==========================================
const EnvironmentController = ({ timeOfDay }: { timeOfDay: number }) => {
  const fogRef = useRef<THREE.Fog>(null);
  const targetFogColor = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    // 根据 timeOfDay 计算当前颜色 (纯计算，不触发重渲染)
    let topColor = '', bottomColor = '', fColor = '';
    
    if (timeOfDay >= 4 && timeOfDay < 6) { 
      topColor = '#6888A8'; bottomColor = '#E8C8A8'; fColor = '#a0b4c8';
    } else if (timeOfDay >= 6 && timeOfDay < 16) { 
      topColor = '#5090C0'; bottomColor = '#80C0D0'; fColor = '#90D480';
    } else if (timeOfDay >= 16 && timeOfDay < 19) { 
      topColor = '#ffd166'; bottomColor = '#ff7b54'; fColor = '#ff9966';
    } else if (timeOfDay >= 19 && timeOfDay < 20.5) { 
      topColor = '#2a3b4c'; bottomColor = '#6888A8'; fColor = '#4a5b6c';
    } else { 
      topColor = '#050a15'; bottomColor = '#101525'; fColor = '#101525';
    }

    // 1. 帧驱动更新 Fog 颜色 (平滑过渡)
    if (fogRef.current) {
      targetFogColor.set(fColor);
      fogRef.current.color.lerp(targetFogColor, 0.05); // 平滑插值
    }

    // 2. 更新 DOM 样式 (直接操作，但移出 React 生命周期)
    const el = document.getElementById('app-bg');
    if (el) {
      el.style.background = `linear-gradient(to bottom, ${topColor}, ${bottomColor})`;
    }
  });

  return null; // 移除了 <fog> 组件
};

// ==========================================
// 2. 岛屿骨架容器 (封装动画与变换)
// ==========================================
const IslandRig = React.forwardRef<THREE.Group, { 
  children: React.ReactNode
}>((props, ref) => {
  const breatheGroupRef = useRef<THREE.Group>(null);
  
  // 呼吸动画
  useFrame(({ clock }) => {
    if (breatheGroupRef.current) {
      breatheGroupRef.current.position.y = Math.sin(clock.elapsedTime * 1.2) * 0.4;
    }
  });

  return (
    <group ref={breatheGroupRef}>
      <group ref={ref}>
        {props.children}
      </group>
    </group>
  );
});

// ==========================================
// 3. 场景主调度器 (Orchestrator)
// ==========================================
export const Scene = ({
  season,
  onRegisterTrigger,
  onSeasonAdvance,
  onRegisterTimeControl,
}: {
  season: string;
  onRegisterTrigger: (fn: () => void) => void;
  onSeasonAdvance: () => void;
  onRegisterTimeControl: (ctrl: { setFastForward: (val: boolean) => void }) => void;
}) => {
  const { barkTex, thatchTex } = useProceduralTextures(season);
  const houseState = useRef({ inside: 0, nearDoor: 0 });
  const { timeOfDay, setFastForward } = useTimeOfDay();

  // 暴露时间控制给 App.tsx
  useEffect(() => {
    onRegisterTimeControl({ setFastForward });
  }, [setFastForward, onRegisterTimeControl]);

  const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
  const sunX = Math.cos(sunAngle) * 50;
  const sunY = Math.sin(sunAngle) * 50;
  const sunZ = Math.sin(sunAngle) * 20;

  // Island mesh ref：供 Raycaster 使用
  const islandRef = useRef<THREE.Mesh>(null);

  // 旋转 group ref
  const islandGroupRef = useRef<THREE.Group>(null);

  // 旋转状态（用 ref 避免触发重渲染）
  const rotationState = useRef({
    spinning: false,
    angle: 0,
    seasonSwitched: false,
  });

  // Xbot 当前物理坐标同步，用于狐狸跟随
  const xbotPosRef = useRef(new THREE.Vector3(4, 0, 0));

  // 粒子数组（用 ref 避免触发重渲染）
  const particles = useRef<Particle[]>([]);

  // placed 为 true 时才渲染地面物体，避免所有东西在 y=0 处闪烁一帧
  const [placed, setPlaced] = useState(false);
  // 贴地后的所有坐标存在 ref 里（不需要触发重渲染）
  const positions = useRef<Record<string, [number, number, number]>>({});

  // 用 ref 追踪最新的 season，避免触发函数闭包陈旧值问题
  const seasonRef = useRef(season);
  useEffect(() => { seasonRef.current = season; }, [season]);

  // 生成粒子函数
  const spawnParticles = (currentSeason: string) => {
    const count = 80;
    const newParticles: Particle[] = [];

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 12;
      const startX = Math.cos(angle) * r;
      const startZ = Math.sin(angle) * r;
      const startY = 0.5 + Math.random() * 1.5;

      const outSpeed = 6 + Math.random() * 8;
      const upSpeed = 4 + Math.random() * 5;
      const velX = Math.cos(angle) * outSpeed;
      const velZ = Math.sin(angle) * outSpeed;
      const velY = upSpeed;

      newParticles.push({
        position: new THREE.Vector3(startX, startY, startZ),
        velocity: new THREE.Vector3(velX, velY, velZ),
        age: 0,
        maxAge: 1.5 + Math.random() * 1.0,
        scale: 0.08 + Math.random() * 0.12,
      });
    }

    void currentSeason;
    particles.current = newParticles;
  };

  // 注册触发函数（空依赖数组，只在 mount 时注册一次，内部通过 seasonRef 读取最新季节）
  useEffect(() => {
    onRegisterTrigger(() => {
      if (rotationState.current.spinning) return;
      rotationState.current.spinning = true;
      rotationState.current.angle = 0;
      rotationState.current.seasonSwitched = false;
      spawnParticles(seasonRef.current);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── 确定性物理初始化 (消除异步轮询竞态，并支持无限植被动态吸附)
  useEffect(() => {
    if (islandRef.current) {
      islandRef.current.updateMatrixWorld(true);
      const rc = new THREE.Raycaster();
      const dn = new THREE.Vector3(0, -1, 0);
      const snap = (x: number, z: number, yOff = 0): [number, number, number] => {
        rc.set(new THREE.Vector3(x, 50, z), dn);
        const hits = rc.intersectObject(islandRef.current!);
        return [x, (hits[0]?.point.y ?? 0) + yOff, z];
      };
      
      const basePositions: Record<string, [number, number, number]> = {
        mountain:  snap(-18, -14, -2.5),  // 雪山左移后撤
        // 恢复巨大陨石坑后，湖底极限深度达 -8.4，这里我们在坑底上方抬升 6.2 米，
        // 使得水平面刚好在陨石坑中上部，形成宽广且深邃的“满水湖泊”
        pond:      snap(16, 10, 6.2),     
        house:     snap(-4, 0, 1.2),      // 别墅左移，紧靠森林
        xbot:      snap(-1, 4, 0),
        campfire:  snap(2, 6, 0.075),
        snowman:   snap(6, -2, 0),
      };

      // 动态读取并吸附整座暗森林的植被 (fb 数组格式为 [x, yOff, z])
      VEGETATION_CONFIG.forEach(v => {
        basePositions[v.posKey] = snap(v.fb[0], v.fb[2], v.fb[1]);
      });
      
      positions.current = basePositions;
      setPlaced(true);
    }
  }, []);

  // useFrame 仅负责纯净的渲染流旋转驱动
  useFrame((_, delta) => {
    const state = rotationState.current;
    if (!state.spinning || !islandGroupRef.current) return;

    const totalAngle = Math.PI * 2;
    const progress = Math.min(state.angle / totalAngle, 1); // 0 → 1，钳制到1

    const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic 位移曲线
    const DURATION = 1.8; // 总旋转时长（秒）
    state.angle += delta / DURATION * totalAngle; // 线性累加时间进度

    // 实际显示角度用 eased 曲线
    islandGroupRef.current.rotation.y = eased * totalAngle;

    // 180° 时切换季节（eased >= 0.5 对应视觉上转过一半）
    if (!state.seasonSwitched && eased >= 0.5) {
      state.seasonSwitched = true;
      onSeasonAdvance();
    }

    // 旋转完成（线性时间超过 1 个周期）
    if (state.angle >= totalAngle) {
      state.spinning = false;
      state.angle = 0;
      islandGroupRef.current.rotation.y = 0;
    }
  });

  // 读取坐标，没有则用 fallback
  const pos = (key: string, fallback: [number, number, number]): [number, number, number] =>
    positions.current[key] ?? fallback;

  return (
    <>
      <CameraController />
      
      <EnvironmentController timeOfDay={timeOfDay} />

      <Lighting timeOfDay={timeOfDay} season={season} sunAngle={sunAngle} />

      <IslandRig ref={islandGroupRef}>
        {/* Island：始终渲染，同时挂载 ref 供 Raycaster 使用 */}
        <Island ref={islandRef} season={season} />

        {/* 贴地完成后才渲染所有地面物体 */}
        {placed && (
          <group>
            {/* 雪山 */}
            <SnowMountain position={pos('mountain', [-12, 0, -10])} season={season} />

            {/* 池塘 */}
            <Pond position={pos('pond', [-6, -0.1, 8])} season={season} />

            {/* 小屋 */}
            <House
              barkTex={barkTex}
              thatchTex={thatchTex}
              season={season}
              timeOfDay={timeOfDay}
              houseState={houseState}
              position={pos('house', [3, 1.5, 2])}
            />

            {/* XBot 角色：白天巡逻，夜晚坐在篝火旁 */}
            <XBotCharacter
              position={pos('xbot', [4, 0, 0])}
              scale={1.8}
              timeOfDay={timeOfDay}
              islandMesh={islandRef}
              currentPosRef={xbotPosRef}
            />

            {/* 小狐狸跟随 XBot */}
            <FoxCharacter
              position={pos('xbot', [4, 0, 0])}
              scale={0.02}
              islandMesh={islandRef}
              targetPosRef={xbotPosRef}
              timeOfDay={timeOfDay}
            />

            {/* 篝火 */}
            <Campfire position={pos('campfire', [15, 0.075, 12])} timeOfDay={timeOfDay} />

            {/* 统一植被渲染系统：通过数据配置渲染多态植物，底层共享几何体 (Flyweight Pattern) */}
            {VEGETATION_CONFIG.map((v) => (
              <Flora
                key={v.id}
                type={v.type}
                position={pos(v.posKey, v.fb)}
                scale={v.scale}
                season={season}
              />
            ))}

            {/* 季节特效 */}
            <WeatherParticles season={season} />
            <Snowman season={season} position={pos('snowman', [2, 0, -3])} />

            {/* 悬浮岩石 */}
            <FloatingRocks />
          </group>
        )}
      </IslandRig>

      {/* 粒子系统 - 不随岛旋转，在世界坐标系中飞散 */}
      <ParticleSystem particlesRef={particles} season={season} />

      {/* 云朵：不受贴地影响，始终渲染 */}
      <Cloud position={[-16, 24, -8]} scale={2.2} orbitRadius={28} orbitSpeed={0.05} />
      <Cloud position={[12, 20, 8]}   scale={1.8} orbitRadius={35} orbitSpeed={0.03} />

      <OrbitControls
        makeDefault
        enablePan={true}
        maxDistance={350}
        minDistance={10}
        maxPolarAngle={Math.PI / 2 - 0.05} // 避免直接钻入地底
      />
    </>
  );
};
