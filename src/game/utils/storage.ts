import type { GearId, MissionId, RouteId } from '../data/catalog';
import { getCharacterById, type CharacterId, type MountId } from '../data/roster';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  sfxVolume: number;
  musicVolume: number;
  sensitivity: number;
  dynamicCam: boolean;
  invertSwipe: boolean;
}

export interface MissionProgress {
  deliveriesSingleRunBest: number;
  totalGifts: number;
  bestDistance: number;
  totalRings: number;
  claimedIds: MissionId[];
}

export interface BestRecords {
  bestDistance: number;
  bestScore: number;
  muted: boolean;
  characterId: CharacterId;
  mountId: MountId;
  routeId: RouteId;
  unlockedRoutes: RouteId[];
  equippedGearId: GearId;
  unlockedGearIds: GearId[];
  coins: number;
  gems: number;
  totalDistance: number;
  slingshotLevel: number;
  glideLevel: number;
  incomeLevel: number;
  chestReady: boolean;
  hasPlayedOnce: boolean;
  settings: GameSettings;
  missions: MissionProgress;
}

const STORAGE_KEY = 'santas-slingshot-glide:records:v1';
export const MAX_UPGRADE_LEVEL = 5;

export function getUpgradeCost(baseCost: number, currentLevel: number): number {
  return Math.round(baseCost * Math.pow(1.65, Math.max(0, currentLevel - 1)));
}

export function getPlayerLevel(totalDistance: number): number {
  return Math.max(1, Math.floor(totalDistance / 350) + 1);
}

export function defaultRecords(): BestRecords {
  return {
    bestDistance: 0,
    bestScore: 0,
    muted: false,
    characterId: 'santa',
    mountId: 'sledge',
    routeId: 'cliffs',
    unlockedRoutes: ['cliffs'],
    equippedGearId: 'none',
    unlockedGearIds: ['none'],
    coins: 120,
    gems: 5,
    totalDistance: 0,
    slingshotLevel: 1,
    glideLevel: 1,
    incomeLevel: 1,
    chestReady: true,
    hasPlayedOnce: false,
    settings: {
      graphicsQuality: 'high',
      sfxVolume: 0.75,
      musicVolume: 0.4,
      sensitivity: 1.0,
      dynamicCam: true,
      invertSwipe: false,
    },
    missions: {
      deliveriesSingleRunBest: 0,
      totalGifts: 0,
      bestDistance: 0,
      totalRings: 0,
      claimedIds: [],
    },
  };
}

export function loadRecords(): BestRecords {
  const base = defaultRecords();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<BestRecords>;
    const bestDistance = typeof parsed.bestDistance === 'number' ? parsed.bestDistance : 0;
    const unlockedRoutes: RouteId[] = Array.isArray(parsed.unlockedRoutes)
      ? (parsed.unlockedRoutes as RouteId[])
      : ['cliffs'];
    if (!unlockedRoutes.includes('cliffs')) unlockedRoutes.push('cliffs');
    if (bestDistance >= 150 && !unlockedRoutes.includes('aurora')) unlockedRoutes.push('aurora');
    if (bestDistance >= 350 && !unlockedRoutes.includes('blizzard')) unlockedRoutes.push('blizzard');
    if (bestDistance >= 600 && !unlockedRoutes.includes('starlight')) unlockedRoutes.push('starlight');

    const unlockedGearIds: GearId[] = Array.isArray(parsed.unlockedGearIds)
      ? (parsed.unlockedGearIds as GearId[])
      : ['none'];
    if (!unlockedGearIds.includes('none')) unlockedGearIds.push('none');

    const s: Partial<GameSettings> = parsed.settings ?? {};
    const m: Partial<MissionProgress> = parsed.missions ?? {};

    return {
      bestDistance,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      muted: Boolean(parsed.muted),
      characterId: getCharacterById(parsed.characterId).id,
      mountId: (parsed.mountId as MountId) ?? 'sledge',
      routeId: (parsed.routeId as RouteId) ?? 'cliffs',
      unlockedRoutes,
      equippedGearId: (parsed.equippedGearId as GearId) ?? 'none',
      unlockedGearIds,
      coins: typeof parsed.coins === 'number' ? parsed.coins : 120,
      gems: typeof parsed.gems === 'number' ? parsed.gems : 5,
      totalDistance: typeof parsed.totalDistance === 'number' ? parsed.totalDistance : 0,
      slingshotLevel: clampLevel(parsed.slingshotLevel),
      glideLevel: clampLevel(parsed.glideLevel),
      incomeLevel: clampLevel(parsed.incomeLevel),
      chestReady: parsed.chestReady !== undefined ? Boolean(parsed.chestReady) : true,
      hasPlayedOnce: Boolean(parsed.hasPlayedOnce),
      settings: {
        graphicsQuality:
          s.graphicsQuality === 'low' || s.graphicsQuality === 'medium' || s.graphicsQuality === 'high'
            ? s.graphicsQuality
            : 'high',
        sfxVolume: typeof s.sfxVolume === 'number' ? Math.max(0, Math.min(1, s.sfxVolume)) : 0.75,
        musicVolume: typeof s.musicVolume === 'number' ? Math.max(0, Math.min(1, s.musicVolume)) : 0.4,
        sensitivity: typeof s.sensitivity === 'number' ? Math.max(0.6, Math.min(1.6, s.sensitivity)) : 1.0,
        dynamicCam: s.dynamicCam !== undefined ? Boolean(s.dynamicCam) : true,
        invertSwipe: Boolean(s.invertSwipe),
      },
      missions: {
        deliveriesSingleRunBest:
          typeof m.deliveriesSingleRunBest === 'number' ? m.deliveriesSingleRunBest : 0,
        totalGifts: typeof m.totalGifts === 'number' ? m.totalGifts : 0,
        bestDistance: Math.max(bestDistance, typeof m.bestDistance === 'number' ? m.bestDistance : 0),
        totalRings: typeof m.totalRings === 'number' ? m.totalRings : 0,
        claimedIds: Array.isArray(m.claimedIds) ? (m.claimedIds as MissionId[]) : [],
      },
    };
  } catch {
    return base;
  }
}

function clampLevel(val: unknown): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return 1;
  return Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.floor(val)));
}

export function saveRecords(next: BestRecords): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in embedded frames
  }
}

export function resetProgress(): BestRecords {
  const fresh = defaultRecords();
  saveRecords(fresh);
  return fresh;
}
