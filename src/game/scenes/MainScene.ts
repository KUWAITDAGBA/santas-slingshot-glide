import Phaser from 'phaser';
import Text from '../../locales/en.json';
import {
  ROUTES,
  getGearById,
  getRouteById,
  type GearDef,
  type RouteDef,
  type RouteId,
} from '../data/catalog';
import {
  getCharacterById,
  getMountById,
  type CharacterDef,
  type CharacterId,
  type MountDef,
  type MountId,
} from '../data/roster';
import { preloadGameAssets } from '../utils/assetLoader';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import { loadRecords, saveRecords, type GameSettings } from '../utils/storage';
import { FONT_FAMILY } from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';
import type { HudState } from './HudScene';

type PlayPhase = 'AIM' | 'FLIGHT' | 'SKID' | 'ENDED';

interface WorldGift {
  sprite: Phaser.GameObjects.Image;
  x: number;
  alt: number;
  z: number;
  phaseOffset: number;
  collected: boolean;
}

interface WorldRing {
  sprite: Phaser.GameObjects.Image;
  x: number;
  alt: number;
  z: number;
  triggered: boolean;
}

interface WorldCloud {
  sprite: Phaser.GameObjects.Image;
  x: number;
  alt: number;
  z: number;
  phaseOffset: number;
  hitCooldown: number;
  isBossWave?: boolean;
}

interface WorldCottage {
  sprite: Phaser.GameObjects.Image;
  x: number;
  z: number;
  delivered: boolean;
}

interface WorldSideProp {
  sprite: Phaser.GameObjects.Image;
  x: number;
  z: number;
}

interface WorldGate {
  label: Phaser.GameObjects.Text;
  z: number;
  meters: number;
  isBestFlag: boolean;
}

interface TrailSpeck {
  x: number;
  alt: number;
  z: number;
  life: number;
  color: number;
  size: number;
}

const LANE_WIDTH = 165;
const TRACK_HALF_WIDTH = 265;
const PIXELS_PER_METER = 18;
const GRAVITY_ALT = 490;
const BASE_MAX_BOOST = 100;
const MAX_PULL_PX = 165;
const MIN_PULL_PX = 24;
const PLAYER_Z_OFFSET = 220;
const MAX_DRAW_Z = 2400;
const BASE_MAX_STORM_HITS = 3;

export class MainScene extends Phaser.Scene {
  private skyBg!: Phaser.GameObjects.Image;
  private trackGfx!: Phaser.GameObjects.Graphics;
  private shadowGfx!: Phaser.GameObjects.Graphics;
  private bandGfx!: Phaser.GameObjects.Graphics;
  private cradleGfx!: Phaser.GameObjects.Graphics;
  private trajectoryGfx!: Phaser.GameObjects.Graphics;
  private trailGfx!: Phaser.GameObjects.Graphics;
  private snowOverlay: Phaser.GameObjects.Sprite | null = null;

  private slingshotImg!: Phaser.GameObjects.Image;
  private mountSprite!: Phaser.GameObjects.Image;
  private riderSprite!: Phaser.GameObjects.Image;
  private mountGlow: any = null;

  private activeChar!: CharacterDef;
  private activeMount!: MountDef;
  private activeRoute!: RouteDef;
  private activeGear!: GearDef;
  private settings!: GameSettings;

  private maxBoost = BASE_MAX_BOOST;
  private maxStormHits = BASE_MAX_STORM_HITS;
  private upgradeLaunchMult = 1;
  private upgradeGlideMult = 1;
  private upgradeCoinMult = 1;

  private phase: PlayPhase = 'AIM';

  private playerX = 0;
  private targetLane = 0;
  private playerAlt = 14;
  private playerZ = 0;
  private forwardSpeed = 0;
  private verticalVel = 0;
  private chaseCamX = 0;
  private chaseCamAlt = 132;
  private chaseFocalMult = 1.0;

  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private pointerGlideHeld = false;
  private aimPullRatio = 0.55;
  private aimSteerOffset = 0;

  private boostFuel = BASE_MAX_BOOST;
  private score = 0;
  private bonusScore = 0;
  private giftsCollected = 0;
  private deliveriesCount = 0;
  private ringsHitCount = 0;
  private distanceM = 0;
  private bestDistance = 0;
  private passedRecord = false;
  private stormHits = 0;
  private invulnTimer = 0;
  private boostSfxTimer = 0;
  private skidPuffTimer = 0;

  private bossActive = false;
  private bossTriggered = false;
  private bossWavesSpawned = 0;
  private bossClearedWaves = 0;
  private bossEndZ = 0;
  private routeConquered = false;

  private spawnCursorZ = 680;
  private nextMarkerM = 100;
  private chunkIndex = 0;

  private gifts: WorldGift[] = [];
  private rings: WorldRing[] = [];
  private clouds: WorldCloud[] = [];
  private cottages: WorldCottage[] = [];
  private sideProps: WorldSideProp[] = [];
  private gates: WorldGate[] = [];
  private trailSpecks: TrailSpeck[] = [];

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyP!: Phaser.Input.Keyboard.Key;

  private retryHandler?: () => void;
  private reloadSettingsHandler?: () => void;
  private resizeHandler?: () => void;

  constructor() {
    super({ key: 'MainScene' });
  }

  init(data?: { characterId?: CharacterId; mountId?: MountId; routeId?: RouteId }) {
    const records = loadRecords();
    this.activeChar = getCharacterById(data?.characterId ?? records.characterId);
    this.activeMount = getMountById(data?.mountId ?? records.mountId);
    this.activeRoute = getRouteById(data?.routeId ?? records.routeId);
    this.activeGear = getGearById(records.equippedGearId);
    this.settings = records.settings;

    this.upgradeLaunchMult =
      (1 + (records.slingshotLevel - 1) * 0.08) * (this.activeGear.id === 'rocket' ? 1.18 : 1);
    this.upgradeGlideMult = 1 + (records.glideLevel - 1) * 0.09;
    this.upgradeCoinMult = (1 + (records.incomeLevel - 1) * 0.25) * this.activeRoute.coinMult;
    this.maxBoost =
      BASE_MAX_BOOST +
      this.activeChar.boostBonus +
      (records.glideLevel - 1) * 15 +
      (this.activeGear.id === 'rocket' ? 15 : 0);
    this.maxStormHits = BASE_MAX_STORM_HITS + (this.activeGear.id === 'shield' ? 1 : 0);
  }

  preload() {
    preloadGameAssets(this);
    PixelVfx.preload(this, ['snow', 'poof', 'collect-burst', 'snowflake-burst', 'heavy-landing', 'hit-spark']);
  }

  create() {
    gameAudio.ensureBgm(this);
    this.resetRunState();

    const cam = this.cameras.main;
    this.skyBg = this.add.image(cam.width * 0.5, 0, 'bg_winter_sky').setOrigin(0.5, 0).setDepth(0);
    this.skyBg.setTint(this.activeRoute.skyTint);
    this.sizeSkyBg();

    cam.filters.external.addVignette(0.5, 0.5, 0.94, 0.3);
    this.applySettingsLive();

    this.trackGfx = this.add.graphics().setDepth(5);
    this.shadowGfx = this.add.graphics().setDepth(12);
    this.trajectoryGfx = this.add.graphics().setDepth(18);
    this.trailGfx = this.add.graphics().setDepth(820);
    this.bandGfx = this.add.graphics().setDepth(836);
    this.cradleGfx = this.add.graphics().setDepth(844);

    this.slingshotImg = this.add.image(cam.width * 0.5, cam.height * 0.72, 'rear_slingshot').setDepth(760);
    this.slingshotImg.setDisplaySize(220, 220);

    this.mountSprite = this.add.image(cam.width * 0.5, cam.height * 0.74, this.activeMount.rearTextureKey).setDepth(840);
    this.mountSprite.setDisplaySize(this.activeMount.rearWidth, this.activeMount.rearHeight);
    if (this.settings.graphicsQuality !== 'low') {
      this.mountSprite.enableFilters();
      this.mountGlow = this.mountSprite.filters.internal.addGlow(this.activeMount.glowColor, 2, 0, 1);
    } else {
      this.mountGlow = null;
    }

    this.riderSprite = this.add.image(cam.width * 0.5, cam.height * 0.74, this.activeChar.rearTextureKey).setDepth(850);
    this.riderSprite.setDisplaySize(this.activeMount.rearRiderScale, this.activeMount.rearRiderScale);

    const records = loadRecords();
    this.bestDistance = records.bestDistance;

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
      this.keyEsc = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      this.keyP = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    }

    this.bindInputs();

    if (this.scene.isActive('HudScene')) {
      this.scene.stop('HudScene');
    }
    this.scene.launch('HudScene');

    this.retryHandler = () => this.restartRun();
    this.reloadSettingsHandler = () => this.applySettingsLive();
    this.events.on('hud:retry', this.retryHandler);
    this.events.on('hud:reloadSettings', this.reloadSettingsHandler);

    this.resizeHandler = () => {
      if (!this.scene.isActive()) return;
      this.sizeSkyBg();
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeHandler);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.retryHandler) this.events.off('hud:retry', this.retryHandler);
      if (this.reloadSettingsHandler) this.events.off('hud:reloadSettings', this.reloadSettingsHandler);
      if (this.resizeHandler) this.scale.off(Phaser.Scale.Events.RESIZE, this.resizeHandler);
      this.input.off('pointerdown');
      this.input.off('pointermove');
      this.input.off('pointerup');
    });

    this.spawnCursorZ = 680;
    this.ensureWorldAhead();
    if (this.bestDistance > 0) {
      this.spawnGate(this.bestDistance * PIXELS_PER_METER, this.bestDistance, true);
    }

    this.renderPerspectiveScene();
    this.emitHud();
  }

  private applySettingsLive() {
    this.settings = loadRecords().settings;
    if (this.settings.graphicsQuality === 'low') {
      if (this.snowOverlay) {
        this.snowOverlay.destroy();
        this.snowOverlay = null;
      }
    } else if (!this.snowOverlay || !this.snowOverlay.active) {
      this.snowOverlay = PixelVfx.play(this, 'snow', 0, 0, { depth: 1200 });
    }
  }

  private sizeSkyBg() {
    const cam = this.cameras.main;
    const horizonY = cam.height * 0.34;
    const targetH = Math.ceil(horizonY + 52);
    const tex = this.textures.get('bg_winter_sky').getSourceImage();
    const aspect = tex && tex.height > 0 ? tex.width / tex.height : 16 / 9;
    const targetW = Math.max(Math.ceil(cam.width * 1.4), Math.ceil(targetH * aspect));
    this.skyBg.setDisplaySize(targetW, targetH);
    this.skyBg.setPosition(cam.width * 0.5, 0);
  }

  private resetRunState() {
    this.phase = 'AIM';
    this.playerX = 0;
    this.targetLane = 0;
    this.playerAlt = 14;
    this.playerZ = 0;
    this.forwardSpeed = 0;
    this.verticalVel = 0;
    this.chaseCamX = 0;
    this.chaseCamAlt = 132;
    this.chaseFocalMult = 1.0;
    this.isDragging = false;
    this.pointerGlideHeld = false;
    this.aimPullRatio = 0.55;
    this.aimSteerOffset = 0;
    this.boostFuel = this.maxBoost;
    this.score = 0;
    this.bonusScore = 0;
    this.giftsCollected = 0;
    this.deliveriesCount = 0;
    this.ringsHitCount = 0;
    this.distanceM = 0;
    this.passedRecord = false;
    this.stormHits = 0;
    this.invulnTimer = 0;
    this.boostSfxTimer = 0;
    this.skidPuffTimer = 0;
    this.bossActive = false;
    this.bossTriggered = false;
    this.bossWavesSpawned = 0;
    this.bossClearedWaves = 0;
    this.bossEndZ = 0;
    this.routeConquered = false;
    this.nextMarkerM = 100;
    this.chunkIndex = 0;
    this.gifts = [];
    this.rings = [];
    this.clouds = [];
    this.cottages = [];
    this.sideProps = [];
    this.gates = [];
    this.trailSpecks = [];
  }

  private restartRun() {
    this.scene.stop('HudScene');
    this.scene.restart({
      characterId: this.activeChar.id,
      mountId: this.activeMount.id,
      routeId: this.activeRoute.id,
    });
  }

  private isTopRightHudClick(pointer: Phaser.Input.Pointer): boolean {
    const w = this.cameras.main.width;
    return pointer.y < 68 && pointer.x > w - 165;
  }

  private bindInputs() {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isTopRightHudClick(pointer)) return;
      gameAudio.ensureBgm(this);

      if (this.phase === 'AIM') {
        this.isDragging = true;
        this.dragStartX = pointer.x;
        this.dragStartY = pointer.y;
        this.aimPullRatio = 0.25;
      } else if (this.phase === 'FLIGHT') {
        this.pointerGlideHeld = true;
        this.dragStartX = pointer.x;
        this.dragStartY = pointer.y;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;

      if (this.phase === 'AIM' && this.isDragging) {
        const pullDy = Math.max(0, pointer.y - this.dragStartY);
        const pullDx = pointer.x - this.dragStartX;
        this.aimPullRatio = Phaser.Math.Clamp(0.2 + pullDy / MAX_PULL_PX, 0.15, 1.0);
        this.aimSteerOffset = Phaser.Math.Clamp(-pullDx / 160, -1, 1);
      } else if (this.phase === 'FLIGHT' && this.pointerGlideHeld) {
        const dx = pointer.x - this.dragStartX;
        const threshold = Math.max(22, 42 / this.settings.sensitivity);
        if (Math.abs(dx) > threshold) {
          const dir = dx > 0 ? 1 : -1;
          this.shiftLane((this.settings.invertSwipe ? -dir : dir) as -1 | 1);
          this.dragStartX = pointer.x;
        }
      }
    });

    this.input.on('pointerup', () => {
      this.pointerGlideHeld = false;
      if (this.phase === 'AIM' && this.isDragging) {
        this.isDragging = false;
        if (this.aimPullRatio * MAX_PULL_PX >= MIN_PULL_PX) {
          this.launchForward();
        }
      }
    });
  }

  private shiftLane(dir: -1 | 1) {
    const next = Phaser.Math.Clamp(this.targetLane + dir, -1, 1);
    if (next !== this.targetLane) {
      this.targetLane = next;
    }
  }

  private launchForward() {
    if (this.phase !== 'AIM') return;
    const power = Phaser.Math.Clamp(this.aimPullRatio, 0.25, 1);
    const launchMult = this.activeChar.launchMult * this.activeMount.launchMult * this.upgradeLaunchMult;

    this.forwardSpeed = (580 + power * 520) * launchMult * this.activeRoute.speedMult;
    this.verticalVel = (260 + power * 240) * launchMult;
    this.playerX = this.aimSteerOffset * 120;
    this.targetLane = this.aimSteerOffset < -0.35 ? -1 : this.aimSteerOffset > 0.35 ? 1 : 0;
    this.phase = 'FLIGHT';

    this.bandGfx.clear();
    this.cradleGfx.clear();
    this.trajectoryGfx.clear();

    gameAudio.playSfx(this, 'sfx_launch', 0.78);
    PixelVfx.play(this, 'poof', this.mountSprite.x, this.mountSprite.y, { scale: 2, depth: 870 });
    this.triggerShake(160, 0.008);
  }

  private triggerShake(durationMs: number, intensity: number) {
    if (!this.settings.dynamicCam) return;
    this.cameras.main.shake(durationMs, intensity);
  }

  update(_time: number, delta: number) {
    const dt = Math.min(delta / 1000, 0.05);

    if (this.keyR && Phaser.Input.Keyboard.JustDown(this.keyR)) {
      this.restartRun();
      return;
    }
    if (
      (this.keyEsc && Phaser.Input.Keyboard.JustDown(this.keyEsc)) ||
      (this.keyP && Phaser.Input.Keyboard.JustDown(this.keyP))
    ) {
      this.events.emit('hud:requestPause');
      return;
    }

    if (this.phase === 'AIM') {
      this.handleAimKeyboard(dt);
      this.renderPerspectiveScene();
      this.emitHud();
      return;
    }

    if (this.phase === 'FLIGHT') {
      this.handleFlightSteerInput();
      this.updateFlightPhysics(dt);
      this.ensureWorldAhead();
      this.checkBossProgression();
      this.checkWorldCollisions(dt);
    } else if (this.phase === 'SKID') {
      this.updateSkidPhysics(dt);
    }

    // Smooth 3rd-person chase camera update
    this.chaseCamX = Phaser.Math.Linear(this.chaseCamX, this.playerX * 0.56, Math.min(1, 7.5 * dt));
    this.chaseCamAlt = Phaser.Math.Linear(this.chaseCamAlt, 132 + this.playerAlt * 0.78, Math.min(1, 8.5 * dt));
    if (this.settings.dynamicCam) {
      const speedRatio = Phaser.Math.Clamp((this.forwardSpeed - 450) / 1600, 0, 1);
      this.chaseFocalMult = Phaser.Math.Linear(this.chaseFocalMult, 1.0 - speedRatio * 0.18, Math.min(1, 5 * dt));
    } else {
      this.chaseFocalMult = 1.0;
    }

    this.distanceM = Math.floor(this.playerZ / PIXELS_PER_METER);
    this.score = this.distanceM * 10 + this.bonusScore;

    if (this.bestDistance > 0 && !this.passedRecord && this.distanceM > this.bestDistance) {
      this.passedRecord = true;
      gameAudio.playSfx(this, 'sfx_deliver', 0.7);
      PixelVfx.play(this, 'collect-burst', this.mountSprite.x, this.mountSprite.y, { scale: 2, depth: 880 });
      this.events.emit('hud:banner', Text.feedback.newRecord, '#fde047');
    }

    this.updateTrailSpecks(dt);
    this.renderPerspectiveScene();
    this.emitHud();
  }

  private checkBossProgression() {
    if (!this.bossTriggered && this.distanceM >= this.activeRoute.goalDistance - 25) {
      this.bossTriggered = true;
      this.bossActive = true;
      this.bossWavesSpawned = 3;
      this.bossClearedWaves = 0;
      this.events.emit('hud:banner', Text.feedback.bossIncoming, '#f87171');
      gameAudio.playSfx(this, 'sfx_hit', 0.55, 0.85);

      const bossStartZ = this.playerZ + 620;
      for (let wIdx = 0; wIdx < 3; wIdx++) {
        const waveZ = bossStartZ + wIdx * 420;
        const safeLane = Phaser.Math.Between(-1, 1);
        [-1, 0, 1].forEach((lane) => {
          if (lane === safeLane) return;
          const cloud = this.add.image(0, 0, 'hazard_cloud').setDepth(320);
          cloud.setDisplaySize(134, 102);
          this.clouds.push({
            sprite: cloud,
            x: lane * LANE_WIDTH,
            alt: 75 + (wIdx % 2) * 75,
            z: waveZ,
            phaseOffset: wIdx * 0.8,
            hitCooldown: 0,
            isBossWave: true,
          });
        });
        this.bossEndZ = waveZ + 120;
      }
    }

    if (this.bossActive) {
      const remainingBossClouds = this.clouds.filter((c) => c.isBossWave && c.z > this.playerZ).length;
      const wavesRemaining = Math.ceil(remainingBossClouds / 2);
      this.bossClearedWaves = Math.max(0, 3 - wavesRemaining);

      if (this.playerZ > this.bossEndZ && !this.routeConquered) {
        this.bossActive = false;
        this.bossClearedWaves = 3;
        this.routeConquered = true;
        this.bonusScore += 500;
        gameAudio.playSfx(this, 'sfx_deliver', 0.85);
        PixelVfx.play(this, 'collect-burst', this.mountSprite.x, this.mountSprite.y, { scale: 2, depth: 890 });
        this.events.emit('hud:banner', formatText(Text.feedback.bossCleared, { pts: 500 }), '#86efac');
      }
    }
  }

  private handleAimKeyboard(dt: number) {
    if (this.isDragging) return;
    if (this.cursors) {
      if (this.cursors.down.isDown || (this.keyS && this.keyS.isDown)) {
        this.aimPullRatio = Math.min(1, this.aimPullRatio + 0.85 * dt);
      } else if (this.cursors.up.isDown || (this.keyW && this.keyW.isDown)) {
        this.aimPullRatio = Math.max(0.25, this.aimPullRatio - 0.85 * dt);
      }
      if (this.cursors.left.isDown || (this.keyA && this.keyA.isDown)) {
        this.aimSteerOffset = Math.max(-1, this.aimSteerOffset - 1.5 * dt);
      } else if (this.cursors.right.isDown || (this.keyD && this.keyD.isDown)) {
        this.aimSteerOffset = Math.min(1, this.aimSteerOffset + 1.5 * dt);
      }
    }
    if (this.keySpace && Phaser.Input.Keyboard.JustDown(this.keySpace)) {
      this.launchForward();
    }
  }

  private handleFlightSteerInput() {
    if (this.cursors) {
      if (Phaser.Input.Keyboard.JustDown(this.cursors.left) || (this.keyA && Phaser.Input.Keyboard.JustDown(this.keyA))) {
        this.shiftLane(-1);
      }
      if (Phaser.Input.Keyboard.JustDown(this.cursors.right) || (this.keyD && Phaser.Input.Keyboard.JustDown(this.keyD))) {
        this.shiftLane(1);
      }
    }
  }

  private updateFlightPhysics(dt: number) {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.boostSfxTimer > 0) this.boostSfxTimer = Math.max(0, this.boostSfxTimer - dt);

    const desiredX = this.targetLane * LANE_WIDTH;
    const prevX = this.playerX;
    this.playerX = Phaser.Math.Linear(this.playerX, desiredX, Math.min(1, 11 * this.settings.sensitivity * dt));
    const lateralSpeed = (this.playerX - prevX) / Math.max(0.001, dt);

    const glideInput =
      this.pointerGlideHeld ||
      (this.keySpace && this.keySpace.isDown) ||
      (this.cursors && this.cursors.up.isDown) ||
      (this.keyW && this.keyW.isDown);

    const diveInput =
      (this.cursors && this.cursors.down.isDown) ||
      (this.keyS && this.keyS.isDown);

    const liftMult = this.activeChar.glideLiftMult * this.activeMount.glideLiftMult * this.upgradeGlideMult;
    const thrustMult = this.activeMount.boostThrustMult * this.upgradeGlideMult;
    const progressMeters = this.playerZ / PIXELS_PER_METER;
    const progressiveCruiseSpeed = (600 + Math.min(1450, progressMeters * 1.65)) * this.activeRoute.speedMult;

    if (this.forwardSpeed < progressiveCruiseSpeed) {
      this.forwardSpeed = Math.min(progressiveCruiseSpeed, this.forwardSpeed + (160 + progressMeters * 0.25) * dt);
    } else {
      this.forwardSpeed = Math.max(progressiveCruiseSpeed, this.forwardSpeed * Math.pow(0.996, dt * 60));
    }

    let activelyBoosting = false;
    this.verticalVel -= GRAVITY_ALT * dt;

    if (diveInput) {
      this.verticalVel -= 560 * dt;
      this.forwardSpeed = Math.min(2450, this.forwardSpeed + 110 * dt);
      if (this.settings.graphicsQuality !== 'low') {
        this.trailSpecks.push({
          x: this.playerX,
          alt: this.playerAlt + 10,
          z: this.playerZ - 16,
          life: 0.25,
          color: 0xbae6fd,
          size: 5,
        });
      }
    } else if (glideInput) {
      if (this.verticalVel < -40) {
        this.forwardSpeed = Math.min(2450, this.forwardSpeed + Math.min(-this.verticalVel, 320) * 0.24 * liftMult * dt);
        this.verticalVel = Phaser.Math.Linear(this.verticalVel, -58 / liftMult, Math.min(1, 6.5 * dt));
      }

      if (this.boostFuel > 0) {
        activelyBoosting = true;
        this.boostFuel = Math.max(0, this.boostFuel - 28 * dt);
        this.forwardSpeed = Math.min(2450, this.forwardSpeed + 300 * thrustMult * dt);
        this.verticalVel = Math.min(320, this.verticalVel + 610 * liftMult * dt);

        if (this.boostSfxTimer <= 0) {
          gameAudio.playSfx(this, 'sfx_boost', 0.34, 1.08);
          this.boostSfxTimer = 0.48;
        }

        if (this.settings.graphicsQuality !== 'low') {
          this.trailSpecks.push({
            x: this.playerX + Phaser.Math.Between(-18, 18),
            alt: this.playerAlt + Phaser.Math.Between(-4, 14),
            z: this.playerZ - 24,
            life: 0.38,
            color: Math.random() > 0.4 ? this.activeChar.trailColor : 0xf97316,
            size: Phaser.Math.Between(6, 10),
          });
        }
      }
    }

    this.playerZ += this.forwardSpeed * dt;
    this.playerAlt += this.verticalVel * dt;

    if (this.playerAlt > 460) {
      this.playerAlt = 460;
      this.verticalVel = Math.min(this.verticalVel, 0);
    }

    const targetBank = Phaser.Math.Clamp(lateralSpeed * 0.028, -20, 20);
    this.mountSprite.angle = Phaser.Math.Linear(this.mountSprite.angle, targetBank, Math.min(1, 12 * dt));

    if (this.mountGlow) {
      this.mountGlow.outerStrength = activelyBoosting ? 7 : glideInput ? 4 : 2;
    }

    if (this.playerAlt <= 0) {
      this.playerAlt = 0;
      if (this.verticalVel < -110 && this.forwardSpeed > 260) {
        this.verticalVel = Math.min(200, -this.verticalVel * 0.42);
        this.forwardSpeed *= 0.82;
        PixelVfx.play(this, 'heavy-landing', this.mountSprite.x, this.mountSprite.y + 24, { scale: 1, depth: 870 });
        this.triggerShake(90, 0.006);
        gameAudio.playSfx(this, 'sfx_hit', 0.3, 1.25);
      } else {
        this.phase = 'SKID';
        this.verticalVel = 0;
        PixelVfx.play(this, 'heavy-landing', this.mountSprite.x, this.mountSprite.y + 24, { scale: 1, depth: 870 });
      }
    }
  }

  private updateSkidPhysics(dt: number) {
    this.playerAlt = 0;
    this.mountSprite.angle = Phaser.Math.Linear(this.mountSprite.angle, 0, Math.min(1, 12 * dt));
    this.forwardSpeed = Math.max(0, this.forwardSpeed - 360 * dt);
    this.playerZ += this.forwardSpeed * dt;

    this.skidPuffTimer -= dt;
    if (this.forwardSpeed > 60 && this.skidPuffTimer <= 0 && this.settings.graphicsQuality !== 'low') {
      this.skidPuffTimer = 0.06;
      this.trailSpecks.push({
        x: this.playerX + Phaser.Math.Between(-24, 24),
        alt: 4,
        z: this.playerZ - 18,
        life: 0.32,
        color: 0xf8fafc,
        size: Phaser.Math.Between(6, 10),
      });
    }

    if (this.forwardSpeed <= 12) {
      this.forwardSpeed = 0;
      this.finishRun(false);
    }
  }

  private computeCoinsEarned(): number {
    return Math.max(
      15,
      Math.round((this.distanceM * 0.28 + this.giftsCollected * 10 + this.deliveriesCount * 18) * this.upgradeCoinMult),
    );
  }

  private finishRun(crashedByStorm = false) {
    if (this.phase === 'ENDED') return;
    this.phase = 'ENDED';

    const prev = loadRecords();
    const isNewRecord = this.distanceM > prev.bestDistance;
    const coinsEarned = this.computeCoinsEarned() + (this.routeConquered ? 60 : 0);
    const gemsEarned = (isNewRecord ? 2 : 0) + (this.routeConquered ? 3 : 0);
    const nextBest = Math.max(prev.bestDistance, this.distanceM);

    const unlockedRoutes = [...prev.unlockedRoutes];
    for (const r of ROUTES) {
      if (nextBest >= r.unlockDistance && !unlockedRoutes.includes(r.id)) {
        unlockedRoutes.push(r.id);
      }
    }

    saveRecords({
      ...prev,
      bestDistance: nextBest,
      bestScore: Math.max(prev.bestScore, this.score),
      characterId: this.activeChar.id,
      mountId: this.activeMount.id,
      routeId: this.activeRoute.id,
      unlockedRoutes,
      coins: prev.coins + coinsEarned,
      gems: prev.gems + gemsEarned,
      totalDistance: prev.totalDistance + this.distanceM,
      chestReady: true,
      hasPlayedOnce: true,
      missions: {
        ...prev.missions,
        deliveriesSingleRunBest: Math.max(prev.missions.deliveriesSingleRunBest, this.deliveriesCount),
        totalGifts: prev.missions.totalGifts + this.giftsCollected,
        bestDistance: nextBest,
        totalRings: prev.missions.totalRings + this.ringsHitCount,
      },
    });

    this.events.emit(
      'hud:banner',
      crashedByStorm ? Text.feedback.stormCrash : Text.feedback.touchdown,
      crashedByStorm ? '#fca5a5' : '#bae6fd',
    );

    this.time.delayedCall(1050, () => {
      if (!this.scene.isActive()) return;
      this.scene.stop('HudScene');
      this.scene.start('GameOverScene', {
        distanceM: this.distanceM,
        score: this.score,
        coinsEarned,
        gifts: this.giftsCollected,
        deliveries: this.deliveriesCount,
        isNewRecord,
        crashedByStorm,
        routeConquered: this.routeConquered,
        routeName: this.activeRoute.name,
        characterId: this.activeChar.id,
        mountId: this.activeMount.id,
      });
    });
  }

  private ensureWorldAhead() {
    const camZ = this.playerZ - PLAYER_Z_OFFSET;
    const horizonZ = camZ + MAX_DRAW_Z;

    while (this.spawnCursorZ < horizonZ) {
      this.spawnChunk(this.spawnCursorZ);
      this.spawnCursorZ += 580;
      this.chunkIndex++;
    }

    while (this.nextMarkerM * PIXELS_PER_METER < horizonZ) {
      this.spawnGate(this.nextMarkerM * PIXELS_PER_METER, this.nextMarkerM, false);
      this.nextMarkerM += 100;
    }

    const cullZ = camZ + 55;
    this.gifts = this.gifts.filter((g) => {
      if (g.z < cullZ || g.collected) {
        if (!g.collected) g.sprite.destroy();
        return false;
      }
      return true;
    });
    this.rings = this.rings.filter((r) => {
      if (r.z < cullZ) {
        r.sprite.destroy();
        return false;
      }
      return true;
    });
    this.clouds = this.clouds.filter((c) => {
      if (c.z < cullZ) {
        c.sprite.destroy();
        return false;
      }
      return true;
    });
    this.cottages = this.cottages.filter((c) => {
      if (c.z < cullZ) {
        c.sprite.destroy();
        return false;
      }
      return true;
    });
    this.sideProps = this.sideProps.filter((p) => {
      if (p.z < cullZ) {
        p.sprite.destroy();
        return false;
      }
      return true;
    });
    this.gates = this.gates.filter((g) => {
      if (g.z < cullZ) {
        g.label.destroy();
        return false;
      }
      return true;
    });
  }

  private spawnChunk(chunkZ: number) {
    const houseLane = Phaser.Math.Between(-1, 1);
    const houseX = houseLane * LANE_WIDTH;
    const house = this.add.image(0, 0, 'chimney_house').setDepth(200);
    house.setDisplaySize(130, 130);
    this.cottages.push({
      sprite: house,
      x: houseX,
      z: chunkZ + 120,
      delivered: false,
    });

    if (this.chunkIndex % 2 === 0) {
      const giftLane = Phaser.Math.Between(-1, 1);
      const giftX = giftLane * LANE_WIDTH;
      const giftAlt = Phaser.Math.Between(0, 1) === 0 ? 40 : Phaser.Math.Between(115, 210);
      for (let i = 0; i < 2; i++) {
        const gift = this.add.image(0, 0, 'gift_box').setDepth(300);
        gift.setDisplaySize(36, 36);
        this.gifts.push({
          sprite: gift,
          x: giftX,
          alt: giftAlt + i * 24,
          z: chunkZ + 110 + i * 145,
          phaseOffset: i * 0.8 + chunkZ * 0.01,
          collected: false,
        });
      }
    }

    let ringLane = 99;
    if (this.chunkIndex % 2 === 1) {
      ringLane = Phaser.Math.Between(-1, 1);
      const ring = this.add.image(0, 0, 'boost_ring').setDepth(300);
      ring.setDisplaySize(120, 120);
      if (this.settings.graphicsQuality !== 'low') {
        ring.enableFilters();
        ring.filters.internal.addGlow(0xfb7185, 3, 0, 1);
      }
      this.rings.push({
        sprite: ring,
        x: ringLane * LANE_WIDTH,
        alt: Phaser.Math.Between(105, 230),
        z: chunkZ + 330,
        triggered: false,
      });
    }

    if (chunkZ > 1350) {
      const lanes = [-1, 0, 1].filter((l) => l !== ringLane);
      Phaser.Utils.Array.Shuffle(lanes);
      const cloudCount = chunkZ > 3960 && lanes.length >= 2 ? 2 : 1;
      for (let i = 0; i < cloudCount; i++) {
        const cloudLane = lanes[i];
        const cloud = this.add.image(0, 0, 'hazard_cloud').setDepth(310);
        cloud.setDisplaySize(124, 96);
        this.clouds.push({
          sprite: cloud,
          x: cloudLane * LANE_WIDTH,
          alt: Phaser.Math.Between(45, 200),
          z: chunkZ + 340 + i * 70,
          phaseOffset: chunkZ * 0.02 + i,
          hitCooldown: 0,
        });
      }
    }

    const leftProp = this.add.image(0, 0, 'chimney_house').setDepth(100);
    leftProp.setDisplaySize(160, 160);
    this.sideProps.push({ sprite: leftProp, x: -395, z: chunkZ + 180 });

    const rightProp = this.add.image(0, 0, this.chunkIndex % 2 === 0 ? 'ui_tree' : 'chimney_house').setDepth(100);
    rightProp.setDisplaySize(160, 160);
    this.sideProps.push({ sprite: rightProp, x: 395, z: chunkZ + 360 });
  }

  private spawnGate(z: number, meters: number, isBestFlag: boolean) {
    const txt = this.add
      .text(
        0,
        0,
        isBestFlag ? formatText(Text.hud.bestFlag, { m: meters }) : formatText(Text.hud.markerDistance, { m: meters }),
        {
          fontFamily: FONT_FAMILY,
          fontSize: isBestFlag ? '16px' : '14px',
          fontStyle: 'bold',
          color: isBestFlag ? '#fef08a' : '#e0f2fe',
          backgroundColor: isBestFlag ? '#7f1d1dcc' : '#0b1d3acc',
          padding: { x: 10, y: 4 },
        },
      )
      .setOrigin(0.5)
      .setDepth(260);
    this.gates.push({ label: txt, z, meters, isBestFlag });
  }

  private checkWorldCollisions(dt: number) {
    const pz = this.playerZ;
    const px = this.playerX;
    const pAlt = this.playerAlt;
    const magnetMult = this.activeGear.id === 'magnet' ? 1.7 : 1.0;

    for (const g of this.gifts) {
      if (g.collected) continue;
      if (
        Math.abs(g.z - pz) < 60 * magnetMult &&
        Math.abs(g.x - px) < 78 * magnetMult &&
        Math.abs(g.alt - pAlt) < 72 * magnetMult
      ) {
        g.collected = true;
        const sx = g.sprite.x;
        const sy = g.sprite.y;
        g.sprite.destroy();
        this.giftsCollected += 1;
        const pts = Math.round(150 * this.activeChar.giftScoreMult * this.activeMount.scoreMult);
        this.bonusScore += pts;
        this.boostFuel = Math.min(this.maxBoost, this.boostFuel + 6);
        gameAudio.playSfx(this, 'sfx_collect', 0.65);
        PixelVfx.play(this, 'collect-burst', sx, sy, { scale: 2, depth: 890 });
        this.spawnFloatingText(sx, sy - 24, formatText(Text.feedback.giftPickup, { pts }), '#fde047');
      }
    }

    for (const r of this.rings) {
      r.sprite.angle += 45 * dt;
      if (
        !r.triggered &&
        Math.abs(r.z - pz) < 65 * magnetMult &&
        Math.abs(r.x - px) < 82 * magnetMult &&
        Math.abs(r.alt - pAlt) < 86 * magnetMult
      ) {
        r.triggered = true;
        this.ringsHitCount += 1;
        const pts = Math.round(300 * this.activeMount.scoreMult);
        this.bonusScore += pts;
        this.boostFuel = Math.min(this.maxBoost, this.boostFuel + 18);
        this.forwardSpeed = Math.min(2450, Math.max(this.forwardSpeed + 280, 920));
        this.verticalVel = Math.max(this.verticalVel, 200);

        gameAudio.playSfx(this, 'sfx_boost', 0.78);
        PixelVfx.play(this, 'snowflake-burst', r.sprite.x, r.sprite.y, { scale: 2, depth: 890 });
        this.triggerShake(110, 0.006);
        this.tweens.add({
          targets: r.sprite,
          alpha: 0,
          duration: 280,
          ease: 'Quad.easeOut',
        });
        this.spawnFloatingText(r.sprite.x, r.sprite.y - 30, formatText(Text.feedback.boostRing, { pts }), '#fb7185');
      }
    }

    for (const c of this.cottages) {
      if (c.delivered) continue;
      if (Math.abs(c.z - pz) < 68 && Math.abs(c.x - px) < 80 && pAlt < 250) {
        c.delivered = true;
        this.deliveriesCount += 1;
        const pts = Math.round(250 * this.activeChar.deliveryBonusMult * this.activeMount.scoreMult);
        this.bonusScore += pts;
        this.boostFuel = Math.min(this.maxBoost, this.boostFuel + 8);
        this.forwardSpeed = Math.min(2450, this.forwardSpeed + 85);
        this.verticalVel = Math.max(this.verticalVel + 145, 210);

        gameAudio.playSfx(this, 'sfx_deliver', 0.75);
        PixelVfx.play(this, 'collect-burst', this.mountSprite.x, this.mountSprite.y, { scale: 2, depth: 890 });
        this.spawnFloatingText(
          this.mountSprite.x,
          this.mountSprite.y - 36,
          formatText(Text.feedback.chimneyDelivery, { pts }),
          '#86efac',
        );
      }
    }

    for (const cl of this.clouds) {
      if (cl.hitCooldown > 0) cl.hitCooldown -= dt;
      if (
        this.invulnTimer <= 0 &&
        cl.hitCooldown <= 0 &&
        Math.abs(cl.z - pz) < 58 &&
        Math.abs(cl.x - px) < 76 &&
        Math.abs(cl.alt - pAlt) < 70
      ) {
        cl.hitCooldown = 1.0;
        this.invulnTimer = 0.75;
        this.stormHits += 1;
        const hitsLeft = Math.max(0, this.maxStormHits - this.stormHits);

        gameAudio.playSfx(this, 'sfx_hit', 0.75);
        PixelVfx.play(this, 'hit-spark', this.mountSprite.x, this.mountSprite.y, { scale: 2, depth: 895 });
        PixelVfx.play(this, 'snowflake-burst', cl.sprite.x, cl.sprite.y, { scale: 2, depth: 890 });
        this.triggerShake(hitsLeft === 0 ? 280 : 180, hitsLeft === 0 ? 0.018 : 0.012);

        this.mountSprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.riderSprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.time.delayedCall(140, () => {
          if (this.mountSprite && this.mountSprite.active) this.mountSprite.clearTint();
          if (this.riderSprite && this.riderSprite.active) this.riderSprite.clearTint();
        });

        if (this.stormHits >= this.maxStormHits) {
          this.forwardSpeed = 0;
          this.verticalVel = 0;
          this.spawnFloatingText(this.mountSprite.x, this.mountSprite.y - 42, Text.feedback.stormCrash, '#fca5a5');
          this.finishRun(true);
          return;
        }

        this.forwardSpeed = Math.max(180, this.forwardSpeed * this.activeChar.stormSlowFactor);
        this.verticalVel = Math.min(this.verticalVel, -120);
        this.spawnFloatingText(
          this.mountSprite.x,
          this.mountSprite.y - 42,
          formatText(Text.feedback.stormHitLeft, { left: hitsLeft }),
          '#93c5fd',
        );
      }
    }
  }

  private spawnFloatingText(x: number, y: number, message: string, color: string) {
    const txt = this.add
      .text(x, y, message, {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        fontStyle: 'bold',
        color,
        stroke: '#07142b',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(950);

    this.tweens.add({
      targets: txt,
      y: y - 48,
      alpha: 0,
      duration: 850,
      ease: 'Quad.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private updateTrailSpecks(dt: number) {
    for (let i = this.trailSpecks.length - 1; i >= 0; i--) {
      this.trailSpecks[i].life -= dt;
      if (this.trailSpecks[i].life <= 0) {
        this.trailSpecks.splice(i, 1);
      }
    }
  }

  private projectPoint(
    worldX: number,
    worldAlt: number,
    worldZ: number,
    camX: number,
    camAlt: number,
    camZ: number,
    cx: number,
    horizonY: number,
    focal: number,
  ): { x: number; y: number; scale: number; dz: number } | null {
    const dz = worldZ - camZ;
    if (dz <= 45 || dz > MAX_DRAW_Z + 300) return null;
    const scale = focal / dz;
    return {
      x: cx + (worldX - camX) * scale,
      y: horizonY + (camAlt - worldAlt) * scale,
      scale,
      dz,
    };
  }

  private renderPerspectiveScene() {
    const cam = this.cameras.main;
    const w = cam.width;
    const h = cam.height;
    const cx = w * 0.5;
    const horizonY = h * 0.34;
    const focal = w * 0.88 * this.chaseFocalMult;

    const camZ = this.playerZ - PLAYER_Z_OFFSET;
    const camX = this.chaseCamX;
    const camAlt = this.chaseCamAlt;

    this.skyBg.x = cx - camX * 0.08;

    this.trackGfx.clear();
    this.trackGfx.fillStyle(0x07142b, 1);
    this.trackGfx.fillRect(0, horizonY, w, h - horizonY);

    const sliceCount = 24;
    const stepZ = 95;
    const zOffset = this.playerZ % (stepZ * 2);

    for (let i = sliceCount; i >= 0; i--) {
      const zFar = camZ + 120 + (i + 1) * stepZ - zOffset;
      const zNear = camZ + 120 + i * stepZ - zOffset;
      const pFar = this.projectPoint(0, 0, zFar, camX, camAlt, camZ, cx, horizonY, focal);
      const pNear = this.projectPoint(0, 0, zNear, camX, camAlt, camZ, cx, horizonY, focal);
      if (!pFar || !pNear) continue;

      const altBand = i % 2 === 0;
      const roadLeftFar = pFar.x - TRACK_HALF_WIDTH * pFar.scale;
      const roadRightFar = pFar.x + TRACK_HALF_WIDTH * pFar.scale;
      const roadLeftNear = pNear.x - TRACK_HALF_WIDTH * pNear.scale;
      const roadRightNear = pNear.x + TRACK_HALF_WIDTH * pNear.scale;

      this.trackGfx.fillStyle(altBand ? 0x132c52 : 0x0d2140, 1);
      this.fillTrapezoid(this.trackGfx, 0, pFar.y, w, pFar.y, w, pNear.y, 0, pNear.y);

      this.trackGfx.fillStyle(altBand ? 0xe0f2fe : 0xcbe4ff, 1);
      this.fillTrapezoid(
        this.trackGfx,
        roadLeftFar,
        pFar.y,
        roadRightFar,
        pFar.y,
        roadRightNear,
        pNear.y,
        roadLeftNear,
        pNear.y,
      );

      if (altBand) {
        const div = LANE_WIDTH * 0.5;
        [-div, div].forEach((dx) => {
          const lf = pFar.x + dx * pFar.scale;
          const ln = pNear.x + dx * pNear.scale;
          this.trackGfx.lineStyle(Math.max(1.5, 4 * pNear.scale), 0x38bdf8, 0.72);
          this.trackGfx.strokeLineShape(new Phaser.Geom.Line(lf, pFar.y, ln, pNear.y));
        });
      }

      this.trackGfx.lineStyle(Math.max(2, 6 * pNear.scale), 0xf8fafc, 0.9);
      this.trackGfx.strokeLineShape(new Phaser.Geom.Line(roadLeftFar, pFar.y, roadLeftNear, pNear.y));
      this.trackGfx.strokeLineShape(new Phaser.Geom.Line(roadRightFar, pFar.y, roadRightNear, pNear.y));
    }

    this.shadowGfx.clear();
    const t = this.time.now * 0.004;

    for (const p of this.sideProps) {
      const proj = this.projectPoint(p.x, 0, p.z, camX, camAlt, camZ, cx, horizonY, focal);
      if (!proj) {
        p.sprite.setVisible(false);
        continue;
      }
      p.sprite.setVisible(true);
      const sz = 165 * proj.scale;
      p.sprite.setPosition(proj.x, proj.y - sz * 0.44);
      p.sprite.setDisplaySize(sz, sz);
      p.sprite.setDepth(800 - Math.min(790, Math.round(proj.dz * 0.3)));
    }

    for (const c of this.cottages) {
      const proj = this.projectPoint(c.x, 0, c.z, camX, camAlt, camZ, cx, horizonY, focal);
      if (!proj) {
        c.sprite.setVisible(false);
        continue;
      }
      c.sprite.setVisible(true);
      const sz = 148 * proj.scale;
      c.sprite.setPosition(proj.x, proj.y - sz * 0.42);
      c.sprite.setDisplaySize(sz, sz);
      c.sprite.setDepth(800 - Math.min(790, Math.round(proj.dz * 0.3)));

      if (!c.delivered) {
        this.shadowGfx.fillStyle(0xfef08a, 0.22);
        this.shadowGfx.fillRect(proj.x - 30 * proj.scale, proj.y - 240 * proj.scale, 60 * proj.scale, 220 * proj.scale);
      }
    }

    for (const g of this.gifts) {
      if (g.collected) continue;
      const bobAlt = g.alt + Math.sin(t + g.phaseOffset) * 10;
      const proj = this.projectPoint(g.x, bobAlt, g.z, camX, camAlt, camZ, cx, horizonY, focal);
      const shProj = this.projectPoint(g.x, 0, g.z, camX, camAlt, camZ, cx, horizonY, focal);
      if (!proj) {
        g.sprite.setVisible(false);
        continue;
      }
      g.sprite.setVisible(true);
      const sz = 36 * proj.scale;
      g.sprite.setPosition(proj.x, proj.y);
      g.sprite.setDisplaySize(sz, sz);
      g.sprite.setDepth(800 - Math.min(790, Math.round(proj.dz * 0.3)));

      if (shProj) {
        this.shadowGfx.fillStyle(0x0f172a, 0.3);
        this.shadowGfx.fillEllipse(shProj.x, shProj.y, 28 * shProj.scale, 10 * shProj.scale);
      }
    }

    for (const r of this.rings) {
      const proj = this.projectPoint(r.x, r.alt, r.z, camX, camAlt, camZ, cx, horizonY, focal);
      const shProj = this.projectPoint(r.x, 0, r.z, camX, camAlt, camZ, cx, horizonY, focal);
      if (!proj) {
        r.sprite.setVisible(false);
        continue;
      }
      r.sprite.setVisible(true);
      const sz = 126 * proj.scale;
      r.sprite.setPosition(proj.x, proj.y);
      r.sprite.setDisplaySize(sz, sz);
      r.sprite.setDepth(800 - Math.min(790, Math.round(proj.dz * 0.3)));

      if (shProj) {
        this.shadowGfx.fillStyle(0xfb7185, 0.28);
        this.shadowGfx.fillEllipse(shProj.x, shProj.y, 70 * shProj.scale, 18 * shProj.scale);
      }
    }

    for (const cl of this.clouds) {
      const bobAlt = cl.alt + Math.sin(t * 0.8 + cl.phaseOffset) * 12;
      const proj = this.projectPoint(cl.x, bobAlt, cl.z, camX, camAlt, camZ, cx, horizonY, focal);
      const shProj = this.projectPoint(cl.x, 0, cl.z, camX, camAlt, camZ, cx, horizonY, focal);
      if (!proj) {
        cl.sprite.setVisible(false);
        continue;
      }
      cl.sprite.setVisible(true);
      cl.sprite.setPosition(proj.x, proj.y);
      cl.sprite.setDisplaySize(134 * proj.scale, 104 * proj.scale);
      cl.sprite.setDepth(800 - Math.min(790, Math.round(proj.dz * 0.3)));
      if (cl.isBossWave) {
        cl.sprite.setTint(0xfca5a5);
      }

      if (shProj) {
        this.shadowGfx.fillStyle(0x0f172a, 0.42);
        this.shadowGfx.fillEllipse(shProj.x, shProj.y, 88 * shProj.scale, 24 * shProj.scale);
      }
    }

    for (const gate of this.gates) {
      const proj = this.projectPoint(0, 14, gate.z, camX, camAlt, camZ, cx, horizonY, focal);
      if (!proj) {
        gate.label.setVisible(false);
        continue;
      }
      gate.label.setVisible(true);
      gate.label.setPosition(proj.x - 175 * proj.scale, proj.y - 45 * proj.scale);
      gate.label.setAlpha(Phaser.Math.Clamp(proj.scale * 2.2, 0.25, 1));
    }

    const aimPullZ = this.phase === 'AIM' ? -this.aimPullRatio * 55 : 0;
    const aimWorldX = this.phase === 'AIM' ? this.aimSteerOffset * 48 : this.playerX;
    const aimWorldAlt = this.phase === 'AIM' ? 28 - this.aimPullRatio * 14 : this.playerAlt;

    const pProj = this.projectPoint(aimWorldX, aimWorldAlt, this.playerZ + aimPullZ, camX, camAlt, camZ, cx, horizonY, focal);
    const pShadow = this.projectPoint(aimWorldX, 0, this.playerZ + aimPullZ, camX, camAlt, camZ, cx, horizonY, focal);

    if (pShadow) {
      const shScale = Math.max(0.4, 1 - aimWorldAlt / 450);
      this.shadowGfx.fillStyle(0x0f172a, 0.45 * shScale);
      this.shadowGfx.fillEllipse(pShadow.x, pShadow.y, 86 * pShadow.scale * shScale, 26 * pShadow.scale * shScale);
    }

    if (pProj) {
      const pRatio = pProj.scale / (focal / PLAYER_Z_OFFSET);
      const mW = this.activeMount.rearWidth * pRatio;
      const mH = this.activeMount.rearHeight * pRatio;
      if (this.phase === 'AIM') {
        this.mountSprite.setAngle(this.aimSteerOffset * 10);
      }
      this.mountSprite.setPosition(pProj.x, pProj.y);
      this.mountSprite.setDisplaySize(mW, mH);

      const rad = Phaser.Math.DegToRad(this.mountSprite.angle);
      const oy = this.activeMount.rearSaddleOffsetY * pRatio;
      this.riderSprite.setPosition(pProj.x - oy * Math.sin(rad), pProj.y + oy * Math.cos(rad));
      this.riderSprite.setDisplaySize(this.activeMount.rearRiderScale * pRatio, this.activeMount.rearRiderScale * pRatio);
      this.riderSprite.setAngle(this.mountSprite.angle);

      this.bandGfx.clear();
      this.cradleGfx.clear();
      this.trajectoryGfx.clear();
      const sProj = this.projectPoint(0, 0, 26, camX, camAlt, camZ, cx, horizonY, focal);
      if (sProj) {
        this.slingshotImg.setVisible(true);
        const sSize = 232 * (sProj.scale / (focal / PLAYER_Z_OFFSET));
        this.slingshotImg.setPosition(sProj.x, sProj.y - sSize * 0.36);
        this.slingshotImg.setDisplaySize(sSize, sSize);

        if (this.phase === 'AIM') {
          const forkLeftX = sProj.x - sSize * 0.27;
          const forkRightX = sProj.x + sSize * 0.27;
          const forkY = this.slingshotImg.y - sSize * 0.23;

          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const hx = mW * this.activeMount.catapultHookX;
          const hy = mH * this.activeMount.catapultHookY;
          const leftHookX = pProj.x - hx * cos - hy * sin;
          const leftHookY = pProj.y - hx * sin + hy * cos;
          const rightHookX = pProj.x + hx * cos - hy * sin;
          const rightHookY = pProj.y + hx * sin + hy * cos;
          const cradleMidY = mH * (this.activeMount.catapultHookY + 0.18);
          const cradleX = pProj.x - cradleMidY * sin;
          const cradleY = pProj.y + cradleMidY * cos;

          this.bandGfx.lineStyle(11, 0x7f1d1d, 0.95);
          this.bandGfx.strokeLineShape(new Phaser.Geom.Line(forkLeftX, forkY, leftHookX, leftHookY));
          this.bandGfx.strokeLineShape(new Phaser.Geom.Line(forkRightX, forkY, rightHookX, rightHookY));
          this.bandGfx.lineStyle(6, 0xef4444, 1);
          this.bandGfx.strokeLineShape(new Phaser.Geom.Line(forkLeftX, forkY, leftHookX, leftHookY));
          this.bandGfx.strokeLineShape(new Phaser.Geom.Line(forkRightX, forkY, rightHookX, rightHookY));

          this.bandGfx.fillStyle(0xfacc15, 1);
          this.bandGfx.fillCircle(forkLeftX, forkY, 6);
          this.bandGfx.fillCircle(forkRightX, forkY, 6);

          this.cradleGfx.lineStyle(10, 0x451a03, 0.95);
          this.cradleGfx.beginPath();
          this.cradleGfx.moveTo(leftHookX, leftHookY);
          this.cradleGfx.lineTo(cradleX, cradleY);
          this.cradleGfx.lineTo(rightHookX, rightHookY);
          this.cradleGfx.strokePath();

          this.cradleGfx.lineStyle(5, 0xd97706, 1);
          this.cradleGfx.beginPath();
          this.cradleGfx.moveTo(leftHookX, leftHookY);
          this.cradleGfx.lineTo(cradleX, cradleY);
          this.cradleGfx.lineTo(rightHookX, rightHookY);
          this.cradleGfx.strokePath();

          [
            [leftHookX, leftHookY],
            [rightHookX, rightHookY],
          ].forEach(([ax, ay]) => {
            this.cradleGfx.fillStyle(0x451a03, 1);
            this.cradleGfx.fillCircle(ax, ay, 8);
            this.cradleGfx.fillStyle(0xfacc15, 1);
            this.cradleGfx.fillCircle(ax, ay, 5);
          });

          const power = Phaser.Math.Clamp(this.aimPullRatio, 0.25, 1);
          const launchMult = this.activeChar.launchMult * this.activeMount.launchMult * this.upgradeLaunchMult;
          const simFwd = (580 + power * 520) * launchMult * this.activeRoute.speedMult;
          const simVert = (260 + power * 240) * launchMult;
          const simX = this.aimSteerOffset * 120;

          for (let i = 1; i <= 11; i++) {
            const simT = i * 0.11;
            const sz = this.playerZ + simFwd * simT;
            const salt = Math.max(0, aimWorldAlt + simVert * simT - 0.5 * GRAVITY_ALT * simT * simT);
            const dProj = this.projectPoint(simX, salt, sz, camX, camAlt, camZ, cx, horizonY, focal);
            if (!dProj) break;
            this.trajectoryGfx.fillStyle(0xfef08a, Math.max(0.2, 1 - i / 12));
            this.trajectoryGfx.fillCircle(dProj.x, dProj.y, Math.max(3, 12 * dProj.scale));
          }
        }
      } else {
        this.slingshotImg.setVisible(false);
      }
    }

    this.trailGfx.clear();
    for (const sp of this.trailSpecks) {
      const spProj = this.projectPoint(sp.x, sp.alt, sp.z, camX, camAlt, camZ, cx, horizonY, focal);
      if (!spProj) continue;
      this.trailGfx.fillStyle(sp.color, Math.min(1, sp.life * 2.4));
      this.trailGfx.fillCircle(spProj.x, spProj.y, Math.max(2, sp.size * spProj.scale));
    }
  }

  private fillTrapezoid(
    gfx: Phaser.GameObjects.Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x3: number,
    y3: number,
    x4: number,
    y4: number,
  ) {
    gfx.beginPath();
    gfx.moveTo(x1, y1);
    gfx.lineTo(x2, y2);
    gfx.lineTo(x3, y3);
    gfx.lineTo(x4, y4);
    gfx.closePath();
    gfx.fillPath();
  }

  private emitHud() {
    const speedKmh = Math.round((this.forwardSpeed / PIXELS_PER_METER) * 3.6);
    const altM = Math.max(0, Math.round(this.playerAlt / PIXELS_PER_METER));
    const aimPowerPct = Math.round(this.aimPullRatio * 100);
    const aimAngleDeg = Math.round(22 + this.aimPullRatio * 24);

    const payload: HudState = {
      phase: this.phase,
      distanceM: this.distanceM,
      score: this.score,
      coinsLive: this.computeCoinsEarned(),
      gifts: this.giftsCollected,
      deliveries: this.deliveriesCount,
      boost: this.boostFuel,
      maxBoost: this.maxBoost,
      stormHits: this.stormHits,
      maxStormHits: this.maxStormHits,
      speedKmh,
      altitudeM: altM,
      aimPowerPct,
      aimAngleDeg,
      isPulling: this.phase === 'AIM',
      routeName: this.activeRoute.name,
      routeGoalM: this.activeRoute.goalDistance,
      gearIconKey: this.activeGear.id !== 'none' ? this.activeGear.iconKey : undefined,
      gearName: this.activeGear.id !== 'none' ? this.activeGear.name : undefined,
      bossActive: this.bossActive,
      bossClearedWaves: this.bossClearedWaves,
    };
    this.events.emit('hud:update', payload);
  }
}
