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
  rearTextureKey: string;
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
  rearTextureKey: string;
  name: string;
  perk: string;
  width: number;
  height: number;
  rearWidth: number;
  rearHeight: number;
  saddleOffsetX: number;
  saddleOffsetY: number;
  rearSaddleOffsetY: number;
  riderScale: number;
  rearRiderScale: number;
  catapultHookX: number;
  catapultHookY: number;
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
    rearTextureKey: 'rear_char_santa',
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
    rearTextureKey: 'rear_char_grinch',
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
    rearTextureKey: 'rear_char_penguin',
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
    rearTextureKey: 'rear_char_reindeer',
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
    rearTextureKey: 'rear_char_rudolph',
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
    rearTextureKey: 'rear_char_gingerbread',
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
    rearTextureKey: 'rear_char_snowman',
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
    rearTextureKey: 'rear_char_scrooge',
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
    rearTextureKey: 'rear_mount_reindeer',
    name: Text.mounts.reindeer,
    perk: Text.perks.mountReindeer,
    width: 102,
    height: 92,
    rearWidth: 112,
    rearHeight: 112,
    saddleOffsetX: -4,
    saddleOffsetY: -22,
    rearSaddleOffsetY: -26,
    riderScale: 58,
    rearRiderScale: 74,
    catapultHookX: 0.3,
    catapultHookY: 0.14,
    glowColor: 0xfbbf24,
    launchMult: 1.04,
    boostThrustMult: 1.08,
    glideLiftMult: 1.02,
    scoreMult: 1.0,
  },
  {
    id: 'gift',
    textureKey: 'mount_gift',
    rearTextureKey: 'rear_mount_gift',
    name: Text.mounts.gift,
    perk: Text.perks.mountGift,
    width: 88,
    height: 84,
    rearWidth: 104,
    rearHeight: 96,
    saddleOffsetX: 0,
    saddleOffsetY: -28,
    rearSaddleOffsetY: -36,
    riderScale: 58,
    rearRiderScale: 74,
    catapultHookX: 0.36,
    catapultHookY: 0.18,
    glowColor: 0xf87171,
    launchMult: 1.0,
    boostThrustMult: 1.0,
    glideLiftMult: 1.04,
    scoreMult: 1.12,
  },
  {
    id: 'cookie',
    textureKey: 'mount_cookie',
    rearTextureKey: 'rear_mount_cookie',
    name: Text.mounts.cookie,
    perk: Text.perks.mountCookie,
    width: 94,
    height: 82,
    rearWidth: 116,
    rearHeight: 92,
    saddleOffsetX: 0,
    saddleOffsetY: -24,
    rearSaddleOffsetY: -30,
    riderScale: 58,
    rearRiderScale: 74,
    catapultHookX: 0.4,
    catapultHookY: 0.16,
    glowColor: 0xfdba74,
    launchMult: 1.0,
    boostThrustMult: 1.02,
    glideLiftMult: 1.14,
    scoreMult: 1.0,
  },
  {
    id: 'sledge',
    textureKey: 'mount_sledge',
    rearTextureKey: 'rear_mount_sledge',
    name: Text.mounts.sledge,
    perk: Text.perks.mountSledge,
    width: 108,
    height: 84,
    rearWidth: 120,
    rearHeight: 102,
    saddleOffsetX: -4,
    saddleOffsetY: -18,
    rearSaddleOffsetY: -26,
    riderScale: 58,
    rearRiderScale: 74,
    catapultHookX: 0.38,
    catapultHookY: 0.16,
    glowColor: 0xfacc15,
    launchMult: 1.02,
    boostThrustMult: 1.15,
    glideLiftMult: 1.04,
    scoreMult: 1.0,
  },
  {
    id: 'tree',
    textureKey: 'mount_tree',
    rearTextureKey: 'rear_mount_tree',
    name: Text.mounts.tree,
    perk: Text.perks.mountTree,
    width: 112,
    height: 82,
    rearWidth: 116,
    rearHeight: 106,
    saddleOffsetX: -10,
    saddleOffsetY: -20,
    rearSaddleOffsetY: -28,
    riderScale: 56,
    rearRiderScale: 72,
    catapultHookX: 0.32,
    catapultHookY: 0.18,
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
  return MOUNTS.find((m) => m.id === id) ?? MOUNTS[3];
}
