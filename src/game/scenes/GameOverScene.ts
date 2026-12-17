import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { getCharacterById, getMountById, type CharacterId, type MountId } from '../data/roster';
import { renderWorkshopModal } from '../ui/WorkshopModal';
import { preloadGameAssets } from '../utils/assetLoader';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import { loadRecords } from '../utils/storage';
import {
  FONT_FAMILY,
  THEME,
  createPillButton,
  createScrollingSky,
  drawFrostedPanel,
} from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';

export interface RunSummary {
  distanceM: number;
  score: number;
  coinsEarned: number;
  gifts: number;
  deliveries: number;
  isNewRecord: boolean;
  crashedByStorm?: boolean;
  routeConquered?: boolean;
  routeName?: string;
  characterId?: CharacterId;
  mountId?: MountId;
}

export class GameOverScene extends Phaser.Scene {
  private sky!: ReturnType<typeof createScrollingSky>;
  private uiRoot!: Phaser.GameObjects.Container;
  private modalRoot!: Phaser.GameObjects.Container;
  private summary: RunSummary = {
    distanceM: 0,
    score: 0,
    coinsEarned: 0,
    gifts: 0,
    deliveries: 0,
    isNewRecord: false,
  };
  private resizeHandler?: () => void;

  constructor() {
    super({ key: 'GameOverScene' });
  }

  init(data?: Partial<RunSummary>) {
    const records = loadRecords();
    this.summary = {
      distanceM: data?.distanceM ?? 0,
      score: data?.score ?? 0,
      coinsEarned: data?.coinsEarned ?? 0,
      gifts: data?.gifts ?? 0,
      deliveries: data?.deliveries ?? 0,
      isNewRecord: Boolean(data?.isNewRecord),
      crashedByStorm: Boolean(data?.crashedByStorm),
      routeConquered: Boolean(data?.routeConquered),
      routeName: data?.routeName ?? '',
      characterId: data?.characterId ?? records.characterId,
      mountId: data?.mountId ?? records.mountId,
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

    if (loadRecords().settings.graphicsQuality !== 'low') {
      PixelVfx.play(this, 'snow', 0, 0, { depth: 30 });
    }

    this.uiRoot = this.add.container(0, 0).setDepth(100);
    this.modalRoot = this.add.container(0, 0).setDepth(400);
    this.buildLayout();

    if (this.summary.isNewRecord || this.summary.routeConquered) {
      gameAudio.playSfx(this, 'sfx_deliver', 0.78);
      const w = this.cameras.main.width;
      const h = this.cameras.main.height;
      PixelVfx.play(this, 'firework-burst', w * 0.22, h * 0.24, { scale: 1, depth: 90 });
      PixelVfx.play(this, 'firework-burst', w * 0.78, h * 0.24, { scale: 1, depth: 90 });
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
    const activeChar = getCharacterById(this.summary.characterId);
    const activeMount = getMountById(this.summary.mountId);

    const cardW = Math.min(440, w - 24);
    const cardH = Math.min(580, h - 36);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const px = cx - cardW / 2;
    const py = cy - cardH / 2;

    const isVictory = Boolean(this.summary.routeConquered || this.summary.isNewRecord);
    const borderCol = this.summary.crashedByStorm
      ? THEME.crimson
      : isVictory
        ? THEME.gold
        : THEME.frostBorder;

    const panel = this.add.graphics();
    drawFrostedPanel(panel, px, py, cardW, cardH, 24, borderCol, true, 0.94);
    this.uiRoot.add(panel);

    // Character + Mount showcase emblem at top
    const crestIcon = this.add.image(cx - 24, py + 52, activeMount.textureKey);
    crestIcon.setDisplaySize(54, 48);
    const riderIcon = this.add.image(cx + 22, py + 48, activeChar.textureKey);
    riderIcon.setDisplaySize(48, 48);
    this.uiRoot.add([crestIcon, riderIcon]);

    const headingText = this.summary.crashedByStorm
      ? Text.gameOver.stormHeading
      : this.summary.routeConquered
        ? Text.gameOver.heading
        : Text.gameOver.completeHeading;

    const heading = this.add
      .text(cx, py + 96, headingText, {
        fontFamily: FONT_FAMILY,
        fontSize: '28px',
        fontStyle: 'bold',
        color: this.summary.crashedByStorm ? '#fca5a5' : '#fef08a',
        stroke: '#7f1d1d',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.uiRoot.add(heading);

    if (this.summary.routeConquered || this.summary.isNewRecord) {
      const badgeLabel = this.summary.routeConquered
        ? Text.gameOver.routeConqueredBadge
        : Text.gameOver.newRecordBadge;
      const badge = this.add
        .text(cx, heading.y + 30, badgeLabel, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#07142b',
          backgroundColor: this.summary.routeConquered ? '#4ade80' : '#facc15',
          padding: { x: 12, y: 3 },
        })
        .setOrigin(0.5);
      this.uiRoot.add(badge);
    }

    const rows: Array<{ label: string; value: string; color: string; iconKey?: string }> = [
      {
        label: Text.gameOver.comboLabel,
        value: formatText(Text.gameOver.comboValue, {
          character: activeChar.name,
          mount: activeMount.name,
        }),
        color: '#f9a8d4',
      },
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
        label: Text.gameOver.coinsLabel,
        value: formatText(Text.gameOver.coinsValue, { coins: this.summary.coinsEarned }),
        color: '#facc15',
        iconKey: 'ui_coin',
      },
      {
        label: Text.gameOver.giftsLabel,
        value: formatText(Text.gameOver.giftsDeliveriesValue, {
          gifts: this.summary.gifts,
          deliveries: this.summary.deliveries,
        }),
        color: '#fca5a5',
      },
      {
        label: Text.gameOver.bestDistanceLabel,
        value: formatText(Text.gameOver.bestDistanceValue, { m: records.bestDistance }),
        color: '#86efac',
      },
    ];

    const startY = py + 158;
    const rowStep = 40;
    const leftX = px + 26;
    const rightX = px + cardW - 26;

    rows.forEach((row, i) => {
      const ry = startY + i * rowStep;
      const rowBg = this.add.graphics();
      rowBg.fillStyle(0x132c52, 0.78);
      rowBg.fillRoundedRect(leftX - 8, ry - 15, cardW - 36, 32, 10);
      rowBg.lineStyle(1, THEME.frostBorder, 0.25);
      rowBg.strokeRoundedRect(leftX - 8, ry - 15, cardW - 36, 32, 10);
      this.uiRoot.add(rowBg);

      const lbl = this.add
        .text(leftX + 4, ry, row.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0, 0.5);

      const val = this.add
        .text(rightX - 4, ry, row.value, {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          fontStyle: 'bold',
          color: row.color,
        })
        .setOrigin(1, 0.5);

      if (row.iconKey) {
        const ic = this.add.image(rightX - val.width - 18, ry, row.iconKey);
        ic.setDisplaySize(18, 18);
        this.uiRoot.add(ic);
      }

      this.uiRoot.add([lbl, val]);
    });

    // Action Buttons: FLY AGAIN (primary top), WORKSHOP & MAIN MENU (bottom row)
    const againBtn = createPillButton(this, {
      x: cx,
      y: py + cardH - 102,
      width: cardW - 56,
      height: 48,
      label: Text.gameOver.playAgainButton,
      iconKey: 'ui_rocket',
      iconSize: 26,
      fillColor: THEME.crimson,
      borderColor: THEME.gold,
      fontSize: 19,
      onClick: () => {
        gameAudio.playSfx(this, 'sfx_collect', 0.6);
        this.scene.start('MainScene', {
          characterId: activeChar.id,
          mountId: activeMount.id,
        });
      },
    });

    const halfBtnW = Math.floor((cardW - 68) / 2);
    const workshopBtn = createPillButton(this, {
      x: cx - halfBtnW / 2 - 6,
      y: py + cardH - 44,
      width: halfBtnW,
      height: 44,
      label: Text.gameOver.workshopButton,
      iconKey: 'ui_chest',
      iconSize: 22,
      fillColor: THEME.emeraldDark,
      borderColor: 0x86efac,
      fontSize: 14,
      onClick: () => {
        renderWorkshopModal(
          this,
          this.modalRoot,
          'upgrades',
          () => this.buildLayout(),
          () => this.buildLayout(),
        );
      },
    });

    const menuBtn = createPillButton(this, {
      x: cx + halfBtnW / 2 + 6,
      y: py + cardH - 44,
      width: halfBtnW,
      height: 44,
      label: Text.gameOver.menuButton,
      iconKey: 'ui_compass',
      iconSize: 22,
      fillColor: THEME.panelInner,
      borderColor: THEME.frostBorder,
      fontSize: 14,
      onClick: () => {
        this.scene.start('TitleScene');
      },
    });

    this.uiRoot.add([againBtn, workshopBtn, menuBtn]);
  }

  update(_time: number, delta: number) {
    this.sky.update(delta * 0.02, this.cameras.main.width, this.cameras.main.height);
  }
}
