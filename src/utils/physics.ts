import * as THREE from 'three';

// 模块级单例，实现Zero-Allocation（零垃圾回收分配）
// 避免每个角色/物体都在 hook 中独自创建 Raycaster 和 Vector3
const sharedRaycaster = new THREE.Raycaster();
const downVec = new THREE.Vector3(0, -1, 0);
const rayStart = new THREE.Vector3();

// 障碍物：[x, z, radius] — 圆形禁区
export const OBSTACLES: [number, number, number][] = [
  // 植被避障保持大致覆盖即可
  [ -1,  2, 2.0], [ -2, -3, 2.0], [  2, -7, 2.0],
  [  7, -3, 2.0], [ 10, -5, 2.0], [ 12,  2, 2.0],
  [ 16,  7, 2.0], [ 13, 14, 2.0], [  8, 15, 2.0], [ 17, 10, 2.0],
  [-16,  4, 2.5], [-18, -2, 2.5], [-15,  8, 2.5], [-13, 13, 2.5], [-9, 16, 2.5],
  [-8,  5, 1.5], [0, 6, 1.5], [-3, -4, 1.5],
  
  // 核心建筑与地形避障 (同步自 Scene.tsx 最新坐标)
  // 房屋禁区: x=-4, z=0 (扩大到 5.5 绝对安全，覆盖台阶)
  [-4, 0, 5.5],
  // 池塘: x=16, z=10
  [16, 10, 6.0],
  // 山体: x=-18, z=-14
  [-18, -14, 10.0],
];

/**
 * 集中式物理投射服务
 * @param x 世界坐标 x
 * @param z 世界坐标 z
 * @param mesh 目标网格（如岛屿地面）
 * @returns 贴地高度及是否命中的标志
 */
export const getGroundY = (x: number, z: number, mesh: THREE.Mesh | null): { y: number; hit: boolean } => {
  if (!mesh) return { y: 0, hit: false };
  
  rayStart.set(x, 20, z); // 从高处向下发射射线
  sharedRaycaster.set(rayStart, downVec);
  
  const hits = sharedRaycaster.intersectObject(mesh, false);
  return hits.length > 0 ? { y: hits[0].point.y, hit: true } : { y: 0, hit: false };
};

const _targetDir = new THREE.Vector3();
const _avoidDir = new THREE.Vector3();
const _lookAheadPos = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _rightPos = new THREE.Vector3();

/**
 * 判断一个坐标是否处于绝对安全区域（不碰撞障碍物，且不在水里或虚空中）
 */
export const isPositionSafe = (x: number, z: number, groundMesh: THREE.Mesh | null): boolean => {
  for (const [ox, oz, or_] of OBSTACLES) {
    const dx = x - ox;
    const dz = z - oz;
    if (Math.sqrt(dx * dx + dz * dz) < or_ + 0.8) return false;
  }
  const ground = getGroundY(x, z, groundMesh);
  if (!ground.hit || ground.y < -0.1) return false;
  return true;
};

/**
 * 统一高级避障与侧滑 (Steering) 引擎
 * 结合了势场排斥与地貌预判（LookAhead），包含卡死侧滑处理。
 * @returns inDangerZone 是否处于受阻环境
 */
export const calculateSteering = (
  currentPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  moveDir: THREE.Vector3,
  speed: number,
  groundMesh: THREE.Mesh | null
): boolean => {
  _targetDir.subVectors(targetPos, currentPos).normalize();
  _avoidDir.set(0, 0, 0);
  const checkRadius = speed + 2.0;
  let inDangerZone = false;

  for (const [ox, oz, or_] of OBSTACLES) {
    const dx = currentPos.x - ox;
    const dz = currentPos.z - oz;
    const dist2 = Math.sqrt(dx * dx + dz * dz);
    const avoidDist = or_ + 0.8;

    if (dist2 < avoidDist + checkRadius) {
      inDangerZone = true;
      const pushStrength = Math.max(0, 1 - dist2 / (avoidDist + checkRadius));
      _avoidDir.x += (dx / dist2) * pushStrength;
      _avoidDir.z += (dz / dist2) * pushStrength;
    }

    // 强硬边界脱出
    if (dist2 < avoidDist && dist2 > 0.01) {
      currentPos.x = ox + (dx / dist2) * avoidDist;
      currentPos.z = oz + (dz / dist2) * avoidDist;
    }
  }

  if (_avoidDir.lengthSq() > 0.001) {
    _avoidDir.normalize();
    moveDir.copy(_targetDir).multiplyScalar(0.4).addScaledVector(_avoidDir, 0.6).normalize();
  } else {
    moveDir.copy(_targetDir);
  }

  // ── LookAhead: 地形高度采样避障 (防入水坑与悬崖) ──
  _lookAheadPos.copy(currentPos).addScaledVector(moveDir, 1.5);
  const lookGround = getGroundY(_lookAheadPos.x, _lookAheadPos.z, groundMesh);
  
  const isDangerousTerrain = (g: {hit: boolean, y: number}, currY: number) => 
    !g.hit || g.y < -0.1 || (g.y - currY) > 1.2;

  if (isDangerousTerrain(lookGround, currentPos.y)) {
    inDangerZone = true; // 强制纳入危险区
    
    // 使用叉乘算出正交切线用于侧滑 (Steering)
    _tangent.set(-moveDir.z, 0, moveDir.x).normalize();
    _rightPos.copy(currentPos).addScaledVector(_tangent, 1.5);
    const rightGround = getGroundY(_rightPos.x, _rightPos.z, groundMesh);
    
    // 如果右侧安全则向右滑动，否则向左滑动
    if (!isDangerousTerrain(rightGround, currentPos.y)) {
      moveDir.lerp(_tangent, 0.8).normalize();
    } else {
      _tangent.negate();
      moveDir.lerp(_tangent, 0.8).normalize();
    }
  }

  return inDangerZone;
};