import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { PixelVfx } from '../vfx/PixelVfx';
import { preloadGameAssets } from '../utils/assetLoader';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import { loadRecords } from '../utils/storage';
import { createPillButton, createScrollingSky } from '../utils/ui';

export interface RunSummary {
  distanceM: number;
  score: number;
  gifts: number;
  deliveries: number;
  isNewRecord: boolean;
}

export class GameOverScene extends Phaser.Scene {
  private sky!: ReturnType<typeof createScrollingSky>;
  private uiRoot!: Phaser.GameObjects.Container;
  private summary: RunSummary = {
    distanceM: 0,
    score: 0,
    gifts: 0,
    deliveries: 0,
    isNewRecord: false,
  };
  private resizeHandler?: () => void;

  constructor() {
    super({ key: 'GameOverScene' });
  }

  init(data?: Partial<RunSummary>) {
    this.summary = {
      distanceM: data?.distanceM ?? 0,
      score: data?.score ?? 0,
      gifts: data?.gifts ?? 0,
      deliveries: data?.deliveries ?? 0,
      isNewRecord: Boolean(data?.isNewRecord),
    };
  }

  preload() {
    preloadGameAssets(this);
    PixelVfx.preload(this, ['snow', 'firework-burst']);
  }

  create() {
    gameAudio.ensureBgm(this);
    this.sky = createScrollingSky(this, 0);
    this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.94, 0.36);

    PixelVfx.play(this, 'snow', 0, 0, { depth: 30 });

    this.uiRoot = this.add.container(0, 0).setDepth(100);
    this.buildLayout();

    if (this.summary.isNewRecord) {
      gameAudio.playSfx(this, 'sfx_deliver', 0.75);
      const w = this.cameras.main.width;
      const h = this.cameras.main.height;
      PixelVfx.play(this, 'firework-burst', w * 0.22, h * 0.28, { scale: 1, depth: 90 });
      PixelVfx.play(this, 'firework-burst', w * 0.78, h * 0.28, { scale: 1, depth: 90 });
    }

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

  private buildLayout() {
    this.uiRoot.removeAll(true);
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const records = loadRecords();

    const cardW = Math.min(480, w - 40);
    const cardH = Math.min(440, h - 60);
    const cx = w * 0.5;
    const cy = h * 0.5;

    const panel = this.add.graphics();
    panel.fillStyle(0x0f172a, 0.88);
    panel.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 22);
    panel.lineStyle(3, this.summary.isNewRecord ? 0xfacc15 : 0x38bdf8, 0.85);
    panel.strokeRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 22);
    this.uiRoot.add(panel);

    const heading = this.add
      .text(cx, cy - cardH / 2 + 42, Text.gameOver.heading, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#7f1d1d',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.uiRoot.add(heading);

    if (this.summary.isNewRecord) {
      const badge = this.add
        .text(cx, heading.y + 36, Text.gameOver.newRecordBadge, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#0f172a',
          backgroundColor: '#facc15',
          padding: { x: 14, y: 4 },
        })
        .setOrigin(0.5);
      this.uiRoot.add(badge);
    }

    const rows: Array<{ label: string; value: string; color: string }> = [
      {
        label: Text.gameOver.distanceLabel,
        value: formatText(Text.gameOver.distanceValue, { m: this.summary.distanceM }),
        color: '#fef08a',
      },
      {
        label: Text.gameOver.scoreLabel,
        value: formatText(Text.gameOver.scoreValue, { score: this.summary.score }),
        color: '#38bdf8',
      },
      {
        label: Text.gameOver.giftsLabel,
        value: formatText(Text.gameOver.giftsValue, { n: this.summary.gifts }),
        color: '#fca5a5',
      },
      {
        label: Text.gameOver.deliveriesLabel,
        value: formatText(Text.gameOver.deliveriesValue, { n: this.summary.deliveries }),
        color: '#fde68a',
      },
      {
        label: Text.gameOver.bestDistanceLabel,
        value: formatText(Text.gameOver.bestDistanceValue, { m: records.bestDistance }),
        color: '#86efac',
      },
    ];

    const startY = cy - cardH / 2 + (this.summary.isNewRecord ? 116 : 102);
    const rowStep = 40;
    const leftX = cx - cardW / 2 + 34;
    const rightX = cx + cardW / 2 - 34;

    rows.forEach((row, i) => {
      const ry = startY + i * rowStep;
      const rowBg = this.add.graphics();
      rowBg.fillStyle(0x1e293b, 0.72);
      rowBg.fillRoundedRect(leftX - 10, ry - 15, cardW - 48, 32, 8);
      this.uiRoot.add(rowBg);

      const lbl = this.add
        .text(leftX, ry, row.label, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0, 0.5);

      const val = this.add
        .text(rightX, ry, row.value, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '18px',
          fontStyle: 'bold',
          color: row.color,
        })
        .setOrigin(1, 0.5);

      this.uiRoot.add([lbl, val]);
    });

    const btnY = cy + cardH / 2 - 48;
    const againBtn = createPillButton(this, {
      x: cx - 96,
      y: btnY,
      width: 172,
      height: 50,
      label: Text.gameOver.playAgainButton,
      fillColor: 0xdc2626,
      borderColor: 0xfacc15,
      fontSize: 18,
      onClick: () => {
        gameAudio.playSfx(this, 'sfx_collect', 0.6);
        this.scene.start('MainScene');
      },
    });

    const menuBtn = createPillButton(this, {
      x: cx + 96,
      y: btnY,
      width: 172,
      height: 50,
      label: Text.gameOver.menuButton,
      fillColor: 0x1e293b,
      borderColor: 0x94a3b8,
      fontSize: 18,
      onClick: () => {
        this.scene.start('TitleScene');
      },
    });

    this.uiRoot.add([againBtn, menuBtn]);
  }

  update(_time: number, delta: number) {
    this.sky.update(delta * 0.02, this.cameras.main.width, this.cameras.main.height);
  }
}
