import Phaser from 'phaser';

export const THEME = {
  midnightBg: 0x07142b,
  panelFill: 0x0b1d3a,
  panelInner: 0x132c52,
  frostBorder: 0x7dd3fc,
  gold: 0xfacc15,
  goldDark: 0xb45309,
  crimson: 0xdc2626,
  crimsonDark: 0x7f1d1d,
  emerald: 0x10b981,
  emeraldDark: 0x065f46,
  iceCyan: 0x38bdf8,
  snowWhite: 0xf8fafc,
  snowBlue: 0xdbeafe,
  slateMuted: 0x334155,
};

export const FONT_FAMILY = `'Trebuchet MS', 'Segoe UI', sans-serif`;

export function drawFrostedPanel(
  gfx: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 18,
  borderColor = THEME.frostBorder,
  snowCap = false,
  alpha = 0.92,
): void {
  // Drop shadow
  gfx.fillStyle(0x020617, 0.55);
  gfx.fillRoundedRect(x + 2, y + 6, w, h, radius);

  // Frosted glass body
  gfx.fillStyle(THEME.panelFill, alpha);
  gfx.fillRoundedRect(x, y, w, h, radius);

  // Top icy glass highlight band
  gfx.fillStyle(0xbae6fd, 0.11);
  gfx.fillRoundedRect(x + 3, y + 3, w - 6, Math.min(36, h * 0.34), Math.max(8, radius - 3));

  // Inner subtle rim
  gfx.lineStyle(1.5, 0xffffff, 0.18);
  gfx.strokeRoundedRect(x + 2, y + 2, w - 4, h - 4, Math.max(6, radius - 2));

  // Outer glowing frame
  gfx.lineStyle(2.5, borderColor, 0.9);
  gfx.strokeRoundedRect(x, y, w, h, radius);

  if (snowCap) {
    gfx.fillStyle(THEME.snowBlue, 0.95);
    gfx.fillRoundedRect(x + 8, y - 5, w - 16, 10, 5);
    gfx.fillStyle(THEME.snowWhite, 1);
    gfx.fillRoundedRect(x + 10, y - 6, w - 20, 7, 4);
  }
}

export interface ButtonConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  fillColor: number;
  borderColor: number;
  textColor?: string;
  fontSize?: number;
  iconKey?: string;
  iconSize?: number;
  onClick: () => void;
}

export function createPillButton(scene: Phaser.Scene, cfg: ButtonConfig): Phaser.GameObjects.Container {
  const container = scene.add.container(cfg.x, cfg.y).setDepth(200);

  const shadow = scene.add.graphics();
  shadow.fillStyle(0x020617, 0.55);
  shadow.fillRoundedRect(-cfg.width / 2, -cfg.height / 2 + 5, cfg.width, cfg.height, 14);

  const bg = scene.add.graphics();
  const drawBg = (fill: number, border: number) => {
    bg.clear();
    bg.fillStyle(fill, 1);
    bg.fillRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, 14);
    bg.fillStyle(0xffffff, 0.16);
    bg.fillRoundedRect(-cfg.width / 2 + 4, -cfg.height / 2 + 3, cfg.width - 8, cfg.height * 0.42, 10);
    bg.lineStyle(2.5, border, 1);
    bg.strokeRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, 14);
  };
  drawBg(cfg.fillColor, cfg.borderColor);

  const items: Phaser.GameObjects.GameObject[] = [shadow, bg];
  const hasIcon = Boolean(cfg.iconKey && scene.textures.exists(cfg.iconKey));
  const iconSz = cfg.iconSize ?? Math.min(28, cfg.height - 12);

  if (hasIcon && cfg.iconKey) {
    const icon = scene.add.image(-cfg.width / 2 + iconSz * 0.72 + 6, 0, cfg.iconKey);
    icon.setDisplaySize(iconSz, iconSz);
    items.push(icon);
  }

  const text = scene.add
    .text(hasIcon ? 12 : 0, 0, cfg.label, {
      fontFamily: FONT_FAMILY,
      fontSize: `${cfg.fontSize ?? 18}px`,
      fontStyle: 'bold',
      color: cfg.textColor ?? '#ffffff',
      stroke: '#091224',
      strokeThickness: 4,
    })
    .setOrigin(0.5);
  items.push(text);

  const hitZone = scene.add
    .zone(0, 0, cfg.width, cfg.height)
    .setInteractive({ useHandCursor: true });
  items.push(hitZone);

  container.add(items);

  hitZone.on('pointerover', () => {
    drawBg(Phaser.Display.Color.ValueToColor(cfg.fillColor).brighten(16).color, 0xfef08a);
    scene.tweens.add({
      targets: container,
      y: cfg.y - 3,
      duration: 110,
      ease: 'Quad.easeOut',
    });
  });

  hitZone.on('pointerout', () => {
    drawBg(cfg.fillColor, cfg.borderColor);
    scene.tweens.add({
      targets: container,
      y: cfg.y,
      duration: 110,
      ease: 'Quad.easeOut',
    });
  });

  hitZone.on('pointerdown', () => {
    scene.tweens.add({
      targets: container,
      y: cfg.y + 2,
      duration: 65,
      yoyo: true,
      ease: 'Quad.easeInOut',
      onComplete: () => cfg.onClick(),
    });
  });

  return container;
}

export function createSliderControl(
  scene: Phaser.Scene,
  cfg: {
    x: number;
    y: number;
    width: number;
    label: string;
    value: number; // 0..1
    displayFormatter?: (val: number) => string;
    fillColor?: number;
    onChange: (val: number) => void;
  },
): Phaser.GameObjects.Container {
  const c = scene.add.container(cfg.x, cfg.y);
  const trackW = cfg.width;
  const fillCol = cfg.fillColor ?? THEME.iceCyan;
  let current = Phaser.Math.Clamp(cfg.value, 0, 1);

  const lbl = scene.add
    .text(-trackW / 2, -16, cfg.label, {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#e0f2fe',
    })
    .setOrigin(0, 0.5);

  const formatVal = (v: number) =>
    cfg.displayFormatter ? cfg.displayFormatter(v) : `${Math.round(v * 100)}%`;

  const valTxt = scene.add
    .text(trackW / 2, -16, formatVal(current), {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fde047',
    })
    .setOrigin(1, 0.5);

  const trackGfx = scene.add.graphics();
  const drawTrack = () => {
    trackGfx.clear();
    trackGfx.fillStyle(0x091326, 0.95);
    trackGfx.fillRoundedRect(-trackW / 2, 2, trackW, 12, 6);
    trackGfx.lineStyle(1.5, 0x475569, 0.8);
    trackGfx.strokeRoundedRect(-trackW / 2, 2, trackW, 12, 6);

    const fillW = Math.max(10, trackW * current);
    trackGfx.fillStyle(fillCol, 1);
    trackGfx.fillRoundedRect(-trackW / 2, 2, fillW, 12, 6);

    const knobX = -trackW / 2 + trackW * current;
    trackGfx.fillStyle(0xffffff, 1);
    trackGfx.fillCircle(knobX, 8, 10);
    trackGfx.lineStyle(2.5, fillCol, 1);
    trackGfx.strokeCircle(knobX, 8, 10);
  };
  drawTrack();

  const hit = scene.add
    .zone(0, 8, trackW + 20, 32)
    .setInteractive({ useHandCursor: true });

  const updateFromPointer = (pointer: Phaser.Input.Pointer) => {
    const localX = pointer.x - cfg.x;
    const ratio = Phaser.Math.Clamp((localX + trackW / 2) / trackW, 0, 1);
    current = ratio;
    valTxt.setText(formatVal(current));
    drawTrack();
    cfg.onChange(current);
  };

  hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => updateFromPointer(pointer));
  hit.on('pointermove', (pointer: Phaser.Input.Pointer) => {
    if (pointer.isDown) updateFromPointer(pointer);
  });

  c.add([lbl, valTxt, trackGfx, hit]);
  return c;
}

export function createToggleSwitch(
  scene: Phaser.Scene,
  cfg: {
    x: number;
    y: number;
    width: number;
    label: string;
    value: boolean;
    onLabel: string;
    offLabel: string;
    onChange: (next: boolean) => void;
  },
): Phaser.GameObjects.Container {
  const c = scene.add.container(cfg.x, cfg.y);
  let state = cfg.value;

  const lbl = scene.add
    .text(-cfg.width / 2, 0, cfg.label, {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#e0f2fe',
    })
    .setOrigin(0, 0.5);

  const swW = 74;
  const swH = 28;
  const swX = cfg.width / 2 - swW / 2;
  const swGfx = scene.add.graphics();
  const swTxt = scene.add
    .text(swX, 0, state ? cfg.onLabel : cfg.offLabel, {
      fontFamily: FONT_FAMILY,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ffffff',
    })
    .setOrigin(0.5);

  const drawSwitch = () => {
    swGfx.clear();
    swGfx.fillStyle(state ? THEME.emerald : 0x334155, 1);
    swGfx.fillRoundedRect(swX - swW / 2, -swH / 2, swW, swH, 14);
    swGfx.lineStyle(2, state ? 0xa7f3d0 : 0x64748b, 1);
    swGfx.strokeRoundedRect(swX - swW / 2, -swH / 2, swW, swH, 14);
    const knobX = state ? swX + swW / 2 - 14 : swX - swW / 2 + 14;
    swGfx.fillStyle(0xffffff, 1);
    swGfx.fillCircle(knobX, 0, 10);
    swTxt.setText(state ? cfg.onLabel : cfg.offLabel);
    swTxt.setX(state ? swX - 10 : swX + 10);
  };
  drawSwitch();

  const hit = scene.add
    .zone(swX, 0, swW + 10, 34)
    .setInteractive({ useHandCursor: true });
  hit.on('pointerdown', () => {
    state = !state;
    drawSwitch();
    cfg.onChange(state);
  });

  c.add([lbl, swGfx, swTxt, hit]);
  return c;
}

export function createScrollingSky(
  scene: Phaser.Scene,
  depth = 0,
  overscan = 1,
): {
  bgA: Phaser.GameObjects.Image;
  bgB: Phaser.GameObjects.Image;
  update: (scrollDelta: number, viewWidth: number, viewHeight: number) => void;
} {
  const cam = scene.cameras.main;
  const tex = scene.textures.get('bg_winter_sky').getSourceImage();
  const aspect = tex && tex.height > 0 ? tex.width / tex.height : 16 / 9;
  const displayHeight = Math.ceil(cam.height * overscan);
  const displayWidth = Math.max(Math.ceil(cam.width * overscan), Math.ceil(displayHeight * aspect));
  const yPos = -Math.floor((displayHeight - cam.height) / 2);

  const bgA = scene.add.image(0, yPos, 'bg_winter_sky').setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
  const bgB = scene.add.image(displayWidth, yPos, 'bg_winter_sky').setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
  bgA.setDisplaySize(displayWidth, displayHeight);
  bgB.setDisplaySize(displayWidth, displayHeight);

  let offset = 0;

  return {
    bgA,
    bgB,
    update(scrollDelta: number, viewWidth: number, viewHeight: number) {
      const targetH = Math.ceil(viewHeight * overscan);
      const targetW = Math.max(Math.ceil(viewWidth * overscan), Math.ceil(targetH * aspect));
      const targetY = -Math.floor((targetH - viewHeight) / 2);
      const baseLeft = -Math.floor((viewWidth * (overscan - 1)) / 2);
      if (Math.abs(bgA.displayWidth - targetW) > 1 || Math.abs(bgA.displayHeight - targetH) > 1) {
        bgA.setDisplaySize(targetW, targetH);
        bgB.setDisplaySize(targetW, targetH);
      }
      bgA.y = targetY;
      bgB.y = targetY;
      offset = (offset + scrollDelta) % targetW;
      if (offset < 0) offset += targetW;
      bgA.x = baseLeft - offset;
      bgB.x = baseLeft + targetW - offset;
    },
  };
}
