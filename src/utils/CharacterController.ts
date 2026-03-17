import * as THREE from 'three';
import { calculateSteering, getGroundY } from './physics';

// Zero-allocation pre-allocated vectors for math operations
const _moveDir = new THREE.Vector3();
const _desiredVelocity = new THREE.Vector3();
const _oldPos = new THREE.Vector3();
const _faceDir = new THREE.Vector3();

export class CharacterController {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  actualSpeed: number = 0;
  stuckTimer: number = 0;

  constructor(initialPos: THREE.Vector3) {
    this.position = initialPos.clone();
    this.velocity = new THREE.Vector3();
  }

  /**
   * Updates character physics and returns navigation metrics.
   * Decouples intent from actual physical result to drive correct animations.
   * 
   * @param dt Delta time
   * @param targetPos Target position (null if no target)
   * @param targetSpeed Desired speed
   * @param stopDistance Distance at which target is considered reached
   * @param groundMesh Ground mesh for height sampling
   * @param snapToGround True = instant height snap, False = smooth lerp
   * @returns Navigation state metrics
   */
  update(
    dt: number,
    targetPos: THREE.Vector3 | null,
    targetSpeed: number,
    stopDistance: number,
    groundMesh: THREE.Mesh | null,
    snapToGround: boolean = false
  ) {
    if (!targetPos) {
      this.velocity.lerp(new THREE.Vector3(0, 0, 0), dt * 8.0);
      this.applyVelocity(dt, groundMesh, snapToGround);
      this.actualSpeed = this.velocity.length();
      return { actualSpeed: this.actualSpeed, inDangerZone: false, reached: true, dist2D: 0 };
    }

    const dist2D = Math.sqrt(
      Math.pow(this.position.x - targetPos.x, 2) + 
      Math.pow(this.position.z - targetPos.z, 2)
    );

    // If within stopping distance, brake smoothly
    if (dist2D <= stopDistance) {
      this.velocity.lerp(new THREE.Vector3(0, 0, 0), dt * 8.0);
      this.applyVelocity(dt, groundMesh, snapToGround);
      this.actualSpeed = this.velocity.length();
      this.stuckTimer = 0; // Reset stuck timer when reached
      return { actualSpeed: this.actualSpeed, inDangerZone: false, reached: true, dist2D };
    }

    _oldPos.copy(this.position);

    // Apply unified steering and obstacle avoidance
    const inDangerZone = calculateSteering(
      this.position,
      targetPos,
      _moveDir,
      targetSpeed * dt,
      groundMesh
    );

    // Smooth velocity transition
    _desiredVelocity.copy(_moveDir).multiplyScalar(targetSpeed);
    this.velocity.lerp(_desiredVelocity, dt * 4.0);

    // Apply movement
    this.applyVelocity(dt, groundMesh, snapToGround);

    // Calculate ACTUAL displacement speed (this is the core fix for "running in place")
    const actualDist = Math.sqrt(
      Math.pow(this.position.x - _oldPos.x, 2) + 
      Math.pow(this.position.z - _oldPos.z, 2)
    );
    this.actualSpeed = dt > 0 ? actualDist / dt : 0;

    // Accumulate stuck timer if trying to move but physically blocked
    if (targetSpeed > 0 && this.actualSpeed < targetSpeed * 0.1) {
      this.stuckTimer += dt;
    } else {
      this.stuckTimer = 0;
    }

    return {
      actualSpeed: this.actualSpeed,
      inDangerZone,
      reached: false,
      dist2D
    };
  }

  private applyVelocity(dt: number, groundMesh: THREE.Mesh | null, snapToGround: boolean) {
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    const ground = getGroundY(this.position.x, this.position.z, groundMesh);
    if (ground.hit) {
      if (snapToGround) {
        this.position.y = ground.y;
      } else {
        // Smooth vertical interpolation
        this.position.y = THREE.MathUtils.lerp(this.position.y, ground.y, dt * 10.0);
      }
    }
  }

  /**
   * Helper to compute smooth rotation based on velocity or idle focus target
   */
  getRotation(currentRot: number, dt: number, idleFaceTarget?: THREE.Vector3 | null): number {
    let targetRot = currentRot;
    
    if (this.actualSpeed > 0.1) {
      // Face movement direction
      targetRot = Math.atan2(this.velocity.x, this.velocity.z);
    } else if (idleFaceTarget) {
      // Face point of interest when idle
      _faceDir.subVectors(idleFaceTarget, this.position);
      if (_faceDir.lengthSq() > 0.01) {
        targetRot = Math.atan2(_faceDir.x, _faceDir.z);
      }
    } else {
      return currentRot;
    }
    
    // Smooth angle interpolation across the wrap-around boundary (-PI to PI)
    let diff = targetRot - currentRot;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    
    return currentRot + diff * (dt * 8.0);
  }
}
