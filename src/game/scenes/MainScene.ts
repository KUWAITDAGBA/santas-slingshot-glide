import Phaser from 'phaser';
import Text from '../../locales/en.json';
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
import { loadRecords, saveRecords } from '../utils/storage';
import { createScrollingSky } from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';
import type { HudState } from './HudScene';

type PlayPhase = 'AIM' | 'FLIGHT' | 'SKID' | 'ENDED';

interface GiftItem {
  sprite: Phaser.GameObjects.Image;
  baseY: number;
  phaseOffset: number;
  collected: boolean;
}

interface RingItem {
  sprite: Phaser.GameObjects.Image;
  triggered: boolean;
}

interface CloudHazard {
  sprite: Phaser.GameObjects.Image;
  baseY: number;
  phaseOffset: number;
  hitCooldown: number;
}

interface ChimneyCottage {
  sprite: Phaser.GameObjects.Image;
  chimneyX: number;
  chimneyY: number;
  updraftGfx: Phaser.GameObjects.Graphics;
  delivered: boolean;
}

interface WorldMarker {
  gfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  x: number;
}

const PIXELS_PER_METER = 18;
const WORLD_GRAVITY_Y = 780;
const MAX_PULL_DIST = 175;
const MIN_PULL_DIST = 26;
const LAUNCH_POWER = 7.4;
const BASE_MAX_BOOST = 100;

export class MainScene extends Phaser.Scene {
  private sky!: ReturnType<typeof createScrollingSky>;
  private groundGfx!: Phaser.GameObjects.Graphics;
  private backBandGfx!: Phaser.GameObjects.Graphics;
  private frontBandGfx!: Phaser.GameObjects.Graphics;
  private trajectoryGfx!: Phaser.GameObjects.Graphics;
  private trailGfx!: Phaser.GameObjects.Graphics;

  private slingshotImg!: Phaser.GameObjects.Image;
  private mountSprite!: Phaser.Physics.Arcade.Image;
  private riderSprite!: Phaser.GameObjects.Image;
  private mountGlow: any = null;

  private activeChar!: CharacterDef;
  private activeMount!: MountDef;
  private maxBoost = BASE_MAX_BOOST;

  private phase: PlayPhase = 'AIM';
  private groundY = 600;
  private anchorX = 240;
  private anchorY = 460;

  private isDragging = false;
  private pointerGlideHeld = false;
  private aimOffsetX = -95;
  private aimOffsetY = 55;
  private boostFuel = BASE_MAX_BOOST;
  private score = 0;
  private bonusScore = 0;
  private giftsCollected = 0;
  private deliveriesCount = 0;
  private distanceM = 0;
  private bestDistance = 0;
  private passedRecord = false;
  private invulnTimer = 0;
  private boostSfxTimer = 0;
  private skidPuffTimer = 0;
  private lastCamX = 0;

  private spawnCursorX = 600;
  private nextMarkerM = 100;
  private chunkIndex = 0;

  private gifts: GiftItem[] = [];
  private rings: RingItem[] = [];
  private clouds: CloudHazard[] = [];
  private cottages: ChimneyCottage[] = [];
  private markers: WorldMarker[] = [];
  private trailPoints: Array<{ x: number; y: number; life: number; color: number; size: number }> = [];
  private bestFlagGroup: Phaser.GameObjects.GameObject[] = [];

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;

  private retryHandler?: () => void;

  constructor() {
    super({ key: 'MainScene' });
  }

  init(data?: { characterId?: CharacterId; mountId?: MountId }) {
    const records = loadRecords();
    this.activeChar = getCharacterById(data?.characterId ?? records.characterId);
    this.activeMount = getMountById(data?.mountId ?? records.mountId);
    this.maxBoost = BASE_MAX_BOOST + this.activeChar.boostBonus;
  }

  preload() {
    preloadGameAssets(this);
    PixelVfx.preload(this, ['snow', 'poof', 'collect-burst', 'snowflake-burst', 'heavy-landing', 'hit-spark']);
  }

  create() {
    gameAudio.ensureBgm(this);
    this.resetRunState();

    const cam = this.cameras.main;
    this.groundY = Math.max(420, cam.height - 86);
    this.anchorX = 240;
    this.anchorY = this.groundY - 128;

    this.physics.world.gravity.y = WORLD_GRAVITY_Y;
    this.physics.world.setBounds(0, -2400, 1_000_000, 2400 + this.groundY + 200);
    cam.setBounds(0, -2400, 1_000_000, 2400 + cam.height + 200);

    this.sky = createScrollingSky(this, 0, 1.55);
    cam.filters.external.addVignette(0.5, 0.5, 0.95, 0.28);

    PixelVfx.play(this, 'snow', 0, 0, { depth: 900 });

    this.groundGfx = this.add.graphics().setDepth(40);
    this.backBandGfx = this.add.graphics().setDepth(15);
    this.trajectoryGfx = this.add.graphics().setDepth(18);
    this.trailGfx = this.add.graphics().setDepth(22);
    this.frontBandGfx = this.add.graphics().setDepth(35);

    this.slingshotImg = this.add.image(this.anchorX, this.groundY - 78, 'slingshot').setDepth(20);
    this.slingshotImg.setDisplaySize(130, 174);

    // Selected Mount (physics body) + Selected Character (rider)
    this.mountSprite = this.physics.add
      .image(this.anchorX, this.anchorY, this.activeMount.textureKey)
      .setDepth(28);
    this.mountSprite.setDisplaySize(this.activeMount.width, this.activeMount.height);
    const body = this.mountSprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCollideWorldBounds(false);
    body.setSize(68, 52, true);

    this.mountSprite.enableFilters();
    this.mountGlow = this.mountSprite.filters.internal.addGlow(this.activeMount.glowColor, 2, 0, 1);

    this.riderSprite = this.add.image(this.anchorX, this.anchorY, this.activeChar.textureKey).setDepth(29);
    this.riderSprite.setDisplaySize(this.activeMount.riderScale, this.activeMount.riderScale);
    this.syncRiderToMount();

    // Personal best flag in the snow
    const records = loadRecords();
    this.bestDistance = records.bestDistance;
    if (this.bestDistance > 0) {
      this.spawnBestFlag(this.anchorX + this.bestDistance * PIXELS_PER_METER, this.bestDistance);
    }

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    }

    this.bindPointerInputs();

    if (this.scene.isActive('HudScene')) {
      this.scene.stop('HudScene');
    }
    this.scene.launch('HudScene');

    this.retryHandler = () => this.restartRun();
    this.events.on('hud:retry', this.retryHandler);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.retryHandler) {
        this.events.off('hud:retry', this.retryHandler);
      }
      this.input.off('pointerdown');
      this.input.off('pointermove');
      this.input.off('pointerup');
    });

    this.spawnCursorX = this.anchorX + 340;
    this.ensureWorldAhead();
    this.drawGround();
    this.drawSlingshotAndTrajectory();
    this.emitHud();
  }

  private syncRiderToMount() {
    if (!this.mountSprite || !this.riderSprite) return;
    const rad = Phaser.Math.DegToRad(this.mountSprite.angle);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const ox = this.activeMount.saddleOffsetX;
    const oy = this.activeMount.saddleOffsetY;
    this.riderSprite.setPosition(
      this.mountSprite.x + ox * cos - oy * sin,
      this.mountSprite.y + ox * sin + oy * cos,
    );
    this.riderSprite.setAngle(this.mountSprite.angle);
  }

  private resetRunState() {
    this.phase = 'AIM';
    this.isDragging = false;
    this.pointerGlideHeld = false;
    this.aimOffsetX = -95;
    this.aimOffsetY = 55;
    this.boostFuel = this.maxBoost;
    this.score = 0;
    this.bonusScore = 0;
    this.giftsCollected = 0;
    this.deliveriesCount = 0;
    this.distanceM = 0;
    this.passedRecord = false;
    this.invulnTimer = 0;
    this.boostSfxTimer = 0;
    this.skidPuffTimer = 0;
    this.lastCamX = 0;
    this.nextMarkerM = 100;
    this.chunkIndex = 0;
    this.gifts = [];
    this.rings = [];
    this.clouds = [];
    this.cottages = [];
    this.markers = [];
    this.trailPoints = [];
    this.bestFlagGroup = [];
  }

  private restartRun() {
    this.scene.stop('HudScene');
    this.scene.restart({
      characterId: this.activeChar.id,
      mountId: this.activeMount.id,
    });
  }

  private isTopRightHudClick(pointer: Phaser.Input.Pointer): boolean {
    const w = this.cameras.main.width;
    return pointer.y < 68 && pointer.x > w - 235;
  }

  private getLaunchMultiplier(): number {
    return LAUNCH_POWER * this.activeChar.launchMult * this.activeMount.launchMult;
  }

  private bindPointerInputs() {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isTopRightHudClick(pointer)) return;
      gameAudio.ensureBgm(this);

      if (this.phase === 'AIM') {
        this.isDragging = true;
        this.updatePullFromPointer(pointer);
      } else if (this.phase === 'FLIGHT') {
        this.pointerGlideHeld = true;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.phase === 'AIM' && this.isDragging && pointer.isDown) {
        this.updatePullFromPointer(pointer);
      }
    });

    this.input.on('pointerup', () => {
      this.pointerGlideHeld = false;
      if (this.phase === 'AIM' && this.isDragging) {
        this.isDragging = false;
        const pullDist = Math.hypot(this.mountSprite.x - this.anchorX, this.mountSprite.y - this.anchorY);
        if (pullDist >= MIN_PULL_DIST) {
          this.launchSleigh();
        } else {
          this.snapBackToAnchor();
        }
      }
    });
  }

  private updatePullFromPointer(pointer: Phaser.Input.Pointer) {
    const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    let dx = worldPt.x - this.anchorX;
    let dy = worldPt.y - this.anchorY;

    if (dx > -18) dx = -18;
    if (dy < 8) dy = 8;

    const dist = Math.hypot(dx, dy);
    if (dist > MAX_PULL_DIST) {
      const ratio = MAX_PULL_DIST / dist;
      dx *= ratio;
      dy *= ratio;
    }

    const angleRad = Math.atan2(-dy, -dx);
    const clampedRad = Phaser.Math.Clamp(angleRad, Phaser.Math.DegToRad(10), Phaser.Math.DegToRad(74));
    const finalDist = Math.min(dist, MAX_PULL_DIST);

    this.aimOffsetX = -Math.cos(clampedRad) * finalDist;
    this.aimOffsetY = Math.sin(clampedRad) * finalDist;
    this.mountSprite.setPosition(this.anchorX + this.aimOffsetX, this.anchorY + this.aimOffsetY);
    this.mountSprite.setAngle(-Phaser.Math.RadToDeg(clampedRad) * 0.45);
    this.syncRiderToMount();
  }

  private snapBackToAnchor() {
    this.tweens.add({
      targets: this.mountSprite,
      x: this.anchorX,
      y: this.anchorY,
      angle: 0,
      duration: 180,
      ease: 'Back.easeOut',
      onUpdate: () => this.syncRiderToMount(),
    });
  }

  private launchSleigh() {
    if (this.phase !== 'AIM') return;
    const dx = this.anchorX - this.mountSprite.x;
    const dy = this.anchorY - this.mountSprite.y;
    const mult = this.getLaunchMultiplier();
    const vx = dx * mult;
    const vy = dy * mult;

    this.phase = 'FLIGHT';
    const body = this.mountSprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(true);
    body.setVelocity(vx, vy);

    this.backBandGfx.clear();
    this.frontBandGfx.clear();
    this.trajectoryGfx.clear();

    gameAudio.playSfx(this, 'sfx_launch', 0.78);
    PixelVfx.play(this, 'poof', this.anchorX, this.anchorY, { scale: 2, depth: 45 });
    this.cameras.main.shake(150, 0.008);

    const cam = this.cameras.main;
    cam.startFollow(this.mountSprite, true, 0.14, 0.14, -cam.width * 0.22, 40);
  }

  update(_time: number, delta: number) {
    const dt = Math.min(delta / 1000, 0.05);
    const cam = this.cameras.main;

    if (this.keyR && Phaser.Input.Keyboard.JustDown(this.keyR)) {
      this.restartRun();
      return;
    }

    const scrollDelta = cam.scrollX - this.lastCamX;
    this.lastCamX = cam.scrollX;
    this.sky.update(scrollDelta * 0.22, cam.width, cam.height);

    if (this.phase === 'AIM') {
      this.handleAimKeyboard(dt);
      this.syncRiderToMount();
      this.drawSlingshotAndTrajectory();
      this.emitHud();
      return;
    }

    const body = this.mountSprite.body as Phaser.Physics.Arcade.Body;

    if (this.phase === 'FLIGHT') {
      this.updateFlightPhysics(dt, body);
      this.ensureWorldAhead();
      this.updateWorldObjects(dt, body);
      this.checkGroundContact(body);
      this.updateCameraZoom(dt, body);
    } else if (this.phase === 'SKID') {
      this.updateSkidPhysics(dt, body);
    }

    this.syncRiderToMount();

    const flownPx = Math.max(0, this.mountSprite.x - this.anchorX);
    this.distanceM = Math.floor(flownPx / PIXELS_PER_METER);
    this.score = this.distanceM * 10 + this.bonusScore;

    if (this.bestDistance > 0 && !this.passedRecord && this.distanceM > this.bestDistance) {
      this.passedRecord = true;
      gameAudio.playSfx(this, 'sfx_deliver', 0.7);
      PixelVfx.play(this, 'collect-burst', this.mountSprite.x, this.mountSprite.y, { scale: 2, depth: 55 });
      this.events.emit('hud:banner', Text.feedback.newRecord, '#fde047');
    }

    this.drawGround();
    this.updateTrail(dt);
    this.emitHud();
  }

  private handleAimKeyboard(dt: number) {
    if (this.isDragging || !this.cursors) return;
    let changed = false;
    const step = 200 * dt;
    if (this.cursors.left.isDown) {
      this.aimOffsetX = Math.max(-MAX_PULL_DIST, this.aimOffsetX - step);
      changed = true;
    } else if (this.cursors.right.isDown) {
      this.aimOffsetX = Math.min(-24, this.aimOffsetX + step);
      changed = true;
    }
    if (this.cursors.down.isDown) {
      this.aimOffsetY = Math.min(MAX_PULL_DIST, this.aimOffsetY + step);
      changed = true;
    } else if (this.cursors.up.isDown) {
      this.aimOffsetY = Math.max(12, this.aimOffsetY - step);
      changed = true;
    }

    if (changed) {
      const dist = Math.hypot(this.aimOffsetX, this.aimOffsetY);
      if (dist > MAX_PULL_DIST) {
        const s = MAX_PULL_DIST / dist;
        this.aimOffsetX *= s;
        this.aimOffsetY *= s;
      }
      this.mountSprite.setPosition(this.anchorX + this.aimOffsetX, this.anchorY + this.aimOffsetY);
      const angleDeg = Phaser.Math.RadToDeg(Math.atan2(this.aimOffsetY, -this.aimOffsetX));
      this.mountSprite.setAngle(-angleDeg * 0.45);
    }

    if (this.keySpace && Phaser.Input.Keyboard.JustDown(this.keySpace)) {
      if (Math.hypot(this.mountSprite.x - this.anchorX, this.mountSprite.y - this.anchorY) < MIN_PULL_DIST) {
        this.mountSprite.setPosition(this.anchorX - 140, this.anchorY + 85);
      }
      this.launchSleigh();
    }
  }

  private updateFlightPhysics(dt: number, body: Phaser.Physics.Arcade.Body) {
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.boostSfxTimer > 0) {
      this.boostSfxTimer = Math.max(0, this.boostSfxTimer - dt);
    }

    let vx = body.velocity.x;
    let vy = body.velocity.y;

    vx *= Math.pow(0.994, dt * 60);

    const glideInput =
      this.pointerGlideHeld ||
      (this.keySpace && this.keySpace.isDown) ||
      (this.cursors && this.cursors.up.isDown) ||
      (this.keyW && this.keyW.isDown);

    const diveInput =
      (this.cursors && this.cursors.down.isDown) ||
      (this.keyS && this.keyS.isDown);

    const liftMult = this.activeChar.glideLiftMult * this.activeMount.glideLiftMult;
    const thrustMult = this.activeMount.boostThrustMult;
    let activelyBoosting = false;

    if (diveInput) {
      vy += 880 * dt;
      vx += 95 * dt;
      this.trailPoints.push({
        x: this.mountSprite.x - 32,
        y: this.mountSprite.y + 4,
        life: 0.25,
        color: 0xbae6fd,
        size: 4,
      });
    } else if (glideInput) {
      if (vy > 80) {
        vx += Math.min(vy, 480) * 0.24 * liftMult * dt;
        vy = Phaser.Math.Linear(vy, 130 / liftMult, Math.min(1, 5.5 * dt));
      }

      if (this.boostFuel > 0) {
        activelyBoosting = true;
        this.boostFuel = Math.max(0, this.boostFuel - 26 * dt);
        vx = Math.min(1700, vx + 430 * thrustMult * dt);
        vy = Math.max(-660, vy - 870 * liftMult * dt);

        if (this.boostSfxTimer <= 0) {
          gameAudio.playSfx(this, 'sfx_boost', 0.35, 1.08);
          this.boostSfxTimer = 0.48;
        }

        this.trailPoints.push({
          x: this.mountSprite.x - 38,
          y: this.mountSprite.y + Phaser.Math.Between(-8, 10),
          life: 0.42,
          color: Math.random() > 0.4 ? this.activeChar.trailColor : 0xf97316,
          size: Phaser.Math.Between(5, 8),
        });
      } else {
        this.trailPoints.push({
          x: this.mountSprite.x - 34,
          y: this.mountSprite.y + 8,
          life: 0.28,
          color: 0xe0f2fe,
          size: 4,
        });
      }
    }

    vx = Math.max(0, Math.min(1750, vx));
    body.setVelocity(vx, vy);

    if (this.mountGlow) {
      this.mountGlow.outerStrength = activelyBoosting ? 7 : glideInput ? 4 : 2;
    }

    const targetAngle = Phaser.Math.Clamp(
      Phaser.Math.RadToDeg(Math.atan2(vy, Math.max(140, vx))),
      -38,
      44,
    );
    this.mountSprite.angle = Phaser.Math.Linear(this.mountSprite.angle, targetAngle, Math.min(1, 10 * dt));
  }

  private checkGroundContact(body: Phaser.Physics.Arcade.Body) {
    const floorY = this.groundY - 30;
    if (this.mountSprite.y < floorY) return;

    this.mountSprite.y = floorY;
    const vx = body.velocity.x;
    const vy = body.velocity.y;

    if (vy > 140 && vx > 280) {
      body.setVelocity(vx * 0.82, -Math.min(260, vy * 0.42));
      PixelVfx.play(this, 'heavy-landing', this.mountSprite.x, this.groundY - 8, { scale: 1, depth: 50 });
      this.cameras.main.shake(90, 0.006);
      gameAudio.playSfx(this, 'sfx_hit', 0.3, 1.25);
      return;
    }

    this.phase = 'SKID';
    body.setAllowGravity(false);
    body.setVelocity(vx, 0);
    PixelVfx.play(this, 'heavy-landing', this.mountSprite.x, this.groundY - 8, { scale: 1, depth: 50 });
  }

  private updateSkidPhysics(dt: number, body: Phaser.Physics.Arcade.Body) {
    this.mountSprite.y = this.groundY - 30;
    this.mountSprite.angle = Phaser.Math.Linear(this.mountSprite.angle, 0, Math.min(1, 12 * dt));

    const nextVx = Math.max(0, body.velocity.x - 420 * dt);
    body.setVelocity(nextVx, 0);

    this.skidPuffTimer -= dt;
    if (nextVx > 60 && this.skidPuffTimer <= 0) {
      this.skidPuffTimer = 0.06;
      this.trailPoints.push({
        x: this.mountSprite.x - 24,
        y: this.groundY - 8,
        life: 0.35,
        color: 0xf8fafc,
        size: Phaser.Math.Between(5, 9),
      });
    }

    if (nextVx <= 12) {
      body.setVelocity(0, 0);
      this.finishRun();
    }
  }

  private finishRun() {
    if (this.phase === 'ENDED') return;
    this.phase = 'ENDED';

    const prev = loadRecords();
    const isNewRecord = this.distanceM > prev.bestDistance;
    saveRecords({
      bestDistance: Math.max(prev.bestDistance, this.distanceM),
      bestScore: Math.max(prev.bestScore, this.score),
      muted: prev.muted,
      characterId: this.activeChar.id,
      mountId: this.activeMount.id,
    });

    this.events.emit('hud:banner', Text.feedback.touchdown, '#bae6fd');

    this.time.delayedCall(1050, () => {
      if (!this.scene.isActive()) return;
      this.scene.stop('HudScene');
      this.scene.start('GameOverScene', {
        distanceM: this.distanceM,
        score: this.score,
        gifts: this.giftsCollected,
        deliveries: this.deliveriesCount,
        isNewRecord,
        characterId: this.activeChar.id,
        mountId: this.activeMount.id,
      });
    });
  }

  private updateCameraZoom(dt: number, body: Phaser.Physics.Arcade.Body) {
    const cam = this.cameras.main;
    const alt = Math.max(0, this.groundY - this.mountSprite.y);
    const speed = Math.hypot(body.velocity.x, body.velocity.y);
    const zoomAlt = Phaser.Math.Clamp(1 - (alt - 160) / 1400, 0.72, 1);
    const zoomSpeed = Phaser.Math.Clamp(1 - (speed - 650) / 3600, 0.78, 1);
    const targetZoom = Math.min(zoomAlt, zoomSpeed);
    cam.zoom = Phaser.Math.Linear(cam.zoom, targetZoom, Math.min(1, 2.5 * dt));
  }

  private ensureWorldAhead() {
    const targetX = this.mountSprite.x + 2400;
    while (this.spawnCursorX < targetX) {
      this.spawnChunk(this.spawnCursorX);
      this.spawnCursorX += 580;
      this.chunkIndex++;
    }

    while (this.anchorX + this.nextMarkerM * PIXELS_PER_METER < targetX) {
      const mx = this.anchorX + this.nextMarkerM * PIXELS_PER_METER;
      this.spawnDistanceMarker(mx, this.nextMarkerM);
      this.nextMarkerM += 100;
    }

    const cullX = this.cameras.main.scrollX - 600;
    this.gifts = this.gifts.filter((g) => {
      if (g.sprite.x < cullX || g.collected) {
        if (!g.collected) g.sprite.destroy();
        return false;
      }
      return true;
    });
    this.rings = this.rings.filter((r) => {
      if (r.sprite.x < cullX) {
        r.sprite.destroy();
        return false;
      }
      return true;
    });
    this.clouds = this.clouds.filter((c) => {
      if (c.sprite.x < cullX) {
        c.sprite.destroy();
        return false;
      }
      return true;
    });
    this.cottages = this.cottages.filter((h) => {
      if (h.sprite.x < cullX) {
        h.sprite.destroy();
        h.updraftGfx.destroy();
        return false;
      }
      return true;
    });
    this.markers = this.markers.filter((m) => {
      if (m.x < cullX) {
        m.gfx.destroy();
        m.label.destroy();
        return false;
      }
      return true;
    });
  }

  private spawnChunk(chunkX: number) {
    const houseX = chunkX + Phaser.Math.Between(60, 200);
    const houseY = this.groundY - 58;
    const house = this.add.image(houseX, houseY, 'chimney_house').setDepth(22);
    house.setDisplaySize(134, 134);

    const chimneyX = houseX + 20;
    const chimneyY = houseY - 56;
    const updraftGfx = this.add.graphics().setDepth(19);
    this.drawUpdraftColumn(updraftGfx, chimneyX, chimneyY, false);

    this.cottages.push({
      sprite: house,
      chimneyX,
      chimneyY,
      updraftGfx,
      delivered: false,
    });

    const arcCount = Phaser.Math.Between(3, 4);
    const arcBaseY = this.groundY - Phaser.Math.Between(170, 390);
    for (let i = 0; i < arcCount; i++) {
      const gx = chunkX + 120 + i * 74;
      const gy = arcBaseY - Math.sin((i / Math.max(1, arcCount - 1)) * Math.PI) * 75;
      const gift = this.add.image(gx, gy, 'gift_box').setDepth(26);
      gift.setDisplaySize(46, 46);
      this.gifts.push({
        sprite: gift,
        baseY: gy,
        phaseOffset: i * 0.7 + chunkX * 0.01,
        collected: false,
      });
    }

    let ringY = -9999;
    const ringX = chunkX + 430;
    if (this.chunkIndex % 2 === 1) {
      ringY = this.groundY - Phaser.Math.Between(220, 470);
      const ring = this.add.image(ringX, ringY, 'boost_ring').setDepth(25);
      ring.setDisplaySize(96, 96);
      ring.enableFilters();
      ring.filters.internal.addGlow(0xfb7185, 3, 0, 1);
      this.rings.push({ sprite: ring, triggered: false });
    }

    if (chunkX > this.anchorX + 1600 && this.chunkIndex % 2 === 0) {
      const cx = chunkX + 410;
      let cy = this.groundY - Phaser.Math.Between(190, 460);
      if (Math.abs(cy - ringY) < 110) cy -= 140;
      const cloud = this.add.image(cx, cy, 'hazard_cloud').setDepth(27);
      cloud.setDisplaySize(94, 76);
      this.clouds.push({
        sprite: cloud,
        baseY: cy,
        phaseOffset: chunkX * 0.02,
        hitCooldown: 0,
      });
    }
  }

  private drawUpdraftColumn(gfx: Phaser.GameObjects.Graphics, x: number, topY: number, delivered: boolean) {
    gfx.clear();
    if (delivered) return;
    gfx.fillStyle(0xfef08a, 0.14);
    gfx.fillRoundedRect(x - 34, topY - 320, 68, 320, 24);
    gfx.fillStyle(0xfde047, 0.22);
    gfx.fillRoundedRect(x - 16, topY - 300, 32, 300, 14);
    gfx.lineStyle(2, 0xfef08a, 0.45);
    for (let i = 0; i < 4; i++) {
      const cy = topY - 40 - i * 72;
      gfx.strokeLineShape(new Phaser.Geom.Line(x - 14, cy + 10, x, cy));
      gfx.strokeLineShape(new Phaser.Geom.Line(x, cy, x + 14, cy + 10));
    }
  }

  private spawnDistanceMarker(x: number, meters: number) {
    const gfx = this.add.graphics().setDepth(21);
    gfx.fillStyle(0x78350f, 1);
    gfx.fillRect(x - 4, this.groundY - 46, 8, 46);
    gfx.fillStyle(0x1e293b, 0.9);
    gfx.fillRoundedRect(x - 32, this.groundY - 68, 64, 26, 6);
    gfx.lineStyle(2, 0xf8fafc, 0.8);
    gfx.strokeRoundedRect(x - 32, this.groundY - 68, 64, 26, 6);

    const label = this.add
      .text(x, this.groundY - 55, formatText(Text.hud.markerDistance, { m: meters }), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5)
      .setDepth(22);

    this.markers.push({ gfx, label, x });
  }

  private spawnBestFlag(x: number, meters: number) {
    const pole = this.add.graphics().setDepth(21);
    pole.fillStyle(0xfacc15, 1);
    pole.fillRect(x - 3, this.groundY - 96, 6, 96);
    pole.fillTriangle(x + 3, this.groundY - 96, x + 64, this.groundY - 78, x + 3, this.groundY - 60);

    const txt = this.add
      .text(x, this.groundY - 110, formatText(Text.hud.bestFlag, { m: meters }), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#7f1d1d',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(22);

    this.bestFlagGroup.push(pole, txt);
  }

  private updateWorldObjects(dt: number, body: Phaser.Physics.Arcade.Body) {
    const t = this.time.now * 0.004;
    const sx = this.mountSprite.x;
    const sy = this.mountSprite.y;

    for (const g of this.gifts) {
      if (g.collected) continue;
      g.sprite.y = g.baseY + Math.sin(t + g.phaseOffset) * 10;
      if (Phaser.Math.Distance.Between(sx, sy, g.sprite.x, g.sprite.y) < 58) {
        const gx = g.sprite.x;
        const gy = g.sprite.y;
        g.collected = true;
        g.sprite.destroy();
        this.giftsCollected += 1;
        const pts = Math.round(100 * this.activeChar.giftScoreMult * this.activeMount.scoreMult);
        this.bonusScore += pts;
        this.boostFuel = Math.min(this.maxBoost, this.boostFuel + 14);
        gameAudio.playSfx(this, 'sfx_collect', 0.65);
        PixelVfx.play(this, 'collect-burst', gx, gy, { scale: 2, depth: 55 });
        this.spawnFloatingText(gx, gy - 20, formatText(Text.feedback.giftPickup, { pts }), '#fde047');
      }
    }

    for (const r of this.rings) {
      r.sprite.angle += 45 * dt;
      if (!r.triggered && Phaser.Math.Distance.Between(sx, sy, r.sprite.x, r.sprite.y) < 68) {
        r.triggered = true;
        const pts = Math.round(300 * this.activeMount.scoreMult);
        this.bonusScore += pts;
        this.boostFuel = Math.min(this.maxBoost, this.boostFuel + 42);
        body.setVelocity(Math.min(1750, Math.max(body.velocity.x + 320, 960)), Math.min(body.velocity.y, -360));
        gameAudio.playSfx(this, 'sfx_boost', 0.78);
        PixelVfx.play(this, 'snowflake-burst', r.sprite.x, r.sprite.y, { scale: 2, depth: 60 });
        this.cameras.main.shake(110, 0.006);
        this.tweens.add({
          targets: r.sprite,
          displayWidth: r.sprite.displayWidth * 1.45,
          displayHeight: r.sprite.displayHeight * 1.45,
          alpha: 0,
          duration: 320,
          ease: 'Quad.easeOut',
        });
        this.spawnFloatingText(r.sprite.x, r.sprite.y - 30, formatText(Text.feedback.boostRing, { pts }), '#fb7185');
      }
    }

    for (const c of this.cottages) {
      if (c.delivered) continue;
      if (Math.abs(sx - c.chimneyX) < 68 && sy < this.groundY - 40 && sy > c.chimneyY - 330) {
        c.delivered = true;
        this.drawUpdraftColumn(c.updraftGfx, c.chimneyX, c.chimneyY, true);
        this.deliveriesCount += 1;
        const pts = Math.round(250 * this.activeChar.deliveryBonusMult * this.activeMount.scoreMult);
        this.bonusScore += pts;
        this.boostFuel = Math.min(this.maxBoost, this.boostFuel + 30);

        body.setVelocity(
          Math.min(1750, body.velocity.x + 145),
          Math.min(body.velocity.y - 230, -340),
        );

        gameAudio.playSfx(this, 'sfx_deliver', 0.75);
        PixelVfx.play(this, 'collect-burst', sx, sy, { scale: 2, depth: 55 });
        this.spawnFloatingText(sx, sy - 30, formatText(Text.feedback.chimneyDelivery, { pts }), '#86efac');

        const dropGift = this.add.image(sx, sy + 10, 'gift_box').setDepth(24);
        dropGift.setDisplaySize(32, 32);
        this.tweens.add({
          targets: dropGift,
          x: c.chimneyX,
          y: c.chimneyY + 8,
          angle: 180,
          duration: 380,
          ease: 'Quad.easeIn',
          onComplete: () => {
            PixelVfx.play(this, 'poof', c.chimneyX, c.chimneyY, { scale: 1, depth: 50 });
            dropGift.destroy();
          },
        });
      }
    }

    for (const cl of this.clouds) {
      if (cl.hitCooldown > 0) cl.hitCooldown -= dt;
      cl.sprite.y = cl.baseY + Math.sin(t * 0.8 + cl.phaseOffset) * 14;
      if (this.invulnTimer <= 0 && cl.hitCooldown <= 0 && Phaser.Math.Distance.Between(sx, sy, cl.sprite.x, cl.sprite.y) < 56) {
        cl.hitCooldown = 1.0;
        this.invulnTimer = 0.75;
        body.setVelocity(
          Math.max(120, body.velocity.x * this.activeChar.stormSlowFactor),
          Math.max(body.velocity.y, 150),
        );

        gameAudio.playSfx(this, 'sfx_hit', 0.75);
        PixelVfx.play(this, 'hit-spark', sx, sy, { scale: 2, depth: 60 });
        PixelVfx.play(this, 'snowflake-burst', cl.sprite.x, cl.sprite.y, { scale: 2, depth: 58 });
        this.cameras.main.shake(180, 0.012);

        this.mountSprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.riderSprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.time.delayedCall(140, () => {
          if (this.mountSprite && this.mountSprite.active) this.mountSprite.clearTint();
          if (this.riderSprite && this.riderSprite.active) this.riderSprite.clearTint();
        });

        this.spawnFloatingText(sx, sy - 34, Text.feedback.stormHit, '#93c5fd');
      }
    }
  }

  private spawnFloatingText(x: number, y: number, message: string, color: string) {
    const txt = this.add
      .text(x, y, message, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '20px',
        fontStyle: 'bold',
        color,
        stroke: '#0f172a',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(80);

    this.tweens.add({
      targets: txt,
      y: y - 48,
      alpha: 0,
      duration: 850,
      ease: 'Quad.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private drawGround() {
    const cam = this.cameras.main;
    const left = cam.worldView.x - 160;
    const width = cam.worldView.width + 320;
    const height = 420;

    this.groundGfx.clear();
    this.groundGfx.fillStyle(0xcbe4ff, 1);
    this.groundGfx.fillRect(left, this.groundY, width, height);
    this.groundGfx.fillStyle(0xf8fafc, 1);
    this.groundGfx.fillRect(left, this.groundY, width, 18);
    this.groundGfx.fillStyle(0x93c5fd, 0.45);
    this.groundGfx.fillRect(left, this.groundY + 18, width, 8);
  }

  private drawSlingshotAndTrajectory() {
    this.backBandGfx.clear();
    this.frontBandGfx.clear();
    this.trajectoryGfx.clear();

    const leftForkX = this.anchorX - 24;
    const leftForkY = this.anchorY - 6;
    const rightForkX = this.anchorX + 24;
    const rightForkY = this.anchorY - 4;
    const pouchX = this.mountSprite.x - 16;
    const pouchY = this.mountSprite.y + 8;

    this.backBandGfx.lineStyle(7, 0x991b1b, 1);
    this.backBandGfx.strokeLineShape(new Phaser.Geom.Line(rightForkX, rightForkY, pouchX, pouchY));

    this.frontBandGfx.lineStyle(7, 0xef4444, 1);
    this.frontBandGfx.strokeLineShape(new Phaser.Geom.Line(leftForkX, leftForkY, pouchX, pouchY));

    const pullDist = Math.hypot(this.mountSprite.x - this.anchorX, this.mountSprite.y - this.anchorY);
    if (pullDist < MIN_PULL_DIST) return;

    const mult = this.getLaunchMultiplier();
    const vx = (this.anchorX - this.mountSprite.x) * mult;
    const vy = (this.anchorY - this.mountSprite.y) * mult;

    for (let i = 1; i <= 14; i++) {
      const t = i * 0.075;
      const px = this.mountSprite.x + vx * t;
      const py = this.mountSprite.y + vy * t + 0.5 * WORLD_GRAVITY_Y * t * t;
      if (py > this.groundY) break;
      const alpha = Math.max(0.15, 1 - i / 16);
      const radius = Math.max(3, 7 - i * 0.25);
      this.trajectoryGfx.fillStyle(0xfef08a, alpha);
      this.trajectoryGfx.fillCircle(px, py, radius);
    }
  }

  private updateTrail(dt: number) {
    this.trailGfx.clear();
    for (let i = this.trailPoints.length - 1; i >= 0; i--) {
      const p = this.trailPoints[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.trailPoints.splice(i, 1);
        continue;
      }
      this.trailGfx.fillStyle(p.color, Math.min(1, p.life * 2.5));
      this.trailGfx.fillCircle(p.x, p.y, p.size * (p.life * 2.2));
    }
  }

  private emitHud() {
    const body = this.mountSprite.body as Phaser.Physics.Arcade.Body;
    const speedPx = Math.hypot(body.velocity.x, body.velocity.y);
    const speedKmh = Math.round((speedPx / PIXELS_PER_METER) * 3.6);
    const altM = Math.max(0, Math.round((this.groundY - 30 - this.mountSprite.y) / PIXELS_PER_METER));

    const pullDx = this.anchorX - this.mountSprite.x;
    const pullDy = this.mountSprite.y - this.anchorY;
    const pullDist = Math.hypot(pullDx, pullDy);
    const aimPowerPct = Math.min(100, Math.round((pullDist / MAX_PULL_DIST) * 100));
    const aimAngleDeg = Math.round(Phaser.Math.RadToDeg(Math.atan2(pullDy, Math.max(1, pullDx))));

    const payload: HudState = {
      phase: this.phase,
      distanceM: this.distanceM,
      score: this.score,
      gifts: this.giftsCollected,
      deliveries: this.deliveriesCount,
      boost: this.boostFuel,
      maxBoost: this.maxBoost,
      speedKmh,
      altitudeM: altM,
      aimPowerPct,
      aimAngleDeg,
      isPulling: this.phase === 'AIM' && pullDist >= MIN_PULL_DIST,
    };
    this.events.emit('hud:update', payload);
  }
}
