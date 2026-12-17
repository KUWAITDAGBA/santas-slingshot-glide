import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { renderSettingsModal } from '../ui/SettingsModal';
import { renderWorkshopModal } from '../ui/WorkshopModal';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import { FONT_FAMILY, THEME, createPillButton, drawFrostedPanel } from '../utils/ui';

export interface HudState {
  phase: 'AIM' | 'FLIGHT' | 'SKID' | 'ENDED';
  distanceM: number;
  score: number;
  coinsLive: number;
  gifts: number;
  deliveries: number;
  boost: number;
  maxBoost: number;
  stormHits: number;
  maxStormHits: number;
  speedKmh: number;
  altitudeM: number;
  aimPowerPct: number;
  aimAngleDeg: number;
  isPulling: boolean;
  routeName: string;
  routeGoalM: number;
  gearIconKey?: string;
  gearName?: string;
  bossActive: boolean;
  bossClearedWaves: number;
}

export class HudScene extends Phaser.Scene {
  private topPanel!: Phaser.GameObjects.Graphics;
  private distanceText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private coinsLiveText!: Phaser.GameObjects.Text;
  private coinIcon!: Phaser.GameObjects.Image;

  private giftsText!: Phaser.GameObjects.Text;
  private deliveriesText!: Phaser.GameObjects.Text;
  private heartsGfx!: Phaser.GameObjects.Graphics;

  private boostLabelText!: Phaser.GameObjects.Text;
  private boostBarBg!: Phaser.GameObjects.Graphics;
  private boostBarFill!: Phaser.GameObjects.Graphics;
  private speedText!: Phaser.GameObjects.Text;

  private miniMapGfx!: Phaser.GameObjects.Graphics;
  private miniMapText!: Phaser.GameObjects.Text;

  private bossPanelGfx!: Phaser.GameObjects.Graphics;
  private bossLabelText!: Phaser.GameObjects.Text;

  private gearBadge!: Phaser.GameObjects.Container;
  private gearBadgeIcon?: Phaser.GameObjects.Image;

  private hintText!: Phaser.GameObjects.Text;
  private powerBadge!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Container;
  private pauseBtn!: Phaser.GameObjects.Container;

  private pauseRoot!: Phaser.GameObjects.Container;
  private subModalRoot!: Phaser.GameObjects.Container;
  private isPaused = false;

  private resizeHandler?: () => void;
  private lastBoostRatio = 1;
  private lastHeartsLeft = 3;
  private lastMaxHearts = 3;
  private lastRoutePct = 0;

  constructor() {
    super({ key: 'HudScene' });
  }

  create() {
    this.isPaused = false;
    this.buildHud();

    const mainScene = this.scene.get('MainScene');
    const onUpdate = (state: HudState) => this.applyState(state);
    const onBanner = (label: string, colorHex: string) => this.showBanner(label, colorHex);
    const onRequestPause = () => this.togglePause();

    mainScene.events.on('hud:update', onUpdate);
    mainScene.events.on('hud:banner', onBanner);
    mainScene.events.on('hud:requestPause', onRequestPause);

    this.resizeHandler = () => {
      if (!this.scene.isActive()) return;
      this.layoutHud();
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeHandler);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      mainScene.events.off('hud:update', onUpdate);
      mainScene.events.off('hud:banner', onBanner);
      mainScene.events.off('hud:requestPause', onRequestPause);
      if (this.resizeHandler) {
        this.scale.off(Phaser.Scale.Events.RESIZE, this.resizeHandler);
      }
    });
  }

  private buildHud() {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    this.topPanel = this.add.graphics().setDepth(10);

    this.distanceText = this.add
      .text(20, 12, formatText(Text.hud.distance, { m: 0 }), {
        fontFamily: FONT_FAMILY,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#07142b',
        strokeThickness: 5,
      })
      .setDepth(20);

    this.scoreText = this.add
      .text(20, 41, formatText(Text.hud.score, { score: 0 }), {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#e0f2fe',
        stroke: '#07142b',
        strokeThickness: 3,
      })
      .setDepth(20);

    this.coinIcon = this.add.image(158, 25, 'ui_coin').setDepth(20);
    this.coinIcon.setDisplaySize(16, 16);
    this.coinsLiveText = this.add
      .text(170, 25, '+0', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#07142b',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(20);

    this.giftsText = this.add
      .text(16, 72, formatText(Text.hud.gifts, { n: 0 }), {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fca5a5',
        stroke: '#07142b',
        strokeThickness: 3,
      })
      .setOrigin(0, 0)
      .setDepth(20);

    this.deliveriesText = this.add
      .text(w - 16, 72, formatText(Text.hud.deliveries, { n: 0 }), {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#86efac',
        stroke: '#07142b',
        strokeThickness: 3,
      })
      .setOrigin(1, 0)
      .setDepth(20);

    this.heartsGfx = this.add.graphics().setDepth(20);

    // Stardust Boost Meter
    this.boostLabelText = this.add
      .text(w * 0.5, 92, Text.hud.boostLabel, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#07142b',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(20);

    this.boostBarBg = this.add.graphics().setDepth(18);
    this.boostBarFill = this.add.graphics().setDepth(19);

    this.speedText = this.add
      .text(w * 0.5, 125, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#bae6fd',
        stroke: '#07142b',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(20);

    // Compact Route Mini-Map Progress Bar
    this.miniMapGfx = this.add.graphics().setDepth(19);
    this.miniMapText = this.add
      .text(w * 0.5, 146, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#cbd5e1',
        stroke: '#07142b',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(20);

    // Boss Storm Front Alert Bar (shown only during Boss Front)
    this.bossPanelGfx = this.add.graphics().setDepth(22).setVisible(false);
    this.bossLabelText = this.add
      .text(w * 0.5, 182, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fecaca',
        stroke: '#450a0a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(23)
      .setVisible(false);

    // Active Gear Pill bottom-left
    this.gearBadge = this.add.container(44, h - 82).setDepth(24).setVisible(false);

    // Bottom hint / aim telemetry
    this.powerBadge = this.add
      .text(w * 0.5, h - 80, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#0b1d3ad9',
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5)
      .setDepth(25)
      .setVisible(false);

    this.hintText = this.add
      .text(w * 0.5, h - 34, Text.hud.aimHint, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
        backgroundColor: '#0b1d3acc',
        padding: { x: 12, y: 5 },
        align: 'center',
        wordWrap: { width: Math.max(220, w - 28) },
      })
      .setOrigin(0.5)
      .setDepth(25);

    this.pauseRoot = this.add.container(0, 0).setDepth(200);
    this.subModalRoot = this.add.container(0, 0).setDepth(400);

    this.createTopRightControls();
    this.layoutHud();
  }

  private createTopRightControls() {
    if (this.muteBtn) this.muteBtn.destroy();
    if (this.pauseBtn) this.pauseBtn.destroy();

    const w = this.cameras.main.width;

    this.muteBtn = createPillButton(this, {
      x: w - 42,
      y: 34,
      width: 64,
      height: 32,
      label: gameAudio.isMuted() ? '🔇' : '🔊',
      fillColor: THEME.panelInner,
      borderColor: THEME.frostBorder,
      fontSize: 15,
      onClick: () => {
        gameAudio.toggleMute(this);
        this.createTopRightControls();
      },
    });
    this.muteBtn.setDepth(40);

    this.pauseBtn = createPillButton(this, {
      x: w - 116,
      y: 34,
      width: 72,
      height: 32,
      label: Text.hud.pauseBtn,
      fillColor: THEME.crimson,
      borderColor: THEME.gold,
      fontSize: 11,
      onClick: () => this.togglePause(),
    });
    this.pauseBtn.setDepth(40);
  }

  private togglePause() {
    if (this.isPaused) {
      this.resumeGame();
    } else {
      this.isPaused = true;
      this.scene.pause('MainScene');
      gameAudio.playSfx(this, 'sfx_collect', 0.45, 0.9);
      this.buildPauseOverlay();
    }
  }

  private resumeGame() {
    this.isPaused = false;
    this.pauseRoot.removeAll(true);
    this.subModalRoot.removeAll(true);
    this.scene.resume('MainScene');
    this.scene.get('MainScene').events.emit('hud:reloadSettings');
  }

  private buildPauseOverlay() {
    this.pauseRoot.removeAll(true);
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    const backdrop = this.add.graphics();
    backdrop.fillStyle(0x020617, 0.78);
    backdrop.fillRect(0, 0, w, h);
    const blocker = this.add.zone(w * 0.5, h * 0.5, w, h).setInteractive();
    this.pauseRoot.add([backdrop, blocker]);

    const cardW = Math.min(340, w - 40);
    const cardH = 384;
    const px = w * 0.5 - cardW / 2;
    const py = h * 0.5 - cardH / 2;

    const panel = this.add.graphics();
    drawFrostedPanel(panel, px, py, cardW, cardH, 22, THEME.gold, true);
    this.pauseRoot.add(panel);

    const heading = this.add
      .text(w * 0.5, py + 38, Text.pause.heading, {
        fontFamily: FONT_FAMILY,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#7f1d1d',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.pauseRoot.add(heading);

    const btnW = cardW - 56;
    const btnConfigs = [
      {
        label: Text.pause.resume,
        fill: THEME.emerald,
        border: 0xa7f3d0,
        icon: 'ui_rocket',
        onClick: () => this.resumeGame(),
      },
      {
        label: Text.pause.restart,
        fill: THEME.crimson,
        border: THEME.gold,
        icon: 'slingshot',
        onClick: () => {
          this.isPaused = false;
          this.pauseRoot.removeAll(true);
          this.scene.resume('MainScene');
          this.scene.get('MainScene').events.emit('hud:retry');
        },
      },
      {
        label: Text.pause.workshop,
        fill: THEME.panelInner,
        border: THEME.gold,
        icon: 'ui_chest',
        onClick: () => {
          renderWorkshopModal(
            this,
            this.subModalRoot,
            'upgrades',
            () => {},
            () => {},
          );
        },
      },
      {
        label: Text.pause.settings,
        fill: THEME.panelInner,
        border: THEME.frostBorder,
        icon: 'ui_gear',
        onClick: () => {
          renderSettingsModal(
            this,
            this.subModalRoot,
            () => this.scene.get('MainScene').events.emit('hud:reloadSettings'),
            () => {},
          );
        },
      },
      {
        label: Text.pause.mainMenu,
        fill: THEME.slateMuted,
        border: 0x94a3b8,
        icon: 'ui_compass',
        onClick: () => {
          this.isPaused = false;
          this.scene.stop('MainScene');
          this.scene.stop('HudScene');
          this.scene.start('TitleScene');
        },
      },
    ];

    btnConfigs.forEach((cfg, idx) => {
      const btn = createPillButton(this, {
        x: w * 0.5,
        y: py + 94 + idx * 58,
        width: btnW,
        height: 46,
        label: cfg.label,
        iconKey: cfg.icon,
        iconSize: 24,
        fillColor: cfg.fill,
        borderColor: cfg.border,
        fontSize: 16,
        onClick: cfg.onClick,
      });
      this.pauseRoot.add(btn);
    });
  }

  private layoutHud() {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    this.topPanel.clear();
    drawFrostedPanel(this.topPanel, 10, 8, Math.max(195, w - 176), 56, 14, THEME.frostBorder, false, 0.85);

    this.deliveriesText.setPosition(w - 16, 72);

    const barW = Math.min(256, Math.max(160, w - 56));
    const barX = w * 0.5 - barW / 2;
    const barY = 107;

    this.boostLabelText.setPosition(w * 0.5, 92);
    this.speedText.setPosition(w * 0.5, 125);
    this.miniMapText.setPosition(w * 0.5, 144);

    this.boostBarBg.clear();
    this.boostBarBg.fillStyle(0x07142b, 0.92);
    this.boostBarBg.fillRoundedRect(barX - 2, barY - 2, barW + 4, 15, 7.5);
    this.boostBarBg.lineStyle(1.5, THEME.frostBorder, 0.7);
    this.boostBarBg.strokeRoundedRect(barX - 2, barY - 2, barW + 4, 15, 7.5);

    this.drawBoostFill(this.lastBoostRatio);
    this.drawHearts(this.lastHeartsLeft, this.lastMaxHearts);
    this.drawMiniMap(this.lastRoutePct);

    this.gearBadge.setPosition(38, h - 84);
    this.powerBadge.setPosition(w * 0.5, h - 80);
    this.hintText.setPosition(w * 0.5, h - 34);
    this.hintText.setWordWrapWidth(Math.max(220, w - 28));

    if (this.muteBtn) this.muteBtn.setPosition(w - 42, 34);
    if (this.pauseBtn) this.pauseBtn.setPosition(w - 116, 34);
  }

  private drawBoostFill(ratio: number) {
    const w = this.cameras.main.width;
    const barW = Math.min(256, Math.max(160, w - 56));
    const barX = w * 0.5 - barW / 2;
    const barY = 107;
    const clamped = Phaser.Math.Clamp(ratio, 0, 1);

    this.boostBarFill.clear();
    if (clamped > 0.01) {
      const color = clamped > 0.35 ? THEME.gold : 0xf97316;
      this.boostBarFill.fillStyle(color, 1);
      this.boostBarFill.fillRoundedRect(barX, barY, Math.max(8, barW * clamped), 11, 5.5);
    }
  }

  private drawMiniMap(pct: number) {
    const w = this.cameras.main.width;
    const mapW = Math.min(220, w - 90);
    const mapX = w * 0.5 - mapW / 2;
    const mapY = 160;
    const clamped = Phaser.Math.Clamp(pct, 0, 1);

    this.miniMapGfx.clear();
    this.miniMapGfx.fillStyle(0x07142b, 0.88);
    this.miniMapGfx.fillRoundedRect(mapX, mapY, mapW, 8, 4);
    this.miniMapGfx.lineStyle(1, THEME.frostBorder, 0.5);
    this.miniMapGfx.strokeRoundedRect(mapX, mapY, mapW, 8, 4);

    if (clamped > 0.01) {
      this.miniMapGfx.fillStyle(THEME.emerald, 1);
      this.miniMapGfx.fillRoundedRect(mapX + 1, mapY + 1, Math.max(6, (mapW - 2) * clamped), 6, 3);
    }

    // Sleigh dot & Goal star
    this.miniMapGfx.fillStyle(THEME.gold, 1);
    this.miniMapGfx.fillCircle(mapX + mapW * clamped, mapY + 4, 5);
    this.miniMapGfx.fillStyle(THEME.crimson, 1);
    this.miniMapGfx.fillCircle(mapX + mapW, mapY + 4, 4);
  }

  private drawHearts(left: number, total: number) {
    const w = this.cameras.main.width;
    const spacing = 20;
    const startX = w * 0.5 - ((total - 1) * spacing) / 2;
    const cy = 78;

    this.heartsGfx.clear();
    for (let i = 0; i < total; i++) {
      const hx = startX + i * spacing;
      const active = i < left;
      const fill = active ? 0xef4444 : 0x334155;
      const border = active ? 0xfef08a : 0x64748b;

      this.heartsGfx.fillStyle(border, 1);
      this.heartsGfx.fillCircle(hx - 4, cy - 2, 5.2);
      this.heartsGfx.fillCircle(hx + 4, cy - 2, 5.2);
      this.heartsGfx.fillTriangle(hx - 8.5, cy, hx + 8.5, cy, hx, cy + 8.5);

      this.heartsGfx.fillStyle(fill, 1);
      this.heartsGfx.fillCircle(hx - 3.6, cy - 2, 4);
      this.heartsGfx.fillCircle(hx + 3.6, cy - 2, 4);
      this.heartsGfx.fillTriangle(hx - 7.2, cy, hx + 7.2, cy, hx, cy + 7);
    }
  }

  private applyState(state: HudState) {
    this.distanceText.setText(formatText(Text.hud.distance, { m: state.distanceM }));
    this.scoreText.setText(formatText(Text.hud.score, { score: state.score }));
    this.coinsLiveText.setText(formatText(Text.hud.coinsLive, { coins: state.coinsLive }));
    this.giftsText.setText(formatText(Text.hud.gifts, { n: state.gifts }));
    this.deliveriesText.setText(formatText(Text.hud.deliveries, { n: state.deliveries }));

    const ratio = state.maxBoost > 0 ? state.boost / state.maxBoost : 0;
    this.lastBoostRatio = ratio;
    this.drawBoostFill(ratio);

    const heartsLeft = Math.max(0, state.maxStormHits - state.stormHits);
    if (heartsLeft !== this.lastHeartsLeft || state.maxStormHits !== this.lastMaxHearts) {
      this.lastHeartsLeft = heartsLeft;
      this.lastMaxHearts = state.maxStormHits;
      this.drawHearts(heartsLeft, state.maxStormHits);
    }

    const routePct = state.routeGoalM > 0 ? state.distanceM / state.routeGoalM : 0;
    this.lastRoutePct = routePct;
    this.drawMiniMap(routePct);
    this.miniMapText.setText(formatText(Text.hud.routeProgress, { route: state.routeName, goal: state.routeGoalM }));

    // Boss bar
    const w = this.cameras.main.width;
    if (state.bossActive) {
      this.bossPanelGfx.setVisible(true).clear();
      drawFrostedPanel(this.bossPanelGfx, w * 0.5 - 120, 174, 240, 28, 12, THEME.crimson, false, 0.92);
      const fillW = Math.max(12, 224 * ((3 - state.bossClearedWaves) / 3));
      this.bossPanelGfx.fillStyle(THEME.crimson, 1);
      this.bossPanelGfx.fillRoundedRect(w * 0.5 - 112, 180, fillW, 16, 6);
      this.bossLabelText
        .setText(`${Text.hud.bossFront}  (${state.bossClearedWaves}/3)`)
        .setPosition(w * 0.5, 188)
        .setVisible(true);
    } else {
      this.bossPanelGfx.setVisible(false);
      this.bossLabelText.setVisible(false);
    }

    // Active Gear indicator
    if (state.gearIconKey && !this.gearBadgeIcon) {
      const bg = this.add.graphics();
      drawFrostedPanel(bg, -22, -22, 44, 44, 12, THEME.gold, false, 0.85);
      this.gearBadgeIcon = this.add.image(0, 0, state.gearIconKey);
      this.gearBadgeIcon.setDisplaySize(30, 30);
      this.gearBadge.add([bg, this.gearBadgeIcon]).setVisible(true);
    }

    if (state.phase === 'AIM') {
      this.speedText.setText('');
      this.hintText.setText(Text.hud.aimHint).setVisible(true);
      if (state.isPulling) {
        this.powerBadge
          .setText(
            formatText(Text.hud.powerAngle, {
              power: state.aimPowerPct,
              angle: state.aimAngleDeg,
            }),
          )
          .setVisible(true);
      } else {
        this.powerBadge.setVisible(false);
      }
    } else if (state.phase === 'FLIGHT') {
      this.powerBadge.setVisible(false);
      this.hintText.setText(Text.hud.glideHint).setVisible(state.distanceM < 35);
      const spd = formatText(Text.hud.speed, { kmh: state.speedKmh });
      const alt = formatText(Text.hud.altitude, { m: state.altitudeM });
      this.speedText.setText(`${spd}  •  ${alt}`);
    } else {
      this.powerBadge.setVisible(false);
      this.hintText.setVisible(false);
      this.speedText.setText(formatText(Text.hud.speed, { kmh: state.speedKmh }));
    }
  }

  private showBanner(label: string, colorHex: string) {
    const w = this.cameras.main.width;
    const banner = this.add
      .text(w * 0.5, 224, label, {
        fontFamily: FONT_FAMILY,
        fontSize: '21px',
        fontStyle: 'bold',
        color: colorHex,
        stroke: '#07142b',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setAlpha(0);

    this.tweens.add({
      targets: banner,
      alpha: 1,
      y: 208,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: banner,
          alpha: 0,
          y: 190,
          delay: 950,
          duration: 380,
          ease: 'Quad.easeIn',
          onComplete: () => banner.destroy(),
        });
      },
    });
  }
}
