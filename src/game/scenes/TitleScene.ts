import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { MISSIONS, getGearById, getRouteById } from '../data/catalog';
import { CHARACTERS, MOUNTS, getCharacterById, getMountById } from '../data/roster';
import { renderMissionsModal } from '../ui/MissionsModal';
import { renderSettingsModal } from '../ui/SettingsModal';
import { renderWorkshopModal, type WorkshopTab } from '../ui/WorkshopModal';
import { preloadGameAssets } from '../utils/assetLoader';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import {
  MAX_UPGRADE_LEVEL,
  getPlayerLevel,
  getUpgradeCost,
  loadRecords,
  resetProgress,
  saveRecords,
} from '../utils/storage';
import {
  FONT_FAMILY,
  THEME,
  createPillButton,
  createScrollingSky,
  drawFrostedPanel,
} from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';

export class TitleScene extends Phaser.Scene {
  private sky!: ReturnType<typeof createScrollingSky>;
  private uiRoot!: Phaser.GameObjects.Container;
  private modalRoot!: Phaser.GameObjects.Container;
  private snowOverlay: Phaser.GameObjects.Sprite | null = null;
  private modalOpen = false;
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
    this.modalOpen = false;
    this.cameras.main.fadeIn(240, 7, 20, 43);

    this.sky = createScrollingSky(this, 0);
    this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.94, 0.28);

    this.syncSnowEffect();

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

  private syncSnowEffect() {
    const quality = loadRecords().settings.graphicsQuality;
    if (quality === 'low') {
      if (this.snowOverlay) {
        this.snowOverlay.destroy();
        this.snowOverlay = null;
      }
    } else if (!this.snowOverlay || !this.snowOverlay.active) {
      this.snowOverlay = PixelVfx.play(this, 'snow', 0, 0, { depth: 45 });
    }
  }

  private launchGame() {
    if (this.modalOpen) return;
    const records = loadRecords();
    gameAudio.ensureBgm(this);
    gameAudio.playSfx(this, 'sfx_collect', 0.65);
    this.scene.start('MainScene', {
      characterId: records.characterId,
      mountId: records.mountId,
      routeId: records.routeId,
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
    gameAudio.playSfx(this, 'sfx_deliver', 0.72);
    const w = this.cameras.main.width;
    PixelVfx.play(this, 'collect-burst', w * 0.5, 148, { scale: 2, depth: 300 });
    this.buildLayout();
    this.spawnToast(w * 0.5, 184, formatText(Text.title.chestBonusPopup, { coins: reward }), '#fde047');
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
      this.spawnToast(w * 0.5, h - 224, formatText(Text.title.notEnoughCoins, { cost }), '#fca5a5');
      return;
    }

    const next = { ...records, coins: records.coins - cost };
    let label = Text.title.slingshotCard;
    const newLv = level + 1;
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
    this.spawnToast(w * 0.5, h - 224, formatText(Text.title.upgradedPopup, { name: label, lv: newLv }), '#86efac');
  }

  private shuffleCombo() {
    const records = loadRecords();
    const nextChar = CHARACTERS[Phaser.Math.Between(0, CHARACTERS.length - 1)].id;
    const nextMount = MOUNTS[Phaser.Math.Between(0, MOUNTS.length - 1)].id;
    saveRecords({ ...records, characterId: nextChar, mountId: nextMount });
    gameAudio.playSfx(this, 'sfx_collect', 0.6, 1.15);
    this.buildLayout();
  }

  private openWorkshop(tab: WorkshopTab) {
    this.modalOpen = true;
    renderWorkshopModal(
      this,
      this.modalRoot,
      tab,
      () => this.buildLayout(),
      () => {
        this.modalOpen = false;
        this.buildLayout();
      },
    );
  }

  private openMissions(tab: 'map' | 'missions') {
    this.modalOpen = true;
    renderMissionsModal(
      this,
      this.modalRoot,
      tab,
      () => this.buildLayout(),
      () => {
        this.modalOpen = false;
        this.launchGame();
      },
      () => {
        this.modalOpen = false;
        this.buildLayout();
      },
    );
  }

  private openSettings() {
    this.modalOpen = true;
    renderSettingsModal(
      this,
      this.modalRoot,
      () => {
        this.syncSnowEffect();
      },
      () => {
        this.modalOpen = false;
        this.buildLayout();
      },
    );
  }

  private spawnToast(x: number, y: number, message: string, color: string) {
    const toast = this.add
      .text(x, y, message, {
        fontFamily: FONT_FAMILY,
        fontSize: '19px',
        fontStyle: 'bold',
        color,
        stroke: '#07142b',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(650);

    this.tweens.add({
      targets: toast,
      y: y - 44,
      alpha: 0,
      duration: 950,
      ease: 'Quad.easeOut',
      onComplete: () => toast.destroy(),
    });
  }

  private countClaimableMissions(): number {
    const records = loadRecords();
    let count = 0;
    for (const m of MISSIONS) {
      if (records.missions.claimedIds.includes(m.id)) continue;
      const curVal =
        m.id === 'm_deliver3'
          ? records.missions.deliveriesSingleRunBest
          : m.id === 'm_gifts10'
            ? records.missions.totalGifts
            : m.id === 'm_dist300'
              ? records.missions.bestDistance
              : records.missions.totalRings;
      if (curVal >= m.target) count++;
    }
    return count;
  }

  private buildLayout() {
    this.uiRoot.removeAll(true);

    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const records = loadRecords();
    const activeChar = getCharacterById(records.characterId);
    const activeMount = getMountById(records.mountId);
    const activeRoute = getRouteById(records.routeId);
    const activeGear = getGearById(records.equippedGearId);
    const highGfx = records.settings.graphicsQuality === 'high';

    // 1. Distant Flying Santa Sleigh across the moonlit aurora sky
    const distantSleigh = this.add.image(-60, h * 0.19, 'santa_sleigh').setAlpha(0.75);
    distantSleigh.setDisplaySize(54, 54);
    this.uiRoot.add(distantSleigh);
    this.tweens.add({
      targets: distantSleigh,
      x: w + 80,
      y: h * 0.13,
      duration: 11000,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 2. Snowy North Pole Village Diorama Foreground
    const horizonY = Math.round(h * 0.39);
    const snowGfx = this.add.graphics();
    snowGfx.fillStyle(0xcbe4ff, 1);
    snowGfx.fillRect(0, horizonY, w, h - horizonY);
    snowGfx.fillStyle(0xeef6ff, 1);
    snowGfx.fillEllipse(w * 0.5, horizonY + 14, w * 1.45, 84);
    snowGfx.fillStyle(0x93c5fd, 0.35);
    snowGfx.fillRect(0, h - 196, w, 196);
    this.uiRoot.add(snowGfx);

    // Large decorated Christmas tree + village cottages + rear slingshot
    const treeDecor = this.add.image(w * 0.17, horizonY + 4, 'ui_tree');
    treeDecor.setDisplaySize(134, 152);
    if (highGfx) {
      treeDecor.enableFilters();
      treeDecor.filters.internal.addGlow(THEME.gold, 2, 0, 1);
    }

    const cottageRight = this.add.image(w * 0.83, horizonY + 6, 'chimney_house');
    cottageRight.setDisplaySize(128, 128);

    const slingshotProp = this.add.image(w * 0.5, horizonY + 34, 'rear_slingshot').setAlpha(0.95);
    slingshotProp.setDisplaySize(148, 148);
    this.uiRoot.add([treeDecor, cottageRight, slingshotProp]);

    // Stretched slingshot elastic arc behind launch pad
    const padY = Math.round(h * 0.525);
    const ropeGfx = this.add.graphics();
    ropeGfx.lineStyle(5, 0x991b1b, 0.92);
    ropeGfx.beginPath();
    ropeGfx.moveTo(0, padY - 38);
    ropeGfx.lineTo(w * 0.5, padY + 4);
    ropeGfx.lineTo(w, padY - 38);
    ropeGfx.strokePath();
    this.uiRoot.add(ropeGfx);

    // 3. Top Porch Beam & Twinkling Christmas String Lights
    const headerGfx = this.add.graphics();
    headerGfx.fillStyle(0x5c280b, 1);
    headerGfx.fillRect(0, 0, w, 24);
    headerGfx.fillStyle(0x78350f, 1);
    headerGfx.fillRect(0, 20, w, 6);
    headerGfx.lineStyle(2, 0x0f172a, 0.9);
    headerGfx.strokeLineShape(new Phaser.Geom.Line(0, 52, w, 52));
    this.uiRoot.add(headerGfx);

    const lightColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xf472b6];
    const bulbCount = Math.max(8, Math.floor(w / 42));
    for (let i = 0; i < bulbCount; i++) {
      const lx = ((i + 0.5) / bulbCount) * w;
      const ly = 56 + (i % 2) * 3;
      const col = lightColors[i % lightColors.length];
      const bulb = this.add.graphics();
      bulb.fillStyle(col, 0.28);
      bulb.fillCircle(lx, ly, 10);
      bulb.fillStyle(col, 1);
      bulb.fillEllipse(lx, ly, 7, 11);
      this.uiRoot.add(bulb);
      this.tweens.add({
        targets: bulb,
        alpha: 0.45,
        duration: 650 + (i % 3) * 260,
        delay: i * 90,
        yoyo: true,
        repeat: -1,
      });
    }

    // 4. Top Frosted Currency Pills & Settings Gear Button
    this.drawCurrencyPill(12, 26, 90, 'ui_gem', String(records.gems), THEME.iceCyan);
    this.drawCurrencyPill(108, 26, 102, 'ui_coin', String(records.coins), THEME.gold);
    this.drawTextPill(216, 26, Math.max(96, w - 274), formatText(Text.title.bestBadge, { m: records.bestDistance }), '#86efac');

    // Settings gear button top-right
    const gearBtn = this.add.container(w - 28, 39);
    const gearBg = this.add.graphics();
    gearBg.fillStyle(THEME.panelFill, 0.92);
    gearBg.fillCircle(0, 0, 19);
    gearBg.lineStyle(2, THEME.frostBorder, 0.85);
    gearBg.strokeCircle(0, 0, 19);
    const gearImg = this.add.image(0, 0, 'ui_gear');
    gearImg.setDisplaySize(26, 26);
    const gearHit = this.add.zone(0, 0, 40, 40).setInteractive({ useHandCursor: true });
    gearHit.on('pointerdown', () => this.openSettings());
    gearBtn.add([gearBg, gearImg, gearHit]);
    this.uiRoot.add(gearBtn);

    // 5. Reference-Matched LEVEL Header + Title Ribbon + Chest [OPEN] Bar
    const playerLv = getPlayerLevel(records.totalDistance);
    const titleRibbon = this.add
      .text(w * 0.5, 68, Text.title.gameTitle.toUpperCase(), {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#7f1d1d',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const levelTxt = this.add
      .text(w * 0.5, 91, `LEVEL ${playerLv}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '27px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#07142b',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    if (highGfx) {
      levelTxt.enableFilters();
      levelTxt.filters.internal.addGlow(THEME.iceCyan, 2, 0, 1);
    }
    this.uiRoot.add([titleRibbon, levelTxt]);

    const chestBarW = 204;
    const chestBarH = 42;
    const chestY = 132;
    const chestBar = this.add.container(w * 0.5, chestY);
    const chestBg = this.add.graphics();
    drawFrostedPanel(chestBg, -chestBarW / 2, -chestBarH / 2, chestBarW, chestBarH, 14, THEME.gold, false, 0.95);
    const chestIcon = this.add.image(-chestBarW / 2 + 24, -2, 'ui_chest');
    chestIcon.setDisplaySize(44, 44);
    const openBtn = createPillButton(sceneOrThis(this), {
      x: 34,
      y: 0,
      width: 112,
      height: 28,
      label: records.chestReady ? Text.title.openChest : Text.title.chestClaimed,
      fillColor: records.chestReady ? THEME.emerald : THEME.slateMuted,
      borderColor: records.chestReady ? 0xa7f3d0 : 0x64748b,
      fontSize: records.chestReady ? 13 : 10,
      onClick: () => this.claimChest(),
    });
    chestBar.add([chestBg, chestIcon, openBtn]);
    this.uiRoot.add(chestBar);

    // 6. Center Red/Gold Launch Disc + Active Hero + Mount + TAP TO PLAY (exact reference focus)
    const padGfx = this.add.graphics();
    padGfx.fillStyle(0x7f1d1d, 1);
    padGfx.fillEllipse(w * 0.5, padY + 8, 182, 52);
    padGfx.fillStyle(THEME.crimson, 1);
    padGfx.fillEllipse(w * 0.5, padY, 182, 50);
    padGfx.lineStyle(3, THEME.gold, 0.88);
    padGfx.strokeEllipse(w * 0.5, padY, 170, 44);
    this.uiRoot.add(padGfx);

    const heroY = padY - 36;
    const heroScale = 1.18;
    const heroContainer = this.add.container(w * 0.5, heroY);
    const mountImg = this.add.image(0, 0, activeMount.textureKey);
    mountImg.setDisplaySize(activeMount.width * heroScale, activeMount.height * heroScale);
    if (highGfx) {
      mountImg.enableFilters();
      mountImg.filters.internal.addGlow(activeMount.glowColor, 3, 0, 1);
    }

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
      duration: 1350,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const tapText = this.add
      .text(w * 0.5, padY + 56, 'TAP TO PLAY', {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#07142b',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: tapText,
      alpha: 0.58,
      y: padY + 52,
      duration: 760,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const routePill = this.add
      .text(
        w * 0.5,
        padY + 84,
        `${formatText(Text.select.readyCombo, { character: activeChar.name, mount: activeMount.name })}  •  ${activeRoute.name}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#fef08a',
          backgroundColor: '#0b1d3acc',
          padding: { x: 10, y: 3 },
        },
      )
      .setOrigin(0.5);

    const playZone = this.add
      .zone(w * 0.5, padY + 4, w - 180, 230)
      .setInteractive({ useHandCursor: true });
    playZone.on('pointerdown', () => this.launchGame());

    this.uiRoot.add([playZone, tapText, routePill]);

    // 7. Reference-Matched Left & Right Floating Square Rail Cards
    const leftX = 46;
    const rightX = w - 46;
    const claimableCount = this.countClaimableMissions();

    this.uiRoot.add([
      // Left rail: Outfit, Missions, Workshop
      this.createSideRailButton({
        x: leftX,
        y: 186,
        textureKey: activeChar.textureKey,
        label: Text.title.heroButton,
        badgeText: '!',
        badgeColor: THEME.crimson,
        onClick: () => this.openWorkshop('outfits'),
      }),
      this.createSideRailButton({
        x: leftX,
        y: 274,
        textureKey: 'ui_compass',
        label: Text.title.missionsButton,
        badgeText: claimableCount > 0 ? String(claimableCount) : Text.title.newBadge,
        badgeColor: claimableCount > 0 ? THEME.crimson : THEME.emerald,
        onClick: () => this.openMissions('missions'),
      }),
      this.createSideRailButton({
        x: leftX,
        y: 362,
        textureKey: 'ui_chest',
        label: Text.title.workshopButton,
        badgeText: 'SHOP',
        badgeColor: THEME.goldDark,
        onClick: () => this.openWorkshop('upgrades'),
      }),
      // Right rail: Sleigh/Ride, Map/Route, Lower-Right Gear Unlock Card
      this.createSideRailButton({
        x: rightX,
        y: 186,
        textureKey: activeMount.textureKey,
        label: Text.title.rideButton,
        badgeText: '5',
        badgeColor: THEME.emerald,
        onClick: () => this.openWorkshop('rides'),
      }),
      this.createSideRailButton({
        x: rightX,
        y: 274,
        textureKey: 'boost_ring',
        label: Text.missions.tabMap,
        badgeText: '4',
        badgeColor: THEME.iceCyan,
        onClick: () => this.openMissions('map'),
      }),
      this.createSideRailButton({
        x: rightX,
        y: padY - 12,
        textureKey: activeGear.iconKey,
        label: Text.workshop.tabGear,
        badgeText: activeGear.id === 'none' ? 'GET' : 'ON',
        badgeColor: activeGear.id === 'none' ? THEME.crimson : THEME.emerald,
        onClick: () => this.openWorkshop('gear'),
      }),
    ]);

    // 8. Bottom 3 Frosted Illustrated Upgrade Cards (SLINGSHOT, SLED, INCOME)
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
        pipColor: THEME.crimson,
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
        pipColor: THEME.iceCyan,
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
        pipColor: THEME.gold,
        cost: incomeCost,
        canAfford: records.coins >= incomeCost,
        cornerTag: formatText(Text.title.incomeMult, {
          mult: (1 + (records.incomeLevel - 1) * 0.25).toFixed(records.incomeLevel === 1 ? 0 : 2).replace(/\.00$/, ''),
        }),
        onUpgrade: () => this.buyUpgrade('income'),
      }),
    ]);
  }

  private drawCurrencyPill(x: number, y: number, width: number, iconKey: string, value: string, glowHex: number) {
    const gfx = this.add.graphics();
    drawFrostedPanel(gfx, x, y, width, 26, 13, glowHex, false, 0.9);
    const icon = this.add.image(x + 14, y + 13, iconKey);
    icon.setDisplaySize(18, 18);
    const txt = this.add
      .text(x + width - 9, y + 13, value, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(1, 0.5);
    this.uiRoot.add([gfx, icon, txt]);
  }

  private drawTextPill(x: number, y: number, width: number, value: string, colorHex: string) {
    const gfx = this.add.graphics();
    drawFrostedPanel(gfx, x, y, width, 26, 13, THEME.frostBorder, false, 0.85);
    const txt = this.add
      .text(x + width * 0.5, y + 13, value, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: colorHex,
      })
      .setOrigin(0.5);
    this.uiRoot.add([gfx, txt]);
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
    const size = 66;

    const bg = this.add.graphics();
    drawFrostedPanel(bg, -size / 2, -size / 2, size, size, 14, THEME.frostBorder, true, 0.92);

    const icon = this.add.image(0, -6, cfg.textureKey);
    icon.setDisplaySize(40, 40);

    const lblBg = this.add.graphics();
    lblBg.fillStyle(0x07142b, 0.92);
    lblBg.fillRoundedRect(-size / 2 + 4, size / 2 - 19, size - 8, 15, 6);

    const lbl = this.add
      .text(0, size / 2 - 11, cfg.label, {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fef08a',
      })
      .setOrigin(0.5);

    const badgeW = Math.max(20, cfg.badgeText.length * 6 + 10);
    const badge = this.add.graphics();
    badge.fillStyle(cfg.badgeColor, 1);
    badge.fillRoundedRect(size / 2 - badgeW + 6, -size / 2 - 6, badgeW, 17, 8);
    badge.lineStyle(2, 0xffffff, 1);
    badge.strokeRoundedRect(size / 2 - badgeW + 6, -size / 2 - 6, badgeW, 17, 8);

    const badgeTxt = this.add
      .text(size / 2 - badgeW / 2 + 6, -size / 2 + 2.5, cfg.badgeText, {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const hit = this.add.zone(0, 0, size, size).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => {
      this.tweens.add({ targets: c, y: cfg.y - 3, duration: 100, ease: 'Quad.easeOut' });
    });
    hit.on('pointerout', () => {
      this.tweens.add({ targets: c, y: cfg.y, duration: 100, ease: 'Quad.easeOut' });
    });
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
    drawFrostedPanel(cardBg, -w / 2, -h / 2, w, h, 14, cfg.pipColor, true, 0.94);

    const title = this.add
      .text(-w / 2 + 8, -h / 2 + 13, cfg.title, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#07142b',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);

    const lvCircle = this.add.graphics();
    lvCircle.fillStyle(0x07142b, 1);
    lvCircle.fillCircle(w / 2 - 8, -h / 2 + 8, 12);
    lvCircle.lineStyle(2, THEME.gold, 0.95);
    lvCircle.strokeCircle(w / 2 - 8, -h / 2 + 8, 12);

    const lvTxt = this.add
      .text(w / 2 - 8, -h / 2 + 8, String(cfg.level), {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const boxW = w - 16;
    const boxH = 66;
    const boxY = -14;
    const boxBg = this.add.graphics();
    boxBg.fillStyle(0xe0f2fe, 0.16);
    boxBg.fillRoundedRect(-boxW / 2, boxY - boxH / 2, boxW, boxH, 10);
    boxBg.lineStyle(1, 0xffffff, 0.18);
    boxBg.strokeRoundedRect(-boxW / 2, boxY - boxH / 2, boxW, boxH, 10);

    const icon = this.add.image(0, boxY, cfg.textureKey);
    icon.setDisplaySize(52, 52);

    c.add([cardBg, title, lvCircle, lvTxt, boxBg, icon]);

    if (cfg.cornerTag) {
      const tag = this.add
        .text(boxW / 2 - 4, boxY + boxH / 2 - 4, cfg.cornerTag, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#fef08a',
          stroke: '#07142b',
          strokeThickness: 4,
        })
        .setOrigin(1, 1);
      c.add(tag);
    }

    const pipW = Math.floor((w - 28) / MAX_UPGRADE_LEVEL);
    const pipStartX = -((pipW + 3) * MAX_UPGRADE_LEVEL - 3) / 2;
    const pipY = 30;
    const pipsGfx = this.add.graphics();
    for (let i = 0; i < MAX_UPGRADE_LEVEL; i++) {
      const filled = i < cfg.level;
      pipsGfx.fillStyle(filled ? cfg.pipColor : 0x475569, filled ? 1 : 0.65);
      pipsGfx.fillRoundedRect(pipStartX + i * (pipW + 3), pipY, pipW, 10, 3);
    }
    c.add(pipsGfx);

    const isMaxed = cfg.level >= MAX_UPGRADE_LEVEL;
    const btnW = w - 14;
    const btnH = 34;
    const btnY = h / 2 - 23;
    const btn = createPillButton(this, {
      x: 0,
      y: btnY,
      width: btnW,
      height: btnH,
      label: isMaxed ? Text.title.maxedBtn : String(cfg.cost),
      iconKey: isMaxed ? undefined : 'ui_coin',
      iconSize: 15,
      fillColor: isMaxed ? THEME.emeraldDark : cfg.canAfford ? THEME.emerald : THEME.slateMuted,
      borderColor: isMaxed ? 0x86efac : cfg.canAfford ? 0xa7f3d0 : 0x64748b,
      fontSize: 12,
      onClick: cfg.onUpgrade,
    });
    c.add(btn);

    return c;
  }

  update(_time: number, delta: number) {
    this.sky.update(delta * 0.02, this.cameras.main.width, this.cameras.main.height);
  }
}

function sceneOrThis(scene: Phaser.Scene): Phaser.Scene {
  return scene;
}
