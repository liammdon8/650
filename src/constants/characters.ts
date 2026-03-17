// KayKit Low-Poly Character Models (CC0 License)
// 程心 = Mage (文雅), 关一帆 = Knight (正派), 智子 = Rogue_Hooded (神秘)
const KAYKIT_BASE = 'https://cdn.jsdelivr.net/gh/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0@main/addons/kaykit_character_pack_adventures/Characters/gltf';

export const CHARACTER_MODELS: Record<string, string> = {
  cook: `${KAYKIT_BASE}/Mage.glb`,
  farm: `${KAYKIT_BASE}/Knight.glb`,
  patrol: `${KAYKIT_BASE}/Rogue_Hooded.glb`,
};

// Per-role walk animation variant for personality
export const WALK_ANIMS: Record<string, string> = {
  cook: 'Walking_B',
  farm: 'Walking_A',
  patrol: 'Walking_C',
};

// Animation state types
export type AnimState = 'idle' | 'walking' | 'sitting' | 'interact' | 'use_item' | 'cheer';
