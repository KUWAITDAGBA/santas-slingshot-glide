import Text from '../../locales/en.json';

export type CharacterId =
  | 'santa'
  | 'grinch'
  | 'penguin'
  | 'reindeer'
  | 'rudolph'
  | 'gingerbread'
  | 'snowman'
  | 'scrooge';

export type MountId = 'reindeer' | 'gift' | 'cookie' | 'sledge' | 'tree';

export interface CharacterDef {
  id: CharacterId;
  textureKey: string;
  name: string;
  perk: string;
  launchMult: number;
  glideLiftMult: number;
  boostBonus: number;
  giftScoreMult: number;
  deliveryBonusMult: number;
  stormSlowFactor: number;
  trailColor: number;
}

export interface MountDef {
  id: MountId;
  textureKey: string;
  name: string;
  perk: string;
  width: number;
  height: number;
  saddleOffsetX: number;
  saddleOffsetY: number;
  riderScale: number;
  glowColor: number;
  launchMult: number;
  boostThrustMult: number;
  glideLiftMult: number;
  scoreMult: number;
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'santa',
    textureKey: 'char_santa',
    name: Text.characters.santa,
    perk: Text.perks.charSanta,
    launchMult: 1.0,
    glideLiftMult: 1.0,
    boostBonus: 0,
    giftScoreMult: 1.0,
    deliveryBonusMult: 1.1,
    stormSlowFactor: 0.68,
    trailColor: 0xfacc15,
  },
  {
    id: 'grinch',
    textureKey: 'char_grinch',
    name: Text.characters.grinch,
    perk: Text.perks.charGrinch,
    launchMult: 1.08,
    glideLiftMult: 1.0,
    boostBonus: 0,
    giftScoreMult: 1.0,
    deliveryBonusMult: 1.0,
    stormSlowFactor: 0.68,
    trailColor: 0x4ade80,
  },
  {
    id: 'penguin',
    textureKey: 'char_penguin',
    name: Text.characters.penguin,
    perk: Text.perks.charPenguin,
    launchMult: 1.0,
    glideLiftMult: 1.12,
    boostBonus: 0,
    giftScoreMult: 1.0,
    deliveryBonusMult: 1.0,
    stormSlowFactor: 0.72,
    trailColor: 0x38bdf8,
  },
  {
    id: 'reindeer',
    textureKey: 'char_reindeer',
    name: Text.characters.reindeer,
    perk: Text.perks.charReindeer,
    launchMult: 1.04,
    glideLiftMult: 1.05,
    boostBonus: 5,
    giftScoreMult: 1.0,
    deliveryBonusMult: 1.0,
    stormSlowFactor: 0.68,
    trailColor: 0xfbbf24,
  },
  {
    id: 'rudolph',
    textureKey: 'char_rudolph',
    name: Text.characters.rudolph,
    perk: Text.perks.charRudolph,
    launchMult: 1.0,
    glideLiftMult: 1.04,
    boostBonus: 15,
    giftScoreMult: 1.0,
    deliveryBonusMult: 1.0,
    stormSlowFactor: 0.7,
    trailColor: 0xf43f5e,
  },
  {
    id: 'gingerbread',
    textureKey: 'char_gingerbread',
    name: Text.characters.gingerbread,
    perk: Text.perks.charGingerbread,
    launchMult: 1.02,
    glideLiftMult: 1.14,
    boostBonus: 0,
    giftScoreMult: 1.05,
    deliveryBonusMult: 1.0,
    stormSlowFactor: 0.68,
    trailColor: 0xfdba74,
  },
  {
    id: 'snowman',
    textureKey: 'char_snowman',
    name: Text.characters.snowman,
    perk: Text.perks.charSnowman,
    launchMult: 1.0,
    glideLiftMult: 1.04,
    boostBonus: 5,
    giftScoreMult: 1.0,
    deliveryBonusMult: 1.0,
    stormSlowFactor: 0.82,
    trailColor: 0xe0f2fe,
  },
  {
    id: 'scrooge',
    textureKey: 'char_scrooge',
    name: Text.characters.scrooge,
    perk: Text.perks.charScrooge,
    launchMult: 1.0,
    glideLiftMult: 1.0,
    boostBonus: 0,
    giftScoreMult: 1.15,
    deliveryBonusMult: 1.05,
    stormSlowFactor: 0.68,
    trailColor: 0xfde047,
  },
];

export const MOUNTS: MountDef[] = [
  {
    id: 'reindeer',
    textureKey: 'mount_reindeer',
    name: Text.mounts.reindeer,
    perk: Text.perks.mountReindeer,
    width: 102,
    height: 92,
    saddleOffsetX: -4,
    saddleOffsetY: -22,
    riderScale: 58,
    glowColor: 0xfbbf24,
    launchMult: 1.04,
    boostThrustMult: 1.08,
    glideLiftMult: 1.02,
    scoreMult: 1.0,
  },
  {
    id: 'gift',
    textureKey: 'mount_gift',
    name: Text.mounts.gift,
    perk: Text.perks.mountGift,
    width: 88,
    height: 84,
    saddleOffsetX: 0,
    saddleOffsetY: -28,
    riderScale: 58,
    glowColor: 0xf87171,
    launchMult: 1.0,
    boostThrustMult: 1.0,
    glideLiftMult: 1.04,
    scoreMult: 1.12,
  },
  {
    id: 'cookie',
    textureKey: 'mount_cookie',
    name: Text.mounts.cookie,
    perk: Text.perks.mountCookie,
    width: 94,
    height: 82,
    saddleOffsetX: 0,
    saddleOffsetY: -24,
    riderScale: 58,
    glowColor: 0xfdba74,
    launchMult: 1.0,
    boostThrustMult: 1.02,
    glideLiftMult: 1.14,
    scoreMult: 1.0,
  },
  {
    id: 'sledge',
    textureKey: 'mount_sledge',
    name: Text.mounts.sledge,
    perk: Text.perks.mountSledge,
    width: 108,
    height: 84,
    saddleOffsetX: -4,
    saddleOffsetY: -18,
    riderScale: 58,
    glowColor: 0xfacc15,
    launchMult: 1.02,
    boostThrustMult: 1.15,
    glideLiftMult: 1.04,
    scoreMult: 1.0,
  },
  {
    id: 'tree',
    textureKey: 'mount_tree',
    name: Text.mounts.tree,
    perk: Text.perks.mountTree,
    width: 112,
    height: 82,
    saddleOffsetX: -10,
    saddleOffsetY: -20,
    riderScale: 56,
    glowColor: 0x4ade80,
    launchMult: 1.1,
    boostThrustMult: 1.05,
    glideLiftMult: 1.02,
    scoreMult: 1.0,
  },
];

export function getCharacterById(id?: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export function getMountById(id?: string): MountDef {
  return MOUNTS.find((m) => m.id === id) ?? MOUNTS[3]; // default: santa sledge
}
