import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { preloadGameAssets } from '../utils/assetLoader';
import { formatText } from '../utils/i18n';
import { FONT_FAMILY, THEME, drawFrostedPanel } from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';

export class BootScene extends Phaser.Scene {
  private barFill!: Phaser.GameObjects.Graphics;
  private pctText!: Phaser.GameObjects.Text;
  private barW = 280;
  private barX = 0;
  private barY = 0;

  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x061229, 0x061229, 0x0f274c, 0x0f274c, 1);
    bg.fillRect(0, 0, w, h);

    // Subtle twinkling background stars
    const stars = this.add.graphics();
    for (let i = 0; i < 42; i++) {
      stars.fillStyle(0xe0f2fe, Phaser.Math.FloatBetween(0.25, 0.85));
      stars.fillCircle(Phaser.Math.Between(12, w - 12), Phaser.Math.Between(12, h - 12), Phaser.Math.Between(1, 3));
    }

    const cardW = Math.min(360, w - 36);
    const cardH = 220;
    const cardGfx = this.add.graphics();
    drawFrostedPanel(cardGfx, w * 0.5 - cardW / 2, h * 0.5 - cardH / 2, cardW, cardH, 22, THEME.gold, true);

    const badge = this.add
      .text(w * 0.5, h * 0.5 - 66, Text.boot.subtitle, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#0f172a',
        backgroundColor: '#facc15',
        padding: { x: 10, y: 3 },
      })
      .setOrigin(0.5);

    const title = this.add
      .text(w * 0.5, h * 0.5 - 24, Text.boot.title, {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#7f1d1d',
        strokeThickness: 6,
        align: 'center',
        wordWrap: { width: cardW - 36 },
      })
      .setOrigin(0.5);

    this.barW = cardW - 56;
    this.barX = w * 0.5 - this.barW / 2;
    this.barY = h * 0.5 + 36;

    const barBg = this.add.graphics();
    barBg.fillStyle(0x07142b, 0.95);
    barBg.fillRoundedRect(this.barX - 3, this.barY - 3, this.barW + 6, 22, 11);
    barBg.lineStyle(2, THEME.frostBorder, 0.75);
    barBg.strokeRoundedRect(this.barX - 3, this.barY - 3, this.barW + 6, 22, 11);

    this.barFill = this.add.graphics();
    this.pctText = this.add
      .text(w * 0.5, this.barY + 34, formatText(Text.boot.loading, { pct: 0 }), {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#bae6fd',
      })
      .setOrigin(0.5);

    this.tweens.add({
      targets: [title, badge],
      y: '-=3',
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.load.on('progress', (val: number) => {
      const pct = Math.round(val * 100);
      this.pctText.setText(formatText(Text.boot.loading, { pct }));
      this.barFill.clear();
      if (val > 0.01) {
        this.barFill.fillStyle(THEME.gold, 1);
        this.barFill.fillRoundedRect(this.barX, this.barY, Math.max(12, this.barW * val), 16, 8);
      }
    });

    preloadGameAssets(this);
    PixelVfx.preload(this, ['snow']);
  }

  create() {
    this.cameras.main.fadeOut(220, 7, 20, 43);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('TitleScene');
    });
  }
}
