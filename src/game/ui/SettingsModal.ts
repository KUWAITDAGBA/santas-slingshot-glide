import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { gameAudio } from '../utils/audio';
import { loadRecords, saveRecords, type GraphicsQuality } from '../utils/storage';
import {
  FONT_FAMILY,
  THEME,
  createPillButton,
  createSliderControl,
  createToggleSwitch,
  drawFrostedPanel,
} from '../utils/ui';

export function renderSettingsModal(
  scene: Phaser.Scene,
  root: Phaser.GameObjects.Container,
  onSettingsChanged: () => void,
  onClose: () => void,
): void {
  const rebuild = () => {
    root.removeAll(true);
    const w = scene.cameras.main.width;
    const h = scene.cameras.main.height;
    const records = loadRecords();
    const s = records.settings;

    const backdrop = scene.add.graphics();
    backdrop.fillStyle(0x020617, 0.82);
    backdrop.fillRect(0, 0, w, h);
    const blockZone = scene.add.zone(w * 0.5, h * 0.5, w, h).setInteractive();
    root.add([backdrop, blockZone]);

    const panelW = Math.min(436, w - 20);
    const panelH = Math.min(620, h - 36);
    const px = w * 0.5 - panelW / 2;
    const py = h * 0.5 - panelH / 2;

    const panelGfx = scene.add.graphics();
    drawFrostedPanel(panelGfx, px, py, panelW, panelH, 22, THEME.frostBorder, true);
    root.add(panelGfx);

    const gearIcon = scene.add.image(px + 38, py + 32, 'ui_gear');
    gearIcon.setDisplaySize(36, 36);
    const heading = scene.add
      .text(w * 0.5 + 8, py + 32, Text.settings.heading, {
        fontFamily: FONT_FAMILY,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    root.add([gearIcon, heading]);

    // Graphics quality segmented selector
    const gfxLbl = scene.add
      .text(px + 22, py + 76, Text.settings.graphics, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e0f2fe',
      })
      .setOrigin(0, 0.5);
    root.add(gfxLbl);

    const quals: Array<{ id: GraphicsQuality; label: string }> = [
      { id: 'low', label: Text.settings.gfxLow },
      { id: 'medium', label: Text.settings.gfxMed },
      { id: 'high', label: Text.settings.gfxHigh },
    ];
    const qW = 64;
    const qStartX = px + panelW - 22 - (quals.length * qW + (quals.length - 1) * 6) + qW / 2;
    quals.forEach((q, idx) => {
      const qx = qStartX + idx * (qW + 6);
      const qy = py + 76;
      const sel = s.graphicsQuality === q.id;
      const g = scene.add.graphics();
      g.fillStyle(sel ? THEME.emerald : 0x132c52, 1);
      g.fillRoundedRect(qx - qW / 2, qy - 14, qW, 28, 8);
      g.lineStyle(2, sel ? 0xa7f3d0 : 0x475569, 1);
      g.strokeRoundedRect(qx - qW / 2, qy - 14, qW, 28, 8);
      const t = scene.add
        .text(qx, qy, q.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      const hit = scene.add.zone(qx, qy, qW, 30).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        const cur = loadRecords();
        saveRecords({ ...cur, settings: { ...cur.settings, graphicsQuality: q.id } });
        gameAudio.playSfx(scene, 'sfx_collect', 0.45);
        onSettingsChanged();
        rebuild();
      });
      root.add([g, t, hit]);
    });

    const sliderW = panelW - 48;

    // SFX Volume slider
    root.add(
      createSliderControl(scene, {
        x: w * 0.5,
        y: py + 130,
        width: sliderW,
        label: Text.settings.sfxVol,
        value: s.sfxVolume,
        fillColor: THEME.gold,
        onChange: (val) => {
          gameAudio.setSfxVolume(val);
        },
      }),
    );

    // Music Volume slider
    root.add(
      createSliderControl(scene, {
        x: w * 0.5,
        y: py + 188,
        width: sliderW,
        label: Text.settings.musicVol,
        value: s.musicVolume,
        fillColor: THEME.emerald,
        onChange: (val) => {
          gameAudio.setMusicVolume(val);
        },
      }),
    );

    // Steering Sensitivity slider (0.6..1.6 mapped to 0..1)
    root.add(
      createSliderControl(scene, {
        x: w * 0.5,
        y: py + 246,
        width: sliderW,
        label: Text.settings.sensitivity,
        value: (s.sensitivity - 0.6) / 1.0,
        fillColor: THEME.iceCyan,
        displayFormatter: (r) => `${(0.6 + r).toFixed(1)}x`,
        onChange: (val) => {
          const cur = loadRecords();
          saveRecords({
            ...cur,
            settings: { ...cur.settings, sensitivity: Number((0.6 + val).toFixed(2)) },
          });
          onSettingsChanged();
        },
      }),
    );

    // Dynamic Camera toggle
    root.add(
      createToggleSwitch(scene, {
        x: w * 0.5,
        y: py + 306,
        width: sliderW,
        label: Text.settings.dynamicCam,
        value: s.dynamicCam,
        onLabel: Text.settings.on,
        offLabel: Text.settings.off,
        onChange: (next) => {
          const cur = loadRecords();
          saveRecords({ ...cur, settings: { ...cur.settings, dynamicCam: next } });
          gameAudio.playSfx(scene, 'sfx_collect', 0.45);
          onSettingsChanged();
        },
      }),
    );

    // Invert Swipe toggle
    root.add(
      createToggleSwitch(scene, {
        x: w * 0.5,
        y: py + 350,
        width: sliderW,
        label: Text.settings.invertSwipe,
        value: s.invertSwipe,
        onLabel: Text.settings.on,
        offLabel: Text.settings.off,
        onChange: (next) => {
          const cur = loadRecords();
          saveRecords({ ...cur, settings: { ...cur.settings, invertSwipe: next } });
          gameAudio.playSfx(scene, 'sfx_collect', 0.45);
          onSettingsChanged();
        },
      }),
    );

    // Fullscreen row
    const fsLbl = scene.add
      .text(px + 24, py + 398, Text.settings.fullscreen, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e0f2fe',
      })
      .setOrigin(0, 0.5);
    const fsBtn = createPillButton(scene, {
      x: px + panelW - 72,
      y: py + 398,
      width: 96,
      height: 30,
      label: Text.settings.toggleFullscreen,
      fillColor: THEME.panelInner,
      borderColor: THEME.frostBorder,
      fontSize: 11,
      onClick: () => {
        if (scene.scale.isFullscreen) scene.scale.stopFullscreen();
        else scene.scale.startFullscreen();
      },
    });
    root.add([fsLbl, fsBtn]);

    // Controls Reference Frosted Card
    const ctrlBox = scene.add.graphics();
    ctrlBox.fillStyle(0x07142b, 0.78);
    ctrlBox.fillRoundedRect(px + 20, py + 432, panelW - 40, 88, 12);
    ctrlBox.lineStyle(1.5, THEME.frostBorder, 0.4);
    ctrlBox.strokeRoundedRect(px + 20, py + 432, panelW - 40, 88, 12);

    const ctrlHead = scene.add
      .text(w * 0.5, py + 448, Text.settings.controlsHeading, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5);

    const ctrlBody = scene.add
      .text(w * 0.5, py + 484, Text.settings.controlsBody, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: '#cbd5e1',
        align: 'center',
        wordWrap: { width: panelW - 64 },
      })
      .setOrigin(0.5);
    root.add([ctrlBox, ctrlHead, ctrlBody]);

    const closeBtn = createPillButton(scene, {
      x: w * 0.5,
      y: py + panelH - 32,
      width: 164,
      height: 40,
      label: Text.title.closeModal,
      fillColor: THEME.crimson,
      borderColor: THEME.gold,
      fontSize: 15,
      onClick: () => {
        root.removeAll(true);
        onClose();
      },
    });
    root.add(closeBtn);
  };

  rebuild();
}
