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
import { loadRecords, saveRecords } from '../utils/storage';
import { createPillButton, createScrollingSky } from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';

export class TitleScene extends Phaser.Scene {
  private sky!: ReturnType<typeof createScrollingSky>;
  private uiRoot!: Phaser.GameObjects.Container;
  private muteBtn!: Phaser.GameObjects.Container;
  private selectedCharId: CharacterId = 'santa';
  private selectedMountId: MountId = 'sledge';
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
    const records = loadRecords();
    this.selectedCharId = getCharacterById(records.characterId).id;
    this.selectedMountId = getMountById(records.mountId).id;

    this.sky = createScrollingSky(this, 0);
    this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.94, 0.32);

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

  private selectCharacter(id: CharacterId) {
    if (this.selectedCharId === id) return;
    this.selectedCharId = id;
    const records = loadRecords();
    saveRecords({ ...records, characterId: id });
    gameAudio.playSfx(this, 'sfx_collect', 0.5, 1.15);
    this.buildLayout();
  }

  private selectMount(id: MountId) {
    if (this.selectedMountId === id) return;
    this.selectedMountId = id;
    const records = loadRecords();
    saveRecords({ ...records, mountId: id });
    gameAudio.playSfx(this, 'sfx_collect', 0.5, 0.95);
    this.buildLayout();
  }

  private buildLayout() {
    this.uiRoot.removeAll(true);
    if (this.muteBtn) {
      this.muteBtn.destroy();
    }

    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const narrow = w < 780;
    const short = h < 680;

    // Ground snow strip
    const groundHeight = Math.max(54, Math.round(h * 0.09));
    const groundY = h - groundHeight;
    const ground = this.add.graphics();
    ground.fillStyle(0xdbeafe, 1);
    ground.fillRect(0, groundY, w, groundHeight);
    ground.fillStyle(0xf8fafc, 1);
    ground.fillRect(0, groundY, w, 14);
    ground.fillStyle(0x93c5fd, 0.45);
    ground.fillRect(0, groundY + 14, w, 6);
    this.uiRoot.add(ground);

    // Subtle side props on snow
    const slingshot = this.add.image(Math.max(64, w * 0.08), groundY - 56, 'slingshot');
    slingshot.setDisplaySize(86, 118);
    const house = this.add.image(w - Math.max(76, w * 0.09), groundY - 54, 'chimney_house');
    house.setDisplaySize(112, 112);
    this.uiRoot.add([slingshot, house]);

    // Title Header (below top-right mute toggle on portrait screens)
    const titleSize = narrow ? 26 : short ? 34 : 40;
    const titleY = narrow ? 62 : short ? 32 : 42;
    const titleText = this.add
      .text(w * 0.5, titleY, Text.title.gameTitle, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: `${titleSize}px`,
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#7f1d1d',
        strokeThickness: 7,
        align: 'center',
        wordWrap: { width: w - 28 },
      })
      .setOrigin(0.5);
    titleText.enableFilters();
    titleText.filters.internal.addGlow(0xf59e0b, 3, 0, 1);
    this.uiRoot.add(titleText);

    const records = loadRecords();
    if (records.bestDistance > 0) {
      const badge = this.add
        .text(w * 0.5, titleY + (short ? 28 : 34), formatText(Text.title.bestDistance, { m: records.bestDistance }), {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#fde047',
          backgroundColor: '#1e293bcc',
          padding: { x: 12, y: 4 },
        })
        .setOrigin(0.5);
      this.uiRoot.add(badge);
    }

    // Live Preview of Selected Character + Mount
    const activeChar = getCharacterById(this.selectedCharId);
    const activeMount = getMountById(this.selectedMountId);

    const previewY = short ? Math.round(h * 0.22) : Math.round(h * 0.225);
    const previewScale = short ? 0.92 : 1.12;
    const previewContainer = this.add.container(w * 0.5, previewY);

    const mountImg = this.add.image(0, 0, activeMount.textureKey);
    mountImg.setDisplaySize(activeMount.width * previewScale, activeMount.height * previewScale);
    mountImg.enableFilters();
    const mountGlow = mountImg.filters.internal.addGlow(activeMount.glowColor, 3, 0, 1);

    const riderImg = this.add.image(
      activeMount.saddleOffsetX * previewScale,
      activeMount.saddleOffsetY * previewScale,
      activeChar.textureKey,
    );
    riderImg.setDisplaySize(activeMount.riderScale * previewScale, activeMount.riderScale * previewScale);

    previewContainer.add([mountImg, riderImg]);
    this.uiRoot.add(previewContainer);

    this.tweens.add({
      targets: previewContainer,
      y: previewY - 10,
      angle: -3,
      duration: 1400,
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

    const comboLabel = this.add
      .text(
        w * 0.5,
        previewY + (short ? 50 : 58),
        formatText(Text.select.readyCombo, { character: activeChar.name, mount: activeMount.name }),
        {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: `${short ? 16 : 19}px`,
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#0f172a',
          strokeThickness: 4,
        },
      )
      .setOrigin(0.5);
    const perkLabel = this.add
      .text(
        w * 0.5,
        comboLabel.y + 21,
        formatText(Text.select.perkLine, { charPerk: activeChar.perk, mountPerk: activeMount.perk }),
        {
          fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#86efac',
          stroke: '#0f172a',
          strokeThickness: 3,
        },
      )
      .setOrigin(0.5);
    this.uiRoot.add([comboLabel, perkLabel]);

    // Character Selector Section (8 characters)
    const charCols = narrow ? 4 : 8;
    const charRows = Math.ceil(CHARACTERS.length / charCols);
    const charCardW = narrow ? Math.min(82, Math.floor((w - 54) / 4)) : Math.min(88, Math.floor((w - 110) / 8));
    const charCardH = short ? 68 : 78;
    const charGap = narrow ? 8 : 10;

    const charHeadingY = perkLabel.y + (short ? 26 : 32);
    const charHeading = this.add
      .text(w * 0.5, charHeadingY, Text.select.characterHeading, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.uiRoot.add(charHeading);

    const charStartY = charHeadingY + 14 + charCardH / 2;
    CHARACTERS.forEach((charDef, idx) => {
      const col = idx % charCols;
      const row = Math.floor(idx / charCols);
      const rowWidth = charCols * charCardW + (charCols - 1) * charGap;
      const cx = w * 0.5 - rowWidth / 2 + charCardW / 2 + col * (charCardW + charGap);
      const cy = charStartY + row * (charCardH + 8);
      const isSelected = charDef.id === this.selectedCharId;

      const card = this.createSelectorCard({
        x: cx,
        y: cy,
        width: charCardW,
        height: charCardH,
        textureKey: charDef.textureKey,
        iconW: short ? 38 : 44,
        iconH: short ? 38 : 44,
        label: charDef.name,
        selected: isSelected,
        accentColor: 0xfacc15,
        onClick: () => this.selectCharacter(charDef.id),
      });
      this.uiRoot.add(card);
    });

    // Mount Selector Section (5 mounts)
    const charSectionBottom = charStartY + (charRows - 1) * (charCardH + 8) + charCardH / 2;
    const mountHeadingY = charSectionBottom + (short ? 18 : 24);
    const mountHeading = this.add
      .text(w * 0.5, mountHeadingY, Text.select.mountHeading, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#7dd3fc',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.uiRoot.add(mountHeading);

    const mountCardW = narrow ? Math.min(96, Math.floor((w - 60) / 5)) : Math.min(118, Math.floor((w - 110) / 5));
    const mountCardH = short ? 68 : 78;
    const mountGap = narrow ? 6 : 12;
    const mountRowW = MOUNTS.length * mountCardW + (MOUNTS.length - 1) * mountGap;
    const mountStartX = w * 0.5 - mountRowW / 2 + mountCardW / 2;
    const mountY = mountHeadingY + 14 + mountCardH / 2;

    MOUNTS.forEach((mountDef, idx) => {
      const mx = mountStartX + idx * (mountCardW + mountGap);
      const isSelected = mountDef.id === this.selectedMountId;
      const card = this.createSelectorCard({
        x: mx,
        y: mountY,
        width: mountCardW,
        height: mountCardH,
        textureKey: mountDef.textureKey,
        iconW: short ? 48 : 54,
        iconH: short ? 38 : 42,
        label: mountDef.name,
        selected: isSelected,
        accentColor: 0x38bdf8,
        onClick: () => this.selectMount(mountDef.id),
      });
      this.uiRoot.add(card);
    });

    // Launch Button
    const mountSectionBottom = mountY + mountCardH / 2;
    const playY = Math.min(groundY - 34, mountSectionBottom + (short ? 38 : 44));
    const playBtn = createPillButton(this, {
      x: w * 0.5,
      y: playY,
      width: 240,
      height: short ? 48 : 54,
      label: Text.title.playButton,
      fillColor: 0xdc2626,
      borderColor: 0xfacc15,
      fontSize: short ? 21 : 24,
      onClick: () => {
        gameAudio.ensureBgm(this);
        gameAudio.playSfx(this, 'sfx_collect', 0.6);
        this.scene.start('MainScene', {
          characterId: this.selectedCharId,
          mountId: this.selectedMountId,
        });
      },
    });
    this.uiRoot.add(playBtn);

    // Mute toggle top-right
    this.muteBtn = createPillButton(this, {
      x: w - 52,
      y: 26,
      width: 84,
      height: 30,
      label: gameAudio.isMuted() ? Text.hud.soundOff : Text.hud.soundOn,
      fillColor: 0x1e293b,
      borderColor: 0x64748b,
      fontSize: 11,
      onClick: () => {
        gameAudio.toggleMute(this);
        this.buildLayout();
      },
    });
  }

  private createSelectorCard(cfg: {
    x: number;
    y: number;
    width: number;
    height: number;
    textureKey: string;
    iconW: number;
    iconH: number;
    label: string;
    selected: boolean;
    accentColor: number;
    onClick: () => void;
  }): Phaser.GameObjects.Container {
    const container = this.add.container(cfg.x, cfg.y);

    const bg = this.add.graphics();
    const draw = (hovered: boolean) => {
      bg.clear();
      const fill = cfg.selected ? 0x1e3a5f : hovered ? 0x1e293b : 0x0f172a;
      const border = cfg.selected ? cfg.accentColor : hovered ? 0x94a3b8 : 0x334155;
      bg.fillStyle(fill, cfg.selected ? 0.94 : 0.78);
      bg.fillRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, 12);
      bg.lineStyle(cfg.selected ? 3 : 2, border, cfg.selected ? 1 : 0.75);
      bg.strokeRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, 12);
    };
    draw(false);

    const icon = this.add.image(0, -10, cfg.textureKey);
    icon.setDisplaySize(cfg.iconW, cfg.iconH);
    if (cfg.selected) {
      icon.enableFilters();
      icon.filters.internal.addGlow(cfg.accentColor, 2, 0, 1);
    }

    const label = this.add
      .text(0, cfg.height / 2 - 13, cfg.label, {
        fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
        fontSize: '11px',
        fontStyle: 'bold',
        color: cfg.selected ? '#fef08a' : '#e2e8f0',
        align: 'center',
      })
      .setOrigin(0.5);

    const hit = this.add
      .zone(0, 0, cfg.width, cfg.height)
      .setInteractive({ useHandCursor: true });

    container.add([bg, icon, label, hit]);

    hit.on('pointerover', () => {
      draw(true);
      this.tweens.add({
        targets: container,
        y: cfg.y - 3,
        duration: 100,
        ease: 'Quad.easeOut',
      });
    });

    hit.on('pointerout', () => {
      draw(false);
      this.tweens.add({
        targets: container,
        y: cfg.y,
        duration: 100,
        ease: 'Quad.easeOut',
      });
    });

    hit.on('pointerdown', () => cfg.onClick());

    return container;
  }

  update(_time: number, delta: number) {
    this.sky.update(delta * 0.025, this.cameras.main.width, this.cameras.main.height);
  }
}
