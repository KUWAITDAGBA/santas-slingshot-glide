import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import { createPillButton } from '../utils/ui';

export interface HudState {
  phase: 'AIM' | 'FLIGHT' | 'SKID' | 'ENDED';
  distanceM: number;
  score: number;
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
}

export class HudScene extends Phaser.Scene {
  private distanceText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private giftsText!: Phaser.GameObjects.Text;
  private deliveriesText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private boostLabelText!: Phaser.GameObjects.Text;
  private boostBarBg!: Phaser.GameObjects.Graphics;
  private boostBarFill!: Phaser.GameObjects.Graphics;
  private heartsGfx!: Phaser.GameObjects.Graphics;
  private hintText!: Phaser.GameObjects.Text;
  private powerBadge!: Phaser.GameObjects.Text;
  private topPanel!: Phaser.GameObjects.Graphics;
  private muteBtn!: Phaser.GameObjects.Container;
  private retryBtn!: Phaser.GameObjects.Container;
  private resizeHandler?: () => void;
  private lastBoostRatio = 1;
  private lastHeartsLeft = 3;
  private lastMaxHearts = 3;

  constructor() {
    super({ key: 'HudScene' });
  }

  create() {
    this.buildHud();

    const mainScene = this.scene.get('MainScene');
    const onUpdate = (state: HudState) => this.applyState(state);
    const onBanner = (label: string, colorHex: string) => this.showBanner(label, colorHex);

    mainScene.events.on('hud:update', onUpdate);
    mainScene.events.on('hud:banner', onBanner);

    this.resizeHandler = () => {
      if (!this.scene.isActive()) return;
      this.layoutHud();
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeHandler);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      mainScene.events.off('hud:update', onUpdate);
      mainScene.events.off('hud:banner', onBanner);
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
      .text(20, 14, formatText(Text.hud.distance, { m: 0 }), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '25px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#0f172a',
        strokeThickness: 5,
      })
      .setDepth(20);

    this.scoreText = this.add
      .text(20, 44, formatText(Text.hud.score, { score: 0 }), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#e0f2fe',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setDepth(20);

    this.giftsText = this.add
      .text(16, 74, formatText(Text.hud.gifts, { n: 0 }), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fca5a5',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0, 0)
      .setDepth(20);

    this.deliveriesText = this.add
      .text(w - 16, 74, formatText(Text.hud.deliveries, { n: 0 }), {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fde68a',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(1, 0)
      .setDepth(20);

    // Stardust Boost Meter
    this.boostLabelText = this.add
      .text(w * 0.5, 92, Text.hud.boostLabel, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(20);

    this.boostBarBg = this.add.graphics().setDepth(18);
    this.boostBarFill = this.add.graphics().setDepth(19);
    this.heartsGfx = this.add.graphics().setDepth(20);

    this.speedText = this.add
      .text(w * 0.5, 128, '', {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#bae6fd',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(20);

    // Bottom center hint / aim telemetry
    this.powerBadge = this.add
      .text(w * 0.5, h - 78, '', {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#0f172acc',
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5)
      .setDepth(25)
      .setVisible(false);

    this.hintText = this.add
      .text(w * 0.5, h - 34, Text.hud.aimHint, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f8fafc',
        backgroundColor: '#0f172ab3',
        padding: { x: 12, y: 5 },
        align: 'center',
        wordWrap: { width: Math.max(220, w - 28) },
      })
      .setOrigin(0.5)
      .setDepth(25);

    this.createTopRightControls();
    this.layoutHud();
  }

  private createTopRightControls() {
    if (this.muteBtn) this.muteBtn.destroy();
    if (this.retryBtn) this.retryBtn.destroy();

    const w = this.cameras.main.width;

    this.muteBtn = createPillButton(this, {
      x: w - 48,
      y: 32,
      width: 74,
      height: 32,
      label: gameAudio.isMuted() ? Text.hud.soundOff : Text.hud.soundOn,
      fillColor: 0x1e293b,
      borderColor: 0x64748b,
      fontSize: 11,
      onClick: () => {
        gameAudio.toggleMute(this);
        this.createTopRightControls();
      },
    });
    this.muteBtn.setDepth(40);

    this.retryBtn = createPillButton(this, {
      x: w - 128,
      y: 32,
      width: 74,
      height: 32,
      label: Text.hud.restartKey,
      fillColor: 0x991b1b,
      borderColor: 0xfca5a5,
      fontSize: 11,
      onClick: () => {
        const mainScene = this.scene.get('MainScene');
        mainScene.events.emit('hud:retry');
      },
    });
    this.retryBtn.setDepth(40);
  }

  private layoutHud() {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    this.topPanel.clear();
    this.topPanel.fillStyle(0x0f172a, 0.62);
    this.topPanel.fillRoundedRect(10, 8, Math.max(175, w - 190), 58, 12);
    this.topPanel.lineStyle(2, 0x38bdf8, 0.35);
    this.topPanel.strokeRoundedRect(10, 8, Math.max(175, w - 190), 58, 12);

    this.deliveriesText.setPosition(w - 16, 74);

    const barW = Math.min(260, Math.max(160, w - 48));
    const barX = w * 0.5 - barW / 2;
    const barY = 108;

    this.boostLabelText.setPosition(w * 0.5, 92);
    this.speedText.setPosition(w * 0.5, 128);

    this.boostBarBg.clear();
    this.boostBarBg.fillStyle(0x0f172a, 0.85);
    this.boostBarBg.fillRoundedRect(barX - 2, barY - 2, barW + 4, 16, 8);
    this.boostBarBg.lineStyle(2, 0x94a3b8, 0.7);
    this.boostBarBg.strokeRoundedRect(barX - 2, barY - 2, barW + 4, 16, 8);

    this.drawBoostFill(this.lastBoostRatio);
    this.drawHearts(this.lastHeartsLeft, this.lastMaxHearts);

    this.powerBadge.setPosition(w * 0.5, h - 78);
    this.hintText.setPosition(w * 0.5, h - 34);
    this.hintText.setWordWrapWidth(Math.max(220, w - 28));

    if (this.muteBtn) this.muteBtn.setPosition(w - 48, 32);
    if (this.retryBtn) this.retryBtn.setPosition(w - 128, 32);
  }

  private drawBoostFill(ratio: number) {
    const w = this.cameras.main.width;
    const barW = Math.min(260, Math.max(160, w - 48));
    const barX = w * 0.5 - barW / 2;
    const barY = 108;
    const clamped = Phaser.Math.Clamp(ratio, 0, 1);

    this.boostBarFill.clear();
    if (clamped > 0.01) {
      const color = clamped > 0.35 ? 0xfacc15 : 0xf97316;
      this.boostBarFill.fillStyle(color, 1);
      this.boostBarFill.fillRoundedRect(barX, barY, Math.max(8, barW * clamped), 12, 6);
    }
  }

  private drawHearts(left: number, total: number) {
    const w = this.cameras.main.width;
    const spacing = 22;
    const startX = w * 0.5 - ((total - 1) * spacing) / 2;
    const cy = 79;

    this.heartsGfx.clear();
    for (let i = 0; i < total; i++) {
      const hx = startX + i * spacing;
      const active = i < left;
      const fill = active ? 0xef4444 : 0x334155;
      const border = active ? 0xfef08a : 0x64748b;

      this.heartsGfx.fillStyle(border, 1);
      this.heartsGfx.fillCircle(hx - 4, cy - 2, 5.5);
      this.heartsGfx.fillCircle(hx + 4, cy - 2, 5.5);
      this.heartsGfx.fillTriangle(hx - 9, cy, hx + 9, cy, hx, cy + 9);

      this.heartsGfx.fillStyle(fill, 1);
      this.heartsGfx.fillCircle(hx - 3.6, cy - 2, 4.2);
      this.heartsGfx.fillCircle(hx + 3.6, cy - 2, 4.2);
      this.heartsGfx.fillTriangle(hx - 7.5, cy, hx + 7.5, cy, hx, cy + 7.2);
    }
  }

  private applyState(state: HudState) {
    this.distanceText.setText(formatText(Text.hud.distance, { m: state.distanceM }));
    this.scoreText.setText(formatText(Text.hud.score, { score: state.score }));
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
      this.hintText.setText(Text.hud.glideHint).setVisible(true);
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
      .text(w * 0.5, 168, label, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '22px',
        fontStyle: 'bold',
        color: colorHex,
        stroke: '#0f172a',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setAlpha(0);

    this.tweens.add({
      targets: banner,
      alpha: 1,
      y: 154,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: banner,
          alpha: 0,
          y: 136,
          delay: 950,
          duration: 380,
          ease: 'Quad.easeIn',
          onComplete: () => banner.destroy(),
        });
      },
    });
  }
}
