import Phaser from 'phaser';
import Text from '../../locales/en.json';
import {
  CHARACTERS,
  MOUNTS,
  getCharacterById,
  getMountById,
  type CharacterId,
  type MountId,
} from '../data/roster';
import { preloadGameAssets } from '../utils/assetLoader';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import {
  MAX_UPGRADE_LEVEL,
  getPlayerLevel,
  getUpgradeCost,
  loadRecords,
  saveRecords,
} from '../utils/storage';
import { createPillButton, createScrollingSky } from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';

type PickerMode = 'character' | 'mount' | null;

export class TitleScene extends Phaser.Scene {
  private sky!: ReturnType<typeof createScrollingSky>;
  private uiRoot!: Phaser.GameObjects.Container;
  private modalRoot!: Phaser.GameObjects.Container;
  private selectedCharId: CharacterId = 'santa';
  private selectedMountId: MountId = 'sledge';
  private activePicker: PickerMode = null;
  private resizeHandler?: () => void;

  constructor() {
    super({ key: 'TitleScene' });
  }

  preload() {
    preloadGameAssets(this);
    PixelVfx.preload(this, ['snow', 'collect-burst']);
  }

  create() {
    gameAudio.ensureBgm(this);
    const records = loadRecords();
    this.selectedCharId = getCharacterById(records.characterId).id;
    this.selectedMountId = getMountById(records.mountId).id;
    this.activePicker = null;

    this.sky = createScrollingSky(this, 0);
    this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.94, 0.26);

    PixelVfx.play(this, 'snow', 0, 0, { depth: 40 });

    this.uiRoot = this.add.container(0, 0).setDepth(100);
    this.modalRoot = this.add.container(0, 0).setDepth(500);
    this.buildLayout();

    this.resizeHandler = () => {
      if (!this.scene.isActive()) return;
      this.buildLayout();
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeHandler);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.resizeHandler) {
        this.scale.off(Phaser.Scale.Events.RESIZE, this.resizeHandler);
      }
    });
  }

  private launchGame() {
    if (this.activePicker) return;
    gameAudio.ensureBgm(this);
    gameAudio.playSfx(this, 'sfx_collect', 0.6);
    this.scene.start('MainScene', {
      characterId: this.selectedCharId,
      mountId: this.selectedMountId,
    });
  }

  private claimChest() {
    const records = loadRecords();
    if (!records.chestReady) return;
    const reward = 75;
    saveRecords({
      ...records,
      coins: records.coins + reward,
      chestReady: false,
    });
    gameAudio.playSfx(this, 'sfx_deliver', 0.7);
    const w = this.cameras.main.width;
    PixelVfx.play(this, 'collect-burst', w * 0.5, 128, { scale: 2, depth: 300 });
    this.buildLayout();
    this.spawnToast(w * 0.5, 160, formatText(Text.title.chestBonusPopup, { coins: reward }), '#fde047');
  }

  private buyUpgrade(kind: 'slingshot' | 'glide' | 'income') {
    const records = loadRecords();
    const level =
      kind === 'slingshot'
        ? records.slingshotLevel
        : kind === 'glide'
          ? records.glideLevel
          : records.incomeLevel;
    if (level >= MAX_UPGRADE_LEVEL) return;

    const baseCost = kind === 'slingshot' ? 50 : kind === 'glide' ? 75 : 100;
    const cost = getUpgradeCost(baseCost, level);
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    if (records.coins < cost) {
      gameAudio.playSfx(this, 'sfx_hit', 0.45, 1.15);
      this.spawnToast(w * 0.5, h - 220, formatText(Text.title.notEnoughCoins, { cost }), '#fca5a5');
      return;
    }

    const next = { ...records, coins: records.coins - cost };
    let label = Text.title.slingshotCard;
    let newLv = level + 1;
    if (kind === 'slingshot') {
      next.slingshotLevel = newLv;
      label = Text.title.slingshotCard;
    } else if (kind === 'glide') {
      next.glideLevel = newLv;
      label = Text.title.sledCard;
    } else {
      next.incomeLevel = newLv;
      label = Text.title.incomeCard;
    }

    saveRecords(next);
    gameAudio.playSfx(this, 'sfx_boost', 0.65, 1.1);
    PixelVfx.play(this, 'collect-burst', w * 0.5, h - 120, { scale: 2, depth: 300 });
    this.buildLayout();
    this.spawnToast(w * 0.5, h - 220, formatText(Text.title.upgradedPopup, { name: label, lv: newLv }), '#86efac');
  }

  private shuffleCombo() {
    const nextChar = CHARACTERS[Phaser.Math.Between(0, CHARACTERS.length - 1)].id;
    const nextMount = MOUNTS[Phaser.Math.Between(0, MOUNTS.length - 1)].id;
    this.selectedCharId = nextChar;
    this.selectedMountId = nextMount;
    const records = loadRecords();
    saveRecords({ ...records, characterId: nextChar, mountId: nextMount });
    gameAudio.playSfx(this, 'sfx_collect', 0.6, 1.15);
    this.buildLayout();
  }

  private spawnToast(x: number, y: number, message: string, color: string) {
    const toast = this.add
      .text(x, y, message, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '20px',
        fontStyle: 'bold',
        color,
        stroke: '#0f172a',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(600);

    this.tweens.add({
      targets: toast,
      y: y - 44,
      alpha: 0,
      duration: 900,
      ease: 'Quad.easeOut',
      onComplete: () => toast.destroy(),
    });
  }

  private buildLayout() {
    this.uiRoot.removeAll(true);
    this.modalRoot.removeAll(true);

    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const records = loadRecords();
    const activeChar = getCharacterById(this.selectedCharId);
    const activeMount = getMountById(this.selectedMountId);

    // 1. Snowy Diorama Ground Slope & Festive Props
    const horizonY = Math.round(h * 0.42);
    const snowGfx = this.add.graphics();
    snowGfx.fillStyle(0xdbeafe, 1);
    snowGfx.fillRect(0, horizonY, w, h - horizonY);
    snowGfx.fillStyle(0xf0f9ff, 1);
    snowGfx.fillEllipse(w * 0.5, horizonY + 12, w * 1.4, 80);
    snowGfx.fillStyle(0xbfdbfe, 0.55);
    snowGfx.fillRect(0, h - 185, w, 185);
    this.uiRoot.add(snowGfx);

    // Background holiday diorama props (cottages, festive tree mount, slingshot rope)
    const cottageRight = this.add.image(w * 0.82, horizonY + 4, 'chimney_house');
    cottageRight.setDisplaySize(130, 130);
    const treeLeft = this.add.image(w * 0.24, horizonY + 10, 'mount_tree');
    treeLeft.setDisplaySize(100, 90);
    const slingshotProp = this.add.image(w * 0.5, horizonY + 28, 'rear_slingshot');
    slingshotProp.setDisplaySize(150, 150);
    slingshotProp.setAlpha(0.92);
    this.uiRoot.add([cottageRight, treeLeft, slingshotProp]);

    // Stretched slingshot rope arc across the snowy stage behind hero
    const ropeGfx = this.add.graphics();
    const padY = Math.round(h * 0.545);
    ropeGfx.lineStyle(5, 0x92400e, 0.9);
    ropeGfx.beginPath();
    ropeGfx.moveTo(0, padY - 38);
    ropeGfx.lineTo(w * 0.5, padY + 4);
    ropeGfx.lineTo(w, padY - 38);
    ropeGfx.strokePath();
    this.uiRoot.add(ropeGfx);

    // 2. Top Porch Beam & Festive String Lights
    const headerGfx = this.add.graphics();
    headerGfx.fillStyle(0x78350f, 1);
    headerGfx.fillRect(0, 0, w, 24);
    headerGfx.fillStyle(0x92400e, 1);
    headerGfx.fillRect(0, 20, w, 6);
    headerGfx.lineStyle(2, 0x1e293b, 0.9);
    headerGfx.strokeLineShape(new Phaser.Geom.Line(0, 52, w, 52));
    this.uiRoot.add(headerGfx);

    const lightColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xf472b6];
    const bulbCount = Math.max(8, Math.floor(w / 44));
    const lightsGfx = this.add.graphics();
    for (let i = 0; i < bulbCount; i++) {
      const lx = ((i + 0.5) / bulbCount) * w;
      const ly = 56 + (i % 2) * 3;
      const col = lightColors[i % lightColors.length];
      lightsGfx.fillStyle(col, 0.25);
      lightsGfx.fillCircle(lx, ly, 10);
      lightsGfx.fillStyle(col, 1);
      lightsGfx.fillEllipse(lx, ly, 7, 11);
    }
    this.uiRoot.add(lightsGfx);

    // 3. Top Currency Pills & Mute Gear Button
    this.drawCurrencyPill(14, 30, 96, 'ui_gem', String(records.gems), 0x38bdf8);
    this.drawCurrencyPill(118, 30, 104, 'ui_coin', String(records.coins), 0xfacc15);
    this.drawTextPill(230, 30, 104, formatText(Text.title.bestBadge, { m: records.bestDistance }));

    const soundBtn = this.createIconCircleButton(w - 30, 32, gameAudio.isMuted() ? '🔇' : '🔊', () => {
      gameAudio.toggleMute(this);
      this.buildLayout();
    });
    this.uiRoot.add(soundBtn);

    // 4. LEVEL Badge & Chest [OPEN] Bar
    const playerLv = getPlayerLevel(records.totalDistance);
    const levelTxt = this.add
      .text(w * 0.5, 80, formatText(Text.title.levelBadge, { n: playerLv }), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0f172a',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.uiRoot.add(levelTxt);

    const chestBarW = 198;
    const chestBarH = 44;
    const chestY = 122;
    const chestBar = this.add.container(w * 0.5, chestY);
    const chestBg = this.add.graphics();
    chestBg.fillStyle(0xfbbf24, 1);
    chestBg.fillRoundedRect(-chestBarW / 2, -chestBarH / 2, chestBarW, chestBarH, 14);
    chestBg.lineStyle(3, 0x78350f, 1);
    chestBg.strokeRoundedRect(-chestBarW / 2, -chestBarH / 2, chestBarW, chestBarH, 14);

    const chestIcon = this.add.image(-chestBarW / 2 + 24, -4, 'ui_chest');
    chestIcon.setDisplaySize(48, 48);

    const btnFill = records.chestReady ? 0x65a30d : 0x475569;
    const btnBorder = records.chestReady ? 0xd9f99d : 0x94a3b8;
    const openBtnBg = this.add.graphics();
    openBtnBg.fillStyle(btnFill, 1);
    openBtnBg.fillRoundedRect(-18, -15, 108, 30, 10);
    openBtnBg.lineStyle(2, btnBorder, 1);
    openBtnBg.strokeRoundedRect(-18, -15, 108, 30, 10);

    const openBtnText = this.add
      .text(36, 0, records.chestReady ? Text.title.openChest : Text.title.chestClaimed, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: records.chestReady ? '14px' : '10px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    const chestHit = this.add.zone(0, 0, chestBarW, chestBarH).setInteractive({ useHandCursor: records.chestReady });
    chestHit.on('pointerdown', () => this.claimChest());
    chestBar.add([chestBg, chestIcon, openBtnBg, openBtnText, chestHit]);
    this.uiRoot.add(chestBar);

    // 5. Center Red Launch Disc + Active Character & Mount Showcase + Tap-to-Play Zone
    const padGfx = this.add.graphics();
    padGfx.fillStyle(0x7f1d1d, 1);
    padGfx.fillEllipse(w * 0.5, padY + 8, 176, 52);
    padGfx.fillStyle(0xdc2626, 1);
    padGfx.fillEllipse(w * 0.5, padY, 176, 50);
    padGfx.lineStyle(3, 0xfef08a, 0.8);
    padGfx.strokeEllipse(w * 0.5, padY, 166, 44);
    this.uiRoot.add(padGfx);

    const heroY = padY - 34;
    const heroScale = 1.15;
    const heroContainer = this.add.container(w * 0.5, heroY);

    const mountImg = this.add.image(0, 0, activeMount.textureKey);
    mountImg.setDisplaySize(activeMount.width * heroScale, activeMount.height * heroScale);
    mountImg.enableFilters();
    const mountGlow = mountImg.filters.internal.addGlow(activeMount.glowColor, 3, 0, 1);

    const riderImg = this.add.image(
      activeMount.saddleOffsetX * heroScale,
      activeMount.saddleOffsetY * heroScale,
      activeChar.textureKey,
    );
    riderImg.setDisplaySize(activeMount.riderScale * heroScale, activeMount.riderScale * heroScale);

    heroContainer.add([mountImg, riderImg]);
    this.uiRoot.add(heroContainer);

    this.tweens.add({
      targets: heroContainer,
      y: heroY - 8,
      duration: 1300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: mountGlow,
      outerStrength: 7,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Combo label + pulsing TAP TO PLAY prompt
    const comboBadge = this.add
      .text(w * 0.5, padY + 42, formatText(Text.select.readyCombo, { character: activeChar.name, mount: activeMount.name }), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#0f172a',
        backgroundColor: '#f8fafccc',
        padding: { x: 10, y: 3 },
      })
      .setOrigin(0.5);

    const tapText = this.add
      .text(w * 0.5, padY + 78, Text.title.tapToPlay, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0f172a',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: tapText,
      alpha: 0.55,
      y: padY + 74,
      duration: 750,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Large center tap-to-play hit zone (under side rails & bottom dock)
    const playZone = this.add
      .zone(w * 0.5, padY - 10, w - 180, 260)
      .setInteractive({ useHandCursor: true });
    playZone.on('pointerdown', () => this.launchGame());
    this.uiRoot.add([playZone, comboBadge, tapText]);

    // 6. Left & Right Floating Square Rail Buttons
    const leftX = 48;
    const rightX = w - 48;

    const heroCard = this.createSideRailButton({
      x: leftX,
      y: 196,
      textureKey: activeChar.textureKey,
      label: Text.title.heroButton,
      badgeText: '!',
      badgeColor: 0xef4444,
      onClick: () => this.openPicker('character'),
    });
    const rideCard = this.createSideRailButton({
      x: leftX,
      y: 288,
      textureKey: activeMount.textureKey,
      label: Text.title.rideButton,
      badgeText: Text.title.pickBadge,
      badgeColor: 0x22c55e,
      onClick: () => this.openPicker('mount'),
    });

    const shuffleCard = this.createSideRailButton({
      x: rightX,
      y: 196,
      textureKey: 'boost_ring',
      label: Text.title.randomButton,
      badgeText: Text.title.newBadge,
      badgeColor: 0xf59e0b,
      onClick: () => this.shuffleCombo(),
    });
    const giftInfoCard = this.createSideRailButton({
      x: rightX,
      y: 288,
      textureKey: 'gift_box',
      label: Text.title.playButton,
      badgeText: `${records.bestDistance}m`,
      badgeColor: 0x0ea5e9,
      onClick: () => this.launchGame(),
    });

    this.uiRoot.add([heroCard, rideCard, shuffleCard, giftInfoCard]);

    // 7. Bottom 3 Upgrade Cards (SLINGSHOT, SLED, INCOME)
    const cardGap = 10;
    const marginX = 14;
    const cardW = Math.floor((w - marginX * 2 - cardGap * 2) / 3);
    const cardH = 166;
    const cardsY = h - cardH / 2 - 14;
    const startX = marginX + cardW / 2;

    const slingCost = getUpgradeCost(50, records.slingshotLevel);
    const glideCost = getUpgradeCost(75, records.glideLevel);
    const incomeCost = getUpgradeCost(100, records.incomeLevel);

    this.uiRoot.add([
      this.createUpgradeCard({
        x: startX,
        y: cardsY,
        width: cardW,
        height: cardH,
        title: Text.title.slingshotCard,
        level: records.slingshotLevel,
        textureKey: 'slingshot',
        pipColor: 0xef4444,
        cost: slingCost,
        canAfford: records.coins >= slingCost,
        onUpgrade: () => this.buyUpgrade('slingshot'),
      }),
      this.createUpgradeCard({
        x: startX + cardW + cardGap,
        y: cardsY,
        width: cardW,
        height: cardH,
        title: Text.title.sledCard,
        level: records.glideLevel,
        textureKey: activeMount.textureKey,
        pipColor: 0x38bdf8,
        cost: glideCost,
        canAfford: records.coins >= glideCost,
        onUpgrade: () => this.buyUpgrade('glide'),
      }),
      this.createUpgradeCard({
        x: startX + (cardW + cardGap) * 2,
        y: cardsY,
        width: cardW,
        height: cardH,
        title: Text.title.incomeCard,
        level: records.incomeLevel,
        textureKey: 'ui_coin',
        pipColor: 0xfacc15,
        cost: incomeCost,
        canAfford: records.coins >= incomeCost,
        cornerTag: formatText(Text.title.incomeMult, {
          mult: (1 + (records.incomeLevel - 1) * 0.25).toFixed(records.incomeLevel === 1 ? 0 : 2).replace(/\.00$/, ''),
        }),
        onUpgrade: () => this.buyUpgrade('income'),
      }),
    ]);

    if (this.activePicker) {
      this.buildPickerModal();
    }
  }

  private drawCurrencyPill(x: number, y: number, width: number, iconKey: string, value: string, glowHex: number) {
    const gfx = this.add.graphics();
    gfx.fillStyle(0x0f172a, 0.78);
    gfx.fillRoundedRect(x, y, width, 28, 14);
    gfx.lineStyle(2, glowHex, 0.6);
    gfx.strokeRoundedRect(x, y, width, 28, 14);

    const icon = this.add.image(x + 15, y + 14, iconKey);
    icon.setDisplaySize(22, 22);

    const txt = this.add
      .text(x + width - 10, y + 14, value, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(1, 0.5);

    this.uiRoot.add([gfx, icon, txt]);
  }

  private drawTextPill(x: number, y: number, width: number, value: string) {
    const gfx = this.add.graphics();
    gfx.fillStyle(0x0f172a, 0.72);
    gfx.fillRoundedRect(x, y, width, 28, 14);
    gfx.lineStyle(1.5, 0x94a3b8, 0.5);
    gfx.strokeRoundedRect(x, y, width, 28, 14);

    const txt = this.add
      .text(x + width * 0.5, y + 14, value, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5);

    this.uiRoot.add([gfx, txt]);
  }

  private createIconCircleButton(x: number, y: number, iconText: string, onClick: () => void) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x0f172a, 0.78);
    g.fillCircle(0, 0, 18);
    g.lineStyle(2, 0xe2e8f0, 0.75);
    g.strokeCircle(0, 0, 18);

    const t = this.add.text(0, 0, iconText, { fontSize: '16px' }).setOrigin(0.5);
    const hit = this.add.zone(0, 0, 38, 38).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', onClick);
    c.add([g, t, hit]);
    return c;
  }

  private createSideRailButton(cfg: {
    x: number;
    y: number;
    textureKey: string;
    label: string;
    badgeText: string;
    badgeColor: number;
    onClick: () => void;
  }): Phaser.GameObjects.Container {
    const c = this.add.container(cfg.x, cfg.y);
    const size = 68;

    const bg = this.add.graphics();
    bg.fillStyle(0xbae6fd, 0.94);
    bg.fillRoundedRect(-size / 2, -size / 2, size, size, 14);
    bg.lineStyle(3, 0xffffff, 0.95);
    bg.strokeRoundedRect(-size / 2, -size / 2, size, size, 14);

    const icon = this.add.image(0, -6, cfg.textureKey);
    icon.setDisplaySize(44, 44);

    const lblBg = this.add.graphics();
    lblBg.fillStyle(0x1e3a8a, 0.92);
    lblBg.fillRoundedRect(-size / 2 + 4, size / 2 - 20, size - 8, 17, 6);

    const lbl = this.add
      .text(0, size / 2 - 11, cfg.label, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const badgeW = Math.max(22, cfg.badgeText.length * 7 + 10);
    const badge = this.add.graphics();
    badge.fillStyle(cfg.badgeColor, 1);
    badge.fillRoundedRect(size / 2 - badgeW + 6, -size / 2 - 6, badgeW, 18, 9);
    badge.lineStyle(2, 0xffffff, 1);
    badge.strokeRoundedRect(size / 2 - badgeW + 6, -size / 2 - 6, badgeW, 18, 9);

    const badgeTxt = this.add
      .text(size / 2 - badgeW / 2 + 6, -size / 2 + 3, cfg.badgeText, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const hit = this.add.zone(0, 0, size, size).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', cfg.onClick);

    c.add([bg, icon, lblBg, lbl, badge, badgeTxt, hit]);
    return c;
  }

  private createUpgradeCard(cfg: {
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    level: number;
    textureKey: string;
    pipColor: number;
    cost: number;
    canAfford: boolean;
    cornerTag?: string;
    onUpgrade: () => void;
  }): Phaser.GameObjects.Container {
    const c = this.add.container(cfg.x, cfg.y);
    const w = cfg.width;
    const h = cfg.height;

    const cardBg = this.add.graphics();
    cardBg.fillStyle(0x1e3a5f, 0.94);
    cardBg.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
    cardBg.lineStyle(3, 0x93c5fd, 0.85);
    cardBg.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);

    // Title + Level circle badge
    const title = this.add
      .text(-w / 2 + 8, -h / 2 + 12, cfg.title, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);

    const lvCircle = this.add.graphics();
    lvCircle.fillStyle(0x0f172a, 1);
    lvCircle.fillCircle(w / 2 - 6, -h / 2 + 6, 13);
    lvCircle.lineStyle(2, 0xe2e8f0, 0.9);
    lvCircle.strokeCircle(w / 2 - 6, -h / 2 + 6, 13);

    const lvTxt = this.add
      .text(w / 2 - 6, -h / 2 + 6, String(cfg.level), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    // Frosty inner icon box
    const boxW = w - 16;
    const boxH = 68;
    const boxY = -14;
    const boxBg = this.add.graphics();
    boxBg.fillStyle(0xdbeafe, 0.92);
    boxBg.fillRoundedRect(-boxW / 2, boxY - boxH / 2, boxW, boxH, 10);

    const icon = this.add.image(0, boxY, cfg.textureKey);
    icon.setDisplaySize(54, 54);

    c.add([cardBg, title, lvCircle, lvTxt, boxBg, icon]);

    if (cfg.cornerTag) {
      const tag = this.add
        .text(boxW / 2 - 4, boxY + boxH / 2 - 4, cfg.cornerTag, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#0f172a',
          strokeThickness: 4,
        })
        .setOrigin(1, 1);
      c.add(tag);
    }

    // 5 Level Pips
    const pipW = Math.floor((w - 28) / MAX_UPGRADE_LEVEL);
    const pipStartX = -((pipW + 3) * MAX_UPGRADE_LEVEL - 3) / 2;
    const pipY = 31;
    const pipsGfx = this.add.graphics();
    for (let i = 0; i < MAX_UPGRADE_LEVEL; i++) {
      const filled = i < cfg.level;
      pipsGfx.fillStyle(filled ? cfg.pipColor : 0x64748b, filled ? 1 : 0.65);
      pipsGfx.fillRoundedRect(pipStartX + i * (pipW + 3), pipY, pipW, 11, 3);
    }
    c.add(pipsGfx);

    // Upgrade Button
    const isMaxed = cfg.level >= MAX_UPGRADE_LEVEL;
    const btnW = w - 14;
    const btnH = 34;
    const btnY = h / 2 - 23;
    const btnBg = this.add.graphics();
    const fill = isMaxed ? 0x15803d : cfg.canAfford ? 0x0ea5e9 : 0x52525b;
    const border = isMaxed ? 0x86efac : cfg.canAfford ? 0xbae6fd : 0x94a3b8;
    btnBg.fillStyle(fill, 1);
    btnBg.fillRoundedRect(-btnW / 2, btnY - btnH / 2, btnW, btnH, 9);
    btnBg.lineStyle(2, border, 1);
    btnBg.strokeRoundedRect(-btnW / 2, btnY - btnH / 2, btnW, btnH, 9);
    c.add(btnBg);

    if (isMaxed) {
      const maxTxt = this.add
        .text(0, btnY, Text.title.maxedBtn, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      c.add(maxTxt);
    } else {
      const upgTxt = this.add
        .text(0, btnY - 6, Text.title.upgradeBtn, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#0f172a',
          strokeThickness: 2,
        })
        .setOrigin(0.5);

      const coinMini = this.add.image(-12, btnY + 7, 'ui_coin');
      coinMini.setDisplaySize(13, 13);

      const costTxt = this.add
        .text(-2, btnY + 7, String(cfg.cost), {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '11px',
          fontStyle: 'bold',
          color: cfg.canAfford ? '#fef08a' : '#e2e8f0',
        })
        .setOrigin(0, 0.5);

      const hit = this.add.zone(0, btnY, btnW, btnH).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', cfg.onUpgrade);
      c.add([upgTxt, coinMini, costTxt, hit]);
    }

    return c;
  }

  private openPicker(mode: PickerMode) {
    this.activePicker = mode;
    gameAudio.playSfx(this, 'sfx_collect', 0.45, 1.05);
    this.buildPickerModal();
  }

  private buildPickerModal() {
    this.modalRoot.removeAll(true);
    if (!this.activePicker) return;

    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    const backdrop = this.add.graphics();
    backdrop.fillStyle(0x020617, 0.8);
    backdrop.fillRect(0, 0, w, h);
    const blockZone = this.add.zone(w * 0.5, h * 0.5, w, h).setInteractive();
    this.modalRoot.add([backdrop, blockZone]);

    const isChar = this.activePicker === 'character';
    const panelW = Math.min(430, w - 24);
    const panelH = isChar ? 480 : 390;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const panel = this.add.graphics();
    panel.fillStyle(0x0f172a, 0.96);
    panel.fillRoundedRect(cx - panelW / 2, cy - panelH / 2, panelW, panelH, 20);
    panel.lineStyle(3, isChar ? 0xfacc15 : 0x38bdf8, 0.9);
    panel.strokeRoundedRect(cx - panelW / 2, cy - panelH / 2, panelW, panelH, 20);
    this.modalRoot.add(panel);

    const heading = this.add
      .text(cx, cy - panelH / 2 + 30, isChar ? Text.select.characterHeading : Text.select.mountHeading, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '18px',
        fontStyle: 'bold',
        color: isChar ? '#fde047' : '#7dd3fc',
      })
      .setOrigin(0.5);
    this.modalRoot.add(heading);

    if (isChar) {
      const cols = 2;
      const cellW = Math.floor((panelW - 42) / cols);
      const cellH = 80;
      const gap = 10;
      const gridStartX = cx - ((cellW * cols + gap) / 2) + cellW / 2;
      const gridStartY = cy - panelH / 2 + 102;

      CHARACTERS.forEach((charDef, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = gridStartX + col * (cellW + gap);
        const y = gridStartY + row * (cellH + gap);
        const selected = charDef.id === this.selectedCharId;

        const card = this.createModalItemCard({
          x,
          y,
          width: cellW,
          height: cellH,
          textureKey: charDef.textureKey,
          name: charDef.name,
          perk: charDef.perk,
          selected,
          accentColor: 0xfacc15,
          onSelect: () => {
            this.selectedCharId = charDef.id;
            const records = loadRecords();
            saveRecords({ ...records, characterId: charDef.id });
            this.activePicker = null;
            gameAudio.playSfx(this, 'sfx_collect', 0.6, 1.15);
            this.buildLayout();
          },
        });
        this.modalRoot.add(card);
      });
    } else {
      const cellW = panelW - 44;
      const cellH = 50;
      const gap = 8;
      const startY = cy - panelH / 2 + 86;

      MOUNTS.forEach((mountDef, idx) => {
        const y = startY + idx * (cellH + gap);
        const selected = mountDef.id === this.selectedMountId;

        const card = this.createModalItemCard({
          x: cx,
          y,
          width: cellW,
          height: cellH,
          textureKey: mountDef.textureKey,
          name: mountDef.name,
          perk: mountDef.perk,
          selected,
          accentColor: 0x38bdf8,
          onSelect: () => {
            this.selectedMountId = mountDef.id;
            const records = loadRecords();
            saveRecords({ ...records, mountId: mountDef.id });
            this.activePicker = null;
            gameAudio.playSfx(this, 'sfx_collect', 0.6, 0.95);
            this.buildLayout();
          },
        });
        this.modalRoot.add(card);
      });
    }

    const closeBtn = createPillButton(this, {
      x: cx,
      y: cy + panelH / 2 - 34,
      width: 148,
      height: 40,
      label: Text.title.closeModal,
      fillColor: 0x1e293b,
      borderColor: 0x94a3b8,
      fontSize: 15,
      onClick: () => {
        this.activePicker = null;
        this.buildLayout();
      },
    });
    this.modalRoot.add(closeBtn);
  }

  private createModalItemCard(cfg: {
    x: number;
    y: number;
    width: number;
    height: number;
    textureKey: string;
    name: string;
    perk: string;
    selected: boolean;
    accentColor: number;
    onSelect: () => void;
  }): Phaser.GameObjects.Container {
    const c = this.add.container(cfg.x, cfg.y);
    const bg = this.add.graphics();
    bg.fillStyle(cfg.selected ? 0x1e3a5f : 0x1e293b, 0.95);
    bg.fillRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, 12);
    bg.lineStyle(cfg.selected ? 3 : 1.5, cfg.selected ? cfg.accentColor : 0x475569, 1);
    bg.strokeRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, 12);

    const iconSize = Math.min(46, cfg.height - 10);
    const icon = this.add.image(-cfg.width / 2 + 28, 0, cfg.textureKey);
    icon.setDisplaySize(iconSize, iconSize);

    const nameTxt = this.add
      .text(-cfg.width / 2 + 58, -9, cfg.name, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '14px',
        fontStyle: 'bold',
        color: cfg.selected ? '#fef08a' : '#ffffff',
      })
      .setOrigin(0, 0.5);

    const perkTxt = this.add
      .text(-cfg.width / 2 + 58, 10, cfg.perk, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '11px',
        color: '#86efac',
      })
      .setOrigin(0, 0.5);

    const hit = this.add.zone(0, 0, cfg.width, cfg.height).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', cfg.onSelect);

    c.add([bg, icon, nameTxt, perkTxt, hit]);
    return c;
  }

  update(_time: number, delta: number) {
    this.sky.update(delta * 0.02, this.cameras.main.width, this.cameras.main.height);
  }
}
