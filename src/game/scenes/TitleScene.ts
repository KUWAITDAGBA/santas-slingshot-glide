import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { PixelVfx } from '../vfx/PixelVfx';
import { preloadGameAssets } from '../utils/assetLoader';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import { loadRecords } from '../utils/storage';
import { createPillButton, createScrollingSky } from '../utils/ui';

export class TitleScene extends Phaser.Scene {
  private sky!: ReturnType<typeof createScrollingSky>;
  private uiRoot!: Phaser.GameObjects.Container;
  private muteBtn!: Phaser.GameObjects.Container;
  private resizeHandler?: () => void;

  constructor() {
    super({ key: 'TitleScene' });
  }

  preload() {
    preloadGameAssets(this);
    PixelVfx.preload(this, ['snow']);
  }

  create() {
    gameAudio.ensureBgm(this);
    this.sky = createScrollingSky(this, 0);

    // Subtle atmospheric vignette (Phaser 4 external camera filter)
    this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.94, 0.32);

    // Full-screen snow overlay via PixelVfx
    PixelVfx.play(this, 'snow', 0, 0, { depth: 40 });

    this.uiRoot = this.add.container(0, 0).setDepth(100);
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

  private buildLayout() {
    this.uiRoot.removeAll(true);
    if (this.muteBtn) {
      this.muteBtn.destroy();
    }

    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const compact = h < 660 || w < 720;

    // Ground snow strip
    const groundHeight = Math.max(70, Math.round(h * 0.13));
    const groundY = h - groundHeight;
    const ground = this.add.graphics();
    ground.fillStyle(0xdbeafe, 1);
    ground.fillRect(0, groundY, w, groundHeight);
    ground.fillStyle(0xf8fafc, 1);
    ground.fillRect(0, groundY, w, 16);
    ground.fillStyle(0x93c5fd, 0.45);
    ground.fillRect(0, groundY + 16, w, 8);
    this.uiRoot.add(ground);

    // Decorative slingshot on the snowbank
    const slingW = compact ? 95 : 120;
    const slingH = compact ? 130 : 165;
    const slingshot = this.add.image(Math.max(85, w * 0.16), groundY - slingH * 0.44, 'slingshot');
    slingshot.setDisplaySize(slingW, slingH);
    this.uiRoot.add(slingshot);

    // Cozy cottage on right side
    const houseW = compact ? 120 : 155;
    const houseH = compact ? 120 : 155;
    const house = this.add.image(w - Math.max(95, w * 0.16), groundY - houseH * 0.42, 'chimney_house');
    house.setDisplaySize(houseW, houseH);
    house.enableFilters();
    house.filters.internal.addGlow(0xfbbf24, 2, 0, 1);
    this.uiRoot.add(house);

    // Floating Santa sleigh hero
    const santaSize = compact ? 128 : 168;
    const santaX = w * 0.5;
    const santaY = compact ? h * 0.34 : h * 0.35;
    const santa = this.add.image(santaX, santaY, 'santa_sleigh');
    santa.setDisplaySize(santaSize, santaSize);
    santa.enableFilters();
    const santaGlow = santa.filters.internal.addGlow(0xffd166, 3, 0, 1);
    this.uiRoot.add(santa);

    this.tweens.add({
      targets: santa,
      y: santaY - 14,
      angle: -4,
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: santaGlow,
      outerStrength: 7,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Title Banner
    const titleSize = compact ? 32 : Math.min(54, Math.max(36, Math.round(w * 0.045)));
    const titleText = this.add
      .text(w * 0.5, compact ? h * 0.11 : h * 0.12, Text.title.gameTitle, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: `${titleSize}px`,
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#7f1d1d',
        strokeThickness: 8,
        align: 'center',
      })
      .setOrigin(0.5);
    titleText.enableFilters();
    titleText.filters.internal.addGlow(0xf59e0b, 3, 0, 1);
    this.uiRoot.add(titleText);

    const subtitleText = this.add
      .text(w * 0.5, titleText.y + (compact ? 34 : 46), Text.title.subtitle, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: `${compact ? 15 : 19}px`,
        fontStyle: 'bold',
        color: '#e0f2fe',
        stroke: '#0f172a',
        strokeThickness: 4,
        align: 'center',
      })
      .setOrigin(0.5);
    this.uiRoot.add(subtitleText);

    // Best record badge
    const records = loadRecords();
    if (records.bestDistance > 0) {
      const badgeText = formatText(Text.title.bestDistance, { m: records.bestDistance });
      const badge = this.add
        .text(w * 0.5, subtitleText.y + 30, badgeText, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#fde047',
          backgroundColor: '#1e293bcc',
          padding: { x: 14, y: 5 },
        })
        .setOrigin(0.5);
      this.uiRoot.add(badge);
    }

    // 3-Step How-To-Play strip
    const cardsY = compact ? h * 0.57 : h * 0.58;
    const cardW = Math.min(220, Math.floor((w - 80) / 3));
    const cardH = compact ? 84 : 96;
    const gap = Math.min(20, Math.max(10, Math.floor(w * 0.02)));
    const totalCardsW = cardW * 3 + gap * 2;
    const startX = w * 0.5 - totalCardsW / 2 + cardW / 2;

    const steps = [
      { icon: 'slingshot', title: Text.title.step1Title, desc: Text.title.step1Desc },
      { icon: 'santa_sleigh', title: Text.title.step2Title, desc: Text.title.step2Desc },
      { icon: 'gift_box', title: Text.title.step3Title, desc: Text.title.step3Desc },
    ];

    steps.forEach((step, idx) => {
      const cx = startX + idx * (cardW + gap);
      const panel = this.add.graphics();
      panel.fillStyle(0x0f172a, 0.72);
      panel.fillRoundedRect(cx - cardW / 2, cardsY - cardH / 2, cardW, cardH, 12);
      panel.lineStyle(2, 0x38bdf8, 0.55);
      panel.strokeRoundedRect(cx - cardW / 2, cardsY - cardH / 2, cardW, cardH, 12);
      this.uiRoot.add(panel);

      const icon = this.add.image(cx - cardW / 2 + 28, cardsY, step.icon);
      icon.setDisplaySize(38, 38);
      this.uiRoot.add(icon);

      const stTitle = this.add
        .text(cx - cardW / 2 + 54, cardsY - 22, step.title, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: `${compact ? 13 : 15}px`,
          fontStyle: 'bold',
          color: '#fde68a',
        })
        .setOrigin(0, 0);
      const stDesc = this.add
        .text(cx - cardW / 2 + 54, cardsY - 1, step.desc, {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: `${compact ? 11 : 12}px`,
          color: '#cbd5e1',
          wordWrap: { width: cardW - 64 },
        })
        .setOrigin(0, 0);
      this.uiRoot.add([stTitle, stDesc]);
    });

    // Play Button
    const playBtn = createPillButton(this, {
      x: w * 0.5,
      y: compact ? h * 0.77 : h * 0.76,
      width: 250,
      height: 60,
      label: Text.title.playButton,
      fillColor: 0xdc2626,
      borderColor: 0xfacc15,
      fontSize: 24,
      onClick: () => {
        gameAudio.ensureBgm(this);
        gameAudio.playSfx(this, 'sfx_collect', 0.6);
        this.scene.start('MainScene');
      },
    });
    this.uiRoot.add(playBtn);

    // Mute toggle top-right
    this.muteBtn = createPillButton(this, {
      x: w - 76,
      y: 34,
      width: 112,
      height: 38,
      label: gameAudio.isMuted() ? Text.hud.soundOff : Text.hud.soundOn,
      fillColor: 0x1e293b,
      borderColor: 0x64748b,
      fontSize: 13,
      onClick: () => {
        gameAudio.toggleMute(this);
        this.buildLayout();
      },
    });
  }

  update(_time: number, delta: number) {
    this.sky.update(delta * 0.025, this.cameras.main.width, this.cameras.main.height);
  }
}
