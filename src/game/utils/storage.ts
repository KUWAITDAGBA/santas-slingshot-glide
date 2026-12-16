import type { CharacterId, MountId } from '../data/roster';

export interface BestRecords {
  bestDistance: number;
  bestScore: number;
  muted: boolean;
  characterId: CharacterId;
  mountId: MountId;
  coins: number;
  gems: number;
  totalDistance: number;
  slingshotLevel: number;
  glideLevel: number;
  incomeLevel: number;
  chestReady: boolean;
}

const STORAGE_KEY = 'santas-slingshot-glide:records:v1';
export const MAX_UPGRADE_LEVEL = 5;

export function getUpgradeCost(baseCost: number, currentLevel: number): number {
  return Math.round(baseCost * Math.pow(1.65, Math.max(0, currentLevel - 1)));
}

export function getPlayerLevel(totalDistance: number): number {
  return Math.max(1, Math.floor(totalDistance / 350) + 1);
}

export function loadRecords(): BestRecords {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        bestDistance: 0,
        bestScore: 0,
        muted: false,
        characterId: 'santa',
        mountId: 'sledge',
        coins: 120,
        gems: 5,
        totalDistance: 0,
        slingshotLevel: 1,
        glideLevel: 1,
        incomeLevel: 1,
        chestReady: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<BestRecords>;
    return {
      bestDistance: typeof parsed.bestDistance === 'number' ? parsed.bestDistance : 0,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      muted: Boolean(parsed.muted),
      characterId: (parsed.characterId as CharacterId) ?? 'santa',
      mountId: (parsed.mountId as MountId) ?? 'sledge',
      coins: typeof parsed.coins === 'number' ? parsed.coins : 120,
      gems: typeof parsed.gems === 'number' ? parsed.gems : 5,
      totalDistance: typeof parsed.totalDistance === 'number' ? parsed.totalDistance : 0,
      slingshotLevel: clampLevel(parsed.slingshotLevel),
      glideLevel: clampLevel(parsed.glideLevel),
      incomeLevel: clampLevel(parsed.incomeLevel),
      chestReady: parsed.chestReady !== undefined ? Boolean(parsed.chestReady) : true,
    };
  } catch {
    return {
      bestDistance: 0,
      bestScore: 0,
      muted: false,
      characterId: 'santa',
      mountId: 'sledge',
      coins: 120,
      gems: 5,
      totalDistance: 0,
      slingshotLevel: 1,
      glideLevel: 1,
      incomeLevel: 1,
      chestReady: true,
    };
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
