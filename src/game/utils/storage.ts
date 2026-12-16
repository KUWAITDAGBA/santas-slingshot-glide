import type { CharacterId, MountId } from '../data/roster';

export interface BestRecords {
  bestDistance: number;
  bestScore: number;
  muted: boolean;
  characterId: CharacterId;
  mountId: MountId;
}

const STORAGE_KEY = 'santas-slingshot-glide:records:v1';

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
      };
    }
    const parsed = JSON.parse(raw) as Partial<BestRecords>;
    return {
      bestDistance: typeof parsed.bestDistance === 'number' ? parsed.bestDistance : 0,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      muted: Boolean(parsed.muted),
      characterId: (parsed.characterId as CharacterId) ?? 'santa',
      mountId: (parsed.mountId as MountId) ?? 'sledge',
    };
  } catch {
    return {
      bestDistance: 0,
      bestScore: 0,
      muted: false,
      characterId: 'santa',
      mountId: 'sledge',
    };
  }
}

export function saveRecords(next: BestRecords): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in embedded frames
  }
}
