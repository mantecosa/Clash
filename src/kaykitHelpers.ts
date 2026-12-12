export type KayKitKind =
  | 'skeletonguard'
  | 'skeleton_warrior'
  | 'skeleton_mage'
  | 'skeleton_rogue'
  | 'skeleton_minion';

export type KayKitTemplateKey =
  | 'skeleton_warrior'
  | 'skeleton_mage'
  | 'skeleton_rogue'
  | 'skeleton_minion';

// Clash Royale-like arena proportions: ~1.0 to 1.25 grass tiles tall (~21px on 360px arena)
export const KAYKIT_SCALE_FACTOR = 0.38;
// Minions are ~70% of Guard's height (0.27 / 0.38 = 0.71) for a compact horde
export const KAYKIT_MINION_SCALE_FACTOR = 0.27;
// KayKit weapon FBXs are exported at 100x scale relative to the character rig
export const KAYKIT_WEAPON_SCALE = 0.01;

// 30% smaller arcane orb & impact burst for Mago Oseo
export const ARCANE_ORB_SCALE_FACTOR = 0.0098;
export const ARCANE_IMPACT_BASE_SCALE = 16.8;

// Legendary Dragón Acechador: ~2.8x scale (2.5-3 casillas wingspan) & flying height y = 0.85 above team ring
export const DRAGON_SPAN_FACTOR = 1.512;
export const DRAGON_FLIGHT_Y = 0.85;
export const DRAGON_FIREBALL_SCALE_FACTOR = 0.022;
export const DRAGON_FIRE_IMPACT_BASE_SCALE = 25.0;

export const DISCARDED_CARD_IDS = [
  'golem',
  'golem3d',
  'golemite3d',
  'golemrunic',
  'golemiterunic',
  'fungus',
  'knight',
  'wolf',
  'cannon',
  'archer'
] as const;

export function isKayKitModelKind(kind: string | undefined | null): kind is KayKitKind {
  return (
    kind === 'skeletonguard' ||
    kind === 'skeleton_warrior' ||
    kind === 'skeleton_mage' ||
    kind === 'skeleton_rogue' ||
    kind === 'skeleton_minion'
  );
}

export function resolveKayKitTemplateKey(kind: string | undefined | null): KayKitTemplateKey | null {
  if (kind === 'skeletonguard' || kind === 'skeleton_warrior' || kind === 'skeleton_guard') {
    return 'skeleton_warrior';
  }
  if (kind === 'skeleton_mage') return 'skeleton_mage';
  if (kind === 'skeleton_rogue') return 'skeleton_rogue';
  if (kind === 'skeleton_minion') return 'skeleton_minion';
  return null;
}

export function getKayKitScaleFactor(templateKey: KayKitTemplateKey): number {
  return templateKey === 'skeleton_minion' ? KAYKIT_MINION_SCALE_FACTOR : KAYKIT_SCALE_FACTOR;
}

export function computeKayKitWalkTimeScale(
  templateKey: KayKitTemplateKey,
  unitSpeed: number,
  jitter = 1
): number {
  const safeSpeed = Math.max(10, unitSpeed || 36);
  const usesRunClip = templateKey === 'skeleton_minion' || templateKey === 'skeleton_rogue';
  if (usesRunClip) {
    const raw = 0.94 * (safeSpeed / 42);
    return Math.min(1.12, Math.max(0.80, raw)) * jitter;
  }
  const raw = 0.88 * (safeSpeed / 36);
  return Math.min(1.05, Math.max(0.76, raw)) * jitter;
}

export function isDedicatedRangedClip(clipName?: string | null): boolean {
  if (!clipName) return false;
  return /ranged|shoot|aim/i.test(clipName);
}

export interface ArcaneOrbFlightPose {
  x: number;
  y: number;
  heightPx: number;
  pulseScale: number;
}

export function computeArcaneOrbFlightPose(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  progress: number,
  targetIsAir = false
): ArcaneOrbFlightPose {
  const p = Math.min(1, Math.max(0, progress));
  const startH = 12;
  const endH = targetIsAir ? 26 : 10;
  const arcLift = Math.sin(p * Math.PI) * 8;
  return {
    x: startX + (targetX - startX) * p,
    y: startY + (targetY - startY) * p,
    heightPx: startH + (endH - startH) * p + arcLift,
    pulseScale: 1 + 0.12 * Math.sin(p * Math.PI * 6)
  };
}

export interface CrossbowBoltFlightPose {
  x: number;
  y: number;
  heightPx: number;
  yawRad: number;
}

export function computeCrossbowBoltFlightPose(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  progress: number,
  targetIsAir = false
): CrossbowBoltFlightPose {
  const p = Math.min(1, Math.max(0, progress));
  const startH = 11.5;
  const endH = targetIsAir ? 26 : 9.5;
  const microArc = Math.sin(p * Math.PI) * 3.2;
  return {
    x: startX + (targetX - startX) * p,
    y: startY + (targetY - startY) * p,
    heightPx: startH + (endH - startH) * p + microArc,
    yawRad: Math.atan2(targetX - startX, targetY - startY)
  };
}

export interface WorldPoint3D {
  x: number;
  y: number;
  z: number;
}

export type Projectile3DKind = 'arcane_orb' | 'crossbow_bolt' | 'dragon_fireball';

/**
 * Computes the 3D projectile spawn point from a unit's weapon/mouth world position:
 * - crossbow_bolt: +0.45 character units horizontally toward target at weapon Y height (never feet/body center)
 * - arcane_orb: +0.55 character units up in Y and +0.35 character units toward target (top gem of the staff)
 * - dragon_fireball: +0.28 character units forward from the flying dragon's mouth/head toward the target
 */
export function computeWeaponSpawnOrigin(
  weaponWorldX: number,
  weaponWorldY: number,
  weaponWorldZ: number,
  targetX: number,
  targetZ: number,
  charWorldHeight: number,
  kind: Projectile3DKind
): WorldPoint3D {
  const dx = targetX - weaponWorldX;
  const dz = targetZ - weaponWorldZ;
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 1e-4 ? dx / dist : 0;
  const dirZ = dist > 1e-4 ? dz / dist : 1;
  const unitH = Math.max(1, charWorldHeight);

  if (kind === 'crossbow_bolt') {
    const forwardDist = 0.45 * unitH;
    return {
      x: weaponWorldX + dirX * forwardDist,
      y: Math.max(weaponWorldY, unitH * 0.28),
      z: weaponWorldZ + dirZ * forwardDist
    };
  }

  if (kind === 'dragon_fireball') {
    const forwardDist = 0.26 * unitH;
    return {
      x: weaponWorldX + dirX * forwardDist,
      y: Math.max(weaponWorldY, unitH * 0.55),
      z: weaponWorldZ + dirZ * forwardDist
    };
  }

  const forwardDist = 0.35 * unitH;
  const upDist = 0.55 * unitH;
  return {
    x: weaponWorldX + dirX * forwardDist,
    y: Math.max(weaponWorldY, unitH * 0.25) + upDist,
    z: weaponWorldZ + dirZ * forwardDist
  };
}

/**
 * Computes the 3D projectile position along its flight from a 3D weapon/mouth origin to the target.
 */
export function computeWorldProjectilePoint(
  originX: number,
  originY: number,
  originZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  progress: number,
  kind: Projectile3DKind,
  arcScale = 1
): WorldPoint3D {
  const p = Math.min(1, Math.max(0, progress));
  const arcBase = kind === 'arcane_orb' ? 5.0 : kind === 'dragon_fireball' ? 1.4 : 2.2;
  const arcLift = Math.sin(p * Math.PI) * arcBase * arcScale;
  return {
    x: originX + (targetX - originX) * p,
    y: originY + (targetY - originY) * p + arcLift,
    z: originZ + (targetZ - originZ) * p
  };
}

export function sanitizeDeckIds(
  savedIds: unknown,
  validIds: readonly string[],
  defaultDeck: readonly string[],
  deckSize = 8
): string[] {
  const validSet = new Set(validIds);
  const result: string[] = [];
  if (Array.isArray(savedIds)) {
    for (const rawId of savedIds) {
      const id = rawId === 'phoenix' ? 'balloon' : String(rawId || '');
      if (validSet.has(id) && !result.includes(id)) {
        result.push(id);
        if (result.length >= deckSize) return result;
      }
    }
  }
  for (const id of defaultDeck) {
    if (validSet.has(id) && !result.includes(id)) {
      result.push(id);
      if (result.length >= deckSize) return result;
    }
  }
  for (const id of validIds) {
    if (!result.includes(id)) {
      result.push(id);
      if (result.length >= deckSize) return result;
    }
  }
  return result;
}

export interface KayKitClipSelection<T extends { name: string }> {
  idle: T | null;
  walk: T | null;
  attack: T | null;
}

export function selectKayKitClips<T extends { name: string }>(
  clips: T[],
  templateKey: KayKitTemplateKey
): KayKitClipSelection<T> {
  if (!clips.length) {
    return { idle: null, walk: null, attack: null };
  }

  const byExact = (name: string): T | undefined =>
    clips.find((c) => c.name.toLowerCase() === name.toLowerCase());

  const idle =
    byExact('Idle_Combat') ||
    byExact('Idle_A') ||
    byExact('Idle_B') ||
    clips.find((c) => /^idle/i.test(c.name)) ||
    clips[0] ||
    null;

  const preferRun = templateKey === 'skeleton_minion' || templateKey === 'skeleton_rogue';
  const walk = preferRun
    ? byExact('Running_A') ||
      byExact('Walking_A') ||
      clips.find((c) => /^walking_a|^running_a/i.test(c.name)) ||
      idle
    : byExact('Walking_A') ||
      byExact('Running_A') ||
      clips.find((c) => /^walking_a|^running_a/i.test(c.name)) ||
      idle;

  let attack: T | null = null;
  if (templateKey === 'skeleton_rogue') {
    // Search for Ranged/Shoot/Aim clips; if missing, fall back to steady Idle_Combat/Idle_A (never Throw/Interact/Hit/Use_Item)
    attack =
      byExact('1H_Ranged_Shoot') ||
      byExact('2H_Ranged_Shoot') ||
      byExact('1H_Ranged_Aiming') ||
      clips.find((c) => /ranged|shoot|aim/i.test(c.name)) ||
      byExact('Idle_Combat') ||
      byExact('Idle_A') ||
      byExact('Idle_B') ||
      idle ||
      walk;
  } else {
    attack =
      byExact('Throw') ||
      byExact('Use_Item') ||
      byExact('Interact') ||
      byExact('Hit_A') ||
      clips.find((c) => /^(attack|melee|cast|shoot|slash|punch|throw|hit_a)/i.test(c.name)) ||
      walk;
  }

  return { idle, walk, attack };
}

export interface KayKitNormalizationResult {
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
}

export function computeKayKitNormalization(
  templateKey: KayKitTemplateKey,
  minY: number,
  sizeY: number,
  centerX: number,
  centerZ: number
): KayKitNormalizationResult {
  const safeHeight = Math.max(0.001, sizeY);
  const scaleFactor = getKayKitScaleFactor(templateKey);
  return {
    scale: scaleFactor / safeHeight,
    offsetX: -centerX || 0,
    offsetY: -minY || 0,
    offsetZ: -centerZ || 0
  };
}

export const FREEZE_TINT_HEX = 0x77ddff;
export const POISON_TINT_HEX = 0x44ff55;
export const RAGE_TINT_HEX = 0xd946ef;

export interface SpellTargetCandidate {
  id: number;
  hp: number;
  entityType: string;
  x: number;
  y: number;
  radius: number;
  team: string;
  alive: boolean;
}

/**
 * Selects up to `maxTargets` alive enemy troops, buildings, or towers inside a circular spell area,
 * prioritized strictly by highest current HP descending (Clash Royale Lightning behavior).
 */
export function selectLightningTargets<T extends SpellTargetCandidate>(
  candidates: readonly T[],
  centerX: number,
  centerY: number,
  radius: number,
  enemyTeam: string,
  maxTargets = 3
): T[] {
  const inRange: Array<{ item: T; dist: number }> = [];
  for (const c of candidates) {
    if (!c.alive || c.team !== enemyTeam) continue;
    const dist = Math.hypot(c.x - centerX, c.y - centerY);
    if (dist <= radius + (c.radius || 0)) {
      inRange.push({ item: c, dist });
    }
  }
  inRange.sort((a, b) => {
    if (b.item.hp !== a.item.hp) return b.item.hp - a.item.hp;
    if (Math.abs(a.dist - b.dist) > 1e-4) return a.dist - b.dist;
    return a.item.id - b.item.id;
  });
  return inRange.slice(0, Math.max(0, maxTargets)).map((entry) => entry.item);
}

export interface UnitSpellModifiers {
  moveMult: number;
  attackSpeedMult: number;
  animTimeScaleMult: number;
}

/**
 * Computes effective movement, attack cadence, and AnimationMixer playback multipliers
 * from Freeze (paralyzes completely), Rage (+35% move & attack speed), and Poison (-15% move speed).
 */
export function computeUnitSpellModifiers(flags: {
  frozen?: boolean;
  raged?: boolean;
  poisoned?: boolean;
}): UnitSpellModifiers {
  if (flags.frozen) {
    return { moveMult: 0, attackSpeedMult: 0, animTimeScaleMult: 0 };
  }
  const rageMult = flags.raged ? 1.35 : 1.0;
  const poisonSlow = flags.poisoned ? 0.85 : 1.0;
  return {
    moveMult: rageMult * poisonSlow,
    attackSpeedMult: rageMult,
    animTimeScaleMult: rageMult
  };
}

/**
 * Detects Blender rig helper widget meshes/nodes (Circle_0, *Shape*, or 'material_0')
 * that must be hidden/excluded before computing bounds or rendering dragon_opt.glb.
 */
export function isBlenderWidgetObject(
  objectName: string,
  materialNames: readonly string[] = []
): boolean {
  if (materialNames.some((m) => m.trim().toLowerCase() === 'material_0')) {
    return true;
  }
  const lower = (objectName || '').toLowerCase();
  return /^circle(?:_\d+)?$/.test(lower) || lower.includes('shape');
}

/**
 * Strips Root Bone translation (.position) tracks from an AnimationClip so attack animations
 * remain centered above the unit's arena team ring instead of flying off-screen.
 */
export function stripRootMotionPositionTracks<T extends { tracks: Array<{ name: string }> }>(
  clip: T,
  cloneFn?: (c: T) => T
): T {
  const target = cloneFn ? cloneFn(clip) : ({ ...clip } as T);
  target.tracks = clip.tracks.filter((tr) => {
    const lower = tr.name.toLowerCase();
    return !(lower.includes('root bone') && lower.endsWith('.position'));
  });
  return target;
}

export function selectDragonClips<T extends { name: string }>(
  clips: readonly T[]
): { walk: T | null; attack: T | null } {
  const usable = clips.filter((c) => !/poselib/i.test(c.name));
  if (!usable.length) {
    return { walk: null, attack: null };
  }
  const walk =
    usable.find((c) => /^walk\s*loop$/i.test(c.name.trim())) ||
    usable.find((c) => /walk|fly|flap/i.test(c.name)) ||
    usable[0] ||
    null;
  const attack =
    usable.find((c) => /^action\.001$/i.test(c.name.trim())) ||
    usable.find((c) => /^action/i.test(c.name.trim())) ||
    usable.find((c) => /attack|fire|breath|bite/i.test(c.name)) ||
    walk;
  return { walk, attack };
}

export function computeDragonNormalization(
  minY: number,
  sizeX: number,
  sizeZ: number,
  centerX: number,
  centerZ: number
): KayKitNormalizationResult {
  const safeSpan = Math.max(0.001, sizeX, sizeZ);
  return {
    scale: DRAGON_SPAN_FACTOR / safeSpan,
    offsetX: -centerX || 0,
    offsetY: -minY || 0,
    offsetZ: -centerZ || 0
  };
}


