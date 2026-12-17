import Text from '../../locales/en.json';

export type RouteId = 'cliffs' | 'aurora' | 'blizzard' | 'starlight';
export type GearId = 'none' | 'rocket' | 'magnet' | 'shield';
export type MissionId = 'm_deliver3' | 'm_gifts10' | 'm_dist300' | 'm_rings4';

export interface RouteDef {
  id: RouteId;
  name: string;
  unlockDistance: number;
  earlyUnlockGems: number;
  speedMult: number;
  coinMult: number;
  goalDistance: number;
  accentColor: number;
  skyTint: number;
}

export interface GearDef {
  id: GearId;
  name: string;
  description: string;
  iconKey: string;
  costCoins: number;
  accentColor: number;
}

export interface MissionDef {
  id: MissionId;
  name: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardGems: number;
  iconKey: string;
}

export const ROUTES: RouteDef[] = [
  {
    id: 'cliffs',
    name: Text.missions.routeCliffs,
    unlockDistance: 0,
    earlyUnlockGems: 0,
    speedMult: 1.0,
    coinMult: 1.0,
    goalDistance: 250,
    accentColor: 0x38bdf8,
    skyTint: 0xffffff,
  },
  {
    id: 'aurora',
    name: Text.missions.routeAurora,
    unlockDistance: 150,
    earlyUnlockGems: 3,
    speedMult: 1.14,
    coinMult: 1.25,
    goalDistance: 450,
    accentColor: 0x34d399,
    skyTint: 0xd1fae5,
  },
  {
    id: 'blizzard',
    name: Text.missions.routeBlizzard,
    unlockDistance: 350,
    earlyUnlockGems: 5,
    speedMult: 1.28,
    coinMult: 1.5,
    goalDistance: 700,
    accentColor: 0xa78bfa,
    skyTint: 0xe0e7ff,
  },
  {
    id: 'starlight',
    name: Text.missions.routeStarlight,
    unlockDistance: 600,
    earlyUnlockGems: 8,
    speedMult: 1.42,
    coinMult: 2.0,
    goalDistance: 1000,
    accentColor: 0xfacc15,
    skyTint: 0xfef3c7,
  },
];

export const GEAR_ITEMS: GearDef[] = [
  {
    id: 'none',
    name: Text.workshop.gearNoneName,
    description: Text.workshop.gearNoneDesc,
    iconKey: 'mount_sledge',
    costCoins: 0,
    accentColor: 0x94a3b8,
  },
  {
    id: 'rocket',
    name: Text.workshop.gearRocketName,
    description: Text.workshop.gearRocketDesc,
    iconKey: 'ui_rocket',
    costCoins: 150,
    accentColor: 0xef4444,
  },
  {
    id: 'magnet',
    name: Text.workshop.gearMagnetName,
    description: Text.workshop.gearMagnetDesc,
    iconKey: 'ui_magnet',
    costCoins: 220,
    accentColor: 0xfacc15,
  },
  {
    id: 'shield',
    name: Text.workshop.gearShieldName,
    description: Text.workshop.gearShieldDesc,
    iconKey: 'ui_shield',
    costCoins: 280,
    accentColor: 0x38bdf8,
  },
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'm_deliver3',
    name: Text.missions.mDeliverName,
    description: Text.missions.mDeliverDesc,
    target: 3,
    rewardCoins: 90,
    rewardGems: 2,
    iconKey: 'chimney_house',
  },
  {
    id: 'm_gifts10',
    name: Text.missions.mGiftsName,
    description: Text.missions.mGiftsDesc,
    target: 10,
    rewardCoins: 110,
    rewardGems: 2,
    iconKey: 'gift_box',
  },
  {
    id: 'm_dist300',
    name: Text.missions.mDistName,
    description: Text.missions.mDistDesc,
    target: 300,
    rewardCoins: 140,
    rewardGems: 3,
    iconKey: 'ui_compass',
  },
  {
    id: 'm_rings4',
    name: Text.missions.mRingsName,
    description: Text.missions.mRingsDesc,
    target: 4,
    rewardCoins: 120,
    rewardGems: 2,
    iconKey: 'boost_ring',
  },
];

export function getRouteById(id?: string): RouteDef {
  return ROUTES.find((r) => r.id === id) ?? ROUTES[0];
}

export function getGearById(id?: string): GearDef {
  return GEAR_ITEMS.find((g) => g.id === id) ?? GEAR_ITEMS[0];
}
